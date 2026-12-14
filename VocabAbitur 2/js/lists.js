// Import a sheet without turning a class assignment into a second copy of a word.
const ClassLists = {
  parse(text) {
    if (typeof text !== 'string' || !text.trim()) return [];
    const source = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n') + '\n';
    const rows = [];
    let columns = ['term', 'definition', 'examplesentence', 'partofspeech'];
    let fields = [], cell = '', quoted = false, closed = false, error = '';
    let separator = '', headerSeparator = '';

    function pushCell() {
      fields.push(cell.trim().replace(/\s+/g, ' '));
      cell = '';
      closed = false;
    }

    function pushRow() {
      pushCell();
      if (fields.some(Boolean) || error) {
        const headers = fields.map(field => field.toLowerCase().replace(/[\s_-]/g, '')
          .replace(/^word$/, 'term').replace(/^meaning$/, 'definition')
          .replace(/^example$/, 'examplesentence').replace(/^pos$/, 'partofspeech'));
        if (!rows.length && !headerSeparator && !error && headers.includes('term') && headers.includes('definition')) {
          columns = headers;
          headerSeparator = separator;
        } else {
          const field = name => fields[columns.indexOf(name)] || '';
          const row = { term: field('term'), definition: field('definition'), exampleSentence: field('examplesentence') };
          if (field('partofspeech')) row.partOfSpeech = field('partofspeech').toLowerCase();
          if (fields.slice(columns.length).some(Boolean)) error ||= 'Too many columns. Put fields containing separators in quotes.';
          if (error) row.error = error;
          rows.push(row);
        }
      }
      fields = [];
      error = '';
      separator = headerSeparator;
    }

    // Only the first unquoted separator sets the format. A dash separates the
    // term and meaning once, leaving punctuation in the rest of the line intact.
    for (let i = 0; i < source.length; i++) {
      const ch = source[i];
      if (quoted) {
        if (ch === '"' && source[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') { quoted = false; closed = true; }
        else cell += ch;
      } else if (ch === '\n') {
        pushRow();
      } else if (ch === '"' && !closed && !cell.trim()) {
        quoted = true;
      } else if ('\t;,'.includes(ch) && (!separator || ch === separator)) {
        separator = ch;
        pushCell();
      } else if ((!separator || separator === 'dash') && !fields.length && /[-–—]/.test(ch)
        && source[i - 1] === ' ' && source[i + 1] === ' ') {
        separator = 'dash';
        pushCell();
      } else {
        if (closed && ch.trim()) error = 'Check the characters after the closing quote.';
        cell += ch;
      }
    }
    if (quoted) {
      error = 'Add the missing closing quote.';
      pushRow();
    }
    return rows;
  },

  preview(text, words, unit = -1, categoryKey = 'academic') {
    const library = new Map(words.map(w => [QuizGenerator._key(w.term), w]));
    const seen = new Map();
    return this.parse(text).map(row => {
      const { term, definition, exampleSentence, partOfSpeech = 'other' } = row;
      const invalid = reason => ({ term, status: 'invalid', word: null, reason });
      if (row.error) return invalid(row.error);
      if (!term) return invalid('Enter a word or phrase.');
      if (term.length > 100) return invalid('Shorten the term to 100 characters or fewer.');
      const key = QuizGenerator._key(term);
      if (seen.has(key)) return { term, status: 'duplicate', word: seen.get(key), reason: 'Already included above.' };
      if (library.has(key)) {
        const word = library.get(key);
        seen.set(key, word);
        return { term, status: 'existing', word, reason: 'Uses the existing word and keeps its progress.' };
      }
      if (!definition) return invalid('Add an English definition for this new term.');
      if (definition.length > 350) return invalid('Shorten the definition to 350 characters or fewer.');
      if (exampleSentence.length > 400) return invalid('Shorten the example to 400 characters or fewer.');
      if (!PersonalWords.parts.includes(partOfSpeech)) return invalid('Choose a supported part of speech or leave it blank.');
      const word = {
        custom: true, id: Learning.id('own'), term, definition, exampleSentence, partOfSpeech, categoryKey, unit
      };
      if (!PersonalWords.valid(word)) {
        if (exampleSentence && PersonalWords.valid({ ...word, exampleSentence: '' })) {
          return invalid('Use the term in a plain-text example or leave the example blank.');
        }
        return invalid('Use plain text, a valid term, category and chapter.');
      }
      seen.set(key, word);
      return { term, status: 'new', word, reason: 'Adds a new word to your library.' };
    });
  },

  async all() {
    return (await DB.get('settings', 'class-lists'))?.lists || [];
  },

  _validTitle(title) {
    return typeof title === 'string' && title.length > 0 && title.length <= 80
      && title.trim() === title && !/[<>\u0000-\u001f]/.test(title);
  },

  valid(lists, knownIds) {
    if (!Array.isArray(lists)) return false;
    const ids = new Set(), titles = new Set();
    for (const list of lists) {
      if (!list || typeof list.id !== 'string' || !/^list_[\w-]{8,50}$/.test(list.id)
        || ids.has(list.id) || !this._validTitle(list.title) || titles.has(list.title.toLowerCase())
        || Object.keys(list).some(key => !['id', 'title', 'wordIds'].includes(key))
        || !Array.isArray(list.wordIds) || new Set(list.wordIds).size !== list.wordIds.length
        || !list.wordIds.every(id => typeof id === 'string' && knownIds.has(id))) return false;
      ids.add(list.id);
      titles.add(list.title.toLowerCase());
    }
    return true;
  },

  // Serialise read/modify/write operations so two quick imports cannot lose a list.
  _update(action) {
    const pending = (this._pending || Promise.resolve()).then(action);
    this._pending = pending.catch(() => {});
    return pending;
  },

  save(title, previewRows) {
    return this._update(async () => {
      title = typeof title === 'string' ? title.trim() : '';
      if (!this._validTitle(title)) throw new Error('Enter a plain-text title of 1–80 characters.');
      const [lists, words] = await Promise.all([this.all(), DB.getAll('words')]);
      const library = new Map(words.map(w => [QuizGenerator._key(w.term), w]));
      const additions = [], selected = new Set();
      for (const row of previewRows) {
        if (!['existing', 'new'].includes(row.status)) continue;
        const key = QuizGenerator._key(row.term);
        // The user may have re-imported a sheet or edited the library since preview.
        if (!library.has(key)) {
          const word = row.word;
          if (row.status !== 'new' || !PersonalWords.valid(word) || QuizGenerator._key(word.term) !== key) {
            throw new Error('The library has changed. Preview the list again.');
          }
          additions.push(word);
          library.set(key, word);
        }
        selected.add(library.get(key).id);
      }
      if (!selected.size) throw new Error('Include at least one valid word in the list.');

      let list = lists.find(item => item.title.toLowerCase() === title.toLowerCase());
      if (!list) {
        list = { id: Learning.id('list'), title, wordIds: [] };
        lists.push(list);
      }
      list.wordIds = [...new Set([...list.wordIds, ...selected])];
      await DB.commit(['words', 'progress', 'settings'], store => {
        for (const word of additions) {
          store('words').add(word);
          store('progress').add(DB._freshProgress(word));
        }
        store('settings').put({ id: 'class-lists', lists });
      });
      return list;
    });
  },

  remove(id) {
    return this._update(async () => {
      const lists = (await this.all()).filter(list => list.id !== id);
      await DB.put('settings', { id: 'class-lists', lists });
    });
  }
};
