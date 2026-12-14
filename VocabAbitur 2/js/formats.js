// Practice formats share the scheduler, while keeping their own word pool and exercise type.
const Formats = {
  _shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  },

  _words(ctx, rows) {
    return rows.map(p => ctx.byId[p.wordId]).filter(Boolean);
  },

  _split(ctx, rows) {
    return {
      newWords: this._words(ctx, rows.filter(p => p.isNew)),
      reviewWords: this._words(ctx, rows.filter(p => !p.isNew))
    };
  },

  UPGRADE_TYPE_IDS: ['upgrade-choice', 'upgrade-type', 'register-check', 'phrase-slot'],

  LIST: [
    {
      id: 'standard', label: 'Daily session', icon: 'book', description: 'New words and due reviews',
      build(ctx) {
        const end = new Date().setHours(23, 59, 59, 999);
        const due = ctx.allProgress.filter(p => !p.isNew && Date.parse(p.nextReviewDate) <= end)
          .sort((a,b) => Date.parse(a.nextReviewDate) - Date.parse(b.nextReviewDate));
        const plan = Learning.plan(ctx.settings, ctx.allProgress);
        return {
          newWords: Formats._words(ctx, Learning.pick(ctx.allProgress, ctx.allWords, plan)),
          reviewWords: Formats._words(ctx, due)
        };
      }
    },
    {
      id: 'quick', label: 'Quick quiz', icon: 'bolt', description: '5 rapid-fire questions',
      build(ctx) {
        const known = Formats._shuffle(ctx.allProgress.filter(p => !p.isNew));
        const pool = known.length >= 5 ? known : known.concat(Formats._shuffle(ctx.allProgress.filter(p => p.isNew)));
        return { reviewWords: Formats._words(ctx, pool.slice(0,5)), quizConstraints: { stages: [1] }, writeTasksOverride: 0 };
      }
    },
    {
      id: 'topic', label: 'By topic', icon: 'layers', description: 'Focus on one category',
      build(ctx) {
        const pool = ctx.allProgress.filter(p => p.categoryKey === ctx.extra.categoryKey);
        return Formats._split(ctx, Formats._shuffle(pool).slice(0, 10));
      }
    },
    {
      id: 'favorites', label: 'Favourites', icon: 'star', description: 'Practise saved words',
      build(ctx) {
        const pool = ctx.allProgress.filter(p => p.isFavorite);
        return Formats._split(ctx, Formats._shuffle(pool).slice(0, 10));
      }
    },
    {
      id: 'upgrade', label: 'Word upgrade', icon: 'sparkles', description: 'Find better alternatives',
      build(ctx) {
        const applicable = QuizGenerator.TYPE_REGISTRY.filter(t => Formats.UPGRADE_TYPE_IDS.includes(t.id));
        const eligible = ctx.allWords.filter(w => (w.plainAlternative || w.categoryKey === 'phrasing')
          && applicable.some(t => t.canBuild(w, ctx.allWords)));
        const known = new Set(ctx.allProgress.filter(p => !p.isNew).map(p => p.wordId));
        const words = Formats._shuffle(eligible).sort((a, b) => Number(known.has(b.id)) - Number(known.has(a.id)));
        return { reviewWords: words.slice(0, 8), quizConstraints: { typeIds: Formats.UPGRADE_TYPE_IDS }, writeTasksOverride: 0 };
      }
    },
    {
      id: 'workshop', label: 'Writing workshop', icon: 'pen', description: 'Write an exam paragraph',
      build(ctx) { return Formats.examSet('workshop', ctx.allWords, ctx.allProgress, ctx.extra.examIndex); }
    },
    {
      id: 'freespeech', label: 'Free speech', icon: 'mic', description: 'Speak for one minute',
      build(ctx) { return Formats.examSet('freespeech', ctx.allWords, ctx.allProgress, ctx.extra.examIndex); }
    },
    {
      id: 'speed', label: 'Speed round', icon: 'clock', description: '8 seconds per question',
      emptyMessage: 'Try a quick quiz first to add words to your speed round.',
      build(ctx) {
        const known = ctx.allProgress.filter(p => !p.isNew && p.totalReviews >= 1);
        return {
          reviewWords: Formats._shuffle(Formats._words(ctx, known)).slice(0, 30),
          quizConstraints: { stages: [1], timePerQuestionMs: 8000 }, writeTasksOverride: 0
        };
      }
    },
    {
      id: 'deep', label: 'Deep practice', icon: 'target', description: 'Recall five words from memory',
      emptyMessage: 'Answer a word correctly in two review rounds to unlock deep practice.',
      build(ctx) {
        const pool = ctx.allProgress.filter(p => !p.isNew && p.stage >= 2);
        return { reviewWords: Formats._shuffle(Formats._words(ctx, pool)).slice(0, 5), quizConstraints: { stages: [2,3] } };
      }
    },
    {
      id: 'weakspots', label: 'Weak spots', icon: 'repeat', description: 'Revisit recent mistakes',
      emptyMessage: 'No mistakes to revisit yet.',
      build(ctx) {
        const pool = ctx.allProgress.filter(p => p.lastCorrect === false ||
          (p.totalReviews >= 3 && p.correctReviews / p.totalReviews < 0.6));
        return { reviewWords: Formats._shuffle(Formats._words(ctx, pool)).slice(0, 12) };
      }
    },
    {
      id: 'revisit', label: 'Long-term review', icon: 'calendar', description: 'Last seen over a month ago',
      emptyMessage: 'No words last seen over a month ago.',
      build(ctx) {
        const cutoff = Date.now() - 30 * 86400000;
        const pool = ctx.allProgress.filter(p => !p.isNew && p.lastSeenDate && Date.parse(p.lastSeenDate) < cutoff);
        return { reviewWords: Formats._shuffle(Formats._words(ctx, pool)).slice(0, 12) };
      }
    },
    {
      id: 'selection', label: 'Custom practice',
      build(ctx) {
        const byId = new Map(ctx.allProgress.map(p => [p.wordId, p]));
        return Formats._split(ctx, [...new Set(ctx.extra.wordIds)].map(id => byId.get(id)).filter(Boolean));
      }
    }
  ],

  // Keep the five target words relevant to the question. Prefer words already started.
  examSet(special, words, progress, index = Math.floor(Math.random() * EXAM_TOPICS.length)) {
    const topic = EXAM_TOPICS[index];
    const seen = new Set(progress.filter(p => !p.isNew).map(p => p.wordId));
    const pool = words.filter(w => topic.terms.includes(w.term));
    const specialWords = this._shuffle(pool)
      .sort((a, b) => Number(seen.has(b.id)) - Number(seen.has(a.id))).slice(0, 5);
    return { special, examIndex: index, specialWords };
  },

  get(id) { return this.LIST.find(f => f.id === id) || this.LIST[0]; }
};
