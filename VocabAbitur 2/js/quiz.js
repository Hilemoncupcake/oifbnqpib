const QuizGenerator = {
  // Each type: { id, stage, inputMode, canBuild(word, all), build(word, all) }.
  TYPE_REGISTRY: [
    {
      id: 'definition', stage: 1, inputMode: 'choice',
      canBuild: (w) => !!w.definition,
      build: (w, all) => QuizGenerator._definitionQuestion(w, all)
    },
    {
      id: 'word', stage: 1, inputMode: 'choice',
      canBuild: (w) => !!w.definition,
      build: (w, all) => QuizGenerator._wordQuestion(w, all)
    },
    {
      id: 'context', stage: 1, inputMode: 'choice',
      canBuild: (w) => !!w.exampleSentence && QuizGenerator._findBlank(w.term, w.exampleSentence) !== null,
      build: (w, all, ctx) => QuizGenerator._contextQuestion(w, all, ctx)
    },
    {
      id: 'odd-one-out', stage: 1, inputMode: 'choice',
      canBuild: (w) => Array.isArray(w.synonyms) && w.synonyms.length >= 2,
      build: (w, all) => QuizGenerator._oddOneOutQuestion(w, all)
    },
    {
      id: 'synonym', stage: 1, inputMode: 'choice',
      canBuild: (w) => Array.isArray(w.synonyms) && w.synonyms.length >= 1,
      build: (w, all) => QuizGenerator._synonymQuestion(w, all)
    },
    {
      id: 'de-en-choice', stage: 1, inputMode: 'choice',
      canBuild: (w) => !!w.germanHint,
      build: (w, all) => QuizGenerator._deEnChoiceQuestion(w, all)
    },
    // --- Stage 2: productive (typed) ---
    {
      id: 'recall', stage: 2, inputMode: 'type',
      canBuild: w => !!w.definition,
      build: w => ({
        questionHtml: 'Which word or phrase means this?', contextHtml: w.definition,
        answer: w.term, alternatives: w.synonyms || []
      })
    },
    {
      id: 'cloze-type', stage: 2, inputMode: 'type',
      canBuild: (w) => !!w.exampleSentence && QuizGenerator._findBlank(w.term, w.exampleSentence) !== null,
      build: (w, all, ctx) => QuizGenerator._clozeTypeQuestion(w, all, ctx)
    },
    {
      id: 'de-en-type', stage: 2, inputMode: 'type',
      canBuild: (w) => !!w.germanHint,
      build: (w) => QuizGenerator._deEnTypeQuestion(w)
    },
    {
      id: 'word-form', stage: 2, inputMode: 'type',
      canBuild: (w) => w.wordForms && Object.keys(w.wordForms).length > 0,
      build: (w) => QuizGenerator._wordFormQuestion(w)
    },
    // Precision, register and essay structure.
    {
      id: 'upgrade-choice', stage: 1, inputMode: 'choice',
      canBuild: (w) => !!w.plainAlternative && !!w.exampleSentence &&
        QuizGenerator._findBlank(w.term, w.exampleSentence) !== null,
      build: (w, all) => QuizGenerator._upgradeChoiceQuestion(w, all)
    },
    {
      id: 'upgrade-type', stage: 2, inputMode: 'type',
      canBuild: (w) => !!w.plainAlternative && !!w.exampleSentence &&
        QuizGenerator._findBlank(w.term, w.exampleSentence) !== null,
      build: (w, all) => QuizGenerator._upgradeTypeQuestion(w, all)
    },
    {
      id: 'register-check', stage: 2, inputMode: 'choice',
      canBuild: (w, all) => QuizGenerator._canRegisterCheck(w, all),
      build: (w, all) => QuizGenerator._registerCheckQuestion(w, all)
    },
    {
      id: 'phrase-slot', stage: 2, inputMode: 'choice',
      canBuild: (w) => w.categoryKey === 'phrasing' && !!w.exampleSentence &&
        QuizGenerator._findBlank(w.term, w.exampleSentence) !== null,
      build: (w, all) => QuizGenerator._phraseSlotQuestion(w, all)
    },
    {
      id: 'collocation', stage: 2, inputMode: 'choice',
      canBuild: (w) => Array.isArray(w.collocations) && QuizGenerator._collocationFrames(w).length > 0,
      build: (w, all) => QuizGenerator._collocationQuestion(w, all)
    },
    // Writing tasks are added separately at the end of the session.
    {
      id: 'produce-sentence', stage: 3, inputMode: 'write',
      canBuild: () => true,
      build: (w) => QuizGenerator._produceSentenceQuestion(w)
    },
    {
      id: 'paraphrase', stage: 3, inputMode: 'write',
      canBuild: (w) => !!w.plainAlternative && !!w.exampleSentence &&
        QuizGenerator._findBlank(w.term, w.exampleSentence) !== null,
      build: (w) => QuizGenerator._paraphraseQuestion(w)
    }
  ],

  // A requested format or bonus stage must not silently become an easier task.
  // Unconstrained reviews can use any lower stage if no task exists at this one.
  generate(targetWordId, allWords, progress, constraints = {}) {
    const word = allWords.find(w => w.id === targetWordId);
    if (!word) return null;
    const { stages, typeIds } = constraints;
    const regular = !stages && !typeIds;
    const stage = progress?.stage || 1;
    let pool = this.TYPE_REGISTRY.filter(type =>
      type.inputMode !== 'write' &&
      (constraints.german !== false || !type.id.startsWith('de-en')) &&
      (!regular || type.stage <= stage) &&
      (!stages || stages.includes(type.stage)) &&
      (!typeIds || typeIds.includes(type.id)) &&
      type.canBuild(word, allWords));
    if (regular) {
      const highest = Math.max(...pool.map(t => t.stage));
      pool = pool.filter(t => t.stage === highest);
    }
    const recent = progress?.recentQuestionTypes || [];
    const fresh = pool.filter(t => !recent.includes(t.id));
    const ordered = fresh.length ? fresh : pool.filter(t => t.id !== recent[recent.length - 1]);
    return this._build(ordered.length ? ordered : pool, word, allWords, progress);
  },

  buildWriteTask(word, allWords) {
    const pool = this.TYPE_REGISTRY.filter(t => t.inputMode === 'write' && t.canBuild(word, allWords));
    return this._build(pool, word, allWords);
  },

  _build(pool, word, allWords, progress) {
    for (const type of this._shuffle(pool)) {
      const q = type.build(word, allWords, progress);
      if (q) return { ...q, word, type: type.id, typeId: type.id, stage: type.stage, inputMode: type.inputMode };
    }
    return null;
  },

  _choice(questionHtml, contextHtml, answer, wrongAnswers, extra = {}) {
    const distractors = [...new Set(wrongAnswers)].filter(a => a && a !== answer);
    if (distractors.length < 3) return null;
    const options = this._shuffle([
      { text: answer, correct: true },
      ...distractors.slice(0, 3).map(text => ({ text, correct: false }))
    ]);
    return { questionHtml, contextHtml, correctAnswer: answer, options, ...extra };
  },

  _definitionQuestion(word, all) {
    return this._choice(`What does <span class="highlight">${word.term}</span> mean?`,
      null, word.definition, this._getDistractors(word, all).map(w => w.definition));
  },

  _wordQuestion(word, all) {
    return this._choice('Which entry matches the definition?', word.definition,
      word.term, this._getDistractors(word, all).map(w => w.term));
  },

  _contextQuestion(word, all, ctx) {
    return this._choice('Which entry fits the gap?',
      this._blankSentence(word.term, this._clozeSource(word, ctx)), word.term,
      this._getDistractors(word, all).map(w => w.term));
  },

  _oddOneOutQuestion(word, all) {
    const group = [word.term, ...this._shuffle(word.synonyms).slice(0, 2)];
    const odd = this._getDistractors(word, all)[0];
    if (!odd) return null;
    return this._choice('Which one does <span class="highlight">not</span> belong?',
      null, odd.term, group, {
        explanation: `<strong>${group.join(' · ')}</strong><br>${word.definition}`
      });
  },

  _synonymQuestion(word, all) {
    return this._choice(`Which is closest in meaning to <span class="highlight">${word.term}</span>?`,
      null, this._shuffle(word.synonyms)[0], this._getDistractors(word, all).map(w => w.term),
      { explanation: `<strong>${word.term}</strong> · ${word.definition}` });
  },

  _deEnChoiceQuestion(word, all) {
    return this._choice('Which English translation fits?', `<span lang="de">${word.germanHint}</span>`,
      word.term, this._getDistractors(word, all).map(w => w.term),
      { explanation: `<strong>${word.term}</strong> · ${word.definition}` });
  },

  _deEnTypeQuestion(word) {
    return {
      questionHtml: 'Translate into English.',
      contextHtml: `<span lang="de">${word.germanHint}</span>`,
      answer: word.term,
      alternatives: word.synonyms || []
    };
  },

  _wordFormQuestion(word) {
    const form = this._shuffle(Object.keys(word.wordForms))[0];
    return {
      questionHtml: `What is the ${form} form of <span class="highlight">${word.term}</span>?`,
      answer: word.wordForms[form]
    };
  },

  _clozeSource(word, ctx) {
    const personal = ctx?.personalSentence;
    if (typeof personal === 'string' && this._findBlank(word.term, personal)) return personal;
    return word.exampleSentence;
  },

  _clozeTypeQuestion(word, all, ctx) {
    const source = this._clozeSource(word, ctx);
    return {
      questionHtml: 'Type the missing word or phrase.',
      contextHtml: this._blankSentence(word.term, source),
      answer: this._findBlank(word.term, source),
      alternatives: [this._baseTerm(word.term)]
    };
  },

  // Keep the authentic sentence. Swapping the plain word directly into it
  // can change the meaning or break the tense, article or preposition.
  _precisionContext(word) {
    return this._blankSentence(word.term, word.exampleSentence) +
      `<span class="quiz-cue">${word.definition}</span>`;
  },

  _upgradeChoiceQuestion(word, all) {
    return this._choice(
      `Which entry is more precise than <span class="highlight">${word.plainAlternative}</span> here?`,
      this._precisionContext(word), word.term, this._getDistractors(word, all, true).map(w => w.term),
      { upgrade: true, explanation: word.usageNote });
  },

  _upgradeTypeQuestion(word) {
    return {
      upgrade: true,
      questionHtml: `Find a more precise alternative to <span class="highlight">${word.plainAlternative}</span>.`,
      contextHtml: this._precisionContext(word),
      answer: this._findBlank(word.term, word.exampleSentence),
      // A word in the same broad group may mean something quite different.
      // Only accept the headword and its actual synonyms, excluding the cue.
      alternatives: [this._baseTerm(word.term), ...(word.synonyms || [])]
        .filter(term => this._key(term) !== this._key(word.plainAlternative))
    };
  },

  _canRegisterCheck(word, all) {
    return !!word.register && !!word.plainAlternative && !!this._findBlank(word.term, word.exampleSentence) &&
      all.some(w => w.plainAlternative === word.plainAlternative && w.register && w.register !== word.register);
  },

  _registerCheckQuestion(word, all) {
    return this._choice(
      `Which entry fits the meaning and a <span class="highlight">${word.register}</span> tone?`,
      this._precisionContext(word), word.term,
      this._getDistractors(word, all, true).map(w => w.term),
      { upgrade: true, explanation: `<strong>${word.term}</strong> · ${word.register}<br>${word.usageNote || word.definition}` });
  },

  _phraseSlotQuestion(word, all) {
    const otherFunctions = all.filter(w => w.categoryKey === 'phrasing' && (w.usageNote || w.definition) !== (word.usageNote || word.definition));
    return this._choice('Which essay phrase fits the gap?', this._precisionContext(word),
      word.term, this._shuffle(otherFunctions).map(w => w.term),
      { upgrade: true, explanation: `<strong>${word.usageNote || word.definition}</strong><br>${this.highlightHeadword(word.term, word.exampleSentence)}` });
  },

  // Show attested word partnerships only. Invented alternatives like
  // "a significant impact" could be just as natural as the target phrase.
  _collocationFrames(word) {
    return word.collocations
      .filter(c => this._findBlank(word.term, c))
      .map(c => this._blankSentence(word.term, c));
  },

  _collocationQuestion(word, all) {
    const frames = this._collocationFrames(word);
    const prompt = frames.length > 1 ? 'Which entry completes these phrases?' : 'Which entry completes the phrase?';
    const cue = `<span class="quiz-cue">${word.definition}</span>`;
    return this._choice(prompt, frames.join('<br>') + cue, word.term,
      this._getDistractors(word, all).map(w => w.term),
      { explanation: word.collocations.join(' · ') });
  },

  _produceSentenceQuestion(word) {
    const topic = randomTopic();
    return {
      writeMode: 'produce', topic,
      questionHtml: `Write one sentence using <b>${word.term}</b>.`,
      contextHtml: `<span class="write-angle">Suggested topic · <b>${topic}</b></span>`
    };
  },

  _paraphraseQuestion(word) {
    return {
      writeMode: 'paraphrase',
      questionHtml: `Keep <b>${word.term}</b> and express this idea in a different sentence structure.`,
      contextHtml: this.highlightHeadword(word.term, word.exampleSentence)
    };
  },

  _baseTerm(term) {
    return AnswerCheck._stripTo((term || '').trim());
  },

  _IRREGULAR: {
    fuel: ['fuel', 'fuels', 'fuelled', 'fueled', 'fuelling', 'fueling'],
    be: ['be', 'am', 'is', 'are', 'was', 'were', 'been', 'being'],
    give: ['give', 'gives', 'gave', 'given', 'giving'],
    bring: ['bring', 'brings', 'brought', 'bringing'],
    take: ['take', 'takes', 'took', 'taken', 'taking'],
    make: ['make', 'makes', 'made', 'making'],
    come: ['come', 'comes', 'came', 'coming'],
    go: ['go', 'goes', 'went', 'gone', 'going'],
    rise: ['rise', 'rises', 'rose', 'risen', 'rising'],
    get: ['get', 'gets', 'got', 'gotten', 'getting'],
    find: ['find', 'finds', 'found', 'finding'],
    think: ['think', 'thinks', 'thought', 'thinking'],
    hold: ['hold', 'holds', 'held', 'holding'],
    keep: ['keep', 'keeps', 'kept', 'keeping'],
    lead: ['lead', 'leads', 'led', 'leading'],
    stand: ['stand', 'stands', 'stood', 'standing'],
    see: ['see', 'sees', 'saw', 'seen', 'seeing'],
    speak: ['speak', 'speaks', 'spoke', 'spoken', 'speaking'],
    draw: ['draw', 'draws', 'drew', 'drawn', 'drawing'],
    fall: ['fall', 'falls', 'fell', 'fallen', 'falling'],
    break: ['break', 'breaks', 'broke', 'broken', 'breaking'],
    throw: ['throw', 'throws', 'threw', 'thrown', 'throwing'],
    strike: ['strike', 'strikes', 'struck', 'striking'],
    run: ['run', 'runs', 'ran', 'running'],
    put: ['put', 'puts', 'putting'],
    set: ['set', 'sets', 'setting'],
    shed: ['shed', 'sheds', 'shedding'],
    have: ['have', 'has', 'had', 'having'],
    do: ['do', 'does', 'did', 'done', 'doing']
  },
  _PLACEHOLDERS: new Set(['something', 'someone', 'somebody', 'sth', 'sb', 'oneself']),

  _wordPattern(w, isFirst, isLast) {
    const lw = w.toLowerCase();
    if (lw === "one's") return "(?:one['’]s|my|your|his|her|its|our|their)";
    if (this._PLACEHOLDERS.has(lw)) return "(?:[\\w'’-]+\\s+){0,5}?[\\w'’-]+";
    if (lw === 'a' || lw === 'an' || lw === 'the') return '(?:a|an|the)';
    if (Object.hasOwn(this._IRREGULAR, lw)) return `(?:${this._IRREGULAR[lw].join('|')})`;
    const e = this._escapeRegex(w).replace(/['’]/g, "['’]");
    if (!isFirst && !isLast) return e;
    const forms = [`${e}(?:s|es|ed|ing|d|er)?`];
    if (/e$/i.test(w)) forms.push(`${this._escapeRegex(w.slice(0, -1))}(?:ing|ed|er|es)`);
    if (/[^aeiou][aeiou][bdgklmnprt]$/i.test(w)) forms.push(`${e}${this._escapeRegex(w.slice(-1))}(?:ed|ing|er)`);
    if (/y$/i.test(w)) forms.push(`${this._escapeRegex(w.slice(0, -1))}(?:ies|ied)`);
    return `(?:${forms.join('|')})`;
  },

  // Prefer an exact span, then allow verb forms. Never ask a learner
  // to guess an arbitrary placeholder such as "their elected officials".
  _findBlank(term, sentence) {
    if (!term || !sentence) return null;
    const base = this._baseTerm(term);
    const match = new RegExp(`\\b${this._escapeRegex(base)}\\b`, 'i').exec(sentence);
    if (match) return match[0];
    if (base.split(/\s+/).some(part => this._PLACEHOLDERS.has(part.toLowerCase()))) return null;
    return this._matchForm(base, sentence);
  },

  _matchForm(base, sentence) {
    const parts = base.split(/\s+/);
    const pattern = parts.map((w, i) => this._wordPattern(w, i === 0, i === parts.length - 1)).join('\\s+');
    return new RegExp(`\\b${pattern}\\b`, 'i').exec(sentence)?.[0] || null;
  },

  findHeadword(term, sentence) {
    if (!term || !sentence) return null;
    return this._findBlank(term, sentence) || this._matchForm(this._baseTerm(term), sentence);
  },

  _escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  },

  // Personal examples can contain punctuation, quotes and literal HTML.
  // Escape every part before inserting our own markup, even on a failed match.
  _markSentence(term, sentence, format) {
    if (!sentence) return '';
    const match = this.findHeadword(term, sentence);
    if (!match) return this._escapeHtml(sentence);
    const pattern = new RegExp(`\\b(${this._escapeRegex(match)})\\b`, 'gi');
    return sentence.split(pattern).map((text, i) =>
      i % 2 ? format(this._escapeHtml(text)) : this._escapeHtml(text)).join('');
  },

  highlightHeadword(term, sentence) {
    return this._markSentence(term, sentence, text => `<strong>${text}</strong>`);
  },

  _blankSentence(term, sentence) {
    return this._markSentence(term, sentence, () => '<span class="blank" role="img" aria-label="gap">&nbsp;</span>');
  },

  // Avoid accepting one synonym in a typed task and presenting it as
  // the wrong choice elsewhere. Cache the comparison keys per word.
  _key(term) {
    return AnswerCheck._canonicalSpelling(AnswerCheck._stripTo(AnswerCheck.normalise(term)));
  },

  _profiles: new WeakMap(),
  _profile(word) {
    if (!this._profiles.has(word)) {
      this._profiles.set(word, {
        entries: new Set([word.term, ...(word.synonyms || [])].map(s => this._key(s))),
        translations: new Set((word.germanHint || '').split(/[,;/]/).map(s => s.trim().toLowerCase()).filter(Boolean))
      });
    }
    return this._profiles.get(word);
  },

  _overlap(a, b) {
    if (a.id === b.id || a.definition === b.definition) return true;
    const left = this._profile(a);
    const right = this._profile(b);
    for (const key of left.entries) if (right.entries.has(key)) return true;
    for (const key of left.translations) if (right.translations.has(key)) return true;
    return false;
  },

  _getDistractors(target, all, precision = false) {
    const pool = this._shuffle(all.filter(w => w.id !== target.id && w.partOfSpeech === target.partOfSpeech));
    const selected = [target];
    const add = (words, count) => {
      for (const word of words) {
        if (selected.length >= 4 || !count) break;
        if (selected.some(other => this._overlap(other, word))) continue;
        selected.push(word);
        count--;
      }
    };
    if (precision) {
      add(pool.filter(w => w.plainAlternative === target.plainAlternative), 3);
      add(pool.filter(w => w.register), 3);
    }
    add(pool.filter(w => w.categoryKey === target.categoryKey), 2);
    add(pool.filter(w => w.categoryKey !== target.categoryKey), 1);
    add(pool, 3);
    if (selected.length < 4) add(this._shuffle(all), 3);
    return selected.slice(1);
  },

  _shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  },

  _escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
};
