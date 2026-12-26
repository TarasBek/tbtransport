/* Checks only what changed (node tools/check-changed.mjs) – for work in progress and right before a push.
   Changed = everything that differs from origin/main: commits, open edits, new files. From the imports it finds
   which screens use the changed files, and runs their tests only. The full run happens on GitHub after the push,
   and nothing is published until it is green (.github/workflows/build.yml).
   Prints one line per check; the output of a check is shown only when it fails. «--list» only says what it would run. */
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const NG = path.join(ROOT, 'ng');
const APP = 'ng/src/app/';
const TAIL = 60;
/* screens whose browser tests are not in e2e/<screen>.e2e.ts */
const E2E = { status: ['expenses'], trips: ['expenses'], showcase: ['expenses'], owner: ['cabinet'], loads: ['loads', 'logist'], reset: ['view'], login: [] };
/* files that every screen depends on. provide.ts and the demo data only wire things together: a change there
   means every screen, but another file's change does not spread through them */
const WIRING = /^ng\/src\/app\/(core\/(provide|demo[^/]*)\.ts$|[^/]+$)/;
const EVERYTHING = /^ng\/(src\/[^/]+$|e2e\/bench\.ts$|package(-lock)?\.json$|angular\.json$|tsconfig[^/]*$|tools\/i18n)/;
if (!process.env.CHROME && fs.existsSync('/usr/bin/google-chrome')) process.env.CHROME = '/usr/bin/google-chrome';

const git = (...a) => execFileSync('git', a, { cwd: ROOT, maxBuffer: 1e9 }).toString();
const lines = (s) => s.split('\n').filter(Boolean);
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const base = git('merge-base', process.env.BASE || 'origin/main', 'HEAD').trim();
const changed = [...new Set([
  ...lines(git('-c', 'core.quotepath=off', 'diff', '--name-only', '--no-renames', base)),
  ...lines(git('-c', 'core.quotepath=off', 'ls-files', '--others', '--exclude-standard')),
])];
const exists = (f) => fs.existsSync(path.join(ROOT, f));

/* ---- who imports whom ---- */
const walk = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(d + e.name + '/') : [d + e.name]));
const code = walk(APP).filter((f) => /\.(ts|html)$/.test(f));
const users = new Map();
for (const f of code.filter((x) => x.endsWith('.ts')))
  for (const m of read(f).matchAll(/(?:from|import)\s*['"](\.[^'"]+)['"]/g)) {
    const to = path.posix.join(path.posix.dirname(f), m[1]) + '.ts';
    users.set(to, [...(users.get(to) ?? []), f]);
  }
/* a component's .html and .css belong to its .ts; a service's spec to the service */
const owners = (f) => {
  if (f.endsWith('.ts')) return [f];
  const name = path.posix.basename(f), dir = path.posix.dirname(f) + '/';
  const by = code.filter((c) => c.endsWith('.ts') && read(c).includes('/' + name) && (c.startsWith(dir) || name.endsWith('.css')));
  return by.length ? by : [f.replace(/\.(html|css)$/, '.ts')];
};

/* ---- texts: which files use a key that changed ---- */
function changedKeys() {
  const keys = new Set();
  for (const f of changed.filter((x) => /^ng\/src\/i18n\/.*\.json$/.test(x))) {
    const now = exists(f) ? JSON.parse(read(f)) : {};
    let old = {};
    try { old = JSON.parse(git('show', `${base}:${f}`)); } catch { /* a new file: every key is new */ }
    for (const k of new Set([...Object.keys(now), ...Object.keys(old)])) if (JSON.stringify(now[k]) !== JSON.stringify(old[k])) keys.add(k);
  }
  return [...keys];
}

