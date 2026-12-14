// Transport tests run entirely in a VM with a fake fetch and in-memory settings.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../js/backup.js'), 'utf8');
const filename = 'vocababitur-backup.json';
const api = 'https://api.github.com/gists';
const key = 'fixture-token';
const sample = { schemaVersion: 1, progress: [], writings: [{ text: 'An example with “quotes”.' }] };
const metadata = (content, extra = {}) => ({
  id: 'abc', public: false, files: { [filename]: { content } }, ...extra
});
const response = (data, status = 200, headers = {}) => ({
  ok: status >= 200 && status < 300, status,
  json: async () => data, text: async () => data,
  headers: { get: name => headers[name.toLowerCase()] }
});

function setup(initial = {}) {
  const calls = [];
  const settings = { githubToken: key, ...initial };
  const DB = {
    get: async () => ({ ...settings }),
    updateSettings: async updates => Object.assign(settings, updates)
  };
  let saved = JSON.stringify(sample);
  const server = {
    async reply(url, options) {
      if (options.body) saved = JSON.parse(options.body).files[filename].content;
      return response(metadata(saved));
    }
  };
  const fetch = async (url, options) => {
    calls.push({ url, ...options });
    return server.reply(url, options);
  };
  const backup = vm.runInNewContext(source + '\n; Backup', { DB, fetch, URL });
  backup.export = async () => structuredClone(sample);
  return { backup, calls, server, settings };
}

test('creates a secret Gist, reads it back without cache and records verified success', async () => {
  const { backup, calls, settings } = setup();
  await backup.maybeAutoBackup();
  assert.deepEqual(calls.map(c => [c.method, c.url]), [['POST', api], ['GET', api + '/abc']]);
  assert.equal(calls[0].headers.Authorization, 'Bearer ' + key);
  const body = JSON.parse(calls[0].body);
  assert.equal(body.public, false);
  assert.equal(body.files[filename].content, JSON.stringify(sample));
  assert.equal(calls[1].cache, 'no-store');
  assert.equal(settings.gistId, 'abc');
  assert.equal(settings.lastBackupStatus, 'verified');
  assert.equal(backup.ageStatus(settings.lastBackupDate).level, 'ok');
});

test('PATCH follows target checks and is itself verified by a second GET', async () => {
  const { backup, calls } = setup();
  assert.equal(await backup.uploadToGist(key, 'abc'), 'abc');
  assert.deepEqual(calls.map(c => c.method), ['GET', 'PATCH', 'GET']);
  assert.ok(calls.every(c => c.url === api + '/abc'));
  assert.ok(!('public' in JSON.parse(calls[1].body)));
});

test('never overwrites public, unrelated, damaged or unexpected Gists', async () => {
  for (const data of [
    metadata(JSON.stringify(sample), { public: true }),
    metadata(JSON.stringify(sample), { id: 'wrong' }),
    metadata(null, { files: {} }),
    metadata('{"unexpected":1}'),
    metadata('not valid JSON')
  ]) {
    const { backup, calls, server } = setup();
    server.reply = async () => response(data);
    await assert.rejects(backup.uploadToGist(key, 'abc'));
    assert.deepEqual(calls.map(c => c.method), ['GET']);
  }
});

test('a failed verification retains the created ID and retries with PATCH without a false success', async () => {
  const { backup, calls, settings, server } = setup();
  const valid = server.reply;
  server.reply = async (url, options) => options.method === 'GET' ? response(null, 503) : valid(url, options);
  await assert.rejects(backup.uploadToGist(key), err => err.gistId === 'abc' && /verify/.test(err.message));
  assert.equal(settings.gistId, 'abc');
  assert.equal(settings.lastBackupDate, undefined);
  assert.equal(settings.lastBackupStatus, 'error');
  server.reply = valid;
  await backup.maybeAutoBackup();
  assert.deepEqual(calls.map(c => c.method), ['POST', 'GET', 'GET', 'PATCH', 'GET']);
  assert.equal(settings.lastBackupStatus, 'verified');
});

test('a different saved payload fails verification and preserves the previous success date', async () => {
  const previous = '2024-06-01T10:00:00Z';
  const { backup, settings, server } = setup({ lastBackupDate: previous });
  server.reply = async () => response(metadata(JSON.stringify({ ...sample, writings: [] })));
  await backup.maybeAutoBackup(true);
  assert.equal(settings.lastBackupStatus, 'error');
  assert.equal(settings.lastBackupDate, previous);
});

