/* export – cut out of shim/index.js; shared names come in through the imports below */
import { isDrive } from '../drive.js';
import { reportFile } from '../report.js';
import { CFG, PUBLIC, USER, sb } from './core.js';
import { anaNum, anaRange, anaRows, anaVr } from './analytics.js';
import { OFF, isNetErr, queuedToast } from './data.js';
import { fileB64, tbDialog, tbxToast } from './dialogs.js';
import { drive, isNative } from './files.js';
import { MK } from '../index.js';
import { PROFILE } from './loader.js';
import { esc } from './ui.js';

/* ---------------- 📤 export: one Excel file for a period ---------------- */
const LINK_DAYS = 365;
async function saveBytes(name, bytes, mime) {
  const type = mime || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', blob = new Blob([bytes], { type });
  if (isNative()) {
    const { Filesystem, Directory } = await import('@capacitor/filesystem');
    const { Share } = await import('@capacitor/share');
    const w = await Filesystem.writeFile({ path: name, data: await fileB64(blob), directory: Directory.Cache });
    try { await Share.share({ title: name, files: [w.uri] }); } catch (e) { if (!/cancel/i.test(String((e && e.message) || e))) throw e; }
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3);
}
async function reportSave(a, b, photos) {
  tbxToast('⏳ Готую Excel…', 0);
  try {
    const [trips, exps] = await Promise.all([anaRows('fahrtenbuch'), anaRows('ausgaben')]);
    const urls = new Map(), ids = [];
    if (photos) [[trips, 'cmr'], [exps, 'files']].forEach(([L, k]) => L.forEach((r) => { const d = r.data || {}, day = String(d.date || '').slice(0, 10); if (day >= a && day <= b && Array.isArray(d[k])) d[k].forEach((f) => ids.push(f.id)); }));
    const gd = ids.filter(isDrive), own = ids.filter((x) => !isDrive(x));
    if (gd.length) {
      /* the accountant must be able to open them: "anyone with the link can view", once per file */
      const shared = new Set((await OFF.get('gdshared')) || []), todo = gd.filter((x) => !shared.has(x)); let stop = null;
      const work = async () => { while (todo.length && !stop) { const x = todo.pop(); try { await drive.share(x); shared.add(x); } catch (e) { if (e.status !== 404) stop = e; } } };
      await Promise.all([work(), work(), work(), work()]); await OFF.set('gdshared', Array.from(shared));
      if (stop) throw /drive_not_connected/.test(stop.message) ? new Error('Спершу підключи Google Диск у Налаштуваннях або вимкни посилання на фото.') : stop;
      gd.forEach((x) => { if (shared.has(x)) urls.set(x, drive.link(x)); });
    }
    for (let i = 0; i < own.length; i += 100) {
      const part = own.slice(i, i + 100);
      const { data, error } = await sb.storage.from('assets').createSignedUrls(part.map((x) => USER.id + '/' + x), LINK_DAYS * 86400);
      if (error) throw error; data.forEach((r, j) => { if (r && r.signedUrl) urls.set(part[j], r.signedUrl); });
    }
    const f = reportFile({ a, b, trips, exps, urls, num: anaNum, vatBack: anaVr });
    if (!f.trips && !f.exps) { tbxToast('За цей період немає ні рейсів, ні витрат.', 4000); return; }
    tbxToast('', 1);
    await saveBytes('TB-Transport_' + a + '_' + b + '.xlsx', f.bytes);
  } catch (e) { tbxToast('', 1); tbDialog({ title: 'Не вдалося зробити файл', text: isNetErr(e) ? 'Потрібен інтернет, щоб додати посилання на фото.' : String((e && e.message) || e), ok: 'Зрозуміло' }); }
}
function exportView(ov) {
  const main = ov.querySelector('.w'); main.style.display = 'none';
  const v = document.createElement('div'); v.className = 'w'; ov.appendChild(v); ov.scrollTop = 0;
  let mode = 'm', off = 0, cf = '', ct = '', photos = true, busy = false;
  const draw = () => {
    const R = anaRange(mode, off, cf, ct);
    v.innerHTML = `<button class="tbx-link" data-x="back" style="margin:0 0 10px;font-size:15px">‹ Кабінет</button><h1>📤 Експорт в Excel</h1>
      <div class="seg" style="display:flex;width:100%;box-sizing:border-box">${[['m', 'Місяць'], ['q', 'Квартал'], ['y', 'Рік'], ['c', 'Свій']].map((t) => `<button type="button" data-xm="${t[0]}" style="flex:1"${t[0] === mode ? ' class="on"' : ''}>${t[1]}</button>`).join('')}</div>
      ${mode === 'c' ? `<div class="ana-cu" style="margin-top:12px"><div><label>З</label><input type="date" id="xp-f" value="${R.a}"></div><div><label>По</label><input type="date" id="xp-t" value="${R.b}"></div></div>`
        : `<div class="ana-per"><button data-x="prev" aria-label="Попередній">‹</button><b>${esc(R.label)}</b><button data-x="next" aria-label="Наступний"${off >= 0 ? ' disabled' : ''}>›</button></div>`}
      <div class="card"><div class="row" style="cursor:default"><span class="t">Посилання на CMR і чеки</span><span class="seg"><button type="button" data-xp="1"${photos ? ' class="on"' : ''}>Так</button><button type="button" data-xp="0"${photos ? '' : ' class="on"'}>Ні</button></span></div>
        <div class="sm" style="margin-top:8px;line-height:1.5">${photos ? PROFILE.drive ? 'Фото відкриє кожен, хто має цей файл. Закрити доступ можна на Google Диску.' : 'Фото відкриє кожен, хто має цей файл. Посилання діють рік.' : 'У файлі будуть лише записи, без посилань на фото.'}</div></div>
      <button class="btn" data-x="go">📤 Зробити файл і поділитися</button>
      <div class="sm" style="margin:12px 4px 0;line-height:1.5">Один файл: підсумок, усі рейси й усі витрати за період. Назви колонок німецькою, для бухгалтерії.</div>`;
    const f = v.querySelector('#xp-f'), t = v.querySelector('#xp-t');
    if (f) f.onchange = () => { cf = f.value; ct = t.value; if (ct && cf > ct) ct = cf; draw(); };
    if (t) t.onchange = () => { ct = t.value; cf = f.value; if (cf && ct < cf) cf = ct; draw(); };
  };
  v.addEventListener('click', async (ev) => {
    const m = ev.target.closest('[data-xm]'); if (m) { mode = m.getAttribute('data-xm'); off = 0; return draw(); }
    const p = ev.target.closest('[data-xp]'); if (p) { photos = p.getAttribute('data-xp') === '1'; return draw(); }
    const b = ev.target.closest('[data-x]'); if (!b) return; const a = b.getAttribute('data-x');
    if (a === 'back') { v.remove(); main.style.display = ''; }
    if (a === 'prev') { off--; draw(); }
    if (a === 'next' && off < 0) { off++; draw(); }
    if (a === 'go' && !busy) { busy = true; const R = anaRange(mode, off, cf, ct); try { await reportSave(R.a, R.b, photos); } finally { busy = false; } }
  });
  draw();
}

