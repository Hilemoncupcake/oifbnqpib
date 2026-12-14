// Run with node --test tests/*.test.js. No browser, accounts or network required.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function trainer() {
  const modules = ['data/vocabulary', 'data/topics', 'data/course', 'learning', 'db', 'sm2', 'stages', 'answerCheck',
    'writeCheck', 'quiz', 'ui/components', 'ui/challenge', 'ui/builder', 'personal', 'lists', 'formats', 'backup', 'session'];
  const source = modules.map(name => fs.readFileSync(path.join(__dirname, '../js', name + '.js'), 'utf8')).join('\n');
  const app = vm.runInNewContext(source + '\n;({words: VOCABULARY_DATA.words, topics: EXAM_TOPICS, COURSE, Learning, QuizGenerator, ChallengeUI, BuilderUI, DB, SM2, Stages, Formats, Backup, session: SessionManager})');
  const { DB, words } = app;
  const stores = { words, progress: words.map(w => DB._freshProgress(w)), settings: [], stats: [], missions: [], writings: [] };
  const id = (name, value) => name === 'progress' ? value.wordId : name === 'missions' ? value.date : value.id;
  DB.getAll = async store => structuredClone(stores[store]);
  DB.get = async (store, key) => structuredClone(stores[store].find(item => id(store, item) === key));
  DB.delete = async (store, key) => { stores[store] = stores[store].filter(item => id(store, item) !== key); };
  DB.put = async (store, item) => {
    const row = structuredClone(item);
    await DB.delete(store, id(store, item));
    stores[store].push(row);
  };
  return app;
}

test('daily sessions balance categories and respect work already completed today', async () => {
  const { DB, session } = trainer();
  const first = await session.prepare();
  assert.equal(first.newWords.length, 10);
  assert.equal(new Set(first.newWords.map(w => w.categoryKey)).size, 10);
  await session.startNewWordsQuiz();
  await session.answerQuestion(true, 1800);
  await session.answerQuestion(false, 6000);
  assert.equal(session.state.mistakes.length, 1);
  assert.equal((await session.prepare()).newWords.length, 8);
  const old = first.newWords[0].id;
  await DB.updateProgress(old, { nextReviewDate: new Date(2000,0,1).toISOString() });
  const next = await session.prepare();
  assert.equal(next.reviewWords[0].id, old);
  assert.ok(!next.newWords.some(w => w.id === old));
});

test('selection, known words, retries and resumable quiz keep the same scope', async () => {
  const { words, DB, session } = trainer();
  const ids = words.slice(0, 3).map(w => w.id);
  await DB.updateSettings({ anthropicApiKey: 'not-for-a-snapshot' });
  await session.prepare('selection', { wordIds: ids.concat(ids) });
  await session.startSession();
  await session.markKnown();
  assert.equal(session.state.newWords.length, 2);
  assert.ok(session.state.newWords.every(w => ids.includes(w.id)));
  await session.startReviewPhase();
  const missed = session.getCurrentQuestion().word;
  await session.answerQuestion(false, 3000);
  const next = session.getCurrentQuestion().word.id;
  await session.checkpoint();
  const snapshot = await DB.get('stats', 'session');
  assert.ok(!JSON.stringify(snapshot).includes('not-for-a-snapshot'));
  await session.resume(snapshot.round);
  assert.equal(session.getCurrentQuestion().word.id, next);
  assert.equal(session.state.mistakes[0].id, missed.id);
  await session.answerQuestion(true, 3500);
  await session.completeSession();
  await session.completeSession();
  assert.equal(await DB.get('stats','session'), undefined);
  assert.equal((await DB.getStats()).totalSessionsCompleted, 1);
  const retry = await session.prepare('selection', { wordIds: [missed.id] });
  assert.equal(retry.newWords.length, 0);
  assert.equal(retry.reviewWords[0].id, missed.id);
});

test('all exam questions use five relevant and distinct words from the library', async () => {
  const { topics, words, Formats, DB } = trainer();
  const progress = await DB.getAll('progress');
  const terms = new Set(words.map(w => w.term));
  for (const [i, topic] of topics.entries()) {
    for (const term of topic.terms) assert.ok(terms.has(term), term);
    for (const mode of ['workshop','freespeech']) {
      const set = Formats.examSet(mode, words, progress, i);
      assert.equal(new Set(set.specialWords.map(w => w.id)).size, 5);
      assert.ok(set.specialWords.every(w => topic.terms.includes(w.term)));
    }
  }
});

