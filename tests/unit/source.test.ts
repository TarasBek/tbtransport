/* Checks on the source itself – mistakes that a browser test only finds by luck. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const read = (f: string): string => fs.readFileSync(path.join(ROOT, f), 'utf8');
const SRC = ['shim/index.js', 'shim/market.js', ...fs.readdirSync(path.join(ROOT, 'www')).filter((f) => f.endsWith('.html')).map((f) => 'www/' + f)];

/* the classic TomTom Routing API rejects any other name with HTTP 400 (a «fast» once cost us all kilometres and tolls) */
test('TomTom calculateRoute only gets route types it knows', () => {
  const OK = new Set(['fastest', 'shortest', 'short', 'eco', 'thrilling']);
  for (const f of ['shim/index.js', 'www/track.html']) {
    const s = read(f);
    for (const m of s.matchAll(/calculateRoute[^\n]{0,400}?routeType[=:]\s*'?([a-z]+)/g)) assert.ok(OK.has(m[1]), `${f}: routeType ${m[1]}`);
    for (const m of s.matchAll(/routeType=([a-z]+)/g)) assert.ok(OK.has(m[1]), `${f}: routeType=${m[1]}`);
  }
});

/* PL/pgSQL: a variable with the name of a column of a table the function writes makes every call fail («column reference is ambiguous») */
test('SQL functions do not declare variables named like columns they update', () => {
  const sql = read('supabase/market.sql'), cols: Record<string, Set<string>> = {};
  for (const m of sql.matchAll(/alter table public\.(\w+) add column if not exists (\w+)/g)) (cols[m[1]] = cols[m[1]] || new Set()).add(m[2]);
  for (const m of sql.matchAll(/create table if not exists public\.(\w+) \(([\s\S]*?)\);/g)) for (const c of m[2].matchAll(/(?:^|,)\s*(\w+)\s+(?:text|uuid|int|integer|bigint|smallint|numeric|real|double|boolean|jsonb?|date|timestamptz|bigserial|serial)\b/gm)) (cols[m[1]] = cols[m[1]] || new Set()).add(c[1]);
  for (const f of sql.matchAll(/create or replace function public\.(\w+)\([\s\S]*?\$\$([\s\S]*?)\$\$;/g)) {
    const body = f[2], dec = /declare([\s\S]*?)begin/.exec(body); if (!dec) continue;
    const vars = [...dec[1].matchAll(/(?:^|;)\s*(\w+)\s+(?:text|uuid|int|integer|numeric|boolean|jsonb?|date|timestamptz|double|bigint|tb_\w+)/g)].map((x) => x[1]);
    for (const t of body.matchAll(/update (?:public\.)?(\w+) set/g)) for (const v of vars) assert.ok(!(cols[t[1]] && cols[t[1]].has(v)), `${f[1]}: variable «${v}» is also a column of ${t[1]}`);
  }
});

test('the redirect from the old address keeps the app and the e-mail links, moves signed-in browsers with their sign-in', () => {
  const src = read('www/moved.js');
  interface Case { signed?: boolean; app?: boolean; host?: string; page?: string; search?: string; hash?: string; ua?: string }
  const run = (o: Case): string | null => { let to: string | null = null; const L = { _: (o.signed ? { 'sb-x-auth-token': '1' } : {}) as Record<string, string>, getItem(k: string) { return this._[k] ?? null; }, key(i: number) { return Object.keys(this._)[i]; }, get length() { return Object.keys(this._).length; } };
    const w: { top?: unknown; Capacitor?: object } = {}; w.top = w; if (o.app) w.Capacitor = {};
    vm.runInNewContext(src, { location: { hostname: o.host || 'tarasbek.github.io', pathname: '/tbtransport/' + (o.page || ''), search: o.search || '', hash: o.hash || '', replace: (u: string) => { to = u; } }, window: w, localStorage: L, navigator: { userAgent: o.ua || 'Chrome' }, URLSearchParams });
    return to; };
  assert.equal(run({ signed: true }), 'https://tbtransport.online/app/index.html?from=old');
  assert.equal(run({}), 'https://tbtransport.online/');
  assert.equal(run({ search: '?app=1' }), 'https://tbtransport.online/app/index.html?from=old');
  assert.equal(run({ signed: true, hash: '#access_token=x' }), null, 'Google sign-in stays');
  assert.equal(run({ signed: true, app: true }), null, 'the Android app is never sent away');
  assert.equal(run({ signed: true, ua: 'Mozilla/5.0 (Linux; Android 14; wv) Chrome' }), null);
  assert.equal(run({ signed: true, host: 'tbtransport.online' }), null);
});

test('every page script parses', () => {
  for (const f of SRC.filter((x) => x.endsWith('.html'))) {
    const s = read(f);
    for (const m of s.matchAll(/<script(?![^>]*\b(?:src=|type="application\/json"))[^>]*>([\s\S]*?)<\/script>/g)) assert.doesNotThrow(() => new vm.Script(m[1]), f);
  }
});

/* every database call in the app names a function that exists, with parameter names it has (a typo = «function not found» for users) */
test('database calls match the SQL functions: names and parameter names', () => {
  const sql = fs.readdirSync(path.join(ROOT, 'supabase')).filter((f) => f.endsWith('.sql')).map((f) => read('supabase/' + f)).join('\n');
  const fns: Record<string, string[][]> = {};
  for (const m of sql.matchAll(/create or replace function public\.(\w+)\(([^)]*)\)/g)) (fns[m[1]] = fns[m[1]] || []).push(m[2].split(',').map((p) => p.trim().split(/\s+/)[0]).filter(Boolean));
  const files = ['shim/market.js', ...fs.readdirSync(path.join(ROOT, 'shim/app')).map((f) => 'shim/app/' + f), ...fs.readdirSync(path.join(ROOT, 'shim/market')).map((f) => 'shim/market/' + f), 'shim/ui/Chat.tsx'];
  const bad: string[] = [];
  for (const f of files) {
    const s = read(f);
    for (const m of s.matchAll(/(?:rpc|act|sb\.rpc|nativeRpc)\(\s*'(tb_\w+|get_\w+|new_\w+|is_app_admin)'\s*(?:,\s*\{([^{}]*)\})?/g)) {
      const name = m[1], sigs = fns[name];
      if (!sigs) { bad.push(`${f}: ${name} – no such function`); continue; }
      const keys = [...(m[2] || '').matchAll(/(?:^|,)\s*(p_?\w*|t)\s*:/g)].map((x) => x[1]);
      if (keys.length && !sigs.some((sig) => keys.every((k) => sig.includes(k)))) bad.push(`${f}: ${name}(${keys.join(', ')}) – SQL has (${sigs.map((s2) => s2.join(', ')).join(' | ')})`);
    }
  }
  assert.deepEqual(bad, []);
});

/* page scripts run in strict mode: assigning a name that was never declared would throw there */
test('page scripts never assign undeclared names', async () => {
  const acorn = await import('acorn'), walk = await import('acorn-walk');
  for (const f of fs.readdirSync(path.join(ROOT, 'shim/pages')).filter((x) => x.endsWith('.js'))) {
    const ast = acorn.parse(read('shim/pages/' + f), { ecmaVersion: 'latest', sourceType: 'module', locations: true }), decl = new Set<string>(), bad: string[] = [];
    type N = any; // acorn's node union is too wide for these quick shape checks; the test only reads a few fields
    const pat = (p: N): void => { if (!p) return; if (p.type === 'Identifier') decl.add(p.name); else if (p.type === 'ObjectPattern') p.properties.forEach((q: N) => pat(q.value || q.argument)); else if (p.type === 'ArrayPattern') p.elements.forEach(pat); else if (p.type === 'AssignmentPattern') pat(p.left); else if (p.type === 'RestElement') pat(p.argument); };
    walk.full(ast, (n: N) => { if (n.type === 'VariableDeclarator') pat(n.id); if (/Function/.test(n.type)) { if (n.id) decl.add(n.id.name); n.params.forEach(pat); } if (n.type === 'CatchClause') pat(n.param); if (n.type === 'ImportSpecifier' || n.type === 'ImportDefaultSpecifier') decl.add(n.local.name); });
    walk.full(ast, (n: N) => { const t = n.type === 'AssignmentExpression' ? n.left : n.type === 'UpdateExpression' ? n.argument : null; if (t && t.type === 'Identifier' && !decl.has(t.name)) bad.push(t.name + ':' + t.loc.start.line); });
    assert.deepEqual(bad, [], f);
  }
});
