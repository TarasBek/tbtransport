/* Translations of the new app.
   Source: src/i18n/uk.json (key → Ukrainian text). The other 7 languages come from the old app's dictionaries
   (src/i18n/old/<lang>.json, Ukrainian text → translation; kept from the old app), so words translated once are reused; texts the old
   app never had go to src/i18n/manual/<lang>.json. Output: public/lang/<lang>.json (made on every build).
   node tools/i18n.mjs          → writes the files
   node tools/i18n.mjs --check  → also fails when a key has no translation in some language (CI) */
import fs from 'node:fs';
import path from 'node:path';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const SRC = path.join(HERE, '../src/i18n');
const OLD = path.join(HERE, '../src/i18n/old');
const OUT = path.join(HERE, '../public/lang');
const LANGS = ['en', 'de', 'fr', 'pl', 'es', 'cs', 'sk'];
const read = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {});

/* the old dictionaries keep emoji and punctuation outside the words: «⛽ Дизель» is found as «Дизель» */
const CORE = /^([^\p{L}\d«"(„]*)([\s\S]*?)([^\p{L}\d.!?…)»"%]*)$/u;
function fromOld(dict, text) {
  if (dict[text] !== undefined) return dict[text];
  const m = CORE.exec(text);
  return m && dict[m[2]] !== undefined ? m[1] + dict[m[2]] + m[3] : undefined;
}

const CYR = /[А-ЯҐЄІЇа-яґєії]/;
const uk = read(path.join(SRC, 'uk.json'));
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'uk.json'), JSON.stringify(uk));
const missing = [];
for (const lang of LANGS) {
  const manual = read(path.join(SRC, 'manual', lang + '.json'));
  const old = read(path.join(OLD, lang + '.json'));
  const out = {};
  for (const [k, text] of Object.entries(uk)) {
    const v =
      manual[k] ??
      fromOld(old, text) ??
      (CYR.test(text) ? undefined : text); /* «Karte», «Email» stay as they are */
    if (v === undefined) missing.push(`${lang}: ${k} («${text}»)`);
    else out[k] = v;
  }
  for (const k of Object.keys(manual))
    if (!(k in uk)) missing.push(`${lang}: ${k} is in manual/${lang}.json but not in uk.json`);
  fs.writeFileSync(path.join(OUT, lang + '.json'), JSON.stringify(out));
}
console.log(`i18n: ${Object.keys(uk).length} keys × 8 languages, missing ${missing.length}`);
if (missing.length && process.argv.includes('--check')) {
  console.log(missing.join('\n'));
  process.exit(1);
}
