/* dialogs – cut out of shim/index.js; shared names come in through the imports below */
import { USER, reloadAll, sb } from './core.js';
import { nbStop } from './convoy.js';
import { isNetErr } from './data.js';
import { esc } from './ui.js';

/* ---------------- dialogs in the app's own style (instead of the grey Android boxes) ----------------
   tbDialog({title, text, ok, cancel, danger, input, placeholder, value}) → true/false, or the typed text / null */
const DLG_CSS = `
/* a dialog with a text field sits at the top, so the keyboard never covers it */
.tbx-dlg.kb{align-items:flex-start;padding:calc(10px + env(safe-area-inset-top)) 10px 10px;box-sizing:border-box}
.tbx-dlg.kb .bx{border-radius:22px;max-height:55vh;overflow-y:auto;overscroll-behavior:contain;padding-bottom:16px}.tbx-dlg.kb .hd{display:none}.tbx-dlg.kb h3{margin-top:10px}
.tbx-dlg.c{align-items:center;padding:16px;box-sizing:border-box;overscroll-behavior:contain}
.tbx-dlg.c .bx{border-radius:22px;max-height:82vh;overflow-y:auto;overscroll-behavior:contain;padding-bottom:16px}.tbx-dlg.c .hd{display:none}
.tbx-dlg .nw{margin:0 0 12px}.tbx-dlg .nw b{display:block;font-size:12px;font-weight:800;color:#8a8d92;text-transform:uppercase;letter-spacing:.05em;margin:12px 0 6px}
.tbx-dlg .nw div{font-size:14px;line-height:1.45;color:#1c1d1f;padding:8px 0;border-bottom:1px solid #efebe4}.tbx-dlg .nw div:last-child{border-bottom:0}
.tbx-dlg{position:fixed;inset:0;z-index:9800;background:rgba(20,20,22,.42);display:flex;align-items:flex-end;justify-content:center;animation:tbxf .15s ease-out}
.tbx-dlg .bx{width:100%;max-width:560px;background:#fff;border-radius:22px 22px 0 0;padding:8px 16px calc(16px + env(safe-area-inset-bottom));box-sizing:border-box;font-family:Manrope,system-ui,-apple-system,Roboto,sans-serif;color:#1c1d1f;animation:tbxu .22s cubic-bezier(.2,.8,.2,1)}
.tbx-dlg .hd{width:40px;height:4px;border-radius:4px;background:#dcd8d0;margin:4px auto 14px}
.tbx-dlg h3{margin:0 0 6px;font-size:18px;font-weight:800}
.tbx-dlg p{margin:0 0 12px;color:#6b6e73;font-size:14px;line-height:1.45;overflow-wrap:anywhere;white-space:pre-line}
.tbx-dlg input{width:100%;box-sizing:border-box;height:48px;font:inherit;font-size:15px;padding:0 12px;border:1px solid #e6e2da;border-radius:12px;background:#fff;color:#1c1d1f;margin-bottom:4px}
.tbx-dlg .bt{display:flex;gap:10px;margin-top:12px}
.tbx-dlg button{flex:1;height:50px;border-radius:14px;border:0;font:inherit;font-weight:800;font-size:15px;cursor:pointer;background:#1c1d1f;color:#fff}
.tbx-dlg button.no{background:#f3f1ec;color:#1c1d1f}
.tbx-dlg button.red{background:#c93c3c;color:#fff}`;
/* «Видалити акаунт» – Google Play requires it in the app. Two confirmations, then: stop location sharing,
   remove own files in Storage, delete the account with all cloud data (RPC tb_delete_me), clear this phone's cache. */
