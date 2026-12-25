/* profile – cut out of shim/index.js; shared names come in through the imports below */
import { CFG, TOP, USER, reloadAll, sb, tr } from './core.js';
import { nbStop } from './convoy.js';
import { deleteAccount, tbDialog, tbxToast } from './dialogs.js';
import { profMe, setProfMe, statusSync } from './export.js';
import { isNative } from './files.js';
import { MK } from '../index.js';
import { cabHeader } from './push.js';
import { esc } from './ui.js';

/* ---------------- 👤 profile: everything about the person in one place ----------------
   name and phone, the company (UID, insurance, bank), the fleet, the role, how to sign in, password, leaving and deleting */
async function profileView(ov) {
  const main = ov.querySelector('.w'); main.style.display = 'none';
  const v = document.createElement('div'); v.className = 'w'; ov.appendChild(v); ov.scrollTop = 0;
  const back = () => { v.remove(); main.style.display = ''; cabHeader(ov); };
  const mk = MK.on(), app = USER.app_metadata || {}, prov = app.providers || (app.provider ? [app.provider] : []), google = prov.includes('google'), pass = prov.includes('email') || !google;
  let me = mk ? await profMe(true) : null, msg = '', pwOpen = false, fl = null, refN = null;
  if (mk) sb.rpc('tb_ref_stats').then(({ data }) => { if (!data) return; refN = data; const sm = v.querySelector('[data-x=invite] small'); /* only the line: what is typed above stays */
    if (sm) sm.textContent = tr('Запрошено') + ': ' + data.n + (data.active ? ' · ' + tr('активні') + ': ' + data.active : ''); });
  if (mk && me && me.role === 'driver') { try { const { data } = await sb.rpc('tb_fleet_list'); fl = data; } catch (e) {} }
  const LG = MK.role() === 'logist', st = me && me.vat ? (me.vat_status === 'ok' ? '✅ ' + tr('перевірено') : me.vat_status === 'no' ? '⚠️ ' + tr('UID не підтверджено') : '🔎 ' + tr('перевіряється')) : tr('не заповнено');
  const row = (a, i, t, sm) => `<button class="row" data-x="${a}"><span class="i">${i}</span><span class="t">${t}${sm ? `<small>${esc(sm)}</small>` : ''}</span><span class="g">›</span></button>`;
  function draw() {
    const nm = (me && me.name) || '', ini = esc(((nm || USER.email || '?')[0] || '?').toUpperCase());
    v.innerHTML = `<button class="tbx-link" data-x="back" style="margin:0 0 10px;font-size:15px">‹ Кабінет</button><h1>Профіль</h1>
      <div class="card me"><div class="av">${ini}</div><div style="min-width:0;flex:1"><div class="em">${esc(nm || USER.email)}</div><div class="sm">${esc(USER.email || '')}<br>${tr('Вхід')}: ${[google && 'Google', pass && tr('e-mail і пароль')].filter(Boolean).join(' · ')}</div></div></div>
      ${mk ? `<div class="card"><h3 style="margin:0 0 2px;font-size:16px">👤 ${tr('Особисте')}</h3><div class="sm" style="margin:0">${tr('Бачать логісти й водії, з якими ти домовився про вантаж, і сторінка статусу.')}</div>
        <label>Ім'я</label><input id="pf-name" maxlength="60" autocomplete="name" value="${esc(nm)}">
        <label>Телефон (WhatsApp)</label><input id="pf-phone" type="tel" autocomplete="tel" placeholder="+43 660 1234567" value="${esc(me && me.phone ? '+' + me.phone : '')}">
        ${LG ? '' : `<label>Авто</label><input id="pf-veh" maxlength="80" placeholder="Fiat Doblo, 750 kg" value="${esc((me && me.vehicle) || '')}">`}
        <button class="btn" data-x="save">Зберегти</button><div class="msg" style="min-height:0">${esc(msg)}</div></div>` : ''}
      <div class="card" style="padding-top:6px;padding-bottom:6px">
        ${mk ? row('firm', '🏢', tr('Моя фірма'), [me && me.company, st].filter(Boolean).join(' · ')) : ''}
        ${mk && !LG ? row('fleet', '🚚', tr('Мій флот'), fl && fl.owner ? tr('водій фірми') + ' ' + (fl.owner.company || fl.owner.name || '') : fl && fl.crew && fl.crew.length ? fl.crew.length + ' ' + tr('водіїв') : tr('додай своїх водіїв')) : ''}
        ${mk && me && me.admin ? `<div class="row" style="cursor:default"><span class="i">🔁</span><span class="t">Я</span><span class="seg">${[['driver', 'Водій'], ['logist', 'Логіст']].map((r) => `<button type="button" data-ro="${r[0]}"${r[0] === MK.role() ? ' class="on"' : ''}>${r[1]}</button>`).join('')}</span></div>` : ''}
        ${mk ? row('invite', '📨', tr('Запросити людей'), refN == null ? tr('логістів і водіїв, яких знаєш') : tr('Запрошено') + ': ' + refN.n + (refN.active ? ' · ' + tr('активні') + ': ' + refN.active : '')) : ''}
        <button class="row" data-x="pw"${pwOpen ? '' : ' style="border-bottom:0"'}><span class="i">🔑</span><span class="t">${pass ? 'Змінити пароль' : 'Додати пароль'}${pass ? '' : `<small>${tr('щоб входити й без Google')}</small>`}</span><span class="g">${pwOpen ? '⌄' : '›'}</span></button>
        ${pwOpen ? `<div class="pw" style="border-bottom:0"><label>Новий пароль</label><input id="pf-p1" type="password" autocomplete="new-password"><label>Повтори пароль</label><input id="pf-p2" type="password" autocomplete="new-password"><button class="btn" data-x="psave">Зберегти пароль</button><div class="msg" id="pf-pm"></div></div>` : ''}
      </div>
      <div class="card" style="padding-top:6px;padding-bottom:6px">
        <button class="row" data-x="out"><span class="i">🚪</span><span class="t">Вийти з акаунта</span><span class="g">›</span></button>
        <button class="row" data-x="del" style="border-bottom:0;color:#c93c3c"><span class="i">🗑</span><span class="t">Видалити акаунт<small>${tr('назавжди, разом з усіма даними')}</small></span><span class="g">›</span></button>
      </div>`;
  }
  v.addEventListener('click', async (ev) => {
    const ro = ev.target.closest('[data-ro]'); if (ro) return MK.switchRole(ro.getAttribute('data-ro'));
    const b = ev.target.closest('[data-x]'); if (!b) return; const a = b.getAttribute('data-x');
    if (a === 'back') return back();
    if (a === 'save') {
      const name = v.querySelector('#pf-name').value.trim(), ph = MK.phoneOf(v.querySelector('#pf-phone').value), veh = v.querySelector('#pf-veh') ? v.querySelector('#pf-veh').value.trim() : '';
      if (!name) { msg = tr('Впиши ім’я.'); return draw(); }
      if (!ph) { msg = tr('Перевір телефон: з кодом країни, наприклад +43 660 1234567.'); return draw(); }
      b.disabled = true;
      try { me = await MK.meSave({ name, phone: ph, vehicle: veh, company: me && me.company }); setProfMe(me); msg = ''; tbxToast('✓ ' + tr('Збережено'), 1500); statusSync(); } catch (e) { msg = tr('Не вдалося') + ': ' + String((e && e.message) || e); }
      return draw();
    }
    if (a === 'firm') { await MK.firm(); me = await profMe(true); statusSync(); return draw(); }
    if (a === 'fleet') return MK.fleet(async () => { try { const { data } = await sb.rpc('tb_fleet_list'); fl = data; } catch (e) {} draw(); });
    if (a === 'invite') { const lg = MK.role() === 'logist', u = (CFG.LINK_BASE_URL || CFG.PUBLIC_BASE_URL).replace(/\/$/, '') + '/?ref=' + USER.id.slice(0, 8);
      return shareUrl('TB Transport', tr(lg ? 'Я викладаю вантажі на TB Transport – біржі для бусів до 3,5 т. Реєструйся, і зможеш брати мої вантажі:' : 'Я на TB Transport – біржі вантажів для бусів до 3,5 т. Виклади вантаж, і водії поруч одразу його побачать:'), u); }
    if (a === 'pw') { pwOpen = !pwOpen; draw(); if (pwOpen) v.querySelector('#pf-p1').focus(); return; }
    if (a === 'psave') {
      const m = v.querySelector('#pf-pm'), p1 = v.querySelector('#pf-p1').value, p2 = v.querySelector('#pf-p2').value; m.style.color = '#b87300';
      if (p1.length < 6) { m.textContent = tr('Пароль – щонайменше 6 символів.'); return; }
      if (p1 !== p2) { m.textContent = tr('Паролі не збігаються.'); return; }
      m.textContent = '⏳ …'; const { error } = await sb.auth.updateUser({ password: p1 });
      if (error) { m.textContent = tr('Не вдалося') + ': ' + error.message; return; }
      m.style.color = '#178a4c'; m.textContent = tr('Пароль збережено') + ' ✓'; v.querySelector('#pf-p1').value = ''; v.querySelector('#pf-p2').value = ''; return;
    }
    if (a === 'out') { if (await tbDialog({ title: 'Вийти з акаунта?', text: 'Твої дані залишаться в хмарі – увійдеш знову тим самим e-mail.', ok: 'Вийти', cancel: 'Скасувати', danger: true })) { await nbStop(); await sb.auth.signOut(); reloadAll(); } return; }
    if (a === 'del') return deleteAccount();
  });
  draw();
}
/* from another page (status, loads): open the cabinet straight on the profile */
window.tbProfile = () => { const t = document.querySelector('.tbx-tab'); if (t && !document.querySelector('.tbx-cab')) t.click(); let n = 0; const go = () => { const ov = document.querySelector('.tbx-cab'); if (ov) return profileView(ov); if (n++ < 40) setTimeout(go, 50); }; go(); };
/* any link through the phone's share menu, otherwise copied */
async function shareUrl(title, text, url) {
  try {
    if (isNative()) { const { Share } = await import('@capacitor/share'); await Share.share({ title, text, url, dialogTitle: title }); return; }
    if (navigator.share) { await navigator.share({ title, text, url }); return; }
  } catch (e) { if (e && /cancel/i.test(String(e.message || e))) return; }
  let ok = true; try { await navigator.clipboard.writeText(text + '\n' + url); } catch (e) { ok = false; }
  tbDialog({ title: ok ? 'Посилання скопійовано ✓' : 'Посилання', text: ok ? 'Встав його в чат.' : 'Скопіюй його:', value: url, ok: 'Готово' });
}
/* «Поділитися статусом»: the phone's own share menu (Telegram, WhatsApp, …), otherwise copy */
async function shareStatus() {
  const url = window.TB_PUBLIC_URL; if (!url) return tbDialog({ title: 'Посилання ще немає', text: 'Спершу збережи свій статус на вкладці «Статус».', ok: 'Добре' });
  /* what the logist receives is always English, whatever language the app is in */
  const text = 'My status and available dates (updated automatically):', title = 'My status – TB Transport';
  try {
    if (isNative()) { const { Share } = await import('@capacitor/share'); await Share.share({ title, text, url, dialogTitle: tr('Надіслати логісту') }); return; }
    if (navigator.share) { await navigator.share({ title, text, url }); return; }
  } catch (e) { if (e && /cancel/i.test(String(e.message || e))) return; }
  let ok = true; try { await navigator.clipboard.writeText(text + '\n' + url); } catch (e) { ok = false; }
  tbDialog({ title: ok ? 'Посилання скопійовано ✓' : 'Посилання для логістів', text: ok ? 'Встав його логісту в чат.' : 'Скопіюй його:', value: url, ok: 'Готово' });
}
async function pushPerm() {
  if (!isNative()) return 'web';
  try { const r = await window.Capacitor.nativePromise('TbTheme', 'pushReady', {}); if (!r || !r.ready) return 'old'; } catch (e) { return 'old'; }
  try { const { PushNotifications: PN } = await import('@capacitor/push-notifications'); return (await PN.checkPermissions()).receive; } catch (e) { return 'old'; }
}
async function notifState(el) {
  if (!el) return; const p = await pushPerm();
  el.textContent = p === 'granted' ? 'увімкнено ✓' : p === 'web' ? 'лише в додатку' : p === 'old' ? 'онови додаток' : 'вимкнено';
}
async function pushEnable(el) {
  const p = await pushPerm();
  if (p === 'web') return tbDialog({ title: '🔔 Сповіщення', text: 'Сповіщення працюють у додатку на телефоні.', ok: 'Добре' });
  if (p === 'old') return tbDialog({ title: '🔔 Сповіщення', text: 'У цій версії додатка ще немає сповіщень – встанови останню (Перевірити оновлення внизу Кабінету).', ok: 'Добре' });
  const { PushNotifications: PN } = await import('@capacitor/push-notifications');
  let r = p;
  if (r !== 'granted') r = (await PN.requestPermissions()).receive;
  if (r !== 'granted') { notifState(el); return tbDialog({ title: 'Сповіщення вимкнені', text: 'Телефон не дозволяє їх показувати. Увімкни в налаштуваннях: Налаштування → Програми → TB Transport → Сповіщення.', ok: 'Зрозуміло' }); }
  try { await PN.createChannel({ id: 'tb', name: 'TB Transport', description: 'Ідеї, нагадування', importance: 4 }); } catch (e) {}
  try { await PN.register(); } catch (e) {}
  notifState(el);
  if (p === 'granted') tbDialog({ title: 'Сповіщення увімкнені ✓', text: 'Ти отримуватимеш повідомлення про нові версії' + ((TOP || window).tbFbOwner ? ' і нові ідеї' : '') + '.', ok: 'Добре' });
  else tbxToast('🔔 Сповіщення увімкнено', 3000);
}

export { notifState, profileView, pushEnable, shareStatus, shareUrl };
