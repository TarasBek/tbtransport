/* parts – cut out of shim/index.js; shared names come in through the imports below */
import { PUBLIC, READY, USER, sb } from './core.js';
import { cabinet } from './admin.js';
import { DLG_CSS, tbDialog, tbxToast } from './dialogs.js';
import { isNative } from './files.js';
import { MK } from '../index.js';
import { esc } from './ui.js';

/* ---------------- car parts: what was bought, exact model / part number, where, km ----------------
   Cloud: docs, ns 'parts' – one row per part. */
const PK_CATS = [['brakes', '🛑', 'Гальма'], ['oil', '🛢', 'Масло'], ['filter', '🧽', 'Фільтри'], ['tyres', '🛞', 'Шини'], ['wipers', '🌧', 'Двірники'], ['light', '💡', 'Лампи'],
  ['battery', '🔋', 'Акумулятор'], ['belt', '⚙️', 'Ремені'], ['susp', '🔩', 'Підвіска'], ['fluid', '🧪', 'Рідини'], ['other', '📦', 'Інше']];
const pkCat = (k) => PK_CATS.find((c) => c[0] === k) || PK_CATS[PK_CATS.length - 1];
let PK = null;
/* shared list with a friend ("garage"): GAR = {id, code, emails:[…]} or null; GAR_OFF = the shared tables are not in Supabase yet */
let GAR = null, GAR_OFF = false;
const noTable = (e) => !!e && (e.code === '42P01' || e.code === 'PGRST205' || e.code === 'PGRST202' || /does not exist|Could not find/i.test(e.message || ''));
async function garageLoad() {
  GAR = null;
  const { data, error } = await sb.from('garage_members').select('garage_id').eq('user_id', USER.id).limit(1);
  if (error) { GAR_OFF = noTable(error); if (GAR_OFF) return null; throw error; }
  GAR_OFF = false;
  if (!data || !data.length) return null;
  const gid = data[0].garage_id;
  const [g, m] = await Promise.all([sb.from('garages').select('code').eq('id', gid).maybeSingle(), sb.from('garage_members').select('email,user_id').eq('garage_id', gid)]);
  GAR = { id: gid, code: (g.data && g.data.code) || '', emails: ((m.data || []).filter((x) => x.user_id !== USER.id).map((x) => x.email || '?')) };
  return GAR;
}
const pkSort = () => PK.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.id).localeCompare(String(a.id)));
async function personalParts() { const { data, error } = await sb.from('docs').select('id,data').eq('ns', 'parts'); if (error) throw error; return data || []; }
async function partsLoad() {
  if (!USER) return [];
  try { await garageLoad(); } catch (e) { GAR = null; }
  let rows;
  if (GAR) { const { data, error } = await sb.from('garage_parts').select('id,data').eq('garage_id', GAR.id); if (error) throw error; rows = data || []; }
  else rows = await personalParts();
  PK = rows.map((r) => Object.assign({ id: r.id }, r.data || {})); pkSort();
  return PK;
}
async function partSave(id, d) {
  const now = new Date().toISOString();
  const { error } = GAR ? await sb.from('garage_parts').upsert({ garage_id: GAR.id, id, data: d, updated_by: USER.id, updated_at: now })
    : await sb.from('docs').upsert({ user_id: USER.id, ns: 'parts', id, data: d, updated_at: now });
  if (error) throw error;
}
async function partDel(id) {
  const { error } = GAR ? await sb.from('garage_parts').delete().eq('garage_id', GAR.id).eq('id', id) : await sb.from('docs').delete().eq('ns', 'parts').eq('id', id);
  if (error) throw error;
}
/* my own parts go into the shared list (and leave the personal one, so nothing is doubled) */
async function movePersonalToGarage() {
  const mine = await personalParts(); if (!mine.length) return 0;
  const { error } = await sb.from('garage_parts').upsert(mine.map((r) => ({ garage_id: GAR.id, id: r.id, data: Object.assign({ by: USER.email }, r.data || {}), updated_by: USER.id })));
  if (error) throw error;
  await sb.from('docs').delete().eq('ns', 'parts').in('id', mine.map((r) => r.id));
  return mine.length;
}
async function garageRpc(fn, args) { const { data, error } = await sb.rpc(fn, args || {}); if (error) throw error; return typeof data === 'string' ? JSON.parse(data) : data; }
/* bottom sheet with several buttons → value of the pressed one, or null */
function pkSheet(title, text, btns, input) {
  return new Promise((res) => {
    if (!document.getElementById('tbx-dlg-css')) { const st = document.createElement('style'); st.id = 'tbx-dlg-css'; st.textContent = DLG_CSS; document.head.appendChild(st); }
    const bg = document.createElement('div'); bg.className = 'tbx-dlg' + (input ? ' kb' : '');
    bg.innerHTML = '<div class="bx" role="dialog" aria-modal="true"><div class="hd"></div><h3>' + esc(title) + '</h3>' + (text ? '<p>' + esc(text) + '</p>' : '') +
      (input ? '<input placeholder="' + esc(input.placeholder || '') + '" autocapitalize="characters" autocomplete="off" style="text-transform:uppercase;letter-spacing:.15em;font-weight:800;font-size:20px;text-align:center">' : '') +
      '<div class="bt" style="flex-direction:column">' + btns.map((b) => '<button type="button" data-v="' + esc(b[0]) + '" class="' + (b[2] || '') + '">' + esc(b[1]) + '</button>').join('') + '</div></div>';
    const inp = bg.querySelector('input');
    const done = (v) => { bg.remove(); res(v == null ? null : (inp ? { v, text: inp.value } : v)); };
    bg.addEventListener('click', (e) => { if (e.target === bg) done(null); const b = e.target.closest('button[data-v]'); if (b) done(b.getAttribute('data-v') || null); });
    if (inp) inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(btns[0][0]); });
    document.body.appendChild(bg); if (inp) inp.focus();
  });
}
async function garageFlow() {
  const sqlMsg = 'Спільний список ще не ввімкнений у хмарі. Один раз відкрий Supabase → SQL Editor, встав файл supabase/schema.sql з репозиторію і натисни Run. Після цього спробуй знову.';
  if (GAR_OFF) { await tbDialog({ title: '👥 Спільний список', text: sqlMsg, ok: 'Зрозуміло' }); return false; }
  try {
    if (GAR) {
      const who = GAR.emails.length ? 'Разом з: ' + GAR.emails.join(', ') + '.' : 'Друг ще не приєднався.';
      const a = await pkSheet('👥 Спільний список', who + ' Код для друга: ' + GAR.code + ' – він вводить його у себе: Кабінет → Запчастини → 👥.',
        [['copy', '📋 Скопіювати код'], ['leave', 'Вийти зі спільного списку', 'red'], ['', 'Закрити', 'no']]);
      if (a === 'copy') { try { await navigator.clipboard.writeText(GAR.code); tbxToast('Код ' + GAR.code + ' скопійовано', 2500); } catch (e) { tbDialog({ title: 'Код', value: GAR.code, ok: 'Готово' }); } }
      if (a === 'leave') {
        if (!(await tbDialog({ title: 'Вийти зі спільного списку?', text: 'Копія всіх запчастин залишиться в тебе в особистому списку. Друг і далі бачитиме спільний список.', ok: 'Вийти', cancel: 'Скасувати', danger: true }))) return false;
        const shared = (PK || []).slice(), gid = GAR.id;
        if (shared.length) { const { error } = await sb.from('docs').upsert(shared.map((x) => { const d = Object.assign({}, x); delete d.id; return { user_id: USER.id, ns: 'parts', id: x.id, data: d, updated_at: new Date().toISOString() }; })); if (error) throw error; }
        const { error } = await sb.from('garage_members').delete().eq('garage_id', gid).eq('user_id', USER.id); if (error) throw error;
        tbxToast('Ти вийшов зі спільного списку', 3000); return true;
      }
      return false;
    }
    const a = await pkSheet('👥 Спільний список з другом', 'Ви обидва бачите одні й ті самі запчастини і можете додавати, змінювати й видаляти. Твої вже записані запчастини перейдуть у спільний список.',
      [['new', '➕ Створити і отримати код'], ['join', '🔑 У мене є код друга', 'no'], ['', 'Скасувати', 'no']]);
    if (a === 'new') {
      const g = await garageRpc('create_garage'); await garageLoad(); const n = await movePersonalToGarage();
      await pkSheet('Готово ✓', 'Код для друга: ' + g.code + '. Він відкриває в додатку Кабінет → Запчастини → 👥 → «У мене є код друга» і вводить його.' + (n ? ' Твої запчастини (' + n + ') вже у спільному списку.' : ''),
        [['copy', '📋 Скопіювати код']]).then(async (v) => { if (v === 'copy') { try { await navigator.clipboard.writeText(g.code); tbxToast('Код скопійовано', 2000); } catch (e) {} } });
      return true;
    }
    if (a === 'join') {
      const r = await pkSheet('🔑 Код друга', 'Шість знаків, які дав тобі друг.', [['ok', 'Приєднатися'], ['', 'Скасувати', 'no']], { placeholder: 'ABC234' });
      if (!r || r.v !== 'ok') return false;
      const code = String(r.text || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length < 4) { tbxToast('Впиши код друга', 2500); return false; }
      try { await garageRpc('join_garage', { c: code }); } catch (e) { if (/garage_not_found/.test((e && e.message) || '')) { await tbDialog({ title: 'Код не знайдено', text: 'Перевір код «' + code + '» у друга і спробуй ще раз.', ok: 'Добре' }); return false; } throw e; }
      await garageLoad(); const n = await movePersonalToGarage();
      tbxToast('Ти у спільному списку ✓' + (n ? ' Твої ' + n + ' запч. додано' : ''), 3500); return true;
    }
  } catch (e) {
    if (noTable(e)) { GAR_OFF = true; await tbDialog({ title: '👥 Спільний список', text: sqlMsg, ok: 'Зрозуміло' }); }
    else tbDialog({ title: 'Не вдалося', text: (e && e.message) || String(e), ok: 'OK' });
  }
  return false;
}
function partsView(ov) {
  const main = ov.querySelector('.w'); main.style.display = 'none';
  const v = document.createElement('div'); v.className = 'w'; ov.appendChild(v); ov.scrollTop = 0;
  let q = '', cat = '', form = null, msg = '';
  const back = () => { v.remove(); main.style.display = ''; const el = ov.querySelector('#tbx-pk-n'); if (el && PK) el.textContent = PK.length ? String(PK.length) : ''; };
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const eur = (x) => (x || x === 0) && x !== '' && !isNaN(+x) ? (+x).toFixed(2).replace('.', ',') + ' €' : '';
  const dmy = (d) => (d ? d.split('-').reverse().join('.') : '');
  const match = (x) => { if (cat && x.cat !== cat) return false; if (!q) return true;
    const t = [x.name, x.model, x.oe, x.spec, x.shop, x.note, pkCat(x.cat)[2]].join(' ').toLowerCase(); return q.toLowerCase().split(/\s+/).every((w) => t.indexOf(w) >= 0); };
  function formHtml() {
    const f = form, inp = (k, label, ph, extra) => `<div><label>${label}</label><input data-pk="${k}" value="${esc(f[k] || '')}" placeholder="${esc(ph || '')}"${extra || ''}></div>`;
    return `<div class="card"><h1 style="font-size:18px;margin:0 0 4px">${f.id ? '✏️ Редагувати' : '➕ Нова запчастина'}</h1>
      <label>Категорія</label><select data-pk="cat">${PK_CATS.map((c) => `<option value="${c[0]}"${f.cat === c[0] ? ' selected' : ''}>${c[1]} ${c[2]}</option>`).join('')}</select>
      ${inp('name', 'Що це', 'Передні гальмівні колодки')}
      ${inp('model', 'Виробник і модель / артикул', 'Bosch 0 986 494 xxx')}
      <div class="pk-g2">${inp('oe', 'OE-номер (оригінал)', 'необовʼязково')}${inp('spec', 'Характеристики', '5W-30, 4,8 л …')}</div>
      <div class="pk-g2">${inp('shop', 'Де купив', 'ATU, Autodoc …')}${inp('price', 'Ціна, €', '64,90', ' inputmode="decimal"')}</div>
      <div class="pk-g2">${inp('date', 'Дата', '', ' type="date"')}${inp('km', 'Пробіг, км', '123456', ' inputmode="numeric"')}</div>
      ${inp('url', 'Посилання на товар', 'https://…', ' type="url"')}
      <label>Примітка</label><textarea data-pk="note" placeholder="Підійшло без проблем, наступного разу брати те саме …">${esc(f.note || '')}</textarea>
      <button class="btn" data-pa="save">💾 Зберегти</button>
      <button class="btn" data-pa="cancel" style="background:#f3f1ec;color:#1c1d1f;margin-top:8px">Скасувати</button>
      <div class="msg" id="tbx-pk-m" style="color:#b87300"></div></div>`;
  }
  function itemHtml(x) {
    const c = pkCat(x.cat), d = [];
    if (x.spec) d.push(esc(x.spec)); if (x.oe) d.push('OE: <b>' + esc(x.oe) + '</b>');
    const buy = [x.shop ? esc(x.shop) : '', x.price !== '' && x.price != null ? '<b>' + esc(eur(x.price)) + '</b>' : '', dmy(x.date), x.km ? esc(Number(x.km).toLocaleString('de-AT')) + ' км' : ''].filter(Boolean);
    return `<div class="pk-it"><div class="pk-h"><div style="min-width:0"><div class="pk-c">${c[1]} ${esc(c[2])}</div><div class="pk-n">${esc(x.name || c[2])}</div></div>
      <div class="pk-act"><button data-pa="edit" data-id="${esc(x.id)}" title="Редагувати">✏️</button><button class="del" data-pa="del" data-id="${esc(x.id)}" title="Видалити">✕</button></div></div>
      ${x.model ? `<button class="pk-m" data-pa="copy" data-v="${esc(x.model)}" title="Скопіювати">📋 ${esc(x.model)}</button>` : ''}
      ${d.length ? '<div class="pk-d">' + d.join(' · ') + '</div>' : ''}
      ${buy.length ? '<div class="pk-d">🛒 ' + buy.join(' · ') + '</div>' : ''}
      ${x.url ? `<div class="pk-d"><a href="${esc(x.url)}" data-pa="url" style="color:#1d4f9c;font-weight:800">🔗 Відкрити товар</a></div>` : ''}
      ${x.note ? '<div class="pk-d">📝 ' + esc(x.note) + '</div>' : ''}
      ${GAR && x.by && x.by !== USER.email ? '<div class="pk-by">додав ' + esc(String(x.by).split('@')[0]) + '</div>' : ''}</div>`;
  }
  function draw() {
    if (form) { v.innerHTML = `<div class="pk-top"><button class="pk-back" data-pa="cancel">‹ Назад</button><h1>🔧 Запчастини</h1></div>` + formHtml(); return; }
    const L = PK || [], rows = L.filter(match), used = {}; L.forEach((x) => { used[x.cat || 'other'] = 1; });
    v.innerHTML = `<div class="pk-top"><button class="pk-back" data-pa="back">‹ Кабінет</button><h1>🔧 Запчастини</h1><button class="pk-add" data-pa="new">+ Додати</button></div>
      <div class="card" style="padding:12px 14px"><input id="tbx-pk-q" type="search" placeholder="Пошук: колодки, масло, Bosch …" value="${esc(q)}" autocomplete="off">
      <button class="pk-sh${GAR ? ' on' : ''}" data-pa="share"><span style="font-size:18px">👥</span><span>${GAR ? 'Спільний список' + (GAR.emails.length ? ' з ' + esc(GAR.emails.map((m) => m.split('@')[0]).join(', ')) : '') + '<small>Код для друга: ' + esc(GAR.code) + (GAR.emails.length ? '' : ' · друг ще не приєднався') + '</small>' : 'Поділитися з другом<small>Однакові машини? Ведіть один список разом</small>'}</span></button>
      ${L.length ? '<div class="pk-chips"><button data-pa="cat" data-c="" class="' + (cat ? '' : 'on') + '">Усі ' + L.length + '</button>' + PK_CATS.filter((c) => used[c[0]]).map((c) => `<button data-pa="cat" data-c="${c[0]}" class="${cat === c[0] ? 'on' : ''}">${c[1]} ${c[2]}</button>`).join('') + '</div>' : ''}</div>
      ${msg ? '<div class="msg" style="color:#178a4c;text-align:center;margin:0 0 8px">' + esc(msg) + '</div>' : ''}
      ${PK === null ? '<div class="pk-empty">⏳ Завантажую…</div>' : rows.length ? rows.map(itemHtml).join('') : L.length ? '<div class="pk-empty">Нічого не знайдено.</div>' : '<div class="pk-empty">Тут будуть запчастини, які ти купував для авто: точна модель, артикул, де купив і на якому пробігу. Наступного разу просто відкриєш і купиш те саме.<br><br><button class="pk-add" data-pa="new">+ Додати першу</button></div>'}`;
    const qi = v.querySelector('#tbx-pk-q');
    qi.addEventListener('input', () => { q = qi.value.trim(); const pos = qi.selectionStart; draw(); const n = v.querySelector('#tbx-pk-q'); n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} });
  }
  v.addEventListener('input', (e) => { const k = e.target.getAttribute && e.target.getAttribute('data-pk'); if (k && form) form[k] = e.target.value; });
  v.addEventListener('change', (e) => { const k = e.target.getAttribute && e.target.getAttribute('data-pk'); if (k && form) form[k] = e.target.value; });
  v.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-pa]'); if (!b) return; const a = b.getAttribute('data-pa');
    if (a === 'back') { back(); return; }
    if (a === 'new') { form = { cat: cat || 'brakes', date: today() }; msg = ''; draw(); ov.scrollTop = 0; return; }
    if (a === 'cancel') { form = null; draw(); return; }
    if (a === 'cat') { cat = b.getAttribute('data-c'); draw(); return; }
    if (a === 'share') { if (await garageFlow()) { PK = null; msg = ''; draw(); try { await partsLoad(); } catch (er) { PK = PK || []; } } draw(); return; }
    if (a === 'url') { e.preventDefault(); window.open(b.getAttribute('href'), isNative() ? '_system' : '_blank'); return; }
    if (a === 'copy') { const t = b.getAttribute('data-v'); try { await navigator.clipboard.writeText(t); tbxToast('Скопійовано: ' + t, 2500); } catch (er) { tbDialog({ title: 'Артикул', value: t, ok: 'Готово' }); } return; }
    const x = (PK || []).find((r) => r.id === b.getAttribute('data-id'));
    if (a === 'edit' && x) { form = Object.assign({}, x); if (form.price != null && form.price !== '') form.price = String(form.price).replace('.', ','); msg = ''; draw(); ov.scrollTop = 0; return; }
    if (a === 'del' && x) {
      if (!(await tbDialog({ title: 'Видалити запчастину?', text: (x.name || pkCat(x.cat)[2]) + (x.model ? ' – ' + x.model : ''), ok: 'Видалити', cancel: 'Скасувати', danger: true }))) return;
      try { await partDel(x.id); PK = PK.filter((r) => r.id !== x.id); msg = 'Видалено'; } catch (er) { msg = ''; tbxToast('Не вдалося видалити', 3000); } draw(); return; }
    if (a === 'save') {
      const m = v.querySelector('#tbx-pk-m'), f = form;
      if (!String(f.name || '').trim() && !String(f.model || '').trim()) { m.textContent = 'Впиши, що це, або модель / артикул.'; return; }
      const pr = String(f.price || '').trim().replace(',', '.'), price = pr === '' ? '' : (isNaN(parseFloat(pr)) ? '' : Math.round(parseFloat(pr) * 100) / 100);
      let url = String(f.url || '').trim(); if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url;
      const d = { cat: f.cat || 'other', name: String(f.name || '').trim(), model: String(f.model || '').trim(), oe: String(f.oe || '').trim(), spec: String(f.spec || '').trim(),
        shop: String(f.shop || '').trim(), price, date: f.date || '', km: String(f.km || '').replace(/\D/g, ''), url, note: String(f.note || '').trim(), by: f.by || USER.email };
      const id = f.id || 'p' + Date.now().toString(36);
      b.disabled = true; m.textContent = '⏳ Зберігаю…';
      try { await partSave(id, d); const nx = Object.assign({ id }, d); PK = (PK || []).filter((r) => r.id !== id).concat([nx]);
        PK.sort((a1, b1) => String(b1.date || '').localeCompare(String(a1.date || '')) || String(b1.id).localeCompare(String(a1.id)));
        form = null; msg = 'Збережено ✓'; draw(); ov.scrollTop = 0; }
      catch (er) { b.disabled = false; m.textContent = 'Не вдалося зберегти: ' + ((er && er.message) || er); }
    }
  });
  draw();
  partsLoad().then(() => { if (v.isConnected && !form) draw(); }).catch(() => { if (v.isConnected && !form) { PK = PK || []; msg = ''; v.querySelector('.pk-empty') && (v.querySelector('.pk-empty').textContent = 'Не вдалося завантажити – перевір інтернет.'); } });
}
/* "TB Transport · версія 1.123 · сторінки 8d685e8" – the app (APK) number and the pages' update */
async function showVersion(el) {
  if (!el) return;
  const parts = ['TB Transport'];
  try {
    if (isNative()) {
      const { App } = await import('@capacitor/app');
      const i = await Promise.race([App.getInfo(), new Promise((r) => setTimeout(() => r(null), 3000))]);
      parts.push(i && i.build ? 'версія 1.' + i.build : 'версія ?');
    }
  } catch (e) { parts.push('версія ?'); }
  const pv = (() => { try { return new URL(document.querySelector('script[src*="shim.js"]').src).searchParams.get('v') || ''; } catch (e) { return ''; } })();
  if (pv) parts.push('сторінки ' + pv.slice(0, 7));
  el.textContent = parts.join(' · ');
}
const CAB_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>';
/* The "Кабінет" tab is added the moment the bottom menu appears (not after sign-in),
   so the menu never jumps from 4 to 5 tabs when you switch pages. */
