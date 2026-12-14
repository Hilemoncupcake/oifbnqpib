const ListImportUI = {
  actions(root, list) {
    root.replaceChildren();
    if (!list) return;
    root.innerHTML = `<div class="class-list-active"><strong>${ProgressUI._escape(list.title)}</strong>
      <button type="button" class="btn-text">Remove list</button></div>`;
    root.querySelector('button').onclick = async () => {
      if (!await Components.confirmSheet({ title:'Remove this list?', message:'All words and their progress will stay in your library.', confirmLabel:'Remove list', danger:true })) return;
      await ClassLists.remove(list.id);
      Backup.maybeAutoBackup(true);
      App.openLibrary();
    };
  },

  open(list) {
    Dashboard._sheet('Import a class list', `<form id="import-form" class="prep-form">
      <label>List name<input required maxlength="80" name="title" placeholder="e.g. English · Week 4" autocomplete="off"></label>
      <p>Use an existing name to extend a list. Import a CSV or TSV file, or paste one entry per line.</p>
      <div class="prep-actions">
        <button type="button" class="btn-secondary" id="list-file-button">Choose file</button>
        <a href="class-list.csv" download class="view-link">Example CSV ${icon('download',16)}</a>
      </div>
      <input id="list-file" type="file" accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain" hidden>
      <label>Words and English definitions<textarea name="entries" rows="5" required spellcheck="false" placeholder="meritocracy – A system based on ability and effort.&#10;American Dream"></textarea></label>
      <details class="list-details"><summary>How to format a list</summary>
        <p>Use a dash between the term and its definition. A term alone works if it already exists in your library.</p>
        <p>For spreadsheets use columns in this order — term, definition, example sentence, part of speech. The last two are optional. Wrap fields containing commas in double quotes.</p>
      </details>
      <label>Chapter for new words<select name="unit"><option value="-1">No chapter</option>${COURSE.map((c,i) => `<option value="${i}">${i+1}. ${c.title}</option>`).join('')}</select></label>
      <label>Category for new words<select name="category">${Object.entries(CATEGORIES).map(([k,c]) => `<option value="${k}">${c.name}</option>`).join('')}</select></label>
      <div id="list-preview" aria-live="polite"></div>
      <p role="alert"></p>
      <button type="submit" class="btn-primary">Preview list</button>
    </form>`, sheet => {
      const form = sheet.querySelector('form');
      const fields = form.elements;
      const title = fields.namedItem('title'), entries = fields.namedItem('entries');
      const file = form.querySelector('#list-file'), preview = form.querySelector('#list-preview');
      const error = form.querySelector('[role=alert]'), button = form.querySelector('[type=submit]');
      title.value = list?.title || '';
      fields.unit.value = LibraryUI.unit ?? -1;
      fields.category.value = LibraryUI.activeCategory || 'academic';
      let rows;
      function reset() {
        rows = null;
        error.textContent = preview.textContent = '';
        button.textContent = 'Preview list';
        button.disabled = false;
      }
      form.oninput = reset;
      form.querySelector('#list-file-button').onclick = () => file.click();
      file.onchange = async () => {
        const f = file.files[0];
        if (!f) return;
        file.value = '';
        reset();
        try {
          entries.value = await f.text();
          if (!title.value.trim()) title.value = f.name.replace(/\.[^.]+$/, '').slice(0,80);
        } catch { error.textContent = 'Could not read the file. Try pasting the text instead.'; }
      };
      form.onsubmit = async e => {
        e.preventDefault();
        if (button.disabled) return;
        if (rows) {
          button.disabled = true;
          try {
            const saved = await ClassLists.save(title.value, rows);
            sheet.remove();
            Backup.maybeAutoBackup(true);
            App.openLibrary({ listId: saved.id });
          } catch (err) {
            reset();
            error.textContent = err.message;
          }
          return;
        }
        rows = ClassLists.preview(entries.value, LibraryUI.allWords, Number(fields.unit.value), fields.category.value);
        const count = status => rows.filter(r => r.status === status).length;
        const valid = count('new') + count('existing');
        const esc = s => ProgressUI._escape(s);
        preview.innerHTML = `<strong>${count('new')} new · ${count('existing')} in library · ${rows.length-valid} skipped</strong>
          <div class="import-rows">${rows.map(r => `<div class="import-${r.status}"><strong>${esc(r.term) || 'Missing word'}</strong>
            <small>${esc(r.reason)}</small>${r.word && r.status !== 'duplicate' ? `<p>${esc(r.word.definition)}</p>` : ''}</div>`).join('')}</div>
          <p>Existing words keep their progress. Your list and new words will be included in backups.</p>`;
        button.textContent = valid ? `Save ${valid} ${valid === 1 ? 'word' : 'words'} to list` : 'Edit the list to continue';
        button.disabled = !valid;
        preview.scrollIntoView({block:'start'});
      };
    });
  }
};
