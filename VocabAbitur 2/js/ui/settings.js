const SettingsUI = {
  container: null,

  init(container) {
    this.container = container;
  },

  async render() {
    const [settings, stats, progress] = await Promise.all([
      DB.getSettings(), DB.getStats(), DB.getAll('progress')
    ]);
    const started = progress.filter(p => !p.isNew).length;
    const sessions = Number.isSafeInteger(stats.totalSessionsCompleted) ? stats.totalSessionsCompleted : 0;
    this.container.innerHTML = `
      <div class="detail-heading">
        <h1 class="page-title">Settings</h1>
        <span id="settings-status" role="status"></span>
      </div>
      <div class="preferences">
        <div class="preference-column">
          <section class="card detail-card">
            <h2>${icon('target')} Daily practice</h2>
            <button class="btn-text" id="plan-link">Abitur study plan ${icon('chevron-right', 16)}</button>
            ${settings.examPlan ? '<p>Your study plan sets the daily goal until your exam date. This is your usual goal.</p>' : ''}
            ${this._choice('word-count', 'New words per day', settings.dailyNewWordCount, [5, 10, 15])}
            ${this._choice('writing-count', 'Writing tasks per session', settings.writingTasksPerSession, [0, 1, 2, 3])}
            <p>Write short sentences at the end of a session once you have words at the highest stage.</p>
            ${this._switch('german', 'German hints and translation questions', settings.showGermanHints)}
            <p>Leave off to practise entirely in English.</p>
          </section>
          <section class="card detail-card">
            <h2>${icon('settings')} Appearance</h2>
            ${this._choice('theme', 'Colour scheme', settings.theme || 'system', ['system', 'light', 'dark'])}
          </section>
          <section class="card detail-card">
            <h2>${icon('repeat')} App updates</h2>
            <p>VocabAbitur · Version ${App.VERSION}</p>
            <div class="detail-actions">
              <button type="button" class="btn-secondary" id="app-update">Check for updates</button>
            </div>
            <p id="app-update-status" role="status"></p>
          </section>
          ${this._audioSectionHtml(settings)}
          <details class="card detail-card">
            <summary>${icon('calendar')} Daily reminder on iPhone ${icon('chevron-right', 17)}</summary>
            <ol>
              <li>Open <strong>Shortcuts</strong> and select <strong>Automation</strong>.</li>
              <li>Tap <strong>+</strong>, choose <strong>Time of Day</strong> and set a daily study time.</li>
              <li>Choose <strong>Run Immediately</strong> and add the <strong>Open URLs</strong> action.</li>
              <li>Paste the address of this app and tap <strong>Done</strong>.</li>
            </ol>
          </details>
        </div>
        <div class="preference-column">
          ${this._backupSectionHtml(settings)}
          ${this._aiSectionHtml(settings)}
          <section class="card detail-card">
            <h2>${icon('book')} Your data</h2>
            <p>${started} of ${progress.length} words started · ${sessions} session${sessions === 1 ? '' : 's'} completed</p>
            <p>Resetting clears your learning history, favourites, writing, drafts, mistakes and missions on this device. Your own words, class lists, study plan and settings will stay.</p>
            <button type="button" class="btn-danger" id="reset-progress-btn">Reset progress</button>
          </section>
        </div>
      </div>`;
    this._bindEvents(settings);
    this._bindBackup(settings);
    this._bindAi(settings);
  },

  _escape(value) {
    return String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  },

  _choice(id, label, value, options) {
    return `
      <fieldset class="preference-choice" id="setting-${id}">
        <legend>${label}</legend>
        <div>
          ${options.map(option => `
            <label>
              <input type="radio" name="${id}" value="${option}" ${option === value ? 'checked' : ''}>
              <span>${option}</span>
            </label>`).join('')}
        </div>
      </fieldset>`;
  },

  _switch(id, label, checked) {
    return `
      <label class="preference-row">
        ${label}
        <input type="checkbox" class="preference-switch" role="switch" id="setting-${id}" ${checked ? 'checked' : ''}>
      </label>`;
  },

  _voiceOptions(voices, selected) {
    return '<option value="">Device default</option>' + voices.map(voice => `
      <option value="${this._escape(voice.voiceURI)}" ${selected === voice.voiceURI ? 'selected' : ''}>
        ${this._escape(voice.name)} (${this._escape(voice.lang)})
      </option>`).join('');
  },

  _audioSectionHtml(settings) {
    if (typeof Speech === 'undefined' || !Speech.supported()) return '';
    const voices = Speech.getEnglishVoices();
    const rates = [[0.7, 'Slow'], [0.9, 'Normal'], [1.05, 'Natural']];
    return `
      <section class="card detail-card">
        <div class="detail-heading">
          <h2>${icon('volume')} Pronunciation</h2>
          <button class="btn-text" id="setting-test-voice">${icon('play', 15)} Listen</button>
        </div>
        ${this._switch('autospeak', 'Read words aloud after answers', settings.autoSpeak)}
        <label class="preference-row">Speed
          <select id="setting-speed">
            ${rates.map(([v, name]) => `<option value="${v}" ${settings.speechRate === v ? 'selected' : ''}>${name}</option>`).join('')}
          </select>
        </label>
        <label class="preference-row">Voice
          <select id="setting-voice" ${voices.length ? '' : 'disabled'}>
            ${this._voiceOptions(voices, settings.speechVoice)}
          </select>
        </label>
        <p id="voice-help" ${voices.length ? 'hidden' : ''}>Your device chooses the voice. To get more options, install an English voice in your device settings.</p>
      </section>`;
  },

  _backupSectionHtml(settings) {
    const tokenSet = !!settings.githubToken;
    return `
      <section class="card detail-card">
        <h2>${icon('download')} Backups</h2>
        <p>Progress, personal words, class lists, corrections and writing are stored on this device. Save a backup before switching devices.</p>
        <div class="detail-actions">
          <button class="btn-secondary" id="export-file-btn">Export file</button>
          <button class="btn-secondary" id="restore-file-btn">Restore file</button>
          <input type="file" id="restore-file-input" accept="application/json,.json" hidden>
        </div>
        <details class="github-options" ${tokenSet ? 'open' : ''}>
          <summary>Automatic GitHub backups ${icon('chevron-right', 17)}</summary>
          <p>Saving a token enables automatic backups to a secret GitHub Gist after sessions (up to once an hour) and after changes to your words or class lists. Anyone with the link can read the file, including your writing.</p>
          <p>Create a <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">fine-grained token</a> with only <strong>Gists</strong> read and write access. Tokens and API keys stay out of backups.</p>
          <label for="setting-gh-token">GitHub token</label>
          <input type="password" id="setting-gh-token" placeholder="${tokenSet ? 'Saved on this device' : 'Paste token'}"
            autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">
          <div class="detail-actions">
            <button class="btn-secondary" id="gh-token-save">${tokenSet ? 'Replace token' : 'Save token'}</button>
            <button class="btn-text" id="gh-token-test">Check connection</button>
            <button class="btn-text" id="gh-token-remove" ${tokenSet ? '' : 'hidden'}>Remove token</button>
          </div>
          <div class="detail-actions">
            <button class="btn-secondary" id="backup-now-btn">Back up now</button>
            <button class="btn-secondary" id="restore-gh-btn">Restore from GitHub</button>
          </div>
        </details>
        <p class="github-status" id="backup-status"></p>
        <p id="backup-msg" role="status"></p>
      </section>`;
  },

  async openAiSetup(onBack) {
    await App.showTab('settings');
    const section = this.container.querySelector('#setting-ai-provider')?.closest('details');
    if (!section || App.tab !== 'settings') return;
    section.open = true;
    const actions = document.createElement('div');
    actions.className = 'detail-actions';
    actions.innerHTML = `<button type="button" class="btn-primary" data-return-upgrade>
      Back to Sentence upgrade ${icon('arrow-right', 16)}
    </button>`;
    actions.querySelector('button').onclick = onBack;
    section.append(actions);
    section.querySelector('summary').focus({ preventScroll: true });
    section.scrollIntoView({ block: 'start' });
  },

  _aiSectionHtml(settings) {
    if (typeof AI === 'undefined') return '';
    const providers = Object.values(AI.PROVIDERS);
    const current = providers.find(p => p.id === settings.aiProvider) || providers[0];
    return `
      <details class="card detail-card" ${settings.aiEnabled ? 'open' : ''}>
        <summary>${icon('sparkles')} AI writing feedback ${icon('chevron-right', 17)}</summary>
        <p>With AI on, your provider receives your sentence and task when you tap “Get AI feedback” in Sentence upgrade or submit a writing task at the end of a session. Requests and key tests may incur charges.</p>
        ${this._switch('ai-enabled', 'Use AI feedback', settings.aiEnabled)}
        ${this._switch('ai-mistakes', 'Save mistakes automatically', settings.aiSaveMistakes)}
        <p>Check AI corrections in Exam prep → Mistake notebook. Turn this off to add them one at a time.</p>
        <label class="preference-row">Provider
          <select id="setting-ai-provider">
            ${providers.map(p => `<option value="${p.id}" ${p.id === current.id ? 'selected' : ''}>${p.label}</option>`).join('')}
          </select>
        </label>
        <label for="setting-ai-key">API key</label>
        <p id="ai-key-hint"></p>
        <p id="ai-key-link" hidden><a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Manage keys in Google AI Studio</a></p>
        <input type="password" id="setting-ai-key" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">
        <div class="detail-actions">
          <button class="btn-secondary" id="ai-key-save">Save key</button>
          <button class="btn-secondary" id="ai-test">Test key</button>
          <button class="btn-text" id="ai-key-remove" hidden>Remove key</button>
        </div>
        <p>Keys are stored on this device and excluded from backups. Leave the key blank for offline practice.</p>
        <p id="ai-msg" role="status"></p>
      </details>`;
  },

  _status(element, text, error = false) {
    element.textContent = text;
    element.classList.toggle('has-error', error);
  },

  _bindEvents(settings) {
    const get = id => this.container.querySelector('#setting-' + id);
    const status = this.container.querySelector('#settings-status');
    const bind = (id, save) => {
      const field = get(id);
      field?.addEventListener('change', async event => {
        const input = event.target;
        clearTimeout(this._statusTimer);
        this._status(status, 'Saving…');
        try {
          await save(input);
          this._status(status, 'Saved');
          this._statusTimer = setTimeout(() => this._status(status, ''), 2400);
        } catch {
          this._status(status, 'Could not save', true);
        }
      });
    };
    bind('theme', input => App.setTheme(input.value));
    const update = this.container.querySelector('#app-update');
    const updateStatus = this.container.querySelector('#app-update-status');
    update.onclick = async () => {
      update.disabled = true;
      this._status(updateStatus, 'Checking for updates…');
      try {
        const version = await App.checkForUpdates();
        if (version === App.VERSION) {
          this._status(updateStatus, 'You have the latest version.');
        } else {
          this._status(updateStatus, `Version ${version} is ready. Save any unfinished work before reloading.`);
          update.textContent = 'Reload app';
          update.onclick = () => location.reload();
        }
      } catch {
        this._status(updateStatus, 'Could not check for updates. Check your connection and try again.', true);
      } finally {
        update.disabled = false;
      }
    };
    this.container.querySelector('#plan-link').onclick = () => ExamUI.open('plan');
    bind('word-count', input => DB.updateSettings({ dailyNewWordCount: Number(input.value) }));
    bind('writing-count', input => DB.updateSettings({ writingTasksPerSession: Number(input.value) }));
    bind('german', input => DB.updateSettings({ showGermanHints: input.checked }));
    bind('ai-mistakes', async input => {
      try {
        AI.applySettings(await DB.updateSettings({ aiSaveMistakes: input.checked }));
      } catch (error) {
        input.checked = AI.settings.aiSaveMistakes;
        throw error;
      }
    });
    bind('autospeak', input => DB.updateSettings({ autoSpeak: input.checked }));
    bind('speed', async input => Speech.applySettings(await DB.updateSettings({ speechRate: Number(input.value) })));
    bind('voice', async input => Speech.applySettings(await DB.updateSettings({ speechVoice: input.value || null })));
    const voice = get('voice');
    if (voice?.disabled) {
      Speech.onVoicesReady(voices => {
        if (!voices.length || !voice.isConnected) return;
        voice.innerHTML = this._voiceOptions(voices, settings.speechVoice);
        voice.disabled = false;
        this.container.querySelector('#voice-help').hidden = true;
      });
    }
    get('test-voice')?.addEventListener('click', () =>
      Speech.speak('The quest for personal autonomy is central to many novels.'));
    this.container.querySelector('#reset-progress-btn').addEventListener('click', async () => {
      if (!await Components.confirmSheet({
        title: 'Reset your progress?',
        message: 'This will permanently remove your progress, streak, favourites, writing, drafts, mistakes and missions on this device. Your own words and study plan will stay. Export a backup first if you want to keep them.',
        confirmLabel: 'Reset progress', danger: true
      })) return;
      try {
        await DB.resetAllProgress();
        await App.clearSession();
        location.reload();
      } catch {
        this._status(status, 'Could not reset progress.', true);
      }
    });
  },

  _bindAi(settings) {
    if (typeof AI === 'undefined') return;
    const get = id => this.container.querySelector('#' + id);
    const enabled = get('setting-ai-enabled');
    const provider = get('setting-ai-provider');
    const input = get('setting-ai-key');
    const save = get('ai-key-save');
    const remove = get('ai-key-remove');
    const test = get('ai-test');
    const message = (text, error) => this._status(get('ai-msg'), text, error);
    const keyField = () => provider.value === 'gemini' ? 'geminiApiKey' : 'anthropicApiKey';
    const refresh = data => {
      const selected = AI.PROVIDERS[provider.value];
      const saved = !!data[keyField()];
      get('ai-key-hint').textContent = selected.keyHint;
      get('ai-key-link').hidden = selected.id !== 'gemini';
      input.value = '';
      input.placeholder = saved ? 'Saved on this device' : selected.keyPlaceholder;
      save.textContent = saved ? 'Replace key' : 'Save key';
      remove.hidden = !saved;
      message(data.aiEnabled && !saved ? 'Save a key to enable feedback.' : '');
    };
    const persist = async updates => {
      const data = await DB.updateSettings(updates);
      AI.applySettings(data);
      return data;
    };
    refresh(settings);
    provider.addEventListener('change', async () => {
      input.value = '';
      refresh(await persist({ aiProvider: provider.value, aiModel: null }));
    });
    enabled.addEventListener('change', async () => {
      const data = await persist({ aiEnabled: enabled.checked });
      message(data.aiEnabled && !data[keyField()] ? 'Save a key to enable feedback.' : '');
    });
    save.addEventListener('click', async () => {
      const key = input.value.trim();
      const issue = AI.keyIssue(provider.value, key);
      if (issue) return message(issue, true);
      refresh(await persist({ [keyField()]: key }));
      message(enabled.checked ? 'Key saved on this device.' : 'Key saved. Turn on “Use AI feedback” for sentence practice.');
    });
    remove.addEventListener('click', async () => {
      if (!await Components.confirmSheet({
        title: 'Remove this API key?', message: 'AI feedback will be turned off. This only removes the saved key from this device.',
        confirmLabel: 'Remove key', danger: true
      })) return;
      refresh(await persist({ [keyField()]: null, aiEnabled: false }));
      enabled.checked = false;
      message('Key removed.');
    });
    test.addEventListener('click', async () => {
      const controls = [input, test, provider, save, remove, enabled];
      controls.forEach(control => { control.disabled = true; });
      try {
        const data = await DB.getSettings();
        const entered = input.value.trim();
        const key = entered || data[keyField()];
        if (!key) return message('Enter a key to test it.', true);
        message('Testing key…');
        const result = await AI.test(provider.value, key, data.aiModel);
        if (!result.ok) return message(result.error, true);
        const next = entered && entered !== data[keyField()] ? ' Select “' + save.textContent + '” to keep it.'
          : enabled.checked ? ' Feedback is on.' : ' Turn on “Use AI feedback” for sentence practice.';
        message('Key works.' + next);
      } catch {
        message('Could not complete the key test. Reload the app and try again.', true);
      } finally {
        controls.forEach(control => { control.disabled = false; });
      }
    });
  },

  _bindBackup(settings) {
    const get = id => this.container.querySelector('#' + id);
    const message = (text, error) => this._status(get('backup-msg'), text, error);
    const tokenInput = get('setting-gh-token');
    const save = get('gh-token-save');
    const remove = get('gh-token-remove');
    const upload = get('backup-now-btn');
    const restore = get('restore-gh-btn');
    const refresh = data => {
      const active = !!data.githubToken;
      tokenInput.value = '';
      tokenInput.placeholder = active ? 'Saved on this device' : 'Paste token';
      save.textContent = active ? 'Replace token' : 'Save token';
      remove.hidden = !active;
      const age = Backup.ageStatus(data.lastBackupDate);
      const error = data.lastBackupStatus === 'error';
      const last = error ? 'Last GitHub backup failed. Check the token and connection.' : data.lastBackupDate && data.lastBackupStatus === 'verified'
        ? 'Last verified backup · ' + new Date(data.lastBackupDate).toLocaleString('en-GB') : data.lastBackupDate ? 'Last upload · ' + new Date(data.lastBackupDate).toLocaleString('en-GB') : 'No backup verified on this device yet.';
      const stale = ['amber', 'red'].includes(age.level) && !error;
      this._status(get('backup-status'), active ? last + (stale ? '. Back up again soon.' : '') : '', active && error);
    };
    refresh(settings);
    save.addEventListener('click', async () => {
      const token = tokenInput.value.trim();
      if (!token) return message('Enter a token first.', true);
      save.disabled = true;
      message('Looking for existing backups…');
      try {
        const matches = await Backup.findGists(token);
        const current = await DB.getSettings();
        const linked = matches.find(m => m.id === current.gistId);
        refresh(await DB.updateSettings({ githubToken: token, ...(!linked ? {
          gistId: null, lastBackupStatus: null, lastBackupDate: null
        } : {}) }));
        if (matches.length && !linked) {
          message('Backups found. Restore one to continue using it. Otherwise this device will create a separate backup.');
          this._chooseBackup(token, matches, message);
        } else message('Token saved. Select Back up now to verify the first upload.');
      } catch (error) { message(error.message, true); }
      finally { save.disabled = false; }
    });
    get('gh-token-test').addEventListener('click', async e => {
      const field = e.currentTarget;
      const data = await DB.getSettings();
      const token = tokenInput.value.trim() || data.githubToken;
      if (!token) return message('Enter your GitHub token first.', true);
      field.disabled = true;
      message('Checking GitHub…');
      try {
        const matches = await Backup.findGists(token);
        const gist = matches.find(m => m.id === data.gistId) || matches[0];
        if (!gist) return message('Connected. No saved backups found. Use Back up now to check write access.');
        const payload = await Backup.downloadFromGist(token, gist.id);
        const issue = Backup.validate(payload);
        if (issue) return message(issue, true);
        const s = Backup.summarize(payload);
        message(`Connected. Read a valid backup with ${s.personal} personal word${s.personal === 1 ? '' : 's'} and ${s.lists} class list${s.lists === 1 ? '' : 's'}. Use Back up now to verify write access.`);
      } catch (error) { message(error.message, true); }
      finally { field.disabled = false; }
    });
    remove.addEventListener('click', async () => {
      if (!await Components.confirmSheet({
        title: 'Remove GitHub token?', message: 'This stops automatic backups. Backups already saved to GitHub will remain there.',
        confirmLabel: 'Remove token', danger: true
      })) return;
      refresh(await DB.updateSettings({ githubToken: null }));
      message('Token removed. Automatic backups are off.');
    });
    upload.addEventListener('click', async () => {
      const data = await DB.getSettings();
      if (!data.githubToken) return message('Save a GitHub token first or use Export file.', true);
      upload.disabled = remove.disabled = save.disabled = true;
      message('Uploading and verifying your backup…');
      try {
        const gistId = await Backup.uploadToGist(data.githubToken, data.gistId);
        refresh(await DB.updateSettings({ gistId, lastBackupDate: new Date().toISOString(), lastBackupStatus: 'verified' }));
        message('Backup saved and verified on GitHub.');
      } catch (error) {
        refresh(await DB.updateSettings({ lastBackupStatus: 'error' }));
        message(error.message, true);
      } finally { upload.disabled = remove.disabled = save.disabled = false; }
    });
    restore.addEventListener('click', async () => {
      const data = await DB.getSettings();
      if (!data.githubToken) return message('Save a GitHub token first.', true);
      restore.disabled = true;
      message('Loading backups…');
      try {
        const matches = await Backup.findGists(data.githubToken);
        if (!matches.length) return message('No secret VocabAbitur backups found for this account.');
        this._chooseBackup(data.githubToken, matches, message);
      } catch (error) {
        message(error.message, true);
      } finally { restore.disabled = false; }
    });
    get('export-file-btn').addEventListener('click', async () => {
      try {
        await Backup.downloadFile();
        message('Backup file prepared.');
      } catch { message('Could not create the backup file.', true); }
    });
    const input = get('restore-file-input');
    get('restore-file-btn').addEventListener('click', () => input.click());
    input.addEventListener('change', async () => {
      const file = input.files[0];
      if (!file) return;
      input.value = '';
      let payload;
      try { payload = JSON.parse(await file.text()); }
      catch { return message('Select a valid JSON backup file.', true); }
      await this._confirmRestore(payload, 'file', message);
    });
  },

  _chooseBackup(token, matches, message) {
    Dashboard._sheet('Choose a GitHub backup', `<p>Preview a previous backup to link it to this device. Closing this window keeps your local data.</p>
      <div class="revision-list">${matches.map((m,i) => `<button class="revision-item" data-index="${i}">${new Date(m.updated_at).toLocaleString('en-GB')} · …${m.id.slice(-6)}</button>`).join('')}</div>`, sheet => {
      sheet.querySelectorAll('[data-index]').forEach(button => button.onclick = async () => {
        sheet.remove();
        const gistId = matches[button.dataset.index].id;
        message('Loading revisions…');
        try {
          const revisions = await Backup.listRevisions(token, gistId);
          if (!revisions.length) return message('No previous versions found.');
          message('');
          this._showRestoreGithub({githubToken: token, gistId}, revisions, message);
        } catch (error) { message(error.message, true); }
      });
    });
  },

  _showRestoreGithub(data, revisions, message) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.id = 'restore-modal';
    overlay.innerHTML = `
      <div class="modal-sheet" role="dialog" aria-modal="true" aria-labelledby="restore-title">
        <div class="modal-handle"></div>
        <h2 class="section-title" id="restore-title">Restore from GitHub</h2>
        <p>Select a backup to preview before restoring it.</p>
        <div class="revision-list">
          ${revisions.slice(0, 20).map((r, i) => `
            <button class="revision-item" data-index="${i}">${new Date(r.committed_at).toLocaleString('en-GB')}</button>`).join('')}
        </div>
        <button class="btn-text" id="restore-cancel">Cancel</button>
      </div>`;
    document.body.appendChild(overlay);
    const cancel = overlay.querySelector('#restore-cancel');
    requestAnimationFrame(() => { overlay.classList.add('active'); cancel.focus(); });
    const close = () => {
      overlay.classList.remove('active');
      this.container.querySelector('#restore-gh-btn')?.focus();
      setTimeout(() => overlay.remove(), 350);
    };
    overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
    cancel.addEventListener('click', close);
    overlay.querySelectorAll('.revision-item').forEach(button => {
      button.addEventListener('click', async () => {
        close();
        message('Downloading backup…');
        try {
          const version = revisions[button.dataset.index].version;
          const payload = await Backup.downloadFromGist(data.githubToken, data.gistId, version);
          await this._confirmRestore(payload, 'GitHub', message, data.gistId);
        } catch { message('Could not download that backup.', true); }
      });
    });
  },

  async _confirmRestore(payload, source, message, gistId) {
    const error = Backup.validate(payload);
    if (error) return message(error, true);
    const summary = Backup.summarize(payload);
    const when = typeof summary.exportedAt === 'string' && Number.isFinite(Date.parse(summary.exportedAt))
      ? new Date(summary.exportedAt).toLocaleString('en-GB') : 'unknown date';
    const streak = Number.isSafeInteger(summary.streak) ? summary.streak : 0;
    message('');
    const ok = await Components.confirmSheet({
      title: `Restore from ${source}?`,
      message: `${when} · ${summary.wordsLearned} words started · ${streak}-day streak · ${summary.writings} entries · ${summary.personal} personal word${summary.personal === 1 ? '' : 's'} · ${summary.lists} list${summary.lists === 1 ? '' : 's'}. This replaces your learning data, personal words, lists and settings on this device.${gistId ? " Future backups will use this Gist." : ""}`,
      confirmLabel: 'Restore backup', danger: true
    });
    if (!ok) return;
    try {
      await Backup.import(payload, 'replace');
      if (gistId) await DB.updateSettings({ gistId, lastBackupDate: null, lastBackupStatus: null });
      await App.clearSession();
      location.reload();
    } catch (error) { message('Restore failed. ' + error.message, true); }
  }
};
