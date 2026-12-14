// Scheduling stages choose the next question. The active score only credits
// demonstrated skills, never a skipped card or a higher scheduling stage.
const Learning = {
  id(prefix) {
    return prefix + '_' + Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(16).padStart(8, '0')).join('');
  },

  levels: ['Unrated', 'Recognised', 'Recalled', 'Applied', 'Mastered'],
  level(p) {
    if (!p || p.isNew) return 0;
    if ([0,1,2,3,4].includes(p.level)) return p.level;
    return p.correctReviews ? 1 : 0;
  },

  evidence(p, correct, opts = {}, now = new Date()) {
    let level = this.level(p);
    if (!correct) {
      return {
        level: Math.min(1, level), firstApplied: null, repairStreak: 0,
        mistakeCount: (p.mistakeCount || 0) + 1, mistakeDate: now.toISOString(),
        lastMistake: String(opts.given || '').slice(0, 400),
        mistakeAnswer: String(opts.solution || '').slice(0, 400)
      };
    }
    const result = {};
    if (p.mistakeCount) result.repairStreak = Math.min(2, (p.repairStreak || 0) + 1);
    level = Math.max(level, 1);
    if (opts.productive && !opts.hintsUsed && opts.verdict === 'exact') level = Math.max(level, 2);
    if (opts.applied) {
      const first = p.firstApplied ? new Date(p.firstApplied) : now;
      result.firstApplied = first.toISOString();
      level = SessionManager._dayDiff(first, now) >= 21 ? 4 : 3;
    }
    return { ...result, level };
  },

  async saveWriting(entry, usedIds = [], draftId) {
    const record = { ...entry, date: new Date().toISOString(), id: this.id('writing') };
    await DB.commit(['writings'], store => {
      store('writings').add(record);
      if (draftId) store('writings').delete(draftId);
    });
    const results = { newLearned: 0, reviewed: 0, total: 0, correct: 0 };
    const ids = [];
    for (const id of new Set(usedIds)) {
      const word = await DB.getWordById(id);
      if (word && WriteCheck.check(entry.text, word).present) ids.push(id);
    }
    await SessionManager.recordSpecialUse(ids, entry.selfRating || 3, results);
    await SessionManager.recordActivity(results);
    await App.updateStreak();
    return record.id;
  },

  validPlan(plan) {
    return plan && typeof plan.date === 'string' && /^\d{4}-\d\d-\d\d$/.test(plan.date)
      && SessionManager._localDayKey(new Date(plan.date + 'T12:00')) === plan.date
      && [500,1000,1500,2000].includes(plan.target)
      && [5,10,15,20,25].includes(plan.limit)
      && Array.isArray(plan.days) && plan.days.length > 0 && plan.days.length <= 7
      && plan.days.every(n => Number.isInteger(n) && n >= 0 && n <= 6)
      && Number.isInteger(plan.unit) && plan.unit >= -1 && plan.unit < COURSE.length;
  },

  // Recompute from the start-of-day baseline so repeated visits never move
  // today's finish line. The final week is reserved for revision.
  plan(settings, rows, now = new Date()) {
    const cfg = settings.examPlan;
    const day = SessionManager._localDayKey(now);
    const done = rows.filter(p => p.firstStudied === day).length;
    const started = rows.filter(p => !p.isNew).length;
    const due = rows.filter(p => !p.isNew && Date.parse(p.nextReviewDate) <= new Date(now).setHours(23,59,59,999)).length;
    const base = { done, started, due, goal: settings.dailyNewWordCount, unit: -1 };
    if (!this.validPlan(cfg)) return base;
    const daysLeft = SessionManager._dayDiff(now, new Date(cfg.date + 'T12:00'));
    if (daysLeft < 0) return { ...base, daysLeft };
    const learningDays = Math.max(0, daysLeft - 7);
    const slots = Math.floor(learningDays / 7) * new Set(cfg.days).size +
      Array.from({length: learningDays % 7}, (_, i) => (now.getDay()+i)%7).filter(n => cfg.days.includes(n)).length;
    const left = Math.max(0, cfg.target - started);
    const study = daysLeft > 0 && cfg.days.includes(now.getDay());
    const goal = slots && study ? Math.min(cfg.limit, Math.ceil(Math.max(0, cfg.target - started + done)/slots)) : 0;
    const capacity = slots * cfg.limit - (study && slots ? Math.min(done, cfg.limit) : 0);
    return { ...base, daysLeft, study, slots, goal, unit: cfg.unit, left, shortfall: Math.max(0, left - capacity) };
  },

  pick(rows, words, plan) {
    const count = Math.max(0, plan.goal - plan.done);
    if (plan.unit < 0 || !count) return DB.pickNewWords(rows, count);
    const terms = new Set(COURSE[plan.unit].terms);
    const ids = new Set(words.filter(w => terms.has(w.term) || w.unit === plan.unit).map(w => w.id));
    const focus = rows.filter(p => p.isNew && ids.has(p.wordId)).slice(0, count);
    return focus.concat(DB.pickNewWords(rows.filter(p => !ids.has(p.wordId)), count - focus.length));
  }
};
