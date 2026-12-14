// Writing Radar matches phrases locally. The draft stays in memory across tab changes.
const RadarUI = {
  draft: '',
  scanned: false,
  selected: 0,
  used: new Set(),
  example: 'A lot of studies show that spending time outdoors is good for our health.',

  init(container) {
    this.container = container;
    document.addEventListener('favoritechange', ({ detail: { wordId, isFavorite } }) => {
      if (this.favourites) this.favourites[wordId] = isFavorite;
    });
  },

  async openWriting(text) {
    if (this.draft.trim() && this.draft !== text) {
      const confirmed = await Components.confirmSheet({
        title: 'Replace your Radar draft?',
        message: 'Your saved writing will stay in Progress. The current text in Radar will be replaced.',
        confirmLabel: 'Open writing'
      });
      if (!confirmed) return;
    }
    this.draft = text;
    this.scanned = true;
    this.selected = 0;
    this.used.clear();
    await App.showTab('radar');
  },

  async render() {
    if (!this.words) {
      this.words = await DB.getAll('words');
      this._buildMap();
    }
    const progress = await DB.getAll('progress');
    this.favourites = Object.fromEntries(progress.map(p => [p.wordId, p.isFavorite]));
    this.container.innerHTML = `
      <header class="library-heading">
        <div>
          <h1 class="page-title">Writing Radar</h1>
          <p>Find more precise words for your next essay.</p>
        </div>
      </header>
      <div class="radar-workspace">
        <section class="radar-editor card">
          <div class="radar-row">
            <h2><label for="radar-input">Your text</label></h2>
            <button type="button" class="btn-text" id="radar-clear">Clear</button>
          </div>
          <textarea id="radar-input" rows="9" placeholder="Type or paste a paragraph in English…" spellcheck="true" autocorrect="off"></textarea>
          <div class="radar-row">
            <span id="radar-count"></span>
            <button id="radar-scan-btn" class="btn-primary">${icon('radar', 19)} Scan text</button>
          </div>
          <p class="radar-privacy">Your text is analysed on this device.</p>
        </section>
        <section class="radar-output card" aria-label="Suggestions" id="radar-results" tabindex="-1"></section>
      </div>`;

    this.input = this.container.querySelector('#radar-input');
    this.results = this.container.querySelector('#radar-results');
    this.input.value = this.draft;
    this.input.addEventListener('input', () => {
      this.draft = this.input.value;
      this._updateEditor();
      if (this.scanned) this._showIntro();
      if (!this.draft.trim()) this.used.clear();
    });
    this.container.querySelector('#radar-clear').addEventListener('click', () => {
      this.draft = this.input.value = '';
      this.used.clear();
      this._showIntro();
      this._updateEditor();
      this.input.focus();
    });
    this.container.querySelector('#radar-scan-btn').addEventListener('click', () => this._scanAndRender());
    this.results.addEventListener('click', event => this._resultClick(event));
    if (this.scanned) this._scanAndRender(true);
    else this._showIntro();
    this._updateEditor();
  },

  _updateEditor() {
    const total = this.draft.match(/[a-zÀ-ž]+(?:[’'-][a-zÀ-ž]+)*/gi)?.length || 0;
    this.container.querySelector('#radar-count').textContent = `${total} ${total === 1 ? 'word' : 'words'}`;
    this.container.querySelector('#radar-clear').disabled = !this.draft;
    this.container.querySelector('#radar-scan-btn').disabled = !this.draft.trim();
    const example = this.container.querySelector('#radar-example');
    if (example) example.classList.toggle('hidden', !!this.draft.trim());
  },

  _showIntro() {
    this.scanned = false;
    this.selected = 0;
    this.results.innerHTML = `
      <div class="radar-introduction">
        <div class="radar-symbol">${icon('sparkles', 24)}</div>
        <h2>From everyday to academic</h2>
        <p>Scan your draft to see alternatives and learn when each one fits.</p>
        <div class="radar-preview">
          <p><span>A lot of</span> studies <span>show</span> that spending time outdoors is <span>good</span> for our health.</p>
          <p><strong>Numerous</strong> studies <strong>demonstrate</strong> that spending time outdoors is <strong>beneficial</strong> for our health.</p>
        </div>
        <button type="button" class="btn-text ${this.draft.trim() ? 'hidden' : ''}" id="radar-example">
          Try this example ${icon('arrow-right', 17)}
        </button>
      </div>`;
  },

  _buildMap() {
    // Limit inflections to real word forms. Broad suffix rules previously matched “goods” as “good”.
    const forms = {
      cause: ['causes', 'caused', 'causing'], change: ['changes', 'changed', 'changing'],
      show: ['shows', 'shown', 'showed', 'showing'], help: ['helps', 'helped', 'helping'],
      say: ['says', 'said', 'saying'], think: ['thinks', 'thought', 'thinking'],
      increase: ['increases', 'increased', 'increasing'], decrease: ['decreases', 'decreased', 'decreasing'],
      limit: ['limits', 'limited', 'limiting'], weaken: ['weakens', 'weakened', 'weakening'],
      worsen: ['worsens', 'worsened', 'worsening'],
      idea: ['ideas'], problem: ['problems'], result: ['results'], difference: ['differences']
    };
    this.plainMap = new Map();
    for (const word of this.words) {
      if (!word.plainAlternative) continue;
      const key = word.plainAlternative.toLowerCase();
      if (!this.plainMap.has(key)) this.plainMap.set(key, []);
      this.plainMap.get(key).push(word);
    }
    this.variants = new Map();
    for (const key of this.plainMap.keys()) {
      for (const form of [key, ...(forms[key] || [])]) this.variants.set(form, key);
    }
    // Longest first avoids duplicate suggestions for “very important” and “important”.
    const pattern = [...this.variants.keys()]
      .sort((a, b) => b.length - a.length)
      .map(value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'))
      .join('|');
    this.matcher = pattern ? new RegExp(`\\b(?:${pattern})\\b`, 'gi') : null;
  },

  _scan(text) {
    if (!this.matcher) return [];
    return Array.from(text.matchAll(this.matcher), match => ({
      start: match.index,
      end: match.index + match[0].length,
      key: this.variants.get(match[0].toLowerCase().replace(/\s+/g, ' '))
    }));
  },

  _scanAndRender(restore = false) {
    this.scanned = true;
    if (!restore) this.selected = 0;
    this.matches = this._scan(this.draft);
    if (!this.matches.length) {
      this.results.innerHTML = `
        <div class="radar-introduction">
          <div class="radar-symbol">${icon('check', 24)}</div>
          <h2>No matches this time</h2>
          <p>Radar looks for ${this.plainMap.size} common words and phrases such as “important” or “a lot of”. It doesn’t check grammar or grade your essay.</p>
        </div>`;
    } else {
      this.results.innerHTML = `
        <h2>${this.matches.length} ${this.matches.length === 1 ? 'match' : 'matches'}</h2>
        <p class="radar-hint">Choose a highlighted phrase to explore alternatives.</p>
        <div class="radar-marked"></div>
        <div id="radar-choices" aria-live="polite"></div>`;
      const preview = this.results.querySelector('.radar-marked');
      let cursor = 0;
      this.matches.forEach(({ start, end }, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.match = index;
        button.textContent = this.draft.slice(start, end);
        button.setAttribute('aria-pressed', 'false');
        preview.append(this.draft.slice(cursor, start), button);
        cursor = end;
      });
      preview.append(this.draft.slice(cursor));
      this._showChoices(this.selected);
    }
    if (!restore) this.results.focus();
  },

  _showChoices(index) {
    const match = this.matches[index];
    this.results.querySelector('[data-match][aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
    this.results.querySelector(`[data-match="${index}"]`).setAttribute('aria-pressed', 'true');
    this.selected = index;
    const choices = this.results.querySelector('#radar-choices');
    choices.innerHTML = `
      <div class="radar-row">
        <h3>Alternatives for “<span></span>”</h3>
        <button type="button" class="btn-text" id="radar-select">Find in text</button>
      </div>
      <p class="radar-hint">Check the meaning and adjust the grammar to fit your sentence.</p>
      ${this.plainMap.get(match.key).map(word => `
        <div class="radar-suggestion">
          <div class="radar-row">
            <button type="button" class="radar-open" data-open="${word.id}" aria-haspopup="dialog">
              ${word.term} ${icon('chevron-right', 16)}
            </button>
            ${LibraryUI.favouriteButton(word, this.favourites[word.id])}
          </div>
          <p>${word.usageNote || word.definition}</p>
          <div class="radar-row">
            <span>${[word.partOfSpeech, word.register].filter(Boolean).join(' · ')}</span>
            <button type="button" class="btn-text" data-used="${word.id}" ${this.used.has(word.id) ? 'disabled' : ''}>
              ${this.used.has(word.id) ? `${icon('check', 15)} Used` : 'Mark as used'}
            </button>
          </div>
        </div>`).join('')}`;
    choices.querySelector('h3 span').textContent = this.draft.slice(match.start, match.end);
  },

  async _resultClick(event) {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.id === 'radar-example' && !this.draft.trim()) {
      this.draft = this.input.value = this.example;
      this._updateEditor();
      this._scanAndRender();
    } else if (button.dataset.match !== undefined) {
      this._showChoices(Number(button.dataset.match));
    } else if (button.id === 'radar-select') {
      const match = this.matches[this.selected];
      this.input.focus();
      this.input.setSelectionRange(match.start, match.end);
    } else if (button.dataset.open) {
      await LibraryUI.showWord(button.dataset.open);
    } else if (button.classList.contains('library-star')) {
      await LibraryUI.toggleFavourite(button);
    } else if (button.dataset.used) {
      const id = button.dataset.used;
      if (this.used.has(id)) return;
      button.disabled = true;
      this.used.add(id);
      try {
        const progress = await DB.getProgressForWord(id);
        await DB.updateProgress(id, { missionUses: (progress.missionUses || 0) + 1 });
        button.innerHTML = `${icon('check', 15)} Used`;
      } catch (error) {
        this.used.delete(id);
        button.disabled = false;
        throw error;
      }
    }
  }
};