async function deleteAccount() {
  if (!(await tbDialog({ title: 'Видалити акаунт?', text: 'Назавжди буде видалено акаунт і всі дані в хмарі: поїздки, витрати, клієнтів, статус, групи, вантажі й налаштування.\nФайли у твоєму Google Drive залишаться.\nЦе не можна скасувати.', ok: 'Далі', cancel: 'Скасувати', danger: true }))) return;
  const mail = String((USER && USER.email) || '').trim().toLowerCase();
  const typed = await tbDialog({ title: 'Підтвердь видалення', text: 'Введи свій e-mail, щоб підтвердити.', input: '', placeholder: mail, ok: 'Видалити назавжди', cancel: 'Скасувати', danger: true });
  if (typed === null) return;
  if (mail && String(typed).trim().toLowerCase() !== mail) { await tbDialog({ title: 'E-mail не збігається', text: 'Акаунт не видалено.', ok: 'OK' }); return; }
  try { await nbStop(); } catch (e) {}
  try {
    const { data } = await sb.storage.from('assets').list(USER.id, { limit: 1000 });
    if (data && data.length) await sb.storage.from('assets').remove(data.map((f) => USER.id + '/' + f.name));
  } catch (e) {}
  const { error } = await sb.rpc('tb_delete_me');
  if (error) { await tbDialog({ title: 'Не вдалося видалити', text: (isNetErr(error) ? 'Немає інтернету. ' : '') + 'Спробуй ще раз пізніше.', ok: 'OK' }); return; }
  await tbDialog({ title: 'Акаунт видалено', text: 'Усі твої дані в хмарі видалено.', ok: 'OK', center: true, modal: true });
  try { await sb.auth.signOut({ scope: 'local' }); } catch (e) {}
  try { const keep = localStorage.getItem('tb_lang'); localStorage.clear(); if (keep) localStorage.setItem('tb_lang', keep); } catch (e) {}
  try { indexedDB.deleteDatabase('tb-offline'); } catch (e) {}
  reloadAll();
}

function tbDialog(o) {
  return new Promise((res) => {
    if (!document.getElementById('tbx-dlg-css')) { const st = document.createElement('style'); st.id = 'tbx-dlg-css'; st.textContent = DLG_CSS; document.head.appendChild(st); }
    const bg = document.createElement('div'); bg.className = 'tbx-dlg' + (o.input !== undefined ? ' kb' : o.center ? ' c' : '');
    const hasIn = o.input !== undefined || o.value !== undefined;
    bg.innerHTML = '<div class="bx" role="dialog" aria-modal="true"><div class="hd"></div>' + (o.title ? '<h3>' + esc(o.title) + '</h3>' : '') + (o.text ? '<p>' + esc(o.text) + '</p>' : '') + (o.html || '') +
      (hasIn ? '<input type="' + (o.value !== undefined ? 'text' : 'url') + '"' + (o.value !== undefined ? ' readonly' : '') + ' placeholder="' + esc(o.placeholder || '') + '">' : '') +
      '<div class="bt">' + (o.cancel ? '<button type="button" class="no" data-r="0">' + esc(o.cancel) + '</button>' : '') + '<button type="button" class="' + (o.danger ? 'red' : '') + '" data-r="1">' + esc(o.ok || 'OK') + '</button></div></div>';
    const inp = hasIn ? bg.querySelector('input') : null; /* fields inside o.html keep their own values */ if (inp) inp.value = o.value !== undefined ? o.value : o.input || '';
    /* the page behind must not scroll while a dialog is open */
    const de = document.documentElement, bd = document.body, keep = [de.style.overflow, bd.style.overflow];
    de.style.overflow = 'hidden'; bd.style.overflow = 'hidden';
    const done = (r) => { bg.remove(); if (!document.querySelector('.tbx-dlg')) { de.style.overflow = keep[0]; bd.style.overflow = keep[1]; } res(o.input !== undefined ? (r ? inp.value : null) : r); };
    bg.addEventListener('touchmove', (e) => { if (!e.target.closest('.bx')) e.preventDefault(); }, { passive: false });
    bg.addEventListener('click', (e) => { if (e.target === bg) { if (!o.modal) done(false); return; } const b = e.target.closest('button[data-r]'); if (b) done(b.getAttribute('data-r') === '1'); });
    if (inp) inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(true); });
    document.body.appendChild(bg);
    if (inp && o.value !== undefined) { inp.focus(); inp.select(); } else if (inp) inp.focus();
  });
}

/* ---------------- typing: the field moves up, so the phone keyboard (about the lower half) never hides it ----------------
   Works for every page and the Кабінет; extra space at the end lets even the last field move up. */
