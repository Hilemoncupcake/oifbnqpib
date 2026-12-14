const SM2 = {
  review(quality, repetitions, easeFactor, interval) {
    const q = quality;
    let newEF = easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
    newEF = Math.max(1.3, newEF);

    let newInterval;
    let newReps;

    if (q < 3) {
      newReps = 0;
      newInterval = 1;
    } else {
      newReps = repetitions + 1;
      if (newReps === 1) newInterval = 1;
      else if (newReps === 2) newInterval = 6;
      else newInterval = Math.round(interval * newEF);
    }

    // Frequent optional drills must not push a word beyond the exam year or the date range.
    newInterval = Math.min(365, Math.max(1, newInterval));
    const nextDate = new Date();
    nextDate.setDate(nextDate.getDate() + newInterval);
    nextDate.setHours(0, 0, 0, 0);

    return {
      easeFactor: newEF,
      interval: newInterval,
      repetitions: newReps,
      nextReviewDate: nextDate.toISOString()
    };
  },

  // opts (Phase 3): { verdict, hintsUsed, productive }.
  // The original two-argument call still works for multiple choice.
  qualityFromAnswer(correct, responseTimeMs, opts = {}) {
    if (!correct) return 1;

    let quality;
    if (opts.verdict === 'typo') {
      quality = 4; // right word, minor spelling slip — still counts as correct
    } else if (opts.productive) {
      quality = 5; // typed exactly; response time is meaningless here
    } else {
      quality = responseTimeMs <= 5000 ? 5 : 3; // multiple choice: unchanged
    }

    if (opts.hintsUsed > 0) {
      quality = Math.max(3, quality - opts.hintsUsed);
    }
    return quality;
  }
};
