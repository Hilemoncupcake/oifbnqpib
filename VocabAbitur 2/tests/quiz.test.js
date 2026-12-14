// Run from the project directory with node --test tests/quiz.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = ['data/vocabulary', 'data/topics', 'data/course', 'answerCheck', 'writeCheck', 'quiz']
  .map(name => fs.readFileSync(path.join(__dirname, '../js', name + '.js'), 'utf8')).join('\n');
const { words, QuizGenerator: quiz, AnswerCheck: answers, WriteCheck: writing } = vm.runInNewContext(
  source + '\n;({ words: VOCABULARY_DATA.words, QuizGenerator, AnswerCheck, WriteCheck })'
);
const word = term => words.find(w => w.term === term);

test('every word has an example with the headword, a unique ID and a valid exercise', () => {
  assert.equal(new Set(words.map(w => w.id)).size, words.length);
  for (const w of words) {
    assert.ok(quiz.findHeadword(w.term, w.exampleSentence), w.id);
    assert.ok(writing.check(w.exampleSentence, w).present, w.id);
    for (const stage of [1, 2]) {
      const q = quiz.generate(w.id, words, { stage });
      assert.equal(q.stage, stage, w.id);
      assert.equal(q.word.id, w.id);
    }
    const task = quiz.buildWriteTask(w, words);
    assert.equal(task.inputMode, 'write');
  }
});

test('all supported question and word combinations produce unambiguous options or accepted answers', () => {
  for (const type of quiz.TYPE_REGISTRY.filter(type => type.inputMode !== 'write')) {
    let count = 0;
    for (const w of words.filter(w => type.canBuild(w, words))) {
      const label = w.id + '/' + type.id;
      const q = quiz.generate(w.id, words, null, { typeIds: [type.id] });
      assert.equal(q?.typeId, type.id, label);
      assert.ok(q.questionHtml, label);
      assert.doesNotMatch(q.questionHtml + (q.contextHtml || ''), /undefined|null/, label);
      if (q.inputMode === 'choice') {
        assert.equal(q.options.length, 4, label);
        assert.equal(q.options.filter(o => o.correct).length, 1, label);
        assert.equal(q.options.find(o => o.correct).text, q.correctAnswer, label);
        assert.equal(new Set(q.options.map(o => quiz._key(o.text))).size, 4, label);
      } else {
        assert.equal(answers.check(q.answer, q.answer, q.alternatives).verdict, 'exact', label);
      }
      count++;
    }
    assert.ok(count > 0, type.id);
  }
});

test('bonus questions cannot promote a word on an easier task', () => {
  const w = word('ubiquitous');
  assert.equal(quiz.generate(w.id, words, { stage: 3 }, { stages: [3] }), null);
  const review = quiz.generate(w.id, words, { stage: 3 });
  assert.equal(review.stage, 2);
  assert.equal(quiz.generate(w.id, words, null, { typeIds: ['phrase-slot'] }), null);
});

test('typed answers accept English variants and small mistakes without accepting unrelated words', () => {
  for (const [given, expected] of [
    ['  TO   emphasise ', 'emphasize'], ['marginalised', 'marginalized'],
    ['one’s peers', "one's peers"], ['colour.', 'color'], ['café', 'cafe'],
    ['globalisation', 'globalization'], ['analysing', 'analyzing'], ['fuelled', 'fueled']
  ]) assert.equal(answers.check(given, expected).verdict, 'exact', given);
  assert.equal(answers.check('to underpin', 'underpin').verdict, 'exact');
  assert.equal(answers.check('a lesser extent', 'to a lesser extent').verdict, 'wrong');
  assert.equal(answers.check('ubiqutous', 'ubiquitous').verdict, 'typo');
  assert.equal(answers.check('ubiqiutous', 'ubiquitous').verdict, 'typo');
  assert.equal(answers.check('four', 'for').verdict, 'wrong');
  assert.equal(answers.check('opponents', 'proponents', word('proponents').synonyms).verdict, 'wrong');
  assert.equal(answers.check('dwindle', 'escalate', word('escalate').synonyms).verdict, 'wrong');
  assert.equal(answers.check('environment', 'habitat', ['environment']).verdict, 'exact');
  assert.equal(answers.check('', 'test').verdict, 'wrong');
});

test('cloze questions escape saved examples, respect word boundaries and accept inflections', () => {
  const w = word('vote');
  const personalSentence = 'Voters vote. <b>Vote</b> & share the result.';
  const q = quiz.generate(w.id, words, { personalSentence }, { typeIds: ['cloze-type'] });
  assert.match(q.contextHtml, /^Voters <span/);
  assert.match(q.contextHtml, /&lt;b&gt;/);
  assert.match(q.contextHtml, /&amp; share/);
  assert.doesNotMatch(q.contextHtml, /<b>|\bvote\b/i);
  assert.equal(quiz._findBlank('to rebut', 'The speaker rebutted the claim.'), 'rebutted');
  assert.equal(quiz._findBlank('to bring up', 'He brought up a new idea.'), 'brought up');
  assert.equal(quiz._findBlank("one's peers", 'Known by their peers.'), 'their peers');
  assert.equal(quiz._findBlank('to take something into account', 'We take evidence into account.'), null);
});

test('writing gives non-blocking hints and rejects copying the model or punctuation alone', () => {
  const w = word('ubiquitous');
  const original = writing.check('Cameras are now ubiquitous in busy city centres.', w);
  assert.ok(original.ok && original.present);
  assert.ok(writing.check('The ubiquity of cameras can affect our behaviour.', w).present);
  assert.ok(writing.check('Cameras are everywhere.', w).issues.some(i => i.type === 'missing-term'));
  assert.ok(writing.check(w.exampleSentence, w).blocking);
  assert.ok(!writing.check('…', w).ok);
});