(function keepFieldVisible() {
  let coarse = false; try { coarse = matchMedia('(pointer: coarse)').matches; } catch (e) {} if (!coarse) return;
  const NO = /^(checkbox|radio|file|button|submit|reset|range|color|date|time|month|week|datetime-local|hidden)$/;
  const typed = (el) => el && !el.readOnly && !el.disabled && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !NO.test(el.type)));
  const st = document.createElement('style'); st.textContent = 'html.tbx-typing:not(.tbx-lock) body::after{content:"";display:block;height:55vh}html.tbx-typing .tbx-cab::after,html.tbx-typing .tbx-ov::after{content:"";display:block;height:55vh;flex:none}';
  (document.head || document.documentElement).appendChild(st);
  let full = 0, off = null, t = null;
  document.addEventListener('focusin', (ev) => {
    const el = ev.target; if (!typed(el) || el.closest('.tbx-dlg,.mpk')) return;
    clearTimeout(off); clearTimeout(t);
    const cl = document.documentElement.classList; if (!full || !cl.contains('tbx-typing')) full = window.innerHeight; /* the whole screen, measured before the keyboard opens */
    cl.add('tbx-typing');
    t = setTimeout(() => { /* after the keyboard is up */
      if (document.activeElement !== el) return;
      const r = el.getBoundingClientRect(); if (r.top >= 60 && r.bottom <= full * 0.42) return;
      const box = el.closest('.tbx-cab,.tbx-ov'), by = r.top - Math.min(110, full * 0.15);
      (box || window).scrollBy({ top: by, behavior: 'smooth' });
    }, 320);
  });
  document.addEventListener('focusout', () => { clearTimeout(off); off = setTimeout(() => { if (!typed(document.activeElement)) document.documentElement.classList.remove('tbx-typing'); }, 250); });
})();
/* ---------------- dropdowns: app-style bottom sheet instead of the Android picker ---------------- */
const SHEET_CSS = `
*{-webkit-tap-highlight-color:transparent}
select{-webkit-appearance:none;appearance:none;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%236b6e73' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E")!important;background-repeat:no-repeat!important;background-position:right 12px center!important;background-size:16px!important;padding-right:36px!important}
.tbx-sh-bg{position:fixed;inset:0;z-index:9600;background:rgba(20,20,22,.42);display:flex;align-items:flex-end;justify-content:center;animation:tbxf .15s ease-out}.tbx-sh-bg:not(.tbx-files){z-index:10050} /* above everything, the sign-in screen (9999) too */
#tbx-lang0{width:100%;height:36px;font:inherit;font-size:14px;font-weight:700;padding:0 28px 0 10px;border-radius:10px;border:1px solid rgba(128,128,128,.35);background:transparent;color:inherit;cursor:pointer;-webkit-appearance:none;appearance:none;background-image:linear-gradient(45deg,transparent 50%,currentColor 50%),linear-gradient(135deg,currentColor 50%,transparent 50%);background-position:calc(100% - 15px) 15px,calc(100% - 10px) 15px;background-size:5px 5px;background-repeat:no-repeat}
.tbx-sh{width:100%;max-width:560px;max-height:72vh;overflow-y:auto;overscroll-behavior:contain;background:#fff;border-radius:22px 22px 0 0;padding:8px 10px calc(14px + env(safe-area-inset-bottom));box-sizing:border-box;font-family:Manrope,system-ui,-apple-system,Roboto,sans-serif;color:#1c1d1f;animation:tbxu .22s cubic-bezier(.2,.8,.2,1)}
.tbx-sh .hd{width:40px;height:4px;border-radius:4px;background:#dcd8d0;margin:4px auto 12px}
.tbx-sh .tt{font-weight:800;font-size:16px;margin:0 8px 8px}
.tbx-sh .gr{font-size:12px;font-weight:800;color:#8a8d92;text-transform:uppercase;letter-spacing:.06em;margin:12px 8px 4px}
.tbx-sh button{display:flex;width:100%;align-items:center;gap:10px;min-height:52px;padding:8px 12px;border:0;border-radius:14px;background:none;font:inherit;font-weight:700;font-size:15px;color:#1c1d1f;text-align:left;line-height:1.3}
.tbx-sh button span{flex:1}
.tbx-sh button.on{background:#f3f1ec}
.tbx-sh button.on::after{content:'';width:20px;height:20px;flex:none;border-radius:50%;background:#1c1d1f url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 12l4 4 8-8'/%3E%3C/svg%3E") center/14px no-repeat}
.tbx-sh button:disabled{opacity:.4}
.tbx-sh button:active{background:#efebe4}
@keyframes tbxf{from{opacity:0}to{opacity:1}}@keyframes tbxu{from{transform:translateY(40px);opacity:.6}to{transform:none;opacity:1}}`;
function selectTitle(sel) {
  if (sel.id) { const l = document.querySelector('label[for="' + sel.id + '"]'); if (l) return l.textContent.trim(); }
  let p = sel.previousElementSibling; if (p && p.tagName === 'LABEL') return p.textContent.trim();
  const par = sel.parentElement; if (par) { const l = par.querySelector(':scope > label'); if (l) return l.textContent.trim(); }
  return '';
}
function openSheet(sel) {
  if (document.querySelector('.tbx-sh-bg:not(.tbx-files)')) return;
  const bg = document.createElement('div'); bg.className = 'tbx-sh-bg';
  const sh = document.createElement('div'); sh.className = 'tbx-sh'; sh.setAttribute('role', 'listbox');
  const t = selectTitle(sel);
  sh.innerHTML = '<div class="hd"></div>' + (t ? '<div class="tt">' + esc(t) + '</div>' : '');
  const add = (o) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<span>' + esc(o.textContent) + '</span>'; if (o.selected) b.className = 'on'; b.disabled = o.disabled;
    b.onclick = () => { close(); if (sel.value !== o.value) { sel.value = o.value; sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); } }; sh.appendChild(b); };
  [].forEach.call(sel.children, (c) => { if (c.tagName === 'OPTGROUP') { const g = document.createElement('div'); g.className = 'gr'; g.textContent = c.label; sh.appendChild(g); [].forEach.call(c.children, add); } else if (c.tagName === 'OPTION' && !c.hidden) add(c); });
  function close() { bg.remove(); document.removeEventListener('keydown', key); }
  function key(e) { if (e.key === 'Escape') close(); }
  bg.addEventListener('click', (e) => { if (e.target === bg) close(); }); document.addEventListener('keydown', key);
  bg.appendChild(sh); document.body.appendChild(bg);
  const on = sh.querySelector('button.on'); if (on) on.scrollIntoView({ block: 'center' });
}
function nicerSelects() {
  let last = 0;
  const pick = (e) => { const s = e.target && e.target.closest ? e.target.closest('select') : null; if (!s || s.disabled || s.multiple) return null; return s; };
  /* open only on a real tap: a touch that turns into scrolling (moves, or the browser cancels it) does nothing */
  let down = null;
  document.addEventListener('pointerdown', (e) => { const s = pick(e); down = s ? { s, x: e.clientX, y: e.clientY, id: e.pointerId, t: Date.now() } : null; }, true);
  document.addEventListener('pointermove', (e) => { if (down && e.pointerId === down.id && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) down = null; }, true);
  document.addEventListener('pointercancel', () => { down = null; }, true);
  window.addEventListener('scroll', () => { down = null; }, true);
  document.addEventListener('pointerup', (e) => {
    const d = down; down = null; if (!d || e.pointerId !== d.id) return;
    const s = pick(e); if (s !== d.s || Date.now() - d.t > 700) return;
    e.preventDefault(); s.blur(); if (Date.now() - last > 400) { last = Date.now(); openSheet(s); }
  }, true);
  ['mousedown', 'click', 'touchend'].forEach((ev) => document.addEventListener(ev, (e) => { if (pick(e)) { e.preventDefault(); } }, { capture: true, passive: false }));
  document.addEventListener('keydown', (e) => { const s = pick(e); if (s && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openSheet(s); } }, true);
}

