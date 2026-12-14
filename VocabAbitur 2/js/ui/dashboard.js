const Dashboard = {
  _sky(hour) {
    const moon = hour >= 19 || hour < 5;
    return moon
      ? '<svg aria-hidden="true" viewBox="0 0 36 36"><path fill="#ffc047" d="M25 29A15 15 0 0 1 11 3a15 15 0 0 0 18 21z"/><path fill="#9774ff" d="m25 2 2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/></svg>'
      : '<svg aria-hidden="true" viewBox="0 0 36 36"><circle cx="18" cy="18" r="10" fill="#ffbf3d"/><path stroke="#ffaf23" stroke-width="2.7" stroke-linecap="round" d="M18 2v3M18 31v3M2 18h3M31 18h3M6.5 6.5 9 9M27 27l2.5 2.5M6.5 29.5 9 27M27 9l2.5-2.5"/></svg>';
  },

  render(root, state, stats, saved) {
    const now = new Date();
    const hour = now.getHours();
    const greeting = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
    const date = now.toLocaleDateString('en-GB', { weekday: 'long', month: 'long', day: 'numeric' });
    const practice = ['quick','topic','favorites'].map(id => Formats.get(id)).concat(ExamUI.modes);
    const plan = Learning.plan(state.settings,Object.values(state.progressMap),now);
    const word = this._wordOfDay(now, state.allWords);
    root.innerHTML = `
      <div class="welcome">
        <h1 class="page-title">Good ${greeting}! ${this._sky(hour)}</h1>
        <div class="today-date"><span>${date}</span><button type="button" id="exam-date">${icon('calendar',17)} ${ExamUI.countdown(plan)}</button></div>
      </div>
      <div class="day-grid">
        ${this._hero(state, saved)}
        ${this._week(now, stats, state, plan)}
        <section class="modes">
          <div class="mode-heading">
            <h2>Practice modes</h2>
            <button type="button" class="view-link" id="more-modes">View all ${icon('arrow-right',17)}</button>
          </div>
          <div class="mode-grid">${practice.map(mode => this.modeCard(mode)).join('')}</div>
        </section>
        <section class="card daily-word">
          <div class="panel-row">
            <h2>${icon('sparkles',22)} Word of the day</h2>
            ${LibraryUI.favouriteButton(word, state.progressMap[word.id]?.isFavorite)}
          </div>
          <div class="daily-term">
            <h3>${word.term}</h3>
            ${Speech.supported() ? Speech.button(word.term) : ''}
          </div>
          <div class="daily-pos">${word.partOfSpeech}${state.settings.showGermanHints && word.germanHint ? ' · ' + word.germanHint : ''}</div>
          <p>${word.definition}</p>
          <blockquote>“${QuizGenerator.highlightHeadword(word.term, word.exampleSentence)}”</blockquote>
          <button type="button" id="word-detail" class="view-link">View word ${icon('arrow-right',17)}</button>
        </section>
      </div>
      <div id="mission-slot"></div>`;
    root.querySelector('#start-session').addEventListener('click', () =>
      saved ? TodayUI.resume(saved) : TodayUI._startFormat(state.newWords.length || state.reviewWords.length ? 'standard' : 'quick'));
    root.querySelector('#more-modes').onclick = () => this._allModes(state);
    root.querySelector('#exam-date').onclick = () => ExamUI.open('plan');
    root.querySelector('#edit-goal').onclick = () => plan.daysLeft >= 0 ? ExamUI.open('plan') : this._editGoal(state.settings.dailyNewWordCount);
    root.querySelector('#weekly-progress').onclick = () => App.showTab('progress');
    root.querySelector('#word-detail').onclick = () => LibraryUI.showWord(word.id);
    root.querySelector('.library-star').onclick = e => LibraryUI.toggleFavourite(e.currentTarget);
    Speech.bind(root);
    this._bindModes(root);
  },

  _hero(state, saved) {
    const fresh = state.newWords.length;
    const due = state.reviewWords.length;
    const complete = !fresh && !due;
    const time = Math.max(1, Math.ceil(fresh * 0.8 + due * 0.35));
    const label = saved ? saved.label : complete ? 'All caught up!' : 'Daily session';
    const resumeInfo = saved?.special ? EXAM_TOPICS[saved.examIndex].label
      : saved?.phase === 'flashcards' ? `Card ${saved.currentIndex + 1} of ${saved.newWords.length}`
      : `${saved?.results.total || 0} answered`;
    const cta = saved ? 'Resume session' : complete ? 'Extra practice' : 'Start session';
    return `
      <section class="day-hero${saved ? ' resuming' : ''}">
        <span class="hero-tag">${saved ? icon('repeat',16) + ' In progress' : complete ? icon('check',16) + ' Complete' : icon('clock',16) + ' ~' + time + ' min'}</span>
        <h2>${label}</h2>
        <div class="session-counts">
          ${saved ? `<span>${icon('repeat',18)} ${resumeInfo}</span>` : complete
            ? '<span>Try a five-question quiz.</span>'
            : `<span>${icon('cards',18)} ${fresh} new word${fresh === 1 ? '' : 's'}</span>
               <span>${icon('repeat',18)} ${due} review${due === 1 ? '' : 's'}</span>`}
        </div>
        <button type="button" id="start-session" class="btn-primary">${cta} ${icon('arrow-right',21)}</button>
      </section>`;
  },

  _week(now, stats, state, plan) {
    const completed = new Set(stats.sessionDates);
    const start = (now.getDay() + 6) % 7;
    const goal = plan.goal;
    const count = Object.values(state.progressMap).filter(p => p.firstStudied === state.day).length;
    const days = ['Mo','Tu','We','Th','Fr','Sa','Su'].map((day,i) => {
      const dt = new Date(now);
      dt.setDate(dt.getDate() - start + i);
      const done = completed.has(SessionManager._localDayKey(dt));
      return `<div class="week-day ${i === start ? 'current' : ''} ${done ? 'done' : ''}"
        ${i === start ? 'aria-current="date"' : ''}>
        <span>${day}</span><b>${done ? icon('check',18) + '<span class="sr-only">Studied</span>' : dt.getDate()}</b></div>`;
    }).join('');
    return `<section class="card week-panel">
      <div class="panel-row">
        <h2>This week</h2>
        <button id="weekly-progress" aria-label="View progress">${icon('chevron-right',20)}</button>
      </div>
      <div class="week-days">${days}</div>
      <div class="daily-progress">
        <div class="panel-row">
          <button id="edit-goal" aria-label="Edit daily goal" title="Edit daily goal">Daily goal ${icon('pen',15)}</button>
          <span>${goal ? `<b>${count}</b> / ${goal} new words` : 'Review only'}</span>
        </div>
        <progress value="${goal ? Math.min(goal,count) : 1}" max="${goal || 1}" aria-label="Daily goal"></progress>
      </div>
    </section>`;
  },

  // The same word all day, including after a reload and with no internet.
  _wordOfDay(now, words) {
    const bank = words.filter(w => /^[a-z]{5,13}$/.test(w.term) && w.exampleSentence &&
      w.exampleSentence.length <= 110 && w.definition.length <= 86 &&
      w.exampleSentence.toLowerCase().includes(w.term));
    const day = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000;
    return bank[(day * 97) % bank.length] || words[0];
  },

  modeCard(format, disabled = false) {
    return `<button type="button" class="card mode-card" data-format="${format.id}" ${disabled ? 'disabled' : ''}>
      <span class="mode-symbol">${icon(format.icon,25)}</span>
      ${icon('chevron-right',19)}
      <span class="mode-text"><b>${format.label}</b><span>${disabled ? format.emptyMessage : format.description}</span></span>
    </button>`;
  },

  _bindModes(root) {
    root.querySelectorAll('[data-format]').forEach(button => {
      button.onclick = () => {
        root.closest('.modal-overlay')?.remove();
        const id = button.dataset.format;
        if (ExamUI.modes.some(mode => mode.id === id)) return ExamUI.open(id);
        if (id === 'topic') return this._chooseTopic();
        if (id === 'favorites' && !Object.values(SessionManager.state.progressMap).some(p => p.isFavorite)) {
          this._sheet('Build your favourites', `<p>Star words in the Library to practise them together here.</p>
            <button class="btn-primary mt-24">Explore library ${icon('arrow-right')}</button>`, sheet => {
            sheet.querySelector('.btn-primary').onclick = () => { sheet.remove(); App.openCategory(null); };
          });
          return;
        }
        TodayUI._startFormat(id);
      };
    });
  },

  _sheet(title, body, bind) {
    const el = document.createElement('div');
    el.className = 'modal-overlay';
    el.innerHTML = `<div class="modal-sheet dashboard-sheet">
      <button type="button" class="modal-close" aria-label="Close">${icon('x')}</button>
      <div class="modal-handle"></div><h2 class="section-title">${title}</h2>${body}</div>`;
    document.body.append(el);
    el.addEventListener('click', e => { if (e.target === el || e.target.closest('.modal-close')) el.remove(); });
    bind(el);
    requestAnimationFrame(() => el.classList.add('active'));
  },

  _editGoal(current) {
    this._sheet('Daily goal', `<p>How many new words would you like to learn each day?</p>
      <div class="goal-options">${[5,10,15].map(n => `
        <button data-goal="${n}" aria-pressed="${current === n}">${n} <small>words</small></button>`).join('')}</div>
      <button class="btn-primary" id="save-goal">Save goal</button>`, sheet => {
      const options = sheet.querySelectorAll('[data-goal]');
      options.forEach(button => {
        button.onclick = () => options.forEach(b => b.setAttribute('aria-pressed', b === button));
      });
      sheet.querySelector('#save-goal').onclick = async event => {
        event.currentTarget.disabled = true;
        await DB.updateSettings({ dailyNewWordCount: Number(sheet.querySelector('[aria-pressed=true]').dataset.goal) });
        sheet.remove();
        TodayUI.render();
      };
    });
  },

  _allModes(state) {
    const ctx = { allProgress: Object.values(state.progressMap), byId: Object.fromEntries(state.allWords.map(w => [w.id,w])) };
    const modes = Formats.LIST.filter(f => !['standard','selection'].includes(f.id)).concat(ExamUI.modes).map(f => {
      const empty = f.emptyMessage && !f.build(ctx).reviewWords.length;
      return this.modeCard(f, empty);
    });
    this._sheet('All practice modes', `<div class="full-modes">${modes.join('')}</div>`, el => this._bindModes(el));
  },

  _chooseTopic() {
    this._sheet('Choose a topic', `<button class="btn-secondary" id="school-topics">${icon('book', 18)} Browse class chapters</button><div class="topic-list">${Object.entries(CATEGORIES).map(([key,c]) =>
      `<button class="topic-option" data-cat="${key}" style="--topic:${c.color}">${c.name} ${icon('chevron-right',16)}</button>`).join('')}</div>`, sheet => {
      sheet.querySelector('#school-topics').onclick = () => { sheet.remove(); ExamUI.open(); };
      sheet.querySelectorAll('[data-cat]').forEach(btn => {
        btn.onclick = () => {
          const key = btn.dataset.cat;
          sheet.remove();
          TodayUI._startFormat('topic', { categoryKey: key, label: CATEGORIES[key].name });
        };
      });
    });
  }
};
