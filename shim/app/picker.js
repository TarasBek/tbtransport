/* picker – cut out of shim/index.js; shared names come in through the imports below */
import { TOP, USER, sb, tr } from './core.js';
import { tbDialog, tbxToast } from './dialogs.js';

/* ---------------- photo / scan picker: camera, gallery or files ---------------- */
let PICK_PASS = null;
const nativeClick = HTMLInputElement.prototype.click;
function wantsChooser(inp) {
  if (!inp || inp.tagName !== 'INPUT' || inp.type !== 'file') return null;
  if (PICK_PASS === inp) return null; /* our own second click: let Android open it */
  const acc = inp.dataset.tbxAcc != null ? inp.dataset.tbxAcc : (inp.getAttribute('accept') || '');
  if (!/image/i.test(acc)) return null; /* JSON import etc. – normal picker */
  inp.dataset.tbxAcc = acc; return acc;
}
function photoChooser() {
  /* pages open their hidden inputs with input.click() */
  HTMLInputElement.prototype.click = function () { const acc = wantsChooser(this); if (acc == null) { if (PICK_PASS === this) PICK_PASS = null; return nativeClick.call(this); } chooserSheet(this, acc); };
  /* a tap straight on a visible file field */
  document.addEventListener('click', (ev) => {
    if (!ev.isTrusted) return; const acc = wantsChooser(ev.target); if (acc == null) return;
    ev.preventDefault(); ev.stopImmediatePropagation(); chooserSheet(ev.target, acc);
  }, true);
}
function chooserSheet(inp, acc) {
  {
    if (document.querySelector('.tbx-sh-bg:not(.tbx-files)')) return;
    const bg = document.createElement('div'); bg.className = 'tbx-sh-bg';
    const sh = document.createElement('div'); sh.className = 'tbx-sh';
    sh.innerHTML = '<div class="hd"></div><div class="tt">Додати фото чи скан</div>' +
      (docScanOn() ? '<button type="button" data-k="doc" style="border:1.5px solid var(--ink,#1c1d1f)"><span>📄 Сканувати документ<small style="display:block;font-weight:600;font-size:12px;color:#6b6e73;margin-top:2px">' + tr('Сам знайде аркуш, обріже й вирівняє – чек, CMR') + '</small></span></button>' : '') +
      '<button type="button" data-k="cam"><span>📷 Сфотографувати</span></button>' +
      '<button type="button" data-k="gal"><span>🖼 З галереї</span></button>' +
      '<button type="button" data-k="file"><span>📁 З файлів (фото, PDF)</span></button>' +
      (hasScanner() ? '<button type="button" data-k="scan"><span>🖨 Зі сканера (Canon, USB-C)</span></button>' : '');
    const close = () => bg.remove();
    bg.addEventListener('click', (e) => { if (e.target === bg) close(); });
    sh.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-k]'); if (!b) return; const k = b.getAttribute('data-k'); close();
      if (k === 'scan') { scanFlow(inp); return; }
      if (k === 'doc') { docScanFlow(inp); return; }
      if (k === 'cam') { inp.setAttribute('accept', 'image/*'); inp.setAttribute('capture', 'environment'); }
      else if (k === 'gal') { inp.setAttribute('accept', 'image/*'); inp.removeAttribute('capture'); }
      else { inp.setAttribute('accept', acc || 'image/*,application/pdf'); inp.removeAttribute('capture'); }
      PICK_PASS = inp; nativeClick.call(inp); PICK_PASS = null;
    });
    bg.appendChild(sh); document.body.appendChild(bg);
  }
}

