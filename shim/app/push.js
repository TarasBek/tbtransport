/* push – cut out of shim/index.js; shared names come in through the imports below */
import { PAGE, PUBLIC, TOP, USER, sb } from './core.js';
import { OFF } from './data.js';
import { tbDialog } from './dialogs.js';
import { profMe, readStatus } from './export.js';
import { isNative } from './files.js';
import { inboxView } from './inbox.js';
import { APK_URL, MK } from '../index.js';
import { cabHome } from './parts.js';
import { esc } from './ui.js';

/* ---------------- new ideas → a bar and a dot on «Кабінет» for the owner ----------------
   One tab of the app listens (Supabase realtime); the bar is shown in the tab you are looking at. */
const FB_SEEN = () => 'tb_fb_seen_' + (USER ? USER.id : '');
const fbFrames = () => { try { return TOP ? Array.from(TOP.document.querySelectorAll('iframe')).map((f) => f.contentWindow).filter(Boolean) : [window]; } catch (e) { return [window]; } };
const fbVisible = () => { try { if (!TOP) return window; const f = TOP.document.querySelector('iframe.on'); return (f && f.contentWindow) || window; } catch (e) { return window; } };
window.tbFbBadge = (n) => { const t = document.querySelector('.tbx-tab'); if (!t) return; let d = t.querySelector('.tbx-dot'); if (!n) { if (d) d.remove(); return; } if (!d) { d = document.createElement('span'); d.className = 'tbx-dot'; d.style.cssText = 'position:absolute;top:4px;right:calc(50% - 18px);min-width:16px;height:16px;padding:0 4px;box-sizing:border-box;border-radius:8px;background:#e0412f;color:#fff;font:800 10px/16px Manrope,system-ui,sans-serif;text-align:center'; if (getComputedStyle(t).position === 'static') t.style.position = 'relative'; t.appendChild(d); } d.textContent = n > 9 ? '9+' : String(n); };
const openInCab = async (fn) => {
  if (!document.querySelector('.tbx-cab')) { const t = document.querySelector('.tbx-tab'); if (t) t.click(); }
  for (let i = 0; i < 20 && !document.querySelector('.tbx-cab'); i++) await new Promise((r) => setTimeout(r, 100));
  const ov = document.querySelector('.tbx-cab'); if (ov) { cabHome(ov); fn(ov); }
};
window.tbOpenInbox = () => openInCab(inboxView);
window.tbOpenFirms = () => openInCab((ov) => MK.firms(ov));
window.tbFbBar = (n, who) => {
  let bar = document.getElementById('tbx-fb-bar'); if (bar) bar.remove();
  bar = document.createElement('div'); bar.id = 'tbx-fb-bar';
  bar.style.cssText = 'position:fixed;left:10px;right:10px;top:calc(10px + env(safe-area-inset-top));z-index:9450;background:#1c1d1f;color:#fff;border-radius:14px;padding:12px 14px;display:flex;align-items:center;gap:10px;font:700 14px/1.3 Manrope,system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.25)';
  bar.innerHTML = '<span style="flex:1">💡 ' + (n > 1 ? 'Нові ідеї: ' + n : 'Нова ідея' + (who ? ' від ' + esc(who) : '')) + '</span><button data-o style="border:0;border-radius:10px;background:#178a4c;color:#fff;font:inherit;padding:9px 12px">Переглянути</button><button data-x style="border:0;background:none;color:#aaa;font-size:18px;padding:4px">✕</button>';
  bar.querySelector('[data-o]').onclick = () => { bar.remove(); window.tbOpenInbox(); };
  bar.querySelector('[data-x]').onclick = () => bar.remove();
  document.body.appendChild(bar);
};
function fbMarkSeen() { try { localStorage.setItem(FB_SEEN(), new Date().toISOString()); (TOP || window).tbFbCount = 0; } catch (e) {} fbFrames().forEach((w) => { try { w.tbFbBadge && w.tbFbBadge(0); w.document.getElementById('tbx-fb-bar') && w.document.getElementById('tbx-fb-bar').remove(); } catch (e) {} }); }
async function fbUnseen() {
  let since = ''; try { since = localStorage.getItem(FB_SEEN()) || ''; } catch (e) {}
  let q = sb.from('feedback').select('id', { count: 'exact', head: true }).eq('done', false).neq('user_id', USER.id);
  if (since) q = q.gt('created_at', since);
  const { count, error } = await q; return error ? 0 : count || 0;
}
async function fbWatch() {
  const host = TOP || window; if (host.tbFbOwner) { setTimeout(() => window.tbFbBadge(host.tbFbCount || 0), 1500); return; } host.tbFbOwner = PAGE; /* only one tab listens */
  const { data: adm, error } = await sb.rpc('is_app_admin'); if (error || !adm) return;
  const show = (n, who, bar) => { host.tbFbCount = n; fbFrames().forEach((w) => { try { w.tbFbBadge && w.tbFbBadge(n); } catch (e) {} }); if (bar && n) { const w = fbVisible(); try { (w.tbFbBar || window.tbFbBar)(n, who); } catch (e) { window.tbFbBar(n, who); } } };
  const check = async (bar) => show(await fbUnseen(), '', bar);
  check(true);
  sb.channel('feedback-' + Math.random().toString(36).slice(2))
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'feedback' }, async (p) => {
      if (p.new && p.new.user_id === USER.id) return;
      show(await fbUnseen(), p.new && p.new.email, true);
    }).subscribe();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(false); });
}
/* ---------------- push notifications (Firebase): the phone's address goes to push_tokens,
   a Supabase function sends e.g. «💡 Нова ідея» to it. Tapping the notification opens the right place. ---------------- */