/* ---------------- status page: the page's own HTML used to be its database ---------------- */
const STATE_RE = /<script id="state" type="application\/json">([\s\S]*?)<\/script>/;
/* name, phone and company live in one place – Кабінет → Профіль (tb_people). The status page shows a copy:
   it is laid over the page when it opens and again when it is saved, so the two never disagree. */
let PROF_ME = null;
const setProfMe = (v) => { PROF_ME = v; };
async function profMe(fresh) { if (PROF_ME && !fresh) return PROF_ME; try { if (!MK.on()) return null; PROF_ME = await MK.meGet(); } catch (e) {} return PROF_ME; }
function profOverlay(state, me) {
  if (!state || !me) return state;
  const f = me.firm || {}, F = Object.assign({}, state.firm), d2 = (x) => (x ? String(x).split('-').reverse().join('.') : '');
  if (me.name) state.name = me.name;
  if (me.phone) state.phone = '+' + me.phone;
  if (me.company) { state.company = me.company; F.name = me.company; }
  const addr = [f.addr, [f.zip, f.city].filter(Boolean).join(' '), f.country].filter(Boolean).join(', '); if (addr) F.addr = addr;
  if (me.vat) F.uid = me.vat;
  if (me.ins_company) F.cmr = me.ins_company + (me.ins_until ? ' · bis ' + d2(me.ins_until) : '');
  if (f.gisa && !F.other) F.other = 'GISA ' + f.gisa;
  state.firm = F;
  if (me.vehicle && !(state.vehicle && state.vehicle.model)) state.vehicle = Object.assign({}, state.vehicle, { model: me.vehicle });
  return state;
}
async function statusSync() { /* after the profile changed: the status row gets the new copy too */
  try { const me = await profMe(true); if (!me) return; const r = await readStatus(USER.id); if (!r || !r.state) return;
    const st = profOverlay(r.state, me); OFF.set('status', st); await sb.from('status').upsert({ user_id: USER.id, state: st, updated_at: new Date().toISOString() }); } catch (e) { console.warn('status sync', e); }
}
const artifact = {
  async publish(html) {
    const m = STATE_RE.exec(html); if (!m) throw { code: 'no_state' };
    const state = profOverlay(JSON.parse(m[1]), PROF_ME);
    OFF.set('status', state);
    const { error } = await sb.from('status').upsert({ user_id: USER.id, state, updated_at: new Date().toISOString() });
    if (error) { if (isNetErr(error)) { await OFF.push({ t: 'status', state }); queuedToast(); return; } throw { code: error.message }; }
  }
};
const BLANK_STATUS = { name: '', company: '', status: 'free', currentLocation: '', freeCity: '', freeFrom: '', note: '', liveUrl: '', plan: [],
  vehicle: { model: '', payload: '', length: '', width: '', height: '', between: '', volume: '', pallets: '', rearW: '', rearH: '', sideW: '', sideH: '', sill: '', equipment: '' },
  phone: '', updated: '', firm: { name: '', addr: '', uid: '', cmr: '', other: '' }, photos: [], departDate: '', departTime: '', freeTime: '', addl: '', addlCap: '', speaks: [], days: {}, routes: {} };
