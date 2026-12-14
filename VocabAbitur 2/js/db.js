const DB = {
  name: 'VocabAbiturDB',
  version: 2,
  db: null,

  // Fields added to every progress record in schema v2 (Phase 1 mastery stages).
  // Kept in one place so migration, importVocabulary and resetAllProgress agree.
  STAGE_DEFAULTS: {
    stage: 1,                 // 1 = recognise, 2 = retrieve, 3 = use
    stageStreak: 0,           // consecutive correct answers at the current stage
    lastQuestionType: null,
    recentQuestionTypes: [],  // last 3 type ids, for variety
    personalSentence: null,   // the learner's own example (Phase 5)
    personalSentenceDate: null,
    sightings: 0,             // Phase 6
    lastSightingDate: null,
    missionUses: 0,           // Phase 6
    typedCorrect: 0,          // correct answers on productive (typed) types (Phase 3)
    typedTotal: 0,
    upgradeCorrect: 0,        // Phase 4
    upgradeTotal: 0
  },

  // Every setting the app relies on. getSettings() merges any missing keys into
  // an existing record so users upgraded from an older version never hit
  // undefined values as later phases add settings.
  DEFAULT_SETTINGS: {
    id: 'user',
    dailyNewWordCount: 10,
    examPlan: null,
    showGermanHints: false,
    hasCompletedOnboarding: true,
    theme: 'system',
    // Audio (Phase 2). autoSpeak reads the word aloud after each answer.
    autoSpeak: false,
    speechRate: 0.9,
    speechVoice: null, // voiceURI of the preferred voice, or null for the default
    // Writing tasks per session (Phase 5): 0 / 1 / 2 / 3.
    writingTasksPerSession: 2,
    // Backup (Phase 8). The token is stored locally and never leaves the device
    // except in the Authorization header of the user's own GitHub requests.
    githubToken: null,
    gistId: null,
    lastBackupDate: null,
    lastBackupStatus: null,
    // Optional AI feedback (Phase 10). Off by default; the app is fully usable
    // without it. Keys stay on this device, are sent only to the chosen API,
    // and are never included in a backup.
    aiEnabled: false,
    aiSaveMistakes: true,
    aiProvider: 'anthropic',   // key in AI.PROVIDERS: 'anthropic' | 'gemini'
    anthropicApiKey: null,
    geminiApiKey: null,
    aiModel: null              // optional override; null uses the provider default
  },

  async init() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.name, this.version);

      request.onupgradeneeded = (e) => {
        const db = e.target.result;
        const tx = e.target.transaction; // the versionchange transaction
        const oldVersion = e.oldVersion;

        // --- v1 stores (also created fresh on a brand-new install) ---
        if (!db.objectStoreNames.contains('words')) {
          db.createObjectStore('words', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('progress')) {
          const progressStore = db.createObjectStore('progress', { keyPath: 'wordId' });
          progressStore.createIndex('nextReviewDate', 'nextReviewDate');
          progressStore.createIndex('isNew', 'isNew');
          progressStore.createIndex('categoryKey', 'categoryKey');
          progressStore.createIndex('isFavorite', 'isFavorite');
        }
        if (!db.objectStoreNames.contains('stats')) {
          db.createObjectStore('stats', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'id' });
        }

        // --- v2 additions ---
        if (!db.objectStoreNames.contains('writings')) {
          db.createObjectStore('writings', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('missions')) {
          db.createObjectStore('missions', { keyPath: 'date' });
        }

        // Migrate existing progress records 1 -> 2 WITHOUT data loss: add the
        // new stage fields to every record, never overwriting existing values.
        if (oldVersion >= 1 && oldVersion < 2) {
          const store = tx.objectStore('progress');
          store.openCursor().onsuccess = (ev) => {
            const cursor = ev.target.result;
            if (!cursor) return;
            const p = cursor.value;
            for (const [k, v] of Object.entries(DB.STAGE_DEFAULTS)) {
              if (p[k] === undefined) p[k] = Array.isArray(v) ? [] : v;
            }
            cursor.update(p);
            cursor.continue();
          };
        }
      };

      request.onsuccess = (e) => {
        this.db = e.target.result;
        resolve();
      };

      request.onerror = (e) => reject(e.target.error);
    });
  },

  // A brand-new progress record with all fields (v1 + v2 stage fields).
  _freshProgress(word) {
    return Object.assign({
      wordId: word.id,
      categoryKey: word.categoryKey,
      easeFactor: 2.5,
      interval: 0,
      repetitions: 0,
      nextReviewDate: new Date().toISOString(),
      isNew: true,
      isLearned: false,
      isFavorite: false,
      lastSeenDate: null,
      totalReviews: 0,
      correctReviews: 0
    }, JSON.parse(JSON.stringify(this.STAGE_DEFAULTS)));
  },

  _tx(storeName, mode = 'readonly') {
    const tx = this.db.transaction(storeName, mode);
    return tx.objectStore(storeName);
  },

  async get(storeName, key) {
    return new Promise((resolve, reject) => {
      const request = this._tx(storeName).get(key);
      request.onsuccess = () => resolve(request.result);
      request.onerror = (e) => reject(e.target.error);
    });
  },

  async getAll(storeName) {
    return new Promise((resolve, reject) => {
      const request = this._tx(storeName).getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = (e) => reject(e.target.error);
    });
  },

  async put(storeName, value) {
    return new Promise((resolve, reject) => {
      const request = this._tx(storeName, 'readwrite').put(value);
      request.onsuccess = () => resolve(request.result);
      request.onerror = (e) => reject(e.target.error);
    });
  },

  async putAll(storeName, values) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      values.forEach(v => store.put(v));
      tx.oncomplete = () => resolve();
      tx.onerror = (e) => reject(e.target.error);
    });
  },

  async delete(storeName, key) {
    return new Promise((resolve, reject) => {
      const request = this._tx(storeName, 'readwrite').delete(key);
      request.onsuccess = () => resolve();
      request.onerror = (e) => reject(e.target.error);
    });
  },

  async clear(storeName) {
    return new Promise((resolve, reject) => {
      const request = this._tx(storeName, 'readwrite').clear();
      request.onsuccess = () => resolve();
      request.onerror = (e) => reject(e.target.error);
    });
  },

  async count(storeName) {
    return new Promise((resolve, reject) => {
      const request = this._tx(storeName).count();
      request.onsuccess = () => resolve(request.result);
      request.onerror = (e) => reject(e.target.error);
    });
  },

  async getByIndex(storeName, indexName, value) {
    return new Promise((resolve, reject) => {
      const store = this._tx(storeName);
      const index = store.index(indexName);
      const request = index.getAll(value);
      request.onsuccess = () => resolve(request.result);
      request.onerror = (e) => reject(e.target.error);
    });
  },

  async getSettings() {
    let settings = await this.get('settings', 'user');
    if (!settings) {
      settings = Object.assign({}, this.DEFAULT_SETTINGS);
      await this.put('settings', settings);
      return settings;
    }
    // Merge in any keys added by later app versions.
    let changed = false;
    for (const [k, v] of Object.entries(this.DEFAULT_SETTINGS)) {
      if (settings[k] === undefined) { settings[k] = v; changed = true; }
    }
    if (changed) await this.put('settings', settings);
    return settings;
  },

  // Weekly streak-freeze fields (Phase 6) are merged into older records here.
  DEFAULT_STATS: {
    id: 'user',
    currentStreak: 0,
    longestStreak: 0,
    lastSessionDate: null,
    totalSessionsCompleted: 0,
    totalWordsLearned: 0,
    totalReviewsDone: 0,
    freezesAvailable: 1,
    lastFreezeReset: null,
    sessionDates: []          // local "YYYY-MM-DD" practice days, last 60
  },

  async getStats() {
    let stats = await this.get('stats', 'user');
    if (!stats) {
      stats = Object.assign({}, this.DEFAULT_STATS, { firstLaunchDate: new Date().toISOString() });
      await this.put('stats', stats);
      return stats;
    }
    let changed = false;
    for (const [k, v] of Object.entries(this.DEFAULT_STATS)) {
      if (stats[k] === undefined) { stats[k] = v; changed = true; }
    }
    if (changed) await this.put('stats', stats);
    return stats;
  },

  // --- Missions (Phase 6) ---
  async getOpenMissions() {
    const all = await this.getAll('missions');
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 1); // include yesterday
    const cutoffKey = SessionManager._localDayKey(cutoff);
    return all
      .filter(m => !m.completed && m.date >= cutoffKey)
      .sort((a, b) => a.date.localeCompare(b.date)); // oldest first
  },

  // Real use is the strongest possible review: bump the SM-2 interval by 1.3
  // (capped at a year) and record the mission use.
  async recordMissionUse(wordId) {
    const p = await this.get('progress', wordId);
    if (!p) return;
    const newInterval = Math.min(365, Math.max(1, Math.round((p.interval || 1) * 1.3)));
    const next = new Date();
    next.setDate(next.getDate() + newInterval);
    next.setHours(0, 0, 0, 0);
    Object.assign(p, {
      ...Learning.evidence(p, true, { applied: true }),
      missionUses: (p.missionUses || 0) + 1,
      interval: newInterval,
      nextReviewDate: next.toISOString()
    });
    await this.put('progress', p);
    return p;
  },

  // Commit related writes together so an interrupted update cannot leave half a backup.
  commit(stores, write) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(stores, 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error || new Error('Data could not be saved.'));
      try { write(name => tx.objectStore(name)); }
      catch (error) { tx.abort(); reject(error); }
    });
  },

  async importVocabulary() {
    const { words, version } = VOCABULARY_DATA;
    const [meta, count, progress] = await Promise.all([
      this.get('settings', 'vocabulary'), this.count('words'), this.getAll('progress')
    ]);
    if (meta?.version === version && count === words.length + progress.filter(p => p.wordId.startsWith('own_')).length && progress.length === count) return;
    const ids = new Set(progress.map(p => p.wordId));
    await this.commit(['words', 'progress', 'settings'], store => {
      // Older versions did not store the first study date. One recorded attempt
      // is the only case where the last review unambiguously gives us that day.
      for (const row of progress) {
        if (!row.firstStudied && row.totalReviews === 1 && row.lastSeenDate && !row.isNew) {
          store('progress').put({ ...row, firstStudied: SessionManager._localDayKey(new Date(row.lastSeenDate)) });
        }
      }
      for (const word of words) {
        store('words').put(word);
        if (!ids.has(word.id)) store('progress').put(this._freshProgress(word));
      }
      store('settings').put({ id: 'vocabulary', version });
    });
  },

  async getDueReviews() {
    const all = await this.getAll('progress');
    const now = new Date();
    now.setHours(23, 59, 59, 999);
    return all.filter(p => !p.isNew && new Date(p.nextReviewDate) <= now);
  },

  // Round-robin across categories, rotating the starting category each day.
  pickNewWords(all, count, today = new Date()) {
    const groups = new Map();
    for (const word of all) {
      if (!word.isNew) continue;
      if (!groups.has(word.categoryKey)) groups.set(word.categoryKey, []);
      groups.get(word.categoryKey).push(word);
    }
    const pools = [...groups.values()];
    const start = today.getDate() % pools.length;
    const selected = [];
    while (pools.length && selected.length < count) {
      const before = selected.length;
      for (let i = 0; i < pools.length && selected.length < count; i++) {
        const word = pools[(start + i) % pools.length].shift();
        if (word) selected.push(word);
      }
      if (before === selected.length) break;
    }
    return selected;
  },

  async getNewWords(count) {
    return this.pickNewWords(await this.getAll('progress'), count);
  },

  async getWordById(id) {
    return this.get('words', id);
  },

  async getProgressForWord(wordId) {
    return this.get('progress', wordId);
  },

  async updateProgress(wordId, updates) {
    const progress = await this.get('progress', wordId);
    if (!progress) return;
    Object.assign(progress, updates);
    await this.put('progress', progress);
    return progress;
  },

  async updateStats(updates) {
    const stats = await this.getStats();
    Object.assign(stats, updates);
    await this.put('stats', stats);
    return stats;
  },

  async updateSettings(updates) {
    const settings = await this.getSettings();
    Object.assign(settings, updates);
    await this.put('settings', settings);
    return settings;
  },

  async resetAllProgress() {
    const words = await this.getAll('words');
    await this.commit(['progress', 'stats', 'writings', 'missions'], store => {
      for (const name of ['progress', 'stats', 'writings', 'missions']) store(name).clear();
      words.forEach(word => store('progress').add(this._freshProgress(word)));
      store('stats').put({ ...this.DEFAULT_STATS, firstLaunchDate: new Date().toISOString() });
    });
  }
};
