import { randomBytes } from 'node:crypto';
import { mkdir, writeFile, unlink } from 'node:fs/promises';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStore } from './store.js';
import { hashPassword } from './auth.js';

/** Explicit local fixtures. Never runs automatically from server startup. */
export async function seedLocalDemo(filename) {
  const absolute = resolve(filename);
  await mkdir(dirname(absolute), { recursive: true });
  const store = createStore(absolute);
  const credentialsPath = join(dirname(absolute), 'demo-credentials.txt');
  let createdCredentials = false;
  let committed = false;
  try {
    if (store.db.prepare('SELECT 1 FROM seed_runs WHERE seed_version=?').get('demo-v1')) {
      return { seeded: false, credentialsPath };
    }
    const nonempty = ['users', 'listings', 'exchanges'].some(table => store.db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n > 0);
    if (nonempty) throw new Error('Demo seeding requires an empty database. Existing accounts and listings were not changed.');
    const users = [
      { email: 'provider@dirtdrop.test', display_name: 'Alex · Demo provider', password: randomBytes(18).toString('base64url') },
      { email: 'recipient@dirtdrop.test', display_name: 'Jordan · Demo recipient', password: randomBytes(18).toString('base64url') },
    ];
    const text = [
      'DirtDrop LOCAL DEMO credentials — keep this file private and out of Git.',
      'These accounts and material listings are fictional. Passwords were generated locally.',
      '',
      ...users.flatMap(user => [user.display_name, `Email: ${user.email}`, `Password: ${user.password}`, '']),
    ].join('\n');
    // Fail before changing accounts if a credentials file already exists or cannot be written.
    await writeFile(credentialsPath, text, { flag: 'wx', mode: 0o600 });
    createdCredentials = true;
    const records = [];
    for (const user of users) records.push({ email: user.email, display_name: user.display_name, password_record: await hashPassword(user.password) });
    const result = store.seedDemo(records);
    committed = result.seeded;
    if (!committed) { await unlink(credentialsPath); createdCredentials = false; }
    return { ...result, credentialsPath };
  } catch (error) {
    if (createdCredentials && !committed) await unlink(credentialsPath).catch(() => {});
    if (error.code === 'EEXIST') throw new Error('A demo-credentials.txt file already exists. Preserve it and use a new empty database directory for fresh fixtures.');
    throw error;
  } finally { store.close(); }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  seedLocalDemo(process.env.DIRTDROP_DB || 'data/dirtdrop-v2.sqlite')
    .then(result => {
      console.log(result.seeded ? 'Created two fictional accounts and five demo listings.' : 'This demo fixture set already exists; no records or passwords were changed.');
      console.log(`Local credentials: ${result.credentialsPath}`);
      console.log('Do not upload the credentials file or include it in screenshots.');
    })
    .catch(error => { console.error(error.message); process.exitCode = 1; });
}