test('large backups and historical revisions use the full raw file without credentials', async () => {
  const { backup, calls, server } = setup();
  const raw = 'https://gist.githubusercontent.com/reader/abc/raw/a1b2/' + filename;
  const large = { ...sample, text: 'é'.repeat(1100000) };
  backup.export = async () => large;
  server.reply = async url => url === raw ? response(JSON.stringify(large)) :
    response(metadata(null, { files: { [filename]: { content: '{', truncated: true, raw_url: raw } } }));
  assert.equal(await backup.uploadToGist(key), 'abc');
  const historic = await backup.downloadFromGist(key, 'abc', 'a1b2');
  assert.equal(historic.text.length, large.text.length);
  assert.equal(calls[3].url, api + '/abc/a1b2');
  for (const call of [calls[2], calls[4]]) {
    assert.equal(call.url, raw);
    assert.equal(call.headers, undefined);
    assert.equal(call.credentials, 'omit');
    assert.equal(call.redirect, 'error');
  }
});

test('rejects invalid URLs, paths and failed downloads', async () => {
  const { backup, calls, server } = setup();
  await assert.rejects(backup.downloadFromGist(key, '../other'));
  assert.equal(calls.length, 0);
  for (const raw_url of ['http://gist.githubusercontent.com/a', 'https://gist.githubusercontent.com.example.org/a', null]) {
    server.reply = async () => response(metadata(null, { files: { [filename]: { truncated: true, raw_url } } }));
    await assert.rejects(backup.downloadFromGist(key, 'abc'), /valid link/);
  }
  assert.ok(calls.every(call => call.url === api + '/abc'));
  server.reply = async () => response({}, 401);
  await assert.rejects(backup.listRevisions(key, 'abc'), /token/);
  server.reply = async () => response({}, 429);
  await assert.rejects(backup.findGists(key), /rate limit/);
});

test('new-device discovery reads all pages and returns only matching secret backups, newest first', async () => {
  const { backup, calls, server } = setup();
  server.reply = async url => url.endsWith('page=1') ? response([
    metadata(null, { updated_at: '2025-01-01' }), metadata(null, { id: 'public', public: true }),
    metadata(null, { id: 'unrelated', files: {} })
  ], 200, { link: '<https://other.invalid/>; rel="next"' }) :
    response([metadata(null, { id: 'newer', updated_at: '2026-01-01' })]);
  assert.deepEqual(structuredClone(await backup.findGists(key)), [
    { id: 'newer', updated_at: '2026-01-01' }, { id: 'abc', updated_at: '2025-01-01' }
  ]);
  assert.equal(calls.length, 2);
  assert.ok(calls.every(call => call.url.startsWith(api + '?') && call.headers.Authorization === 'Bearer ' + key));
});

test('debounce, forced refreshes and overlapping requests never create duplicate Gists', async () => {
  const { backup, calls, settings } = setup({ lastBackupDate: new Date().toISOString() });
  await backup.maybeAutoBackup();
  assert.equal(calls.length, 0);
  await Promise.all([backup.maybeAutoBackup(true), backup.maybeAutoBackup(), backup.maybeAutoBackup(true)]);
  assert.deepEqual(calls.map(c => c.method), ['POST', 'GET']);
  assert.equal(settings.lastBackupStatus, 'verified');
  const fresh = setup();
  await Promise.all([fresh.backup.uploadToGist(key), fresh.backup.uploadToGist(key, null)]);
  assert.equal(fresh.calls.length, 2);
});

test('a change during a manual or automatic upload sends the new snapshot to the same Gist', async () => {
  for (const manual of [true, false]) {
    const { backup, calls, server } = setup();
    const valid = server.reply;
    let release, signal;
    const hold = new Promise(resolve => { release = resolve; });
    const started = new Promise(resolve => { signal = resolve; });
    server.reply = async (url, options) => {
      if (options.method === 'POST') {
        signal();
        await hold;
      }
      return valid(url, options);
    };
    const first = manual ? backup.uploadToGist(key) : backup.maybeAutoBackup();
    await started;
    backup.export = async () => ({ ...sample, writings: [{ text: 'New sentence' }] });
    const second = backup.maybeAutoBackup(true);
    release();
    await Promise.all([first, second]);
    assert.deepEqual(calls.map(c => c.method), ['POST', 'GET', 'GET', 'PATCH', 'GET']);
    assert.ok(calls[3].body.includes('New sentence'));
  }
});

test('offline or removed credentials never block learning or reconnect an account', async () => {
  const { backup, settings, server } = setup();
  server.reply = async () => { throw new Error('offline'); };
  await backup.maybeAutoBackup();
  assert.equal(settings.lastBackupStatus, 'error');
  server.reply = async () => {
    settings.githubToken = null;
    return response(metadata(JSON.stringify(sample)));
  };
  await backup.maybeAutoBackup(true);
  assert.equal(settings.gistId, undefined);
  assert.equal(settings.lastBackupDate, undefined);
});