async function pushSetup() {
  if (!isNative() || !USER || PUBLIC) return;
  const host = TOP || window; if (host.tbPushOwner) return; host.tbPushOwner = PAGE; /* once per app start */
  try { const r = await window.Capacitor.nativePromise('TbTheme', 'pushReady', {}); if (!r || !r.ready) return; } catch (e) { return; } /* older APK or no Firebase in this build */
  let PN; try { ({ PushNotifications: PN } = await import('@capacitor/push-notifications')); } catch (e) { return; }
  try {
    PN.addListener('registration', async (t) => {
      let build = null; try { const { App } = await import('@capacitor/app'); build = parseInt((await App.getInfo()).build, 10) || null; } catch (e) {}
      const row = { token: t.value, user_id: USER.id, platform: 'android', updated_at: new Date().toISOString() };
      try {
        const { error } = await sb.from('push_tokens').upsert(Object.assign({ app_build: build }, row), { onConflict: 'token' });
        if (error) await sb.from('push_tokens').upsert(row, { onConflict: 'token' }); /* app_build column not added yet */
      } catch (e) {}
    });
    PN.addListener('registrationError', (e) => console.warn('push registration', e));
    let perm = await PN.checkPermissions();
    if (perm.receive === 'prompt' || perm.receive === 'prompt-with-rationale') {
      let asked = false; try { asked = localStorage.getItem('tb_push_asked') === '1'; } catch (e) {}
      if (asked) return;
      try { localStorage.setItem('tb_push_asked', '1'); } catch (e) {}
      const w = fbVisible();
      const ok = await (w.tbDialogX || tbDialog)({ title: '🔔 Увімкнути сповіщення?', text: 'Додаток зможе повідомляти про важливе, навіть коли він закритий: нові ідеї, нагадування. Дозвіл можна змінити в налаштуваннях телефона.', ok: 'Увімкнути', cancel: 'Не зараз' });
      if (!ok) return;
      perm = await PN.requestPermissions();
    }
    if (perm.receive !== 'granted') return;
    try { await PN.createChannel({ id: 'tb', name: 'TB Transport', description: 'Ідеї, нагадування', importance: 4 }); } catch (e) {}
    await PN.register();
  } catch (e) { console.warn('push setup', e); }
}
window.tbDialogX = (o) => tbDialog(o);
/* ---------------- tapping a push notification ----------------
   The listener is added right at start (not after the permission check), and the tap is also written down,
   so it still works if the app reloads its pages at that moment (e.g. right after an update was published). */
const PUSH_PENDING = 'tb_push_pending';
async function pushHandle(d) {
  const done = () => { try { localStorage.removeItem(PUSH_PENDING); } catch (e) {} }; /* only once the person has seen it */
  if (d.kind === 'feedback') { await window.tbOpenInbox(); return done(); }
  if (d.kind === 'load') { done(); return MK.fromPush(d); }
  if (d.kind === 'update') {
    const v = parseInt(d.version, 10) || 0;
    let mine = 0; try { const { App } = await import('@capacitor/app'); mine = parseInt((await App.getInfo()).build, 10) || 0; } catch (e) {}
    if (v && mine && mine >= v) { done(); return tbDialog({ title: 'Остання версія ✓', text: 'У тебе вже версія 1.' + mine + '.', ok: 'Добре' }); }
    const go = await tbDialog({ title: '🆕 Нова версія' + (v ? ' 1.' + v : ''), text: 'Завантаж файл і встанови поверх – усі дані залишаться, вони в хмарі.', ok: 'Встановити', cancel: 'Пізніше' });
    done(); if (go) window.open(APK_URL, '_system');
  }
}
window.tbPushHandle = (d) => pushHandle(d);
function pushRunPending() {
  try {
    if (TOP && TOP.tbCur !== PAGE) return;
    const p = JSON.parse(localStorage.getItem(PUSH_PENDING) || 'null');
    if (!p || Date.now() - p.t > 3 * 60e3) { localStorage.removeItem(PUSH_PENDING); return; }
    setTimeout(() => pushHandle(p.d), 500);
  } catch (e) {}
}
async function pushTapListen() {
  if (!isNative() || !USER || PUBLIC) return;
  const host = TOP || window; if (host.tbPushTapOwner) return; host.tbPushTapOwner = PAGE;
  try {
    const { PushNotifications: PN } = await import('@capacitor/push-notifications');
    PN.addListener('pushNotificationActionPerformed', (a) => {
      const d = (a && a.notification && a.notification.data) || {};
      if (!d.kind) return;
      try { localStorage.setItem(PUSH_PENDING, JSON.stringify({ d, t: Date.now() })); } catch (e) {}
      const w = fbVisible(); setTimeout(() => (w.tbPushHandle || pushHandle)(d), 400);
    });
  } catch (e) {}
}
/* cabinet header: name, company and today's status from the status page */
async function cabHeader(ov) {
  const me = await profMe();
  if (me && me.name) { ov.querySelector('#tbx-nm').textContent = me.name; ov.querySelector('#tbx-av').textContent = me.name[0].toUpperCase(); ov.querySelector('#tbx-co').textContent = me.company || USER.email; return; }
  let st = null;
  try { const r = await readStatus(USER.id); st = r && r.state; } catch (e) {}
  if (!st) st = await OFF.get('status');
  if (!st) return;
  const nm = (st.name || '').trim(), co = (st.company || (st.firm && st.firm.name) || '').trim();
  if (nm) { ov.querySelector('#tbx-nm').textContent = nm; ov.querySelector('#tbx-av').textContent = nm[0].toUpperCase(); }
  ov.querySelector('#tbx-co').textContent = co || USER.email;
}

export { cabHeader, fbMarkSeen, fbVisible, fbWatch, pushRunPending, pushSetup, pushTapListen };