/* Someone else's status (logist link): ask the database for that one page only (get_status).
   Before supabase/fix-status-privacy.sql has been run, that function is missing – then read it the old way. */
async function readStatus(uid, token) {
  if (token) { const { data, error } = await sb.rpc('get_status_by_token', { t: token }); return !error && data ? { state: data } : null; }
  if (!USER || USER.id !== uid) {
    const { data, error } = await sb.rpc('get_status', { u: uid });
    if (!error) return data ? { state: data } : null;
  }
  const { data, error } = await sb.from('status').select('state').eq('user_id', uid).maybeSingle();
  if (USER && USER.id === uid) {
    if (!error) { if (data) OFF.set('status', data.state); }
    else { const q = (await OFF.queue()).filter((o) => o.t === 'status').pop(); const st = q ? q.state : await OFF.get('status'); if (st) return { state: st }; }
  }
  return data;
}
let TB_BASE = '';
const setTbBase = (v) => { TB_BASE = v; };
const LINK_BASE = (CFG.LINK_BASE_URL || '').replace(/\/$/, '');
/* logist link: the short own address when there is one; links sent earlier (…github.io/…/status.html?…) keep working */
const statusLink = (q) => (LINK_BASE ? LINK_BASE + '/?' : (TB_BASE || location.origin) + '/status.html?') + q;
/* own logist link: with a code (?s=…) once one was created, otherwise the old ?u=… link */
async function loadShareToken() {
  let t = null;
  const { data, error } = await sb.from('status').select('share_token').eq('user_id', USER.id).maybeSingle();
  if (!error) { t = data && data.share_token; OFF.set('share_token', t || ''); }
  else if (isNetErr(error)) t = await OFF.get('share_token');
  if (t && TB_BASE) window.TB_PUBLIC_URL = statusLink('s=' + t);
}
async function newShareLink() {
  const go = await tbDialog({ title: '🔄 Нове посилання для логістів?', text: 'Старе посилання (і всі, кому ти його надсилав) перестане працювати. Логістам, з якими працюєш зараз, доведеться надіслати нове.', ok: 'Створити нове', cancel: 'Скасувати', danger: true });
  if (!go) return;
  const { data, error } = await sb.rpc('new_share_token');
  if (error) {
    const m = String(error.message || '');
    return tbDialog({ title: 'Не вдалося', ok: 'Зрозуміло', text: /no_status/.test(m) ? 'Спершу збережи свій статус хоча б раз – тоді можна створити посилання.' : /function|schema cache|does not exist/i.test(m) ? 'Базу даних ще не оновлено: потрібно один раз запустити SQL з файлу supabase/share-link-and-backup.sql у Supabase.' : 'Помилка: ' + m });
  }
  OFF.set('share_token', data);
  window.TB_PUBLIC_URL = statusLink('s=' + data);
  let ok = true; try { await navigator.clipboard.writeText(window.TB_PUBLIC_URL); } catch (e) { ok = false; }
  tbDialog({ title: 'Нове посилання готове ✓', text: (ok ? 'Скопійовано – встав логісту в чат. ' : '') + 'Старе вже не працює.', value: window.TB_PUBLIC_URL, ok: 'Готово' });
}
async function bootStatus(uid, token) {
  const data = await readStatus(uid, token);
  if (PUBLIC && !data) { /* link replaced or wrong: say so instead of an empty page */
    document.body.innerHTML = '<div style="font:600 16px/1.5 Manrope,system-ui,sans-serif;max-width:420px;margin:60px auto;padding:24px;text-align:center;color:#1c1d1f">🔗 Dieser Link ist nicht mehr gültig.<br><span style="color:#6b6e73;font-weight:500">Bitte den Frachtführer um einen neuen Link.<br><br>This link no longer works. Please ask the carrier for a new one.</span></div>';
    return;
  }
  const state = (data && data.state) || Object.assign(JSON.parse(JSON.stringify(BLANK_STATUS)), { updated: new Date().toISOString() });
  if (!PUBLIC && USER && uid === USER.id) profOverlay(state, await profMe());
  window.tbProfileOn = () => !!PROF_ME;
  document.getElementById('state').textContent = JSON.stringify(state).replace(/</g, '\\u003c');
  const src = document.getElementById('app').textContent;
  const s = document.createElement('script'); s.textContent = src; document.body.appendChild(s);
}

export { LINK_BASE, TB_BASE, artifact, bootStatus, exportView, loadShareToken, profMe, readStatus, reportSave, saveBytes, setProfMe, setTbBase, statusLink, statusSync };