/* ---- what is touched ---- */
const inNg = changed.filter((f) => f.startsWith('ng/') && !f.endsWith('.md'));
const site = changed.some((f) => /^(www|tests|tools)\/|^package(-lock)?\.json$/.test(f) && f !== 'tools/check-changed.mjs');
const sql = changed.some((f) => f.startsWith('supabase/'));
const everything = inNg.some((f) => EVERYTHING.test(f) || (WIRING.test(f) && !f.endsWith('.spec.ts')));
const keys = changedKeys();
const queue = [...inNg.filter((f) => f.startsWith(APP)).flatMap(owners), ...(keys.length ? code.filter((f) => { const s = read(f); return keys.some((k) => s.includes(k)); }).flatMap(owners) : [])];
const touched = new Set(queue);
while (queue.length) for (const u of users.get(queue.pop()) ?? []) if (!touched.has(u) && !WIRING.test(u)) { touched.add(u); queue.push(u); }
const screens = [...new Set([...touched].map((f) => /^ng\/src\/app\/features\/([^/]+)\//.exec(f)?.[1]).filter(Boolean))].sort();
/* core/ or platform/ code that no screen imports by name still runs under all of them */
const hidden = !screens.length && inNg.some((f) => /^ng\/src\/app\/(core|platform)\//.test(f) && !f.endsWith('.spec.ts'));
const all = everything || hidden;
const testOf = (s) => E2E[s] ?? (exists(`ng/e2e/${s}.e2e.ts`) ? [s] : null);
const noTest = screens.filter((s) => !testOf(s));
const e2eAll = all || noTest.length > 0;
const e2e = e2eAll
  ? fs.readdirSync(path.join(NG, 'e2e')).filter((f) => f.endsWith('.e2e.ts')).map((f) => 'e2e/' + f)
  : [...new Set([...screens.flatMap(testOf).map((n) => `e2e/${n}.e2e.ts`), ...inNg.filter((f) => f.endsWith('.e2e.ts') && exists(f)).map((f) => f.slice(3))])].sort();
const specs = [...touched].filter((f) => f.endsWith('.spec.ts') && exists(f)).map((f) => f.slice(3));

/* ---- run ---- */
const jobs = [[], [], []]; // one group after the other; inside a group at the same time
const add = (group, name, cwd, cmd, ...args) => jobs[group].push({ name, cwd, cmd, args });
if (inNg.length) {
  const mine = inNg.filter(exists).map((f) => f.slice(3));
  const pretty = mine.filter((f) => /^(src|e2e|tools)\/.*\.(ts|html|css|json|mjs)$/.test(f));
  const lint = mine.filter((f) => /^src\/.*\.(ts|html)$/.test(f));
  if (pretty.length) add(0, 'format', NG, 'npx', 'prettier', '--check', ...pretty);
  if (lint.length) add(0, 'lint', NG, 'npx', 'eslint', ...lint);
  add(0, 'types', NG, 'npm', 'run', '-s', 'typecheck');
  add(0, 'structure', NG, 'npm', 'run', '-s', 'check:arch');
  add(0, 'translations', NG, 'npm', 'run', '-s', 'check:i18n');
  add(0, 'unused code', NG, 'npm', 'run', '-s', 'check:unused');
  add(0, 'copied code', NG, 'npm', 'run', '-s', 'check:dupes');
  if (all) add(1, 'unit tests (all)', NG, 'npm', 'test');
  else if (specs.length) add(1, `unit tests (${specs.length} files)`, NG, 'npx', 'ng', 'test', '--watch=false', ...specs.map((s) => '--include=' + s));
  if (e2e.length) {
    add(1, 'demo build', NG, 'npm', 'run', '-s', 'build:demo');
    add(2, `browser: ${e2eAll ? 'all screens' : e2e.map((f) => f.slice(4, -7)).join(', ')}`, NG, 'node', '--test', '--test-concurrency=1', ...e2e);
  }
}
if (site) {
  add(0, 'types of tests', ROOT, 'npm', 'run', '-s', 'typecheck');
  add(2, 'website tests', ROOT, 'npm', 'test');
  add(2, 'pages open', ROOT, 'node', 'tools/smoke.mjs');
} else if (inNg.length || sql) add(0, 'source checks', ROOT, 'npm', 'run', '-s', 'test:unit');

console.log(`${changed.length} changed files${screens.length ? '; screens: ' + screens.join(', ') : ''}${all ? '; shared by every screen' : ''}`);
if (noTest.length) console.log(`no browser test for: ${noTest.join(', ')} – running all`);
if (!jobs.flat().length) console.log('nothing to check here (docs, workflows or Android only)');
if (process.argv.includes('--list')) { for (const j of jobs.flat()) console.log('  ' + j.name); process.exit(0); }

const run = (j) => new Promise((done) => {
  const t = Date.now(), out = [], p = spawn(j.cmd, j.args, { cwd: j.cwd, env: process.env });
  p.stdout.on('data', (d) => out.push(d)); p.stderr.on('data', (d) => out.push(d));
  p.on('error', (e) => { out.push(Buffer.from(String(e))); done(false); });
  p.on('close', (c) => {
    console.log(`${c ? '✗' : '✓'} ${j.name} ${((Date.now() - t) / 1000).toFixed(0)} s`);
    if (c) console.log(lines(Buffer.concat(out).toString()).filter((l) => !/^(ok |\s+(---|\.\.\.|duration_ms|type:))/.test(l)).slice(-TAIL).join('\n'));
    done(!c);
  });
});
for (const group of jobs) {
  /* browser tests one after the other: they are sensitive to a busy computer */
  const ok = group === jobs[2] ? await group.reduce(async (a, j) => { const before = await a; return (await run(j)) && before; }, Promise.resolve(true)) : (await Promise.all(group.map(run))).every(Boolean);
  if (!ok) process.exit(1);
}
