/* files – cut out of shim/index.js; shared names come in through the imports below */
import { isDrive, makeDrive } from '../drive.js';
import { parseReceipt } from '../receipt.js';
import { LANG, PAGE, USER, sb, tr } from './core.js';
import { anaNum } from './analytics.js';
import { autoBackup } from './backup.js';
import { isNetErr, makeDb } from './data.js';
import { shrinkPhoto, tbDialog, tbxToast } from './dialogs.js';
import { PROFILE, saveProfile } from './loader.js';
import { docScan, docScanOn } from './picker.js';
import { esc } from './ui.js';

/* ---------------- files ---------------- */
const isNative = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const downloads = {
  async save({ filename, data }) {
    if (isNative()) {
      const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
      const { Share } = await import('@capacitor/share');
      const w = await Filesystem.writeFile({ path: filename, data: String(data), directory: Directory.Cache, encoding: Encoding.UTF8 });
      await Share.share({ title: filename, files: [w.uri] });
      return;
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'text/csv;charset=utf-8' })); a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  }
};
const drive = makeDrive(sb);
const assets = {
  async delete(id) { if (isDrive(id)) return drive.trash(id); await sb.storage.from('assets').remove([USER.id + '/' + id]); },
  async url(id) { if (isDrive(id)) return drive.blobUrl(id); const { data } = await sb.storage.from('assets').createSignedUrl(USER.id + '/' + id, 3600); return data && data.signedUrl; }
};


/* ---------------- 📁 own Google Drive: connect / disconnect (Кабінет → Налаштування) ---------------- */
let GD_ON = false;
async function driveStatus(ov) {
  try {
    const j = await drive.call('status'); GD_ON = !!j.connected;
    if (!j.configured) return;
    if (GD_ON !== !!PROFILE.drive) { drive.reset(); await saveProfile({ drive: GD_ON }); }
    const row = ov.querySelector('#tbx-gd-row'), st = ov.querySelector('#tbx-gd-st'); if (row) row.style.display = ''; if (st) st.textContent = GD_ON ? 'підключено ✓' : 'потрібен для фото';
  } catch (e) {} /* the function is not set up yet, or no internet: the row stays hidden */
}
/* asks, opens Google in the browser; done() runs when the person is back and the Drive is connected */
async function driveConnect(done) {
  GD_ON = false;
  if (!(await tbDialog({ title: '📁 Підключити Google Диск', text: 'Фото CMR і чеків зберігаються на твоєму Google Диску, у папці «TB Transport», тому його треба підключити. Додаток бачить лише файли, які створив сам. Зараз відкриється браузер для входу в Google.', ok: 'Підключити', cancel: 'Скасувати' }))) return false;
  const w = isNative() ? null : window.open('about:blank', '_blank'); /* opened at once, or the browser blocks it */
  try {
    const { url } = await drive.call('connect'), u = url + '&l=' + LANG;
    if (isNative()) window.open(u, '_system'); else if (w) w.location.href = u; else location.href = u;
    const seen = async () => {
      if (document.hidden) return; let j = null; try { j = await drive.call('status'); } catch (e) { return; }
      if (!j.connected || GD_ON) return; GD_ON = true; stop(); drive.reset(); await saveProfile({ drive: true }).catch(() => {});
      tbxToast('✓ Google Диск підключено'); if (done) done(); setTimeout(autoBackup, 3000);
    };
    const stop = () => document.removeEventListener('visibilitychange', seen);
    document.addEventListener('visibilitychange', seen); setTimeout(stop, 15 * 60e3); return true;
  } catch (e) { if (w) w.close(); tbxToast('Не вдалося: ' + ((e && e.message) || e), 5000); return false; }
}
async function driveRow(ov) {
  if (GD_ON) {
    if (!(await tbDialog({ title: 'Google Диск підключено ✓', text: 'Нові CMR і чеки йдуть у папку «TB Transport» на твоєму Диску. Якщо відʼєднати, додавати нові фото не вийде, а старі залишаться на Диску.', ok: 'Відʼєднати', cancel: 'Закрити', danger: true }))) return;
    try { await drive.call('disconnect'); drive.reset(); await driveStatus(ov); tbxToast('Google Диск відʼєднано'); } catch (e) { tbxToast('Не вдалося: ' + ((e && e.message) || e), 5000); }
    return;
  }
  await driveConnect(() => driveStatus(ov));
}

