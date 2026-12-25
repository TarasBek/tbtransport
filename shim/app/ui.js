/* ui – cut out of shim/index.js; shared names come in through the imports below */
import { CFG, LANG, langSelect, sb, setLang } from './core.js';
import { MK } from '../index.js';

/* ---------------- small UI helpers (same look as the pages) ---------------- */
const CSS = `
.tbx-ov{position:fixed;inset:0;z-index:9999;background:#f3f1ec;display:flex;align-items:flex-start;justify-content:center;overflow:auto;font-family:Manrope,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1c1d1f}
.tbx-box{width:100%;max-width:420px;margin:48px 16px;background:rgba(255,255,255,.9);border:1px solid #e6e2da;border-radius:18px;padding:22px}
.tbx-box h1{font-size:20px;margin:0 0 4px;font-weight:800}.tbx-box p{color:#6b6e73;font-size:14px;margin:0 0 14px;line-height:1.45}
.tbx-box label{display:block;font-size:13px;font-weight:700;color:#6b6e73;margin:12px 0 6px}
.tbx-box input{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:11px 12px;border:1px solid #e6e2da;border-radius:12px;background:#fff}
.tbx-btn{display:block;width:100%;margin-top:16px;font:inherit;font-weight:800;font-size:15px;padding:12px;border-radius:14px;border:0;cursor:pointer;background:#1c1d1f;color:#fff}
.tbx-role{display:grid;grid-template-columns:1fr 1fr;gap:8px}.tbx-role button{font:inherit;font-weight:800;font-size:15px;min-height:48px;border-radius:12px;border:2px solid #e6e2da;background:#fff;color:#6b6e73;cursor:pointer}.tbx-role button.on{border-color:#1c1d1f;color:#1c1d1f;background:#f3f1ec}
.tbx-g{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;margin-top:14px;font:inherit;font-weight:800;font-size:15px;padding:12px;border-radius:14px;border:1px solid #dadce0;cursor:pointer;background:#fff;color:#1c1d1f}
.tbx-or{display:flex;align-items:center;gap:10px;color:#8a8d92;font-size:13px;margin:14px 0 2px}.tbx-or::before,.tbx-or::after{content:"";flex:1;height:1px;background:#e6e2da}
.tbx-link{background:none;border:0;color:#1d4f9c;font:inherit;font-weight:700;font-size:14px;margin-top:12px;cursor:pointer;padding:0}
.tbx-msg{min-height:20px;margin-top:10px;font-size:14px;font-weight:700;color:#b87300}
.tbx-fab{position:fixed;bottom:96px;right:12px;opacity:.9;z-index:9000;border:1px solid #e6e2da;background:#fff;border-radius:999px;width:42px;height:42px;font-size:19px;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.08)}
.tbx-menu{position:fixed;bottom:146px;right:12px;z-index:9001;background:#fff;border:1px solid #e6e2da;border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.12);padding:8px;min-width:230px;font-family:Manrope,system-ui,sans-serif}
.tbx-menu div{padding:8px 10px;font-size:13px;color:#6b6e73;word-break:break-all}.tbx-menu button{display:block;width:100%;text-align:left;background:none;border:0;font:inherit;font-weight:700;font-size:14px;padding:10px;border-radius:10px;cursor:pointer;color:#1c1d1f}
.tbx-menu button:hover{background:#f3f1ec}`;
function addCss() { const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); }
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function configMissing() {
  return !CFG.SUPABASE_URL || !CFG.SUPABASE_ANON_KEY;
}

/* Google: in the app – the Android account picker (native TbGoogle plugin, an ID token for Supabase);
   on the website – the usual Google page and back. The client ID is public (it is the Web client in Google Cloud). */
const GOOGLE_WEB_ID = '670388610607-bsv7mosfbivedkvj1qsohtt2rhphbo7q.apps.googleusercontent.com';
async function googleSignIn(role) {
  const C = window.Capacitor;
  if (C && C.isNativePlatform && C.isNativePlatform()) {
    if (!C.isPluginAvailable || !C.isPluginAvailable('TbGoogle')) throw new Error('old_apk');
    const raw = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
    const hashed = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))), (b) => b.toString(16).padStart(2, '0')).join('');
    const r = await C.nativePromise('TbGoogle', 'signIn', { clientId: GOOGLE_WEB_ID, nonce: hashed });
    const { data, error } = await sb.auth.signInWithIdToken({ provider: 'google', token: r.idToken, nonce: raw });
    if (error) throw error;
    if (role && data.user && !(data.user.user_metadata || {}).tb_role) { try { await sb.auth.updateUser({ data: { tb_role: role } }); } catch (e) {} }
    return data.user;
  }
  /* back to this page on its own (not in the app shell): it stores the sign-in and opens the shell again */
  const back = location.href.split('#')[0].replace(/[?&]tbg=1/, '') + (location.search ? '&' : '?') + 'tbg=1';
  const { data, error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: back, skipBrowserRedirect: true } });
  if (error) throw error;
  (window.top || window).location.href = data.url; /* Google does not open inside a frame */
  return null;
}

