import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, symlink, rm, realpath } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { resolveInside, collectExportFiles, checkTrackedFiles } from '../scripts/check-project.mjs';

async function fixture(t) {
  const parent = await mkdtemp(join(tmpdir(), 'dirtdrop-project-check-'));
  t.after(() => rm(parent, { recursive: true, force: true }));
  const root = join(parent, 'project');
  await mkdir(root);
  return { root: await realpath(root), parent: await realpath(parent) };
}

test('local references allow parent navigation inside the project and reject traversal, absolute paths and sibling-prefix escapes', async t => {
  const { root, parent } = await fixture(t);
  await mkdir(join(root, 'nested'));
  await writeFile(join(root, 'kept.md'), 'Reviewed source.');
  await mkdir(join(parent, 'project-private'));
  await writeFile(join(parent, 'project-private', 'private.txt'), 'Synthetic private fixture.');
  assert.equal(await resolveInside(root, join(root, 'nested'), '../kept.md'), join(root, 'kept.md'));
  await assert.rejects(resolveInside(root, root, '../project-private/private.txt'), /leaves the project/);
  await assert.rejects(resolveInside(root, root, join(root, 'kept.md')), /relative target/);
  await assert.rejects(resolveInside(root, root, '..\\project-private\\private.txt'), /relative target/);
});

test('an outward symlink cannot satisfy a project link or enter an export', { skip: process.platform === 'win32' }, async t => {
  const { root, parent } = await fixture(t);
  await writeFile(join(parent, 'outside.txt'), 'Synthetic private fixture.');
  await symlink(join(parent, 'outside.txt'), join(root, 'linked.txt'));
  await assert.rejects(resolveInside(root, root, 'linked.txt'), /Symlink leaves the project/);
  await assert.rejects(collectExportFiles(root), /Export contains a symlink/);
});

test('export inventory excludes runtime data, credentials, backups and dependencies while preserving synthetic test source', async t => {
  const { root } = await fixture(t);
  for (const directory of ['data', 'node_modules', 'tests', 'docs']) await mkdir(join(root, directory));
  for (const [path, content] of [
    ['data/private.sqlite', 'Synthetic database fixture.'],
    ['data/demo-credentials.txt', 'Synthetic generated credential fixture.'],
    ['node_modules/ignored.js', 'Dependency fixture.'],
    ['.env.local', 'TOKEN=synthetic'],
    ['copied.sqlite.bak', 'Synthetic backup fixture.'],
    ['demo-credentials.txt', 'Synthetic credentials.'],
    ['tests/fixture.test.js', "const password = 'Synthetic test fixture passphrase';"],
    ['docs/review.md', 'Review actual evidence.'],
  ]) await writeFile(join(root, path), content);
  // If the walker entered data, this link would fail its symlink rule.
  if (process.platform !== 'win32') await symlink(join(root, 'tests'), join(root, 'data', 'not-traversed'));
  const result = await collectExportFiles(root);
  assert.deepEqual(result.files, ['docs/review.md', 'tests/fixture.test.js']);
  assert.deepEqual(result.excluded.map(item => item.path).sort(), ['.env.local', 'copied.sqlite.bak', 'data', 'demo-credentials.txt', 'node_modules']);
});

test('Git tracking is not assessed for an enclosing repository and never invokes its ls-files', async t => {
  const { root, parent } = await fixture(t);
  const calls = [];
  const result = await checkTrackedFiles(root, async args => {
    calls.push(args);
    assert.deepEqual(args, ['-C', root, 'rev-parse', '--show-toplevel']);
    return parent + '\n';
  });
  assert.equal(result.status, 'not-assessed');
  assert.equal(calls.length, 1);
});

test('Git tracking flags private paths even when ignored and accepts synthetic test fixtures without scanning their passwords', async t => {
  const { root } = await fixture(t);
  await mkdir(join(root, 'tests'));
  await writeFile(join(root, 'tests', 'fixture.test.js'), "const password = 'Synthetic test fixture passphrase';");
  let tracked = 'tests/fixture.test.js\0data/demo-credentials.txt\0.env.local/token\0copy.sqlite-wal\0';
  const git = async args => {
    if (args.at(-1) === '--show-toplevel') return root + '\n';
    assert.deepEqual(args, ['-C', root, 'ls-files', '-z', '--cached']);
    return tracked;
  };
  const unsafe = await checkTrackedFiles(root, git);
  assert.equal(unsafe.status, 'fail');
  assert.equal(unsafe.findings.length, 3);
  assert.ok(unsafe.findings.every(finding => !finding.includes('fixture.test.js')));
  tracked = 'tests/fixture.test.js\0';
  assert.equal((await checkTrackedFiles(root, git)).status, 'pass');
  tracked = '../outside.txt\0';
  assert.match((await checkTrackedFiles(root, git)).findings[0], /Invalid tracked path/);
});
