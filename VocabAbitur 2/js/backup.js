// Backup & restore (Phase 8). This is BACKUP, not sync: one device, explicit
// restore, no conflict resolution beyond a simple "latest wins" merge.
// Only personal words need to travel with the backup,
// and the GitHub token is never included in any payload.
const Backup = {
  SCHEMA_VERSION: 1,
  GIST_FILENAME: 'vocababitur-backup.json',
  MIN_INTERVAL_MS: 60 * 60 * 1000, // debounce auto-backup to at most 1/hour

  async export() {
    const settings = Object.assign({}, await DB.get('settings', 'user'));
    // Never back up any secret: the GitHub token or the AI API keys.
    delete settings.githubToken;
    delete settings.anthropicApiKey;
    delete settings.geminiApiKey;
    delete settings.gistId;
    delete settings.lastBackupStatus;
    delete settings.lastBackupDate;
    // Skip default stage values. Restore overlays each record on fresh defaults.
    const progress = await DB.getAll('progress');
    for (const row of progress) {
      for (const [k,v] of Object.entries(DB.STAGE_DEFAULTS)) {
        if (row[k] === v || (Array.isArray(v) && Array.isArray(row[k]) && !row[k].length)) delete row[k];
      }
    }
    return {
      schemaVersion: this.SCHEMA_VERSION,
      appVersion: typeof App === 'undefined' ? 22 : App.VERSION,
      exportedAt: new Date().toISOString(),
      customWords: (await DB.getAll('words')).filter(w => w.custom),
      classLists: await ClassLists.all(),
      progress,
      stats: await DB.get('stats', 'user'),
      settings,
      writings: await DB.getAll('writings'),
      missions: await DB.getAll('missions')
    };
  },

  // Returns an error string, or null when the payload looks valid.
  validate(payload) {
    if (!payload || typeof payload !== 'object') return 'This is not a VocabAbitur backup file.';
    if (payload.schemaVersion !== this.SCHEMA_VERSION) return 'Unsupported backup version.';
    const invalid = 'This backup is incomplete or damaged.';
    const progress = payload.progress;
    if (!Array.isArray(progress) || !progress.length) return invalid;
    const knownIds = new Set(VOCABULARY_DATA.words.map(w => w.id));
    if (payload.customWords !== undefined) {
      if (!Array.isArray(payload.customWords)) return invalid;
      const terms = new Set(VOCABULARY_DATA.words.map(w => QuizGenerator._key(w.term)));
      for (const w of payload.customWords) {
        if (!PersonalWords.valid(w) || knownIds.has(w.id) || terms.has(QuizGenerator._key(w.term))) return invalid;
        knownIds.add(w.id);
        terms.add(QuizGenerator._key(w.term));
      }
    }
    if (payload.classLists !== undefined && !ClassLists.valid(payload.classLists,knownIds)) return invalid;
    const remaining = new Set(knownIds);
    const validDate = date => typeof date === 'string' && Number.isFinite(Date.parse(date));
    const validId = id => knownIds.has(id);
    const counter = value => Number.isSafeInteger(value) && value >= 0;
    const validFields = (obj, defaults) => Object.entries(defaults).every(([key, defaultValue]) => {
      if (!(key in obj)) return true;
      if (typeof defaultValue === 'number') return counter(obj[key]);
      if (Array.isArray(defaultValue)) return Array.isArray(obj[key]) && obj[key].every(x => typeof x === 'string');
      return defaultValue === null ? obj[key] === null || typeof obj[key] === 'string'
        : typeof obj[key] === typeof defaultValue;
    });
    if (progress.some(p => !p || !remaining.delete(p.wordId) || typeof p.isNew !== 'boolean'
      || !validDate(p.nextReviewDate) || (p.lastSeenDate && !validDate(p.lastSeenDate))
      || !Number.isFinite(p.easeFactor) || p.easeFactor < 1 || p.easeFactor > 100
      || ['repetitions','interval','totalReviews','correctReviews'].some(k => !counter(p[k]))
      || ['firstApplied','mistakeDate'].some(k => p[k] != null && !validDate(p[k]))
      || ['level','mistakeCount','repairStreak'].some(k => p[k] != null && !counter(p[k]))
      || p.level > 4 || p.repairStreak > 2
      || ['mistakeAnswer','lastMistake'].some(k => p[k] != null && typeof p[k] !== 'string')
      || p.correctReviews > p.totalReviews || !validFields(p, DB.STAGE_DEFAULTS)
      || (p.isFavorite !== undefined && typeof p.isFavorite !== 'boolean')
      || (p.stage !== undefined && ![1, 2, 3].includes(p.stage)))) return invalid;
    if (payload.writings !== undefined && (!Array.isArray(payload.writings) || payload.writings.some(w =>
      !w || typeof w.id !== 'string' || typeof w.text !== 'string' || !validDate(w.date)
      || (w.wordId != null && !validId(w.wordId)) || (w.topic != null && typeof w.topic !== 'string')
      || (w.selfRating != null && ![1,3,5].includes(w.selfRating))))) return invalid;
    if (payload.missions !== undefined && (!Array.isArray(payload.missions) || payload.missions.some(m =>
      !m || !validDate(m.date) || !Array.isArray(m.wordIds) || !m.wordIds.every(validId)
      || !Array.isArray(m.usedIds) || !m.usedIds.every(id => m.wordIds.includes(id))))) return invalid;
    for (const section of [payload.stats, payload.settings]) {
      if (section != null && (typeof section !== 'object' || Array.isArray(section))) return invalid;
    }
    const stats = payload.stats || {};
    if (!validFields(stats, DB.DEFAULT_STATS) || (stats.lastSessionDate && !validDate(stats.lastSessionDate))
        || (stats.sessionDates && !stats.sessionDates.every(validDate))) return invalid;
    const settings = { ...DB.DEFAULT_SETTINGS, ...payload.settings };
    const { speechRate, examPlan, ...others } = DB.DEFAULT_SETTINGS;
    if ((settings.examPlan != null && !Learning.validPlan(settings.examPlan)) || !validFields(settings, others) || !Number.isFinite(settings.speechRate)
        || settings.speechRate < 0.1 || settings.speechRate > 10
        || ![5, 10, 15].includes(settings.dailyNewWordCount)
        || ![0, 1, 2, 3].includes(settings.writingTasksPerSession)
        || !['anthropic', 'gemini'].includes(settings.aiProvider)
        || !['light','dark','system'].includes(settings.theme)) return invalid;
    return null;
  },

  summarize(payload) {
    return {
      exportedAt: payload.exportedAt || null,
      wordsLearned: (payload.progress || []).filter(p => !p.isNew).length,
      streak: payload.stats ? (payload.stats.currentStreak || 0) : 0,
      personal: (payload.customWords || []).length,
      lists: (payload.classLists || []).length,
      writings: (payload.writings || []).length
    };
  },

  async import(payload, mode = 'replace') {
    const err = this.validate(payload);
    if (err) throw new Error(err); // fail loudly, change nothing

    const current = (await DB.get('settings', 'user')) || {};

    if (mode === 'replace') {
      const restored = new Map(payload.progress.map(p => [p.wordId, p]));
      const settings = { ...DB.DEFAULT_SETTINGS, ...(payload.settings || current), id: 'user' };
      // Account credentials and automatic backup destinations belong to this device.
      for (const key of ['githubToken','anthropicApiKey','geminiApiKey','gistId','lastBackupDate','lastBackupStatus']) {
        settings[key] = current[key] || null;
      }
      if (!current.aiEnabled) settings.aiEnabled = false;
      await DB.commit(['words','progress','stats','writings','missions','settings'], store => {
        store('words').clear();
        for (const key of ['progress','stats','writings','missions']) store(key).clear();
        for (const word of [...VOCABULARY_DATA.words, ...(payload.customWords || [])]) {
          store('words').add(word);
          store('progress').add({ ...DB._freshProgress(word), ...restored.get(word.id), categoryKey: word.categoryKey });
        }
        store('settings').put({ id: 'class-lists', lists: payload.classLists || [] });
        store('settings').put(settings);
        store('stats').put({ ...DB.DEFAULT_STATS, ...payload.stats, id: 'user' });
        (payload.writings || []).forEach(w => store('writings').add(w));
        (payload.missions || []).forEach(m => store('missions').add(m));
      });
    } else {
      // merge: per word, keep whichever record was seen more recently
      for (const word of payload.customWords || []) {
        if (!await DB.getWordById(word.id)) {
          await DB.put('words', word);
          await DB.put('progress', { ...DB._freshProgress(word), ...payload.progress.find(p => p.wordId === word.id) });
        }
      }
      const lists = await ClassLists.all();
      for (const l of payload.classLists || []) {
        const match = lists.find(m => m.id === l.id || m.title.toLowerCase() === l.title.toLowerCase());
        if (!match) lists.push(l);
        else match.wordIds = [...new Set([...match.wordIds,...l.wordIds])];
      }
      await DB.put('settings', { id: 'class-lists', lists });
      const existing = {};
      (await DB.getAll('progress')).forEach(p => { existing[p.wordId] = p; });
      for (const p of payload.progress) {
        const cur = existing[p.wordId];
        const curT = cur && cur.lastSeenDate ? new Date(cur.lastSeenDate).getTime() : 0;
        const newT = p.lastSeenDate ? new Date(p.lastSeenDate).getTime() : 0;
        if (!cur || newT > curT) await DB.put('progress', { ...DB._freshProgress(await DB.getWordById(p.wordId)), ...p });
      }
      const seenW = new Set((await DB.getAll('writings')).map(w => w.id));
      for (const w of (payload.writings || [])) if (!seenW.has(w.id)) await DB.put('writings', w);
    }
  },

  // --- Manual file export ---
  downloadFile() {
    return this.export().then(payload => {
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vocababitur-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    });
  },

  // --- GitHub Gist ---
  _gistId(value) {
    if (typeof value !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(value)) {
      throw new Error('Invalid GitHub Gist or revision ID.');
    }
    return value;
  },

  async _request(url, options) {
    let response;
    try {
      response = await fetch(url, {
        credentials: 'omit', redirect: 'error', cache: 'no-store', referrerPolicy: 'no-referrer',
        signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(60000) : undefined,
        ...options
      });
    } catch {
      throw new Error('Could not reach GitHub. Check your connection and try again.');
    }
    if (!response.ok) {
      const rateLimited = response.status === 429 || (response.status === 403 && response.headers?.get?.('x-ratelimit-remaining') === '0');
      if (rateLimited) throw new Error('GitHub rate limit reached. Try again later.');
      const message = {
        401: 'GitHub rejected the token. Check whether it has expired.',
        403: 'Access denied. Check the token’s Gists read and write permissions.',
        404: 'GitHub could not find this backup or revision. Check the account and token.',
        413: 'The backup is too large for GitHub. Download a local copy instead.',
        422: 'GitHub rejected the backup. Check its size and try again.'
      };
      throw new Error(message[response.status] || `GitHub returned an error (${response.status}). Try again later.`);
    }
    return response;
  },

  async _api(token, path, method = 'GET', body) {
    if (!token?.trim()) throw new Error('Enter a GitHub token first.');
    const headers = { Authorization: `Bearer ${token.trim()}`, Accept: 'application/vnd.github+json' };
    if (body) headers['Content-Type'] = 'application/json';
    const response = await this._request('https://api.github.com/gists' + path, { method, headers, body });
    try {
      return { data: await response.json(), link: response.headers?.get?.('link') };
    } catch {
      throw new Error('GitHub returned an unreadable response. Try again.');
    }
  },

  async findGists(token) {
    const found = new Map();
    for (let page = 1; ; page++) {
      // Only request subsequent pages on the same API endpoint. Never forward a token to a Link URL.
      const { data, link } = await this._api(token, `?per_page=100&page=${page}`);
      if (!Array.isArray(data)) throw new Error('Could not read the GitHub Gist list.');
      for (const gist of data) {
        if (gist?.public !== false || !gist.files?.[this.GIST_FILENAME]) continue;
        const id = this._gistId(gist.id);
        found.set(id, { id, updated_at: gist.updated_at });
      }
      if (!data.length || !(link ? /rel="next"/.test(link) : data.length === 100)) break;
    }
    return [...found.values()].sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
  },

  async _content(token, gistId, version) {
    const path = '/' + this._gistId(gistId) + (version ? '/' + this._gistId(version) : '');
    const { data } = await this._api(token, path);
    if (data?.id !== gistId) throw new Error('GitHub returned a different Gist. Check the backup ID.');
    if (data.public !== false) throw new Error('This Gist is not secret. Choose a secret backup.');
    const file = data.files?.[this.GIST_FILENAME];
    if (!file) throw new Error('No VocabAbitur backup file in this Gist.');
    if (!file.truncated && typeof file.content === 'string') return file.content;

    // GitHub truncates large files in the API response. Never send the token to the raw host.
    let url;
    try { url = new URL(file.raw_url); } catch {}
    if (url?.origin !== 'https://gist.githubusercontent.com' || url.username || url.password) {
      throw new Error('GitHub did not provide a valid link to the full backup.');
    }
    const response = await this._request(url.href, { method: 'GET' });
    return response.text();
  },

  async downloadFromGist(token, gistId, version) {
    const content = await this._content(token, gistId, version);
    try { return JSON.parse(content); }
    catch { throw new Error('The backup file is damaged or incomplete. Try an earlier revision.'); }
  },

  async listRevisions(token, gistId) {
    const { data } = await this._api(token, '/' + this._gistId(gistId) + '/commits');
    if (!Array.isArray(data)) throw new Error('Could not read the backup history.');
    return data;
  },

  // A manual tap and an automatic upload may overlap, especially on first use.
  async uploadToGist(token, gistId) {
    const active = this._activeUpload;
    if (active) {
      if (active.token === token && (active.gistId || null) === (gistId || null)) return active.promise;
      throw new Error('Another backup is running. Please wait until it finishes.');
    }
    const promise = this._upload(token, gistId);
    this._activeUpload = { token, gistId, promise };
    try { return await promise; }
    finally { this._activeUpload = null; }
  },

  async _upload(token, gistId) {
    if (gistId) {
      // Check the target before sending any local data. Older backups can contain retired words.
      const previous = await this.downloadFromGist(token, gistId);
      if (previous?.schemaVersion !== this.SCHEMA_VERSION || !Array.isArray(previous.progress)) {
        throw new Error('This Gist does not contain a compatible VocabAbitur backup. It was left unchanged.');
      }
    }
    const content = JSON.stringify(await this.export());
    const body = JSON.stringify({
      ...(gistId ? {} : { description: 'VocabAbitur backup', public: false }),
      files: { [this.GIST_FILENAME]: { content } }
    });
    const { data } = await this._api(token, gistId ? '/' + gistId : '', gistId ? 'PATCH' : 'POST', body);
    const id = this._gistId(data?.id);
    if (gistId && id !== gistId) throw new Error('The returned Gist ID did not match the backup destination.');
    try {
      const stored = await this._content(token, id);
      if (stored !== content) throw new Error('The saved file differs from the uploaded copy.');
    } catch (error) {
      // The write may have succeeded. Retain the new destination for retries without
      // recording a successful backup or reconnecting a token removed during upload.
      if (!gistId) {
        try {
          const current = await DB.get('settings', 'user');
          if (current?.githubToken === token && !current.gistId) {
            await DB.updateSettings({ gistId: id, lastBackupStatus: 'error' });
          }
        } catch { /* The caller can still recover the ID from the error. */ }
      }
      const failed = new Error('Could not verify the GitHub backup. ' + error.message);
      failed.gistId = id;
      throw failed;
    }
    return id;
  },

  // Automatic uploads run in the background. A forced request during an upload needs
  // a fresh snapshot after it completes, as the user's words may already have changed.
  async maybeAutoBackup(force = false) {
    if (this._autoUpload) {
      if (force) this._autoForce = true;
      return this._autoUpload;
    }
    this._autoUpload = (async () => {
      do {
        this._autoForce = false;
        await this._autoOnce(force);
        force = true;
      } while (this._autoForce);
    })();
    try { await this._autoUpload; }
    finally { this._autoUpload = null; }
  },

  async _autoOnce(force) {
    let settings;
    try {
      settings = await DB.get('settings', 'user');
      if (!settings?.githubToken) return;
      const last = Date.parse(settings.lastBackupDate);
      // Requests during the settings lookup still fit into the same snapshot.
      force = force || this._autoForce;
      this._autoForce = false;
      if (!force && settings.lastBackupStatus !== 'error' && Date.now() - last < this.MIN_INTERVAL_MS) return;
      const joinedManual = force && this._activeUpload;
      const gistId = await this.uploadToGist(settings.githubToken, settings.gistId);
      const current = await DB.get('settings', 'user');
      if (current?.githubToken !== settings.githubToken || (current.gistId && current.gistId !== gistId)) return;
      await DB.updateSettings({ gistId, lastBackupDate: new Date().toISOString(), lastBackupStatus: 'verified' });
      if (joinedManual) this._autoForce = true;
    } catch {
      try {
        const current = await DB.get('settings', 'user');
        if (settings?.githubToken && current?.githubToken === settings.githubToken) {
          await DB.updateSettings({ lastBackupStatus: 'error' });
        }
      } catch { /* Learning is available even when backup or storage fails. */ }
    }
  },

  // Age -> a status the settings screen can colour.
  ageStatus(lastBackupDate) {
    if (!lastBackupDate) return { level: 'none', label: 'Never backed up' };
    const days = Math.floor((Date.now() - new Date(lastBackupDate).getTime()) / 86400000);
    const rel = days === 0 ? 'today' : (days === 1 ? 'yesterday' : `${days} days ago`);
    let level = 'ok';
    if (days >= 21) level = 'red';
    else if (days >= 7) level = 'amber';
    return { level, label: `Last backup: ${rel}` };
  }
};
