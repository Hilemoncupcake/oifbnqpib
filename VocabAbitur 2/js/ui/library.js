const LibraryUI = {
  container: null,
  activeCategory: null,
  unit: null,
  listId: null,
  level: null,
  statusFilter: 'all',
  searchQuery: '',
  sort: 'az',
  PAGE_SIZE: 60,

  init(container) {
    this.container = container;
    document.addEventListener('favoritechange', ({ detail }) => {
      const { wordId, isFavorite } = detail;
      if (this.progressMap?.[wordId]) this.progressMap[wordId].isFavorite = isFavorite;
      const current = SessionManager.state?.progressMap?.[wordId];
      if (current) current.isFavorite = isFavorite;
      document.querySelectorAll('.library-star').forEach(button => {
        if (button.dataset.wordId === wordId) button.setAttribute('aria-pressed', String(isFavorite));
      });
      if (this.statusFilter === 'fav' && this.container.querySelector('#word-list')) this._renderList();
    });
  },

  async render() {
    const [words, progress, settings, lists] = await Promise.all([
      DB.getAll('words'), DB.getAll('progress'), DB.getSettings(), ClassLists.all()
    ]);
    this.allWords = words.sort((a, b) => a.term.localeCompare(b.term, 'en'));
    this.progressMap = Object.fromEntries(progress.map(p => [p.wordId, p]));
    this.showGerman = settings.showGermanHints;
    this.lists = lists;
    if (!lists.some(l => l.id === this.listId)) this.listId = null;

    const filters = [['all', 'All'], ['new', 'New'], ['learned', 'Started'], ['due', 'Due'], ['fav', 'Favourites'], ['mine', 'My words']];
    this.container.innerHTML = `
      <header class="library-heading">
        <div>
          <h1 class="page-title">Library</h1>
          <p>${words.length} words across ${Object.keys(CATEGORIES).length} topics</p>
        </div>
        <div class="library-actions">
          <button type="button" class="btn-secondary" id="import-list">${icon('layers',17)} Import list</button>
          <button class="btn-secondary" id="add-word">${icon('pen',17)} Add word</button>
          <button class="btn-primary" id="practise-list" title="Practise up to 10 random words from these results"></button>
        </div>
      </header>
      <div class="library-controls">
        <div class="library-search">
          ${icon('search', 20)}
          <input type="search" id="library-search" aria-label="Search for words and phrases"
            placeholder="Search for words and phrases" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false">
          <button type="button" class="hidden" id="library-search-clear" aria-label="Clear search">${icon('x', 18)}</button>
        </div>
        <div class="library-select">
          ${icon('filter', 18)}
          <select id="library-topic" aria-label="Filter by topic">
            <option value="">All topics</option>
            ${lists.length ? `<optgroup label="My class lists">${lists.map(l => `<option value="${l.id}" ${l.id === this.listId ? 'selected' : ''}>${ProgressUI._escape(l.title)} (${l.wordIds.length})</option>`).join('')}</optgroup>` : ''}
            <optgroup label="Class chapters">
              ${COURSE.map((c,i) => `<option value="unit-${i}" ${this.unit === i ? 'selected' : ''}>${i+1}. ${c.title}</option>`).join('')}
            </optgroup>
            <optgroup label="Categories">
            ${Object.entries(CATEGORIES).map(([key, cat]) =>
              `<option value="${key}" ${this.activeCategory === key ? 'selected' : ''}>${cat.name}</option>`).join('')}
            </optgroup>
          </select>
          ${icon('chevron-down', 16)}
        </div>
      </div>
      <div id="class-list-actions"></div>
      <div class="library-filters">
        <div class="library-status" role="group" aria-label="Filter words">
          ${filters.map(([id, label]) => `
            <button type="button" data-status="${id}" aria-pressed="${this.statusFilter === id}">
              ${id === 'fav' ? icon('star', 15) : ''}${label}
            </button>`).join('')}
        </div>
        <div class="library-result-info">
          <select id="level-filter" aria-label="Active vocabulary level">
            <option value="">All levels</option>
            ${Learning.levels.slice(1).map((level,i) => `<option value="${i+1}" ${this.level === i+1 ? 'selected' : ''}>${level}</option>`).join('')}
          </select>
          <span id="library-count" role="status"></span>
          <button class="btn-text" id="library-reset">Reset filters</button>
        </div>
      </div>
      <div class="library-table card">
        <div class="library-columns">
          <button type="button" id="library-sort"></button>
          <span>Definition</span><span>Topic</span><span>Stage</span>
        </div>
        <ul id="word-list"></ul>
      </div>`;

    this.container.querySelector('#library-search').value = this.searchQuery;
    this._bindShell();
    this._renderList();
  },

  _bindShell() {
    const root = this.container;
    const input = root.querySelector('#library-search');
    root.querySelector('#import-list').onclick = () => ListImportUI.open(this.lists.find(l => l.id === this.listId));
    root.querySelector('#add-word').onclick = () => PersonalWords.edit();
    const levelFilter = root.querySelector('#level-filter');
    levelFilter.onchange = () => {
      this.level = Number(levelFilter.value) || null;
      this._renderList();
    };
    const topic = root.querySelector('#library-topic');
    input.addEventListener('input', () => {
      this.searchQuery = input.value;
      this._renderList();
    });
    root.querySelector('#library-search-clear').addEventListener('click', () => {
      this.searchQuery = input.value = '';
      this._renderList();
      input.focus();
    });
    topic.addEventListener('change', () => {
      this.listId = topic.value.startsWith('list_') ? topic.value : null;
      this.unit = topic.value.startsWith('unit-') ? Number(topic.value.slice(5)) : null;
      this.activeCategory = this.unit === null && !this.listId ? topic.value || null : null;
      this._renderList();
    });
    root.querySelectorAll('[data-status]').forEach(button => {
      button.addEventListener('click', () => {
        this.statusFilter = button.dataset.status;
        this._renderList();
      });
    });
    root.querySelector('#library-reset').addEventListener('click', () => {
      this.searchQuery = input.value = topic.value = '';
      this.statusFilter = 'all';
      this.activeCategory = this.listId = this.level = this.unit = null;
      levelFilter.value = '';
      this._renderList();
      input.focus();
    });
    root.querySelector('#library-sort').addEventListener('click', () => {
      this.sort = this.sort === 'az' ? 'za' : 'az';
      this._renderList();
    });
    root.querySelector('#practise-list').addEventListener('click', async (event) => {
      const button = event.currentTarget;
      const ids = Formats._shuffle(this._filtered).slice(0, 10).map(word => word.id);
      if (!ids.length) return;
      button.disabled = true;
      const label = this.listId ? 'Class list' : COURSE[this.unit]?.title || CATEGORIES[this.activeCategory]?.name || (this.statusFilter === 'fav' ? 'Favourites' : 'Library practice');
      try {
        await TodayUI.startSelection(ids, label);
      } finally {
        button.disabled = !this._filtered.length;
      }
    });
    root.querySelector('#word-list').addEventListener('click', event => {
      const button = event.target.closest('.library-star');
      if (button) return this.toggleFavourite(button);
      const entry = event.target.closest('.library-entry');
      if (entry) this.showWord(entry.dataset.wordId);
    });
  },

  _normalise(text) {
    return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/ß/g, 'ss').replace(/’/g, "'").trim();
  },

  _filterWords(words, progressMap) {
    const query = this._normalise(this.searchQuery);
    const endOfDay = new Date().setHours(23, 59, 59, 999);
    // Keep headword and translation hits ahead of matches inside a longer definition.
    const selected = this.lists?.find(l => l.id === this.listId);
    const allowed = selected && new Set(selected.wordIds);
    const exact = [], partial = [], related = [];
    for (const word of words) {
      if (allowed && !allowed.has(word.id)) continue;
      const progress = progressMap[word.id];
      if (this.level && Learning.level(progress) !== this.level) continue;
      if (this.statusFilter === 'mine' && !word.custom) continue;
      if (this.unit !== null && word.unit !== this.unit && !COURSE[this.unit].terms.includes(word.term)) continue;
      if (this.activeCategory && this.activeCategory !== word.categoryKey) continue;
      if (this.statusFilter === 'fav' && !progress?.isFavorite) continue;
      if (this.statusFilter === 'learned' && (!progress || progress.isNew)) continue;
      if (this.statusFilter === 'new' && progress && !progress.isNew) continue;
      if (this.statusFilter === 'due' && (!progress || progress.isNew || !(Date.parse(progress.nextReviewDate) <= endOfDay))) continue;

      if (!query) { exact.push(word); continue; }
      const term = this._normalise(word.term);
      const hint = this._normalise(word.germanHint || '');
      if (term === query || hint === query) exact.push(word);
      else if (term.includes(query) || hint.includes(query)) partial.push(word);
      else if ([word.definition, ...(word.synonyms || []), ...Object.values(word.wordForms || {})]
        .some(value => this._normalise(value).includes(query))) related.push(word);
    }
    const groups = [exact, partial, related];
    if (this.sort === 'za') groups.forEach(group => group.reverse());
    return groups.flat();
  },

  _renderList() {
    const root = this.container;
    this._observer?.disconnect();
    this._filtered = this._filterWords(this.allWords, this.progressMap);
    this._shown = 0;
    const count = this._filtered.length;
    const n = Math.min(count, 10);
    const practice = root.querySelector('#practise-list');
    practice.innerHTML = `${icon('play', 16)} ${n ? `Practise ${n} ${n === 1 ? 'word' : 'words'}` : 'Practise'}`;
    practice.disabled = !n;
    root.querySelector('#library-count').textContent = `${count} ${count === 1 ? 'word' : 'words'}`;
    root.querySelector('#library-search-clear').classList.toggle('hidden', !this.searchQuery);
    ListImportUI.actions(root.querySelector('#class-list-actions'),this.lists.find(l => l.id === this.listId));
    const filtered = this.listId || this.unit !== null || this.level || this.searchQuery || this.activeCategory || this.statusFilter !== 'all';
    root.querySelector('#library-reset').classList.toggle('hidden', !filtered);
    root.querySelectorAll('[data-status]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.status === this.statusFilter));
    });

    const sort = root.querySelector('#library-sort');
    sort.textContent = this.sort === 'az' ? 'Word ↑' : 'Word ↓';
    sort.setAttribute('aria-label', this.sort === 'az' ? 'Sort from Z to A' : 'Sort from A to Z');
    root.querySelector('.library-columns').classList.toggle('hidden', !count);
    const list = root.querySelector('#word-list');
    if (!count) {
      const favourites = this.statusFilter === 'fav' && !this.searchQuery.trim() && !this.activeCategory;
      const due = this.statusFilter === 'due' && !this.searchQuery.trim() && !this.activeCategory;
      list.innerHTML = `<li class="library-empty">${icon(favourites ? 'star' : due ? 'check' : 'search', 26)}
        <h2>${favourites ? 'No favourites yet' : due ? 'No words due today' : 'No matches'}</h2>
        <p>${favourites ? 'Star a word to save it here for a practice session.' :
          due ? 'Words you have started will appear here when it’s time to review them.' :
          'Try another word or clear your filters.'}</p></li>`;
      return;
    }
    list.replaceChildren();
    this._appendPage();
  },

  _appendPage() {
    const list = this.container.querySelector('#word-list');
    const next = this._filtered.slice(this._shown, this._shown + this.PAGE_SIZE);
    this._shown += next.length;
    list.querySelector('.list-sentinel')?.remove();
    list.insertAdjacentHTML('beforeend', next.map(w =>
      Components.wordRow(w, this.progressMap[w.id], this.showGerman)).join(''));
    if (this._shown >= this._filtered.length) return;

    list.insertAdjacentHTML('beforeend', `<li class="list-sentinel"><button class="btn-text">
      Show more (${this._filtered.length - this._shown} left)</button></li>`);
    const sentinel = list.querySelector('.list-sentinel');
    const more = () => {
      if (!sentinel.isConnected) return;
      this._observer?.disconnect();
      this._appendPage();
    };
    sentinel.querySelector('button').addEventListener('click', more);
    if ('IntersectionObserver' in window) {
      this._observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) more();
      }, { rootMargin: '350px' });
      this._observer.observe(sentinel);
    }
  },

  favouriteButton(word, active) {
    return `<button type="button" class="library-star" data-word-id="${word.id}" aria-pressed="${!!active}"
      aria-label="Favourite ${word.term}" title="Toggle favourite">${icon('star', 20)}</button>`;
  },

  async toggleFavourite(button) {
    const wordId = button.dataset.wordId;
    const isFavorite = button.getAttribute('aria-pressed') !== 'true';
    button.disabled = true;
    try {
      await DB.updateProgress(wordId, { isFavorite });
      document.dispatchEvent(new CustomEvent('favoritechange', { detail: { wordId, isFavorite } }));
    } finally {
      button.disabled = false;
    }
  },

  async showWord(wordId) {
    const [word, progress] = await Promise.all([DB.getWordById(wordId), DB.getProgressForWord(wordId)]);
    if (word && progress) await this._showWordDetail(word, progress);
  },

  async _showWordDetail(word, progress) {
    const settings = await DB.getSettings();
    document.getElementById('word-modal')?.remove();
    const html = Components.modal(Components.wordDetail(word, progress, settings.showGermanHints));
    document.body.insertAdjacentHTML('beforeend', html);
    const modal = document.getElementById('word-modal');
    modal.querySelector('.modal-sheet').setAttribute('aria-labelledby', 'detail-term');
    if (progress.personalSentence) modal.querySelector('#detail-sentence').textContent = progress.personalSentence;
    if (Speech.supported()) Speech.bind(modal);
    modal.querySelector('.library-star').addEventListener('click', e => this.toggleFavourite(e.currentTarget));
    this._bindSighting(modal, word, progress);
    if (word.custom) {
      modal.querySelector('.word-detail').insertAdjacentHTML('beforeend', '<button class="btn-secondary mt-16" id="edit-word">Edit my word</button>');
      modal.querySelector('#edit-word').onclick = () => { modal.remove(); PersonalWords.edit(word); };
    }
    requestAnimationFrame(() => requestAnimationFrame(() => modal.classList.add('active')));

    const close = () => {
      modal.classList.remove('active');
      setTimeout(() => modal.remove(), 350);
    };
    modal.addEventListener('click', e => { if (e.target === modal) close(); });
    modal.querySelector('#modal-close').addEventListener('click', close);
  },

  _bindSighting(modal, word, progress) {
    const button = modal.querySelector('#sighting-btn');
    const form = modal.querySelector('#sighting-form');
    const input = modal.querySelector('#sighting-where');
    const save = modal.querySelector('#sighting-save');
    const list = modal.querySelector('.detail-sightings');
    const showNotes = async () => {
      const notes = (await DB.getAll('writings'))
        .filter(item => item.type === 'sighting' && item.wordId === word.id && item.text)
        .sort((a, b) => new Date(b.date) - new Date(a.date));
      list.replaceChildren();
      for (const note of notes) {
        const row = document.createElement('p');
        row.textContent = `${new Date(note.date).toLocaleDateString('en-GB')} · ${note.text}`;
        list.appendChild(row);
      }
    };
    if (progress.sightings) showNotes();
    button.addEventListener('click', () => {
      const hidden = form.classList.toggle('hidden');
      button.setAttribute('aria-expanded', String(!hidden));
      if (!hidden) input.focus();
    });
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (save.disabled) return;
      save.disabled = true;
      const count = Number(progress.sightings || 0) + 1;
      const date = new Date().toISOString();
      try {
        await DB.put('writings', {
          id: `s_${Date.now()}_${word.id}`, wordId: word.id,
          type: 'sighting', text: input.value.trim(), date
        });
        await DB.updateProgress(word.id, { sightings: count, lastSightingDate: date });
        progress.sightings = count;
        if (this.progressMap?.[word.id]) this.progressMap[word.id].sightings = count;
        const seen = this.container.querySelector(`.library-entry[data-word-id="${word.id}"] .library-seen`);
        if (seen) seen.hidden = false;
        form.classList.add('hidden');
        button.setAttribute('aria-expanded', 'false');
        button.innerHTML = `${icon('check', 18)} Seen in context · ${count}`;
        input.value = '';
        button.focus();
        await showNotes();
      } finally {
        save.disabled = false;
      }
    });
  }
};