/* ---------------- 🖨 scanner (Canon LiDE 210 over USB-C, native TbScanner plugin) ---------------- */
/* only in an APK that has the plugin (older APKs get the option after updating) */
const scanCap = () => { try { if (TOP && TOP.Capacitor && TOP.Capacitor.isPluginAvailable) return TOP.Capacitor; } catch (e) {} return window.Capacitor; };
/* the Canon scanner is the app owner's own tool: the button shows only for him (answer kept, checked again at each start) */
let OWNER = (() => { try { return localStorage.getItem('tb_owner') === '1'; } catch (e) { return false; } })(), ownerAsked = false;
function ownerCheck() { if (ownerAsked || !USER) return; ownerAsked = true; sb.rpc('is_app_admin').then(({ data, error }) => { if (error) return; OWNER = data === true; try { localStorage.setItem('tb_owner', OWNER ? '1' : ''); } catch (e) {} }).catch(() => {}); }
const hasScanner = () => { ownerCheck(); if (!OWNER) return false; try { const C = scanCap(); return !!(C && C.isNativePlatform && C.isNativePlatform() && C.isPluginAvailable('TbScanner')); } catch (e) { return false; } };
function b64File(b64, name, mime) {
  const bin = atob(b64), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new File([u], name, { type: mime || 'image/jpeg' });
}
async function scanFlow(inp) {
  const files = [];
  for (;;) {
    tbxToast('⏳ Сканую… ' + (files.length ? 'сторінка ' + (files.length + 1) : 'перший скан до хвилини (калібрування)'), 0);
    let r;
    try { r = await scanCap().nativePromise('TbScanner', 'scan', { dpi: 200, color: true }); }
    catch (e) {
      tbxToast('', 1);
      const code = e && e.code, msg = (e && (e.message || e.errorMessage)) || String(e);
      const showLog = code === 'SCAN' || code === 'ERROR' || code === 'USB';
      const copy = await tbDialog({ title: '🖨 Сканер', text: msg, ok: 'Зрозуміло', cancel: showLog ? 'Скопіювати журнал' : undefined });
      if (showLog && copy === false) {
        try { const l = await scanCap().nativePromise('TbScanner', 'log', {}); await navigator.clipboard.writeText(l.text || ''); tbxToast('Журнал скопійовано'); } catch (x) { tbxToast('Не вдалося скопіювати журнал'); }
      }
      break;
    }
    files.push(b64File(r.base64, r.name, r.mime));
    tbxToast('', 1);
    if (!inp.multiple) break;
    const more = await tbDialog({ title: '✓ Скановано сторінок: ' + files.length, text: 'Поклади наступну сторінку і натисни «Ще сторінку», або «Готово», щоб надіслати.', ok: 'Ще сторінку', cancel: 'Готово' });
    if (!more) break;
  }
  if (!files.length) return;
  const dt = new DataTransfer(); files.forEach((f) => dt.items.add(f));
  inp.files = dt.files;
  inp.dispatchEvent(new Event('change', { bubbles: true }));
}

/* ---------------- 📄 document scan on the phone (ML Kit Document Scanner in the app, TbDocScan): finds the sheet, crops,
   straightens and cleans it like a scanner – receipts, CMR. Free, runs on the phone. Older APKs and the website keep the usual photo. */
const docScanOn = () => { try { const C = scanCap(); return !!(C && C.isNativePlatform && C.isNativePlatform() && C.isPluginAvailable('TbDocScan')); } catch (e) { return false; } };
/* → array of JPEG files; [] when the person cancelled; null when this phone can't (no Play services, too little memory) */
async function docScan(pages) {
  try {
    const r = await scanCap().nativePromise('TbDocScan', 'scan', { pages: pages || 1, gallery: true });
    const stamp = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '');
    return (r && r.pages || []).map((d, i) => b64File(String(d).split(',')[1] || '', 'scan-' + stamp + '-' + (i + 1) + '.jpg', 'image/jpeg'));
  } catch (e) {
    const m = String((e && (e.message || e.code)) || e);
    if (/busy/.test(m)) return [];
    tbxToast(/unsupported|UNSUPPORTED/i.test(m) ? tr('Сканер документів на цьому телефоні недоступний – зроби звичайне фото.') : tr('Сканер не відкрився') + ': ' + m, 5000);
    return null;
  }
}
async function docScanFlow(inp) {
  const files = await docScan(inp.multiple ? 10 : 1);
  if (files === null) { inp.setAttribute('accept', 'image/*'); inp.setAttribute('capture', 'environment'); PICK_PASS = inp; nativeClick.call(inp); PICK_PASS = null; return; }
  if (!files.length) return;
  const dt = new DataTransfer(); files.forEach((f) => dt.items.add(f));
  inp.files = dt.files;
  inp.dispatchEvent(new Event('change', { bubbles: true }));
}

export { docScan, docScanOn, ownerCheck, photoChooser, scanCap };
