// Only accept fields the word editor produces. Library terms are also used in
// attributes, quiz options and sentences, including after a file restore.
const PersonalWords = {
  parts: ['noun', 'verb', 'adjective', 'adverb', 'phrase', 'idiom', 'connector', 'other'],
  valid(w) {
    const plain = (s, max) => typeof s === 'string' && s.length <= max && !/[<>\u0000-\u001f]/.test(s);
    return w?.custom === true && typeof w.id === 'string' && /^own_[\w-]{8,50}$/.test(w.id)
      && plain(w.term, 100) && /^[\p{L}\p{M}\d ,.'’?!()/-]+$/u.test(w.term)
      && /\p{L}/u.test(w.term) && !!QuizGenerator._key(w.term)
      && plain(w.definition, 350) && !!w.definition.trim() && plain(w.exampleSentence, 400)
      && (!w.exampleSentence || !!QuizGenerator.findHeadword(w.term, w.exampleSentence))
      && typeof w.categoryKey === 'string' && Object.hasOwn(CATEGORIES, w.categoryKey)
      && Number.isInteger(w.unit) && w.unit >= -1 && w.unit < COURSE.length
      && this.parts.includes(w.partOfSpeech)
      && Object.keys(w).every(k => ['custom','id','term','definition','exampleSentence','categoryKey','unit','partOfSpeech'].includes(k));
  },

  // Avoid invalidating the question, answer key or distractors of a saved round.
  async locked(word) {
    if (!word) return false;
    const round = (await DB.get('stats', 'session'))?.round;
    const active = TodayUI._inSession ? SessionManager.state : null;
    return [active, round].some(st => st && [st.newWords, st.reviewWords, st.specialWords].flat().some(w => w?.id === word.id));
  },

  async edit(word) {
    if (word && !word.custom) return;
    if (await this.locked(word)) {
      return Dashboard._sheet('Word in practice', '<p>Finish or close the current round before changing this word.</p>', () => {});
    }
    const words = await DB.getAll('words');
    Dashboard._sheet(word ? 'Edit my word' : 'Add a word', `
      <form class="prep-form" id="word-editor">
        <label>Word or phrase<input name="term" placeholder="e.g. a turning point" maxlength="100" required autocapitalize="off"></label>
        <label>Definition in English<textarea name="definition" rows="2" required maxlength="350" placeholder="What does it mean?"></textarea></label>
        <label>Example sentence (optional)<textarea name="exampleSentence" rows="2" maxlength="400" placeholder="Use the word or phrase in context."></textarea></label>
        <label>Part of speech<select name="partOfSpeech">${this.parts.map(p => `<option>${p}</option>`).join('')}</select></label>
        <label>Category<select name="categoryKey">${Object.entries(CATEGORIES).map(([k,c]) => `<option value="${k}">${c.name}</option>`).join('')}</select></label>
        <label>Class chapter<select name="unit"><option value="-1">No chapter</option>${COURSE.map((c,i) => `<option value="${i}">${i+1}. ${c.title}</option>`).join('')}</select></label>
        <p role="alert"></p>
        <button class="btn-primary">Save word</button>
        ${word ? '<button type="button" class="btn-danger">Delete word</button>' : ''}
      </form>`, sheet => {
      const form = sheet.querySelector('form');
      const defaults = word || { partOfSpeech: 'other', categoryKey: LibraryUI.activeCategory || 'academic', unit: LibraryUI.unit ?? -1 };
      for (const field of form.elements) if (field.name) field.value = defaults[field.name] ?? '';
      const error = message => { form.querySelector('[role=alert]').textContent = message; };
      form.onsubmit = async event => {
        event.preventDefault();
        const value = Object.fromEntries([...new FormData(form)].map(([key,v]) => [key, v.trim().replace(/\s+/g,' ')]));
        const entry = { ...value, unit: Number(value.unit), id: word?.id || Learning.id('own'), custom: true };
        if (entry.exampleSentence && !QuizGenerator.findHeadword(entry.term, entry.exampleSentence)) {
          return error('Include your word or phrase in the example, or leave it empty.');
        }
        if (!this.valid(entry)) return error('Use plain text and enter both a term and its meaning.');
        const key = QuizGenerator._key(entry.term);
        if (words.some(w => w.id !== entry.id && QuizGenerator._key(w.term) === key)) return error('This word is already in your library.');
        const button = form.querySelector('.btn-primary');
        button.disabled = true;
        try {
          const old = word && await DB.getProgressForWord(word.id);
          const progress = old && QuizGenerator._key(word.term) === key
            ? { ...old, categoryKey: entry.categoryKey } : DB._freshProgress(entry);
          await DB.commit(['words','progress'], store => {
            store('words').put(entry);
            store('progress').put(progress);
          });
          sheet.remove();
          Backup.maybeAutoBackup(true);
          App.openLibrary({ statusFilter: 'mine' });
        } catch { error('Could not save your word. Please try again.'); button.disabled = false; }
      };
      if (word) form.querySelector('.btn-danger').onclick = async () => {
        const ok = await Components.confirmSheet({ title: 'Delete this word?', message: 'Its progress and sightings will also be deleted. Your saved writing will stay.', confirmLabel: 'Delete word', danger: true });
        if (!ok) return;
        const [writings, missions] = await Promise.all([DB.getAll('writings'), DB.getAll('missions')]);
        const lists = await ClassLists.all();
        for (const list of lists) list.wordIds = list.wordIds.filter(id => id !== word.id);
        await DB.commit(['words','progress','writings','missions','settings'], store => {
          store('settings').put({ id: 'class-lists', lists });
          store('words').delete(word.id);
          store('progress').delete(word.id);
          for (const row of writings.filter(w => w.wordId === word.id)) {
            if (row.type === 'sighting') store('writings').delete(row.id);
            else store('writings').put({ ...row, wordId: null });
          }
          for (const m of missions.filter(m => m.wordIds.includes(word.id))) {
            const wordIds = m.wordIds.filter(id => id !== word.id);
            const usedIds = m.usedIds.filter(id => id !== word.id);
            store('missions').put({ ...m, wordIds, usedIds, completed: wordIds.length === usedIds.length });
          }
        });
        sheet.remove();
        Backup.maybeAutoBackup(true);
        App.openLibrary({ statusFilter: 'mine' });
      };
    });
  }
};
