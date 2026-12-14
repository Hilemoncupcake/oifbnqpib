const SessionManager = {
  state: null,

  // formatId (Phase 7) selects how the word list is built. Default 'standard'
  // mirrors the original behaviour.
  async prepare(formatId = 'standard', extra = {}) {
    const [settings, allWords, allProgress] = await Promise.all([
      DB.getSettings(), DB.getAll('words'), DB.getAll('progress')
    ]);
    const byId = {};
    allWords.forEach(w => { byId[w.id] = w; });
    const progressMap = {};
    allProgress.forEach(p => { progressMap[p.wordId] = p; });

    const format = Formats.get(formatId);
    const cfg = await format.build({ allWords, byId, allProgress, settings, extra });

    this.state = {
      phase: 'ready',
      format: formatId,
      label: extra.label || format.label,
      day: this._localDayKey(new Date()),
      newWords: cfg.newWords || [],
      reviewWords: cfg.reviewWords || [],
      allWords,
      currentIndex: 0,
      quizQuestions: [],
      currentQuizIndex: 0,
      results: { newLearned: 0, reviewed: 0, correct: 0, total: 0 },
      mistakes: [],      // words answered wrong this session, shown at the end
      knownCount: 0,     // flashcards the learner marked as already known
      settings,
      progressMap,
      quizConstraints: cfg.quizConstraints || {},
      writeTasksOverride: cfg.writeTasksOverride, // undefined -> use the setting
      special: cfg.special || null,
      examIndex: cfg.examIndex,
      specialWords: cfg.specialWords || []
    };

    return this.state;
  },

  // Build a question for a word, honouring format constraints and occasionally
  // (~1 in 7) inserting a "bonus round" one stage above the word's current
  // stage. Bonus rounds are only used in unconstrained formats.
  _buildQuestion(word) {
    const p = this.state.progressMap[word.id];
    const constraints = { ...this.state.quizConstraints, german: this.state.settings.showGermanHints };
    const stage = (p && p.stage) || 1;

    const canBonus = p && !p.isNew && stage < 3 && !constraints.stages && !constraints.typeIds;
    if (canBonus && Math.random() < 1 / 7) {
      const bonusQ = QuizGenerator.generate(
        word.id, this.state.allWords,
        Object.assign({}, p, { stage: stage + 1 }),
        { ...constraints, stages: [stage + 1] });
      if (bonusQ) {
        bonusQ.bonus = true;
        bonusQ.bonusFromStage = stage;
        return bonusQ;
      }
    }
    return QuizGenerator.generate(word.id, this.state.allWords, p, constraints);
  },

  // Reorder a word list so two words of the same category are never adjacent
  // where avoidable. Interleaving is a documented desirable difficulty and it
  // also stops sessions feeling repetitive.
  _interleave(words) {
    const remaining = [...words];
    const result = [];
    let lastCat = null;
    while (remaining.length) {
      let idx = remaining.findIndex(w => w.categoryKey !== lastCat);
      if (idx === -1) idx = 0; // everything left shares lastCat — unavoidable
      const [w] = remaining.splice(idx, 1);
      result.push(w);
      lastCat = w.categoryKey;
    }
    return result;
  },

  async startSession() {
    this.state.phase = 'flashcards';
    this.state.currentIndex = 0;
    if (this.state.newWords.length === 0) {
      return this.startReviewPhase();
    }
    return this.state;
  },

  nextCard() {
    if (this.state.currentIndex < this.state.newWords.length - 1) {
      this.state.currentIndex++;
      return { done: false, index: this.state.currentIndex };
    }
    return { done: true };
  },

  async startReviewPhase() {
    this.state.phase = 'review-quiz';
    this.state.quizQuestions = [];
    this.state.currentQuizIndex = 0;

    for (const word of this._interleave(this.state.reviewWords)) {
      const q = this._buildQuestion(word);
      if (q) this.state.quizQuestions.push(q);
    }

    if (this.state.quizQuestions.length === 0) {
      return this.startNewWordsQuiz();
    }

    return this.state;
  },

  async startNewWordsQuiz() {
    this.state.phase = 'new-quiz';
    this.state.quizQuestions = [];
    this.state.currentQuizIndex = 0;

    for (const word of this._interleave(this.state.newWords)) {
      const q = this._buildQuestion(word);
      if (q) this.state.quizQuestions.push(q);
    }

    if (this.state.quizQuestions.length === 0) {
      return this.startWritePhase();
    }

    return this.state;
  },

  // Phase 5: at the END of a session, up to N free-writing tasks on words that
  // have reached stage 3 ("use"). Dosage-controlled so daily practice stays short.
  async startWritePhase() {
    this.state.phase = 'write';
    this.state.quizQuestions = [];
    this.state.currentQuizIndex = 0;

    const n = (this.state.writeTasksOverride !== undefined)
      ? this.state.writeTasksOverride
      : (this.state.settings.writingTasksPerSession || 0);
    if (n < 1) return this.completeSession();

    // Words from this session that are now at stage 3.
    const seen = new Set();
    const eligible = [];
    for (const w of [...this.state.reviewWords, ...this.state.newWords]) {
      if (seen.has(w.id)) continue;
      seen.add(w.id);
      const p = this.state.progressMap[w.id];
      if (p && p.stage === 3) eligible.push(w);
    }

    const chosen = this._interleave(eligible).slice(0, n);
    for (const w of chosen) {
      const q = QuizGenerator.buildWriteTask(w, this.state.allWords);
      if (q) this.state.quizQuestions.push(q);
    }

    if (this.state.quizQuestions.length === 0) {
      return this.completeSession();
    }
    return this.state;
  },

  getCurrentQuestion() {
    if (this.state.currentQuizIndex >= this.state.quizQuestions.length) return null;
    return this.state.quizQuestions[this.state.currentQuizIndex];
  },

  async answerQuestion(correct, responseTimeMs, opts = {}) {
    const question = this.getCurrentQuestion();
    if (!question) return null;
    opts = { ...opts, solution: question.answer || question.correctAnswer || question.word.exampleSentence || question.word.definition };

    // Bonus round (Phase 7): a question one stage above the word's current
    // stage. Correct -> jump a stage immediately. Wrong -> no penalty, no SM-2
    // damage at all.
    if (question.bonus) {
      if (correct) {
        const p = await DB.getProgressForWord(question.word.id);
        const newStage = Math.min(3, (question.bonusFromStage || 1) + 1);
        const r = SM2.review(5, p.repetitions, p.easeFactor, p.interval);
        await DB.updateProgress(question.word.id, {
          ...r, ...Learning.evidence(p, true, opts), isNew: false, isLearned: true, lastCorrect: true,
          lastSeenDate: new Date().toISOString(),
          totalReviews: p.totalReviews + 1,
          correctReviews: p.correctReviews + 1,
          typedTotal: p.typedTotal + Number(!!opts.productive),
          typedCorrect: p.typedCorrect + Number(!!opts.productive),
          upgradeTotal: p.upgradeTotal + Number(!!question.upgrade),
          upgradeCorrect: p.upgradeCorrect + Number(!!question.upgrade),
          stage: newStage, stageStreak: 0
        });
        if (this.state.progressMap[question.word.id]) {
          Object.assign(this.state.progressMap[question.word.id], { isNew: false, stage: newStage, stageStreak: 0 });
        }
        this.state.results.correct++;
        this.state.results.total++;
        this.state.results.reviewed++;
      } else {
        this._noteMistake(question.word);
      }
      return this._advanceIndex();
    }

    // Write tasks (Phase 5) pass an explicit self-rating quality; everything
    // else derives quality from correctness/time.
    const quality = (typeof opts.quality === 'number')
      ? opts.quality
      : SM2.qualityFromAnswer(correct, responseTimeMs, opts);
    const productive = !!opts.productive;
    const isUpgrade = !!question.upgrade; // Phase 4 upgrade-engine questions
    const progress = await DB.getProgressForWord(question.word.id);

    const result = SM2.review(
      quality,
      progress.repetitions,
      progress.easeFactor,
      progress.interval
    );

    // Mastery staging: advance/demote the word's productive stage.
    const staged = Stages.update(
      { stage: progress.stage || 1, stageStreak: progress.stageStreak || 0, isNew: progress.isNew },
      correct,
      question.stage || 1
    );

    // Track the last few question types for this word (variety), cap at 3.
    const recentTypes = Array.isArray(progress.recentQuestionTypes)
      ? progress.recentQuestionTypes.slice() : [];
    recentTypes.push(question.typeId || question.type);
    while (recentTypes.length > 3) recentTypes.shift();

    await DB.updateProgress(question.word.id, {
      ...result, ...Learning.evidence(progress, correct, opts),
      lastCorrect: correct,
      ...(progress.isNew ? { firstStudied: this._localDayKey(new Date()) } : {}),
      isNew: false,
      isLearned: true,
      lastSeenDate: new Date().toISOString(),
      totalReviews: progress.totalReviews + 1,
      correctReviews: progress.correctReviews + (correct ? 1 : 0),
      typedTotal: progress.typedTotal + (productive ? 1 : 0),
      typedCorrect: progress.typedCorrect + (productive && correct ? 1 : 0),
      upgradeTotal: progress.upgradeTotal + (isUpgrade ? 1 : 0),
      upgradeCorrect: progress.upgradeCorrect + (isUpgrade && correct ? 1 : 0),
      stage: staged.stage,
      stageStreak: staged.stageStreak,
      lastQuestionType: question.typeId || question.type,
      recentQuestionTypes: recentTypes
    });

    // Keep the in-memory map in sync so later questions this session see the
    // updated stage (e.g. the same word appearing in review then reinforcement).
    if (this.state.progressMap && this.state.progressMap[question.word.id]) {
      Object.assign(this.state.progressMap[question.word.id], {
        isNew: false,
        stage: staged.stage,
        stageStreak: staged.stageStreak,
        recentQuestionTypes: recentTypes
      });
    }

    this.state.results.total++;
    if (correct) this.state.results.correct++;
    else this._noteMistake(question.word);

    if (progress.isNew) this.state.results.newLearned++;
    else this.state.results.reviewed++;

    return this._advanceIndex();
  },

  _noteMistake(word) {
    if (!word || !this.state.mistakes) return;
    if (!this.state.mistakes.some(w => w.id === word.id)) this.state.mistakes.push(word);
  },

  // Flashcard "I already know this": skip the word straight to the retrieve
  // stage with a short first interval, so a later typed review confirms it.
  // The card is replaced by another new word so the learner still meets their
  // daily number of genuinely new words.
  async markKnown() {
    const st = this.state;
    const word = st.newWords[st.currentIndex];
    if (!word) return { done: true };

    const p = await DB.getProgressForWord(word.id);
    const next = new Date();
    next.setDate(next.getDate() + 4);
    next.setHours(0, 0, 0, 0);
    const stage = Math.max(2, (p && p.stage) || 1);
    await DB.updateProgress(word.id, {
      isNew: false, isLearned: true, stage, stageStreak: 0,
      repetitions: Math.max((p && p.repetitions) || 0, 2), interval: 4,
      nextReviewDate: next.toISOString(), lastSeenDate: new Date().toISOString()
    });
    if (st.progressMap[word.id]) Object.assign(st.progressMap[word.id], { isNew: false, stage });

    st.newWords.splice(st.currentIndex, 1);
    st.knownCount = (st.knownCount || 0) + 1;

    // Top up with one more new word (prefer a different category).
    const inSession = new Set([...st.newWords, ...st.reviewWords].map(w => w.id));
    inSession.add(word.id);
    const all = await DB.getAll('progress');
    const fresh = all.filter(x => x.isNew && !inSession.has(x.wordId));
    const pick = fresh.find(x => x.categoryKey !== word.categoryKey) || fresh[0];
    if (pick && st.format === 'standard') {
      const w = st.allWords.find(a => a.id === pick.wordId);
      if (w) st.newWords.push(w);
    }

    if (st.currentIndex >= st.newWords.length) return { done: true };
    return { done: false };
  },

  _advanceIndex() {
    this.state.currentQuizIndex++;
    if (this.state.currentQuizIndex >= this.state.quizQuestions.length) {
      return { done: true };
    }
    return { done: false };
  },

  // Speed format: a timed-out question is "too slow", not an error — advance
  // without touching the SM-2 record.
  skipQuestion() {
    this.state.skipped = (this.state.skipped || 0) + 1;
    return this._advanceIndex();
  },

  // Workshop / Free-speech (Phase 7): a self-rating applied to the words that
  // were actively used. Real productive use is a strong review.
  async recordSpecialUse(wordIds, quality, results = this.state.results) {
    const correct = quality >= 3;
    for (const id of wordIds) {
      const p = await DB.getProgressForWord(id);
      if (!p) continue;
      const r = SM2.review(quality, p.repetitions, p.easeFactor, p.interval);
      const staged = Stages.update(
        { stage: p.stage || 1, stageStreak: p.stageStreak || 0, isNew: p.isNew },
        correct, 3);
      await DB.updateProgress(id, {
        ...r, ...Learning.evidence(p, correct, { applied: correct }),
        isNew: false, isLearned: true, lastCorrect: correct,
        ...(p.isNew ? { firstStudied: this._localDayKey(new Date()) } : {}),
        lastSeenDate: new Date().toISOString(),
        totalReviews: p.totalReviews + 1,
        correctReviews: p.correctReviews + (correct ? 1 : 0),
        stage: staged.stage, stageStreak: staged.stageStreak
      });
      results.total++;
      if (p.isNew) results.newLearned++;
      else results.reviewed++;
      if (correct) results.correct++;
    }
  },

  async completeSession() {
    // Idempotent: the phase-delegation chain can reach here, and the UI may
    // also call it — the streak/stats side effects must run exactly once.
    if (this.state._completed) { this.state.phase = 'complete'; return this.state; }
    this.state._completed = true;
    this.state.phase = 'complete';

    await DB.delete('stats', 'session');
    if (!this.state.results.total && !this.state.special && !this.state.knownCount && !this.state.mistakes.length) return this.state;
    await this.recordActivity(this.state.results);
    return this.state;
  },

  async recordActivity(results) {
    const stats = await DB.getStats();
    const today = new Date();

    // One streak "freeze" per week bridges a single missed day, so one slip
    // does not wipe weeks of progress (the top reason people quit an app like this).
    const weekKey = this._weekKey(today);
    let freezesAvailable = stats.freezesAvailable;
    let lastFreezeReset = stats.lastFreezeReset;
    if (lastFreezeReset !== weekKey) { freezesAvailable = 1; lastFreezeReset = weekKey; }

    let newStreak = stats.currentStreak;
    if (stats.lastSessionDate) {
      const daysMissed = this._dayDiff(new Date(stats.lastSessionDate), today);
      if (daysMissed === 0) {
        // already practised today — no change
      } else if (daysMissed === 1) {
        newStreak++;
      } else if (daysMissed === 2 && freezesAvailable > 0) {
        newStreak++;             // freeze bridges the one missed day
        freezesAvailable--;
      } else {
        newStreak = 1;
      }
    } else {
      newStreak = 1;
    }

    // A short log of practice days (local dates) for the weekly calendar.
    const dayKey = this._localDayKey(today);
    const sessionDates = Array.isArray(stats.sessionDates) ? stats.sessionDates.slice() : [];
    if (!sessionDates.includes(dayKey)) sessionDates.push(dayKey);
    while (sessionDates.length > 60) sessionDates.shift();

    await DB.updateStats({
      sessionDates,
      currentStreak: newStreak,
      longestStreak: Math.max(stats.longestStreak, newStreak),
      lastSessionDate: today.toISOString(),
      totalSessionsCompleted: stats.totalSessionsCompleted + 1,
      totalWordsLearned: stats.totalWordsLearned + results.newLearned,
      totalReviewsDone: stats.totalReviewsDone + results.reviewed,
      freezesAvailable,
      lastFreezeReset
    });

    await this._createDailyMission();

    // Phase 8: automatic backup (fire-and-forget; never blocks or throws).
    if (typeof Backup !== 'undefined') Backup.maybeAutoBackup();
  },

  activeStreak(stats, today = new Date()) {
    if (!stats.lastSessionDate) return 0;
    const diff = this._dayDiff(new Date(stats.lastSessionDate), today);
    const freeze = stats.lastFreezeReset !== this._weekKey(today) || stats.freezesAvailable > 0;
    return diff <= 1 || (diff === 2 && freeze) ? stats.currentStreak : 0;
  },

  // Save just the active round. Never duplicate settings, API keys or the full vocabulary.
  checkpoint() {
    const st = this.state;
    if (!st || st._completed || st.phase === 'ready') return;
    const { allWords, progressMap, settings, ...round } = st;
    return DB.put('stats', { id: 'session', version: VOCABULARY_DATA.version, round });
  },

  async resume(round) {
    const fresh = await this.prepare();
    Object.assign(fresh, round);
    return fresh;
  },

  // "2026-11-18" in the learner's local time zone.
  _localDayKey(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  },

  // Whole days between two dates (ignoring the time of day).
  _dayDiff(a, b) {
    const da = new Date(a.getFullYear(), a.getMonth(), a.getDate());
    const db = new Date(b.getFullYear(), b.getMonth(), b.getDate());
    return Math.round((db - da) / 86400000);
  },

  // ISO-ish year+week key, used to reset the weekly freeze.
  _weekKey(d) {
    const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = date.getUTCDay() || 7;
    date.setUTCDate(date.getUTCDate() + 4 - day);
    const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
    const week = Math.ceil(((date - yearStart) / 86400000 + 1) / 7);
    return `${date.getUTCFullYear()}-W${week}`;
  },

  // Phase 6: a "use these in the wild" mission of 3 already-known words.
  async _createDailyMission() {
    const dateKey = this._localDayKey(new Date());
    const existing = await DB.get('missions', dateKey);
    if (existing) return;

    const all = await DB.getAll('progress');
    // Only nudge real-world use of words that have genuinely stuck: reached the
    // retrieve stage, reviewed several times (so not just-learned today), and
    // mostly correct. Asking a learner to "use it in an essay" for a word they
    // met minutes ago makes no sense.
    const eligible = all.filter(p =>
      !p.isNew && (p.stage || 1) >= 2 &&
      p.totalReviews >= 4 && (p.correctReviews / p.totalReviews) >= 0.6);
    // Prefer higher stages (words most ready to be actively used).
    eligible.sort((a, b) => (b.stage || 1) - (a.stage || 1) || Math.random() - 0.5);
    const wordIds = this._shuffle(eligible.slice(0, 12)).slice(0, 3).map(p => p.wordId);
    if (!wordIds.length) return;

    await DB.put('missions', { date: dateKey, wordIds, usedIds: [], completed: false });
  },

  _shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
};
