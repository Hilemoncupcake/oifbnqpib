const ExamUI = {
  modes: [
    { id: 'challenge', label: 'Sentence upgrade', icon: 'sparkles', description: 'Rewrite a simple sentence' },
    { id: 'essay', label: 'Essay builder', icon: 'pen', description: 'Build your argument' },
    { id: 'analysis', label: 'Text analysis', icon: 'eye', description: 'Explore language and effect' }
  ],

  init(container) { this.container = container; },

  open(page = 'home', unit) {
    this.next = { page, unit };
    return App.showTab('exam');
  },

  countdown(plan) {
    if (plan.daysLeft == null) return 'Set exam date';
    if (plan.daysLeft < 0) return 'Update exam date';
    if (plan.daysLeft === 0) return 'Exam day';
    return plan.daysLeft + (plan.daysLeft === 1 ? ' day' : ' days') + ' to go';
  },

  async render() {
    const { page, unit } = this.next || { page: 'home' };
    this.next = null;
    const c = COURSE[unit];
    const title = { plan: 'Abitur study plan', chapter: c?.title, notebook: 'Mistake notebook' }[page]
      || this.modes.find(m => m.id === page)?.label || 'Exam prep';
    const home = page === 'home';
    const back = page !== 'chapter' && c;
    this.container.innerHTML = `<div class="exam-body">
      ${home ? '' : `<button type="button" class="view-link" id="exam-back">${icon('arrow-right',16)} ${back ? 'Chapter ' + (unit+1) : 'Exam prep'}</button>`}
      <h1 class="page-title">${title}</h1>
      <div id="exam-content"></div></div>`;
    if (!home) this.container.querySelector('#exam-back').onclick = () => back ? this.open('chapter', unit) : this.open();
    const root = this.container.querySelector('#exam-content');
    if (page === 'challenge') return ChallengeUI.render(root, unit);
    if (page === 'analysis' || page === 'essay') return BuilderUI.render(root, page, unit);
    if (page === 'notebook') return NotebookUI.render(root);
    const [settings, progress, words, writings, lists] = await Promise.all([
      DB.getSettings(), DB.getAll('progress'), DB.getAll('words'), DB.getAll('writings'), ClassLists.all()
    ]);
    const plan = Learning.plan(settings, progress);
    const byId = new Map(progress.map(p => [p.wordId, p]));
    const decks = COURSE.map((course, i) => {
      const terms = new Set(course.terms);
      const bank = words.filter(w => terms.has(w.term) || w.unit === i);
      const started = bank.filter(w => !byId.get(w.id)?.isNew).length;
      return { ...course, bank, started };
    });
    const mistakes = progress.filter(p => p.mistakeCount && p.repairStreak < 2).length +
      writings.filter(w => w.type === 'mistake' && !w.resolved).length;
    if (page === 'plan') return this._plan(root, settings, progress, mistakes);
    if (c) return this._chapter(root, unit, decks[unit], byId);
    const unitName = COURSE[plan.unit]?.title || 'All chapters';
    const active = plan.daysLeft >= 0;
    const newCount = Math.max(0,plan.goal - plan.done);
    root.innerHTML = `
      <div class="exam-top">
        <section class="study-banner">
          <div class="banner-copy">
            <div class="eyebrow">${icon('calendar',17)} Abitur study plan</div>
            <h2>${active ? this.countdown(plan) : 'Plan your revision'}</h2>
            <p>${active ? `${newCount} new · ${plan.due} due · ${unitName}` : 'Set your exam date and study days for a daily goal that adjusts as you learn.'}</p>
            <button type="button" class="btn-primary" data-go="plan">${active ? 'View plan' : this.countdown(plan)} ${icon('arrow-right',18)}</button>
          </div>
          <img src="assets/study.svg" alt="">
        </section>
        <div class="study-shortcuts">
          ${Dashboard.modeCard({ id: 'notebook', label: 'Mistake notebook', icon: 'repeat', description: mistakes ? mistakes + ' to practise' : 'Save and revisit corrections' })}
          ${Dashboard.modeCard({ id: 'personal', label: 'My words', icon: 'cards', description: words.filter(w => w.custom).length + ' personal entries' })}
        </div>
      </div>
      <div class="prep-row"><h2>Writing practice</h2><button class="view-link" id="archive">My writing ${icon('arrow-right',16)}</button></div>
      <div class="skill-grid">${this.modes.map(m => Dashboard.modeCard(m)).join('')}</div>
      ${lists.length ? `<div class="prep-row"><h2>My class lists</h2><button class="view-link" id="class-import">Import list ${icon('arrow-right',16)}</button></div>
        <div class="chapter-grid">${lists.map(l => `<button class="card class-unit" data-list="${l.id}">
          <span class="unit-number">${icon('layers',21)}</span>
          <span><strong>${ProgressUI._escape(l.title)}</strong><small>${l.wordIds.filter(id=> !byId.get(id)?.isNew).length} / ${l.wordIds.length} started</small></span>
          ${icon('chevron-right',18)}</button>`).join('')}</div>` : ''}
      <div class="prep-row"><h2>Class chapters</h2><span>${decks.length} chapters</span></div>
      <div class="chapter-grid">
        ${decks.map((d,i) => `<button class="card class-unit" data-unit="${i}">
          <span class="unit-number">${String(i+1).padStart(2,'0')}</span>
          <span><strong>${d.title}</strong><small>${d.started} / ${d.bank.length} started · pp. ${d.pages}</small></span>
          ${icon('chevron-right',18)}
        </button>`).join('')}
      </div>`;
    root.querySelector('[data-go]').onclick = () => this.open('plan');
    root.querySelectorAll('[data-format]').forEach(btn => btn.onclick = () => {
      if (btn.dataset.format === 'personal') return App.openLibrary({ statusFilter: 'mine' });
      this.open(btn.dataset.format);
    });
    root.querySelectorAll('[data-list]').forEach(btn => btn.onclick = () => App.openLibrary({ listId: btn.dataset.list }));
    const importButton = root.querySelector('#class-import');
    if (importButton) importButton.onclick = async () => { await App.openLibrary(); ListImportUI.open(); };
    root.querySelectorAll('[data-unit]').forEach(btn => btn.onclick = () => this.open('chapter', Number(btn.dataset.unit)));
    root.querySelector('#archive').onclick = async () => {
      await App.showTab('progress');
      document.getElementById('writing-archive')?.scrollIntoView();
    };
  },

  _chapter(root, unit, deck, byId) {
    const terms = [...deck.bank].sort((a,b) => a.term.localeCompare(b.term,'en'));
    root.innerHTML = `
      <div class="chapter-head">
        <section class="card chapter-brief">
          <div class="eyebrow">Chapter ${unit+1} · pp. ${deck.pages}</div>
          <h2>${deck.focus}</h2>
          <p>${deck.started} of ${terms.length} words started</p>
          <div class="prep-actions">
            <button class="btn-primary" id="practise-chapter">${icon('play',16)} Practise 10 words</button>
            <button class="btn-secondary" id="view-chapter">View in Library</button>
          </div>
        </section>
        <section class="card chapter-brief">
          <div class="eyebrow">${deck.task}</div>
          <h2>${deck.question}</h2><p>${deck.guide}</p>
          <button class="view-link" id="chapter-speak">${icon('mic',18)} Speak for one minute ${icon('arrow-right',16)}</button>
        </section>
      </div>
      <div class="prep-row"><h2>Writing practice</h2></div>
      <div class="skill-grid">${this.modes.map(m => Dashboard.modeCard(m)).join('')}</div>
      <div class="prep-row"><h2>Chapter vocabulary</h2><span>${terms.length} entries</span></div>
      <div class="term-cloud">${terms.map(w => `<button data-word="${w.id}">${Learning.level(byId.get(w.id)) >= 3 ? icon('check',15) : ''}${w.term}</button>`).join('')}</div>`;
    root.querySelectorAll('[data-format]').forEach(b => b.onclick = () => this.open(b.dataset.format, unit));
    root.querySelectorAll('[data-word]').forEach(b => b.onclick = () => LibraryUI.showWord(b.dataset.word));
    root.querySelector('#view-chapter').onclick = () => App.openLibrary({ unit });
    root.querySelector('#practise-chapter').onclick = () => {
      const priority = w => {
        const p = byId.get(w.id);
        return p.isNew ? 1 : Date.parse(p.nextReviewDate) <= Date.now() ? 0 : 2;
      };
      const bank = Formats._shuffle(terms).sort((a,b) => priority(a) - priority(b));
      return TodayUI.startSelection(bank.slice(0,10).map(w => w.id), 'Chapter ' + (unit + 1));
    };
    root.querySelector('#chapter-speak').onclick = () => TodayUI._startFormat('freespeech', {
      examIndex: EXAM_TOPICS.length - COURSE.length + unit
    });
  },

  _plan(root, settings, progress, mistakes) {
    const old = settings.examPlan;
    const cfg = old || { date: '', target: 2000, limit: 15, days: [1,2,3,4,5,6], unit: -1 };
    const options = (values, chosen) => values.map(v => `<option value="${v}" ${v === chosen ? 'selected' : ''}>${v.toLocaleString('en-GB')}</option>`).join('');
    const now = new Date();
    root.innerHTML = `<div class="plan-grid">
      <form class="card prep-form" id="study-plan">
        <h2>Study preferences</h2>
        <label>English exam date<input required name="date" type="date" min="${SessionManager._localDayKey(now)}" value="${cfg.date}"></label>
        <fieldset><legend>Study days</legend>
          <div class="plan-week">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((day,i) => `
            <label><input type="checkbox" name="days" value="${(i+1)%7}" ${cfg.days.includes((i+1)%7) ? 'checked' : ''}><span>${day}</span></label>`).join('')}</div>
        </fieldset>
        <label>Vocabulary goal (words started)<select name="target">${options([500,1000,1500,2000],cfg.target)}</select></label>
        <label>New words per study day at most<select name="limit">${options([5,10,15,20,25],cfg.limit)}</select></label>
        <label>Focus first on<select name="unit"><option value="-1">All chapters</option>${COURSE.map((d,i) => `<option value="${i}" ${i === cfg.unit ? 'selected' : ''}>${i+1}. ${d.title}</option>`).join('')}</select></label>
        <p>Daily sessions start with your chosen chapter, then draw from the full library. Due reviews stay available every day.</p>
        <button class="btn-primary" id="save-plan">Save plan</button>
        ${old ? '<button type="button" class="btn-text" id="remove-plan">Turn off study plan</button>' : ''}
      </form>
      <section class="card plan-preview" aria-live="polite"></section></div>`;
    const form = root.querySelector('form');
    const preview = root.querySelector('.plan-preview');
    const read = () => {
      const data = new FormData(form);
      return { date: data.get('date'), target: Number(data.get('target')), limit: Number(data.get('limit')),
        days: data.getAll('days').map(Number), unit: Number(data.get('unit')) };
    };
    const refresh = () => {
      const examPlan = read();
      const p = Learning.plan({ ...settings, examPlan },progress);
      const valid = p.daysLeft >= 0;
      form.querySelector('#save-plan').disabled = !valid;
      const saved = old && JSON.stringify(old) === JSON.stringify(examPlan);
      const remaining = Math.max(0,p.goal - p.done);
      const suggestion = mistakes >= 3 ? 'notebook' : p.daysLeft <= 7 ? 'analysis' :
        ['essay','challenge','analysis'][now.getDate() % 3];
      const title = suggestion === 'notebook' ? 'Review mistakes' : this.modes.find(m => m.id === suggestion).label;
      const status = !p.daysLeft ? 'Exam day' : !p.study ? 'Rest day' : p.daysLeft <= 7 ? 'Revision week' : 'Today';
      preview.innerHTML = `
        <div class="eyebrow">${saved ? 'Your schedule' : 'Plan preview'}</div>
        <h2>${valid ? this.countdown(p) : 'Your daily goal'}</h2>
        <p>${p.started.toLocaleString('en-GB')} / ${examPlan.target.toLocaleString('en-GB')} words started</p>
        <progress max="${examPlan.target}" value="${Math.min(p.started,examPlan.target)}" aria-label="Vocabulary goal"></progress>
        ${valid ? `<p>${p.slots} study days before the final week. ${p.left.toLocaleString('en-GB')} words left to start.</p>
          <p>${p.shortfall ? `With this limit, you’ll fall short by ${p.shortfall} words before revision. Adjust the goal, days or daily limit.` : 'Your goal fits this schedule. The last seven days are for revision.'}</p>
          <h3>${status}</h3>
          <p>${remaining} new words · ${p.due} reviews due</p>
          ${saved ? `<div class="plan-tasks">
            ${remaining || p.due ? `<button class="btn-primary" id="start-plan">Start daily session ${icon('arrow-right',17)}</button>` : '<p>Your daily words are complete.</p>'}
            <button class="btn-secondary" id="plan-writing">${title} ${icon('chevron-right',17)}</button>
          </div>` : '<p>Save your changes to apply this goal to daily sessions.</p>'}`
          : `<p>${!examPlan.days.length ? 'Choose at least one study day.' : 'Enter an upcoming exam date to see your daily workload.'}</p>
             <p>The plan spreads new words over your study days, adjusts when you miss a day and reserves the final week for revision.</p>`}`;
      const start = preview.querySelector('#start-plan');
      if (start) start.onclick = () => TodayUI._startFormat('standard');
      const writing = preview.querySelector('#plan-writing');
      if (writing) writing.onclick = () => this.open(suggestion, suggestion !== 'notebook' && p.unit >= 0 ? p.unit : undefined);
    };
    form.oninput = refresh;
    form.onsubmit = async e => {
      e.preventDefault();
      if (!Learning.validPlan(read())) return;
      await DB.updateSettings({ examPlan: read() });
      this.open('plan');
    };
    const remove = form.querySelector('#remove-plan');
    if (remove) remove.onclick = async () => {
      await DB.updateSettings({ examPlan: null });
      this.open();
    };
    refresh();
  }
};
