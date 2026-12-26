/* 🅰️ Builds the new app (ng/) and puts it at the root of the website (www/), so tarasbek.github.io/tbtransport/
   and tbtransport.online/app open it – also the Android app, which loads its pages from there.
   The website's own pages (status link for dispatchers, tracking, e-CMR signing, join, privacy, terms …) stay
   next to it. The version (the commit) goes into index.html; a newer version.txt makes the app reload once. */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const NG = path.join(ROOT, 'ng');
const OUT = path.join(NG, 'dist/browser');
const WWW = path.join(ROOT, 'www');
const run = (cmd, cwd) => execSync(cmd, { cwd, stdio: 'inherit' });

if (!fs.existsSync(path.join(NG, 'node_modules'))) run('npm ci --no-audit --no-fund', NG);
run('npm run build', NG);

/* what an earlier build left: hashed files that this build replaces */
for (const f of fs.readdirSync(WWW)) if (/^(main|chunk|polyfills|styles)-[\w-]+\.(js|css)$/.test(f)) fs.rmSync(path.join(WWW, f));
for (const d of ['media', 'lang']) fs.rmSync(path.join(WWW, d), { recursive: true, force: true });
fs.cpSync(OUT, WWW, { recursive: true });

let v = 'dev';
try {
  v = execSync('git rev-parse HEAD', { cwd: ROOT }).toString().trim().slice(0, 8) || 'dev';
} catch {
  /* not a git checkout: the app then never reloads by itself */
}
const index = path.join(WWW, 'index.html');
fs.writeFileSync(index, fs.readFileSync(index, 'utf8').replace('name="tb-version" content="dev"', `name="tb-version" content="${v}"`));
console.log('new app → www/ (version ' + v + ')');
