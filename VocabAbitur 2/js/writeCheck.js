// Pre-check free writing locally. Hints do not block genuine attempts.
const WriteCheck = {
  check(text, word) {
    const t = (text || '').trim();
    const wordCount = t.match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu)?.length || 0;
    const issues = [];

    // Does the target word (or a word form / simple inflection) appear?
    const forms = [word.term];
    if (word.wordForms) forms.push(...Object.values(word.wordForms));
    const present = !!t && forms.some(f => this._appears(f, t));
    if (t && !present) {
      issues.push({ type: 'missing-term', blocking: false, text: `Use “${word.term}” in your sentence.` });
    }

    if (t && wordCount < 6) {
      issues.push({ type: 'too-short', blocking: false, text: 'Write at least six words.' });
    }

    // Near-identical to the example sentence -> the one blocking issue.
    if (t && word.exampleSentence && this._similarity(t, word.exampleSentence) > 0.85) {
      issues.push({ type: 'copied-example', blocking: true, text: 'That’s the example sentence — write your own.' });
    }

    // Style hints only.
    if (t && !/^[“‘"'(]*\p{Lu}/u.test(t)) {
      issues.push({ type: 'capital', blocking: false, text: 'Start with a capital letter.' });
    }
    if (t && !/[.!?]["'’”)\]]*$/.test(t)) {
      issues.push({ type: 'punctuation', blocking: false, text: 'End with punctuation.' });
    }

    const blocking = issues.some(i => i.blocking);
    return { ok: wordCount > 0 && !blocking, issues, blocking, present, wordCount };
  },

  _appears(form, text) {
    if (!form || !text) return false;
    const canonical = value => AnswerCheck._canonicalSpelling(AnswerCheck.normalise(value));
    return !!QuizGenerator.findHeadword(canonical(form), canonical(text));
  },

  _similarity(a, b) {
    const na = AnswerCheck.normalise(a);
    const nb = AnswerCheck.normalise(b);
    if (!na || !nb) return 0;
    // At 85% similarity the lengths alone rule out many essays.
    if (Math.min(na.length, nb.length) < .85 * Math.max(na.length, nb.length)) return 0;
    return 1 - AnswerCheck.levenshtein(na, nb) / Math.max(na.length, nb.length);
  }
};
