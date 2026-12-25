/* Structure rules of the new app (CLAUDE.md), checked in CI:
   - features/<x> never imports another feature; lib/ imports only lib/
   - only core/ talks to Supabase, only platform/ talks to Capacitor
   - no import cycles
   - files up to 300 lines, no inline style="…", no text in code (Cyrillic) – texts live in src/i18n
     (a line marked «i18n-ok: why» may keep its letters)
   - every translation key written in code exists in src/i18n/uk.json */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '../src/app');
const UK = JSON.parse(fs.readFileSync(path.join(ROOT, '../i18n/uk.json'), 'utf8'));
const MAX_LINES = 300;
const problems = [];
const files = (dir) =>
  fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const rel = (f) => path.relative(ROOT, f);
const area = (f) =>
  rel(f)
    .split(path.sep)
    .slice(0, rel(f).startsWith('features') ? 2 : 1)
    .join('/');

const all = files(ROOT).filter((f) => /\.(ts|html|css)$/.test(f));
const graph = new Map();
for (const f of all) {
  const src = fs.readFileSync(f, 'utf8'),
    r = rel(f),
    lines = src.split('\n').filter((l) => l.trim()).length;
  if (lines > MAX_LINES) problems.push(`${r}: ${lines} lines (max ${MAX_LINES})`);
  if (f.endsWith('.html') && /\sstyle="/.test(src))
    problems.push(`${r}: inline style – use classes and CSS variables`);
  /* a line may keep its letters when it says why: «i18n-ok: …» (e.g. language names written in their own language) */
  if (
    /\.(ts|html)$/.test(f) &&
    !f.endsWith('.spec.ts') &&
    src.split('\n').some((l) => /[А-ЯҐЄІЇа-яґєії]/.test(l) && !l.includes('i18n-ok'))
  )
    problems.push(`${r}: text in code – move it to src/i18n/uk.json`);
  for (const m of src.matchAll(
    /'([a-z]+(?:\.[A-Za-z0-9/]+)+)'\s*\|\s*t\b|\.t\('([a-z]+(?:\.[A-Za-z0-9/]+)+)'/g,
  )) {
    const k = m[1] ?? m[2];
    if (!(k in UK)) problems.push(`${r}: translation key «${k}» is not in uk.json`);
  }
  if (!f.endsWith('.ts')) continue;
  const deps = [];
  for (const m of src.matchAll(/^import[^'"]*['"]([^'"]+)['"]/gm)) {
    const spec = m[1];
    if (/^@supabase\//.test(spec) && !r.startsWith('core'))
      problems.push(`${r}: only core/ may use Supabase`);
    if (/^@capacitor\//.test(spec) && !r.startsWith('platform'))
      problems.push(`${r}: only platform/ may use Capacitor`);
    if (!spec.startsWith('.')) continue;
    const target = path.resolve(path.dirname(f), spec) + '.ts';
    if (!target.startsWith(ROOT)) continue;
    deps.push(target);
    const from = area(f),
      to = area(target);
    if (from.startsWith('features/') && to.startsWith('features/') && from !== to)
      problems.push(`${r}: a feature imports another feature (${to})`);
    if (from === 'lib' && to !== 'lib') problems.push(`${r}: lib/ may import only lib/`);
  }
  graph.set(f, deps);
}

/* cycles: depth-first search over the imports */
const state = new Map();
function visit(f, stack) {
  if (state.get(f) === 'done') return;
  if (state.get(f) === 'open')
    return problems.push(
      'import cycle: ' + [...stack.slice(stack.indexOf(f)), f].map(rel).join(' → '),
    );
  state.set(f, 'open');
  for (const d of graph.get(f) ?? []) visit(d, [...stack, f]);
  state.set(f, 'done');
}
for (const f of graph.keys()) visit(f, []);

console.log(`architecture: ${all.length} files checked, ${problems.length} problems`);
if (problems.length) {
  console.log(problems.join('\n'));
  process.exit(1);
}
