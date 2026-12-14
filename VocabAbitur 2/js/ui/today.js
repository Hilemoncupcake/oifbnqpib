const TodayUI = {
  container: null,

  init(container) {
    this.container = container;
    container.addEventListener('input', event => {
      if (event.target.matches('#write-input,#quiz-input')) SessionManager.checkpoint();
    });
    window.addEventListener('pagehide', () => {
      if (this._inSession) SessionManager.checkpoint();
    });
  },

  async render() {
    this.stop();
    this.day = new Date().toDateString();
    this.container.scrollTop = 0;
    this.container.classList.remove('learning');
    const [state, stats, snapshot] = await Promise.all([
      SessionManager.prepare(), DB.getStats(), DB.get('stats', 'session')
    ]);
    this.saved = snapshot?.version === VOCABULARY_DATA.version ? snapshot.round : null;
    App.updateStreak(stats);
    Dashboard.render(this.container, state, stats, this.saved);
    await this._renderMissionCard();
  },

  async refreshSettings() {
    const st = SessionManager.state;
    const settings = await DB.getSettings();
    if (st) st.settings = settings;
    this.container.querySelectorAll('.study-translation').forEach(el => el.open = settings.showGermanHints);
  },

  stop() {
    this._inSession = false;
    clearTimeout(this._next);
    clearInterval(this._speechInterval);
    this._cancelTimer?.();
    QuizQuestionUI._clearHintTimers();
    Speech.cancel();
  },

  async resume(round) {
    this.saved = null;
    this._inSession = true;
    await SessionManager.resume(round);
    this._resumeSession();
  },

  async startSelection(wordIds, label) {
    if (wordIds.length) return this._startFormat('selection', { wordIds, label });
  },

  async _startFormat(id, extra = {}) {
    if (this._starting) return;
    this._starting = true;
    try {
      if (this._inSession || this.saved) {
        const replace = await Components.confirmSheet({
          title: 'Start a different session?',
          message: 'Your answers are saved. This will replace your unfinished session.',
          confirmLabel: 'Start new session', cancelLabel: 'Cancel'
        });
        if (!replace) return;
        await App.clearSession();
        this.saved = null;
      }
      this.stop();
      const state = await SessionManager.prepare(id, extra);
      App.reveal('today');
      if (state.special) {
        state.phase = state.special;
        this._resumeSession();
      } else if (state.newWords.length || state.reviewWords.length) {
        await this._startSession();
      } else {
        this._toast(Formats.get(id).emptyMessage || 'No words available right now.');
        await this.render();
      }
    } finally { this._starting = false; }
  },

  // Phase 6: a check-in card at the top of Today for any still-open mission.
  async _renderMissionCard() {
    const missions = await DB.getOpenMissions();
    if (!missions.length) return;
    const mission = missions[0];
    const pending = mission.wordIds.filter(id => !mission.usedIds.includes(id));
    if (!pending.length) return;

    const allWords = await DB.getAll('words');
    const wordById = {};
    allWords.forEach(w => { wordById[w.id] = w; });

    const rows = mission.wordIds.map(id => {
      const w = wordById[id];
      if (!w) return '';
      const used = mission.usedIds.includes(id);
      return `<div class="mission-row">
        <span class="mission-word">${w.term}</span>
        <button class="mission-use-btn ${used ? 'done' : ''}" data-id="${id}" ${used ? 'disabled' : ''}>${used ? 'used ✓' : 'I used it'}</button>
      </div>`;
    }).join('');

    const card = document.createElement('div');
    card.className = 'card mission-card';
    card.innerHTML = `
      <div class="mission-head">
        <div class="mission-title">Did you use these?</div>
        <button class="mission-dismiss" aria-label="Dismiss">×</button>
      </div>
      <div class="mission-sub">Use them in a homework text, an email, or a class discussion.</div>
      <div class="mission-rows">${rows}</div>`;
    this.container.querySelector('#mission-slot')?.append(card);

    card.querySelectorAll('.mission-use-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        const id = btn.dataset.id;
        await DB.recordMissionUse(id);
        mission.usedIds.push(id);
        if (mission.usedIds.length >= mission.wordIds.length) mission.completed = true;
        await DB.put('missions', mission);
        btn.classList.add('done');
        btn.disabled = true;
        btn.textContent = 'used ✓';
        if (mission.completed) setTimeout(() => card.remove(), 500);
      });
    });
    card.querySelector('.mission-dismiss').addEventListener('click', async () => {
      mission.completed = true;
      await DB.put('missions', mission);
      card.remove();
    });
  },

  _toast(msg) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.setAttribute('role','status');
    t.textContent = msg;
    document.body.appendChild(t);
    requestAnimationFrame(() => t.classList.add('show'));
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 2200);
  },

  async _startSession() {
    this._inSession = true;
    await SessionManager.startSession();
    if (SessionManager.state.phase === 'flashcards') this._renderFlashcards();
    else this._continueAfterPhaseStart();
  },

  // After a phase-start call, the session may have skipped ahead (empty phases)
  // all the way to completion — render whatever we landed on.
  async _continueAfterPhaseStart() {
    if (SessionManager.state.phase === 'complete') {
      await SessionManager.completeSession();
      this._renderComplete();
    } else {
      this._renderQuiz();
    }
  },

  // Re-show the current step after the learner visited another tab.
  _resumeSession() {
    const st = SessionManager.state;
    if (st.special === 'workshop') { this._renderWorkshop(); return; }
    if (st.special === 'freespeech') { this._renderFreeSpeech(); return; }
    if (st.phase === 'flashcards') this._renderFlashcards();
    else this._renderQuiz();
  },

  // A small ✕ in the session header to leave early, with a confirmation.
  _addExitButton() {
    if (this.container.querySelector('.session-exit')) return;
    this.container.classList.add('learning');
    this.container.scrollTop = 0;
    SessionManager.checkpoint();
    const btn = document.createElement('button');
    btn.className = 'session-exit';
    btn.setAttribute('aria-label', 'End session');
    btn.innerHTML = icon('x',21);
    btn.addEventListener('click', async () => {
      const answered = SessionManager.state?.results.total > 0;
      const hasDraft = SessionManager.state?.workshopDraft || SessionManager.getCurrentQuestion()?.draft;
      const ok = await Components.confirmSheet({
        title: 'End this session?',
        message: hasDraft ? 'Ending this session discards the current draft. Choose Pause instead to save it.' : answered
          ? 'Your answers so far are saved. Only finished sessions count towards your streak.'
          : 'Nothing has been answered yet. Only finished sessions count towards your streak.',
        confirmLabel: 'End session',
        cancelLabel: 'Keep going',
        danger: true
      });
      if (!ok) return;
      await App.clearSession();
      await this.render();
    });
    const pause = document.createElement('button');
    pause.className = 'session-pause';
    pause.textContent = 'Pause';
    pause.addEventListener('click', async () => {
      this.stop();
      await SessionManager.checkpoint();
      await this.render();
    }, { once: true });
    this.container.prepend(btn, pause);
  },

  _renderFlashcards() {
    const state = SessionManager.state;
    if (!state.newWords[state.currentIndex]) {
      this._onFlashcardsDone();
      return;
    }

    FlashcardUI.render(this.container, state.newWords, state.currentIndex, state.settings);
    this._addExitButton();

    document.getElementById('flashcard-next-btn').addEventListener('click', () => {
      document.getElementById('flashcard-next-btn').disabled = true;
      document.getElementById('flashcard-known-btn').disabled = true;
      const result = SessionManager.nextCard();
      if (result.done) {
        this._onFlashcardsDone();
      } else {
        this._renderFlashcards();
      }
    });

    const knownBtn = document.getElementById('flashcard-known-btn');
    if (knownBtn) {
      knownBtn.addEventListener('click', async () => {
        knownBtn.disabled = true;
        document.getElementById('flashcard-next-btn').disabled = true;
        const word = state.newWords[state.currentIndex];
        const result = await SessionManager.markKnown();
        this._toast(`“${word.term}” marked as known — it will come back in a review.`);
        if (result.done) this._onFlashcardsDone();
        else this._renderFlashcards();
      }, { once: true });
    }
  },

  async _onFlashcardsDone() {
    await SessionManager.startReviewPhase();
    if (SessionManager.state.phase === 'complete') {
      await SessionManager.completeSession();
      this._renderComplete();
      return;
    }
    this._renderQuiz();
  },

  _renderQuiz() {
    const state = SessionManager.state;
    const question = SessionManager.getCurrentQuestion();
    if (!question) {
      this._onQuizPhaseDone();
      return;
    }

    const phaseLabel = state.phase === 'write' ? 'Write it'
      : state.format !== 'standard' ? state.label
      : state.phase === 'review-quiz' ? 'Review' : 'Quick quiz';
    QuizQuestionUI.render(
      this.container,
      question,
      state.currentQuizIndex,
      state.quizQuestions.length,
      phaseLabel
    );
    this._addExitButton();

    if (question.inputMode === 'type') {
      this._bindTypeQuestion(question, state);
    } else if (question.inputMode === 'write') {
      this._bindWriteQuestion(question, state);
    } else {
      this._bindChoiceQuestion(question, state);
    }
  },

  _speakAfterAnswer(question, state) {
    if (state.settings.autoSpeak && typeof Speech !== 'undefined' && Speech.supported()) {
      Speech.speak(question.word.term, { rate: state.settings.speechRate });
    }
  },

  _advanceAfterQuiz(result) {
    if (result && result.done) this._onQuizPhaseDone();
    else this._renderQuiz();
  },

  _bindChoiceQuestion(question, state) {
    const optionsEl = document.getElementById('quiz-options');
    let answered = false;
    const timeMs = state.quizConstraints && state.quizConstraints.timePerQuestionMs;

    // Speed format: a per-question countdown. A timeout is "too slow" — skip
    // the word without any SM-2 damage.
    const cancelTimer = this._cancelTimer = timeMs ? this._startSpeedTimer(timeMs, () => {
      if (answered) return;
      answered = true;
      optionsEl.querySelectorAll('.quiz-option').forEach(o => o.classList.add('disabled'));
      const fb = document.getElementById('quiz-feedback');
      if (fb) { fb.innerHTML = 'Too slow — moving on'; fb.style.color = 'var(--text-secondary)'; }
      const result = SessionManager.skipQuestion();
      SessionManager.checkpoint();
      this._next = setTimeout(() => this._advanceAfterQuiz(result), 700);
    }) : null;

    optionsEl.addEventListener('click', async (e) => {
      const btn = e.target.closest('.quiz-option');
      if (!btn || btn.classList.contains('disabled') || answered) return;
      answered = true;
      if (cancelTimer) cancelTimer();

      const correct = btn.dataset.correct === 'true';
      const responseTime = QuizQuestionUI.getResponseTime();

      QuizQuestionUI.showResult(btn, correct, question.correctAnswer, question.explanation);
      this._speakAfterAnswer(question, state);

      const result = await SessionManager.answerQuestion(correct, responseTime, { given: question.options[btn.dataset.index].text });

      SessionManager.checkpoint();
      if (timeMs) {
        this._next = setTimeout(() => this._advanceAfterQuiz(result), correct ? 700 : 1200);
      } else {
        this._renderContinue(() => this._advanceAfterQuiz(result));
      }
    });
  },

  // Show a Continue button after a wrong answer so the correct answer and any
  // explanation stay on screen until the learner is ready to move on.
  _renderContinue(onContinue) {
    const feedback = document.getElementById('quiz-feedback');
    if (!feedback) { onContinue(); return; }
    if (document.getElementById('quiz-continue-btn')) return;
    const btn = document.createElement('button');
    btn.className = 'btn-primary quiz-continue-btn';
    btn.id = 'quiz-continue-btn';
    btn.textContent = 'Continue';
    btn.addEventListener('click', onContinue, { once: true });
    feedback.insertAdjacentElement('afterend', btn);
    requestAnimationFrame(() => {
      btn.focus({ preventScroll: true });
      btn.scrollIntoView({ block: 'nearest' });
    });
  },

  _startSpeedTimer(ms, onExpire) {
    const bar = document.getElementById('speed-timer');
    const fill = document.createElement('div');
    fill.className = 'speed-timer-fill';
    bar.replaceChildren(fill);
    let remaining = ms;
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      if (App.tab === 'today' && !document.hidden && !document.querySelector('.modal-overlay')) {
        remaining -= now - last;
        fill.style.width = Math.max(0, 100 * remaining / ms) + '%';
      }
      last = now;
      if (remaining <= 0) {
        clearInterval(timer);
        onExpire();
      }
    }, 60);
    return () => { clearInterval(timer); bar.replaceChildren(); };
  },

  _bindTypeQuestion(question, state) {
    const input = document.getElementById('quiz-input');
    const checkBtn = document.getElementById('quiz-check-btn');
    const hintBtn = document.getElementById('quiz-hint-btn');
    const revealBtn = document.getElementById('quiz-reveal-btn');

    let mode = 'answering'; // 'answering' -> 'retype' -> 'done'
    let pendingResult = null;

    const submit = async (reveal = false) => {
      if (mode === 'done' || mode === 'grading') return;

      if (mode === 'retype') {
        // A wrong answer must be typed correctly once before continuing.
        const v = AnswerCheck.check(input.value, question.answer, question.alternatives);
        if (v.verdict === 'exact') {
          mode = 'done';
          this._advanceAfterQuiz(pendingResult);
        } else {
          input.classList.remove('shake');
          void input.offsetWidth; // restart animation
          input.classList.add('shake');
          input.focus();
        }
        return;
      }

      if (!reveal && !input.value.trim()) { input.focus(); return; }
      mode = 'grading';

      const rt = QuizQuestionUI.getResponseTime();
      const hintsUsed = QuizQuestionUI.getHintsUsed();
      const verdict = reveal ? 'wrong'
        : AnswerCheck.check(input.value, question.answer, question.alternatives).verdict;
      const correct = verdict === 'exact' || verdict === 'typo';

      this._speakAfterAnswer(question, state);

      const given = reveal ? 'Answer revealed' : input.value.trim();
      QuizQuestionUI.showTypedResult(verdict, question.answer);

      const result = await SessionManager.answerQuestion(correct, rt, { verdict, hintsUsed, productive: true, given });

      SessionManager.checkpoint();
      if (verdict === 'wrong') {
        pendingResult = result;
        mode = 'retype';
        QuizQuestionUI.enterRetypeMode();
      } else {
        mode = 'done';
        this._renderContinue(() => this._advanceAfterQuiz(result));
      }
    };

    checkBtn.addEventListener('click', () => submit());
    revealBtn.addEventListener('click', () => submit(true));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing && !e.repeat) { e.preventDefault(); submit(); }
    });
    hintBtn.addEventListener('click', () => {
      QuizQuestionUI.revealHint(QuizQuestionUI.getHintsUsed() + 1);
      input.focus();
    });
  },

  // --- Phase 5: free-writing task ---
  _bindWriteQuestion(question, state) {
    const input = document.getElementById('write-input');
    const submitBtn = document.getElementById('write-submit-btn');
    const hints = document.getElementById('write-hints');

    const runCheck = () => {
      const res = WriteCheck.check(input.value, question.word);
      hints.innerHTML = res.issues
        .map(i => `<div class="write-hint ${i.blocking ? 'blocking' : ''}">${i.text}</div>`).join('');
      submitBtn.disabled = !res.ok;
    };
    input.addEventListener('input', runCheck);
    runCheck();

    submitBtn.addEventListener('click', () => {
      const res = WriteCheck.check(input.value, question.word);
      if (!res.ok) return;
      const text = input.value.trim();
      input.disabled = true;
      submitBtn.style.display = 'none';
      hints.innerHTML = '';

      // Order of operations (Phase 10): write first, then optional AI feedback,
      // then self-rate anyway. The self-rating is always available immediately
      // and stays the sole input to SM-2 — learning never waits on the network.
      const aiOn = typeof AI !== 'undefined' && AI.isEnabled();
      QuizQuestionUI.showWriteResult(question, { aiPending: aiOn });
      this._speakAfterAnswer(question, state);
      this._bindRating(question, state, text);
      if (aiOn) this._runAiFeedback(question, text);
    }, { once: true });
  },

  // Keep the model answer and self-rating available during network requests.
  async _runAiFeedback(question, text) {
    const slot = document.getElementById('ai-feedback');
    if (!slot) return;
    let result = null;
    try {
      result = await AI.evaluateSentence(question.word, text, question.topic || null);
    } catch (e) { result = null; }

    // The slot may be gone if the user already rated and moved on.
    const el = document.getElementById('ai-feedback');
    if (el !== slot) return NotebookUI.finishSavedReview(slot, text, result?.mistakes);
    if (!result || result.error) {
      el.className = 'ai-feedback unavailable';
      el.textContent = result?.error || 'AI feedback unavailable.';
      return;
    }

    const esc = (s) => (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const label = { good: 'Idiomatic', ok: 'Acceptable', off: 'Off' }[result.verdict] || 'Feedback';
    const better = result.betterVersion
      ? `<div class="ai-better"><span class="model-sublabel">Sharper:</span> ${esc(result.betterVersion)}</div>` : '';
    const reg = result.registerFit
      ? `<div class="ai-meta">Register: ${esc(result.registerFit)}</div>` : '';
    el.className = `ai-feedback verdict-${result.verdict}`;
    el.innerHTML = `
      <div class="ai-head"><span class="ai-badge">AI</span><span class="ai-verdict">${label}</span></div>
      ${result.comment ? `<div class="ai-comment">${esc(result.comment)}</div>` : ''}
      ${reg}${better}`;
    await NotebookUI.showAiCorrection(el, text, result.mistakes);
  },

  _bindRating(question, state, text) {
    document.querySelectorAll('.rating-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        this.container.querySelectorAll('.rating-btn').forEach(b => b.disabled = true);
        const quality = parseInt(btn.dataset.rating, 10);
        const correct = quality >= 3;

        // Persist the writing for later revision.
        const aiSlot = this.container.querySelector('#ai-feedback');
        const writingId = `w_${Date.now()}_${question.word.id}`;
        await DB.put('writings', {
          id: writingId,
          wordId: question.word.id,
          type: question.type,
          topic: question.topic || null,
          text,
          selfRating: quality,
          date: new Date().toISOString()
        });

        if (aiSlot) aiSlot.dataset.writingId = writingId;

        // Self-rating drives SM-2 directly (quality 5 / 3 / 1).
        const check = WriteCheck.check(text, question.word);
        const result = await SessionManager.answerQuestion(correct, 0, {
          quality, given: text, applied: check.present && check.wordCount >= 6
        });

        SessionManager.checkpoint();
        if (quality === 5) {
          this._offerSavePersonal(question, text, () => this._advanceAfterQuiz(result));
        } else {
          this._advanceAfterQuiz(result);
        }
      }, { once: true });
    });
  },

  _offerSavePersonal(question, text, done) {
    const el = document.getElementById('write-result');
    el.innerHTML = `
      <div class="save-personal">
        <div class="save-prompt">Save this as your example for <b>${question.word.term}</b>?</div>
        <div class="save-actions">
          <button class="btn-secondary" id="save-personal-yes">Save it</button>
          <button class="btn-text" id="save-personal-no">No thanks</button>
        </div>
      </div>`;
    document.getElementById('save-personal-yes').addEventListener('click', async () => {
      await DB.updateProgress(question.word.id, {
        personalSentence: text,
        personalSentenceDate: new Date().toISOString()
      });
      done();
    }, { once: true });
    document.getElementById('save-personal-no').addEventListener('click', done, { once: true });
  },

  _examHeader(st) {
    return `<div class="exam-topic">
      <label for="exam-choice">Exam topic</label>
      <select id="exam-choice">${EXAM_TOPICS.map((topic, i) =>
        `<option value="${i}" ${st.examIndex === i ? 'selected' : ''}>${topic.label}</option>`).join('')}</select>
    </div>`;
  },

  _examPrompt(st) {
    const topic = EXAM_TOPICS[st.examIndex];
    return `<div class="exam-prompt"><h1>${topic.question}</h1>
      <details><summary>Planning tip</summary><p>${topic.focus}</p></details></div>`;
  },

  _bindExam(st) {
    this.container.querySelector('#exam-choice')?.addEventListener('change', event => {
      Object.assign(st, Formats.examSet(st.special, st.allWords, Object.values(st.progressMap), Number(event.target.value)));
      this._resumeSession();
    });
    this.container.querySelectorAll('[data-term]').forEach(b =>
      b.onclick = () => LibraryUI.showWord(b.dataset.term));
  },

  // Writing workshop
  _renderWorkshop() {
    const st = SessionManager.state;
    const words = st.specialWords;
    if (!words.length) { this._toast('Not enough known words yet for a workshop.'); this.render(); return; }
    this._inSession = true;
    if (st.workshopStep === 'write') { this._renderWorkshopWrite(); return; } // resuming
    st.workshopStep = 'study';
    this.container.innerHTML = `
      <div class="session-phase-label study-heading">Workshop</div>
      <div class="workshop">
        ${this._examHeader(st)}
        ${this._examPrompt(st)}
        <h2 class="workshop-title">Study these five words</h2>
        <div class="workshop-words">
          ${words.map(w => `<button type="button" class="workshop-word" data-term="${w.id}"><span class="ww-term">${w.term}</span><span class="ww-def">${w.definition}</span></button>`).join('')}
        </div>
        <button class="btn-primary" id="workshop-continue">Continue to writing</button>
      </div>`;
    this._addExitButton();
    this._bindExam(st);
    document.getElementById('workshop-continue').addEventListener('click', () => this._renderWorkshopWrite());
  },

  _renderWorkshopWrite() {
    const st = SessionManager.state;
    const words = st.specialWords;
    st.workshopStep = 'write';
    // Keep the prompt and the draft so switching tabs never loses a paragraph.
    const prompt = EXAM_TOPICS[st.examIndex].question;
    this.container.innerHTML = `
      <div class="session-phase-label study-heading">Workshop</div>
      <div class="quiz-container study-question">
        ${this._examPrompt(st)}
        <div class="workshop-instruction">Aim for 80–120 words. Try to use all five expressions.</div>
        <div class="workshop-checklist">
          ${words.map(w => `<button type="button" class="wc-chip" data-term="${w.id}">${w.term}</button>`).join('')}
        </div>
        <textarea id="workshop-input" class="write-input" rows="8" aria-label="Your paragraph" maxlength="4000" placeholder="Write your paragraph…"
          autocapitalize="sentences" autocorrect="on" spellcheck="true"></textarea>
        <div class="workshop-count" id="workshop-count">0 words</div>
        <button class="btn-primary" id="workshop-submit" disabled>Submit</button>
      </div>
      <div id="write-result" class="write-result"></div>`;

    this._addExitButton();
    this._bindExam(st);
    const input = document.getElementById('workshop-input');
    const countEl = document.getElementById('workshop-count');
    const submit = document.getElementById('workshop-submit');
    if (st.workshopDraft) input.value = st.workshopDraft;
    const update = () => {
      st.workshopDraft = input.value;
      SessionManager.checkpoint();
      const text = input.value.trim();
      const wc = text.match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu)?.length || 0;
      countEl.textContent = `${wc} word${wc === 1 ? '' : 's'}${wc < 6 ? ' · Write at least 6 words to submit' : ''}`;
      countEl.className = 'workshop-count' + (wc >= 80 && wc <= 120 ? ' good' : '');
      words.forEach(w => {
        const chip = this.container.querySelector(`.wc-chip[data-term="${w.id}"]`);
        if (chip) chip.classList.toggle('used', WriteCheck._appears(w.term, text));
      });
      submit.disabled = wc < 6;
    };
    input.addEventListener('input', update);
    update();
    const finish = () => {
      const text = input.value.trim();
      st.workshopSubmitted = true;
      SessionManager.checkpoint();
      input.disabled = true;
      submit.style.display = 'none';
      this._specialRating(words, text, prompt, 'workshop',
        `${words.filter(w => WriteCheck._appears(w.term, text)).length} of ${words.length} expressions used. Did you explain your point, support it with an example and link it to the question?`);
    };
    if (st.workshopSubmitted) { finish(); return; } // resuming at the rating step
    submit.addEventListener('click', finish, { once: true });
  },

  // One-minute oral practice. Audio is never recorded.
  _renderFreeSpeech() {
    const st = SessionManager.state;
    const words = st.specialWords;
    if (!words.length) { this._toast('Not enough known words yet.'); this.render(); return; }
    this._inSession = true;
    const prompt = EXAM_TOPICS[st.examIndex].question;
    this.container.innerHTML = `
      <div class="session-phase-label study-heading">Free speech</div>
      <div class="quiz-container study-question">
        ${this._examHeader(st)}
        ${this._examPrompt(st)}
        <div class="workshop-instruction">Speak for one minute. Try to use these words.</div>
        <div class="workshop-checklist">${words.map(w => `<button class="wc-chip" data-term="${w.id}">${w.term}</button>`).join('')}</div>
        <div class="freespeech-timer" id="fs-timer">1:00</div>
        <button class="btn-primary" id="fs-start">Start speaking</button>
        <button class="btn-secondary hidden" id="fs-done">Done</button>
      </div>
      <div id="write-result" class="write-result"></div>`;

    this._addExitButton();
    this._bindExam(st);
    const timerEl = document.getElementById('fs-timer');
    const startBtn = document.getElementById('fs-start');
    const doneBtn = document.getElementById('fs-done');
    const display = () => {
      const t = st.remaining ?? 60;
      timerEl.textContent = t > 0 ? Math.floor(t/60) + ':' + String(t % 60).padStart(2, '0') : 'Time!';
    };
    display();
    const finish = () => {
      clearInterval(this._speechInterval);
      startBtn.hidden = doneBtn.hidden = true;
      startBtn.classList.add('hidden');
      doneBtn.classList.add('hidden');
      document.getElementById('exam-choice').disabled = true;
      st.speechComplete = true;
      SessionManager.checkpoint();
      this._specialRating(words, '(spoken)', prompt, 'freespeech', 'Did you state your opinion, give a reason and illustrate it with an example?');
    };
    if (st.speechComplete) return finish();
    if (st.remaining !== undefined) {
      startBtn.textContent = 'Continue speaking';
      document.getElementById('exam-choice').disabled = true;
    }
    startBtn.addEventListener('click', () => {
      document.getElementById('exam-choice').disabled = true;
      startBtn.classList.add('hidden');
      doneBtn.classList.remove('hidden');
      st.remaining ??= 60;
      this._speechInterval = setInterval(() => {
        if (document.hidden || App.tab !== 'today' || document.querySelector('.modal-overlay')) return;
        st.remaining--;
        display();
        if (st.remaining <= 0) finish();
      }, 1000);
    }, { once: true });
    doneBtn.addEventListener('click', finish, { once: true });
  },

  _specialRating(words, text, prompt, type, summaryLine) {
    const el = document.getElementById('write-result');
    const labels = type === 'freespeech'
      ? { 5: 'Fluent', 3: 'Okay', 1: 'Struggled' }
      : { 5: 'Confident', 3: 'Mostly right', 1: 'Needs practice' };
    el.innerHTML = `
      <div class="model-answer"><div class="model-sentence">${summaryLine}</div></div>
      ${type === 'freespeech' ? `<fieldset class="spoken-words"><legend>Which words did you use?</legend>
        ${words.map(w => `<label><input type="checkbox" value="${w.id}"> ${w.term}</label>`).join('')}</fieldset>` : ''}
      <div class="rating-label">How did it go?</div>
      <div class="rating-buttons">
        ${[5,3,1].map((r,i) => `<button class="rating-btn rating-${['good','ok','bad'][i]}" data-rating="${r}">${labels[r]}</button>`).join('')}
      </div>`;
    requestAnimationFrame(() => el.scrollIntoView({ block: 'nearest' }));
    document.querySelectorAll('.rating-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        this.container.querySelectorAll('.rating-btn').forEach(b => b.disabled = true);
        const quality = parseInt(btn.dataset.rating, 10);
        await DB.put('writings', {
          id: `${type}_${Date.now()}`, wordId: words[0].id, type,
          topic: prompt, text, selfRating: quality, date: new Date().toISOString()
        });
        const used = type === 'workshop' ? words.filter(w => WriteCheck._appears(w.term, text))
          : words.filter(w => el.querySelector('input[value="' + w.id + '"]')?.checked);
        await SessionManager.recordSpecialUse(used.map(w => w.id), quality);
        await SessionManager.completeSession();
        this._renderComplete();
      }, { once: true });
    });
  },

  async _onQuizPhaseDone() {
    const state = SessionManager.state;
    if (state.phase === 'review-quiz') {
      await SessionManager.startNewWordsQuiz();
    } else if (state.phase === 'new-quiz') {
      await SessionManager.startWritePhase();
    } else {
      await SessionManager.completeSession();
    }

    if (SessionManager.state.phase === 'complete') {
      await SessionManager.completeSession(); // idempotent
      this._renderComplete();
    } else {
      this._renderQuiz();
    }
  },

  async _renderComplete() {
    this.stop();
    this.container.scrollTop = 0;
    const st = SessionManager.state;
    const r = st.results;
    const stats = await DB.getStats();
    App.updateStreak(stats);
    const accuracy = r.total > 0 ? Math.round((r.correct / r.total) * 100) : 0;

    // How many reviews are waiting tomorrow — a gentle reason to come back.
    const allProgress = await DB.getAll('progress');
    const endTomorrow = new Date();
    endTomorrow.setDate(endTomorrow.getDate() + 1);
    endTomorrow.setHours(23, 59, 59, 999);
    const dueTomorrow = allProgress.filter(p => !p.isNew && new Date(p.nextReviewDate) <= endTomorrow).length;

    const mistakes = st.mistakes || [];
    const special = st.special === 'workshop' ? 'Paragraph saved' : 'Speaking practice complete';
    const mistakesHtml = mistakes.length ? `
      <div class="mistakes-block">
        <div class="section-title">Worth another look</div>
        <div class="mistakes-list">
          ${mistakes.map(w => `
            <button class="mistake-row" data-word-id="${w.id}">
              <span class="mistake-term">${w.term}</span>
              <span class="mistake-def">${w.definition}</span>
            </button>`).join('')}
        </div>
        <div class="mistakes-hint">Select a word for its definition, or try these words again.</div>
      </div>` : (r.total > 0 ? `<div class="mistakes-perfect">No mistakes this session.</div>` : '');

    const knownLine = st.knownCount
      ? `<div class="complete-note">${st.knownCount} word${st.knownCount !== 1 ? 's' : ''} marked as already known.</div>` : '';
    const tomorrowLine = `<div class="complete-note">${dueTomorrow
      ? `<b>${dueTomorrow}</b> review${dueTomorrow !== 1 ? 's' : ''} due by tomorrow.`
      : 'No reviews due tomorrow.'}</div>`;

    this.container.innerHTML = `
      <div class="session-complete">
        <div class="checkmark">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
        </div>
        <h2>${st.special ? special : 'Session complete!'}</h2>
        ${Components.streakDisplay(SessionManager.activeStreak(stats))}
        ${st.special ? `<div class="complete-note">${r.total} of ${st.specialWords.length} expressions used · ${EXAM_TOPICS[st.examIndex].label}</div>` : `<div class="session-stats">
          <div class="session-stat">
            <div class="stat-value">${r.newLearned}</div>
            <div class="stat-label">New words</div>
          </div>
          <div class="session-stat">
            <div class="stat-value">${r.reviewed}</div>
            <div class="stat-label">Reviewed</div>
          </div>
          <div class="session-stat">
            <div class="stat-value">${r.total ? accuracy + '%' : '–'}</div>
            <div class="stat-label">Accuracy</div>
          </div>
        </div>`}
        ${knownLine}
        ${tomorrowLine}
        ${st.skipped ? `<div class="complete-note">${st.skipped} timed out</div>` : ''}
        ${st.special ? '' : mistakesHtml}
        ${st.special === 'workshop' ? `<button class="btn-secondary" id="analyse-paragraph">${icon('radar')} Check in Radar</button>` : ''}
        ${mistakes.length ? `<button class="btn-secondary" id="retry-mistakes">${icon('repeat')} Retry mistakes</button>` : ''}
        <button class="btn-primary" id="session-done-btn" style="max-width:300px">Done</button>
      </div>
    `;

    document.getElementById('session-done-btn').addEventListener('click', () => this.render());
    this.container.querySelector('#analyse-paragraph')?.addEventListener('click', () =>
      RadarUI.openWriting(st.workshopDraft));
    this.container.querySelector('#retry-mistakes')?.addEventListener('click', () =>
      this.startSelection(mistakes.map(w => w.id), 'Retry mistakes'));
    this.container.querySelectorAll('.mistake-row').forEach(row =>
      row.addEventListener('click', () => LibraryUI.showWord(row.dataset.wordId)));
  }
};
