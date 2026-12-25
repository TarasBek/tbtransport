/* Which top-level names a part of a file needs from the rest and gives to the rest – used to cut big files into modules.
   node tools/deps.mjs shim/index.js 1422 1672   (line numbers, inclusive) */
import fs from 'node:fs';
import * as acorn from 'acorn';
import * as walk from 'acorn-walk';

export function analyse(file, a, b) {
  const src = fs.readFileSync(file, 'utf8');
  const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
  const top = new Map(); // name -> line
  const declOf = (n, line) => { top.set(n, line); };
  const names = (p, out = []) => { if (!p) return out; if (p.type === 'Identifier') out.push(p.name); else if (p.type === 'ObjectPattern') p.properties.forEach((q) => names(q.value || q.argument, out)); else if (p.type === 'ArrayPattern') p.elements.forEach((q) => names(q, out)); else if (p.type === 'RestElement') names(p.argument, out); else if (p.type === 'AssignmentPattern') names(p.left, out); return out; };
  for (const n of ast.body) {
    const d = n.type === 'ExportNamedDeclaration' ? n.declaration : n; if (!d) continue;
    if (d.type === 'FunctionDeclaration' || d.type === 'ClassDeclaration') declOf(d.id.name, d.loc.start.line);
    else if (d.type === 'VariableDeclaration') d.declarations.forEach((v) => names(v.id).forEach((x) => declOf(x, d.loc.start.line)));
    else if (d.type === 'ImportDeclaration') d.specifiers.forEach((s) => declOf(s.local.name, d.loc.start.line));
  }
  const inR = (l) => l >= a && l <= b;
  const usedIn = new Set(), usedOut = new Set(), assignedIn = new Set(), assignedOut = new Set();
  walk.fullAncestor(ast, (node, st, anc) => {
    if (node.type !== 'Identifier' || !top.has(node.name)) return;
    const p = anc[anc.length - 2];
    if (p && ((p.type === 'MemberExpression' && p.property === node && !p.computed) || (p.type === 'Property' && p.key === node && !p.computed && !p.shorthand) || (p.type === 'MethodDefinition' && p.key === node))) return;
    if (p && (p.type === 'FunctionDeclaration' || p.type === 'VariableDeclarator') && p.id === node) return;
    const assign = p && ((p.type === 'AssignmentExpression' && p.left === node) || p.type === 'UpdateExpression');
    const l = node.loc.start.line;
    if (inR(l)) { usedIn.add(node.name); if (assign) assignedIn.add(node.name); } else { usedOut.add(node.name); if (assign) assignedOut.add(node.name); }
  });
  const declIn = [...top].filter(([, l]) => inR(l)).map(([n]) => n);
  const needs = [...usedIn].filter((n) => !inR(top.get(n))).sort();
  const gives = declIn.filter((n) => usedOut.has(n)).sort();
  return { declIn, needs, gives, assignedFromInside: needs.filter((n) => assignedIn.has(n)), assignedFromOutside: gives.filter((n) => assignedOut.has(n)) };
}
if (process.argv[1] && process.argv[1].endsWith('deps.mjs')) {
  const [f, a, b] = process.argv.slice(2); const r = analyse(f, +a, +b);
  console.log('needs  :', r.needs.join(', ')); console.log('gives  :', r.gives.join(', '));
  if (r.assignedFromInside.length) console.log('⚠ assigns outside names:', r.assignedFromInside.join(', '));
  if (r.assignedFromOutside.length) console.log('⚠ its names are assigned outside:', r.assignedFromOutside.join(', '));
}
