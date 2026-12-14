const QuizQuestionUI = {
  _hintTimers: [],
  _hintsUsed: 0,

  render(container, question, questionIndex, totalQuestions, phaseLabel) {
    this.startTime = Date.now();
    this._clearHintTimers();
    this._hintsUsed = 0;
    this._answer = question.answer || question.correctAnswer || '';
    this._question = question;
    const label = question.bonus ? `${icon('sparkles', 17)} Bonus round` : phaseLabel;
    const feedback = '<div class="quiz-feedback" id="quiz-feedback" role="status"></div>';

    let body;
    if (question.inputMode === 'type') {
      body = `
        <div class="quiz-type">
          <input type="text" id="quiz-input" class="quiz-input" maxlength="160"
            autocapitalize="off" autocorrect="off" spellcheck="false"
            autocomplete="off" inputmode="text" enterkeyhint="done"
            placeholder="Type your answer…" aria-label="Your answer" aria-describedby="quiz-hint quiz-feedback">
          <div class="quiz-hint" id="quiz-hint" role="status"></div>
          <div class="quiz-type-actions">
            <button type="button" class="btn-text" id="quiz-hint-btn">Show hint</button>
            <button type="button" class="btn-primary quiz-check-btn" id="quiz-check-btn">Check answer</button>
          </div>
          <button type="button" class="btn-text" id="quiz-reveal-btn" hidden>Show answer and mark as missed</button>
        </div>${feedback}`;
    } else if (question.inputMode === 'write') {
      body = `
        <div class="quiz-write">
          <textarea id="write-input" class="write-input" rows="4" maxlength="1200"
            placeholder="Write your own sentence…" aria-label="Your sentence" aria-describedby="write-hints"
            autocapitalize="sentences" autocorrect="on" spellcheck="true"></textarea>
          <div class="write-hints" id="write-hints" role="status"></div>
          <button type="button" class="btn-primary" id="write-submit-btn">Compare with example</button>
        </div>
        <div id="write-result" class="write-result"></div>`;
    } else {
      body = `
        <div class="quiz-options" id="quiz-options" role="group" aria-labelledby="study-question">
          ${question.options.map((opt, i) => `
            <button type="button" class="quiz-option" data-index="${i}" data-correct="${opt.correct}"
              aria-keyshortcuts="${i + 1}">
              <span class="study-key" aria-hidden="true">${i + 1}</span><span>${opt.text}</span>
            </button>
          `).join('')}
        </div>${feedback}`;
    }

    container.innerHTML = `
      ${ExerciseUI.header(label, questionIndex, totalQuestions)}
      <div class="quiz-container study-question${question.bonus ? ' bonus' : ''}">
        <div class="speed-timer" id="speed-timer"></div>
        <h1 class="quiz-question" id="study-question" tabindex="-1">${question.questionHtml}</h1>
        ${question.contextHtml ? `<div class="quiz-context">${question.contextHtml}</div>` : ''}
        ${body}
      </div>`;

    const input = container.querySelector('#quiz-input, #write-input');
    if (input) {
      // Preserve unfinished text across tab changes without rendering it as HTML.
      input.value = question.draft || '';
      input.addEventListener('input', () => { question.draft = input.value; });
    }
    if (question.inputMode === 'type') {
      if (question.hintsUsed) this.revealHint(question.hintsUsed);
      this._startHintTimers();
    }
    if (input && matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true });
    else container.querySelector('h1').focus({ preventScroll: true });
  },

  showWriteResult(question, opts = {}) {
    const el = document.getElementById('write-result');
    const word = question.word;
    const aiSlot = opts.aiPending
      ? '<div class="ai-feedback pending" id="ai-feedback" role="status"><span class="ai-spinner"></span>Getting AI feedback…</div>'
      : '';
    el.innerHTML = `
      ${aiSlot}
      <div class="model-answer">
        <h2 class="model-label" tabindex="-1">${word.exampleSentence ? 'Example sentence' : 'Meaning'}</h2>
        ${ExerciseUI.example(word) || word.definition}
        ${word.collocations?.length ? `<div class="model-collocs"><strong>Common phrases</strong> · ${word.collocations.join(' · ')}</div>` : ''}
        ${word.usageNote ? `<div class="model-collocs">${word.usageNote}</div>` : ''}
      </div>
      <div class="rating-label">How accurately did you use “${word.term}”?</div>
      <div class="rating-buttons">
        <button type="button" class="rating-btn rating-good" data-rating="5">Confident</button>
        <button type="button" class="rating-btn rating-ok" data-rating="3">Mostly right</button>
        <button type="button" class="rating-btn rating-bad" data-rating="1">Needs practice</button>
      </div>`;
    ExerciseUI.bindExtras(el);
    el.querySelector('h2').focus({ preventScroll: true });
    el.scrollIntoView({ block: 'nearest' });
  },

  getResponseTime() {
    return Date.now() - this.startTime;
  },

  getHintsUsed() {
    return this._hintsUsed;
  },

  _startHintTimers() {
    [10000, 20000, 35000].forEach((delay, i) => {
      this._hintTimers.push(setTimeout(() => this.revealHint(i + 1), delay));
    });
  },

  _clearHintTimers() {
    this._hintTimers.forEach(clearTimeout);
    this._hintTimers = [];
  },

  revealHint(level) {
    const el = document.getElementById('quiz-hint');
    if (!el || el.closest('.hidden') || document.hidden || level <= this._hintsUsed) return;
    this._hintsUsed = Math.min(3, level);
    this._question.hintsUsed = this._hintsUsed;
    el.textContent = this._hintText(this._answer, this._hintsUsed);
    const btn = document.getElementById('quiz-hint-btn');
    if (btn) {
      btn.disabled = this._hintsUsed >= 3;
      btn.textContent = btn.disabled ? 'All hints shown' : 'Another hint';
      document.getElementById('quiz-reveal-btn').hidden = !btn.disabled;
    }
  },

  _hintText(answer, level) {
    const chars = [...QuizGenerator._baseTerm(answer)];
    const count = Math.min(level, chars.length - 1);
    if (level < 3) return chars.slice(0, count).join('') + '…';
    return chars.map((ch, i) => i < count || /[\s'’,-]/.test(ch) ? ch : '_').join('');
  },

  focusInput() {
    document.getElementById('quiz-input')?.focus();
  },

  showResult(optionEl, correct, correctText, explanation) {
    optionEl.parentElement.querySelectorAll('.quiz-option').forEach(opt => {
      opt.disabled = true;
      opt.classList.add('disabled');
      const rightAnswer = opt.dataset.correct === 'true';
      if (rightAnswer) opt.classList.add('show-correct');
      if (rightAnswer || opt === optionEl) {
        opt.querySelector('.study-key').innerHTML = icon(rightAnswer ? 'check' : 'x', 17);
      }
    });
    optionEl.classList.add(correct ? 'correct' : 'incorrect');
    this._feedback(correct ? 'exact' : 'wrong', correctText, explanation);
  },

  showTypedResult(verdict, correctText, extraHtml) {
    this._clearHintTimers();
    const input = document.getElementById('quiz-input');
    input.disabled = true;
    document.getElementById('quiz-hint').hidden = true;
    document.getElementById('quiz-hint-btn').hidden = true;
    document.getElementById('quiz-reveal-btn').hidden = true;
    document.getElementById('quiz-check-btn').disabled = true;
    input.closest('.quiz-type').classList.add('graded');
    if (verdict === 'exact' && !extraHtml) {
      const match = AnswerCheck.check(input.value, correctText, this._question.alternatives);
      if (match.matched && match.matched !== correctText) {
        extraHtml = `The target answer was <strong>${correctText}</strong>.`;
      }
    }
    this._feedback(verdict, correctText, extraHtml);
  },

  _feedback(verdict, correctText, explanation) {
    const feedback = document.getElementById('quiz-feedback');
    const word = this._question.word;
    const wrong = verdict === 'wrong';
    const title = wrong ? `The answer is <strong>${correctText}</strong>`
      : verdict === 'typo' ? `Check the spelling of <strong>${correctText}</strong>` : 'Correct!';
    const note = explanation
      ? `<div class="quiz-explain">${explanation}</div>`
      : ExerciseUI.example(word);
    feedback.dataset.verdict = verdict;
    feedback.innerHTML = `
      <div class="study-result">
        <div class="study-verdict">${icon(wrong ? 'x' : 'check', 19)}<span>${title}</span></div>
        ${ExerciseUI.favourite(word)}
      </div>
      ${note}
      ${wrong && this._question.bonus ? '<div class="quiz-explain">Bonus questions carry no penalty.</div>' : ''}`;
    ExerciseUI.bindExtras(feedback);
    navigator.vibrate?.(wrong ? [35, 40, 35] : 35);
  },

  enterRetypeMode() {
    const input = document.getElementById('quiz-input');
    const check = document.getElementById('quiz-check-btn');
    if (!input || !check) return;
    input.closest('.quiz-type').classList.remove('graded');
    input.closest('.quiz-type').before(document.getElementById('quiz-feedback'));
    check.disabled = false;
    check.textContent = 'Continue';
    input.value = '';
    input.disabled = false;
    input.placeholder = 'Retype the answer…';
    input.setAttribute('aria-label', 'Type the correct answer once to continue');
    input.focus();
  }
};