test('quick quizzes count new words once and weaker tasks cannot inflate mastery', async () => {
  const { session, Stages, DB, SM2 } = trainer();
  await session.prepare('quick');
  await session.startSession();
  for (let i=0; i<5; i++) await session.answerQuestion(true, 1000);
  await session.completeSession();
  assert.equal(session.state.results.newLearned, 5);
  await session.prepare('quick');
  await session.startSession();
  for (let i=0; i<5; i++) await session.answerQuestion(true, 1000);
  await session.completeSession();
  assert.equal(session.state.results.newLearned, 0);
  assert.equal((await DB.getStats()).currentStreak, 1);
  assert.equal(Stages.update({stage:2, stageStreak:1}, true, 1).stage, 2);
  assert.equal(Stages.update({stage:2, stageStreak:1}, true, 2).stage, 3);
  assert.equal(SM2.review(5, 15, 3, 300).interval, 365);
  assert.equal(SM2.review(1, 15, 3, 300).interval, 1);
});

test('the streak expires after the weekly grace day and handles date boundaries', () => {
  const { session } = trainer();
  const today = new Date(2026, 11, 13);
  const stats = { currentStreak:5, lastSessionDate: new Date(2026, 11, 11).toISOString(),
    lastFreezeReset: session._weekKey(today), freezesAvailable:1 };
  assert.equal(session.activeStreak(stats, today), 5);
  stats.freezesAvailable = 0;
  assert.equal(session.activeStreak(stats, today), 0);
  assert.equal(session._dayDiff(new Date(2026, 11, 31, 23), new Date(2027, 0, 1, 2)), 1);
});

test('backups exclude credentials and detect broken records before replacing local data', async () => {
  const { DB, Backup } = trainer();
  await DB.updateSettings({ githubToken:'secret', geminiApiKey:'secret', anthropicApiKey:'secret' });
  await DB.getStats();
  const data = await Backup.export();
  assert.equal(Backup.validate(data), null);
  assert.ok(!JSON.stringify(data).includes('secret'));
  assert.ok(Backup.validate({ ...data, progress: [] }));
  assert.ok(Backup.validate({ ...data, stats: { sessionDates: 'invalid' } }));
  assert.ok(Backup.validate({ ...data, settings: { dailyNewWordCount: -1 } }));
  assert.ok(Backup.validate({ ...data, missions: [{ date: 'bad' }] }));
  data.progress[0].recentQuestionTypes = 1;
  await assert.rejects(Backup.import(data));
  assert.equal((await DB.getAll('progress')).length, 2000);
});

test('offline cache includes all application scripts, styles and local assets', () => {
  const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
  const sw = read('sw.js');
  const assets = vm.runInNewContext(sw.slice(0, sw.indexOf('self.addEventListener')) + ';ASSETS');
  const index = read('index.html');
  for (const [, file] of index.matchAll(/(?:src|href)="([^"]+)"/g)) {
    assert.ok(assets.includes('./' + file), file);
  }
  for (const asset of assets) assert.ok(fs.existsSync(path.join(__dirname,'..',asset)), asset);
  assert.ok(assets.includes('./assets/london.webp'));
});

test('the ten chapters and their writing tasks refer to real, unique vocabulary', () => {
  const { words, COURSE, QuizGenerator, BuilderUI, ChallengeUI } = trainer();
  assert.equal(words.length, 2000);
  assert.equal(new Set(words.map(w => QuizGenerator._key(w.term))).size, 2000);
  assert.equal(COURSE.length,10);
  const bank = new Set(words.map(w => w.term));
  for (const [i,chapter] of COURSE.entries()) {
    assert.ok(chapter.terms.length >= 70);
    assert.equal(new Set(chapter.terms).size,chapter.terms.length);
    assert.ok(ChallengeUI.tasks[i].length >= 2 && BuilderUI.extracts[i].lines.length);
    const targets = ChallengeUI.tasks[i].flatMap(t => t.targets);
    for (const term of [...chapter.terms,...targets,...BuilderUI.extracts[i].terms]) {
      assert.ok(bank.has(term), chapter.title + ' / ' + term);
    }
  }
});

