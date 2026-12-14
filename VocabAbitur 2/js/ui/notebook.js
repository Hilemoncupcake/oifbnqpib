// Quiz repairs belong to progress. A personal correction lives in writings.
const NotebookUI = {
  kinds: ['Grammar', 'Word choice', 'Spelling', 'Punctuation', 'Register', 'Other'],

  // Build one practice sentence from minimal edits. The provider's freer
  // stylistic rewrite is never used as a correction.
  _aiCorrection(text, mistakes) {
    if (typeof text !== 'string' || !text.trim() || !Array.isArray(mistakes)
        || !mistakes.length || mistakes.length > 3) return null;
    const edits = [];
    for (const mistake of mistakes) {
      const { kind, original, replacement, reason } = mistake || {};
      if (!['Grammar', 'Word choice', 'Spelling', 'Punctuation'].includes(kind)
          || ![original, replacement, reason].every(value => typeof value === 'string' && value.trim())
          || original.length > 160 || replacement.length > 160 || reason.length > 400
          || this._normalise(original) === this._normalise(replacement)) return null;
      const start = text.indexOf(original);
      if (start < 0 || start !== text.lastIndexOf(original)) return null;
      edits.push({ start, end: start + original.length, kind, original, replacement, reason });
    }
    edits.sort((a, b) => a.start - b.start);
    let correction = '', offset = 0;
    for (const edit of edits) {
      if (edit.start < offset) return null;
      correction += text.slice(offset, edit.start) + edit.replacement;
      offset = edit.end;
    }
    correction += text.slice(offset);
    if (this._normalise(text) === this._normalise(correction)) return null;
    const note = edits.map(e => `${e.kind} · “${e.original}” → “${e.replacement}”\n${e.reason}`).join('\n\n');
    return { text, correction, note, kind: edits[0].kind };
  },

  // Keep the duplicate check and write atomic, including across open tabs.
  async _saveAiCorrection(fix, writingId) {
    const entry = { ...fix, type: 'mistake', source: 'ai', resolved: false,
      date: new Date().toISOString(), id: Learning.id('mistake') };
    let added = false;
    await DB.commit(['writings'], store => {
      const writings = store('writings');
      const all = writings.getAll();
      const key = this._normalise(fix.text);
      all.onsuccess = () => {
        if (writingId && !all.result.some(n => n.id === writingId && n.text === fix.text)) return;
        if (all.result.some(n => n.type === 'mistake' && this._normalise(n.text) === key)) return;
        writings.add(entry);
        added = true;
      };
    });
    return added ? entry : null;
  },

  async finishSavedReview(slot, text, mistakes) {
    const id = slot.dataset.writingId;
    if (!id || !AI.isEnabled() || AI.settings.aiSaveMistakes === false) return;
    const fix = this._aiCorrection(text, mistakes);
    if (!fix) return;
    try { await this._saveAiCorrection(fix, id); }
    catch { console.warn('Could not save an AI correction for a completed task.'); }
  },

  async _undoAiCorrection(entry) {
    let removed = false;
    await DB.commit(['writings'], store => {
      const writings = store('writings');
      const find = writings.get(entry.id);
      find.onsuccess = () => {
        // A later edit or resolution in the notebook takes precedence.
        if (!find.result || !Object.keys(entry).every(key => find.result[key] === entry[key])) return;
        writings.delete(entry.id);
        removed = true;
      };
    });
    return removed;
  },

  async showAiCorrection(parent, text, mistakes) {
    const fix = this._aiCorrection(text, mistakes);
    if (!fix) return;
    const panel = document.createElement('div');
    panel.className = 'ai-correction';
    panel.innerHTML = `<strong>Language correction</strong><div class="ai-rule"></div>
      <div class="ai-notebook-action"><span role="status"></span>
        <button type="button" class="btn-text">Add to notebook</button></div>`;
    panel.querySelector('.ai-rule').textContent = fix.note;
    parent.append(panel);
    const status = panel.querySelector('[role=status]');
    const button = panel.querySelector('button');
    let saved = null;
    const toggle = async () => {
      if (button.disabled) return;
      button.disabled = true;
      try {
        if (saved) {
          if (!await this._undoAiCorrection(saved)) {
            button.remove();
            status.textContent = 'This entry has changed. Check your Mistake notebook.';
            return;
          }
          saved = null;
          status.textContent = 'Removed from notebook.';
          button.textContent = 'Add to notebook';
        } else {
          status.textContent = 'Saving correction…';
          saved = await this._saveAiCorrection(fix);
          if (!saved) {
            button.remove();
            status.textContent = 'This sentence is already in your Mistake notebook.';
            return;
          }
          status.textContent = 'Saved to Mistake notebook';
          button.textContent = 'Undo';
        }
      } catch {
        status.textContent = saved ? 'Could not undo. Try again.' : 'Could not save. Try again.';
      } finally {
        button.disabled = false;
      }
    };
    button.onclick = toggle;
    if (AI.isEnabled() && AI.settings.aiSaveMistakes !== false) await toggle();
  },

  async render(root) {
    const [progress, words, writings] = await Promise.all([
      DB.getAll('progress'), DB.getAll('words'), DB.getAll('writings')
    ]);
    const wordMap = new Map(words.map(word => [word.id, word]));
    const quizzes = progress
      .filter(p => Number.isSafeInteger(p.mistakeCount) && p.mistakeCount > 0 && wordMap.has(p.wordId))
      .map(p => ({
        word: wordMap.get(p.wordId), count: p.mistakeCount, date: p.mistakeDate,
        text: p.lastMistake, correction: p.mistakeAnswer, resolved: p.repairStreak >= 2,
        streak: p.repairStreak === 1 ? 1 : 0
      }));
    const notes = writings.filter(n => n?.type === 'mistake' && typeof n.text === 'string' && typeof n.id === 'string');
    let filter = 'Open', limit = 12;
    root.classList.add('notebook');

    // Keep imported text and identifiers out of HTML attributes and selectors.
    const save = async note => {
      await DB.put('writings', note);
      const index = notes.findIndex(n => n.id === note.id);
      if (index >= 0) notes[index] = note;
      else notes.push(note);
    };

    const edit = note => this._editor(root, note, async updated => {
      await save(updated);
      filter = updated.resolved ? 'Resolved' : 'Open';
      list('Correction saved.');
    }, () => list());

    const rewrite = queue => this._rewrite(root, queue, save, () => list());

    const list = (message = '') => {
      const entries = [...quizzes, ...notes].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
      const filters = {
        Open: entries.filter(e => !e.resolved),
        Recurring: quizzes.filter(e => !e.resolved && e.count > 1).sort((a, b) => b.count - a.count),
        Resolved: entries.filter(e => e.resolved)
      };
      const visible = filters[filter];
      const ids = visible.filter(e => e.type !== 'mistake').slice(0, 10).map(e => e.word.id);
      const queue = visible.filter(e => e.type === 'mistake' && this._hasCorrection(e));
      const instructions = {
        Open: 'Two correct quiz answers in a row resolve a word. Review AI corrections before practising them. You can edit or delete any correction.',
        Recurring: 'These open words have tripped you up at least twice. Start with the most frequent ones.',
        Resolved: 'Revisit words you’ve got right twice in a row and corrections you’ve completed.'
      };
      root.innerHTML = `
        <div class="nb-heading">
          <div class="nb-filters" role="group" aria-label="Filter mistakes">
            ${Object.entries(filters).map(([name, group]) => `
              <button type="button" aria-pressed="${name === filter}" data-filter="${name}">${name} <span>${group.length}</span></button>`).join('')}
          </div>
          <button type="button" class="btn-secondary nb-add">${icon('pen', 17)} Add correction</button>
        </div>
        <p class="nb-intro">${instructions[filter]}</p>
        <div class="nb-actions">
          ${ids.length ? `<button type="button" class="btn-primary nb-quiz">${icon('repeat', 18)} Practise ${ids.length} word${ids.length === 1 ? '' : 's'}</button>` : ''}
          ${queue.length ? `<button type="button" class="btn-primary nb-write">${icon('pen', 17)} Rewrite ${queue.length} correction${queue.length === 1 ? '' : 's'}</button>` : ''}
        </div>
        <p class="nb-status" role="status"></p>
        <div class="nb-grid"></div>
        ${visible.length > limit ? '<button type="button" class="btn-secondary nb-more">Show more</button>' : ''}`;
      root.querySelector('.nb-status').textContent = message;
      root.querySelector('.nb-add').onclick = () => edit();
      root.querySelectorAll('[data-filter]').forEach(button => {
        button.onclick = () => {
          filter = button.dataset.filter;
          limit = 12;
          list();
          root.querySelector('[aria-pressed=true]').focus({ preventScroll: true });
        };
      });
      if (ids.length) root.querySelector('.nb-quiz').onclick = () => TodayUI.startSelection(ids, 'Mistake notebook');
      if (queue.length) root.querySelector('.nb-write').onclick = () => rewrite(queue);
      const grid = root.querySelector('.nb-grid');
      if (!visible.length) {
        const empty = {
          Open: ['No open mistakes', 'Add a sentence from a marked essay to practise its corrected version.'],
          Recurring: ['No recurring mistakes', 'Words you miss more than once will appear here.'],
          Resolved: ['No resolved mistakes yet', 'Try a rewrite or practise an open word to get started.']
        }[filter];
        grid.innerHTML = `<section class="card nb-empty">
          ${icon(filter === 'Open' && entries.length ? 'check' : 'book', 28)}
          <h3>${empty[0]}</h3><p>${empty[1]}</p>
          ${filter === 'Open' ? '<button type="button" class="btn-text">Try a sample correction</button>' : ''}
        </section>`;
        if (filter === 'Open') grid.querySelector('button').onclick = () => edit({
          text: 'The author criticises the way how the media portray teenagers.',
          correction: 'The author criticises the way the media portray teenagers.',
          note: 'Use “the way” or “how” here. You only need one.', kind: 'Grammar'
        });
      }
      visible.slice(0, limit).forEach(entry => {
        const card = this._card(entry);
        grid.append(card);
        if (entry.type !== 'mistake') return;
        card.querySelector('.nb-edit').onclick = () => edit(entry);
        const retry = card.querySelector('.nb-rewrite');
        if (retry) retry.onclick = () => rewrite([entry]);
        card.querySelector('.nb-toggle').onclick = () => this._commit(card, async () => {
          await save({ ...entry, resolved: !entry.resolved });
          list(entry.resolved ? 'Correction reopened.' : 'Correction resolved.');
        });
        card.querySelector('.nb-delete').onclick = () => this._commit(card, async () => {
          if (!await Components.confirmSheet({
            title: 'Delete this correction?', message: 'This will remove the sentence, correction and note.',
            confirmLabel: 'Delete', danger: true
          })) return;
          await DB.delete('writings', entry.id);
          notes.splice(notes.indexOf(entry), 1);
          list('Correction deleted.');
        });
      });
      if (visible.length > limit) root.querySelector('.nb-more').onclick = () => {
        const next = limit;
        limit += 12;
        list();
        root.querySelector('.nb-grid').children[next].querySelector('button, summary')?.focus();
      };
    };
    list();
  },

  _hasCorrection(note) {
    return typeof note.correction === 'string' && !!note.correction.trim();
  },

  _card(entry) {
    const personal = entry.type === 'mistake';
    const card = document.createElement('article');
    card.className = 'card nb-entry';
    const kind = this.kinds.includes(entry.kind) ? entry.kind : 'Correction';
    const date = typeof entry.date === 'string' && Number.isFinite(Date.parse(entry.date))
      ? new Date(entry.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
    card.innerHTML = `
      <header><span>${personal ? (entry.source === 'ai' ? 'AI · ' : '') + kind : `Missed ${entry.count}×`}</span>${date}</header>
      ${personal ? '' : `<button class="nb-term" type="button" aria-haspopup="dialog"><strong></strong>${icon('arrow-up-right', 17)}</button>`}
      <p class="nb-before"><small>${personal ? 'Original' : 'Your answer'}</small><span></span></p>
      ${personal ? `<details><summary>Show correction</summary><p class="nb-after"></p><p class="nb-note"></p></details>`
        : '<p class="nb-after"><small>Correct answer</small><span></span></p>'}
      <footer>
        ${personal ? `
          ${this._hasCorrection(entry) ? '<button type="button" class="nb-rewrite">Rewrite</button>' : ''}
          <button type="button" class="nb-toggle">${entry.resolved ? 'Reopen' : 'Resolve'}</button>
          <button type="button" class="nb-edit">Edit</button>
          <button type="button" class="nb-delete">Delete</button>`
          : `<span>${entry.resolved ? 'Resolved' : `${entry.streak} of 2 correct`}</span><button type="button" class="nb-practise">Practise</button>`}
      </footer>
      <p class="nb-error" role="alert"></p>`;
    card.querySelector('.nb-before span').textContent = typeof entry.text === 'string' && entry.text || 'No answer';
    if (personal) {
      card.querySelector('.nb-after').textContent = this._hasCorrection(entry) ? entry.correction : 'Edit this entry to add a correction.';
      card.querySelector('.nb-note').textContent = typeof entry.note === 'string' ? entry.note : '';
    } else {
      card.querySelector('.nb-term strong').textContent = entry.word.term;
      card.querySelector('.nb-term').onclick = () => LibraryUI.showWord(entry.word.id);
      card.querySelector('.nb-after span').textContent = this._hasCorrection(entry) ? entry.correction : entry.word.term;
      card.querySelector('.nb-practise').onclick = () => TodayUI.startSelection([entry.word.id], 'Mistake notebook');
    }
    return card;
  },

  _editor(root, note, save, cancel) {
    const editing = typeof note?.id === 'string';
    root.innerHTML = `
      <form class="card nb-form">
        <h3>${editing ? 'Edit correction' : 'Add correction'}</h3>
        <label>Category
          <select name="kind">${this.kinds.map(kind => `<option>${kind}</option>`).join('')}</select>
        </label>
        <label>Original sentence
          <textarea name="original" required rows="2" placeholder="What did you write?" autocorrect="off" spellcheck="false"></textarea>
        </label>
        <label>Corrected sentence
          <textarea name="correction" required rows="2" placeholder="What should it say?"></textarea>
        </label>
        <label>Note (optional)
          <textarea name="note" rows="2" placeholder="What will help you remember this?"></textarea>
        </label>
        <p class="nb-error" role="alert"></p>
        <div class="nb-actions"><button class="btn-primary">Save correction</button>
          <button type="button" class="btn-text">Cancel</button></div>
      </form>`;
    const form = root.querySelector('form');
    const fields = form.elements;
    if (this.kinds.includes(note?.kind)) fields.kind.value = note.kind;
    fields.original.value = note?.text || '';
    if (typeof note?.correction === 'string') fields.correction.value = note.correction;
    if (typeof note?.note === 'string') fields.note.value = note.note;
    form.querySelector('.btn-text').onclick = cancel;
    form.onsubmit = event => {
      event.preventDefault();
      const text = fields.original.value.trim();
      const correction = fields.correction.value.trim();
      if (!text || !correction || this._normalise(text) === this._normalise(correction)) {
        form.querySelector('.nb-error').textContent = 'Enter the original sentence and a different corrected version.';
        (!text ? fields.original : fields.correction).focus();
        return;
      }
      const updated = editing ? { ...note } : {
        id: 'mistake_' + (crypto.randomUUID?.() || Date.now()), type: 'mistake', date: new Date().toISOString()
      };
      if (updated.text !== text || updated.correction !== correction) updated.resolved = false;
      this._commit(form, () => save({ ...updated, text, correction, kind: fields.kind.value, note: fields.note.value.trim() }));
    };
    form.scrollIntoView({ block: 'start' });
    fields.original.focus({ preventScroll: true });
  },

  // Preserve case and punctuation because either can be the subject of a correction.
  _normalise(text) {
    return text.normalize('NFC').trim().replace(/\s+/g, ' ').replace(/[’‘]/g, "'").replace(/[“”]/g, '"');
  },

  _rewrite(root, queue, save, exit, index = 0) {
    const entry = queue[index];
    root.innerHTML = `
      <form class="card nb-form">
        <div><small>Correction ${index + 1} of ${queue.length}</small><h3>Rewrite the sentence</h3></div>
        <p class="nb-original"></p>
        <label>Your rewrite
          <textarea name="answer" required rows="3" autocapitalize="off" autocorrect="off" spellcheck="false" autocomplete="off"></textarea>
        </label>
        <p>Match your saved correction, including capital letters and punctuation.</p>
        <p class="nb-feedback" role="status"></p>
        <details><summary>Show correction</summary><p class="nb-after"></p><p class="nb-note"></p></details>
        <p class="nb-error" role="alert"></p>
        <div class="nb-actions">
          <button class="btn-primary">Check rewrite</button>
          <button type="button" class="btn-text">Back to notebook</button>
        </div>
      </form>`;
    const form = root.querySelector('form');
    const input = form.elements.answer;
    const feedback = form.querySelector('.nb-feedback');
    form.querySelector('.btn-text').onclick = exit;
    form.querySelector('.nb-original').textContent = entry.text;
    form.querySelector('.nb-after').textContent = entry.correction;
    form.querySelector('.nb-note').textContent = typeof entry.note === 'string' ? entry.note : '';
    form.onsubmit = event => {
      event.preventDefault();
      if (this._normalise(input.value) !== this._normalise(entry.correction)) {
        feedback.textContent = 'Try again. Your rewrite differs from the saved version.';
        input.focus();
        return;
      }
      this._commit(form, async () => {
        if (!entry.resolved) await save({ ...entry, resolved: true });
        const more = index + 1 < queue.length;
        form.innerHTML = `
          <h3 tabindex="-1">${icon('check', 22)} Correction resolved</h3>
          <p class="nb-after"></p><p class="nb-note"></p>
          <div class="nb-actions">
            ${more ? '<button type="button" class="btn-primary">Next correction</button>' : ''}
            <button type="button" class="${more ? 'btn-text' : 'btn-primary'} nb-done">Back to notebook</button>
          </div>`;
        form.onsubmit = null;
        form.querySelector('.nb-after').textContent = entry.correction;
        form.querySelector('.nb-note').textContent = typeof entry.note === 'string' ? entry.note : '';
        if (more) form.querySelector('.btn-primary').onclick = () => this._rewrite(root, queue, save, exit, index + 1);
        form.querySelector('.nb-done').onclick = exit;
        form.querySelector('h3').focus();
      });
    };
    form.scrollIntoView({ block: 'start' });
    input.focus({ preventScroll: true });
  },

  async _commit(container, action) {
    if (container.hasAttribute('aria-busy')) return;
    container.setAttribute('aria-busy', 'true');
    const buttons = container.querySelectorAll('button');
    buttons.forEach(button => { button.disabled = true; });
    try {
      await action();
    } catch (error) {
      console.error('Notebook update failed', error);
      container.querySelector('.nb-error').textContent = 'Could not save your changes. Please try again.';
    } finally {
      container.removeAttribute('aria-busy');
      buttons.forEach(button => { button.disabled = false; });
    }
  }
};