/* close whatever is open inside the cabinet (its own «back» does the cleaning up) */
function cabHome(ov) {
  const main = ov.querySelector('.w');
  for (let i = 0; i < 5; i++) {
    const sub = [...ov.children].filter((x) => x !== main && x.classList.contains('w')).pop(); if (!sub) break;
    const b = sub.querySelector('[data-cv=back],[data-an=back],[data-ia=back],[data-pa=cancel],[data-pa=back],[data-x=back]');
    if (b) b.click(); else { sub.remove(); main.style.display = ''; } /* still loading */
  }
  ov.scrollTop = 0;
}
let CAB_ADDED = false;
function accountButton() {
  if (CAB_ADDED || PUBLIC) return; CAB_ADDED = true;
  let tab = null, prevOn = null;
  let navEl = null;
  function close() {
    document.documentElement.classList.remove('tbx-lock'); const ov = document.querySelector('.tbx-cab'); if (ov) ov.remove();
    if (navEl) navEl.querySelectorAll('a.on').forEach((x) => { if (x !== prevOn) x.classList.remove('on'); });
    if (prevOn) prevOn.classList.add('on');
  }
  window.tbHidden = () => { if (document.querySelector('.tbx-cab')) close(); };
  function attach(nav) {
    if (nav.querySelector('.tbx-tab')) return; navEl = nav;
    tab = document.createElement('a'); tab.className = 'tbx-tab'; tab.href = '#'; tab.innerHTML = '<span class="ic">' + CAB_ICON + '</span>Кабінет';
    tab.addEventListener('click', async (e) => {
      e.preventDefault();
      const op = document.querySelector('.tbx-cab'); if (op) { cabHome(op); return; } /* already here: its main page, never another tab */
      prevOn = nav.querySelector('a.on:not(.tbx-tab)'); if (prevOn) prevOn.classList.remove('on'); tab.classList.add('on');
      if (!USER) await READY; if (PUBLIC || !USER) { close(); return; }
      document.documentElement.classList.add('tbx-lock'); cabinet();
    });
    nav.addEventListener('click', (e) => {
      const a = e.target.closest('a'); if (!a || a === tab || !document.querySelector('.tbx-cab')) return;
      if (a.getAttribute('href')) { tab.classList.remove('on'); a.classList.add('on'); return; } /* going to another page: keep the cabinet until it opens */
      close(); e.preventDefault(); e.stopImmediatePropagation();
    }, true);
    nav.appendChild(tab); MK.addTab();
    window.addEventListener('pageshow', (e) => { if (e.persisted && document.querySelector('.tbx-cab')) close(); });
  }
  const found = document.getElementById('tbnav'); if (found) { attach(found); return; }
  const mo = new MutationObserver(() => { const n = document.getElementById('tbnav'); if (n) { mo.disconnect(); attach(n); } });
  mo.observe(document.documentElement, { childList: true, subtree: true });
}

export { accountButton, cabHome, noTable, partsLoad, partsView, showVersion };
