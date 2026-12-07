import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat, writeFile, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { seedLocalDemo } from '../src/seed.js';
import { createStore } from '../src/store.js';
import { createAuth } from '../src/auth.js';

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
async function directory(t) {
  const path = await mkdtemp(join(tmpdir(), 'dirtdrop-seed-'));
  t.after(() => rm(path, { recursive: true, force: true }));
  return path;
}
function persistedRows(store) {
  return ['users', 'listings', 'seed_runs'].map(table => store.db.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all());
}

test('local seed writes private usable credentials and exact repeats preserve records and file bytes', async t => {
  const dir = await directory(t);
  const database = join(dir, 'demo.sqlite');
  const result = await seedLocalDemo(database);
  assert.equal(result.seeded, true);
  assert.equal(result.users.length, 2);
  assert.equal(result.credentialsPath, join(dir, 'demo-credentials.txt'));
  const originalCredentials = await readFile(result.credentialsPath);
  const originalCredentialHash = digest(originalCredentials);
  if (process.platform !== 'win32') {
    assert.equal((await stat(result.credentialsPath)).mode & 0o077, 0, 'credentials must not be group/world-readable');
  }
  const accounts = [...originalCredentials.toString('utf8').matchAll(/^Email: ([^\r\n]+)\r?\nPassword: ([^\r\n]+)$/gm)]
    .map(match => ({ email: match[1], password: match[2] }));
  assert.equal(accounts.length, 2);
  const store = createStore(database);
  let originalRowHash;
  try {
    const auth = createAuth(store);
    assert.equal(store.db.prepare('SELECT COUNT(*) AS n FROM users').get().n, 2);
    const listings = store.listListings();
    assert.equal(listings.total, 5);
    assert.ok(listings.items.every(item => item.is_demo));
    for (const account of accounts) {
      const session = await auth.login(account);
      assert.equal(session.user.email, account.email);
      assert.ok(auth.resolveSession(session.token));
      const record = JSON.parse(store.getUser(session.user.id).password_record);
      assert.equal(record.algorithm, 'scrypt');
      assert.equal(record.N, 131072);
      assert.equal(record.r, 8);
      assert.equal(record.p, 1);
      auth.logout(session.token);
    }
    // Compare hashes rather than values so an assertion failure cannot print
    // credentials, session tokens or stored password hashes in test output.
    originalRowHash = digest(JSON.stringify(persistedRows(store)));
  } finally { store.close(); }

  const repeated = await seedLocalDemo(database);
  assert.equal(repeated.seeded, false);
  assert.equal(digest(await readFile(result.credentialsPath)), originalCredentialHash);
  const reopened = createStore(database);
  try { assert.equal(digest(JSON.stringify(persistedRows(reopened))), originalRowHash); }
  finally { reopened.close(); }
});

test('an existing credentials file blocks seeding before adding accounts or listings', async t => {
  const dir = await directory(t);
  const database = join(dir, 'demo.sqlite');
  const credentials = join(dir, 'demo-credentials.txt');
  const marker = Buffer.from('Preserved local file; never overwrite during seeding.\n');
  await writeFile(credentials, marker, { flag: 'wx', mode: 0o600 });
  await assert.rejects(seedLocalDemo(database), /demo-credentials\.txt file already exists/);
  assert.equal(digest(await readFile(credentials)), digest(marker));
  const store = createStore(database);
  try {
    assert.equal(store.db.prepare('SELECT COUNT(*) AS n FROM users').get().n, 0);
    assert.equal(store.listListings().total, 0);
    assert.equal(store.db.prepare('SELECT COUNT(*) AS n FROM seed_runs').get().n, 0);
  } finally { store.close(); }
});

test('an unseeded database with user data is preserved and receives no credentials file', async t => {
  const dir = await directory(t);
  const database = join(dir, 'demo.sqlite');
  const credentials = join(dir, 'demo-credentials.txt');
  const store = createStore(database);
  let originalRowHash;
  try {
    const auth = createAuth(store);
    const user = await auth.register({ email: 'existing@example.test', display_name: 'Existing Demo', password: 'existing classroom passphrase' });
    store.createListing(user.id, {
      kind: 'request', material: 'Gravel', quantity: 5, title: 'Existing material request',
      area_id: 'demo-east', transport: 'Either', description: 'Preserve this user-created test record.'
    });
    originalRowHash = digest(JSON.stringify(persistedRows(store)));
  } finally { store.close(); }
  await assert.rejects(seedLocalDemo(database), /requires an empty database/);
  await assert.rejects(access(credentials), error => error.code === 'ENOENT');
  const reopened = createStore(database);
  try { assert.equal(digest(JSON.stringify(persistedRows(reopened))), originalRowHash); }
  finally { reopened.close(); }
});
