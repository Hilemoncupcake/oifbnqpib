const ProgressUI = {
  container: null,
  filterWordId: null,

  init(container) {
    this.container = container;
  },

  async render() {
    const [stats, progress, writings, words] = await Promise.all([
      DB.getStats(), DB.getAll('progress'), DB.getAll('writings'), DB.getAll('words')
    ]);
    const today = new Date();
    const started = progress.filter(p => !p.isNew);
    const plan = this._reviewPlan(started, today);
    const wordMap = new Map(words.map(w => [w.id, w]));

    this.container.innerHTML = `
      <div class="detail-heading">
        <h1 class="page-title">Progress</h1>
        <button class="btn-secondary" id="export-week-btn">${icon('download', 17)} Weekly word list</button>
      </div>
      <div class="progress-panels">
        ${this._mastery(started, progress.length)}
        ${this._practiceWeek(stats, today)}
        ${this._forecast(plan)}
        ${this._accuracy(progress, stats)}
      </div>
      <section class="card detail-card progress-topics">
        <h2>Progress by category</h2>
        <p>Words started in each category. Select a category to explore its vocabulary.</p>
        <div class="progress-topic-grid">
          ${Object.entries(CATEGORIES).map(([key, cat]) => {
            const entries = progress.filter(p => p.categoryKey === key);
            const count = entries.filter(p => !p.isNew).length;
            return `
              <button data-category="${key}" class="progress-topic" style="--topic-colour:${cat.color}">
                <span>${cat.name}</span>
                <span class="progress-topic-count">${count} / ${entries.length} ${icon('chevron-right', 14)}</span>
                <span class="detail-track"><i style="width:${this._percent(count, entries.length)}%"></i></span>
              </button>`;
          }).join('')}
        </div>
      </section>
      <section class="card detail-card" id="writing-archive"></section>`;

    const root = this.container;
    root.querySelectorAll('[data-score]').forEach(b => {
      b.onclick = () => App.openLibrary({ level: Number(b.dataset.score) });
    });
    root.querySelector('#notebook-link').onclick = () => ExamUI.open('notebook');
    root.querySelector('#export-week-btn').addEventListener('click', () =>
      this._exportWeek(progress, wordMap, today));
    root.querySelectorAll('[data-category]').forEach(button => {
      button.addEventListener('click', () => App.openCategory(button.dataset.category));
    });
    root.querySelector('#practise-due')?.addEventListener('click', () =>
      TodayUI.startSelection(plan.dueIds, 'Due today'));
    this._archive(root.querySelector('#writing-archive'), writings, wordMap);
  },

  _percent(part, total) {
    return total ? Math.min(100, part / total * 100) : 0;
  },

  _count(value) {
    return Number.isSafeInteger(value) && value >= 0 ? value : 0;
  },

  _mastery(started, total) {
    const stages = Learning.levels.slice(1);
    const counts = stages.map((_, i) => started.filter(p => Learning.level(p) === i + 1).length);
    const active = counts[2] + counts[3];
    const percent = this._percent(active, total);
    return `
      <section class="card detail-card">
        <h2>${icon('book')} Active vocabulary score</h2>
        <div class="progress-mastery">
          <div class="mastery-gauge" style="--share:${percent}%">
            <div>
              <strong>${percent.toLocaleString('en-GB', { maximumFractionDigits: 1 })}%</strong>
              <span>active</span>
            </div>
          </div>
          <div class="mastery-stages">
            ${stages.map((label, i) => `
              <button data-score="${i+1}"><i aria-hidden="true"></i>${label}<b>${counts[i]}</b>${icon('chevron-right',14)}</button>`).join('')}
          </div>
        </div>
        <p class="progress-foot"><b>${active} of ${total}</b> applied or mastered · ${started.length} started</p>
        <details class="score-guide"><summary>How the score works</summary>
          <p>Each word counts once at its highest current level. A correct answer earns Recognised. Type the exact answer without a hint for Recalled.</p>
          <p>Use a word in your own writing, speaking or a mission for Applied. Use it successfully again at least three weeks later for Mastered.</p>
          <p>A missed review takes the word back to Recognised or Unrated. Bonus questions carry no penalty. Tap a level to practise it.</p>
        </details>
      </section>`;
  },

  _practiceWeek(stats, today) {
    const days = this._getWeeklyDots(stats, today);
    const streak = this._count(SessionManager.activeStreak(stats, today));
    const record = this._count(stats.longestStreak);
    const freeze = stats.lastFreezeReset !== SessionManager._weekKey(today) || stats.freezesAvailable > 0;
    return `
      <section class="card detail-card">
        <h2>${icon('flame')} Study streak</h2>
        <div class="streak-data">
          <strong>${streak} day${streak === 1 ? '' : 's'}</strong>
          <span>Best of ${record} day${record === 1 ? '' : 's'}</span>
        </div>
        <div class="practice-week" role="list" aria-label="This week">
          ${days.map(day => `
            <div role="listitem" class="${day.active ? 'studied' : ''} ${day.isToday ? 'is-today' : ''}"
              ${day.isToday ? 'aria-current="date"' : ''}
              aria-label="${this._dateLabel(day.date)}, ${day.active ? 'completed' : 'no session'}">
              <span>${day.label}</span>
              <b>${day.active ? icon('check', 17) : day.date.getDate()}</b>
            </div>`).join('')}
        </div>
        <p class="progress-foot">${freeze ? 'One missed day is covered this week.' : 'You’ve used this week’s streak freeze.'}</p>
      </section>`;
  },

  _dateLabel(date) {
    return date.toLocaleDateString('en-GB', { weekday: 'long', month: 'long', day: 'numeric' });
  },

  _getWeeklyDots(stats, today = new Date()) {
    const weekday = (today.getDay() + 6) % 7;
    // Older versions only recorded the last session. Avoid making up study days from the streak.
    const logged = new Set(Array.isArray(stats.sessionDates) ? stats.sessionDates : []);
    if (typeof stats.lastSessionDate === 'string') logged.add(SessionManager._localDayKey(new Date(stats.lastSessionDate)));
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - weekday + index);
      return {
        label: date.toLocaleDateString('en-GB', { weekday: 'short' }),
        active: index <= weekday && logged.has(SessionManager._localDayKey(date)),
        isToday: index === weekday,
        date
      };
    });
  },

  _reviewPlan(started, today) {
    // Count each scheduled word once. Include overdue reviews in today's column.
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() + index);
      return { date, count: 0 };
    });
    const dueIds = [];
    for (const p of started) {
      if (typeof p.nextReviewDate !== 'string') continue;
      const offset = SessionManager._dayDiff(today, new Date(p.nextReviewDate));
      if (offset <= 0) dueIds.push(p.wordId);
      if (offset < days.length) days[Math.max(0, offset)].count++;
    }
    return { days, dueIds };
  },

  _forecast({ days, dueIds }) {
    const peak = Math.max(1, ...days.map(d => d.count));
    const total = days.reduce((sum, d) => sum + d.count, 0);
    return `
      <section class="card detail-card">
        <div class="detail-heading">
          <h2>${icon('calendar')} Review plan</h2>
          ${dueIds.length ? `<button id="practise-due" class="btn-text">Practise now ${icon('arrow-right', 16)}</button>` : ''}
        </div>
        <div class="review-plan" role="list" aria-label="Scheduled reviews over the next seven days">
          ${days.map(({ date, count }, index) => `
            <div role="listitem" aria-label="${this._dateLabel(date)}, ${count} due">
              <b>${count}</b>
              <span class="review-slot"><i style="height:${this._percent(count, peak)}%"></i></span>
              <span>${index ? date.toLocaleDateString('en-GB', { weekday: 'short' }) : 'Today'}</span>
            </div>`).join('')}
        </div>
        <p class="progress-foot">${total ? `<b>${dueIds.length}</b> due today · <b>${total}</b> over the next 7 days` : 'No reviews due over the next 7 days.'}</p>
      </section>`;
  },

  _accuracy(progress, stats) {
    const sum = field => progress.reduce((n, p) => n + this._count(p[field]), 0);
    const rows = [
      ['All answers', sum('correctReviews'), sum('totalReviews')],
      ['Typed answers', sum('typedCorrect'), sum('typedTotal')],
      ['Word upgrades', sum('upgradeCorrect'), sum('upgradeTotal')]
    ];
    return `
      <section class="card detail-card">
        <div class="detail-heading"><h2>${icon('target')} Accuracy</h2>
          <button id="notebook-link" class="btn-text">Mistake notebook ${icon('arrow-right',16)}</button></div>
        <div class="accuracy-rows">
          ${rows.map(([name, correct, total]) => {
            const value = this._percent(correct, total);
            return `
              <div class="accuracy-result">
                <span>${name}</span><span>${correct} / ${total}</span>
                <b>${total ? Math.round(value) + '%' : '–'}</b>
                <span class="detail-track"><i style="width:${value}%"></i></span>
              </div>`;
          }).join('')}
        </div>
        <p class="progress-foot">
          <b>${this._count(stats.totalSessionsCompleted)}</b> session${stats.totalSessionsCompleted === 1 ? '' : 's'} ·
          <b>${this._count(stats.totalReviewsDone)}</b> review${stats.totalReviewsDone === 1 ? '' : 's'} completed
        </p>
      </section>`;
  },

  _escape(value) {
    if (typeof value !== 'string') return '';
    return value.replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  },

  _archive(root, writings, wordMap) {
    const entries = writings
      .filter(w => ['produce-sentence', 'paraphrase', 'workshop', 'essay', 'analysis', 'challenge'].includes(w.type))
      .sort((a, b) => new Date(b.date) - new Date(a.date));
    const names = { workshop: 'Writing workshop', essay: 'Essay builder', analysis: 'Text analysis', challenge: 'Sentence upgrade' };
    const group = w => names[w.type] ? w.type : wordMap.has(w.wordId) ? w.wordId : 'other';
    const name = key => names[key] || wordMap.get(key)?.term || 'Other entries';
    const ids = [...new Set(entries.map(group))].sort((a, b) => name(a).localeCompare(name(b)));
    if (!ids.includes(this.filterWordId)) this.filterWordId = null;
    const ratings = { 1: 'Needs work', 3: 'Almost there', 5: 'Confident' };
    root.innerHTML = `
      <div class="detail-heading">
        <h2>My writing</h2>
        ${ids.length > 1 ? `
          <select id="writings-filter" aria-label="Filter by word">
            <option value="">All entries (${entries.length})</option>
            ${ids.map(id => `<option value="${this._escape(id)}" ${id === this.filterWordId ? 'selected' : ''}>${this._escape(name(id))}</option>`).join('')}
          </select>` : ''}
      </div>
      ${entries.length ? '<div class="archive-list"></div>' :
        '<p>Finish a writing exercise to save your sentences and paragraphs here.</p>'}`;
    if (!entries.length) return;
    let limit = 10;
    const list = root.querySelector('.archive-list');
    const renderList = () => {
      const filtered = this.filterWordId ? entries.filter(w => group(w) === this.filterWordId) : entries;
      list.innerHTML = filtered.slice(0, limit).map(w => `
        <article class="archive-entry">
          <header>
            <b>${this._escape(name(group(w)))}</b>
            <span>${['essay','analysis'].includes(w.type) ? '' : ratings[this._count(w.selfRating)] || ''}</span>
            <button type="button" class="btn-text" data-delete="${this._escape(w.id)}" aria-label="Delete entry">${icon('x', 18)}</button>
          </header>
          <div>${this._escape(w.text)}</div>
          <button type="button" class="btn-text" data-analyse="${this._escape(w.id)}">${icon('radar',16)} Check in Radar</button>
          <p>${w.topic ? this._escape(w.topic) + ' · ' : ''}${new Date(w.date).toLocaleDateString('en-GB')}</p>
        </article>`).join('') + (limit < filtered.length ? '<button class="btn-text" data-more>Show more</button>' : '');
    };
    root.querySelector('#writings-filter')?.addEventListener('change', event => {
      this.filterWordId = event.target.value || null;
      limit = 10;
      renderList();
    });
    list.addEventListener('click', async event => {
      if (event.target.closest('[data-more]')) {
        limit += 10;
        renderList();
        return;
      }
      const analyse = event.target.closest('[data-analyse]');
      if (analyse) {
        const item = entries.find(w => w.id === analyse.dataset.analyse);
        if (item) await RadarUI.openWriting(item.text);
        return;
      }
      const button = event.target.closest('[data-delete]');
      if (!button) return;
      const ok = await Components.confirmSheet({
        title: 'Delete this entry?', message: 'This will remove the text from My writing. Your word progress and saved flashcard examples will stay the same.',
        confirmLabel: 'Delete entry', danger: true
      });
      if (!ok) return;
      const id = button.dataset.delete;
      await DB.delete('writings', id);
      this._archive(root, entries.filter(w => w.id !== id), wordMap);
    });
    renderList();
  },

  _exportWeek(progress, wordMap, today) {
    const cutoff = new Date(today);
    cutoff.setDate(today.getDate() - 6);
    cutoff.setHours(0, 0, 0, 0);
    const recent = progress
      .filter(p => p.lastSeenDate && new Date(p.lastSeenDate) >= cutoff && new Date(p.lastSeenDate) <= today)
      .sort((a, b) => new Date(b.lastSeenDate) - new Date(a.lastSeenDate));

    let md = '# VocabAbitur — the last seven days\n\n';
    for (const p of recent) {
      const w = wordMap.get(p.wordId);
      if (!w) continue;
      md += `## ${w.term} _(${w.partOfSpeech})_\n${w.definition}\n`;
      if (w.plainAlternative) md += `- Upgrade for **${w.plainAlternative}**${w.usageNote ? ' — ' + w.usageNote : ''}\n`;
      if (w.collocations?.length) md += `- Patterns — ${w.collocations.join(', ')}\n`;
      if (w.exampleSentence) md += `- Example — ${w.exampleSentence}\n`;
      if (typeof p.personalSentence === 'string' && p.personalSentence) {
        md += `- Your sentence — ${this._escape(p.personalSentence).replace(/\s*\n\s*/g, ' ')}\n`;
      }
      md += '\n';
    }
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.id = 'export-modal';
    overlay.innerHTML = `
      <div class="modal-sheet" role="dialog" aria-modal="true" aria-labelledby="week-title">
        <div class="modal-handle"></div>
        <h2 class="section-title" id="week-title">Weekly word list</h2>
        ${recent.length ? `
          <p>${recent.length} word${recent.length === 1 ? '' : 's'} practised in the last seven days</p>
          <textarea class="weekly-export" aria-label="Words in Markdown format" readonly rows="12"></textarea>
          <div class="detail-actions">
            <button class="btn-primary" id="export-copy-btn">Copy text</button>
            <button class="btn-secondary" id="export-download-btn">Save file (.md)</button>
          </div>
          <p class="copy-status" role="status"></p>` : '<p>No words practised in the last seven days. Complete a session to build your revision list.</p>'}
        <button class="btn-text" id="export-close-btn">Close</button>
      </div>`;
    document.body.appendChild(overlay);
    const closeButton = overlay.querySelector('#export-close-btn');
    requestAnimationFrame(() => {
      overlay.classList.add('active');
      closeButton.focus();
    });
    const close = () => {
      overlay.classList.remove('active');
      this.container.querySelector('#export-week-btn')?.focus();
      setTimeout(() => overlay.remove(), 350);
    };
    overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
    closeButton.addEventListener('click', close);
    if (!recent.length) return;
    const textarea = overlay.querySelector('textarea');
    textarea.value = md;
    overlay.querySelector('#export-copy-btn').addEventListener('click', async () => {
      let copied = false;
      try {
        await navigator.clipboard.writeText(md);
        copied = true;
      } catch {
        textarea.focus();
        textarea.select();
        textarea.setSelectionRange(0, md.length);
        try { copied = document.execCommand('copy'); } catch { /* selection remains available */ }
      }
      overlay.querySelector('.copy-status').textContent = copied ? 'Copied to clipboard.' : 'Please copy the selected text manually.';
    });
    overlay.querySelector('#export-download-btn').addEventListener('click', () => {
      const url = URL.createObjectURL(new Blob([md], { type: 'text/markdown;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `vocababitur-${SessionManager._localDayKey(today)}.md`;
      overlay.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    });
  }
};