/* ---------------- 📎 CMR and receipts on the person's own Google Drive (a few older files are still in Supabase Storage) ----------------
   Trips keep the list in "cmr", expenses in "files": [{id, type, name}]. Pages call window.TB_FILES(rowId, title). */
const FILE_KEY = { fahrtenbuch: 'cmr', ausgaben: 'files' };
function pickFiles() {
  return new Promise((res) => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*,application/pdf'; inp.multiple = true; inp.style.display = 'none';
    inp.onchange = () => { const L = [].slice.call(inp.files || []); inp.remove(); res(L); };
    document.body.appendChild(inp); inp.click();
  });
}
/* names on Google Drive are always English, whatever language the app is in */
const CAT_EN = { 'Diesel': 'Diesel', 'Maut/Vignette': 'Toll', 'Unterkunft': 'Accommodation', 'Parken': 'Parking', 'Service/Reparatur': 'Service', 'Reifen': 'Tyres', 'Versicherung': 'Insurance', 'Telefon/Internet': 'Phone', 'Software/Börse': 'Software', 'Buchhaltung': 'Accounting', 'Spesen/Essen': 'Meals', 'Waschen': 'Car wash', 'Sonstiges': 'Other' };
const driveName = (d, title, n, pdf) => [String(d.date || '').slice(0, 10), String(title || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80), n].filter(Boolean).join(' ') + (pdf ? '.pdf' : '.jpg');
/* ---------------- 📷 scan a receipt (Витрати): the text is read on the phone (ML Kit in the app), the form gets the sum, date, litres,
   VAT, vendor and payment; the person checks and saves. The photo then goes to their Google Drive like any receipt. Only in the app. */
