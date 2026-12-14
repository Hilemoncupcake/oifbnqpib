// Run with node --test tests/lists.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');

function trainer() {
  const modules = ['data/topics', 'data/course', 'learning', 'db', 'answerCheck', 'quiz', 'ui/components', 'personal', 'lists'];
  const source = modules.map(name => fs.readFileSync(path.join(__dirname, '../js', name + '.js'), 'utf8')).join('\n');
  const { DB, ClassLists, PersonalWords } = vm.runInNewContext(source + '\n;({DB, ClassLists, PersonalWords})', { crypto: webcrypto });
  const word = { id: 'existing', term: 'to analyse', definition: 'To examine closely.', categoryKey: 'academic' };
  const stores = {
    words: [word], progress: [{ ...DB._freshProgress(word), isNew: false, totalReviews: 8 }], settings: []
  };
  const id = row => row.id ?? row.wordId;
  DB.getAll = async name => structuredClone(stores[name]);
  DB.get = async (name, key) => structuredClone(stores[name].find(row => id(row) === key));
  DB.put = async (name, row) => { stores[name] = [...stores[name].filter(item => id(item) !== id(row)), structuredClone(row)]; };
  DB.commit = async (names, write) => {
    const next = structuredClone(stores);
    write(name => {
      assert.ok(names.includes(name));
      return {
        add(row) {
          if (next[name].some(item => id(item) === id(row))) throw new Error('Already exists');
          next[name].push(structuredClone(row));
        },
        put(row) {
          next[name] = [...next[name].filter(item => id(item) !== id(row)), structuredClone(row)];
        }
      };
    });
    Object.assign(stores, next);
  };
  return { lists: ClassLists, stores, PersonalWords };
}

test('reads CSV and TSV headers, empty cells, quoted separators, escaped quotes, BOM and wrapped text', () => {
  const { lists } = trainer();
  const csv = '\uFEFF"term","definition","exampleSentence","partOfSpeech"\r\n'
    + '"icy","Very cold, like ""ice"".","The path was\r\nicy.",Adjective\r\n\r\n'
    + 'jabber,To speak rapidly.,,verb';
  assert.deepEqual(structuredClone(lists.parse(csv)), [
    { term: 'icy', definition: 'Very cold, like "ice".', exampleSentence: 'The path was icy.', partOfSpeech: 'adjective' },
    { term: 'jabber', definition: 'To speak rapidly.', exampleSentence: '', partOfSpeech: 'verb' }
  ]);
  assert.deepEqual(structuredClone(lists.parse('Word\tDefinition\tPart of speech\tExample\nwry\t"dry;\tamusing"\tadjective\tA wry smile.')), [
    { term: 'wry', definition: 'dry; amusing', exampleSentence: 'A wry smile.', partOfSpeech: 'adjective' }
  ]);
  assert.deepEqual(structuredClone(lists.parse('echo;"A sound; repeated";An echo.;noun\n')), [
    { term: 'echo', definition: 'A sound; repeated', exampleSentence: 'An echo.', partOfSpeech: 'noun' }
  ]);
  assert.equal(lists.parse('\r\n\t ').length, 0);
});

test('accepts unformatted lines, reuses library entries by spelling key and flags repeated or invalid rows', () => {
  const { lists, stores, PersonalWords } = trainer();
  const rows = lists.preview('Analyze\nTO ANALYSE - Different definition.\n'
    + 'well-off – rich, prosperous - with ample money\nWell-off\nUnseen\nUnseen - Not yet noticed.', stores.words, 2, 'society');
  assert.deepEqual(Array.from(rows, r => r.status), ['existing','duplicate','new','duplicate','invalid','new']);
  assert.strictEqual(rows[0].word, stores.words[0]);
  assert.equal(rows[2].word.definition, 'rich, prosperous - with ample money');
  assert.equal(rows[2].word.unit, 2);
  assert.equal(rows[2].word.categoryKey, 'society');
  assert.ok(PersonalWords.valid(rows[2].word));
  assert.ok(rows.every(r => r.reason));
  assert.equal(stores.words.length, 1);
});

