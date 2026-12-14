const App = {
  VERSION: 22,
  views: { today: TodayUI, exam: ExamUI, library: LibraryUI, radar: RadarUI, progress: ProgressUI, settings: SettingsUI },

  async init() {
    this.applyTheme('system');
    await DB.init();
    await DB.importVocabulary();
    const settings = await DB.getSettings();
    this.applyTheme(settings.theme || 'system');
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => this.applyTheme(this.theme));
    Speech.init(settings);
    AI.init(settings);
    for (const [tab, view] of Object.entries(this.views)) view.init(document.getElementById(tab + '-screen'));
    document.querySelectorAll('[data-tab]').forEach(btn => {
      if (btn.dataset.icon) btn.insertAdjacentHTML('afterbegin', icon(btn.dataset.icon, btn.dataset.tab === 'settings' ? 22 : 19));
      btn.addEventListener('click', () => this.showTab(btn.dataset.tab));
    });
    this.observeDialogs();
    this.showTab('today');
    window.addEventListener('online', async () => {
      const current = await DB.getSettings();
      if (current.githubToken && current.lastBackupStatus === 'error') Backup.maybeAutoBackup(true);
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.tab === 'today' && !TodayUI._inSession &&
          TodayUI.day !== new Date().toDateString()) TodayUI.render();
    });
  },

  async checkForUpdates() {
    if (!navigator.serviceWorker || navigator.onLine === false) throw new Error('Updates unavailable.');
    let timer, worker, onState, channel;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Update check timed out.')), 20000);
    });
    const wait = operation => Promise.race([operation, timeout]);
    try {
      const scope = new URL('./', location.href).href;
      let registration = await wait(navigator.serviceWorker.getRegistration(scope));
      if (registration?.scope === scope) await wait(registration.update());
      else registration = await wait(navigator.serviceWorker.register('sw.js'));

      // The update check can finish before the new worker has cached the app.
      worker = registration.installing || registration.waiting || registration.active;
      if (!worker) throw new Error('No app worker available.');
      await wait(new Promise((resolve, reject) => {
        onState = () => {
          if (worker.state === 'activated') resolve();
          if (worker.state === 'redundant') reject(new Error('Update failed.'));
        };
        worker.addEventListener('statechange', onState);
        onState();
      }));

      // A newer worker may already be active while the open page runs older code.
      channel = new MessageChannel();
      return await wait(new Promise((resolve, reject) => {
        channel.port1.onmessage = ({ data }) => {
          if (Number.isSafeInteger(data) && data > 0) resolve(data);
          else reject(new Error('Unknown app version.'));
        };
        worker.postMessage('app-version', [channel.port2]);
      }));
    } finally {
      clearTimeout(timer);
      if (onState) worker.removeEventListener('statechange', onState);
      channel?.port1.close();
    }
  },

  applyTheme(mode) {
    this.theme = mode;
    const dark = mode === 'dark' || (mode === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.querySelectorAll('meta[name=theme-color]').forEach(el => el.content = dark ? '#191924' : '#ffffff');
  },

  async setTheme(mode) {
    this.applyTheme(mode);
    await DB.updateSettings({ theme: mode });
  },

  async updateStreak(stats) {
    const count = SessionManager.activeStreak(stats || await DB.getStats());
    const btn = document.querySelector('.streak-link');
    btn.innerHTML = icon('flame', 23) + `<span>${count} day${count === 1 ? '' : 's'}</span>`;
    btn.setAttribute('aria-label', `Study streak, ${count} days. View progress`);
  },

  reveal(tab) {
    if (this.tab !== tab) Speech.cancel();
    this.tab = tab;
    document.querySelectorAll('.tab-btn, .settings-link').forEach(button => {
      const current = button.dataset.tab === tab;
      button.classList.toggle('active', current);
      if (current) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    for (const [key, view] of Object.entries(this.views)) view.container.classList.toggle('hidden', key !== tab);
  },

  async showTab(tab) {
    this.reveal(tab);
    const view = this.views[tab];
    // Preserve the actual form and feedback while looking up a word in another tab.
    if (tab === 'today' && TodayUI._inSession) {
      TodayUI.refreshSettings();
      return;
    }
    // Hide stale controls until the asynchronous read has delivered the new view.
    view.container.replaceChildren();
    view.container.scrollTop = 0;
    await view.render();
  },

  openCategory(categoryKey) {
    return this.openLibrary({ activeCategory: categoryKey });
  },

  openLibrary(filters = {}) {
    Object.assign(LibraryUI, { activeCategory: null, listId: null, unit: null, level: null, statusFilter: 'all', searchQuery: '', ...filters });
    return this.showTab('library');
  },

  clearSession() {
    TodayUI.stop();
    TodayUI.day = null;
    TodayUI.container.replaceChildren();
    return DB.delete('stats', 'session');
  },

  // All sheets use the same keyboard behaviour, including nested confirmations.
  observeDialogs() {
    const app = document.getElementById('app');
    const previous = new WeakMap();
    const top = () => [...document.querySelectorAll('.modal-overlay')].pop();
    new MutationObserver(records => {
      for (const record of records) {
        for (const el of record.addedNodes) {
          if (!el.matches?.('.modal-overlay')) continue;
          previous.set(el, document.activeElement);
          const sheet = el.querySelector('.modal-sheet') || el;
          sheet.setAttribute('role', 'dialog');
          sheet.setAttribute('aria-modal', 'true');
          if (!sheet.hasAttribute('aria-label')) sheet.setAttribute('aria-label',
            sheet.querySelector('h2,.confirm-title,.section-title,.word-term')?.textContent || 'Details');
          sheet.tabIndex = -1;
          sheet.focus({ preventScroll: true });
        }
        for (const el of record.removedNodes) {
          if (previous.has(el) && !top()) {
            app.inert = false;
            previous.get(el)?.focus({ preventScroll: true });
          }
        }
      }
      app.inert = !!top();
    }).observe(document.body, { childList: true });
    document.addEventListener('keydown', e => {
      const dialog = top();
      if (!dialog || e.defaultPrevented) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        dialog.click();
      }
      if (e.key === 'Tab') {
        const focusable = [...dialog.querySelectorAll('button:enabled,input:enabled,textarea:enabled,select:enabled,a[href]')]
          .filter(b => b.getClientRects().length);
        const first = focusable[0], last = focusable.at(-1);
        if (!first) return;
        if (e.shiftKey && (document.activeElement === first || document.activeElement.tabIndex < 0)) {
          e.preventDefault(); last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault(); first.focus();
        }
      }
    });
  }
};

document.addEventListener('DOMContentLoaded', () => App.init().catch(error => {
  console.error(error);
  document.getElementById('today-screen').innerHTML = `<div class="card">
    <h1 class="page-title">Couldn’t load your vocabulary</h1>
    <p>Allow local storage for this site and try again.</p>
    <button class="btn-primary mt-16" onclick="location.reload()">Try again</button></div>`;
}));

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(console.warn));
}