/* ---------------- short messages and photo helpers ---------------- */
function tbxToast(t, ms) {
  let e = document.getElementById('tbx-toast');
  if (!e) { e = document.createElement('div'); e.id = 'tbx-toast'; e.style.cssText = 'position:fixed;left:50%;bottom:calc(92px + env(safe-area-inset-bottom));transform:translateX(-50%);background:#1c1d1f;color:#fff;font:700 14px/1.35 Manrope,system-ui,sans-serif;padding:11px 16px;border-radius:12px;z-index:9700;max-width:90vw;text-align:center;box-shadow:0 6px 20px rgba(0,0,0,.25)'; document.body.appendChild(e); }
  e.textContent = t; e.style.display = ''; clearTimeout(e._t); if (ms !== 0) e._t = setTimeout(() => { e.style.display = 'none'; }, ms || 3500);
}
function fileB64(blob) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = rej; r.readAsDataURL(blob); }); }
function shrinkPhoto(file) {
  return new Promise((res) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { const M = 2000, w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, M / Math.max(w, h)); const cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url); cv.toBlob((b) => res(b || file), 'image/jpeg', 0.82); };
    img.onerror = () => { URL.revokeObjectURL(url); res(file); }; img.src = url;
  });
}

export { DLG_CSS, SHEET_CSS, deleteAccount, fileB64, nicerSelects, shrinkPhoto, tbDialog, tbxToast };