test('explains incomplete, unsafe and malformed rows without importing them', () => {
  const { lists } = trainer();
  const rows = lists.preview(',Missing word\nterm alone\nwrong,Incorrect,No target here.\n'
    + 'bad,Unsafe <script>\nlarge,' + 'x'.repeat(351) + '\n'
    + 'echo,A repeated sound,,bad-pos\nword,too,many,cells,here\n'
    + 'word,"unclosed', []);
  assert.equal(rows.length, 8);
  assert.ok(rows.every(row => row.status === 'invalid' && row.reason && row.word === null));
  assert.match(rows[1].reason, /definition/);
  assert.match(rows[2].reason, /example/);
  assert.match(rows[7].reason, /quote/);
});

test('saves valid rows together, preserves existing progress and merges matching titles', async () => {
  const { lists, stores } = trainer();
  const rows = lists.preview('analyse\nanalyze\nicy,Cold,An icy lake.,adjective\nunknown', stores.words);
  const old = structuredClone(stores.progress[0]);
  const first = await lists.save('  Climate  ', rows);
  assert.equal(first.title, 'Climate');
  assert.equal(first.wordIds.length, 2);
  assert.deepEqual(stores.progress[0], old);
  assert.equal(stores.progress[1].wordId, rows[2].word.id);
  assert.equal(stores.progress[1].isNew, true);
  await lists.save('climate', rows);
  const next = await lists.save('Climate', lists.preview('thaw – To melt.', stores.words));
  assert.equal(next.id, first.id);
  assert.equal(next.wordIds.length, 3);
  assert.equal((await lists.all()).length, 1);
  assert.equal(stores.words.length, 3);
  assert.ok(lists.valid(await lists.all(), new Set(stores.words.map(w => w.id))));
  await lists.remove(first.id);
  assert.equal((await lists.all()).length, 0);
  assert.equal(stores.words.length, 3);
  assert.equal(stores.progress.length, 3);
});

test('preserves simultaneous assignments, rejects stale previews and rolls back an ID collision', async () => {
  const { lists, stores } = trainer();
  const a = lists.preview('calm - Peaceful.', stores.words);
  const b = lists.preview('calm - Peaceful.', stores.words);
  await Promise.all([lists.save('Monday', a), lists.save('Tuesday', b)]);
  assert.equal((await lists.all()).length, 2);
  assert.equal(stores.words.length, 2);
  const stale = lists.preview('calm', stores.words);
  stores.words[1].term = 'mild';
  await assert.rejects(lists.save('Wednesday', stale), /changed/);
  const collision = lists.preview('cosy - Comfortable.\nice - Frozen water.', stores.words);
  collision[1].word.id = stores.words[1].id;
  const before = structuredClone(stores);
  await assert.rejects(lists.save('Wednesday', collision), /exists/);
  assert.deepEqual(stores, before);
});

test('rejects unusable lists and unsafe or inconsistent backup data', async () => {
  const { lists, stores } = trainer();
  const rows = lists.preview('analyse', stores.words);
  for (const title of ['', ' ', 'x'.repeat(81), '<img src=x>', 'a\nb']) {
    await assert.rejects(lists.save(title, rows), /title/);
  }
  await assert.rejects(lists.save('Empty', []), /at least one/);
  const saved = await lists.save('English', rows);
  const known = new Set(['existing']);
  assert.ok(lists.valid([], known));
  assert.ok(lists.valid([saved], known));
  for (const bad of [null, {}, [null], [saved, saved], [{ ...saved, wordIds: ['unknown'] }],
    [{ ...saved, wordIds: ['existing', 'existing'] }], [{ ...saved, title: '<script>' }],
    [{ ...saved, id: '" onclick="' }], [{ ...saved, extra: true }], [{ ...saved, title: 23 }]]) {
    assert.equal(lists.valid(bad, known), false);
  }
});
