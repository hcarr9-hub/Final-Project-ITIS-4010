import { readFile, readdir, realpath, stat, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execute = promisify(execFile);
const PROJECT_ROOT = fileURLToPath(new URL('../', import.meta.url));
const OMIT_DIRECTORIES = new Set(['.git', 'node_modules', 'data', 'artifacts', 'playwright-report', 'test-results', '__pycache__']);
const REQUIRED_FILES = [
  'package.json', '.nvmrc', '.gitignore', '.gitattributes', '.github/workflows/ci.yml', 'README.md', 'AGENTS.md',
  'PHASE-05-START-HERE.md', 'SUBMISSION-CHECKLIST.md', 'docs/submission-audit.md',
  'docs/copilot-review-phase-05.md', 'docs/review-log.md', 'docs/browser-acceptance-results.md',
  'docs/engineering-reflection-worksheet.md', 'docs/github-submission.md', 'docs/phase-05-worklog.md', 'docs/phase-05-ai-prompts.md',
  'planning.md', 'requirements.md', 'architecture.md', 'design.md', 'security.md', 'testing.md',
  'THIRD_PARTY_NOTICES.md', 'docs/traceability.md', 'docs/leaflet-provenance.json', 'screenshots/README.md',
  'src/server.js', 'src/store.js', 'src/auth.js', 'src/validation.js', 'src/errors.js', 'src/areas.js',
  'src/distance.js', 'src/exchanges.js', 'src/exchange-validation.js', 'src/seed.js', 'src/migrations/001_initial.sql',
  'public/index.html', 'public/styles.css', 'public/terrain.svg', 'public/app.js', 'public/api.js', 'public/ui.js',
  'public/exchanges-ui.js', 'public/map.js', 'public/map.css', 'public/map-data.js', 'public/map-loader.js',
  'scripts/check-project.mjs', 'scripts/benchmark.mjs',
];

function within(root, target) {
  const path = relative(root, target);
  return path === '' || (path !== '..' && !path.startsWith('..' + sep) && !isAbsolute(path));
}

function portablePath(path) {
  if (typeof path !== 'string' || !path || /[\\\x00-\x1f\x7f]/.test(path) || isAbsolute(path) || /^[A-Za-z]:/.test(path)) {
    throw new Error('Expected a portable relative path.');
  }
  const parts = path.split('/');
  if (parts.some(part => part === '..' || part === '.' || part === '')) throw new Error('Non-canonical relative path: ' + path);
  return parts;
}

/** Resolve a real local target, rejecting traversal and symlinks that leave root. */
export async function resolveInside(root, fromDirectory, path) {
  if (typeof path !== 'string' || !path || /[\\\x00-\x1f\x7f]/.test(path) || isAbsolute(path) || /^[A-Za-z]:/.test(path)) {
    throw new Error('Expected a local relative target.');
  }
  const canonicalRoot = await realpath(root);
  const source = await realpath(fromDirectory);
  const target = resolve(source, path);
  if (!within(canonicalRoot, source) || !within(canonicalRoot, target)) throw new Error('Target leaves the project: ' + path);
  const canonicalTarget = await realpath(target);
  if (!within(canonicalRoot, canonicalTarget)) throw new Error('Symlink leaves the project: ' + path);
  return canonicalTarget;
}

/** Filename rules cover known runtime/private artifacts, not arbitrary embedded secrets. */
export function exportExclusion(path) {
  const parts = portablePath(path);
  if (parts.some(part => OMIT_DIRECTORIES.has(part))) return 'runtime, dependency or generated directory';
  for (const name of parts) {
    if (/^\.env(?:\.|$)/i.test(name) || /^(?:demo-credentials\.txt|\.npmrc|\.netrc|\.pypirc|id_rsa|id_ed25519)$/i.test(name)) {
      return 'environment or credential file';
    }
    if (/\.(?:sqlite(?:3)?|db)(?:$|[.-])/i.test(name) || /\.(?:pem|key|log)$/i.test(name)) return 'database, private key or runtime log';
    if (/\.(?:zip|tgz|tar|tar\.gz|bak|backup)$/i.test(name) || name === '.DS_Store') return 'archive, backup or system artifact';
  }
  return null;
}

/** Inventory only; never open runtime directories or follow export symlinks. */
export async function collectExportFiles(root) {
  const files = [], excluded = [];
  async function visit(directory, prefix = '') {
    const entries = (await readdir(directory, { withFileTypes: true })).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
    for (const entry of entries) {
      const path = prefix ? prefix + '/' + entry.name : entry.name;
      const reason = exportExclusion(path);
      if (reason) { excluded.push({ path, reason }); continue; }
      if (entry.isSymbolicLink()) throw new Error('Export contains a symlink; replace it with a reviewed regular file: ' + path);
      if (entry.isDirectory()) await visit(resolve(directory, entry.name), path);
      else if (entry.isFile()) files.push(path);
      else throw new Error('Export contains a non-regular filesystem entry: ' + path);
    }
  }
  await visit(await realpath(root));
  return { files: files.sort(), excluded };
}

async function runGit(args) {
  return (await execute('git', args, { encoding: 'utf8', timeout: 5000, maxBuffer: 16 * 1024 * 1024 })).stdout;
}

/** Never inspect an enclosing workspace's tracked files as if they were this project. */
export async function checkTrackedFiles(root, git = runGit) {
  const canonicalRoot = await realpath(root);
  let top;
  try {
    top = await realpath((await git(['-C', canonicalRoot, 'rev-parse', '--show-toplevel'])).trim());
  } catch {
    return { status: 'not-assessed', message: 'Git tracking not assessed: this folder is not a readable Git repository, or Git is unavailable.' };
  }
  if (top !== canonicalRoot) return { status: 'not-assessed', message: 'Git tracking not assessed: the Git top-level is not this DirtDrop folder.' };
  const tracked = [...new Set((await git(['-C', canonicalRoot, 'ls-files', '-z', '--cached'])).split('\0').filter(Boolean))];
  const findings = [];
  for (const path of tracked) {
    try {
      const reason = exportExclusion(path);
      if (reason) findings.push(path + ' (' + reason + ')');
    } catch { findings.push('Invalid tracked path: ' + JSON.stringify(path)); }
  }
  return {
    status: findings.length ? 'fail' : 'pass', findings,
    message: findings.length ? 'Tracked private/runtime/generated paths found.' : 'No known excluded paths in ' + tracked.length + ' tracked filenames. Contents and Git history are not secret-scanned.',
  };
}

function markdownText(source) {
  let fence = null;
  return source.split(/\r?\n/).map(line => {
    const marker = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (marker) {
      if (!fence) fence = marker;
      else if (marker[0] === fence[0] && marker.length >= fence.length) fence = null;
      return '';
    }
    return fence ? '' : line.replace(/(`+)[^`]*?\1/g, '');
  }).join('\n');
}

function localReference(reference) {
  const raw = reference.trim().replace(/^<|>$/g, '');
  if (!raw || raw.startsWith('#') || raw.startsWith('//') || /^[A-Za-z][A-Za-z\d+.-]*:/.test(raw)) return null;
  const path = raw.split(/[?#]/, 1)[0];
  return path ? decodeURIComponent(path) : null;
}

function markdownReferences(source) {
  const text = markdownText(source);
  const result = [];
  for (const match of text.matchAll(/!?\[[^\]\n]*\]\(\s*(<[^>\n]+>|[^\s)]+)(?:\s+["'][^\n]*?["'])?\s*\)/g)) result.push(match[1]);
  for (const match of text.matchAll(/^ {0,3}\[[^\]\n]+\]:\s*(<[^>\n]+>|\S+)/gm)) result.push(match[1]);
  return result;
}

async function checkReferences(root, files, errors) {
  const exported = new Set(files);
  let count = 0;
  for (const file of files.filter(path => path.endsWith('.md'))) {
    const source = await readFile(resolve(root, file), 'utf8');
    if (source.includes('{{TEST_COUNT}}')) errors.push(file + ': unresolved test-count placeholder');
    for (const reference of markdownReferences(source)) {
      try {
        const path = localReference(reference);
        if (path === null) continue;
        const target = await resolveInside(root, path.startsWith('/') ? root : dirname(resolve(root, file)), path.replace(/^\//, ''));
        const targetRelative = relative(root, target).split(sep).join('/');
        if ((await stat(target)).isFile() && !exported.has(targetRelative)) throw new Error('target is excluded from the export');
        if ((await stat(target)).isDirectory() && !files.some(item => item.startsWith(targetRelative ? targetRelative + '/' : ''))) {
          throw new Error('directory has no exported files');
        }
        count++;
      } catch (error) { errors.push(file + ': ' + reference + ' — ' + error.message); }
    }
  }
  return count;
}

async function checkFrontend(root, files, errors) {
  const publicRoot = resolve(root, 'public');
  const exported = new Set(files);
  const server = await readFile(resolve(root, 'src/server.js'), 'utf8');
  const block = /const STATIC_FILES = new Map\(\[([\s\S]*?)\]\);/.exec(server)?.[1];
  if (!block) throw new Error('Cannot read the explicit STATIC_FILES map in src/server.js; update the checker for the changed declaration.');
  const routes = new Map();
  for (const match of block.matchAll(/\[\s*(['"])([^'"]+)\1\s*,\s*\[\s*(['"])([^'"]+)\3\s*,/g)) routes.set(match[2], match[4]);
  if (!routes.has('/')) throw new Error('Static allowlist has no root HTML route.');
  for (const [url, file] of routes) {
    try {
      const target = await resolveInside(publicRoot, publicRoot, file);
      if (!(await stat(target)).isFile()) throw new Error('not a regular file');
      if (!exported.has('public/' + file)) throw new Error('static asset is excluded from the export');
    } catch (error) { errors.push('Static route ' + url + ': ' + error.message); }
  }
  let count = 0;
  for (const file of files.filter(path => path.startsWith('public/') && /\.(?:html|css|js)$/.test(path))) {
    if (file.startsWith('public/vendor/') && file.endsWith('.js')) continue;
    const source = await readFile(resolve(root, file), 'utf8');
    const references = [];
    if (file.endsWith('.html')) {
      for (const match of source.matchAll(/\b(?:src|href)\s*=\s*(['"])(.*?)\1/g)) references.push(match[2]);
    } else if (file.endsWith('.css')) {
      for (const match of source.matchAll(/url\(\s*(['"]?)(.*?)\1\s*\)/g)) references.push(match[2]);
    } else {
      for (const match of source.matchAll(/\b(?:import|export)\s+[^;'"`]*?\s+from\s*(['"])([^'"]+)\1|\bimport\s*(?:\(\s*)?(['"])([^'"]+)\3/g)) {
        const reference = match[2] ?? match[4];
        if (!reference.startsWith('.') && !reference.startsWith('/')) errors.push(file + ': browser module must use a local relative or root path: ' + reference);
        else references.push(reference);
      }
    }
    for (const reference of references) {
      try {
        const path = localReference(reference);
        if (path === null) continue;
        const target = await resolveInside(publicRoot, path.startsWith('/') ? publicRoot : dirname(resolve(root, file)), path.replace(/^\//, ''));
        if (!(await stat(target)).isFile()) throw new Error('not a regular asset file');
        const url = '/' + relative(publicRoot, target).split(sep).join('/');
        if (routes.get(url) !== url.slice(1)) throw new Error('asset has no matching static route: ' + url);
        count++;
      } catch (error) { errors.push(file + ': ' + reference + ' — ' + error.message); }
    }
  }
  return { references: count, routes: routes.size };
}

async function checkLeaflet(root, files, errors) {
  const manifest = JSON.parse(await readFile(resolve(root, 'docs/leaflet-provenance.json'), 'utf8'));
  if (manifest.name !== 'Leaflet' || manifest.version !== '1.9.4' || manifest.license !== 'BSD-2-Clause' || !Array.isArray(manifest.files) || !manifest.files.length) {
    throw new Error('Expected the pinned Leaflet 1.9.4 BSD-2-Clause provenance manifest.');
  }
  const listed = new Set();
  for (const entry of manifest.files) {
    try {
      portablePath(entry.path);
      if (!entry.path.startsWith('public/vendor/leaflet/') || listed.has(entry.path)) throw new Error('unexpected or duplicate vendor path');
      listed.add(entry.path);
      if (!Number.isSafeInteger(entry.bytes) || entry.bytes < 1 || !/^[a-f0-9]{64}$/.test(entry.sha256)) throw new Error('invalid size or SHA-256 metadata');
      const bytes = await readFile(await resolveInside(root, root, entry.path));
      if (bytes.length !== entry.bytes || createHash('sha256').update(bytes).digest('hex') !== entry.sha256) throw new Error('vendored size or SHA-256 differs from provenance');
    } catch (error) { errors.push(String(entry.path) + ': ' + error.message); }
  }
  for (const path of files.filter(file => file.startsWith('public/vendor/leaflet/'))) if (!listed.has(path)) errors.push('Vendor file missing from provenance: ' + path);
  for (const path of ['leaflet.js', 'leaflet.js.map', 'leaflet.css', 'LICENSE', 'images/layers.png', 'images/layers-2x.png', 'images/marker-icon.png', 'images/marker-icon-2x.png', 'images/marker-shadow.png']) {
    if (!listed.has('public/vendor/leaflet/' + path)) errors.push('Required Leaflet asset missing from provenance: ' + path);
  }
  return listed.size;
}

export async function checkProject(root = PROJECT_ROOT) {
  root = await realpath(root);
  const results = [];
  async function run(name, operation) {
    const errors = [];
    let detail;
    try { detail = await operation(errors); } catch (error) { errors.push(error.message); }
    results.push({ name, passed: errors.length === 0, errors, detail });
  }
  let inventory;
  await run('Export inventory', async () => {
    inventory = await collectExportFiles(root);
    return inventory.files.length + ' regular files; ' + inventory.excluded.length + ' excluded paths (not traversed).';
  });
  if (inventory) {
    const { files } = inventory;
    await run('Required project files', async errors => {
      for (const path of REQUIRED_FILES) if (!files.includes(path)) errors.push('Missing required file: ' + path);
      if (!files.some(path => path.startsWith('tests/') && path.endsWith('.test.js'))) errors.push('No automated tests found.');
      return REQUIRED_FILES.length + ' required paths checked; screenshot guide presence does not prove screenshots exist.';
    });
    await run('Local Markdown links and final count placeholders', async errors => (await checkReferences(root, files, errors)) + ' local links resolved (anchors and external URLs not checked).');
    await run('Browser imports, assets and static routes', async errors => {
      const result = await checkFrontend(root, files, errors);
      return result.references + ' literal local references; ' + result.routes + ' static routes. This is not browser execution.';
    });
    await run('Vendored Leaflet integrity', async errors => (await checkLeaflet(root, files, errors)) + ' files checked against bundled provenance; no network fetch.' );
  }
  let tracking;
  await run('Tracked private/runtime paths', async errors => {
    tracking = await checkTrackedFiles(root);
    errors.push(...(tracking.findings ?? []));
    return tracking.message;
  });
  return {
    passed: results.every(result => result.passed), results, inventory, tracking,
    academicReadiness: 'NOT ASSESSED: real prompt screenshots, actual second-model/Copilot evidence, browser acceptance, personal reflection and public repository access require human verification.',
  };
}

async function main(args) {
  if (args.length && !(args.length === 2 && args[0] === '--export-manifest')) {
    console.error('Usage: node scripts/check-project.mjs [--export-manifest <path-outside-project.json>]');
    process.exitCode = 2;
    return;
  }
  const root = await realpath(PROJECT_ROOT);
  const manifestPath = args.length ? resolve(args[1]) : null;
  if (manifestPath && within(root, resolve(await realpath(dirname(manifestPath)), manifestPath.split(sep).at(-1)))) {
    throw new Error('Write the export manifest outside DirtDrop, so it cannot include itself. Its parent directory must already exist.');
  }
  const result = await checkProject(root);
  console.log('DirtDrop project integrity — ' + process.version);
  for (const item of result.results) {
    const label = item.name === 'Tracked private/runtime paths' && result.tracking?.status === 'not-assessed' ? 'INFO' : item.passed ? 'PASS' : 'FAIL';
    console.log(label + ' ' + item.name + (item.detail ? ': ' + item.detail : ''));
    for (const error of item.errors) console.log('  ' + error);
  }
  for (const entry of result.inventory?.excluded ?? []) console.log('OMIT ' + entry.path + ' (' + entry.reason + ')');
  console.log(result.academicReadiness);
  console.log('Project integrity: ' + (result.passed ? 'PASS' : 'FAIL') + '. This result does not certify academic submission readiness.');
  if (manifestPath && result.passed) {
    await writeFile(manifestPath, JSON.stringify({
      schema: 1, project: 'DirtDrop', integrity: 'pass', academic_readiness: 'not-assessed',
      files: result.inventory.files, excluded: result.inventory.excluded,
      limits: 'Known-path exclusion only. Review files for private information before publication; this is not a content or Git-history secret scan.',
    }, null, 2) + '\n', { flag: 'wx' });
    console.log('Export manifest written: ' + manifestPath);
  }
  if (!result.passed) {
    if (manifestPath) console.error('No export manifest written because project integrity failed.');
    process.exitCode = 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch(error => { console.error('Project check failed: ' + error.message); process.exitCode = 1; });
}