test('active vocabulary needs unaided recall and application on separate dates', () => {
  const { Learning } = trainer();
  const p = { isNew: false, stage: 3, totalReviews: 0 };
  const submit = (correct, opts, day = 1) => {
    Object.assign(p,Learning.evidence(p,correct,opts,new Date(2027, 2, day, 9)));
    return Learning.level(p);
  };
  assert.equal(Learning.level(p),0);
  assert.equal(submit(true, {}),1);
  assert.equal(submit(true,{productive:true,verdict:'exact',hintsUsed:1}),1);
  assert.equal(submit(true,{productive:true,verdict:'typo'}),1);
  assert.equal(submit(true,{productive:true,verdict:'exact'}),2);
  assert.equal(submit(true,{applied:true}),3);
  assert.equal(submit(true,{applied:true},21),3);
  assert.equal(submit(true,{},22),3);
  assert.equal(submit(true,{applied:true},22),4);
  assert.equal(submit(false,{given:'pension',solution:'tension'},24),1);
  assert.equal(p.mistakeCount,1);
  assert.equal(p.lastMistake,'pension');
  assert.equal(p.repairStreak,0);
  assert.equal(submit(true,{applied:true},25),3);
  assert.equal(p.repairStreak,1);
  submit(true,{},26);
  assert.equal(p.repairStreak,2);
  submit(false,{},27);
  assert.equal(p.mistakeCount,2);
  assert.equal(p.repairStreak,0);
});

test('plan holds the daily target steady, adapts to missed days and reserves revision time', async () => {
  const { Learning, COURSE, words, DB } = trainer();
  const examPlan = { date: '2027-03-29', target:500, limit:25, days:[1,2,3,4,5,6,0], unit:7 };
  const rows = await DB.getAll('progress');
  const on = n => Learning.plan({examPlan,dailyNewWordCount:10}, rows, new Date(2027,2,n,15));
  const plan = on(1);
  assert.equal(plan.daysLeft,28);
  assert.equal(plan.slots,21);
  assert.equal(plan.goal,24);
  const selected = Learning.pick(rows, words, plan);
  assert.equal(selected.length,24);
  assert.ok(selected.every(p=> COURSE[7].terms.includes(words.find(w=>w.id===p.wordId).term)));
  selected.slice(0,8).forEach(p => Object.assign(p,{isNew:false,firstStudied:'2027-03-01'}));
  assert.equal(on(1).goal,24);
  assert.equal(Learning.pick(rows, words, on(1)).length,16);
  assert.equal(on(3).goal,25);
  assert.equal(on(3).shortfall,17);
  assert.equal(on(22).goal,0);
  assert.equal(on(29).goal,0);
  assert.equal(on(30).goal,10);
  examPlan.days = [1,3,5];
  assert.equal(on(2).goal,0);
  assert.equal(on(1).slots,9);
  examPlan.days = [];
  assert.equal(Learning.validPlan(examPlan),false);
});

test('personal words, class lists, drafts and exam settings travel together without tokens', async () => {
  const { DB, Backup, words } = trainer();
  const own = { custom:true,id:'own_12345678',term:'classroom phrase',definition:'An example from class.',
    exampleSentence:'',partOfSpeech:'phrase',unit:1,categoryKey:'academic' };
  await DB.put('words',own);
  await DB.put('progress',{...DB._freshProgress(own),isFavorite:true});
  await DB.put('settings',{id:'class-lists',lists:[{id:'list_12345678',title:'Monday',wordIds:[words[0].id,own.id]}]});
  await DB.put('writings',{id:'draft1',type:'draft',text:'My draft',date:new Date().toISOString()});
  await DB.updateSettings({examPlan:{date:'2027-03-29',target:1000,limit:10,days:[1,2,3],unit:1},
    githubToken:'token-test',gistId:'gist-test',anthropicApiKey:'key-test',geminiApiKey:'key-test'});
  const data = await Backup.export();
  assert.equal(Backup.validate(data),null);
  assert.doesNotMatch(JSON.stringify(data),/token-test|gist-test|key-test/);
  assert.equal(data.customWords[0].id,own.id);
  assert.equal(data.classLists[0].wordIds.length,2);
  assert.equal(data.writings[0].text,'My draft');
  assert.equal(data.settings.examPlan.target,1000);
  assert.ok(Backup.validate({...data,customWords:[{...own,term:'<bad>'}]}));
  assert.ok(Backup.validate({...data,settings:{...data.settings,examPlan:{days:[]}}}));
  data.classLists[0].wordIds.push('missing_id');
  assert.ok(Backup.validate(data));
});

test('English-only practice excludes both translation modes and supports terms without examples', async () => {
  const {session,words,QuizGenerator} = trainer();
  await session.prepare();
  for (let i=0;i<60;i++) assert.doesNotMatch(session._buildQuestion(words[i]).typeId,/^de-en/);
  const personal = {id:'own_example',term:'newfangled',definition:'New and unfamiliar.',categoryKey:'academic'};
  const question = QuizGenerator.generate(personal.id,[personal,...words],{stage:2},{german:false});
  assert.equal(question.typeId,'recall');
  assert.equal(question.answer,personal.term);
});