function loginScreen() {
  return new Promise((resolve) => {
    const ov = document.createElement('div'); ov.className = 'tbx-ov';
    let mode = 'in', mkUp = false, asRole = 'driver';
    const draw = (msg) => {
      ov.innerHTML = `<div class="tbx-box"><div style="float:right;width:140px;margin-top:-4px">${langSelect('tbx-lang0')}</div><h1>🚐 TB Transport</h1>
        <p>${mode === 'in' ? 'Увійди у свій акаунт. Дані зберігаються в хмарі – на будь-якому телефоні все те саме.' : 'Створи акаунт – у тебе будуть свої поїздки, витрати, маршрути й сторінка статусу.'}</p>
        ${mode === 'up' && mkUp ? `<label>Хто ти?</label><div class="tbx-role">${[['driver', '🚐 Водій'], ['logist', '📦 Логіст']].map((r) => `<button type="button" data-ro="${r[0]}"${r[0] === asRole ? ' class="on"' : ''}>${r[1]}</button>`).join('')}</div>` : ''}
        ${configMissing() ? '<p style="color:#c93c3c;font-weight:700">Додаток ще не налаштований: у www/config.js немає даних Supabase.</p>' : ''}
        <button type="button" class="tbx-g" id="tbx-gg"><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.2l7.9 6.2C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C1 16.6 0 20.2 0 24s1 7.4 2.7 10.8l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.1 1.4-4.9 2.3-8.2 2.3-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.2C6.6 42.6 14.6 48 24 48z"/></svg><span>Увійти через Google</span></button>
        <div class="tbx-or">або e-mail</div>
        <label>E-mail</label><input id="tbx-e" type="email" autocomplete="email" inputmode="email">
        <label>Пароль</label><input id="tbx-p" type="password" autocomplete="${mode === 'in' ? 'current-password' : 'new-password'}">
        <button class="tbx-btn" id="tbx-go">${mode === 'in' ? 'Увійти' : 'Створити акаунт'}</button>
        <button class="tbx-link" id="tbx-sw">${mode === 'in' ? 'Немає акаунта? Зареєструватися' : 'Вже є акаунт? Увійти'}</button>
        ${mode === 'in' ? '<br><button class="tbx-link" id="tbx-fg">Забув пароль</button>' : ''}
        <div class="tbx-msg" id="tbx-m">${esc(msg || '')}</div></div>`;
      const m = ov.querySelector('#tbx-m');
      ov.querySelector('#tbx-sw').onclick = () => { mode = mode === 'in' ? 'up' : 'in'; draw(); if (mode === 'up' && !mkUp) MK.signUpOn().then((y) => { if (!y || !ov.isConnected) return; mkUp = true; if (mode !== 'up') return; const e = ov.querySelector('#tbx-e').value, p = ov.querySelector('#tbx-p').value; draw(); ov.querySelector('#tbx-e').value = e; ov.querySelector('#tbx-p').value = p; }); };
      ov.querySelectorAll('[data-ro]').forEach((b) => { b.onclick = () => { asRole = b.getAttribute('data-ro'); ov.querySelectorAll('[data-ro]').forEach((x) => x.classList.toggle('on', x === b)); }; });
      { const ls = ov.querySelector('#tbx-lang0'); if (ls) ls.onchange = () => { if (ls.value !== LANG) setLang(ls.value); }; }
      ov.querySelector('#tbx-gg').onclick = async () => {
        m.textContent = '⏳ …';
        try { const u = await googleSignIn(mkUp && mode === 'up' ? asRole : null); if (u) { ov.remove(); resolve(u); } }
        catch (e) { const c = String((e && (e.message || e.code)) || e); m.textContent = /cancel/i.test(c) ? '' : /old_apk/.test(c) ? 'Онови додаток, щоб увійти через Google.' : /network|fetch/i.test(c) ? 'Немає інтернету.' : 'Не вдалося увійти через Google: ' + c; }
      };
      const fg = ov.querySelector('#tbx-fg');
      if (fg) fg.onclick = async () => {
        const e = ov.querySelector('#tbx-e').value.trim(); if (!e) { m.textContent = 'Впиши e-mail.'; return; }
        const base = (CFG.PUBLIC_BASE_URL || (location.origin + location.pathname.replace(/\/[^/]*$/, ''))).replace(/\/$/, '');
        const { error } = await sb.auth.resetPasswordForEmail(e, { redirectTo: base + '/reset.html' });
        m.textContent = error ? 'Не вдалося: ' + error.message : 'Лист для зміни пароля надіслано.';
      };
      ov.querySelector('#tbx-go').onclick = async () => {
        const e = ov.querySelector('#tbx-e').value.trim(), p = ov.querySelector('#tbx-p').value;
        if (!e || !p) { m.textContent = 'Впиши e-mail і пароль.'; return; }
        if (mode === 'up' && p.length < 6) { m.textContent = 'Пароль – щонайменше 6 символів.'; return; }
        m.textContent = '⏳ …';
        const base = (CFG.PUBLIC_BASE_URL || (location.origin + location.pathname.replace(/\/[^/]*$/, ''))).replace(/\/$/, '');
        /* the confirmation link from the e-mail opens reset.html, which says "пошту підтверджено" */
        const r = mode === 'in' ? await sb.auth.signInWithPassword({ email: e, password: p }) : await sb.auth.signUp({ email: e, password: p, options: { emailRedirectTo: base + '/reset.html', data: mkUp ? { tb_role: asRole } : undefined } });
        if (r.error) { m.textContent = r.error.message === 'Invalid login credentials' ? 'Невірний e-mail або пароль.' : 'Помилка: ' + r.error.message; return; }
        /* the e-mail already has an account (also one made with Google): Supabase answers without an error, but with no new identity */
        if (mode === 'up' && r.data.user && Array.isArray(r.data.user.identities) && !r.data.user.identities.length) { mode = 'in'; draw('Ця пошта вже зареєстрована. Увійди через Google або паролем; якщо пароля немає, натисни «Забув пароль».'); return; }
        if (!r.data.session) { m.textContent = 'Акаунт створено. Підтверди e-mail з листа, потім увійди.'; mode = 'in'; return; }
        ov.remove(); resolve(r.data.session.user);
      };
    };
    draw(); document.body.appendChild(ov);
  });
}

export { addCss, esc, loginScreen };
