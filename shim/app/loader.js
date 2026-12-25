/* loader – cut out of shim/index.js; shared names come in through the imports below */
import { HOOKS, USER, sb } from './core.js';
import { OFF, isNetErr } from './data.js';
import { ownerCheck } from './picker.js';

/* ---------------- loader: any data request (Supabase, TomTom …) ---------------- */
let LOADN = 0, loadT = null, pillT = null;
function loadUI(on) {
  let bar = document.getElementById('tbx-load'), pill = document.getElementById('tbx-loadpill');
  if (!bar && document.body) {
    bar = document.createElement('div'); bar.id = 'tbx-load'; document.body.appendChild(bar);
    pill = document.createElement('div'); pill.id = 'tbx-loadpill'; pill.textContent = 'Завантажую дані…'; document.body.appendChild(pill);
  }
  if (!bar) return;
  clearTimeout(loadT); clearTimeout(pillT);
  if (on) {
    loadT = setTimeout(() => bar.classList.add('on'), 250);          /* quick answers: no flicker */
    pillT = setTimeout(() => pill.classList.add('on'), 1200);        /* slow ones: clear message */
  } else { bar.classList.remove('on'); pill.classList.remove('on'); }
}
var BG_QUIET = 0; /* >0: background work, no loading bar */
const bgQuiet = (d) => { BG_QUIET += d; };
(function loadWatch() {
  const of = window.fetch; if (!of || of._tbx) return;
  const quiet = (u) => /api\.github\.com|\/realtime\/|google-analytics/.test(u);
  const f = function (input, init) {
    const u = String((input && input.url) || input || '');
    if (BG_QUIET > 0 || quiet(u)) return of.apply(this, arguments);
    if (LOADN++ === 0) loadUI(true);
    const done = () => { if (--LOADN <= 0) { LOADN = 0; loadUI(false); } };
    let p; try { p = of.apply(this, arguments); } catch (e) { done(); throw e; }
    return Promise.resolve(p).then((r) => { done(); return r; }, (e) => { done(); throw e; });
  };
  f._tbx = true; window.fetch = f;
})();
/* «…» / «Завантажую…» placeholders get a spinner */
const SPIN_RE = /^(…|\.\.\.|⏳.*|Завантаж[^.!?]{0,30}…|[^.!?]{0,40}(ще завантажується|рахує|будую|шукаю)[^.!?]{0,30}…)$/i;
function spinScan(root) {
  document.querySelectorAll('.tbx-spin').forEach((el) => {
    const t = (el.textContent || '').trim();
    if (el.children.length || !SPIN_RE.test(t)) el.classList.remove('tbx-spin');
  });
  (root || document.body).querySelectorAll('div,span,p,td,b,em,small').forEach((el) => {
    if (el.children.length || el.classList.contains('tbx-spin') || el.closest('#tbx-loadpill')) return;
    const t = (el.textContent || '').trim();
    if (t && t.length < 90 && SPIN_RE.test(t)) el.classList.add('tbx-spin');
  });
}

/* ---------------- ✕ in address fields: clear with one tap ---------------- */
const ADDR_SEL = ['[data-c="from"]', '[data-c="to"]', '[data-o="from"]', '[data-o="to"]', '[data-g="from"]', '[data-g="to"]',
  '[data-k="currentLocation"]', '[data-k="freeCity"]', '[data-pk="from"]', '[data-pk="to"]',
  '[data-j="from"]', '[data-j="to"]', '[data-j="fromA"]', '[data-j="toA"]', '[data-f="vendor"]', '#pf', '#pt', '#pv']
  .map((x) => 'input' + x).join(',');
const CLR = new Set();
function clrPlace(inp) {
  const b = inp._tbxClr; if (!b) return;
  if (!inp.isConnected) { CLR.delete(inp); b.remove(); return; }
  b.hidden = !inp.value || inp.disabled || inp.readOnly || !inp.offsetWidth;
  if (b.hidden) return;
  b.style.top = (inp.offsetTop + inp.offsetHeight / 2) + 'px';
  b.style.left = (inp.offsetLeft + inp.offsetWidth - 38) + 'px';
}
function clrInput(inp) {
  inp.focus();
  /* execCommand gives a real (trusted) input event, so the pages reset their saved place too */
  try { inp.select(); document.execCommand('delete'); } catch (e) {}
  if (inp.value) { inp.value = ''; inp.dispatchEvent(new Event('input', { bubbles: true })); }
  inp.dispatchEvent(new Event('change', { bubbles: true }));
  clrPlace(inp);
}
function clrAttach(inp) {
  if (inp._tbxClr || !inp.parentElement) return;
  const par = inp.parentElement;
  if (getComputedStyle(par).position === 'static') par.style.position = 'relative';
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'tbx-clr'; b.textContent = '✕'; b.setAttribute('aria-label', 'Очистити поле'); b.tabIndex = -1;
  b.addEventListener('pointerdown', (e) => e.preventDefault());
  b.addEventListener('mousedown', (e) => e.preventDefault());
  b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); clrInput(inp); });
  inp.insertAdjacentElement('afterend', b);
  inp.style.paddingRight = '42px';
  inp._tbxClr = b; CLR.add(inp);
  ['input', 'change', 'focus', 'blur'].forEach((ev) => inp.addEventListener(ev, () => setTimeout(() => clrPlace(inp), 0)));
  clrPlace(inp);
}
(function clrInit() {
  let q = 0;
  const scan = () => { q = 0; document.querySelectorAll(ADDR_SEL).forEach(clrAttach); CLR.forEach(clrPlace); spinScan(); };
  const go = () => {
    scan();
    new MutationObserver(() => { if (!q) q = requestAnimationFrame(scan); }).observe(document.body, { childList: true, subtree: true, characterData: true });
    setInterval(() => CLR.forEach(clrPlace), 700);   /* value set by a suggestion pick, layout changes */
    window.addEventListener('resize', () => CLR.forEach(clrPlace));
  };
  if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
})();

/* ---------------- profile (per-user settings outside the pages) ---------------- */
let PROFILE = {};
async function loadProfile() {
  ownerCheck();
  const { data, error } = await sb.from('docs').select('data').eq('ns', '_profile').eq('id', 'me').maybeSingle();
  if (error && isNetErr(error)) PROFILE = (await OFF.get('profile')) || {};
  else { PROFILE = (data && data.data) || {}; OFF.set('profile', PROFILE); }
}
HOOKS.saveProfile = (p) => saveProfile(p);
async function saveProfile(patch) {
  PROFILE = Object.assign({}, PROFILE, patch);
  await sb.from('docs').upsert({ user_id: USER.id, ns: '_profile', id: 'me', data: PROFILE });
}

export { PROFILE, bgQuiet, loadProfile, saveProfile };