const ocrOn = () => { const C = window.Capacitor; return !!(C && C.isNativePlatform && C.isNativePlatform() && C.isPluginAvailable && C.isPluginAvailable('TbOcr')); };
function pickOne() {
  return new Promise((res) => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.style.display = 'none';
    inp.onchange = () => { const f = (inp.files || [])[0] || null; inp.remove(); res(f); }; document.body.appendChild(inp); inp.click(); });
}
const blobB64 = (b) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(b); });
if (PAGE === 'ausgaben') {
  if (!window.TB_OCR) window.TB_OCR = ocrOn() ? async () => { /* (a test may put its own in first) */
    let f = null;
    if (docScanOn()) { const L = await docScan(1); if (L === null) f = await pickOne(); else f = L[0] || null; } /* scanner first: a cropped, straight receipt reads much better */
    else f = await pickOne();
    if (!f) return null;
    tbxToast('⏳ ' + tr('Читаю чек…'), 0);
    try {
      const blob = await shrinkPhoto(f), r = await window.Capacitor.nativePromise('TbOcr', 'read', { data: await blobB64(blob) });
      const out = parseReceipt(r.text, r.lines, new Date().toISOString().slice(0, 10)), n = ['amount', 'date', 'liters', 'vendor'].filter((k) => out[k]).length;
      tbxToast(n ? '✓ ' + tr('Чек прочитано – перевір дані') : tr('Текст на фото не розібрав – впиши вручну або сфотографуй рівніше й ближче.'), n ? 2500 : 5000);
      out.blob = blob; return out;
    } catch (e) { tbxToast(tr('Не вдалося прочитати чек') + ': ' + ((e && (e.message || e.code)) || e), 5000); return null; }
  } : null;
  /* after the expense is saved: its receipt photo onto Google Drive and into the expense's "files" */
  if (!window.TB_ATTACH) window.TB_ATTACH = async (id, blob, row) => {
    try {
      const gd = await drive.token(true).catch(() => null);
      if (!gd) { tbxToast('📎 ' + tr('Фото чека не збережено: підключи Google Диск у Кабінеті → Налаштування.'), 6000); return false; }
      tbxToast('⏳ ' + tr('Зберігаю фото чека…'), 0);
      const r = await drive.upload(blob, { type: blob.type || 'image/jpeg', kind: 'beleg', name: driveName(row, [CAT_EN[row.cat] || 'Other', row.vendor, anaNum(row.amount).toFixed(2) + ' EUR'].filter(Boolean).join(' '), 1) });
      const doc = makeDb().collection().doc(id), cur = ((await doc.get()).data() || {}).files;
      await doc.update({ files: (Array.isArray(cur) ? cur : []).concat([{ id: r.id, type: r.contentType, name: tr('Чек') }]) });
      tbxToast('✓ ' + tr('Фото чека на Google Диску'), 2000); return true;
    } catch (e) { tbxToast(tr('Фото чека не збережено') + ': ' + (isNetErr(e) ? tr('немає інтернету') : (e && (e.message || e.code)) || e), 5000); return false; }
  };
}
async function cloudFiles(id, title) {
  const key = FILE_KEY[PAGE], doc = makeDb().collection().doc(id), cmr = key === 'cmr';
  const what = cmr ? 'CMR' : 'Чеки';
  const list = async () => { const s = await doc.get(); const L = (s.data() || {})[key]; return Array.isArray(L) ? L : []; };
  let L = []; try { L = await list(); } catch (e) { tbxToast('Не вдалося відкрити: ' + ((e && (e.message || e.code)) || e), 5000); return; }
  const bg = document.createElement('div'); bg.className = 'tbx-sh-bg tbx-files'; const sh = document.createElement('div'); sh.className = 'tbx-sh'; bg.appendChild(sh);
  let busy = false, old = false; const close = () => bg.remove(); /* old: photos sent earlier through the Google script */
  const err = (e) => tbxToast(isNetErr(e) ? '📴 Для фото потрібен інтернет. Спробуй, коли зʼявиться звʼязок.' : 'Не вдалося: ' + ((e && (e.message || e.code)) || e), 6000);
  const draw = () => {
    sh.innerHTML = '<div class="hd"></div><div class="tt">📎 ' + what + (title ? ' · ' + esc(title) : '') + '</div>' +
      L.map((f, i) => '<div style="display:flex;gap:8px;align-items:center"><button type="button" data-v="' + i + '" style="flex:1;min-width:0"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + (f.type === 'application/pdf' ? '📄 PDF ' : '🖼 Фото ') + (i + 1) + '</span></button><button type="button" data-d="' + i + '" aria-label="Видалити" style="flex:none;width:56px;justify-content:center">🗑</button></div>').join('') +
      (old ? '<div style="padding:8px 12px;font-size:13px;line-height:1.45;color:#6b6e73">Старі фото лежать на твоєму Google Диску.</div>' : '') +
      '<button type="button" data-add><span>➕ Додати фото чи PDF</span></button>';
  };
  async function add() {
    if (busy) return; busy = true;
    /* photos live only on the person's own Google Drive – the app's cloud has no room for everybody's pictures */
    let gd = null; try { gd = await drive.token(true); } catch (e) { busy = false; err(e); return; }
    busy = false;
    if (!gd) { if (PROFILE.drive) saveProfile({ drive: false }).catch(() => {}); if (await driveConnect(() => { if (bg.isConnected || !L.length) add(); })) tbxToast('Увійди в Google, а потім повернись сюди', 5000); return; }
    const files = await pickFiles(); if (!files.length || busy) return; busy = true;
    const up = [];
    try {
      tbxToast('⏳ Завантажую…', 0);
      const row = (await doc.get()).data() || {};
      for (let i = 0; i < files.length; i++) {
        const f = files[i], pdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '');
        tbxToast('⏳ Завантажую… ' + (i + 1) + '/' + files.length, 0);
        const blob = pdf ? f : await shrinkPhoto(f);
        const type = pdf ? 'application/pdf' : (blob.type || 'image/jpeg');
        const r = await drive.upload(blob, { type, kind: cmr ? 'cmr' : 'beleg', name: driveName(row, cmr ? title : [CAT_EN[row.cat] || 'Other', row.vendor, anaNum(row.amount).toFixed(2) + ' EUR'].filter(Boolean).join(' '), L.length + i + 1, pdf) });
        up.push({ id: r.id, type: r.contentType, name: f.name || what });
      }
    } catch (e) { err(e); }
    if (up.length) {
      try { L = (await list()).concat(up); await doc.update({ [key]: L }); if (up.length === files.length) tbxToast('✓ Збережено (' + up.length + ')'); }
      catch (e) { up.forEach((u) => assets.delete(u.id).catch(() => {})); L = L.filter((x) => !up.some((u) => u.id === x.id)); err(e); }
    }
    busy = false; draw();
  }
  async function view(f) {
    if (isDrive(f.id) && f.type === 'application/pdf') { window.open(drive.link(f.id), isNative() ? '_system' : '_blank'); return; }
    tbxToast('⏳ Відкриваю…', 0);
    let gone = null; const u = await assets.url(f.id).catch((e) => { gone = e; return null; });
    if (!u) { err(navigator.onLine === false ? new Error('failed to fetch') : gone && /drive_not_connected/.test(gone.message) ? new Error('спершу підключи Google Диск у Налаштуваннях') : new Error('файл не знайдено')); return; }
    tbxToast('', 1);
    if (f.type === 'application/pdf' && !isDrive(f.id)) { window.open(u, isNative() ? '_system' : '_blank'); return; }
    const o = document.createElement('div'); o.style.cssText = 'position:fixed;inset:0;z-index:9900;background:rgba(0,0,0,.92);overflow:auto;display:flex;align-items:center;justify-content:center';
    o.innerHTML = '<img alt="" style="max-width:100%;max-height:100%;object-fit:contain"><button type="button" aria-label="Закрити" style="position:fixed;top:calc(12px + env(safe-area-inset-top));right:12px;width:44px;height:44px;border:0;border-radius:50%;background:rgba(255,255,255,.2);color:#fff;font-size:20px">✕</button>';
    o.querySelector('img').src = u; o.onclick = () => { o.remove(); if (/^blob:/.test(u)) URL.revokeObjectURL(u); }; document.body.appendChild(o);
  }
  bg.addEventListener('click', async (e) => {
    if (e.target === bg) return close(); if (busy) return;
    const v = e.target.closest('[data-v]'), d = e.target.closest('[data-d]');
    if (e.target.closest('[data-add]')) return add();
    if (v) return view(L[+v.getAttribute('data-v')]);
    if (d) {
      const f = L[+d.getAttribute('data-d')];
      if (!(await tbDialog({ title: 'Видалити цей файл?', text: isDrive(f.id) ? 'Він піде в кошик твого Google Диска.' : 'Його буде видалено назавжди.', ok: 'Видалити', cancel: 'Скасувати', danger: true }))) return;
      try { L = (await list()).filter((x) => x.id !== f.id); await doc.update({ [key]: L }); assets.delete(f.id).catch(() => {}); draw(); } catch (e2) { err(e2); }
    }
  });
  { const d = await doc.get().catch(() => null); old = !!(d && (d.data() || {})[cmr ? 'cmrOn' : 'fileOn']); }
  if (!L.length && !old) return add(); /* nothing to look at yet: straight to camera / gallery / file */
  draw(); document.body.appendChild(bg);
}
window.TB_FILES = cloudFiles;

export { assets, downloads, drive, driveConnect, driveRow, driveStatus, isNative, pickFiles };
