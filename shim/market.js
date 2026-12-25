/* 📦 Вантажі (loads.html + supabase/market.sql).
   Driver: board of loads from all logists, «I'm free», own jobs. Logist: own loads, free drivers on a map.
   Every text goes through tr() itself, the page is marked data-noi18n: what people typed is never translated. */
import { buildXlsx, excelDate, S as XS } from './xlsx.js';
import qrcode from 'qrcode-generator';
const KEY_ON = 'tb_mk', KEY_ROLE = 'tb_role', KEY_VIEW = 'tb_mk_view';
export const MK_CSS = `
.mk{max-width:640px;margin:0 auto;padding:18px 12px 24px;font-family:Manrope,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1c1d1f;box-sizing:border-box}.mk *{box-sizing:border-box}
.mk h1{font-size:22px;font-weight:800;margin:4px 0 14px;letter-spacing:-.01em}.mk h2{font-size:13px;font-weight:800;color:#6b6e73;margin:18px 4px 8px}
.mk-c{background:#fff;border:1px solid #e6e2da;border-radius:16px;padding:14px;margin-bottom:10px}.mk-c.me{border:2px solid #257de0}
.mk-r{font-size:17px;font-weight:800;line-height:1.3;overflow-wrap:anywhere}.mk-r i{font-style:normal;color:#a19c93}
.mk-top{display:flex;justify-content:space-between;gap:12px;align-items:flex-start}.mk-p{font-size:18px;font-weight:800;white-space:nowrap;text-align:right}.mk-p small{display:block;font-size:12px;font-weight:700;color:#6b6e73}
.mk-s{font-size:14px;line-height:1.5;color:#6b6e73;font-weight:600;margin-top:6px;overflow-wrap:anywhere}.mk-s b{color:#1c1d1f}.mk-n{font-size:14px;line-height:1.45;margin-top:8px;white-space:pre-line;overflow-wrap:anywhere}
.mk-tag{display:inline-block;font-size:12px;font-weight:800;border-radius:999px;padding:5px 10px;margin-bottom:8px;background:#f3f1ec;color:#6b6e73}.mk-tag.g{background:#e5f5ec;color:#178a4c}.mk-tag.b{background:#eef3fb;color:#1d4f9c}.mk-tag.r{background:#fbe9e9;color:#c93c3c}
.mk-b{display:flex;gap:8px;margin-top:12px}.mk-b>*{flex:1;min-width:0}
.mk button{font:inherit;cursor:pointer}.mk .mb{display:flex;align-items:center;justify-content:center;gap:6px;min-height:48px;border-radius:14px;border:0;background:#1c1d1f;color:#fff;font-weight:800;font-size:15px;line-height:1.2;text-decoration:none;padding:6px 10px;width:100%}
.mk .mb.g{background:#178a4c}.mk .mb.w{background:#fff;color:#1c1d1f;border:1px solid #e6e2da}.mk .mb:disabled{opacity:.5}
.mk .ml{border:0;background:none;color:#1d4f9c;font-weight:800;font-size:14px;padding:10px 4px 0}.mk .ml.r{color:#c93c3c}
.mk-g{display:grid;grid-template-columns:1fr 1fr;gap:4px;background:#e9e5dd;border-radius:14px;padding:4px;margin-bottom:12px}.mk-g button{border:0;background:none;min-height:44px;border-radius:11px;font-weight:800;font-size:15px;color:#6b6e73}.mk-g button.on{background:#fff;color:#1c1d1f}
.mk-f{display:flex;align-items:center;gap:12px}.mk-f>div{flex:1;min-width:0}.mk-sw{flex:none;width:56px;height:32px;border-radius:999px;border:0;background:#d5d0c6;position:relative;padding:0}.mk-sw::after{content:'';position:absolute;left:3px;top:3px;width:26px;height:26px;border-radius:50%;background:#fff;transition:transform .15s}.mk-sw.on{background:#178a4c}.mk-sw.on::after{transform:translateX(24px)}
.mk label,.mk-pf label{display:block;font-size:13px;font-weight:700;color:#6b6e73;margin:12px 0 6px}
.mk input,.mk select,.mk textarea{width:100%;font:inherit;font-size:16px;height:48px;padding:0 12px;border:1px solid #e6e2da;border-radius:12px;background:#fff;color:#1c1d1f}.mk textarea{height:auto;min-height:84px;padding:11px 12px;resize:vertical}
.mk .g2{display:grid;grid-template-columns:1fr 1fr;gap:8px}.mk .g2>div{min-width:0}
.mk-ac{border:1px solid #e6e2da;border-radius:12px;margin-top:4px;overflow:hidden;background:#fff}.mk-ac button{display:block;width:100%;text-align:left;border:0;border-bottom:1px solid #f0ede7;background:none;padding:12px;font-size:15px;font-weight:600;color:#1c1d1f}.mk-ac button:last-child{border-bottom:0}
.mk-e{color:#6b6e73;font-size:15px;line-height:1.5;text-align:center;padding:26px 14px}.mk-err{color:#c93c3c;font-weight:700;font-size:14px;margin:10px 2px 0;min-height:20px}
.mk-map{height:46vh;min-height:280px;border-radius:16px;overflow:hidden;border:1px solid #e6e2da;margin-bottom:12px;background:#e9e6df;position:relative;z-index:0}
.mk-bid{display:flex;align-items:center;gap:10px;border-top:1px solid #efebe4;padding:10px 0 0;margin-top:10px}.mk-bid>div{flex:1;min-width:0;font-size:14px;font-weight:700;overflow-wrap:anywhere}.mk-bid small{display:block;color:#6b6e73;font-weight:600}.mk-bid .mk-x{color:#c93c3c!important;min-width:44px}.mk-bid .mb{width:auto;flex:none;min-height:42px}
.mk-rt{display:grid;grid-template-columns:20px 1fr;gap:2px 8px;margin-top:10px}.mk-rt i{font-style:normal;font-size:15px;line-height:1.4;text-align:center}.mk-rt b{font-size:16px;font-weight:800;line-height:1.35;overflow-wrap:anywhere}.mk-rt small{grid-column:2;font-size:14px;font-weight:700;color:#6b6e73;margin-bottom:6px;line-height:1.4;overflow-wrap:anywhere}
.mk-ch{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.mk-ch span{font-size:12px;font-weight:800;border-radius:8px;padding:5px 8px;background:#f3f1ec;color:#1c1d1f}
.mk-rq{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.mk-rq button{border:1px solid #e6e2da;background:#fff;border-radius:999px;min-height:42px;padding:6px 14px;font-weight:700;font-size:14px;color:#6b6e73}.mk-rq button.on{background:#1c1d1f;border-color:#1c1d1f;color:#fff}
.mk .g3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px}.mk .g3>div{min-width:0}.mk h3{font-size:16px;font-weight:800;margin:0}.mk input.bad{border-color:#c93c3c}
.mk-st{display:flex;gap:2px;margin-top:8px}.mk-st button{border:0;background:none;font-size:30px;line-height:1;padding:4px 6px;color:#d5d0c6}.mk-st button.on{color:#e0a100}
.tbx-dlg .mk-pf input{margin:0}.mk-pf{margin:0 0 6px}
.mk-doc{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.mk-doc button,.mk-doc a{border:1px solid #e6e2da;background:#fff;border-radius:10px;min-height:40px;padding:6px 12px;font:inherit;font-size:14px;font-weight:800;color:#1c1d1f;text-decoration:none;display:inline-flex;align-items:center;gap:6px}
.mk-doc .hot{background:#178a4c;border-color:#178a4c;color:#fff}.mk-doc .warn{border-color:#e0a100;background:#fff8e1}
.mk-pay{display:flex;align-items:center;justify-content:space-between;gap:10px;border-top:1px solid #efebe4;margin-top:10px;padding-top:10px;font-size:14px;font-weight:700;color:#6b6e73}.mk-pay b{color:#1c1d1f}.mk-pay.late b{color:#c93c3c}.mk-pay .mb{width:auto;min-height:40px;font-size:14px}
.mk-tr{font-size:13px;font-weight:700;color:#6b6e73;margin-top:4px;line-height:1.5}.mk-net{display:block;font-size:12px;font-weight:800;color:#178a4c}
.mk-firm{display:flex;align-items:center;justify-content:space-between;gap:8px;background:#fff;border:1px solid #e6e2da;border-radius:14px;padding:10px 12px;margin:-4px 0 12px;font-size:14px;font-weight:700;color:#1c1d1f;width:100%;text-align:left}.mk-firm small{color:#c27c00;font-weight:800}
.mk-att{display:block;width:100%;text-align:left;font:inherit;cursor:pointer}.mk-att b{display:block;font-size:15px;font-weight:800;color:#1c1d1f}.mk-att span{display:block;font-size:14px;font-weight:600;color:#6b6e73;margin-top:2px}
.mk-g3,.mk-g4{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;background:#e9e5dd;border-radius:14px;padding:4px;margin-bottom:12px}.mk-g4{grid-template-columns:repeat(4,1fr)}.mk-g3 button,.mk-g4 button{border:0;background:none;min-height:40px;border-radius:11px;font-weight:800;font-size:13px;color:#6b6e73;padding:0 4px}.mk-g3 button.on,.mk-g4 button.on{background:#fff;color:#1c1d1f}
.mk-kpi{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px}.mk-kpi>div{background:#fff;border:1px solid #e6e2da;border-radius:14px;padding:10px}.mk-kpi small{display:block;font-size:12px;font-weight:700;color:#6b6e73}.mk-kpi b{display:block;font-size:17px;font-weight:800;margin-top:2px;overflow-wrap:anywhere}
.mk-bars{display:flex;align-items:flex-end;gap:6px;height:110px}.mk-bars>div{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%}.mk-bars i{display:block;width:100%;max-width:26px;background:#257de0;border-radius:6px 6px 2px 2px;min-height:3px}.mk-bars span{font-size:11px;font-weight:700;color:#6b6e73;margin-top:4px}
.mk-li{display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-top:1px solid #f0ede7;font-size:14px;font-weight:700}.mk-li:first-of-type{border-top:0}.mk-li span{color:#6b6e73;overflow-wrap:anywhere}
.mk-stop{border-top:1px dashed #e6e2da;margin-top:12px;padding-top:4px}.mk-tpl{display:flex;gap:8px;margin:0 0 12px}.mk-tpl select{flex:1}
.mk-dv{position:fixed;inset:0;z-index:9700;background:#e9e5dd;display:flex;flex-direction:column}.mk-dv>header{display:flex;align-items:center;gap:8px;padding:calc(10px + env(safe-area-inset-top)) 12px 10px;background:#fff;border-bottom:1px solid #e6e2da}.mk-dv>header b{flex:1;font:800 16px/1.2 Manrope,system-ui,sans-serif;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mk-dv>header button{border:0;border-radius:12px;min-height:42px;padding:0 14px;font:800 14px Manrope,system-ui,sans-serif;background:#1c1d1f;color:#fff}.mk-dv>header button.x{background:#f3f1ec;color:#1c1d1f}
.mk-dv>div{flex:1;overflow:auto;padding:12px 10px calc(16px + env(safe-area-inset-bottom))}.mk-pg{background:#fff;max-width:720px;margin:0 auto;border-radius:6px;box-shadow:0 2px 12px rgba(0,0,0,.08);padding:22px 20px;font:13px/1.45 Roboto,Arial,sans-serif;color:#1c1d1f;border-top:5px solid #00509d}
.mk-pg h1{font-size:22px;margin:0;font-weight:800}.mk-pg .sub{color:#6b6e73;font-size:12px}.mk-pg .hd{display:flex;justify-content:space-between;gap:10px;border-bottom:1px solid #dcd8d0;padding-bottom:10px;margin-bottom:12px}.mk-pg .hd .r{text-align:right}.mk-pg .hd .r b{font-size:13px}
.mk-pg .two{display:grid;grid-template-columns:1fr 1fr;gap:14px;border-bottom:1px solid #dcd8d0;padding-bottom:10px;margin-bottom:12px}.mk-pg .lb{font-size:10px;font-weight:800;color:#6b6e73;text-transform:uppercase;letter-spacing:.03em;margin-bottom:3px}.mk-pg .bl{overflow-wrap:anywhere;margin-bottom:6px}
.mk-pg .price{font-size:20px;font-weight:800}.mk-pg ul{margin:4px 0 0;padding-left:16px;font-size:12px}.mk-pg table{width:100%;border-collapse:collapse;margin:6px 0}.mk-pg td{padding:5px 0;vertical-align:top}.mk-pg td.n{text-align:right;white-space:nowrap}.mk-pg .tot td{border-top:1px solid #dcd8d0;font-weight:800;font-size:15px}.mk-pg .ft{color:#6b6e73;font-size:11px;text-align:center;margin-top:16px}
.mk-short .mk-r{font-size:16px}.mk-plus{display:inline-block;font-size:12px;font-weight:800;background:#eef3fb;color:#1d4f9c;border-radius:8px;padding:2px 6px;vertical-align:middle}.mk .mk-more{display:block;width:100%;text-align:center;padding:10px 0 0;font-size:14px;color:#6b6e73}
.mk .mk-chip{display:block;width:100%;text-align:left;border:1px solid #d8dbe0;background:#fff;border-radius:12px;padding:10px 12px;margin-bottom:10px;font-size:14px;font-weight:700;color:#1d4f9c}.mk .mk-chip.on{background:#1d4f9c;color:#fff;border-color:#1d4f9c}
.mk-hl{max-height:60vh;overflow-y:auto;text-align:left}.mk-hi{display:flex;gap:10px;padding:8px 0;border-top:1px solid #eef0f3;font-size:14px;line-height:1.35}.mk-hi>span{flex:none;width:22px;text-align:center}.mk-hi small{display:block;color:#8a8d92;font-size:12px}.mk-hi div small{display:inline}.mk-hi div>small:last-child{display:block}
.mk-bmap{height:58vh;min-height:320px;border-radius:16px;overflow:hidden;margin-bottom:10px;background:#e9e5dd}.mk-bp{display:inline-block;width:max-content;transform:translate(-50%,-100%);background:#1d4f9c;color:#fff;font:800 13px/1 Manrope,system-ui,sans-serif;padding:6px 8px;border-radius:10px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.25);cursor:pointer}.mk-bp.me{background:#b87300}.mk-bp.on{background:#1f7a3f;transform:translate(-50%,-100%) scale(1.12)}
.mk-inv{background:#f4f8ff;border-color:#d9e5f7}
@media (min-width:1000px){.mk{max-width:1240px;padding-left:24px;padding-right:24px}.mk-fm{max-width:760px;margin:0 auto}
  .mk-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(380px,1fr));gap:12px;align-items:start}.mk-list>.mk-c{margin:0}.mk-list>.mk-s,.mk-list>.mk-bmap,.mk-list>.mk-bsel,.mk-list>.mk-e{grid-column:1/-1}
  .mk-bsel{display:grid;grid-template-columns:repeat(auto-fill,minmax(380px,1fr));gap:12px;align-items:start}.mk-bsel>.mk-c{margin:0}.mk-bmap{height:62vh}
  .mk-home{display:grid;grid-template-columns:1fr 1fr;grid-template-areas:"a b" "c b";gap:0 24px;align-items:start}.mk-ha{grid-area:a}.mk-hb{grid-area:b;position:sticky;top:12px}.mk-hc{grid-area:c}.mk-hb .mk-map{height:52vh}
  .mk-drv{display:grid;grid-template-columns:1.2fr 1fr;gap:20px;align-items:start}.mk-drv .mk-map{position:sticky;top:12px;height:calc(100vh - 150px);margin:0}
}
.mk-att{box-shadow:inset 4px 0 0 #c93c3c,0 1px 2px rgba(0,0,0,.04)!important;background:#fffafa!important}
.tbnav .ic{position:relative}.mk-nb{position:absolute;top:-4px;right:-10px;min-width:17px;height:17px;padding:0 4px;border-radius:9px;background:#c93c3c;color:#fff;font:800 10px/17px Manrope,system-ui,sans-serif;text-align:center;box-shadow:0 0 0 2px #fff}
.mk-g4 .mk-badge{min-width:0;width:8px;height:8px;padding:0;font-size:0;line-height:0;vertical-align:super;margin-left:2px}
.mk-badge{display:inline-block;min-width:18px;padding:1px 5px;border-radius:9px;background:#c93c3c;color:#fff;font-size:11px;font-weight:800;text-align:center;line-height:16px}
.mk-chat{position:fixed;inset:0;z-index:9800;background:#f4f5f7;font-family:Manrope,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1c1d1f;display:flex;flex-direction:column;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}
.mk-chh{display:flex;align-items:center;gap:10px;padding:12px 14px;background:#fff;border-bottom:1px solid #e3e5e8;font-size:15px}.mk-chh b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mk-chh button{border:0;background:#eef0f3;border-radius:10px;width:40px;height:40px;font-size:18px}
.mk-chl{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:8px}.mk-m{max-width:80%;align-self:flex-start;background:#fff;border-radius:14px 14px 14px 4px;padding:8px 12px;font-size:15px;line-height:1.35;box-shadow:0 1px 2px rgba(0,0,0,.06);word-wrap:break-word}
.mk-m.me{align-self:flex-end;background:#1d4f9c;color:#fff;border-radius:14px 14px 4px 14px}.mk-m small{display:block;font-size:11px;opacity:.6;margin-top:3px}
.mk-chq{display:flex;gap:6px;overflow-x:auto;padding:8px 10px 0;background:#fff}.mk-chq button{flex:none;border:1px solid #d8dbe0;background:#fff;border-radius:16px;padding:6px 10px;font-size:13px}
.mk-chf{display:flex;gap:8px;padding:10px;background:#fff}.mk-chf input{flex:1;margin:0;min-width:0;font:inherit;font-size:16px;height:48px;padding:0 14px;border:1px solid #e6e2da;border-radius:24px;background:#fff;color:#1c1d1f}.mk-chf button{border:0;border-radius:24px;width:56px;height:48px;background:#1f7a3f;color:#fff;font-size:20px}
.tbx-dlg .mk-bl button{background:none;color:#1d4f9c;width:auto;min-height:0;height:auto;padding:6px 10px 6px 0;font-size:14px;font-weight:800;border:0;flex:none}.tbx-dlg .mk-bl button.r{color:#c93c3c}
.mk-bl{display:block;margin-top:2px}.mk-bl .ml{padding:4px 8px 4px 0;font-size:13px}
.mk-rv{border-top:1px solid #eef0f3;padding:8px 0;font-size:14px}.mk-rv small{color:#8a8d92}
.mk-fbar{display:flex;gap:8px;margin-bottom:10px}.mk-fbar input{flex:1}.mk-fp{padding-top:2px}
.mk-pf .chk{display:flex;gap:10px;align-items:center;margin-top:12px;font-size:14px;font-weight:700}.mk-pf .chk input{width:22px;height:22px;flex:none}.mk-pf h4{margin:16px 0 0;font-size:13px;font-weight:800;color:#1c1d1f}`;

export function makeMarket(X) {
  const { sb, tr, esc, tbDialog, tbxToast, isNetErr, noTable, km: dist, ago, gps, leaflet, search, town, route, tolls, revGeo, PAGE, TOP, CFG, myName, reloadAll, OFF, isNative, bg, user, pdf, save, drive, driveConnect, pickFiles, shrinkPhoto, shareUrl } = X;
  const ls = { get: (k) => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }, set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) {} } };
  const host = TOP || window, H = (s) => esc(tr(s));
  let me = null;
  const on = () => ls.get(KEY_ON) === '1', role = () => (on() && ls.get(KEY_ROLE) === 'logist' ? 'logist' : 'driver');
  const rpc = async (fn, a) => { const { data, error } = await sb.rpc(fn, a); if (error) throw error; return data; };
  const ERR = { gone: 'Уже неактуально: вантаж забрали або змінили.', busy: 'Спершу заверши або скасуй активні вантажі.', not_free: 'Цей водій уже не вільний.', too_many: 'Забагато за короткий час. Спробуй пізніше.', vat_tries: 'Забагато спроб перевірити UID за добу (до 5). Спробуй завтра.', bad_phone: 'Почни з + і коду країни, наприклад +43 660 1234567.', bad_date: 'Перевір дату.', bad_vat: 'UID починається з коду країни, наприклад ATU12345678.', role_fixed: 'Роль вибирають при реєстрації, змінити її не можна.', vat_used: 'Цей UID уже має інший логіст.', need_order: 'Спершу підтверди заявку.', need_pod: 'Спершу додай фото підписаного CMR.' };
  const errText = (e) => { const m = String((e && e.message) || e); return ERR[m] || (isNetErr(e) ? 'Немає інтернету.' : 'Не вдалося. Спробуй ще раз.'); };
  const fail = (e) => { console.warn('loads', e); return tbDialog({ title: 'Не вдалося', text: errText(e), ok: 'Зрозуміло', center: true }); };

  /* once per app start: do the tables exist, and who is this person? The answer is kept, so the next start is instant */
  function init(USER) {
    return host.tbMkP || (host.tbMkP = (async () => {
      let r;
      try {
        r = await rpc('tb_me');
        if (!r) r = await rpc('tb_me_set', { p_role: ((USER.user_metadata || {}).tb_role === 'logist') ? 'logist' : 'driver' });
        if (!r || !r.role) { host.tbMkP = null; return on(); } /* no answer yet: try again next time instead of breaking the page */
      } catch (e) { if (noTable(e)) { ls.set(KEY_ON, ''); ls.set(KEY_ROLE, ''); } else host.tbMkP = null; return on(); }
      const was = role(); ls.set(KEY_ON, '1'); ls.set(KEY_ROLE, r.role);
      if (was !== r.role) reloadAll(); /* other pages and another menu */
      return true;
    })());
  }
  const signUpOn = async () => { try { return (await rpc('tb_market_on')) === true; } catch (e) { return false; } };
  const locked = (p) => !!p && 'vat_status' in p && p.vat_status !== 'ok'; /* no such column: the check is not in the database yet */
  const signedOut = () => { ls.set(KEY_ROLE, ''); };

  /* name, company, phone: asked once, before the first load */
  async function profile(must) {
    try { me = await rpc('tb_me'); } catch (e) { await fail(e); return false; }
    if (role() === 'logist' && me && locked(me)) { fromPush({ what: 'firm_no' }); if (window.tbHidden) window.tbHidden(); return false; } /* the company is checked first */
    const lg = role() === 'logist'; let v = { name: (me && me.name) || (lg ? '' : await myName()), company: (me && me.company) || '', phone: me && me.phone ? '+' + me.phone : '', vehicle: (me && me.vehicle) || '' }, err = '';
    for (;;) {
      const f = (k, l, ph, type) => `<label>${H(l)}</label><input data-pf="${k}" type="${type || 'text'}" maxlength="80" value="${esc(v[k])}" placeholder="${esc(ph)}">`;
      const d = tbDialog({ title: lg ? 'Профіль логіста' : 'Профіль водія', text: 'Телефон бачить лише той, з ким ти домовився про вантаж.', center: true, ok: 'Зберегти', cancel: must ? 'Скасувати' : 'Закрити',
        html: `<div class="mk-pf" data-noi18n>${f('name', "Ім'я", '')}${lg ? '' : f('vehicle', 'Авто', 'Fiat Doblo, 750 kg')}${f('phone', 'Телефон (WhatsApp)', '+43 660 1234567', 'tel')}<div class="mk-err" style="color:#c93c3c;font-weight:700;font-size:14px">${err ? H(err) : ''}</div></div>` });
      const box = [...document.querySelectorAll('.tbx-dlg')].pop(), F = {}; box.querySelectorAll('[data-pf]').forEach((x) => { F[x.getAttribute('data-pf')] = x; });
      if (!(await d)) return false;
      Object.keys(F).forEach((k) => { v[k] = F[k].value.trim(); });
      const n = phoneOf(v.phone);
      if (!v.name) { err = 'Заповни всі поля.'; continue; }
      if (!n) { err = ERR.bad_phone; continue; }
      try { me = await rpc('tb_me_set', { p_role: role(), p_name: v.name, p_company: v.company || null, p_phone: n, p_vehicle: v.vehicle || null }); } catch (e) { err = errText(e); continue; }
      tbxToast('✓ Збережено', 1500); return true;
    }
  }
  const phoneOf = (s) => { const n = String(s).replace(/\(0\)/g, '').replace(/[^\d+]/g, '').replace(/^00/, '+'); return /^\+[1-9]\d{7,14}$/.test(n) ? n.slice(1) : null; };
  const NOTE = { rename: 'Змінив назву фірми – перевір ще раз', no_vat: 'Без UID', no_name: 'UID дійсний, але ця країна не показує назву фірми', down: 'База ЄС не відповіла', used: 'Цей UID уже має інший логіст', non_eu: 'Країни немає в базі ЄС', vies: 'UID дійсний, назва з бази ЄС', owner: 'Підтверджено вручну' };
  /* the app owner: dispatchers' companies, waiting ones first */
  async function firmsCount(ov) {
    if (!on()) return; const el = ov.querySelector('#tbx-firms'); if (!el) return;
    try { const L = await rpc('tb_firms'), n = L.filter((x) => /pending|review/.test(x.status)).length, s = el.querySelector('small'); el.style.display = ''; s.textContent = n ? n + ' чекає' : 'перевірені фірми'; s.classList.toggle('new', !!n); } catch (e) {}
  }
  function firms(ov) {
    const main = ov.querySelector('.w'); main.style.display = 'none';
    const v = document.createElement('div'); v.className = 'w'; ov.appendChild(v); ov.scrollTop = 0; let L = null;
    const top = '<button class="tbx-link" data-ia="back" style="margin:0 0 10px;font-size:15px">‹ Кабінет</button><h1>🏢 Фірми</h1>';
    const draw = () => {
      const wait = L.filter((x) => /pending|review/.test(x.status)), rest = L.filter((x) => !wait.includes(x));
      const card = (x) => `<div class="card mk" style="max-width:none;padding:14px" data-noi18n><div class="mk-r">${x.role === 'driver' ? '🚐 ' : '🏢 '}${esc(x.company || '')}</div>
        <div class="mk-s">${x.vat ? '<b>' + esc(x.vat) + '</b> · ' : ''}${x.status === 'blocked' ? '🚫 ' + H('Заблоковано') : ({ vies: '✅ ', no_name: '☑️ ', owner: '' }[x.note] ?? (x.status === 'pending' ? '' : '⚠️ ')) + H(x.status === 'pending' ? 'Перевіряємо UID у базі ЄС…' : NOTE[x.note] || '')}${x.address ? '<br>📍 ' + esc(x.address) : x.firm && x.firm.addr ? '<br>📍 ' + esc([x.firm.addr, x.firm.zip, x.firm.city, x.firm.country].filter(Boolean).join(', ')) : ''}${x.firm && x.firm.gisa ? '<br>GISA ' + esc(x.firm.gisa) : ''}${x.role === 'driver' ? '<br>🛡 ' + (x.ins_company ? esc(x.ins_company) + (x.ins_until ? ' · ' + H('до') + ' ' + esc(String(x.ins_until).split('-').reverse().join('.')) : '') : H('страховки немає')) + (x.ins_url ? ` · <a href="${esc(x.ins_url)}" target="_blank" rel="noopener" style="color:#1d4f9c;font-weight:800">${H('поліс')} ↗</a>` : '') : ''}<br>${esc(x.name || '')} · +${esc(x.phone || '')}<br>${esc(x.email || '')}<br>📦 ${x.loads}${x.stars && x.stars.n ? ' · ⭐ ' + Number(x.stars.avg).toFixed(1) : ''}</div>
        <div class="mk-b">${x.status !== 'ok' ? `<button type="button" class="mb g" data-fd="1" data-id="${x.id}">${H('Підтвердити')}</button>` : ''}${x.status !== 'blocked' ? `<button type="button" class="mb w" style="color:#c93c3c" data-fd="0" data-id="${x.id}">${H(x.status === 'ok' ? 'Заблокувати' : 'Відхилити')}</button>` : ''}</div></div>`;
      v.innerHTML = top + (wait.length ? wait.map(card).join('') : '<div class="card pk-empty">Нових заявок немає.</div>') + (rest.length ? '<div class="sm" style="margin:16px 4px 8px">Перевірені</div>' + rest.map(card).join('') : '');
    };
    const load = async () => { try { L = await rpc('tb_firms'); draw(); } catch (e) { v.innerHTML = top + '<div class="card pk-empty">' + errText(e) + '</div>'; } };
    v.addEventListener('click', async (ev) => {
      if (ev.target.closest('[data-ia=back]')) { v.remove(); main.style.display = ''; firmsCount(ov); return; }
      const b = ev.target.closest('[data-fd]'); if (!b) return; const ok = b.getAttribute('data-fd') === '1', x = L.find((y) => y.id === b.getAttribute('data-id'));
      if (!(await tbDialog({ title: ok ? 'Підтвердити фірму?' : x.status === 'ok' ? 'Заблокувати логіста?' : 'Відхилити заявку?', text: x.company + (x.vat ? '\n' + x.vat : ''), ok: ok ? 'Підтвердити' : x.status === 'ok' ? 'Заблокувати' : 'Відхилити', cancel: 'Скасувати', danger: !ok, center: true }))) return;
      try { await rpc('tb_firm_decide', { p_user: x.id, p_ok: ok }); } catch (e) { await fail(e); } load();
    });
    v.innerHTML = top + '<div class="card pk-empty">⏳</div>'; load();
  }
  const ready = async () => { if (!me) { try { me = await rpc('tb_me'); } catch (e) { await fail(e); return false; } } if (!(me && me.phone && me.name && (role() === 'driver' || me.company)) && !(await profile(true))) return false; return terms(); };
  /* ---------- documents of a load: firm data, terms of the exchange (the rest lives in boot) ---------- */
  const EU = 'AT BE BG CY CZ DE DK EE EL ES FI FR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK'.split(' ');
  const VAT_STD = { AT: 20, DE: 19, PL: 23, CZ: 21, SK: 23, HU: 27, SI: 22, HR: 25, IT: 22, FR: 20, NL: 21, BE: 21, LU: 17, ES: 21, PT: 23, RO: 21, BG: 20, LT: 21, LV: 21, EE: 24, FI: 25.5, SE: 25, DK: 25, IE: 23, EL: 24, CY: 19, MT: 18 };
  const firmOf = (p) => (p && p.firm) || {};
  const ccOf = (p) => { const v = String((p && p.vat) || '').slice(0, 2).toUpperCase(); return /^[A-Z]{2}$/.test(v) ? v : (firmOf(p).country || ''); };
  const firmReady = (p) => !!(p && (p.company || p.name) && firmOf(p).addr && firmOf(p).city && firmOf(p).country);
  const orderNo = (l) => 'TB-' + String(l.created_at || '').slice(2, 10).replace(/-/g, '') + '-' + String(l.id).slice(0, 4).toUpperCase();
  const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const dmy = (s) => (s ? String(s).slice(0, 10).split('-').reverse().join('.') : '');
  const fname = (s) => String(s).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
  const docsGet = async (ns, id) => { const { data, error } = await sb.from('docs').select('data').eq('user_id', user().id).eq('ns', ns).eq('id', id).maybeSingle(); if (error) throw error; return data ? data.data : null; };
  const docsPut = async (ns, id, data) => { const { error } = await sb.from('docs').upsert({ user_id: user().id, ns, id, data, updated_at: new Date().toISOString() }, { onConflict: 'user_id,ns,id' }); if (error) throw error; };
  const partyOf = (p) => { const f = firmOf(p); return { company: p.company || '', name: p.name || '', phone: p.phone || '', vat: p.vat || '', email: f.email || '', addr: f.addr || '', zip: f.zip || '', city: f.city || '', country: f.country || '', vies: f.vies || p.vat_address || '', gisa: f.gisa || '' }; };
  /* company address, UID, e-mail; for drivers also licence, CMR insurance and bank details (bank stays in the driver's own data) */
  async function firmDialog(why) {
    try { me = await rpc('tb_me'); } catch (e) { await fail(e); return false; }
    if (!me) { await profile(true); return false; }
    const lg = role() === 'logist', f = firmOf(me), bank = (await docsGet('_profile', 'bank').catch(() => null)) || {};
    const v = { company: me.company || '', addr: f.addr || '', zip: f.zip || '', city: f.city || '', country: f.country || ccOf(me) || 'AT', email: f.email || (user().email || ''), vat: me.vat || '', gisa: f.gisa || '', ins_company: me.ins_company || '', ins_until: me.ins_until || '', lic_until: me.lic_until || '', dl_until: me.dl_until || '', iban: bank.iban || '', bic: bank.bic || '', small: !!bank.small };
    let err = '';
    for (;;) {
      const adm = !!me.admin;
      const vatLock = !adm && (/^(pending|blocked)$/.test(me.vat_status || '') || (/^(ok|review)$/.test(me.vat_status || '') && !!me.vat)); /* a firm checked without a UID may add it later */
      const nameLock = /^(pending|blocked)$/.test(me.vat_status || '') && !adm, recheck = /^(ok|review)$/.test(me.vat_status || '') && !adm; /* a checked name can change, then it is checked again */
      const f1 = (k, l, ph, x) => `<label>${H(l)}</label><input data-ff="${k}" maxlength="${k === 'addr' ? 120 : 80}" value="${esc(v[k])}" placeholder="${esc(ph || '')}" ${x || ''}>`;
      const st = !me.vat ? '' : me.vat_status === 'ok' ? '✅ ' + tr('Фірму перевірено') : me.vat_status === 'pending' ? '🔎 ' + tr('Перевіряємо UID у базі ЄС…') : me.vat_status === 'review' ? '📨 ' + tr('UID перевіряє власник додатка') : me.vat_status === 'no' ? '⚠️ ' + tr('UID не підтверджено') : '';
      const d = tbDialog({ title: '🏢 ' + tr('Моя фірма'), text: why || 'Ці дані потрапляють у заявку на перевезення й рахунок. Бачить їх лише той, з ким ти домовився про вантаж.', center: true, ok: 'Зберегти', cancel: 'Закрити',
        html: `<div class="mk-pf" data-noi18n>${err ? `<div class="mk-err" style="color:#c93c3c;font-weight:700;font-size:14px;margin:0 0 4px">${H(err)}</div>` : ''}${f1('company', 'Назва фірми', 'Bek Transport', nameLock ? 'readonly' : '')}${nameLock ? `<div class="mk-s" style="margin-top:6px">🔒 ${H(me.vat_status === 'pending' ? 'Назву можна буде змінити, коли закінчиться перевірка.' : 'Фірму заблоковано. Напиши через «Є ідея» в Кабінеті.')}</div>` : recheck && me.vat_status === 'ok' ? `<div class="mk-s" style="margin-top:6px">${H('Якщо зміниш назву, фірму перевіримо ще раз.')}</div>` : ''}${f1('addr', 'Вулиця, будинок', 'Hauptstraße 1/5')}<div style="display:grid;grid-template-columns:1fr 2fr 1fr;gap:8px"><div>${f1('zip', 'Індекс', '1100')}</div><div>${f1('city', 'Місто', 'Wien')}</div><div>${f1('country', 'Країна', 'AT', 'maxlength="2" style="text-transform:uppercase"')}</div></div>
          ${f1('vat', 'UID (номер ПДВ)', 'ATU12345678', vatLock ? 'readonly' : '')}${st ? `<div class="mk-s" style="margin-top:6px">${esc(st)}</div>` : ''}${f1('email', 'E-mail для рахунків', 'office@firma.at', 'type="email"')}
          ${lg ? '' : `${f1('gisa', 'GISA або номер ліцензії', '12345678')}<h4>🛡 ${H('CMR-страховка')}</h4>${f1('ins_company', 'Страхова компанія', 'Zurich, Allianz …')}${f1('ins_until', 'Дійсна до', '', 'type="date"')}<div data-insbox style="margin-top:10px">${insHTML()}</div>
          <h4>📅 ${H('Строки документів')}</h4><div class="mk-s" style="margin:0 0 4px">${H('Нагадаємо за 30 і 7 днів до кінця.')}</div>${f1('lic_until', 'Ліцензія ЄС дійсна до', '', 'type="date"')}${f1('dl_until', 'Посвідчення водія дійсне до', '', 'type="date"')}
          <h4>🏦 ${H('Для рахунків')}</h4>${f1('iban', 'IBAN', 'AT12 3456 7890 1234 5678')}${f1('bic', 'BIC', 'BKAUATWW')}<label class="chk"><input type="checkbox" data-ff="small"${v.small ? ' checked' : ''}> ${H('Малий підприємець (Kleinunternehmer): рахунки без ПДВ')}</label>`}
          <div class="mk-err" style="color:#c93c3c;font-weight:700;font-size:14px">${err ? H(err) : ''}</div></div>` });
      const box = [...document.querySelectorAll('.tbx-dlg')].pop(), F = {}; box.querySelectorAll('[data-ff]').forEach((x) => { F[x.getAttribute('data-ff')] = x; });
      box.addEventListener('click', (ev) => { const b = ev.target.closest('[data-insf]'); if (b) { ev.preventDefault(); insUpload(box.querySelector('[data-insbox]'), F.company ? F.company.value : ''); } });
      if (!(await d)) return false;
      Object.keys(F).forEach((k) => { v[k] = F[k].type === 'checkbox' ? F[k].checked : F[k].value.trim(); });
      v.country = v.country.toUpperCase(); v.iban = v.iban.replace(/\s+/g, '').toUpperCase(); v.bic = v.bic.replace(/\s+/g, '').toUpperCase();
      if (v.country && !/^[A-Z]{2}$/.test(v.country)) { err = 'Країна – дві літери, наприклад AT.'; continue; }
      if (v.iban && !/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(v.iban)) { err = 'Перевір IBAN.'; continue; }
      if (v.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email)) { err = 'Перевір e-mail.'; continue; }
      /* what is typed is always saved; the loads open once everything is there (bank details only for the first invoice) */
      const NAMES = { company: 'Назва фірми', addr: 'Вулиця, будинок', zip: 'Індекс', city: 'Місто', country: 'Країна', email: 'E-mail для рахунків', vat: 'UID (номер ПДВ)', gisa: 'GISA або номер ліцензії', ins_company: 'Страхова компанія', ins_until: 'Дійсна до' };
      const miss = ['company', 'addr', 'zip', 'city', 'country', 'email'].concat(lg ? [] : ['vat', 'gisa', 'ins_company', 'ins_until']).filter((k) => !v[k]).map((k) => tr(NAMES[k]));
      if (!lg && !me.ins_file) miss.push(tr('поліс CMR (файл)'));
      if (!lg && v.ins_until && v.ins_until < iso(new Date())) miss.push(tr('CMR-страховка вже не дійсна.'));
      if (recheck && me.vat_status === 'ok' && v.company && v.company !== (me.company || '')) {
        const go = await tbDialog({ title: tr('Змінити назву фірми?'), text: tr('Після зміни назви власник додатка перевірить фірму ще раз. До того твої вантажі не видно на біржі – зазвичай це недовго.'), ok: 'Змінити', cancel: 'Скасувати', center: true });
        if (!go) { v.company = me.company || ''; continue; }
      }
      try {
        const P = { company: v.company, addr: v.addr, zip: v.zip, city: v.city, country: v.country, email: v.email, gisa: v.gisa, ins_company: v.ins_company, ins_until: v.ins_until };
        me = await rpc('tb_firm_set', { p: P });
        if (!lg) await docsPut('_profile', 'bank', { iban: v.iban, bic: v.bic, small: !!v.small });
        if (!lg && (v.lic_until !== (me.lic_until || '') || v.dl_until !== (me.dl_until || ''))) { await rpc('tb_dates_set', { p_lic: v.lic_until || null, p_dl: v.dl_until || null }); me.lic_until = v.lic_until || null; me.dl_until = v.dl_until || null; }
        const nv = v.vat.toUpperCase().replace(/[^A-Z0-9+*]/g, '');
        if (!vatLock && nv && (nv !== (me.vat || '') || me.vat_status === 'no' || !me.vat_status)) {
          if (!adm && me.vat_status === 'ok' && !(await tbDialog({ title: tr('Додати UID?'), text: tr('UID перевіримо в базі ЄС, а потім фірму ще раз підтвердить власник додатка. До того твої вантажі не видно на біржі – зазвичай це недовго.'), ok: 'Додати', cancel: 'Скасувати', center: true }))) { v.vat = ''; continue; }
          if (!me.phone || !me.name) { err = 'Спершу заповни профіль: ім’я й телефон.'; continue; }
          await rpc('tb_firm_apply', { p_vat: nv, p_company: v.company || me.company || me.name, p_name: me.name, p_phone: me.phone });
          /* the EU database (VIES) usually answers within seconds */
          tbxToast('🔎 ' + tr('Перевіряю UID у базі ЄС…'), 0);
          for (let i = 0; i < 12; i++) { await new Promise((r) => setTimeout(r, 2000)); me = await rpc('tb_me'); if (me.vat_status !== 'pending') break; }
          tbxToast('…', 1);
          if (me.vat_status === 'no') { err = me.vat_note === 'invalid' ? 'Цей UID не дійсний у базі ЄС. Перевір номер.' : 'UID не підтверджено'; continue; }
          if (me.vat_status === 'ok') { tbxToast('✅ ' + tr('UID дійсний, фірму перевірено'), 4000); return true; }
          if (me.vat_status === 'review') { tbxToast('📨 ' + tr('UID перевіряє власник додатка'), 4000); return true; }
          tbxToast('🔎 ' + tr('Перевіряємо UID у базі ЄС…'), 4000); return true;
        }
      } catch (e) { err = errText(e); continue; }
      if (recheck && me.vat_status === 'review' && me.vat_note === 'rename') { tbxToast('📨 ' + tr('Назву змінено. Фірму перевіряє власник додатка.'), 5000); return true; }
      tbxToast(miss.length ? '✓ ' + tr('Збережено') + '. ' + tr('Для вантажів ще потрібно') + ': ' + miss.join(', ') : '✓ ' + tr('Збережено'), miss.length ? 6000 : 1500); return true;
    }
  }

  /* my fleet: the drivers of my company (Кабінет → Профіль and the loads page). after() reloads the caller */
  async function fleetDialog(after) {
    for (;;) {
      let Fl; try { Fl = await rpc('tb_fleet_list'); } catch (e) { return fail(e); }
      if (Fl.owner) {
        if (await tbDialog({ title: '🚚 ' + (Fl.owner.company || Fl.owner.name || ''), text: tr('Ти водій цієї фірми. Рейси тобі призначає фірма, ціни й рахунки бачить лише вона.'), ok: 'Вийти з флоту', cancel: 'Закрити', danger: true, center: true })
          && (await tbDialog({ title: 'Вийти з флоту?', ok: 'Вийти', cancel: 'Скасувати', danger: true, center: true }))) { try { await rpc('tb_fleet_set', { p_driver: user().id, p_vehicle: null, p_remove: true }); tbxToast('✓ ' + tr('Готово'), 2000); } catch (e) { await fail(e); } }
        return after && after();
      }
      const C = Fl.crew || []; let pick = null;
      const d = tbDialog({ title: '🚚 ' + tr('Мій флот'), text: 'Твої водії й машини. Ти береш вантаж, а потім вибираєш, хто їде: водій бачить рейс без ціни, а ти – де він.', center: true, ok: 'Закрити',
        html: `<div data-noi18n>${C.length ? C.map((c) => `<div class="mk-rv"><b>${esc(c.name || '')}</b>${c.vehicle ? ' · 🚐 ' + esc(c.vehicle) : ''}${c.phone ? ' · +' + esc(c.phone) : ''}<br><small>${c.load ? esc(c.load.from + ' → ' + c.load.to) : H('вільний')}</small>
            <span class="mk-bl"><button type="button" class="ml" data-r="0" data-fl="veh:${c.id}">✏️ ${H('Машина')}</button> <button type="button" class="ml r" data-r="0" data-fl="rm:${c.id}">${H('Прибрати')}</button></span></div>`).join('') : `<div class="mk-s" style="margin:4px 0 8px">${H('Поки нікого. Надішли водієві код: він вводить його у себе в «Мій флот».')}</div>`}
          <h4 style="margin:14px 0 6px">➕ ${H('Додати водія')}</h4>${Fl.code ? `<div style="font-size:26px;font-weight:800;letter-spacing:3px;text-align:center;margin:4px 0">${esc(Fl.code)}</div>` : ''}
          <div class="mk-b"><button type="button" class="mb ${Fl.code ? 'w' : 'g'}" data-r="0" data-fl="${Fl.code ? 'share' : 'code'}">${H(Fl.code ? 'Надіслати код' : 'Отримати код')}</button>${Fl.code ? `<button type="button" class="mb w" data-r="0" data-fl="code">${H('Новий код')}</button>` : ''}</div>
          ${C.length ? '' : `<div style="text-align:center;margin-top:10px"><button type="button" class="ml" data-r="0" data-fl="join">${H('Я водій фірми – маю код')}</button></div>`}</div>` });
      [...document.querySelectorAll('.tbx-dlg')].pop().addEventListener('click', (ev) => { const b = ev.target.closest('[data-fl]'); if (b) pick = b.getAttribute('data-fl'); }, true);
      await d; if (!pick) return after && after();
      try {
        if (pick === 'code') { await rpc('tb_fleet_code'); continue; }
        if (pick === 'share') { await shareUrl('TB Transport', tr('Приєднуйся до мого флоту в TB Transport: «Вантажі» → «Мій флот» → «Я водій фірми – маю код». Код') + ': ' + Fl.code, (CFG.PUBLIC_BASE_URL || '').replace(/\/$/, '') || location.origin); continue; }
        if (pick === 'join') { const c = await tbDialog({ title: '🚚 ' + tr('Код від фірми'), input: '', placeholder: 'AB12CD34', ok: 'Приєднатися', cancel: 'Скасувати' }); if (!c) continue; const co = await rpc('tb_fleet_join', { p_code: c }); tbxToast('✓ ' + tr('Ти у флоті') + ' ' + (co || ''), 3000); return after && after(); }
        const [k, uid] = pick.split(':'), cr = C.find((x) => x.id === uid);
        if (k === 'veh') { const v = await tbDialog({ title: '🚐 ' + (cr ? cr.name : ''), text: 'Машина й номер, наприклад: Fiat Doblo · W-1234AB', input: (cr && cr.vehicle) || '', ok: 'Зберегти', cancel: 'Скасувати' }); if (v !== null) await rpc('tb_fleet_set', { p_driver: uid, p_vehicle: v, p_remove: false }); continue; }
        if (k === 'rm' && (await tbDialog({ title: tr('Прибрати з флоту') + '?', text: cr ? cr.name : '', ok: 'Прибрати', cancel: 'Скасувати', danger: true, center: true }))) await rpc('tb_fleet_set', { p_driver: uid, p_vehicle: null, p_remove: true });
      } catch (e) { await fail(e); }
    }
  }
  /* documents open inside the app first (the same content as the PDF); «PDF» saves or shares the file */
  const money = (n) => Number(n || 0).toLocaleString('de-AT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  const pty = (p) => [p.company || p.name, p.addr, [p.zip, p.city].filter(Boolean).join(' ') + (p.country ? (p.zip || p.city ? ', ' : '') + p.country : ''), p.vies && !p.addr ? p.vies : '', p.vat ? 'UID / VAT: ' + p.vat : '', p.gisa ? 'GISA: ' + p.gisa : '', [p.name && p.company ? p.name : '', p.phone ? '+' + String(p.phone).replace(/^\+/, '') : ''].filter(Boolean).join(' · '), p.email].filter((x) => x && String(x).trim());
  const blk = (label, lines, plain) => `<div class="bl"><div class="lb">${esc(label)}</div>${lines.filter((x) => x && String(x).trim()).map((x, i) => (i === 0 && !plain ? '<b>' + esc(x) + '</b>' : esc(x).replace(/\n/g, '<br>'))).join('<br>')}</div>`;
  const sigSvg = (st) => `<svg viewBox="0 0 1000 400" style="width:100%;max-width:300px;height:auto;border:1px solid #dcd8d0;border-radius:8px;background:#fff"><path d="${(st || []).map((q) => q.map((pt, i) => (i ? 'L' : 'M') + pt[0] + ' ' + pt[1]).join('')).join('')}" fill="none" stroke="#1c1d1f" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  function docHTML(kind, o) {
    if (kind === 'ecmr') {
      const sg = (s, t) => blk(t, !s || !s.signed ? ['– noch nicht unterschrieben / not signed yet –'] : [s.name + (s.company ? ', ' + s.company : ''), s.contact, new Date(s.signed).toLocaleString('de-AT', { dateStyle: 'short', timeStyle: 'short' }),
        s.geo ? 'GPS ' + Number(s.geo.lat).toFixed(4) + ', ' + Number(s.geo.lng).toFixed(4) + (s.dist != null ? ' · ' + s.dist + ' km' : '') : 'GPS: –', s.same_device ? '⚠️ Auf dem Telefon des Fahrers / on the driver’s phone' : 'Eigenes Gerät / own device', s.remarks ? 'Vorbehalte / Reservations: ' + s.remarks : ''].filter(Boolean)) + (s && s.signed ? sigSvg(s.strokes) : '');
      return `<div class="mk-pg"><div class="hd"><div><h1>Frachtbrief (e-CMR)</h1><div class="sub">Consignment note</div></div><div class="r"><b>Nr. ${esc(o.no)}</b><div class="sub">${dmy(o.date)}</div></div></div>
        <div class="two">${blk('Absender / Sender', pty(o.logist))}${blk('Frachtführer / Carrier', pty(o.driver).concat(o.vehicle ? ['Fahrzeug: ' + o.vehicle] : [], o.drv ? ['Fahrer: ' + o.drv] : []))}</div>
        <div class="two">${blk('Übernahme / Taking over', [o.from.label, o.from.addr !== o.from.label ? o.from.addr : '', dmy(o.from.date)])}${blk('Ablieferung / Delivery', [o.to.label, o.to.addr !== o.to.label ? o.to.addr : '', dmy(o.to.date)])}</div>
        ${blk('Güter / Goods', o.cargo.length ? o.cargo : ['–'])}${o.note ? blk('Anweisungen / Instructions', [o.note], true) : ''}
        <div class="two" style="margin-top:12px">${'<div>' + sg(o.sigs.sender, 'Absender – Übernahme / Sender') + '</div><div>' + sg(o.sigs.receiver, 'Empfänger – erhalten / Consignee') + '</div>'}</div>
        <div class="ft">Erstellt mit TB Transport · e-CMR</div></div>`;
    }
    if (kind === 'order') {
      const st = (o.stops || []).map((x) => (x.type === 'l' ? 'Beladung / Loading: ' : 'Entladung / Unloading: ') + [x.label, x.addr && x.addr !== x.label ? x.addr : '', dmy(x.date) + (x.time ? ', ' + x.time : '')].filter(Boolean).join(' · '));
      return `<div class="mk-pg"><div class="hd"><div><h1>Transportauftrag</h1><div class="sub">Transport order</div></div><div class="r"><b>Nr. ${esc(o.no)}</b><div class="sub">${dmy(o.date)}</div></div></div>
        <div class="two">${blk('Auftraggeber / Client', pty(o.logist))}${blk('Auftragnehmer / Carrier', pty(o.driver))}</div>
        <div class="two">${blk('Beladung / Loading', [o.from.label, o.from.addr !== o.from.label ? o.from.addr : '', dmy(o.from.date) + (o.from.time ? ', ' + o.from.time : '')])}${blk('Entladung / Unloading', [o.to.label, o.to.addr !== o.to.label ? o.to.addr : '', dmy(o.to.date) + (o.to.time ? ', ' + o.to.time : '')])}</div>
        ${st.length ? `<div style="border-bottom:1px solid #dcd8d0;padding-bottom:10px;margin-bottom:12px">${blk('Zwischenstopps / Stops', st, true)}</div>` : ''}
        <div class="two">${blk('Ladung / Cargo', o.cargo.length ? o.cargo : ['–'])}${blk('Strecke / Distance', [o.km ? '~' + o.km + ' km' : '–'])}</div>
        ${o.note ? blk('Hinweise / Notes', [o.note], true) : ''}${o.priv ? blk('Referenz, Kontakt / Reference, contact', [o.priv], true) : ''}
        <div style="border-top:1px solid #dcd8d0;margin-top:10px;padding-top:10px"><div class="lb">Vereinbarter Preis / Agreed price</div><div class="price">${money(o.price)} netto</div><div class="sub">zzgl. USt., falls anwendbar / plus VAT if applicable</div>
        <div style="margin-top:8px">Zahlungsziel / Payment term: ${+o.pay ? o.pay + ' Tage / days' : 'sofort / immediately'} nach Erhalt von Rechnung und unterschriebenem CMR / after receipt of invoice and signed CMR</div></div>
        <div style="border-top:1px solid #dcd8d0;margin-top:10px;padding-top:10px"><div class="lb">Bedingungen / Terms</div><ul><li>Für die Beförderung gilt das CMR-Übereinkommen. / The carriage is subject to the CMR Convention.</li><li>Umladen, Beiladen oder Weitergabe an Dritte nur mit Zustimmung des Auftraggebers. / No reloading, groupage or subcontracting without the client’s consent.</li><li>Änderungen und Wartezeiten werden über die App oder schriftlich vereinbart. / Changes and waiting times are agreed in the app or in writing.</li><li>Der Frachtführer bestätigt eine gültige CMR-Versicherung. / The carrier confirms valid CMR insurance.</li></ul></div>
        <div class="two" style="border:0;margin-top:12px">${blk('Erteilt / Issued', [o.logist.company || o.logist.name, 'in TB Transport · ' + dmy(o.ok.logist)])}${blk('Bestätigt / Confirmed', o.ok.driver ? [o.driver.company || o.driver.name, 'in TB Transport · ' + dmy(o.ok.driver)] : ['–', 'noch nicht bestätigt / not confirmed yet'])}</div>
        <div class="ft">Erstellt mit TB Transport · Created with TB Transport</div></div>`;
    }
    return `<div class="mk-pg"><div class="hd"><div><h1>Rechnung</h1><div class="sub">Invoice</div></div><div class="r"><b>Nr. ${esc(o.no)}</b><div class="sub">${dmy(o.date)}</div></div></div>
      <div class="two">${blk('Rechnungssteller / Seller', pty(o.seller))}${blk('Rechnungsempfänger / Bill to', pty(o.buyer))}</div>
      <div class="sub">Leistungsdatum / Date of service: ${dmy(o.service)}${o.ref ? ' · ' + esc(o.ref) : ''}</div>
      <table><tr><td class="lb">Leistung / Service</td><td class="lb n">Netto / Net</td></tr>${o.lines.map((x) => `<tr><td style="white-space:pre-line">${esc(x.text)}</td><td class="n">${money(x.net)}</td></tr>`).join('')}</table>
      <table><tr><td>Summe netto / Net</td><td class="n">${money(o.net)}</td></tr><tr><td>USt. ${esc(o.rate)} % / VAT</td><td class="n">${money(o.vat)}</td></tr><tr class="tot"><td>Gesamt / Total</td><td class="n">${money(o.total)}</td></tr></table>
      ${o.note ? `<div style="margin:8px 0">${esc(o.note)}</div>` : ''}<div style="border-top:1px solid #dcd8d0;padding-top:10px;margin-top:10px">Zahlbar bis / Payable by: <b>${dmy(o.due)}</b> ohne Abzug / without deduction</div>
      ${o.bank && o.bank.iban ? `<div style="margin-top:10px">${blk('Bankverbindung / Bank details', [o.bank.name || o.seller.company, 'IBAN: ' + o.bank.iban + (o.bank.bic ? '   BIC: ' + o.bank.bic : ''), 'Verwendungszweck / Reference: ' + o.no])}</div>` : ''}
      <div class="ft">${esc([o.seller.company, o.seller.vat ? 'UID ' + o.seller.vat : '', 'Erstellt mit TB Transport'].filter(Boolean).join(' · '))}</div></div>`;
  }
  /* full-screen view; the back button closes it */
  function docOpen(kind, o, name) {
    const v = document.createElement('div'); v.className = 'mk-dv'; v.setAttribute('data-noi18n', '');
    v.innerHTML = `<header><b>${esc(name)}</b><button type="button" data-dv="pdf">📥 PDF</button><button type="button" class="x" data-dv="x" aria-label="${H('Закрити')}">✕</button></header><div>${docHTML(kind, o)}</div>`;
    const close = () => { v.remove(); if (window.tbMkDoc === close) window.tbMkDoc = null; };
    v.addEventListener('click', async (ev) => { const b = ev.target.closest('[data-dv]'); if (!b) return; if (b.getAttribute('data-dv') === 'x') return close(); b.disabled = true; await makeDoc(kind, o, name); b.disabled = false; });
    window.tbMkDoc = close; document.body.appendChild(v);
  }
  async function makeDoc(kind, o, name) {
    tbxToast('⏳ ' + tr('Готую PDF…'), 0);
    try { const P = await pdf(), bytes = await P[kind](o); tbxToast('…', 1); await save(fname(name) + '.pdf', bytes, 'application/pdf'); return true; }
    catch (e) { console.warn('pdf', e); tbxToast('…', 1); await tbDialog({ title: 'Не вдалося', text: isNetErr(e) || /pdf_load|fetch/i.test(String(e && e.message)) ? 'Немає інтернету.' : 'Не вдалося. Спробуй ще раз.', ok: 'Зрозуміло', center: true }); return false; }
  }
  /* CMR insurance policy as a file: photo or PDF to the driver's own Google Drive, shared by link (dispatchers of agreed loads and the app owner see it) */
  const insHTML = () => (me && me.ins_file ? `<div class="mk-s" style="margin:0">📎 <a href="${esc(me.ins_file.url)}" target="_blank" rel="noopener" style="color:#1d4f9c;font-weight:800">${H('Поліс CMR додано')} ↗</a> · <button type="button" class="ml" style="padding:0" data-insf>${H('Замінити')}</button></div>`
    : `<button type="button" class="mb w" data-insf style="min-height:44px">📎 ${H('Додати поліс CMR (фото або PDF)')}</button>`);
  async function insUpload(el, company) {
    let t = null; try { t = await drive.token(); } catch (e) { return fail(e); }
    if (!t) { await driveConnect(() => tbxToast(tr('Тепер додай поліс ще раз'), 4000)); return; }
    const files = await pickFiles(); if (!files.length) return; const f = files[0];
    el.innerHTML = '<div class="mk-s" style="margin:0">⏳ ' + H('Завантажую…') + '</div>';
    try {
      const isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name || ''), blob = isPdf ? f : await shrinkPhoto(f), type = isPdf ? 'application/pdf' : (blob.type || 'image/jpeg');
      const name = fname('CMR insurance ' + (company || (me && me.company) || '') + ' ' + iso(new Date())) + (isPdf ? '.pdf' : '.jpg');
      const r = await drive.upload(blob, { type, kind: 'docs', name }); await drive.share(r.id);
      me = await rpc('tb_ins_file', { p: { url: drive.link(r.id), type, name } });
      tbxToast('✓ ' + tr('Поліс CMR додано'), 2500);
    } catch (e) { await fail(e); }
    el.innerHTML = insHTML();
  }
  /* once: the exchange only connects people; the contract of carriage is between them */
  async function terms() {
    if (!me) { try { me = await rpc('tb_me'); } catch (e) { return true; } }
    if (!me || me.terms_at || !('terms_at' in me)) return true;
    const ok = await tbDialog({ title: '📜 ' + tr('Умови біржі'), text: 'TB Transport лише з’єднує логістів і водіїв. Договір перевезення укладаєте ви між собою: за ліцензію, страховку, податки й оплату відповідає кожна сторона сама.', html: `<div class="mk-s" style="margin:0 0 10px"><a href="terms.html" target="_blank" rel="noopener" style="color:#1d4f9c;font-weight:800">${H('Прочитати повністю')} ↗</a></div>`, ok: 'Погоджуюсь', cancel: 'Пізніше', center: true });
    if (!ok) return false;
    try { await rpc('tb_terms_ok'); me.terms_at = new Date().toISOString(); } catch (e) { await fail(e); return false; }
    return true;
  }

  async function switchRole(r) {
    if (r === role()) return;
    if (!(await tbDialog({ title: r === 'logist' ? 'Перейти на логіста?' : 'Перейти на водія?', text: r === 'logist' ? 'Спершу треба підтвердити фірму. Твої дані залишаться, повернутися можна тут само.' : 'Меню зміниться, твої дані залишаться. Повернутися можна тут само.', ok: 'Перейти', cancel: 'Скасувати', center: true }))) return;
    try { await rpc('tb_me_set', { p_role: r }); } catch (e) { return fail(e); }
    ls.set(KEY_ROLE, r); reloadAll();
  }

  /* The dispatcher sees the driver all the time while the load is in the vehicle, also with the app closed: the Android service of
     «Свої на трасі» with a key that only updates this load (tb_devices.loads_only). It ends by itself on delivery. */
  async function bgStart(ask) {
    if (!bg.can()) return false; if (await bg.runs()) return true; /* already on for friends: the same positions go to the load too */
    if (ask && !(await tbDialog({ title: '📡 Показувати логісту, де ти?', text: 'Поки вантаж у машині, логіст бачитиме твоє місце, навіть коли додаток закритий. Після доставки це вимкнеться само. Друзі з груп цього не бачать.', ok: 'Увімкнути', cancel: 'Не зараз', center: true }))) return false;
    try { await bg.start(); } catch (e) { const s = String((e && (e.message || e.code)) || e); await tbDialog({ title: 'Не вдалося ввімкнути', text: /no_location/.test(s) ? 'Немає доступу до GPS – дозволь місцезнаходження для TB Transport.' : errText(e), ok: 'Зрозуміло', center: true }); return false; }
    if (ask) setTimeout(bg.keep, 1200); return true;
  }
  /* sharing with friends was switched off while a load is in the vehicle: go on for the load alone */
  async function bgKeep() { try { if (on() && bg.can() && role() === 'driver' && (await rpc('tb_loads_mine')).some((l) => !l.own && l.status === 'loaded')) await bgStart(false); } catch (e) {} }

  /* ---------------- the page itself ---------------- */
  function boot(root) {
    const LG = role() === 'logist';
    let view = LG ? 'home' : 'board', data = { board: [], mine: [], free: null, drivers: [], partners: [] }, stamp = '', pos = null, loaded = false, err = '', form = null, live = false, gate = null, fast = null, map = null, layer = null, fitted = false, busy = false, old = null;
    try { const p = JSON.parse(ls.get('tb_lastpos') || 'null'); if (p && Date.now() - p.t < 864e5) pos = [p.lat, p.lon]; } catch (e) {}
    root.className = 'mk'; root.setAttribute('data-noi18n', '');
    const eur = (n) => Number(n).toLocaleString('uk-UA', { maximumFractionDigits: 0 }) + ' €';
    const day = (d) => new Date(d + 'T12:00:00').toLocaleDateString('uk-UA', { weekday: 'short', day: 'numeric', month: 'short' });
    const stars = (s) => (s && s.n ? ' ⭐ ' + Number(s.avg).toFixed(1) + ' (' + s.n + ')' : ' · ' + tr('ще без оцінок'));
    const active = (l) => ['taken', 'onway', 'loaded'].includes(l.status);
    const visible = () => !document.hidden && (!TOP || TOP.tbCur === PAGE);

    async function savePos(c) { pos = [c.latitude, c.longitude]; ls.set('tb_lastpos', JSON.stringify({ lat: pos[0], lon: pos[1], t: Date.now() })); return pos; }
    const locate = async () => { const p = await savePos(await gps()); ls.set('tb_geo_ok', '1'); return p; };
    /* without asking: only when the person has already allowed it */
    async function locateQuiet() { let ok = ls.get('tb_geo_ok') === '1'; if (!ok) { try { ok = (await navigator.permissions.query({ name: 'geolocation' })).state === 'granted'; } catch (e) {} } if (!ok) return null; try { return await locate(); } catch (e) { ls.set('tb_geo_ok', ''); return null; } }
    async function sendFree(hours) {
      const p = await locate(); let place = ''; try { const a = await revGeo(p); place = [a.municipality, a.countryCode].filter(Boolean).join(', '); } catch (e) {}
      await rpc('tb_free_set', { p_lat: p[0], p_lng: p[1], p_place: place, p_hours: hours });
    }
    let posAt = 0;
    async function follow() { /* a job is running: the logist sees where the driver is, while the app is open */
      if (LG || document.hidden || !data.mine.some(active) || Date.now() - posAt < 5 * 6e4 - 5e3) return;
      posAt = Date.now(); const p = await locateQuiet(); if (p) await rpc('tb_load_pos', { p_lat: p[0], p_lng: p[1] }).catch(() => {});
    }
    async function load(force) {
      if (busy && !force) return; busy = true;
      try {
        const who = await rpc('tb_me'); gate = LG && locked(who) ? who : null; if (who) me = who;
        const [mine, a, b, lost, prt, un, fl] = gate ? [[], [], null] : await Promise.all([rpc('tb_loads_mine'), LG ? rpc('tb_free_drivers') : rpc('tb_loads_board'), LG ? null : rpc('tb_free_me'), LG ? null : rpc('tb_bids_lost').catch(() => []), LG ? rpc('tb_partners_list').catch(() => []) : null,
          rpc('tb_msg_unread').catch(() => []), LG ? null : rpc('tb_fleet_list').catch(() => null)]);
        data = { mine: (mine || []).filter((l) => l.own === LG), board: LG ? [] : a || [], drivers: LG ? a || [] : [], free: b, lost: lost || [], partners: prt || [], unread: un || [], fleet: fl }; err = ''; loaded = true; setTimeout(() => chatFlush(), 0);
        if (LG && view === 'home') lxStats(); if (LG && view === 'inv') lxInv();
        if (LG) news();
        else { live = bg.can() && await bg.runs(); if (live && bg.forLoad() && !data.mine.some((l) => l.status === 'loaded')) { await bg.stop(); live = false; } }
        OFF.set('loads', data);
      } catch (e) { err = errText(e); if (!loaded) { const c = await OFF.get('loads'); if (c) { data = c; loaded = true; } } }
      busy = false; const s = JSON.stringify([data, err, view, gate, live, me, !!ST]); if (s !== stamp || force) draw(); follow().catch(() => {}); if (!LG && loaded) { remind(); stats(); }
    }
    /* a logist often sits at a computer, where there are no push notifications */
    function news() {
      const now = new Map(data.mine.map((l) => [l.id, l])); let m = '';
      if (old) now.forEach((l, id) => { const o = old.get(id); if (!o) return; if (l.bids.length > o.bids.length) m = 'Водій пропонує ціну'; else if (o.status === 'open' && l.status === 'taken') m = 'Водій узяв твій вантаж'; else if (o.status !== l.status && l.status === 'declined') m = 'Водій відмовився'; });
      old = now; if (m) tbxToast('🔔 ' + tr(m), 5000);
    }

    /* ---------- pieces ---------- */
    const when = (d, t) => (d ? esc(day(d)) + (t ? ', ' + esc(t) : '') : '');
    const PACK = { euro: 'Європалети', pallet: 'Інші палети', box: 'Коробки', piece: 'Штуки', other: 'Інше' }, BODY = { any: 'Будь-яке авто', van: 'Бус', tent: 'Тент', box: 'Фургон', reefer: 'Рефрижератор' };
    const REQ = { direct: 'Пряма доставка', lift: 'Гідроборт', exchange: 'Обмін палет', side: 'Завантаження збоку', nostack: 'Не штабелювати', straps: 'Потрібні ремені', adr: 'ADR', customs: 'Митниця' };
    const PAY = { 0: 'одразу', 7: '7', 14: '14', 30: '30', 45: '45', 60: '60' };
    const ldm = (i) => (i.qty && i.l && i.w ? Math.round(i.qty * i.l * i.w / 24000 * 10) / 10 : 0); /* loading metres: floor area / 2.4 m */
    /* route with both dates, then what it is, then what the vehicle needs. Exact addresses exist only once a load is agreed */
    const head = (l, tag) => {
      const i = l.info || {}, p = l.agreed || l.price, own = !l.other || LG || l.status !== 'open', at = (k) => (own && l[k + '_addr'] && l[k + '_addr'] !== l[k + '_label'] ? '<br>' + esc(l[k + '_addr']) + (i[k[0] + 'm'] ? ' · ✍️ ' + H('вписано вручну') : '') : '');
      const cargo = [i.cargo && esc(i.cargo), i.qty && i.qty + ' × ' + H(PACK[i.pack] || PACK.other), i.l && i.w && [i.l, i.w, i.h].filter(Boolean).join('×') + ' cm', l.weight && l.weight + ' kg', ldm(i) && ldm(i) + ' LDM'].filter(Boolean).join(' · ');
      const ch = [i.body && i.body !== 'any' && BODY[i.body] && '🚐 ' + H(BODY[i.body]), i.temp && '❄️ ' + esc(i.temp)].concat((Array.isArray(i.req) ? i.req : []).map((r) => REQ[r] && H(REQ[r]))).filter(Boolean);
      return `<div class="mk-top"><div>${tag || ''}</div><div class="mk-p">${p ? eur(p) + (l.km ? `<small>${(Number(p) / l.km).toFixed(2)} €/km</small>` : '') : LG ? '' : `<small>${H('Твоя ціна')}</small>`}</div></div>
      <div class="mk-rt"><i>⬆️</i><b>${esc(l.from_label)}</b><small>${when(l.load_date, l.load_time)}${at('from')}</small>${(Array.isArray(i.stops) ? i.stops : []).map((x, j) => `<i>${x.t === 'u' ? '⤵️' : '⤴️'}</i><b>${esc(x.label)}</b><small>${H(x.t === 'u' ? 'Вивантаження' : 'Завантаження')}${x.date ? ' · ' + when(x.date, x.time) : ''}${own && l.stops_addr && l.stops_addr[j] && l.stops_addr[j] !== x.label ? '<br>' + esc(l.stops_addr[j]) : ''}</small>`).join('')}<i>⬇️</i><b>${esc(l.to_label)}</b><small>${when(l.unload_date, l.unload_time) || H('Час вивантаження не вказано')}${at('to')}</small></div>
      <div class="mk-s" style="margin-top:2px">${l.km ? '🛣 ' + (i.fm || i.tm ? '~' : '') + l.km + ' km<br>' : ''}${cargo ? '📦 ' + cargo : ''}${i.pay != null && PAY[i.pay] ? '<br>💶 ' + H('Оплата') + ': ' + (+i.pay ? PAY[i.pay] + ' ' + H('днів') : H(PAY[0])) : ''}</div>${ch.length ? '<div class="mk-ch">' + ch.map((c) => '<span>' + c + '</span>').join('') + '</div>' : ''}${l.priv ? `<div class="mk-n">🔒 ${esc(l.priv)}</div>` : ''}`;
    };
    const note = (l) => (l.note ? `<div class="mk-n">${esc(l.note)}</div>` : '');
    const btn = (a, t, cls, id) => `<button type="button" class="mb ${cls || ''}" data-m="${a}"${id ? ` data-id="${id}"` : ''}>${t}</button>`;
    const link = (a, t, id, red) => `<button type="button" class="ml ${red ? 'r' : ''}" data-m="${a}"${id ? ` data-id="${id}"` : ''}>${H(t)}</button>`;
    const go = (l, k) => 'https://www.google.com/maps/dir/?api=1&destination=' + ((l.info || {})[k[0] + 'm'] && l[k + '_addr'] ? encodeURIComponent(l[k + '_addr']) : l[k + '_lat'] + ',' + l[k + '_lng']); /* typed by hand: Google searches the text */
    const contact = (l) => (l.other && l.other.phone ? `<div class="mk-b"><a class="mb w" href="tel:+${esc(l.other.phone)}">📞 ${H('Подзвонити')}</a><a class="mb w" href="https://wa.me/${esc(l.other.phone)}" target="_blank" rel="noopener">💬 WhatsApp</a></div>` : '');
    const rate = (l) => (l.status === 'delivered' && l.other ? `<div class="mk-s">${H(l.rated ? 'Твоя оцінка' : LG ? 'Оціни водія' : 'Оціни логіста')}</div><div class="mk-st">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-m="rate" data-id="${l.id}" data-n="${n}" aria-label="${n}"${l.rated >= n ? ' class="on"' : ''}>★</button>`).join('')}</div>` : '');
    const TAG = { open: ['Чекає на водія', 'b'], taken: [LG ? 'Водія знайдено' : 'Взято', 'g'], onway: ['Їде на завантаження', 'g'], loaded: ['Завантажено, в дорозі', 'g'], delivered: ['Доставлено', ''], declined: ['Водій відмовився', 'r'], cancelled: ['Скасовано', 'r'] };
    const tag = (l) => `<span class="mk-tag ${TAG[l.status][1]}">${H(TAG[l.status][0])}</span>`;
    const empty = (t) => `<div class="mk-c mk-e">${loaded ? H(t) : '⏳'}</div>`;

    /* ---------- documents: transport order, CMR photo, invoice, payment, what a load earns ---------- */
    const PACK_EN = { euro: 'Euro pallets', pallet: 'pallets', box: 'boxes', piece: 'pieces', other: 'units' }, BODY_EN = { van: 'Van', tent: 'Curtainsider', box: 'Box van', reefer: 'Reefer' };
    const REQ_EN = { direct: 'Direct delivery', lift: 'Tail lift', exchange: 'Pallet exchange', side: 'Side loading', nostack: 'Do not stack', straps: 'Straps required', adr: 'ADR', customs: 'Customs' };
    const cargoLines = (l) => { const i = l.info || {}; return [[i.cargo, i.qty && i.qty + ' × ' + (PACK_EN[i.pack] || PACK_EN.other), i.l && i.w && [i.l, i.w, i.h].filter(Boolean).join('×') + ' cm'].filter(Boolean).join(' · '),
      [l.weight && l.weight + ' kg', ldm(i) && ldm(i) + ' LDM'].filter(Boolean).join(' · '), [i.body && i.body !== 'any' && BODY_EN[i.body], i.temp].concat((Array.isArray(i.req) ? i.req : []).map((r) => REQ_EN[r])).filter(Boolean).join(', ')].filter(Boolean); };
    const myParty = () => partyOf(me || {});
    async function orderPdf(l) {
      if (!firmReady(me) && !(await firmDialog('Для заявки потрібні дані твоєї фірми: назва, адреса, країна.'))) return;
      const oth = partyOf(l.other || {}), mine = myParty();
      const o = { no: orderNo(l), date: String(l.created_at).slice(0, 10), logist: LG ? mine : oth, driver: LG ? oth : mine,
        from: { label: l.from_label, addr: l.from_addr || l.from_label, date: l.load_date, time: l.load_time }, to: { label: l.to_label, addr: l.to_addr || l.to_label, date: l.unload_date, time: l.unload_time },
        cargo: cargoLines(l), km: l.km, price: l.agreed || l.price, pay: (l.info || {}).pay ?? 30, note: l.note, priv: l.priv, ok: { logist: l.created_at, driver: l.order_ok_at },
        stops: ((l.info || {}).stops || []).map((x, j) => ({ type: x.t, label: x.label, addr: (l.stops_addr || [])[j] || x.label, date: x.date, time: x.time })) };
      return docOpen('order', o, 'Transportauftrag ' + o.no);
    }
    async function orderOk(l) {
      if (!(await tbDialog({ title: '✍️ ' + tr('Підтвердити заявку?'), text: orderNo(l) + '\n' + l.from_label + ' → ' + l.to_label + ' · ' + eur(l.agreed || l.price) + '\n\n' + tr('Ти погоджуєшся виконати перевезення на цих умовах. Логіст отримає сповіщення.'), ok: 'Підтверджую', cancel: 'Скасувати', center: true }))) return;
      return act('tb_order_ok', { p_id: l.id }, 'Заявку підтверджено');
    }
    /* a delivered load becomes a trip in the logbook by itself (once; what the driver changes there stays) */
    const tripId = (l) => 'ld' + String(l.id).replace(/-/g, '').slice(0, 12);
    async function tripSync(l, patch) {
      try {
        const id = tripId(l), cur = await docsGet('fahrtenbuch', id);
        if (cur && !patch) return;
        const base = cur || { date: l.load_date, from: l.from_label, fromA: l.from_addr && l.from_addr !== l.from_label ? l.from_addr : '', to: l.to_label, toA: l.to_addr && l.to_addr !== l.to_label ? l.to_addr : '', km: l.km || 0, price: Number(l.agreed || l.price) || 0,
          client: (l.other && l.other.company) || '', paid: false, note: tr('Заявка') + ' ' + orderNo(l), via: [], created: new Date().toISOString(), load: l.id };
        await docsPut('fahrtenbuch', id, Object.assign(base, patch || {}));
      } catch (e) { console.warn('trip', e); }
    }
    /* signed CMR: to the driver's own Google Drive, opened by link for the dispatcher of this load */
    async function podAdd(l) {
      let t = null; try { t = await drive.token(); } catch (e) { return fail(e); }
      if (!t) { await driveConnect(() => podAdd(l)); return; }
      const files = await pickFiles(); if (!files.length) return;
      tbxToast('⏳ ' + tr('Надсилаю фото CMR…'), 0);
      const L = (l.pod || []).slice(), cmr = [];
      try {
        for (let i = 0; i < files.length && L.length < 10; i++) {
          const f = files[i], isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name || ''), blob = isPdf ? f : await shrinkPhoto(f), type = isPdf ? 'application/pdf' : (blob.type || 'image/jpeg');
          const nm = fname([l.load_date, 'CMR', l.from_label, '-', l.to_label, orderNo(l), L.length + 1].join(' ')) + (isPdf ? '.pdf' : '.jpg');
          const r = await drive.upload(blob, { type, kind: 'cmr', name: nm }); await drive.share(r.id);
          L.push({ url: drive.link(r.id), type }); cmr.push({ id: r.id, type, name: nm });
        }
        await rpc('tb_load_pod', { p_id: l.id, p_files: L });
        await tripSync(l); const id = tripId(l), cur = await docsGet('fahrtenbuch', id);
        if (cur) await docsPut('fahrtenbuch', id, Object.assign(cur, { cmr: (Array.isArray(cur.cmr) ? cur.cmr : []).concat(cmr) }));
        tbxToast('✓ ' + tr('Логіст бачить фото CMR'), 3000);
      } catch (e) { tbxToast('…', 1); await fail(e); }
      load(true);
    }
    /* the driver's invoice for a delivered load: VAT by the two countries, number counted per year, PDF for the dispatcher */
    async function invoice(l) {
      if (l.inv && l.inv.doc) return docOpen('invoice', l.inv.doc, 'Rechnung ' + l.inv.no); /* as it was made */
      if (!l.inv && !(Array.isArray(l.pod) && l.pod.length)) { /* the invoice goes with the signed CMR */
        if (await tbDialog({ title: '📷 ' + tr('Спершу фото CMR'), text: 'Рахунок можна виставити, коли додано фото підписаного CMR: логіст платить за рахунком і CMR.', ok: 'Сфотографувати', cancel: 'Пізніше', center: true })) await podAdd(l);
        return;
      }
      let bank = (await docsGet('_profile', 'bank').catch(() => null)) || {};
      if (!firmReady(me) || !bank.iban) { if (!(await firmDialog('Для рахунку потрібні адреса фірми й IBAN.'))) return; bank = (await docsGet('_profile', 'bank').catch(() => null)) || {}; if (!firmReady(me) || !bank.iban) return; }
      const oth = partyOf(l.other || {}), sc = ccOf(me) || 'AT', bc = ccOf(l.other || {}), net = Number(l.agreed || l.price) || 0;
      let rate = VAT_STD[sc] ?? 20, why = '', note = '';
      if (bank.small) { rate = 0; why = 'без ПДВ'; note = sc === 'AT' ? 'Umsatzsteuerbefreit – Kleinunternehmer gem. § 6 Abs. 1 Z 27 UStG. / VAT exempt (small business).' : 'Umsatzsteuerbefreit (Kleinunternehmer). / VAT exempt (small business).'; }
      else if (bc && bc !== sc && EU.includes(bc) && oth.vat) { rate = 0; why = 'reverse charge, 0 % ПДВ'; note = 'Steuerschuldnerschaft des Leistungsempfängers (Reverse Charge). / Reverse charge: VAT to be accounted for by the recipient.'; }
      else if (bc && bc !== sc && !EU.includes(bc)) { rate = 0; why = 'поза ЄС, 0 % ПДВ'; note = 'Nicht im Inland steuerbar. / Not subject to VAT in ' + sc + '.'; }
      let inv = l.inv;
      if (!inv) {
        const td = iso(new Date()), pay = +((l.info || {}).pay ?? 30), due = iso(new Date(Date.now() + pay * 864e5));
        const cnt = (await docsGet('_profile', 'invoice').catch(() => null)) || {}, y = td.slice(0, 4), n = cnt.y === y ? (cnt.n || 0) + 1 : 1, no0 = y + '-' + String(n).padStart(3, '0');
        const no = await tbDialog({ title: '🧾 ' + tr('Новий рахунок'), text: (oth.company || '') + '\n' + l.from_label + ' → ' + l.to_label + '\n' + eur(net) + ' ' + tr('нетто') + (rate ? ' + ' + rate + ' % ' + tr('ПДВ') : ' · ' + tr(why)) + '\n' + tr('Оплата до') + ' ' + dmy(due) + '\n\n' + tr('Номер рахунку'), input: no0, ok: 'Створити PDF', cancel: 'Скасувати', center: true });
        if (no === null) return; const num = String(no).trim() || no0, vat = Math.round(net * rate) / 100;
        inv = { no: num, date: td, due, net, vat, total: Math.round((net + vat) * 100) / 100 };
        inv.doc = invDoc(l, inv, oth, bank, note);
        try { await rpc('tb_load_invoice', { p_id: l.id, p: inv }); if (num === no0) await docsPut('_profile', 'invoice', { y, n }); } catch (e) { return fail(e); }
        await tripSync(l); await tripSync(l, { inv: num });
      }
      const o = inv.doc || invDoc(l, inv, oth, bank, note);
      docOpen('invoice', o, 'Rechnung ' + inv.no); load(true);
    }
    function invDoc(l, inv, oth, bank, note) {
      const r = inv.net ? Math.round(inv.vat / inv.net * 1000) / 10 : 0;
      return { no: inv.no, date: inv.date, due: inv.due, service: String(l.delivered_at || l.unload_date || inv.date).slice(0, 10), seller: myParty(), buyer: oth,
 lines: [{ text: 'Transport ' + [l.from_label].concat(((l.info || {}).stops || []).map((x) => x.label), [l.to_label]).join(' → ') + ' (' + dmy(l.load_date) + (l.unload_date && l.unload_date !== l.load_date ? ' – ' + dmy(l.unload_date) : '') + ')' + (l.km ? ', ~' + l.km + ' km' : '') + '\nAuftrag / Order ' + orderNo(l), net: inv.net }],
        rate: r, note: r ? '' : note, net: inv.net, vat: inv.vat, total: inv.total, ref: 'Auftrag ' + orderNo(l), bank: { iban: bank.iban, bic: bank.bic, name: me.company || me.name } };
    }
    async function paid(l, v) {
      if (!v && !(await tbDialog({ title: 'Позначити як неоплачений?', ok: 'Так', cancel: 'Скасувати', center: true }))) return;
      if (await act('tb_load_paid', { p_id: l.id, p_paid: v }, v ? 'Позначено як оплачений' : '')) { await tripSync(l); tripSync(l, { paid: v }); }
    }
    /* what a load earns after diesel and tolls, from the driver's own trips and expenses of the last 4 months */
    let ST = null;
    async function stats() {
      if (ST || LG) return; ST = { busy: 1 };
      const D = { cons: 8.5, lp: 1.55, tollKm: 0.03, own: false };
      try {
        const since = iso(new Date(Date.now() - 120 * 864e5)), { data, error } = await sb.from('docs').select('ns,data').eq('user_id', user().id).in('ns', ['fahrtenbuch', 'ausgaben']); if (error) throw error;
        const n = (v) => parseFloat(String(v ?? '').replace(',', '.')) || 0; let km = 0, dl = 0, de = 0, toll = 0;
        (data || []).forEach((r) => { const x = r.data || {}; if (String(x.date || '').slice(0, 10) < since) return; const netv = n(x.amount) / (1 + (x.vat == null ? 20 : n(x.vat)) / 100);
          if (r.ns === 'fahrtenbuch') km += n(x.km); else if (x.cat === 'Diesel') { dl += n(x.liters); de += netv; } else if (x.cat === 'Maut/Vignette') toll += netv; });
        const cons = km > 500 && dl ? dl / km * 100 : 0, lp = dl ? de / dl : 0, own = cons >= 4 && cons <= 25;
        ST = { cons: own ? cons : D.cons, lp: lp >= 0.9 && lp <= 2.5 ? lp : D.lp, tollKm: km > 500 && toll / km <= 0.25 ? toll / km : D.tollKm, own };
      } catch (e) { ST = D; }
      draw();
    }
    const costs = () => (ST && !ST.busy ? { diesel: ST.cons / 100 * ST.lp, toll: ST.tollKm } : null);
    /* tolls of the real route (country by country), counted once per load and kept on the phone; until then the average from own expenses */
    const TK = 'tb_toll2', TOLL = (() => { try { return JSON.parse(ls.get(TK) || '{}'); } catch (e) { return {}; } })(), tollQ = [], tollBusy = new Set(), tollFail = new Set();
    const tollOf = (l) => TOLL[l.id + ':' + l.from_lat + ',' + l.to_lat];
    function tollWant(l) {
      if (LG || !tolls || !l || !l.km || tollOf(l) || tollBusy.has(l.id) || tollFail.has(l.id)) return; tollBusy.add(l.id); tollQ.push(l); if (tollQ.length === 1) tollRun();
    }
    async function tollRun() {
      while (tollQ.length) {
        const l = tollQ[0], st = ((l.info || {}).stops || []).filter((x) => x.lat != null).map((x) => [x.lat, x.lng]);
        try { const r = await tolls([l.from_lat, l.from_lng], [l.to_lat, l.to_lng], st); TOLL[l.id + ':' + l.from_lat + ',' + l.to_lat] = Object.assign(r, { at: Date.now() });
          const keys = Object.keys(TOLL).sort((a, b) => TOLL[b].at - TOLL[a].at); keys.slice(300).forEach((k) => delete TOLL[k]); ls.set(TK, JSON.stringify(TOLL)); } catch (e) { console.warn('tolls', e); tollFail.add(l.id); }
        tollQ.shift(); tollBusy.delete(l.id); await new Promise((r) => setTimeout(r, 250));
      }
      draw();
    }
    const netCalc = (l, d) => { const p = Number(l.price), c = costs(); if (!p || !l.km || !c) return null; const dk = Math.max(0, Math.round(d || 0)), fuel = (l.km + dk) * c.diesel, t = tollOf(l), toll = t ? t.toll : l.km * c.toll; return { p, dk, fuel, toll, t, net: p - fuel - toll }; };
    const netHTML = (l, d) => { const x = netCalc(l, d); return x ? `<div class="mk-tr" style="color:#178a4c">≈ ${eur(x.net)} ${H('чистими')} · ${(x.net / l.km).toFixed(2)} €/km <button type="button" class="ml" style="padding:0 4px;font-size:13px" data-m="netinfo" data-id="${l.id}" aria-label="${H('Як пораховано')}">ⓘ</button></div>` : ''; };
    function netInfo(l) {
      tollWant(l); const d = pos ? dist(pos, [l.from_lat, l.from_lng]) : 0, x = netCalc(l, d); if (!x) return;
      return tbDialog({ title: '≈ ' + eur(x.net) + ' ' + tr('чистими'), center: true, ok: 'Зрозуміло',
        text: tr('Ціна') + ': ' + eur(x.p) + '\n− ' + tr('Дизель') + ': ' + eur(x.fuel) + ' (' + (l.km + x.dk) + ' km' + (x.dk ? ', ' + tr('з них до завантаження') + ' ' + x.dk : '') + ' · ' + ST.cons.toFixed(1) + ' l/100 km · ' + ST.lp.toFixed(2) + ' €/l)\n− ' + tr('Мито') + ': ' + eur(x.toll) + (x.t ? ' (' + (x.t.tollKm ? Object.entries(x.t.by).map(([c, k]) => c + ' ' + k + ' km').join(', ') : tr('платних доріг немає')) + ')' : ' (' + tr('середнє з твоїх витрат, точне рахується…') + ')')
          + (x.t && x.t.vig.length ? '\n' + tr('Віньєтки') + ' (' + x.t.vig.join(', ') + ') ' + tr('не враховано: це річна витрата, а не за рейс.') : '')
          + '\n\n' + tr(ST.own ? 'Дизель – з твоїх поїздок і витрат за 4 місяці, без ПДВ.' : 'Дизель: поки мало твоїх даних – беру середні значення для буса.') + (x.t ? ' ' + tr('Мито – по реальному маршруту для буса до 3,5 т.') : '') });
    }
    /* who the other side is: checked company, CMR insurance, how a dispatcher pays, cancellations */
    const payTxt = (p) => (!p ? '' : (p.n ? '💶 ' + tr('оплачує вчасно') + ' ' + p.ontime + '/' + p.n : '💶 ' + tr('ще без оплат через біржу')) + (p.late ? ' · ⚠️ ' + p.late + ' ' + tr('прострочено') : ''));
    const trustArr = (t) => (!t ? [] : [t.done >= 5 && !t.cancels && '🏅 ' + tr('надійний партнер'), t.verified && '✅ ' + tr('фірму перевірено'), t.done && '📦 ' + tr('рейсів') + ': ' + t.done, t.ins_until && '🛡 CMR ' + tr('до') + ' ' + dmy(t.ins_until).slice(3), payTxt(t.pay), t.cancels ? '↩️ ' + tr('скасувань') + ': ' + t.cancels : ''].filter(Boolean));
    const trustTxt = (t) => { const a = trustArr(t); return a.length ? `<div class="mk-tr">${esc(a.join(' · '))}</div>` : ''; };
    const docsHTML = (l) => {
      if (!['taken', 'onway', 'loaded', 'delivered'].includes(l.status) || !l.other) return '';
      if (!LG && l.crew && l.status === 'taken' && !l.order_ok_at) return `<div class="mk-doc">${chatBtn(l, myId())}</div><div class="mk-tr">⏳ ${H('Фірма ще не підтвердила заявку. Їхати можна після підтвердження.')}</div>`;
      const B = [], pod = Array.isArray(l.pod) ? l.pod : [];
      B.push(chatBtn(l, LG ? l.other.id : myId()));
      if (!LG) B.push(`<button type="button" data-m="hist" data-id="${l.id}">🕓 ${H('Історія')}</button>`);
      B.push(`<button type="button" data-m="ecmr" data-id="${l.id}">✍️ e-CMR</button>`);
      if (!LG && !l.crew && !l.order_ok_at) B.push(`<button type="button" class="hot" data-m="orderok" data-id="${l.id}">✍️ ${H('Підтвердити заявку')}</button>`);
      if (!l.crew) B.push(`<button type="button" data-m="order" data-id="${l.id}">📄 ${H('Заявка')}${l.order_ok_at ? ' ✓' : LG ? ' · ' + H('не підтверджено') : ''}</button>`);
      if (LG && l.other.firm && l.other.firm.ins) B.push(`<a href="${esc(l.other.firm.ins)}" target="_blank" rel="noopener">🛡 ${H('Поліс CMR')}</a>`);
      pod.forEach((f, i) => B.push(`<a href="${esc(f.url)}" target="_blank" rel="noopener">📎 CMR${pod.length > 1 ? ' ' + (i + 1) : ''}</a>`));
      if (!LG && ['loaded', 'delivered'].includes(l.status)) B.push(`<button type="button"${l.status === 'delivered' && !pod.length ? ' class="warn"' : ''} data-m="pod" data-id="${l.id}">📷 ${H(pod.length ? 'Ще фото CMR' : 'Фото CMR')}</button>`);
      if (!LG && !l.crew && l.status === 'delivered') B.push(`<button type="button"${l.inv || !pod.length ? '' : ' class="hot"'} data-m="inv" data-id="${l.id}">🧾 ${l.inv ? H('Рахунок') + ' ' + esc(l.inv.no) : H('Виставити рахунок')}</button>`);
      if (LG && l.inv && l.inv.doc) B.push(`<button type="button" data-m="invview" data-id="${l.id}">🧾 ${H('Рахунок')} ${esc(l.inv.no)}</button>`);
      let pay = '';
      if (l.inv) {
        const late = !l.paid_at && l.inv.due < today(), days = Math.round((Date.now() - new Date(l.inv.due + 'T12:00:00')) / 864e5);
        pay = `<div class="mk-pay${late ? ' late' : ''}"><div>${LG ? '🧾 ' + H('Рахунок') + ' ' + esc(l.inv.no) + ' · ' + eur(l.inv.total) + '<br>' : ''}${l.paid_at ? '✓ <b>' + H('Оплачено') + '</b> ' + dmy(l.paid_at) : late ? '⚠️ <b>' + H('Прострочено на') + ' ' + days + ' ' + H('дн.') + '</b>' : '💶 ' + H('Оплата до') + ' <b>' + dmy(l.inv.due) + '</b>'}${!l.paid_at && l.pay_sent_at ? '<br>💸 ' + H(LG ? 'ти позначив оплату' : 'логіст позначив оплату') + ' ' + dmy(l.pay_sent_at) : ''}</div>${LG ? (l.paid_at ? '' : `<button type="button" class="ml" style="padding:0" data-m="paysent" data-id="${l.id}">${H(l.pay_sent_at ? 'Скасувати позначку' : 'Я оплатив')}</button>`) : l.paid_at ? `<button type="button" class="ml" style="padding:0" data-m="unpaid" data-id="${l.id}">${H('Скасувати')}</button>` : btn('paid', '✓ ' + H('Гроші прийшли'), 'g', l.id)}</div>`;
      } else if (LG && l.status === 'delivered') pay = `<div class="mk-tr">🧾 ${H(pod.length ? 'Рахунку від водія ще немає' : 'Чекаємо фото CMR і рахунок від водія')}</div>`;
      return `<div class="mk-doc">${B.join('')}</div>${pay}${arrHTML(l)}`;
    };
    /* once a day: overdue invoices, CMR insurance that runs out within 30 days */
    function remind() {
      const t = today(); if (ls.get('tb_mk_rem') === t) return;
      const m30 = iso(new Date(Date.now() + 30 * 864e5)), soon = (k) => me && me[k] && me[k] <= m30;
      const late = data.mine.filter((l) => l.inv && !l.paid_at && l.inv.due < t).length, ins = soon('ins_until'), lic = soon('lic_until'), dl = soon('dl_until');
      if (!late && !ins && !lic && !dl) return; ls.set('tb_mk_rem', t);
      setTimeout(() => tbxToast([late && '⚠️ ' + tr('Прострочені рахунки') + ': ' + late, ins && '🛡 ' + tr('CMR-страховка закінчується') + ' ' + dmy(me.ins_until), lic && '📜 ' + tr('Ліцензія закінчується') + ' ' + dmy(me.lic_until), dl && '🪪 ' + tr('Посвідчення водія закінчується') + ' ' + dmy(me.dl_until)].filter(Boolean).join(' · '), 6000), 900);
    }
    /* the loads open only with complete company data and a VAT number checked in the EU database */
    /* the same for the app owner, only his UID may still be waiting for the EU database (a new number is often not in VIES yet) */
    const dataOk = () => { if (!me) return true; const f = firmOf(me), base = me.name && me.phone && firmReady(me) && f.email;
      return LG ? !!base : !!(base && me.vat && (me.vat_status === 'ok' || me.admin) && f.gisa && me.ins_company && me.ins_until && me.ins_until >= today() && me.ins_file); };
    const needHTML = () => { const s = me.vat_status, f = firmOf(me), insOld = me.ins_until && me.ins_until < today();
      const vs = me.admin ? '' : s, msg = !LG && vs === 'pending' ? ['🔎', 'Перевіряємо UID у базі ЄС…'] : !LG && vs === 'review' ? ['📨', 'UID перевіряє власник додатка. Коли його підтвердять, прийде сповіщення.'] : !LG && vs === 'no' ? ['⚠️', 'Цей UID не дійсний у базі ЄС. Перевір номер.']
        : insOld ? ['🛡', 'CMR-страховка вже не дійсна. Онови дату, щоб далі бачити вантажі.'] : ['📋', LG ? 'Щоб викладати вантажі, заповни дані фірми: адреса й e-mail. Вони потрапляють у заявку на перевезення.' : 'Щоб бачити вантажі, заповни дані фірми: адреса, UID, GISA, CMR-страховка з файлом поліса. UID перевіряємо в базі ЄС.'];
      return `<div class="mk-c mk-e"><div style="font-size:34px;line-height:1.3">${msg[0]}</div>${H(msg[1])}<div style="height:14px"></div>${!LG && vs === 'pending' ? '' : btn('firm', H(f.addr ? 'Перевірити дані' : 'Заповнити дані'), 'g')}</div>`; };
    /* one entry to the profile (company, fleet, phone …) instead of several buttons */
    const firmBtn = () => (me ? `<button type="button" class="mk-firm" data-m="prof"><span>🏢 ${esc(me.company || tr('Моя фірма'))}${!LG && crewList().length ? ' · 🚚 ' + crewList().length : ''}</span>${firmReady(me) ? '<span>›</span>' : `<small>${H('заповни для заявок і рахунків')} ›</small>`}</button>` : '');

    /* ---------- chat, arrival by GPS, fleet ---------- */
    const myId = () => (user() || {}).id;
    const unread = (lid, d) => (data.unread || []).filter((u) => u.load === lid && (!d || u.driver === d)).reduce((x, u) => x + u.n, 0);
    const badge = (n) => (n ? ` <span class="mk-badge">${n}</span>` : '');
    /* "something new here": unread chat + (logist) driver offers not looked at yet. The tab, the filter and the card show it, and such loads come first */
    const BSEEN = (() => { try { return JSON.parse(ls.get('tb_bseen') || '{}'); } catch (e) { return {}; } })();
    const newBids = (l) => (LG && l.status === 'open' ? Math.max(0, (l.bids || []).length - (BSEEN[l.id] || 0)) : 0);
    const bidsSeen = (l) => { if (!LG || !l || !(l.bids || []).length || BSEEN[l.id] === l.bids.length) return; BSEEN[l.id] = l.bids.length; const ids = new Set(data.mine.map((x) => x.id)); Object.keys(BSEEN).forEach((k) => { if (!ids.has(k)) delete BSEEN[k]; }); ls.set('tb_bseen', JSON.stringify(BSEEN)); };
    const att = (l) => unread(l.id) + newBids(l);
    const attFirst = (L) => L.map((l, i) => [l, i]).sort((a, b) => (att(b[0]) > 0) - (att(a[0]) > 0) || a[1] - b[1]).map((x) => x[0]);
    function navBadge() { try { navBadge0(); } catch (e) {} }
    function navBadge0() { const n = data.mine.reduce((x, l) => x + att(l), 0), a = LG ? nav.querySelector('[data-n="loads"]') : [...nav.querySelectorAll('a')].find((x) => !x.getAttribute('href')); if (!a) return;
      let b = a.querySelector('.mk-nb'); if (!n) { if (b) b.remove(); return; } if (!b) { b = document.createElement('span'); b.className = 'mk-nb'; a.querySelector('.ic').appendChild(b); } b.textContent = n > 99 ? '99+' : n; }
    const chatBtn = (l, d) => (d ? `<button type="button" data-m="chat" data-id="${l.id}" data-d="${d}">💬 ${H('Чат')}${badge(unread(l.id, d))}</button>` : '');
    const hm = (t) => new Date(t).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
    const ARR = { to: ['Водій на місці розвантаження', 'Ти на місці розвантаження'], from: ['Водій на місці завантаження', 'Ти на місці завантаження'] };
    const arrived = (l) => (l.status === 'loaded' && l.at_to ? ['to', l.at_to] : ['taken', 'onway'].includes(l.status) && l.at_from ? ['from', l.at_from] : null);
    const arrHTML = (l) => { const a = arrived(l); if (!a) return '';
      return `<div class="mk-tr" style="color:#1f7a3f">🟢 ${LG ? H(ARR[a[0]][0]) + ' ' + H('з') + ' ' + hm(a[1]) : H(ARR[a[0]][1]) + (l.status === 'loaded' ? ' · ' + H('натисни «Доставив», коли вивантажиш') : l.status === 'onway' ? ' · ' + H('натисни «Завантажився», коли завантажать') : '')}</div>`; };
    const inFleet = () => !LG && data.fleet && data.fleet.owner;
    const crewList = () => (!LG && data.fleet && data.fleet.crew) || [];
    const fleetBtn = () => (LG || !me ? '' : inFleet() ? `<button type="button" class="mk-firm" data-m="fleet"><span>🚚 ${esc(data.fleet.owner.company || data.fleet.owner.name || '')}</span><small>${H('водій фірми')} ›</small></button>`
      : '');
    const crewSel = (l) => (!LG && !l.crew && crewList().length && active(l) ? `<label style="margin-top:6px">👤 ${H('Хто їде')}</label><select data-crew="${l.id}"><option value="">${H('Я сам')}</option>${crewList().map((c) => `<option value="${c.id}"${l.crew_of && l.crew_of.id === c.id ? ' selected' : ''}>${esc(c.name || '')}${c.vehicle ? ' · ' + esc(c.vehicle) : ''}</option>`).join('')}</select>` : '');
    let CH = null;
    /* chat without signal: a message that could not be sent waits on the phone and goes out by itself when the internet is back */
    const CQK = 'tb_chat_q', cq = () => { try { return JSON.parse(ls.get(CQK) || '[]'); } catch (e) { return []; } }, cqSet = (q) => ls.set(CQK, JSON.stringify(q));
    let cqBusy = false;
    async function chatFlush() {
      if (cqBusy || !navigator.onLine) return; let q = cq(); if (!q.length) return; cqBusy = true;
      try { while (q.length) { const x = q[0]; try { await rpc('tb_msg_send', { p_id: x.load, p_driver: x.driver, p_text: x.txt }); } catch (e) { if (isNetErr(e)) break; } q = cq().filter((y) => y.id !== x.id); cqSet(q); } }
      finally { cqBusy = false; } if (CH) CH.pull();
    }
    window.addEventListener('online', () => setTimeout(chatFlush, 1500));
    async function chatOpen(id, d, title) {
      if (CH) CH.close();
      const w = document.createElement('div'); w.className = 'mk-chat'; w.setAttribute('data-noi18n', '');
      const Q = LG ? ['Коли будеш на завантаженні?', 'Надішли, будь ласка, фото CMR', 'Дякую!'] : ['Я на місці', 'Запізнююсь приблизно на 30 хв', 'Завантажився, їду', 'Вивантажив', 'Дякую!'];
      w.innerHTML = `<div class="mk-chh"><button type="button" data-x aria-label="${H('Закрити')}">←</button><b>💬 ${esc(title)}</b></div><div class="mk-chl"></div><div class="mk-chq">${Q.map((q) => `<button type="button" data-q>${H(q)}</button>`).join('')}</div><form class="mk-chf"><input maxlength="1000" autocomplete="off" enterkeyhint="send" placeholder="${H('Повідомлення')}" aria-label="${H('Повідомлення')}"><button type="submit" aria-label="${H('Надіслати')}">➤</button></form>`;
      document.body.appendChild(w);
      const list = w.querySelector('.mk-chl'), inp = w.querySelector('input'), c = { id, msgs: [] };
      const paint = () => { const W = cq().filter((x) => x.load === id && x.driver === d).map((x) => ({ id: x.id, me: true, txt: x.txt, at: x.at, wait: true })), M = c.msgs.filter((m) => !String(m.id).startsWith('x')).concat(W);
        list.innerHTML = M.length ? M.map((m) => `<div class="mk-m${m.me ? ' me' : ''}">${esc(m.txt).replace(/\n/g, '<br>')}<small>${m.wait ? '⏳ ' + H('надішлеться, коли буде інтернет') : esc(new Date(m.at).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }))}</small></div>`).join('') : `<div class="mk-s" style="text-align:center;margin-top:30px">${H('Тут можна домовитися про деталі. Друга сторона отримає сповіщення.')}</div>`; list.scrollTop = list.scrollHeight; };
      c.pull = async () => { try { const m = await rpc('tb_msgs_get', { p_id: id, p_driver: d }); if (JSON.stringify(m.map((x) => x.id)) !== JSON.stringify(c.msgs.map((x) => x.id))) { c.msgs = m; paint(); } } catch (e) { console.warn('chat', e); } };
      const send = async (t) => { t = t.trim(); if (!t) return; const q = { id: 'q' + Date.now() + Math.random().toString(36).slice(2, 6), load: id, driver: d, txt: t, at: new Date().toISOString() };
        cqSet(cq().concat([q])); paint(); /* first into the waiting list, so nothing is lost if the signal drops right now */
        try { await rpc('tb_msg_send', { p_id: id, p_driver: d, p_text: t }); cqSet(cq().filter((y) => y.id !== q.id)); } catch (e) { if (!isNetErr(e)) { cqSet(cq().filter((y) => y.id !== q.id)); fail(e); } else tbxToast('⏳ ' + tr('Немає інтернету – повідомлення надішлеться саме'), 3000); }
        paint(); c.pull(); };
      c.close = () => { clearInterval(c.t); w.remove(); if (window.tbMkDoc === c.close) window.tbMkDoc = null; CH = null; load(true); };
      c.t = setInterval(() => { if (!document.hidden) c.pull(); }, 6000); CH = c; window.tbMkDoc = c.close;
      w.addEventListener('click', (ev) => { if (ev.target.closest('[data-x]')) c.close(); const q = ev.target.closest('[data-q]'); if (q) send(q.textContent); });
      w.querySelector('form').addEventListener('submit', (ev) => { ev.preventDefault(); const t = inp.value; inp.value = ''; send(t); inp.focus(); });
      paint(); await c.pull(); chatFlush();
    }
    /* what happened to the load and when – for disputes about payment or delay */
    const HIST = { posted: ['📦', 'Вантаж викладено'], bid: ['🙋', 'Ставка'], counter: ['↔️', 'Логіст запропонував'], bid_no: ['✕', 'Ставку відхилено'], price: ['✏️', 'Ціну змінено'],
      taken: ['🤝', 'Водія вибрано'], onway: ['🚐', 'Водій їде на завантаження'], at_from: ['🟢', 'Водій на місці завантаження (GPS)'], loaded: ['📦', 'Завантажено, в дорозі'], at_to: ['🟢', 'Водій на місці розвантаження (GPS)'],
      delivered: ['✅', 'Доставлено'], order_ok: ['✍️', 'Водій підтвердив заявку'], pod: ['📷', 'Додано фото CMR'], invoice: ['🧾', 'Виставлено рахунок'], pay_sent: ['💸', 'Логіст позначив оплату'], pay_sent_off: ['↩️', 'Логіст зняв позначку оплати'],
      paid: ['💶', 'Водій отримав гроші'], paid_off: ['↩️', 'Позначку «оплачено» знято'], crew: ['👤', 'Рейс призначено'], cancelled: ['⛔', 'Вантаж скасовано'], declined: ['✕', 'Водій відмовився'], returned: ['↩️', 'Водій повернув вантаж на дошку'], ecmr: ['✍️', 'Підписано e-CMR'] };
    async function history(l) {
      if (!l) return; let L; try { L = await rpc('tb_load_history', { p_id: l.id }); } catch (e) { return fail(e); }
      const at = (t) => new Date(t).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
      const line = (x) => { const d = x.data || {}, h = HIST[x.kind] || ['•', x.kind]; let t = H(h[1]);
        if (x.kind === 'posted' && d.direct) t = H('Вантаж запропоновано водієві');
        if (x.kind === 'crew' && !d.name) t = H('Фірма їде сама');
        if (x.kind === 'ecmr') t = H(d.role === 'sender' ? 'Відправник підписав e-CMR' : 'Отримувач підписав e-CMR');
        if (x.kind === 'ecmr' && d.name) t += ' · ' + esc(d.name);
        if (d.name && /^(bid|counter|bid_no|crew)$/.test(x.kind)) t += ' · ' + esc(d.name);
        if (d.price != null && !/^(onway|loaded|delivered|cancelled|declined|returned)$/.test(x.kind)) t += ' · ' + eur(d.price);
        if (x.kind === 'price' && d.old != null) t += ': ' + eur(d.old) + ' → ' + eur(d.new);
        if (x.kind === 'invoice') t += ' ' + esc(d.no || '') + (d.total ? ' · ' + eur(d.total) : '') + (d.due ? ' · ' + H('до') + ' ' + dmy(d.due) : '');
        if (x.kind === 'pod' && d.n > 1) t += ' (' + d.n + ')';
        return `<div class="mk-hi"><span>${h[0]}</span><div>${t}${x.me ? ` <small>(${H('ти')})</small>` : ''}<small>${esc(at(x.at))}</small></div></div>`; };
      return tbDialog({ title: '🕓 ' + tr('Історія вантажу'), text: l.from_label + ' → ' + l.to_label, center: true, ok: 'Зрозуміло', html: `<div class="mk-hl" data-noi18n>${(L || []).map(line).join('')}</div>` });
    }
    /* e-CMR: sender and receiver sign on THEIR OWN phone (QR or link from the driver). The driver cannot sign for them unnoticed:
       their name and contact, the time, GPS and IP of their phone are kept, and a signature on the driver's phone is marked as such */
    const signUrl = (t) => (CFG.LINK_BASE_URL || CFG.PUBLIC_BASE_URL || new URL('.', location.href).href).replace(/\/$/, '') + (CFG.LINK_BASE_URL ? '/app' : '') + '/sign.html?t=' + t;
    const qrSvg = (u) => { const q = qrcode(0, 'M'); q.addData(u); q.make(); return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }); };
    async function ecmr(l) {
      for (;;) {
        let E; try { E = await rpc('tb_ecmr_list', { p_id: l.id }); } catch (e) { return fail(e); }
        const can = !LG, row = (r, t) => { const x = E[r] || {}, ok = !!x.signed, km = ok && x.geo ? Math.round(dist([x.geo.lat, x.geo.lng], r === 'sender' ? [l.from_lat, l.from_lng] : [l.to_lat, l.to_lng])) : null;
          return `<div class="mk-rv"><b>${t}</b><br>${ok ? `✓ ${esc(x.name)}${x.company ? ', ' + esc(x.company) : ''} · ${esc(new Date(x.signed).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }))}<br><small>${x.geo ? '📍 ' + (km < 3 ? H('на місці') : km + ' km ' + H('від адреси')) : '📍 ' + H('без GPS')} · ${x.same_device ? '⚠️ ' + H('на телефоні водія') : '📱 ' + H('на своєму телефоні')}${x.remarks ? '<br>' + H('Застереження') + ': ' + esc(x.remarks) : ''}</small>`
            : `<small>${H('ще не підписано')}</small>${can ? `<span class="mk-bl"><button type="button" class="ml" data-r="0" data-ec="qr:${r}">▦ ${H('Показати QR')}</button> <button type="button" class="ml" data-r="0" data-ec="send:${r}">📤 ${H('Надіслати посилання')}</button></span>` : ''}`}</div>`; };
        const any = E.sender && E.sender.signed || E.receiver && E.receiver.signed; let pick = null;
        const d = tbDialog({ title: '✍️ e-CMR', text: tr('Відправник і отримувач підписують на своєму телефоні: скануй QR або надішли посилання. Паперовий CMR усе одно бери з собою.'), center: true, ok: 'Закрити',
          html: `<div data-noi18n>${row('sender', '📦 ' + H('Відправник (завантаження)'))}${row('receiver', '🏁 ' + H('Отримувач (розвантаження)'))}${any ? `<div style="margin-top:12px"><button type="button" class="mb w" data-r="0" data-ec="pdf">📄 ${H('Відкрити e-CMR')}</button></div>` : ''}</div>` });
        [...document.querySelectorAll('.tbx-dlg')].pop().addEventListener('click', (ev) => { const b = ev.target.closest('[data-ec]'); if (b) pick = b.getAttribute('data-ec'); }, true);
        await d; if (!pick) return load(true);
        const [k, r] = pick.split(':');
        if (k === 'pdf') { const oth = partyOf(l.other || {}), mine = myParty(), sg = {};
          ['sender', 'receiver'].forEach((x) => { const q = E[x]; if (q && q.signed) sg[x] = Object.assign({}, q, { dist: q.geo ? Math.round(dist([q.geo.lat, q.geo.lng], x === 'sender' ? [l.from_lat, l.from_lng] : [l.to_lat, l.to_lng])) : null }); });
          const o = { no: orderNo(l), date: l.load_date, logist: LG ? mine : oth, driver: LG ? oth : mine, vehicle: LG ? (l.other || {}).vehicle : me && me.vehicle, drv: l.crew_of ? l.crew_of.name : '',
            from: { label: l.from_label, addr: l.from_addr || l.from_label, date: l.load_date }, to: { label: l.to_label, addr: l.to_addr || l.to_label, date: l.unload_date }, cargo: cargoLines(l), note: l.note, sigs: sg };
          docOpen('ecmr', o, 'e-CMR ' + o.no); return; }
        let t; try { t = (E[r] && E[r].token) || await rpc('tb_ecmr_new', { p_id: l.id, p_role: r }); } catch (e) { await fail(e); continue; }
        if (!t) continue; const u = signUrl(t);
        if (k === 'send') { await shareUrl('e-CMR', tr(r === 'sender' ? 'Підпиши, будь ласка, передачу вантажу (e-CMR):' : 'Підпиши, будь ласка, отримання вантажу (e-CMR):') + ' ' + l.from_label + ' → ' + l.to_label, u); continue; }
        await tbDialog({ title: r === 'sender' ? '📦 ' + tr('Відправник') : '🏁 ' + tr('Отримувач'), center: true, ok: 'Готово', html: `<div data-noi18n style="text-align:center"><div style="max-width:280px;margin:0 auto">${qrSvg(u)}</div><div class="mk-s" style="margin:8px 0 0">${H('Хай людина відкриє камеру свого телефону й наведе на код.')}</div><div class="mk-s" style="word-break:break-all;margin-top:6px">${esc(u)}</div></div>` });
      }
    }
    async function reviews(id, d) {
      let r; try { r = await rpc('tb_reviews', { p_id: id, p_driver: d || null }); } catch (e) { return fail(e); }
      if (!r) return; const L = r.list || [];
      return tbDialog({ title: '⭐ ' + (r.stars && r.stars.n ? Number(r.stars.avg).toFixed(1) + ' · ' + r.stars.n + ' ' + tr('оцінок') : tr('ще без оцінок')), center: true, ok: 'Зрозуміло',
        html: `<div data-noi18n>${trustTxt(r.trust)}${L.length ? L.map((x) => `<div class="mk-rv">${'★'.repeat(x.stars)}${'☆'.repeat(5 - x.stars)} <small>${dmy(x.at)}</small><br>${esc(x.txt)}</div>`).join('') : `<div class="mk-s" style="margin:8px 0">${H('Відгуків словами ще немає.')}</div>`}</div>` });
    }
    const alertTxt = (x) => [x.q && '«' + x.q + '»', x.r && '≤ ' + x.r + ' km', x.kmin && '≥ ' + Number(x.kmin).toFixed(2) + ' €/km', x.body && tr(BODY[x.body] || ''), x.wmax && '≤ ' + x.wmax + ' kg'].filter(Boolean).join(' · ') || tr('Усі нові вантажі');
    let ALR = null;

    /* ---------- short cards: route, dates, price; «Детальніше» opens the rest ---------- */
    const OPEN = new Set();
    const sumHTML = (l, tagH, extra) => { const i = l.info || {}, p = l.agreed || l.price, n = (Array.isArray(i.stops) ? i.stops : []).length, u = unread(l.id);
      return `<div class="mk-top"><div>${tagH || ''}</div><div class="mk-p">${p ? eur(p) + (l.km ? `<small>${(Number(p) / l.km).toFixed(2)} €/km</small>` : '') : LG || l.crew ? '' : `<small>${H('Твоя ціна')}</small>`}</div></div>
        <div class="mk-r">${esc(l.from_label)} <i>→</i> ${esc(l.to_label)}${n ? ` <span class="mk-plus">+${n}</span>` : ''}${u ? ` <span class="mk-plus" style="background:#fdecec;color:#c93c3c">💬 ${u} ${H('нові')}</span>` : ''}${newBids(l) ? ` <span class="mk-plus" style="background:#fdecec;color:#c93c3c">🙋 ${newBids(l)} ${H('нові')}</span>` : ''}</div>
        <div class="mk-s" style="margin-top:4px">📅 ${when(l.load_date, l.load_time)}${l.unload_date && l.unload_date !== l.load_date ? ' → ' + esc(day(l.unload_date)) : ''}${l.km ? ' · ' + l.km + ' km' : ''}${l.weight ? ' · ' + l.weight + ' kg' : ''}</div>${arrHTML(l)}${extra || ''}`; };
    const more = (l) => `<button type="button" class="ml mk-more" data-m="exp" data-id="${l.id}">${OPEN.has(l.id) ? H('Згорнути') + ' ▴' : H('Детальніше') + ' ▾'}</button>`;
    /* the whole card when opened, otherwise the short one */
    const wrap = (l, full, short, cls) => { const A = att(l) ? ' mk-att' : '';
      return OPEN.has(l.id) ? full.replace(/<\/div>\s*$/, more(l) + '</div>').replace('<div class="mk-c', `<div data-card="${l.id}" class="mk-c${A}`) : `<div data-card="${l.id}" class="mk-c mk-short${A}${cls ? ' ' + cls : ''}">${short}${more(l)}</div>`; };
    /* ---------- filters ---------- */
    const FD = { q: '', date: 'all', kmin: 0, body: 'any', wmax: '', sort: 'near', open: false };
    const F = (() => { try { return Object.assign({}, FD, JSON.parse(ls.get('tb_mk_f') || '{}'), { open: false }); } catch (e) { return Object.assign({}, FD); } })();
    const LF = { q: '', st: 'act' };
    const fsave = () => ls.set('tb_mk_f', JSON.stringify(Object.assign({}, F, { open: undefined })));
    const hay = (l) => [l.from_label, l.to_label, l.company, (l.other || {}).company, (l.other || {}).name, (l.info || {}).cargo].concat(((l.info || {}).stops || []).map((x) => x.label)).filter(Boolean).join(' ').toLowerCase();
    const fCount = () => [F.date !== 'all', +F.kmin > 0, F.body !== 'any', !!F.wmax, F.sort !== 'near'].filter(Boolean).length;
    function boardItems() {
      const R = +ls.get('tb_mk_km') || 0, q = F.q.trim().toLowerCase(), td = today(), tm = iso(new Date(Date.now() + 864e5)), wk = iso(new Date(Date.now() + 7 * 864e5));
      const bk = backOf(); /* return load: start near where the current trip ends */
      let L = data.board.map((l) => ({ l, d: bk && F.back ? dist([bk.to_lat, bk.to_lng], [l.from_lat, l.from_lng]) : pos ? dist(pos, [l.from_lat, l.from_lng]) : null })).filter((x) => (bk && F.back ? x.d != null && x.d <= 150 && (!bk.unload_date || !x.l.load_date || x.l.load_date >= bk.unload_date) : x.l.direct || !R || (x.d != null && x.d <= R)));
      L = L.filter(({ l }) => { const i = l.info || {}, pk = l.price && l.km ? l.price / l.km : null;
        if (q && !q.split(/\s+/).every((w) => hay(l).includes(w))) return false;
        if (F.date === 'today' && l.load_date > td) return false; if (F.date === 'tomorrow' && l.load_date !== tm) return false; if (F.date === 'week' && l.load_date > wk) return false;
        if (+F.kmin && (pk == null || pk < +F.kmin)) return false;
        if (F.body !== 'any' && i.body && i.body !== 'any' && i.body !== F.body) return false;
        if (+F.wmax && l.weight && l.weight > +F.wmax) return false;
        return true; });
      const by = { near: (a, b) => (pos ? a.d - b.d : 0), new: (a, b) => String(b.l.created_at).localeCompare(String(a.l.created_at)), price: (a, b) => (b.l.price || 0) - (a.l.price || 0), pkm: (a, b) => ((b.l.price || 0) / (b.l.km || 1e9)) - ((a.l.price || 0) / (a.l.km || 1e9)), date: (a, b) => String(a.l.load_date).localeCompare(String(b.l.load_date)) }[F.sort] || (() => 0);
      L.sort((a, b) => (b.l.direct - a.l.direct) || by(a, b));
      L.slice(0, 8).forEach((x) => tollWant(x.l)); /* the first cards get the exact tolls by themselves */
      if (bk && F.back) L.sort((a, b) => a.d - b.d);
      return L;
    }
    const tagOf = (l) => (l.direct ? `<span class="mk-tag b">${H('Особисто тобі')}</span>` : l.first ? `<span class="mk-tag g">⭐ ${H('Спершу для своїх водіїв')}</span>` : '');
      const bidLine = (l) => (l.my_bid ? `<div class="mk-s"><b>${H('Ти запропонував')} ${eur(l.my_bid)}</b> · ${l.my_bid_no ? `<span style="color:#c93c3c">${H('логіст відхилив, можеш запропонувати іншу')}</span>` : H('логіст вибирає водія')}</div>` : '')
        + (l.my_counter ? `<div class="mk-pay"><div>↔️ ${H('Логіст пропонує')} <b>${eur(l.my_counter)}</b></div>${btn('cok', H('Погоджуюсь'), 'g', l.id)}</div>` : '')
        + (l.my_bid || l.direct ? `<div class="mk-doc">${chatBtn(l, myId())}</div>` : '');
      const acts = (l) => `<div class="mk-b">${l.price && Number(l.my_bid) !== Number(l.price) ? btn('take', H('Беру'), 'g', l.id) : ''}${btn('bid', H(l.my_bid ? 'Змінити ціну' : 'Своя ціна'), l.price ? 'w' : '', l.id)}${l.direct ? btn('no', H('Ні'), 'w', l.id) : ''}</div>`;
    const bcard = ({ l, d }) => wrap(l,
        `<div class="mk-c${l.direct ? ' me' : ''}">${head(l, tagOf(l))}
          ${netHTML(l, d)}<div class="mk-s">${d != null ? H('До завантаження') + ' ~' + Math.round(d) + ' km<br>' : ''}🏢 ${esc(l.company || '')}${esc(stars(l.stars))} <button type="button" class="ml" style="padding:0" data-m="revs" data-id="${l.id}">${H('Відгуки')}</button></div>${trustTxt(l.trust)}${note(l)}
          ${bidLine(l)}${acts(l)}${l.my_bid && !l.my_bid_no ? link('unbid', 'Забрати пропозицію', l.id, 1) : ''}</div>`,
        sumHTML(l, tagOf(l), netHTML(l, d) + (d != null ? `<div class="mk-s">${H('До завантаження')} ~${Math.round(d)} km · 🏢 ${esc(l.company || '')}</div>` : '')) + bidLine(l) + acts(l), l.direct ? 'me' : '');
    const bkey = (l) => l.from_lat + ',' + l.from_lng;
    let BSEL = null, bmap = null, bmView = null, MS = null;
    function boardList() {
      const L = boardItems(), R = +ls.get('tb_mk_km') || 0, q = F.q.trim();
      if (!L.length) return emptyBoard(R || q || fCount() || F.back);
      const cnt = `<div class="mk-s" style="margin:0 4px 8px">${H('Знайдено')}: ${L.length}</div>`;
      if (F.map) { const sel = BSEL ? L.filter((x) => bkey(x.l) === BSEL) : [];
        return cnt + `<div class="mk-bmap"></div><div class="mk-bsel">${sel.length ? sel.map(bcard).join('') : `<div class="mk-s" style="text-align:center;margin:8px 0 14px">${H('Натисни на ціну на карті, щоб побачити вантаж')}</div>`}</div>`; }
      return cnt + L.map(bcard).join('') + (L.length < 5 ? inviteCard('logist') : '');
    }
    /* a new exchange: an empty board must not look dead – what is there, an alert for new loads, and an invite */
    const statsLine = () => (MS ? `<div class="mk-kpi" style="margin:10px 0 0"><div><small>${H('Водіїв')}</small><b>${MS.drivers}</b></div><div><small>${H('Логістів')}</small><b>${MS.logists}</b></div><div><small>${H('Вантажів за 7 днів')}</small><b>${MS.week}</b></div></div>` : '');
    function statsLoad() { if (MS) return; MS = { drivers: '…', logists: '…', week: '…', free: '…', open: '…' }; rpc('tb_market_stats').then((r) => { MS = r || null; draw(); }).catch(() => { MS = null; }); }
    const inviteCard = (who) => `<div class="mk-c mk-inv"><b>📨 ${H(who === 'logist' ? 'Знаєш логіста?' : 'Знаєш водіїв з бусами?')}</b><div class="mk-s" style="margin:4px 0 10px">${H(who === 'logist' ? 'Надішли йому посилання: його вантажі побачиш першим, а біржа швидше наповниться.' : 'Надішли їм посилання: що більше водіїв, то швидше беруть твої вантажі.')}</div>${btn('invite', H('Запросити'), 'w')}</div>`;
    function emptyBoard(filtered) {
      if (filtered) return empty('Нічого не знайдено. Спробуй інші фільтри.');
      statsLoad();
      return `<div class="mk-c mk-e" style="text-align:left"><div style="font-size:30px">📭</div><b>${H('Зараз вантажів немає')}</b><div class="mk-s" style="margin:4px 0 0">${H('Біржа нова й росте. Ось що можна зробити:')}</div>${statsLine()}
        <div style="height:12px"></div>${btn('alertnow', '🔔 ' + H('Сповістити, коли з’явиться вантаж'), 'g')}<div style="height:8px"></div>${btn('free', '🟢 ' + H('Увімкнути «Я вільний»'), 'w')}<div class="mk-s" style="margin:6px 0 0">${H('Логісти побачать тебе на карті й запропонують вантаж самі.')}</div></div>` + inviteCard('logist');
    }
    async function invite() {
      const base = (CFG.LINK_BASE_URL || CFG.PUBLIC_BASE_URL || new URL('.', location.href).href).replace(/\/$/, '') + '/?ref=' + encodeURIComponent(user().id.slice(0, 8)); /* the landing page explains the app and where to get it */
      await shareUrl('TB Transport', tr(LG ? 'Я викладаю вантажі на TB Transport – біржі для бусів до 3,5 т. Реєструйся, і зможеш брати мої вантажі:' : 'Я на TB Transport – біржі вантажів для бусів до 3,5 т. Виклади вантаж, і водії поруч одразу його побачать:'), base);
    }
    async function paintBoard() {
      const el = root.querySelector('.mk-bmap'); if (!el) return; let Lf;
      try { Lf = await leaflet(); } catch (e) { el.innerHTML = `<div class="mk-e">${H('Карта не завантажилась – перевір інтернет.')}</div>`; return; }
      if (!el.isConnected || el._done) return; el._done = 1;
      if (bmap) { try { bmap.remove(); } catch (e) {} }
      bmap = Lf.map(el, { zoomControl: false, zoomAnimation: false });
      Lf.tileLayer('https://api.tomtom.com/map/1/tile/basic/main/{z}/{x}/{y}.png?key=' + encodeURIComponent(CFG.TOMTOM_KEY), { maxZoom: 18, attribution: '© TomTom' }).addTo(bmap);
      const G = new Map(); boardItems().forEach((x) => { const k = bkey(x.l); if (!G.has(k)) G.set(k, []); G.get(k).push(x); }); const P = [];
      G.forEach((g, k) => { const p = [g[0].l.from_lat, g[0].l.from_lng]; P.push(p);
        const lab = g.length > 1 ? g.length + ' · ' + tr('вантажі') : g[0].l.price ? eur(g[0].l.price) : tr('Твоя ціна');
        const m = Lf.marker(p, { icon: Lf.divIcon({ className: '', iconSize: [0, 0], html: `<div class="mk-bp${BSEL === k ? ' on' : ''}${g.some((x) => x.l.direct) ? ' me' : ''}" data-noi18n data-bk="${k}">${esc(lab)}</div>` }) }).addTo(bmap);
        m.on('click', () => { BSEL = k; root.querySelectorAll('.mk-bp').forEach((x) => x.classList.toggle('on', x.getAttribute('data-bk') === k)); const box = root.querySelector('.mk-bsel'); if (box) box.innerHTML = g.map(bcard).join(''); }); });
      if (pos) { Lf.circleMarker(pos, { radius: 7, color: '#fff', weight: 2, fillColor: '#1d4f9c', fillOpacity: 1 }).addTo(bmap); P.push(pos); }
      if (bmView) bmap.setView(bmView[0], bmView[1]); else if (P.length > 1) bmap.fitBounds(P, { padding: [40, 40], maxZoom: 9 }); else bmap.setView(P[0] || [48.8, 14], P.length ? 8 : 5);
      bmap.on('moveend', () => { bmView = [bmap.getCenter(), bmap.getZoom()]; });
    }
    const backOf = () => (data.mine || []).filter((l) => l.status === 'taken' || l.status === 'loaded').sort((a, b) => String(b.unload_date || b.load_date).localeCompare(String(a.unload_date || a.load_date)))[0] || null;
    function boardHTML() {
      const bk = backOf(), backH = bk ? `<button type="button" class="mk-chip${F.back ? ' on' : ''}" data-m="fback">🔁 ${H('Зворотний вантаж')}: ${H('біля')} ${esc(bk.to_label)}</button>` : '';
      const R = +ls.get('tb_mk_km') || 0, o = (k, v, t) => `<option value="${v}"${String(F[k]) === String(v) ? ' selected' : ''}>${H(t)}</option>`, n = fCount();
      return `<div class="mk-fbar"><input id="mk-q" type="search" autocomplete="off" value="${esc(F.q)}" placeholder="${H('Пошук: місто, країна, вантаж')}" aria-label="${H('Пошук')}"><button type="button" class="mb w" data-m="fmap" style="width:auto" aria-label="${H(F.map ? 'Список' : 'Карта')}">${F.map ? '☰' : '🗺'}</button><button type="button" class="mb w" data-m="fopen" style="width:auto">⚙️${n ? ' ' + n : ''}</button></div>
        ${backH}<select data-f="km" aria-label="${H('Відстань')}" style="margin-bottom:10px">${[0, 50, 100, 200, 500].map((x) => `<option value="${x}"${x === R ? ' selected' : ''}>${x ? H('Завантаження ближче ніж') + ' ' + x + ' km' : H('Будь-яка відстань')}</option>`).join('')}</select>
        ${F.open ? `<div class="mk-c mk-fp"><div class="g2"><div><label>${H('Дата завантаження')}</label><select data-ff2="date">${o('date', 'all', 'Будь-яка')}${o('date', 'today', 'Сьогодні')}${o('date', 'tomorrow', 'Завтра')}${o('date', 'week', 'Найближчі 7 днів')}</select></div>
          <div><label>${H('Мінімум €/км')}</label><select data-ff2="kmin">${o('kmin', 0, 'Будь-яка ціна')}${[0.8, 1, 1.2, 1.5, 2].map((x) => `<option value="${x}"${+F.kmin === x ? ' selected' : ''}>≥ ${x.toFixed(2)} €/km</option>`).join('')}</select></div></div>
          <div class="g2"><div><label>${H('Кузов')}</label><select data-ff2="body">${o('body', 'any', 'Будь-який')}${['van', 'tent', 'box', 'reefer'].map((k) => o('body', k, BODY[k])).join('')}</select></div>
          <div><label>${H('Моя вантажність, кг')}</label><input data-ff2="wmax" inputmode="numeric" value="${esc(F.wmax)}" placeholder="950"></div></div>
          <label>${H('Сортування')}</label><select data-ff2="sort">${o('sort', 'near', 'Найближчі')}${o('sort', 'new', 'Нові')}${o('sort', 'date', 'За датою')}${o('sort', 'price', 'Найдорожчі')}${o('sort', 'pkm', 'Найкраще €/км')}</select>
          ${n ? `<div style="text-align:center">${link('freset', 'Скинути фільтри')}</div>` : ''}
          <div style="height:10px"></div>${btn('alertadd', '🔔 ' + H('Сповіщати про нові такі вантажі'), 'w')}
          ${ALR && ALR.length ? `<h4 style="margin:12px 0 4px">🔔 ${H('Мої сповіщення')}</h4>` + ALR.map((x) => `<div class="mk-li"><button type="button" class="ml" style="text-align:left;padding:6px 0" data-m="alertuse" data-id="${x.id}">${esc(alertTxt(x))}</button><button type="button" class="ml r" data-m="alertdel" data-id="${x.id}" aria-label="${H('Видалити')}">✕</button></div>`).join('') : ''}</div>` : ''}
        <div class="mk-list">${boardList()}</div>`;
    }
    /* ---------- dispatcher: overview, invoices, client link ---------- */
    const LX = { stats: null, inv: null, per: 'm', f: 'open' };
    const perRange = () => { const d = new Date(), y = d.getFullYear(), m = d.getMonth(); return [iso(LX.per === 'y' ? new Date(y, 0, 1) : LX.per === 'q' ? new Date(y, m - (m % 3), 1) : new Date(y, m, 1)), iso(d)]; };
    async function lxStats(force) { if (LX.sb || (LX.stats && !force)) return; LX.sb = 1; try { const [a, b] = perRange(); LX.stats = await rpc('tb_logist_stats', { p_from: a, p_to: b }); } catch (e) { LX.stats = { err: errText(e) }; } LX.sb = 0; if (view === 'home') draw(); }
    async function lxInv(force) { if (LX.ib || (LX.inv && !force)) return; LX.ib = 1; try { LX.inv = await rpc('tb_logist_invoices'); } catch (e) { LX.inv = { err: errText(e) }; } LX.ib = 0; if (view === 'inv') draw(); }
    const eta = (l) => { if (!l.pos_at) return ''; const t = l.status === 'loaded' ? [l.to_lat, l.to_lng] : [l.from_lat, l.from_lng], km = dist([l.pos_lat, l.pos_lng], t) * 1.25, min = Math.round(km / 70 * 60);
      return km < 3 ? tr('на місці') : '~' + (min >= 60 ? Math.floor(min / 60) + ' ' + tr('год') + ' ' : '') + (min % 60) + ' ' + tr('хв') + ' ' + tr(l.status === 'loaded' ? 'до розвантаження' : 'до завантаження'); };
    function homeHTML() {
      const M = data.mine, A = M.filter(active), T = [], td = today();
      M.forEach((l) => { const r = esc(l.from_label) + ' → ' + esc(l.to_label);
        if (l.status === 'open' && l.bids.length) T.push(['🙋', tr('Вибери водія') + ' · ' + l.bids.length, r, 'loads']);
        if (l.status === 'taken' && !l.order_ok_at) T.push(['✍️', tr('Водій ще не підтвердив заявку'), r, 'loads']);
        if (unread(l.id)) T.push(['💬', tr('Нові повідомлення') + ' · ' + unread(l.id), r, 'loads']);
        if (arrived(l)) T.push(['🟢', tr(ARR[arrived(l)[0]][0]) + ' ' + tr('з') + ' ' + hm(arrived(l)[1]), r, 'loads']);
        if (l.status === 'delivered' && !(l.pod || []).length) T.push(['📷', tr('Чекаємо фото CMR'), r, 'loads']);
        if (l.inv && !l.paid_at && !l.pay_sent_at) T.push([l.inv.due < td ? '⚠️' : '🧾', tr('Рахунок') + ' ' + esc(l.inv.no) + ' · ' + eur(l.inv.total) + ' · ' + (l.inv.due < td ? tr('прострочено') : tr('до') + ' ' + dmy(l.inv.due)), r, 'inv']); });
      const S = LX.stats, PER = [['m', 'Місяць'], ['q', 'Квартал'], ['y', 'Рік']];
      const bars = S && S.months && S.months.length ? (() => { const mx = Math.max(1, ...S.months.map((x) => Number(x.sum) || 0)); return `<div class="mk-bars">${S.months.map((x) => `<div><i style="height:${Math.round((Number(x.sum) || 0) / mx * 100)}%"></i><span>${esc(x.m.slice(5))}</span></div>`).join('')}</div>`; })() : '';
      if (!M.length) statsLoad();
      return `<div class="mk-home"><div class="mk-ha"><h2>${H('Потребує уваги')}</h2>` + (!M.length ? `<div class="mk-c"><b>👋 ${H('Виклади перший вантаж – водії поруч побачать його одразу')}</b>${statsLine()}<div style="height:10px"></div>${btn('new', '＋ ' + H('Новий вантаж'), '')}</div>` + inviteCard('driver') : '') + (T.length ? T.map((t) => `<button type="button" class="mk-c mk-att" data-m="go" data-id="${t[3]}"><b>${t[0]} ${esc(t[1])}</b><span>${t[2]}</span></button>`).join('') : `<div class="mk-c mk-e" style="padding:16px">✓ ${H('Усе під контролем')}</div>`)
        + `</div><div class="mk-hb"><h2>${H('Рейси в дорозі')} · ${A.length}</h2>` + (A.length ? (A.some((l) => l.pos_at) ? '<div class="mk-map"></div>' : '') + A.map((l) => `<div class="mk-c"><div class="mk-top"><div>${tag(l)}</div><div class="mk-p">${eur(l.agreed || l.price)}</div></div><div class="mk-r">${esc(l.from_label)} <i>→</i> ${esc(l.to_label)}</div>
          <div class="mk-s">🚐 <b>${esc((l.other && l.other.name) || '')}</b>${l.other && l.other.company ? ' · ' + esc(l.other.company) : ''}${l.pos_at ? '<br>📍 ' + esc(eta(l)) + ' · ' + esc(tr(ago(l.pos_at))) : ''}</div>
          <div class="mk-doc"><button type="button" data-m="share" data-id="${l.id}">🔗 ${H('Посилання для клієнта')}</button>${l.pos_at ? `<a href="https://www.google.com/maps/search/?api=1&query=${l.pos_lat},${l.pos_lng}" target="_blank" rel="noopener">📍 ${H('Де водій')}</a>` : ''}${l.other && l.other.phone ? `<a href="tel:+${esc(l.other.phone)}">📞</a>` : ''}</div></div>`).join('') : empty('Зараз немає вантажів у дорозі.'))
        + `</div><div class="mk-hc"><h2>${H('Статистика')}</h2><div class="mk-g3">${PER.map((x) => `<button type="button" data-per="${x[0]}"${LX.per === x[0] ? ' class="on"' : ''}>${H(x[1])}</button>`).join('')}</div>`
        + (!S ? empty('') : S.err ? `<div class="mk-err">${esc(S.err)}</div>` : `<div class="mk-kpi"><div><small>${H('Доставлено')}</small><b>${S.done}</b></div><div><small>${H('Оборот')}</small><b>${eur(S.sum)}</b></div><div><small>€/km</small><b>${S.km ? (S.sum / S.km).toFixed(2) : '–'}</b></div>
          <div><small>${H('Викладено')}</small><b>${S.posted}</b></div><div><small>${H('Скасовано')}</small><b>${S.cancelled}</b></div><div><small>${H('До оплати')}</small><b${S.late ? ' style="color:#c93c3c"' : ''}>${eur(S.open_sum)}</b></div></div>
          ${bars ? `<div class="mk-c"><div class="mk-s" style="margin:0 0 8px">${H('Оборот за 12 місяців')}</div>${bars}</div>` : ''}${S.drivers.length ? `<div class="mk-c"><div class="mk-s" style="margin:0 0 4px">${H('Найкращі водії')}</div>${S.drivers.map((d) => `<div class="mk-li"><span>${esc(d.name)}</span><b>${d.n} · ${eur(d.sum)}</b></div>`).join('')}</div>` : ''}`) + '</div></div>';
    }
    function invHTML() {
      const L = Array.isArray(LX.inv) ? LX.inv : [], td = today(), st = (x) => (x.paid_at ? 'paid' : x.inv.due < td ? 'late' : 'open');
      const F = { open: ['До оплати', (x) => st(x) !== 'paid'], late: ['Прострочені', (x) => st(x) === 'late'], paid: ['Оплачені', (x) => st(x) === 'paid'], all: ['Усі', () => true] };
      const V = L.filter(F[LX.f][1]), sum = V.reduce((a, x) => a + (Number(x.inv.total) || 0), 0);
      return `<div class="mk-g4">${Object.keys(F).map((k) => `<button type="button" data-if="${k}"${LX.f === k ? ' class="on"' : ''}>${H(F[k][0])}</button>`).join('')}</div>`
        + (LX.inv && LX.inv.err ? `<div class="mk-err">${esc(LX.inv.err)}</div>` : !LX.inv ? empty('') : V.length ? `<div class="mk-s" style="margin:0 4px 10px">${V.length} · <b>${eur(sum)}</b></div><div class="mk-list">` + V.map((x) => { const s = st(x), d = x.inv.doc || {};
          return `<div class="mk-c"><div class="mk-top"><div><span class="mk-tag ${s === 'paid' ? 'g' : s === 'late' ? 'r' : 'b'}">${H(s === 'paid' ? 'Оплачено' : s === 'late' ? 'Прострочено' : 'До оплати')}</span></div><div class="mk-p">${eur(x.inv.total)}<small>${H('до')} ${dmy(x.inv.due)}</small></div></div>
          <div class="mk-r">🧾 ${esc(x.inv.no)} · ${esc(x.company || x.name || '')}</div><div class="mk-s">${esc(x.from_label)} → ${esc(x.to_label)} · ${dmy(x.load_date)}${x.vat ? '<br>UID ' + esc(x.vat) : ''}${d.bank && d.bank.iban ? '<br>IBAN ' + esc(d.bank.iban) : ''}${x.paid_at ? '<br>✓ ' + H('водій отримав гроші') + ' ' + dmy(x.paid_at) : x.pay_sent_at ? '<br>💸 ' + H('ти позначив оплату') + ' ' + dmy(x.pay_sent_at) : ''}</div>
          <div class="mk-doc">${x.inv.doc ? `<button type="button" data-m="invview" data-id="${x.id}">👁 ${H('Переглянути')}</button>` : ''}${x.paid_at ? '' : `<button type="button"${x.pay_sent_at ? '' : ' class="hot"'} data-m="paysent" data-id="${x.id}">${x.pay_sent_at ? '↩️ ' + H('Скасувати позначку') : '💸 ' + H('Я оплатив')}</button>`}</div></div>`; }).join('') + '</div>' : empty('Рахунків тут немає.'))
        + (L.length ? '<div style="height:8px"></div>' + btn('invxls', '📤 ' + H('Excel для бухгалтера'), 'w') : '');
    }
    async function invXls() {
      const L = Array.isArray(LX.inv) ? LX.inv : [], cell = (v, k) => ({ v, s: XS[k] });
      const rows = [['Rechnung', 'Datum', 'Fällig', 'Frachtführer', 'UID', 'Route', 'Ladedatum', 'Netto EUR', 'USt EUR', 'Brutto EUR', 'IBAN', 'Erhalten (Fahrer)', 'Überwiesen (Disponent)'].map((v) => cell(v, 'head'))];
      L.forEach((x) => rows.push([x.inv.no, cell(excelDate(x.inv.date), 'date'), cell(excelDate(x.inv.due), 'date'), x.company || x.name || '', x.vat || '', x.from_label + ' – ' + x.to_label, cell(excelDate(x.load_date), 'date'), cell(+x.inv.net || 0, 'eur'), cell(+x.inv.vat || 0, 'eur'), cell(+x.inv.total || 0, 'eur'), ((x.inv.doc || {}).bank || {}).iban || '', x.paid_at ? dmy(x.paid_at) : '', x.pay_sent_at ? dmy(x.pay_sent_at) : '']));
      try { await save('Rechnungen ' + today() + '.xlsx', buildXlsx([{ name: 'Rechnungen', freeze: true, widths: [14, 12, 12, 28, 16, 40, 12, 12, 10, 12, 26, 16, 18], rows }])); } catch (e) { fail(e); }
    }
    async function shareLoad(l) {
      let t; try { t = await rpc('tb_load_share', { p_id: l.id }); } catch (e) { return fail(e); }
      const url = (CFG.LINK_BASE_URL ? CFG.LINK_BASE_URL.replace(/\/$/, '') + '/app/' : CFG.PUBLIC_BASE_URL ? CFG.PUBLIC_BASE_URL.replace(/\/$/, '') + '/' : new URL('.', location.href).href) + 'track.html?t=' + t;
      await shareUrl('Tracking ' + l.from_label + ' → ' + l.to_label, 'Sendungsverfolgung / Shipment tracking (' + l.from_label + ' → ' + l.to_label + '):', url);
    }
    function freeHTML() {
      const f = data.free;
      return `<div class="mk-c"><div class="mk-f"><div><b style="font-size:16px;font-weight:800">${H('Я вільний, шукаю вантаж')}</b><div class="mk-s" style="margin-top:2px">${f ? '📍 ' + esc(f.place || '') + ' · ' + H('вільний до') + ' ' + esc(new Date(f.until).toLocaleString('uk-UA', { weekday: 'short', hour: '2-digit', minute: '2-digit' })) : H('Логісти побачать тебе на карті, лише приблизно')}</div></div><button type="button" class="mk-sw${f ? ' on' : ''}" role="switch" aria-checked="${!!f}" aria-label="${H('Я вільний, шукаю вантаж')}" data-m="free"></button></div></div>`;
    }
    function myHTML() {
      const A = data.mine.filter(active), Z = data.mine.filter((l) => !active(l));
      const NEXT = { taken: ['onway', 'Їду на завантаження'], onway: ['loaded', 'Завантажився'], loaded: ['delivered', 'Доставив'] };
      const hint = (l) => { if (l.status !== 'delivered') return ''; const pd = (l.pod || []).length, t = today();
        return `<div class="mk-s">${!pd ? '📷 ' + H('Додай фото CMR') : !l.inv ? '🧾 ' + H('Виставити рахунок') : l.paid_at ? '✓ ' + H('Оплачено') : l.inv.due < t ? '<b style="color:#c93c3c">⚠️ ' + H('Прострочено') + '</b>' : '💶 ' + H('Оплата до') + ' ' + dmy(l.inv.due)}</div>`; };
      const short = (l) => { const n = NEXT[l.status], load0 = l.status !== 'loaded';
        return sumHTML(l, tag(l), `<div class="mk-s">🏢 ${esc((l.other && l.other.company) || '')}${l.crew_of ? ' · 👤 ' + esc(l.crew_of.name || '') : ''}</div>` + hint(l)) + (n ? `<div class="mk-b">${l.status === 'taken' && !l.order_ok_at ? (l.crew ? `<div class="mk-s">⏳ ${H('Чекає підтвердження фірми')}</div>` : btn('orderok', '✍️ ' + H('Підтвердити заявку'), 'g', l.id)) : `<a class="mb w" href="${go(l, load0 ? 'from' : 'to')}" target="_blank" rel="noopener">🗺 ${H('Маршрут')}</a>${btn('step', H(n[1]), 'g', l.id)}`}</div>` : ''); };
      const card = (l) => wrap(l, full(l), short(l));
      const full = (l) => { const n = NEXT[l.status], load0 = l.status !== 'loaded';
        return `<div class="mk-c">${head(l, tag(l))}<div class="mk-s">🏢 ${esc((l.other && l.other.company) || '')}${l.other && l.other.vat ? ' · ' + esc(l.other.vat) : ''}${l.other && l.other.name ? ' · ' + esc(l.other.name) : ''}${l.other ? esc(stars(l.other.stars)) + ` <button type="button" class="ml" style="padding:0" data-m="revs" data-id="${l.id}">${H('Відгуки')}</button>` : ''}</div>${trustTxt(l.other && l.other.trust)}${note(l)}${docsHTML(l)}${crewSel(l)}
        ${n ? `${contact(l)}${load0 ? '' : live ? `<div class="mk-s">📡 ${H('Логіст бачить, де ти, навіть коли додаток закритий')}</div>` : bg.can() ? `<div class="mk-s">📡 ${H('Логіст бачить тебе, лише поки додаток відкритий.')} <button type="button" class="ml" style="padding:0" data-m="live">${H('Показувати постійно')}</button></div>` : ''}<div class="mk-b"><a class="mb w" href="${go(l, load0 ? 'from' : 'to')}" target="_blank" rel="noopener">🗺 ${H('Маршрут')}</a>${l.crew && l.status === 'taken' && !l.order_ok_at ? '' : btn('step', H(n[1]), 'g', l.id)}</div>${load0 && !l.crew ? link('cancel', 'Відмовитися від вантажу', l.id, 1) : ''}` : l.crew ? '' : rate(l)}</div>`; };
      return (A.length ? '<div class="mk-list">' + attFirst(A).map(card).join('') + '</div>' : empty('Тут будуть вантажі, для яких логіст вибрав тебе.')) + ((data.lost || []).length ? `<h2>${H('Не цього разу')}</h2>` + data.lost.map((l) => `<div class="mk-c"><div class="mk-r">${esc(l.from_label)} <i>→</i> ${esc(l.to_label)}</div><div class="mk-s">${esc(day(l.load_date))} · ${eur(l.price)}<br>${H(l.cancelled ? 'Логіст скасував вантаж' : 'Логіст вибрав іншого водія')}</div></div>`).join('') : '') + (Z.length ? `<h2>${H('Завершені')}</h2><div class="mk-list">` + Z.map(card).join('') + '</div>' : '');
    }
    function loadsHTML() {
      const O = data.mine.filter((l) => l.status === 'open' || active(l)), Z = data.mine.filter((l) => !O.includes(l));
      const tg = (l) => (l.status === 'open' && l.bids.length ? `<span class="mk-tag g">${H('Вибери водія')} · ${l.bids.length}</span>` : tag(l));
      const hint = (l) => { const t = today(); return l.status === 'taken' && !l.order_ok_at ? '✍️ ' + H('Водій ще не підтвердив заявку') : l.status === 'delivered' && !(l.pod || []).length ? '📷 ' + H('Чекаємо фото CMR') : l.inv && !l.paid_at ? (l.inv.due < t ? '<b style="color:#c93c3c">⚠️ ' + H('Прострочено') + '</b>' : '🧾 ' + H('Оплата до') + ' ' + dmy(l.inv.due)) : l.paid_at ? '✓ ' + H('Оплачено') : ''; };
      const short = (l) => sumHTML(l, tg(l), `<div class="mk-s">${l.other ? '🚐 <b>' + esc(l.other.name || '') + '</b>' + (l.other.company ? ' · ' + esc(l.other.company) : '') : l.status === 'open' ? H(l.bids.length ? 'Відкрий, щоб вибрати водія' : 'Чекає на водія') : ''}${hint(l) ? '<br>' + hint(l) : ''}</div>`);
      const card = (l) => wrap(l, full(l), short(l));
      const full = (l) => `<div class="mk-c">${head(l, tg(l))}${note(l)}
        ${l.other ? `<div class="mk-s">🚐 <b>${esc(l.other.name || '')}</b>${l.other.company ? ' · ' + esc(l.other.company) : ''}${l.other.vehicle ? ' · ' + esc(l.other.vehicle) : ''}${esc(stars(l.other.stars))} <button type="button" class="ml" style="padding:0" data-m="revs" data-id="${l.id}" data-d="${l.other.id || ''}">${H('Відгуки')}</button></div>${trustTxt(l.other.trust)}` : ''}${docsHTML(l)}${['taken', 'onway', 'loaded', 'delivered'].includes(l.status) ? `<div class="mk-doc"><button type="button" data-m="share" data-id="${l.id}">🔗 ${H('Посилання для клієнта')}</button></div><div class="mk-s" style="margin-top:-2px">${H('Клієнт бачить машину на карті й час прибуття – без телефонів і точних адрес.')}</div>` : ''}
        ${active(l) ? (l.pos_at ? `<div class="mk-s">📍 <a href="https://www.google.com/maps/search/?api=1&query=${l.pos_lat},${l.pos_lng}" target="_blank" rel="noopener" style="color:#1d4f9c;font-weight:800">${H('Де водій')}</a> · ${esc(tr(ago(l.pos_at)))}</div>` : '') + contact(l) : ''}
        ${l.bids.map((b) => `<div class="mk-bid"><div>${b.partner ? '⭐ ' : ''}${esc(b.name || '')} · ${eur(b.price)}${l.price && Number(b.price) === Number(l.price) ? ' ✓' : ''}<small>${esc(b.vehicle || '')}${esc(stars(b.stars))}${trustArr(b.trust).length ? '<br>' + esc(trustArr(b.trust).join(' · ')) : ''}${b.away != null ? '<br>📍 ~' + b.away + ' km ' + H('до завантаження') : ''}${b.busy ? '<br>⚠️ ' + H('уже має інший вантаж') : ''}${b.counter ? '<br>↔️ ' + H('ти запропонував') + ' ' + eur(b.counter) : ''}</small></div>${b.partner ? '' : `<button type="button" class="mb w" data-m="star" data-id="${b.driver}" aria-label="${H('Додати водія до моїх')}" style="min-width:44px">☆</button>`}<button type="button" class="mb g" data-m="accept" data-id="${l.id}" data-d="${b.driver}" data-p="${b.price}">${H('Вибрати')}</button><button type="button" class="mb w mk-x" data-m="refuse" data-id="${l.id}" data-d="${b.driver}" aria-label="${H('Відхилити')}">✕</button></div><div class="mk-bl" style="margin:-4px 0 8px">${`<button type="button" class="ml" data-m="counter" data-id="${l.id}" data-d="${b.driver}">↔️ ${H('Своя ціна')}</button> <button type="button" class="ml" data-m="chat" data-id="${l.id}" data-d="${b.driver}">💬 ${H('Чат')}${badge(unread(l.id, b.driver))}</button> <button type="button" class="ml" data-m="revs" data-id="${l.id}" data-d="${b.driver}">⭐ ${H('Відгуки')}</button>`}</div>`).join('')}
        ${l.other && l.other.id && !isPartner(l.other.id) && l.status !== 'open' ? link('star', '⭐ ' + tr('Додати водія до моїх'), l.other.id) : ''}
        ${rate(l)}${['open', 'taken', 'onway'].includes(l.status) ? link('cancel', 'Скасувати вантаж', l.id, 1) : ''}${link('again', O.includes(l) ? 'Копіювати' : 'Викласти ще раз', l.id)}${link('hist', '🕓 ' + tr('Історія'), l.id)}</div>`;
      return btn('new', '＋ ' + H('Новий вантаж'), '') + `<div style="height:12px"></div><div class="mk-fbar"><input id="mk-q" type="search" autocomplete="off" value="${esc(LF.q)}" placeholder="${H('Пошук: місто, водій, вантаж')}" aria-label="${H('Пошук')}"></div>
        <div class="mk-g4">${[['act', 'Активні'], ['open', 'Відкриті'], ['done', 'Завершені'], ['all', 'Усі']].map((x) => `<button type="button" data-lst="${x[0]}"${LF.st === x[0] ? ' class="on"' : ''}>${H(x[1])}${badge(data.mine.filter((l) => (x[0] === 'act' ? O.includes(l) : x[0] === 'open' ? l.status === 'open' : x[0] === 'done' ? !O.includes(l) : true) && att(l)).length)}</button>`).join('')}</div><div class="mk-list">${logistList(card, O)}</div>`;
    }
    let logistCard = null;
    function logistList(card, O) {
      if (card) logistCard = [card, O]; const [cd, OO] = logistCard, q = LF.q.trim().toLowerCase();
      const L = data.mine.filter((l) => (LF.st === 'act' ? OO.includes(l) : LF.st === 'open' ? l.status === 'open' : LF.st === 'done' ? !OO.includes(l) : true) && (!q || q.split(/\s+/).every((w) => hay(l).includes(w))));
      return L.length ? attFirst(L).map(cd).join('') : empty(q || LF.st !== 'act' ? 'Нічого не знайдено. Спробуй інші фільтри.' : 'Виклади перший вантаж, і водії зможуть його взяти.');
    }
    const isPartner = (id) => data.partners.some((d) => d.id === id);
    const partnerCard = (d) => `<div class="mk-c"><div class="mk-top"><div class="mk-r">⭐ ${esc(d.name)}</div><div>${d.busy ? `<span class="mk-tag">${H('у рейсі')}</span>` : d.free_at ? `<span class="mk-tag g">${H('вільний')}</span>` : ''}</div></div>
      <div class="mk-s">${d.company ? esc(d.company) + '<br>' : ''}${d.vehicle ? '🚐 ' + esc(d.vehicle) : ''}${esc(stars(d.stars))}${d.place ? '<br>📍 ~ ' + esc(d.place) : ''}<br>📦 ${H('рейсів разом')}: ${d.n}${d.last ? ' · ' + H('останній') + ' ' + dmy(d.last) : ''}</div>${trustTxt(d.trust)}
      <div class="mk-b">${btn('offer', H('Запропонувати вантаж'), '', d.id)}${d.phone ? `<a class="mb w" href="https://wa.me/${esc(d.phone)}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ''}</div>${link('unstar', 'Прибрати з моїх', d.id, 1)}</div>`;
    const driversList = () => `<h2>⭐ ${H('Мої водії')} · ${data.partners.length}</h2>` + (data.partners.length ? data.partners.map(partnerCard).join('') : `<div class="mk-c mk-e" style="padding:16px">${H('Додай водіїв, з якими працюєш: зірочкою ☆ біля пропозиції ціни, після рейсу або тут, серед вільних. Новий вантаж можна показати спершу їм.')}</div>`)
      + `<h2>${H('Вільні водії')} · ${data.drivers.length}</h2>` + (data.drivers.length ? data.drivers.map((d) => `<div class="mk-c"><div class="mk-r">${isPartner(d.id) ? '⭐ ' : ''}${esc(d.name)}</div><div class="mk-s">📍 ~ ${esc(d.place || '')} · ${esc(tr(ago(d.updated_at)))}<br>${d.vehicle ? '🚐 ' + esc(d.vehicle) : ''}${esc(stars(d.stars))}</div><div class="mk-b">${btn('offer', H('Запропонувати вантаж'), '', d.id)}</div>${isPartner(d.id) ? '' : link('star', '⭐ ' + tr('Додати до моїх'), d.id)}</div>`).join('') : empty('Зараз немає вільних водіїв. Виклади вантаж на дошку, його побачать усі.'));

    function formHTML() {
      const f = form, pl = (k, l) => `<label for="mk-${k}">${H(l)}</label><input id="mk-${k}" data-pl="${k}" maxlength="200" autocomplete="off" value="${esc(f[k] ? f[k].addr || f[k].label : '')}" placeholder="${H('Адреса або місто')}"><div class="mk-ap" data-ap="${k}">${f[k] && f[k].manual ? apHTML(k) : ''}</div>`;
      const i = f.info || {}, inp = (k, l, v, x) => `<label for="mk-${k}">${H(l)}</label><input id="mk-${k}" autocomplete="off" value="${esc(v || '')}" ${x || ''}>`;
      const sel = (k, l, O, v) => `<label for="mk-${k}">${H(l)}</label><select id="mk-${k}">${Object.keys(O).map((o) => `<option value="${o}"${o === v ? ' selected' : ''}>${H(O[o])}</option>`).join('')}</select>`;
      const dt = (k, v, l) => `<label for="mk-${k}d">${H(l)}</label><input id="mk-${k}d" type="date" min="${today()}" value="${esc(v || '')}"><div class="g2"><div><label for="mk-${k}1">${H('Час від')}</label><input id="mk-${k}1" type="time"></div><div><label for="mk-${k}2">${H('Час до')}</label><input id="mk-${k}2" type="time"></div></div>`;
      const T = LX.tpl || [];
      return `<button type="button" class="ml" data-m="close" style="padding:0 0 12px;font-size:15px">‹ ${H('Назад')}</button><h1>${f.target ? H('Вантаж для') + ' ' + esc(f.name) : H('Новий вантаж')}</h1>
        ${T.length ? `<div class="mk-tpl"><select id="mk-tpl" aria-label="${H('Шаблони')}"><option value="">📋 ${H('Із шаблону…')}</option>${T.map((t, j) => `<option value="${j}">${esc(t.name)}</option>`).join('')}</select><button type="button" class="mb w" data-m="tpldel" style="width:auto;min-width:48px" aria-label="${H('Видалити шаблон')}">🗑</button></div>` : ''}
        <div class="mk-c"><h3>⬆️ ${H('Завантаження')}</h3>${pl('from', 'Звідки')}${dt('l', f.date, 'Дата завантаження')}</div>
        <div class="mk-c"><h3>⬇️ ${H('Вивантаження')}</h3>${pl('to', 'Куди')}${dt('u', f.udate, 'Дата вивантаження')}</div>
        <div class="mk-c"><h3>↕️ ${H('Проміжні точки')}</h3><div class="mk-stops">${(f.stops || []).map((st, j) => stopHTML(st, j)).join('')}</div><button type="button" class="ml" data-m="stopadd" style="padding:10px 0 0">＋ ${H('Додати завантаження або розвантаження')}</button></div>
        <div class="mk-c mk-km" style="display:none;font-weight:800"></div>
        <div class="mk-s" style="margin:0 4px 10px">🔒 ${H('На дошці видно лише місто. Точну адресу й твій телефон побачить водій, який візьме вантаж.')}</div>
        <div class="mk-c"><h3>📦 ${H('Вантаж')}</h3>${inp('cargo', 'Що везти', i.cargo, 'maxlength="80" placeholder="' + H('Наприклад: меблі, запчастини') + '"')}
        <div class="g2"><div>${inp('weight', 'Вага разом, кг', f.weight, 'inputmode="numeric"')}</div><div>${inp('qty', 'Кількість', i.qty, 'inputmode="numeric"')}</div></div>${sel('pack', 'Упаковка', PACK, i.pack || 'euro')}
        <label>${H('Розмір одного місця, см')}</label><div class="g3">${[['l', 'Довжина'], ['w', 'Ширина'], ['h', 'Висота']].map((x) => `<div><input id="mk-${x[0]}" inputmode="numeric" aria-label="${H(x[1])}" placeholder="${H(x[1])}" value="${esc(i[x[0]] || (i.pack || x[0] === 'h' ? '' : x[0] === 'l' ? 120 : 80))}"></div>`).join('')}</div><div class="mk-s mk-ldm"></div></div>
        <div class="mk-c"><h3>🚐 ${H('Яке авто потрібне')}</h3>${sel('body', 'Кузов', BODY, i.body || 'any')}<div class="mk-tw"${i.body === 'reefer' ? '' : ' style="display:none"'}>${inp('temp', 'Температура', i.temp, 'maxlength="20" placeholder="+2…+8 °C"')}</div>
        <div class="mk-rq">${Object.keys(REQ).map((k) => `<button type="button" data-rq="${k}" aria-pressed="${(i.req || []).includes(k)}"${(i.req || []).includes(k) ? ' class="on"' : ''}>${H(REQ[k])}</button>`).join('')}</div></div>
        <div class="mk-c"><h3>💶 ${H('Ціна й оплата')}</h3><div class="g2"><div>${inp('price', 'Ціна без ПДВ, €', f.price, 'inputmode="decimal"')}</div><div>${sel('pay', 'Оплата, днів', PAY, String(i.pay ?? 30))}</div></div><div class="mk-s mk-ek"></div>
        ${data.partners.length && !f.target ? sel('who', 'Кому показати', { 0: 'Усім на дошці одразу', 30: 'Спершу моїм водіям (30 хв)', 120: 'Спершу моїм водіям (2 год)' }, String(f.who || 0)) : ''}</div>
        <div class="mk-c"><label for="mk-note" style="margin-top:0">${H('Коментар для всіх')}</label><textarea id="mk-note" maxlength="600">${esc(f.note || '')}</textarea>
        <label for="mk-priv">🔒 ${H('Лише для водія, який візьме вантаж')}</label><textarea id="mk-priv" maxlength="400" placeholder="${H('Номер завантаження, контакт на складі, рампа')}">${esc(f.priv || '')}</textarea>
        <div class="mk-err"></div>${btn('post', H(f.target ? 'Запропонувати' : 'Викласти'), 'g')}<div style="text-align:center">${link('tplsave', '💾 Зберегти як шаблон')}</div></div>`;
    }
    /* a stop between loading and unloading: its own address search (form.s0, s1 …), date and time */
    function stopHTML(st, j) {
      const k = 's' + j, v = form[k];
      return `<div class="mk-stop" data-si="${j}"${st.gone ? ' style="display:none"' : ''}><div class="g2"><div><label for="mk-st${j}">${H('Що там')}</label><select id="mk-st${j}"><option value="l"${st.t === 'l' ? ' selected' : ''}>${H('Завантаження')}</option><option value="u"${st.t === 'u' ? ' selected' : ''}>${H('Вивантаження')}</option></select></div><div style="display:flex;align-items:flex-end;justify-content:flex-end"><button type="button" class="ml r" data-m="stopdel" data-id="${j}">${H('Прибрати')}</button></div></div>
        <label for="mk-${k}">${H('Адреса')}</label><input id="mk-${k}" data-pl="${k}" maxlength="200" autocomplete="off" value="${esc(v ? v.addr || v.label : '')}" placeholder="${H('Адреса або місто')}"><div class="mk-ap" data-ap="${k}">${v && v.manual ? apHTML(k) : ''}</div>
        <div class="g2"><div><label for="mk-sd${j}">${H('Дата')}</label><input id="mk-sd${j}" type="date" value="${esc(st.date || '')}"></div><div><label for="mk-sh${j}">${H('Час')}</label><input id="mk-sh${j}" type="time" value="${esc(st.time || '')}"></div></div></div>`;
    }
    const viaPts = () => (form.stops || []).map((st, j) => !st.gone && form['s' + j]).filter(Boolean).map((x) => x.p);
    /* templates for repeated loads: the form as it is now, kept in the dispatcher's own data */
    async function tplLoad() { try { const d = await docsGet('_mk', 'tpl'); LX.tpl = (d && Array.isArray(d.list)) ? d.list : []; } catch (e) { LX.tpl = LX.tpl || []; } }
    function formNow() {
      const el = (k) => root.querySelector('#mk-' + k), g = (k) => (el(k) ? el(k).value.trim() : ''), f = {};
      ['from', 'to'].forEach((k) => { if (form[k]) f[k] = form[k]; });
      f.stops = []; (form.stops || []).forEach((st, j) => { if (st.gone || !form['s' + j]) return; f['s' + f.stops.length] = form['s' + j]; f.stops.push({ t: g('st' + j) || st.t }); });
      f.info = { cargo: g('cargo'), pack: g('pack'), body: g('body'), pay: +g('pay'), temp: g('temp'), qty: g('qty'), l: g('l'), w: g('w'), h: g('h'), req: [...root.querySelectorAll('[data-rq].on')].map((x) => x.getAttribute('data-rq')) };
      f.weight = g('weight'); f.note = g('note'); f.priv = g('priv'); f.price = g('price'); f.who = g('who');
      return f;
    }
    async function tplSave() {
      const name = await tbDialog({ title: '💾 ' + tr('Зберегти як шаблон'), text: 'Назва, щоб потім знайти: наприклад, маршрут або клієнт.', input: form.from && form.to ? form.from.label.split(',')[0] + ' → ' + form.to.label.split(',')[0] : '', ok: 'Зберегти', cancel: 'Скасувати', center: true });
      if (name === null || !String(name).trim()) return; await tplLoad();
      const L = (LX.tpl || []).filter((t) => t.name !== String(name).trim()); L.unshift({ name: String(name).trim().slice(0, 60), f: formNow() }); LX.tpl = L.slice(0, 30);
      try { await docsPut('_mk', 'tpl', { list: LX.tpl }); tbxToast('✓ ' + tr('Шаблон збережено'), 2000); } catch (e) { fail(e); }
    }
    /* kilometres and driving time as soon as both addresses are picked; the price per km follows what is typed */
    let way = null, wayN = 0;
    function wayShow(t) {
      const el = root.querySelector('.mk-km'), e2 = root.querySelector('.mk-ek'); if (!el) return;
      el.style.display = way || t ? '' : 'none'; el.textContent = way ? '🛣 ' + way.km + ' km · ~' + Math.floor(way.min / 60) + ' ' + tr('год') + ' ' + (way.min % 60) + ' ' + tr('хв') : t ? tr(t) : '';
      const p = num(root.querySelector('#mk-price').value); e2.textContent = p ? (way && way.km ? '= ' + (p / way.km).toFixed(2) + ' €/km' : '') : tr('Без ціни водії самі запропонують свою.');
    }
    async function wayCalc() {
      const n = ++wayN; way = null; if (!form || !form.from || !form.to) return wayShow();
      wayShow('Рахую кілометри…'); let r = null; try { r = await route(form.from.p, form.to.p, viaPts()); } catch (e) {}
      if (n !== wayN || !form) return r; way = r; wayShow(r ? '' : 'Не вдалося порахувати кілометри.'); return r;
    }
    /* an address the search does not know is kept as typed; the kilometres are counted from its town */
    const apHTML = (k, ask) => (ask ? `<label for="mk-t-${k}">${H('Яке це місто? Потрібно для кілометрів')}</label><input id="mk-t-${k}" data-town="${k}" autocomplete="off" placeholder="${H('Місто або індекс')}">`
      : `<div class="mk-s">✓ ${H('Додано так, як написано. Кілометри рахую від')} <b>${esc(form[k].label)}</b> <button type="button" class="ml" style="padding:0 4px" data-m="town" data-id="${k}">${H('Змінити')}</button></div>`);
    const ap = (k, ask) => { const d = root.querySelector(`[data-ap="${k}"]`); if (d) { d.innerHTML = apHTML(k, ask); if (ask) d.querySelector('input').focus(); } };
    async function manual(k, text) {
      const d = root.querySelector(`[data-ap="${k}"]`); d.innerHTML = '<div class="mk-s">⏳</div>'; let r = []; try { r = await town(text); } catch (e) {}
      if (!form || !d.isConnected || root.querySelector('#mk-' + k).value.trim() !== text) return;
      if (r.length) { form[k] = { label: r[0].label, p: r[0].p, addr: text, manual: true }; ap(k); wayCalc(); } else ap(k, true);
    }
    function ldmShow() { const g = (k) => num(root.querySelector('#mk-' + k).value), v = ldm({ qty: g('qty'), l: g('l'), w: g('w') }), el = root.querySelector('.mk-ldm'); if (el) el.textContent = v ? '≈ ' + v + ' LDM' : ''; }
    /* a dispatcher works only after the company is checked (tb_firm_apply → notify-load → VIES) */
    function gateHTML() {
      const s = gate.vat_status, box = (i, t, x) => `<h1>${H('Моя фірма')}</h1><div class="mk-c mk-e"><div style="font-size:34px;line-height:1.3">${i}</div><b style="color:#1c1d1f">${esc(gate.company || '')}</b><br>${H(t)}${x || ''}</div>`;
      if (s === 'blocked') return box('🚫', 'Доступ логіста закрито. Напиши розробнику через «Є ідея» в Кабінеті.');
      if (s === 'review') return box('📨', 'Заявку надіслано. Коли її перевірять, прийде сповіщення.');
      if (s === 'pending') return box('🔎', 'Перевіряємо UID у базі ЄС…');
      const f = (k, l, ph, val, type) => `<label for="mk-${k}">${H(l)}</label><input id="mk-${k}" type="${type || 'text'}" maxlength="80" autocomplete="off" value="${esc(val || '')}" placeholder="${esc(ph)}">`;
      return `<h1>${H('Підтвердь фірму')}</h1><div class="mk-c">${s === 'no' ? `<div class="mk-err" style="margin:0 0 6px">${H(gate.vat_note === 'invalid' ? 'Цей UID не дійсний у базі ЄС. Перевір номер.' : 'Заявку відхилено. Можеш виправити дані й надіслати ще раз.')}</div>` : ''}
        <div class="mk-s" style="margin-top:0">${H('Щоб водії знали, з ким працюють, ми перевіряємо UID логіста в базі ЄС і підтверджуємо кожну фірму вручну.')}</div>
        ${f('vat', 'UID (номер ПДВ)', 'ATU12345678', gate.vat)}${f('company', 'Фірма', 'Cargo GmbH', gate.company)}${f('name', "Ім'я", '', gate.name)}${f('phone', 'Телефон (WhatsApp)', '+43 660 1234567', gate.phone ? '+' + gate.phone : '', 'tel')}
        <div class="mk-err mk-fe"></div>${btn('apply', H('Перевірити'), 'g')}<div style="text-align:center">${link('novat', 'У мене немає UID')}</div></div>`;
    }
    async function apply(b, noVat) {
      const g = (k) => root.querySelector('#mk-' + k).value.trim(), E = (t) => { root.querySelector('.mk-fe').textContent = tr(t); }, ph = phoneOf(g('phone'));
      if (!g('company') || !g('name') || (!noVat && !g('vat'))) return E('Заповни всі поля.'); if (!ph) return E(ERR.bad_phone);
      if (noVat && !(await tbDialog({ title: 'Надіслати без UID?', text: 'Таку заявку перевіряють вручну, це може тривати довше.', ok: 'Надіслати', cancel: 'Скасувати', center: true }))) return;
      b.disabled = true; try { await rpc('tb_firm_apply', { p_vat: noVat ? null : g('vat'), p_company: g('company'), p_name: g('name'), p_phone: ph }); } catch (e) { b.disabled = false; return E(errText(e)); }
      load(true);
    }
    function watch() { /* the answer usually comes within seconds */
      clearTimeout(fast); if (!gate || gate.vat_status !== 'pending') return;
      fast = setTimeout(async () => { const was = gate && gate.vat_status; await load(false); if (was && !gate) tbxToast('✓ ' + tr('Фірму підтверджено'), 4000); watch(); }, Date.now() - new Date(gate.vat_at) < 6e4 ? 2000 : 20000);
    }
    function draw() {
      if (form) return; stamp = JSON.stringify([data, err, view, gate, live, me, !!ST]);
      const qa = document.activeElement && document.activeElement.id === 'mk-q' ? root.querySelector('.mk-list') : null; /* typing in the search box: only the list changes */
      if (qa && (LG ? view === 'loads' : view === 'board')) { qa.innerHTML = LG ? logistList() : boardList(); if (!LG && F.map) paintBoard(); return; }
      const e = err ? `<div class="mk-err" style="margin:0 2px 10px">${H(err)}</div>` : '';
      if (gate) { const k = JSON.stringify([gate, err]); if (root._gate === k && root.querySelector('#mk-vat')) return; /* what is typed stays, also after a look at another app */
        root._gate = k; dropMap(); root.innerHTML = e + gateHTML(); navMark(); watch(); return; }
      const needL = LG && loaded && !dataOk() && !data.mine.some(active);
      if (LG && !needL && (view === 'home' || view === 'inv')) {
        dropMap(); fitted = false;
        root.innerHTML = view === 'home' ? `<h1>${H('Огляд')}</h1>${firmBtn()}${e}${homeHTML()}` : `<h1>🧾 ${H('Рахунки водіїв')}</h1>${e}${invHTML()}`;
        if (view === 'home' && root.querySelector('.mk-map')) paint();
      } else if (view === 'drivers' && !needL) {
        if (!root.querySelector('.mk-map')) { root.innerHTML = `<h1>${H('Водії')}</h1><div class="mk-drv"><div class="mk-map"></div><div class="mk-l"></div></div>`; map = null; fitted = false; }
        root.querySelector('.mk-l').innerHTML = e + driversList(); paint();
      } else {
        dropMap();
        const need = loaded && !inFleet() && !dataOk() && !data.mine.some(active);
        if (inFleet()) { root.innerHTML = `<h1>${H('Мої рейси')}</h1>${fleetBtn()}${e}${myHTML()}`; navMark(); navBadge(); return; }
        if (need && !LG && me.vat_status === 'pending' && !me.admin) { clearTimeout(fast); fast = setTimeout(() => load(false), 3000); }
        root.innerHTML = need ? `<h1>${H(LG ? 'Мої вантажі' : 'Вантажі')}</h1>${e}${needHTML()}` : LG ? `<h1>${H('Мої вантажі')}</h1>${firmBtn()}${e}${loadsHTML()}`
          : `<h1>${H('Вантажі')}</h1>${firmBtn()}${fleetBtn()}${e}${freeHTML()}<div class="mk-g"><button type="button" data-v="board"${view === 'board' ? ' class="on"' : ''}>${H('Дошка')}${data.board.length ? ' · ' + data.board.length : ''}</button><button type="button" data-v="mine"${view === 'mine' ? ' class="on"' : ''}>${H('Мої')}${data.mine.filter(active).length ? ' · ' + data.mine.filter(active).length : ''}${badge(data.mine.filter((l) => att(l)).length)}</button></div>${view === 'board' ? boardHTML() : myHTML()}`;
      }
      if (!LG && view === 'board' && F.map && root.querySelector('.mk-bmap')) paintBoard();
      navMark(); navBadge();
    }
    function dropMap() { if (map) { try { map.remove(); } catch (e) {} map = null; } }
    async function paint() {
      const el = root.querySelector('.mk-map'); let L; try { L = await leaflet(); } catch (e) { el.innerHTML = `<div class="mk-e">${H('Карта не завантажилась – перевір інтернет.')}</div>`; return; }
      if (!el.isConnected || !el.offsetWidth) return;
      if (!map) {
        map = L.map(el, { zoomControl: false, zoomAnimation: false }).setView([48.8, 14], 5);
        L.tileLayer('https://api.tomtom.com/map/1/tile/basic/main/{z}/{x}/{y}.png?key=' + encodeURIComponent(CFG.TOMTOM_KEY), { maxZoom: 22, attribution: '© TomTom' }).addTo(map); layer = L.layerGroup().addTo(map);
      }
      layer.clearLayers(); const P = [];
      const pin = (p, n, cls, sub, id) => { P.push(p); const m = L.marker(p, { icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="cv-pin ${cls}" data-noi18n><i>${esc((n || '?')[0].toUpperCase())}</i><span>${esc((n || '').split(' ')[0])}${sub ? ' · ' + esc(sub) : ''}</span></div>` }) }).addTo(layer); if (id) m.on('click', () => { const b = root.querySelector(`[data-m=offer][data-id="${id}"]`); if (b) b.closest('.mk-c').scrollIntoView({ behavior: 'smooth', block: 'center' }); }); };
      if (view === 'drivers') { data.drivers.forEach((d) => pin([d.lat, d.lng], d.name, 'open', '', d.id)); data.partners.filter((d) => d.lat && !data.drivers.some((x) => x.id === d.id)).forEach((d) => pin([d.lat, d.lng], d.name, 'open', '⭐', null)); }
      data.mine.filter((l) => active(l) && l.pos_at).forEach((l) => pin([l.pos_lat, l.pos_lng], l.other && l.other.name, 'me', tr(ago(l.pos_at))));
      if (!fitted && P.length) { fitted = true; if (P.length > 1) map.fitBounds(P, { padding: [50, 50], maxZoom: 9 }); else map.setView(P[0], 8); }
    }

    /* ---------- actions ---------- */
    const num = (s) => { const n = parseFloat(String(s || '').replace(/[\s€]/g, '').replace(/[.,](?=\d{3}(\D|$))/g, '').replace(',', '.')); return isFinite(n) && n > 0 && n < 1e6 ? n : null; };
    async function act(fn, a, ok) { try { await rpc(fn, a); if (ok) tbxToast('✓ ' + tr(ok), 2500); return true; } catch (e) { await fail(e); return false; } finally { await load(true); } }
    function openForm(f) {
      form = Object.assign({ date: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), stops: [] }, f); dropMap(); root.innerHTML = '<div class="mk-fm">' + formHTML() + '</div>'; ldmShow(); wayCalc(); window.scrollTo(0, 0);
      if (LG && !LX.tpl) tplLoad().then(() => { if (form && LX.tpl.length && !root.querySelector('#mk-tpl')) { const h = root.querySelector('h1'); h.insertAdjacentHTML('afterend', `<div class="mk-tpl"><select id="mk-tpl" aria-label="${H('Шаблони')}"><option value="">📋 ${H('Із шаблону…')}</option>${LX.tpl.map((t, j) => `<option value="${j}">${esc(t.name)}</option>`).join('')}</select><button type="button" class="mb w" data-m="tpldel" style="width:auto;min-width:48px" aria-label="${H('Видалити шаблон')}">🗑</button></div>`); } });
    }
    const closeForm = () => { form = null; draw(); window.scrollTo(0, 0); };
    const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    async function post(b) {
      const el = (k) => root.querySelector('#mk-' + k), g = (k) => el(k).value.trim();
      const E = (t, k) => { root.querySelector('.mk-err').textContent = tr(t); root.querySelectorAll('input.bad').forEach((x) => x.classList.remove('bad')); if (k) { el(k).classList.add('bad'); el(k).scrollIntoView({ block: 'center' }); tbxToast(tr(t), 3500); } };
      if (me && me.v !== 2) return E('Базу ще не оновлено: потрібно один раз запустити market.sql у Supabase.');
      if (!form.from) return E('Вибери адресу зі списку або додай свою.', 'from');
      if (!g('ld') || g('ld') < today()) return E('Перевір дату завантаження.', 'ld'); if (!g('l1')) return E('Вкажи час завантаження.', 'l1');
      if (g('l2') && g('l2') < g('l1')) return E('Час «до» раніше, ніж «від».', 'l2');
      if (!form.to) return E('Вибери адресу зі списку або додай свою.', 'to');
      if (!g('ud') || g('ud') < g('ld')) return E('Перевір дату вивантаження.', 'ud'); if (!g('u1')) return E('Вкажи час вивантаження.', 'u1');
      if (g('u2') && g('u2') < g('u1')) return E('Час «до» раніше, ніж «від».', 'u2');
      if (g('ud') === g('ld') && (g('u2') || g('u1')) <= g('l1')) return E('Вивантаження має бути пізніше за завантаження.', 'u1');
      if (!g('cargo')) return E('Напиши, що везти.', 'cargo');
      const price = num(g('price')), weight = num(g('weight')), N = {};
      if (!weight) return E('Перевір вагу.', 'weight'); if (g('price') && !price) return E('Перевір ціну.', 'price');
      for (const k of ['qty', 'l', 'w', 'h']) { N[k] = num(g(k)); if (g(k) && !N[k]) return E('Перевір число.', k); }
      const span = (k) => g(k + '1') + (g(k + '2') && g(k + '2') !== g(k + '1') ? '–' + g(k + '2') : ''), info = { cargo: g('cargo'), pack: g('pack'), body: g('body'), pay: +g('pay'), req: [...root.querySelectorAll('[data-rq].on')].map((x) => x.getAttribute('data-rq')) };
      if (form.from.manual) info.fm = 1; if (form.to.manual) info.tm = 1; /* typed by hand: the point is only the town */
      const stops = [], saddr = [];
      for (const [j, st] of (form.stops || []).entries()) {
        if (st.gone) continue; const pl = form['s' + j]; if (!pl) return E('Вибери адресу зі списку або додай свою.', 's' + j);
        stops.push({ t: g('st' + j) === 'u' ? 'u' : 'l', label: pl.label, lat: pl.p[0], lng: pl.p[1], date: g('sd' + j) || null, time: g('sh' + j) || null }); saddr.push(pl.addr || pl.label);
      }
      if (stops.length) info.stops = stops;
      if (N.qty) info.qty = Math.round(N.qty); ['l', 'w', 'h'].forEach((k) => { if (N.qty && N[k]) info[k] = Math.round(N[k]); }); if (info.body === 'reefer' && g('temp')) info.temp = g('temp');
      b.disabled = true; E('');
      const w = way || (await wayCalc()), km = w ? w.km : null;
      try {
        await rpc('tb_load_post', { p: { target: form.target || null, from: form.from.label, from_addr: form.from.addr, from_lat: form.from.p[0], from_lng: form.from.p[1], to: form.to.label, to_addr: form.to.addr, to_lat: form.to.p[0], to_lng: form.to.p[1], km, date: g('ld'), time: span('l'), unload_date: g('ud'), unload_time: span('u'), info, priv: g('priv'), weight: Math.max(1, Math.round(weight)), note: g('note'), price, stops_addr: saddr.length ? saddr : null, partners: el('who') ? +g('who') || 0 : 0 } });
      } catch (e) { b.disabled = false; return E(errText(e)); }
      tbxToast('✓ ' + tr(form.target ? 'Надіслано водієві' : 'Вантаж на дошці'), 2500); view = 'loads'; closeForm(); load(true);
    }
    root.addEventListener('click', async (ev) => {
      const vb = ev.target.closest('[data-v]'); if (vb) { view = vb.getAttribute('data-v'); return draw(); }
      const pb = ev.target.closest('[data-per]'); if (pb) { LX.per = pb.getAttribute('data-per'); LX.stats = null; draw(); return lxStats(true); }
      const fb = ev.target.closest('[data-if]'); if (fb) { LX.f = fb.getAttribute('data-if'); return draw(); }
      const sb2 = ev.target.closest('[data-lst]'); if (sb2) { LF.st = sb2.getAttribute('data-lst'); return draw(); }
      /* a tap on a short card (not on a button or link) opens it */
      const cc = ev.target.closest('.mk-short'); if (cc && !ev.target.closest('button,a,input,select,textarea')) { OPEN.add(cc.getAttribute('data-card')); return draw(); }
      const own = ev.target.closest('[data-own]'); if (own) { const box = own.closest('.mk-ac'), inp = box.previousElementSibling; box.remove(); return manual(inp.getAttribute('data-pl'), inp.value.trim()); }
      const tw = ev.target.closest('.mk-ac [data-pick]'), ti = tw && tw.closest('.mk-ac').previousElementSibling;
      if (ti && ti.hasAttribute('data-town')) { const k = ti.getAttribute('data-town'), r = tw.closest('.mk-ac')._r[+tw.getAttribute('data-pick')]; form[k] = { label: r.label, p: r.p, addr: root.querySelector('#mk-' + k).value.trim(), manual: true }; ap(k); wayCalc(); return; }
      const pk = ev.target.closest('[data-pick]'); if (pk) { const box = pk.closest('.mk-ac'), inp = box.previousElementSibling; form[inp.getAttribute('data-pl')] = box._r[+pk.getAttribute('data-pick')]; inp.value = form[inp.getAttribute('data-pl')].addr; box.remove(); wayCalc(); return; }
      const rq = ev.target.closest('[data-rq]'); if (rq) { rq.setAttribute('aria-pressed', rq.classList.toggle('on')); return; }
      const b = ev.target.closest('[data-m]'); if (!b || b.disabled) return;
      const a = b.getAttribute('data-m'), id = b.getAttribute('data-id'), l = data.board.concat(data.mine).find((x) => x.id === id);
      if (a === 'prof') { if (window.tbProfile) { window.tbProfile(); return; } if (await firmDialog()) load(true); return; }
      if (a === 'firm') { if (me && (!me.name || !me.phone) && !(await profile(true))) return; if (await firmDialog()) load(true); else load(true); return; }
      if (a === 'order') return orderPdf(l);
      if (a === 'orderok') return orderOk(l);
      if (a === 'pod') return podAdd(l);
      if (a === 'inv') return invoice(l);
      if (a === 'paid' || a === 'unpaid') return paid(l, a === 'paid');
      if (a === 'netinfo') return netInfo(l);
      if (a === 'new') { if (await ready()) openForm({}); return; }
      if (a === 'exp') { if (!OPEN.has(id)) { tollWant(l); bidsSeen(l); } OPEN.has(id) ? OPEN.delete(id) : OPEN.add(id); const c = root.querySelector(`[data-card="${id}"]`); draw(); const n = root.querySelector(`[data-card="${id}"]`); if (n && c && !OPEN.has(id)) n.scrollIntoView({ block: 'nearest' }); return; }
      if (a === 'fmap') { F.map = !F.map; BSEL = null; fsave(); return draw(); }
      if (a === 'invite') return invite();
      if (a === 'alertnow') { try { await rpc('tb_alert_add', { p: { q: '', kmin: '', body: 'any', wmax: '', r: 0 } }); ALR = null; tbxToast('🔔 ' + tr('Готово: щойно з’явиться такий вантаж, прийде сповіщення'), 4000); } catch (e) { fail(e); } return; }
      if (a === 'hist') return history(l);
      if (a === 'ecmr') return ecmr(l);
      if (a === 'fback') { F.back = !F.back; fsave(); return draw(); }
      if (a === 'fopen') { F.open = !F.open; if (F.open && !ALR) rpc('tb_alerts_list').then((r) => { ALR = r || []; draw(); }).catch(() => {}); return draw(); }
      if (a === 'alertadd') { const R = +ls.get('tb_mk_km') || 0;
        try { await rpc('tb_alert_add', { p: { q: F.q, kmin: +F.kmin ? F.kmin : '', body: F.body, wmax: F.wmax, r: R && pos ? R : 0, lat: pos ? pos[0] : null, lng: pos ? pos[1] : null } }); ALR = await rpc('tb_alerts_list'); draw();
          tbxToast('🔔 ' + tr('Готово: щойно з’явиться такий вантаж, прийде сповіщення'), 4000); } catch (e) { fail(e); } return; }
      if (a === 'alertdel') { try { await rpc('tb_alert_del', { p_id: +id }); ALR = await rpc('tb_alerts_list'); draw(); } catch (e) { fail(e); } return; }
      if (a === 'alertuse') { const x = (ALR || []).find((y) => String(y.id) === id); if (x) { Object.assign(F, { q: x.q || '', kmin: x.kmin ? +x.kmin : 0, body: x.body || 'any', wmax: x.wmax ? String(x.wmax) : '' }); fsave(); draw(); } return; }
      if (a === 'chat') { const dd = b.getAttribute('data-d'), x = l || {}, bb = (x.bids || []).find((y) => y.driver === dd);
        return chatOpen(id, dd, (LG ? (bb ? bb.name : x.other && x.other.name) || '' : (x.company || (x.other && x.other.company) || '')) + ' · ' + (x.from_label || '').split(',')[0] + ' → ' + (x.to_label || '').split(',')[0]); }
      if (a === 'revs') return reviews(id, b.getAttribute('data-d'));
      if (a === 'fleet') return fleetDialog(() => load(true));
      if (a === 'counter') { const dd = b.getAttribute('data-d'), x = l && l.bids.find((y) => y.driver === dd); if (!x) return;
        const t = await tbDialog({ title: '↔️ ' + tr('Твоя ціна для') + ' ' + (x.name || ''), text: tr('Водій запропонував') + ' ' + eur(x.price) + '. ' + tr('Якщо він погодиться, вантаж одразу його.'), input: x.counter ? String(Number(x.counter)) : '', placeholder: '800', ok: 'Запропонувати', cancel: 'Скасувати' });
        if (t === null) return; const nn = num(t); if (!nn) return tbDialog({ title: 'Перевір ціну.', ok: 'Зрозуміло', center: true });
        return act('tb_bid_counter', { p_id: id, p_driver: dd, p_price: nn }, 'Пропозицію надіслано'); }
      if (a === 'cok') { if (!(await tbDialog({ title: tr('Взяти вантаж за') + ' ' + eur(l.my_counter) + '?', text: l.from_label + ' → ' + l.to_label + '\n\n' + tr('Вантаж одразу твій, логіст отримає сповіщення.'), ok: 'Беру', cancel: 'Скасувати', center: true }))) return;
        if (await act('tb_counter_ok', { p_id: id, p_price: l.my_counter }, 'Вантаж твій')) { view = 'mine'; draw(); window.scrollTo(0, 0); } return; }
      if (a === 'freset') { Object.assign(F, FD, { q: F.q, open: true }); fsave(); return draw(); }
      if (a === 'go') { view = id; draw(); load(true); window.scrollTo(0, 0); return; }
      if (a === 'star' || a === 'unstar') { if (a === 'unstar' && !(await tbDialog({ title: 'Прибрати з моїх водіїв?', ok: 'Прибрати', cancel: 'Скасувати', danger: true, center: true }))) return; return act('tb_partner_set', { p_driver: id, p_on: a === 'star' }, a === 'star' ? 'Додано до моїх водіїв' : ''); }
      if (a === 'share') return shareLoad(l);
      if (a === 'invxls') return invXls();
      if (a === 'invview' || a === 'paysent') {
        const x = (Array.isArray(LX.inv) ? LX.inv : []).find((q) => q.id === id) || l; if (!x) return;
        if (a === 'invview') return docOpen('invoice', x.inv.doc, 'Rechnung ' + x.inv.no);
        try { await rpc('tb_load_paysent', { p_id: id, p_on: !x.pay_sent_at }); tbxToast('✓ ' + tr(x.pay_sent_at ? 'Позначку знято' : 'Позначено: оплачено'), 2500); } catch (e) { await fail(e); }
        LX.inv = null; lxInv(true); LX.stats = null; return load(true);
      }
      if (a === 'offer') { const d = data.drivers.concat(data.partners).find((x) => x.id === id); if (await ready()) openForm({ target: id, name: d ? d.name : '' }); return; }
      if (a === 'again') {
        const f = (k) => ({ label: l[k + '_label'], addr: l[k + '_addr'] || l[k + '_label'], p: [l[k + '_lat'], l[k + '_lng']], manual: !!(l.info || {})[k[0] + 'm'] }), F = { from: f('from'), to: f('to'), info: l.info, priv: l.priv, weight: l.weight, note: l.note, price: l.price ? Number(l.price) : '', stops: [] };
        ((l.info || {}).stops || []).forEach((x, j) => { F['s' + j] = { label: x.label, addr: (l.stops_addr || [])[j] || x.label, p: [x.lat, x.lng] }; F.stops.push({ t: x.t }); });
        if (await ready()) openForm(F); return;
      }
      if (a === 'stopadd') { const j = form.stops.length; form.stops.push({ t: 'l' }); root.querySelector('.mk-stops').insertAdjacentHTML('beforeend', stopHTML(form.stops[j], j)); root.querySelector('#mk-s' + j).focus(); return; }
      if (a === 'stopdel') { const j = +id; form.stops[j].gone = true; const d = root.querySelector(`[data-si="${j}"]`); if (d) d.style.display = 'none'; return wayCalc(); }
      if (a === 'tplsave') return tplSave();
      if (a === 'tpldel') {
        const sel = root.querySelector('#mk-tpl'), j = sel ? sel.value : ''; if (j === '') return tbDialog({ title: 'Спершу вибери шаблон у списку.', ok: 'Зрозуміло', center: true });
        if (!(await tbDialog({ title: tr('Видалити шаблон') + '?', text: LX.tpl[+j].name, ok: 'Видалити', cancel: 'Скасувати', danger: true, center: true }))) return;
        LX.tpl.splice(+j, 1); try { await docsPut('_mk', 'tpl', { list: LX.tpl }); } catch (e) { fail(e); } const o = sel.querySelector(`option[value="${j}"]`); if (o) o.remove(); return;
      }
      if (a === 'apply' || a === 'novat') return apply(b, a === 'novat');
      if (a === 'town') return ap(id, true);
      if (a === 'close') return closeForm();
      if (a === 'post') return post(b);
      if (a === 'free') {
        b.disabled = true;
        if (data.free) return act('tb_free_set', { p_lat: null, p_lng: null, p_place: null, p_hours: 0 });
        if (!(await ready())) { b.disabled = false; return; }
        try { await sendFree(24); tbxToast('✓ ' + tr('Логісти бачать, що ти вільний'), 2500); } catch (e) { const g = e && typeof e.code === 'number'; await (g ? tbDialog({ title: 'Не вдалося', text: 'Немає доступу до GPS – дозволь місцезнаходження для TB Transport.', ok: 'Зрозуміло', center: true }) : fail(e)); }
        return load(true);
      }
      if (a === 'take') {
        if (!(await ready())) return;
        if (!(await tbDialog({ title: tr('Взяти вантаж за') + ' ' + eur(l.price) + '?', text: l.from_label + ' → ' + l.to_label + '\n\n' + tr(l.direct ? 'Логіст отримає твій телефон і бачитиме, де ти, поки везеш вантаж.' : 'Логіст побачить тебе серед охочих і вибере водія. Якщо вибере тебе, прийде сповіщення, і він отримає твій телефон.'), ok: 'Беру', cancel: 'Скасувати', center: true }))) return;
        if (!l.direct) { b.disabled = true; return act('tb_load_take', { p_id: id, p_price: l.price }, 'Заявку надіслано'); }
        b.disabled = true; posAt = 0; if (await act('tb_load_take', { p_id: id, p_price: l.price }, 'Вантаж твій')) { view = 'mine'; draw(); window.scrollTo(0, 0); locate().then((p) => rpc('tb_load_pos', { p_lat: p[0], p_lng: p[1] })).catch(() => {}); } return;
      }
      if (a === 'bid') {
        if (!(await ready())) return;
        const d = tbDialog({ title: 'Твоя ціна, €', text: 'Логіст отримає твою пропозицію. Якщо він погодиться, вантаж твій.', input: l.my_bid ? String(Number(l.my_bid)) : '', placeholder: '900', ok: 'Запропонувати', cancel: 'Скасувати' });
        const f = [...document.querySelectorAll('.tbx-dlg input')].pop(); if (f) { f.type = 'text'; f.inputMode = 'decimal'; }
        const t = await d; if (t === null) return; const n = num(t); if (!n) return tbDialog({ title: 'Перевір ціну.', ok: 'Зрозуміло', center: true });
        return act('tb_load_bid', { p_id: id, p_price: n }, 'Пропозицію надіслано');
      }
      if (a === 'unbid') return act('tb_bid_drop', { p_id: id });
      if (a === 'no') { if (await tbDialog({ title: 'Відмовитися від вантажу?', ok: 'Відмовитися', cancel: 'Скасувати', danger: true, center: true })) return act('tb_load_decline', { p_id: id }); return; }
      if (a === 'live') { await bgStart(true); return load(true); }
      if (a === 'step') {
        b.disabled = true; posAt = 0; const to = { taken: 'onway', onway: 'loaded', loaded: 'delivered' }[l.status];
        if (l.status === 'taken' && !l.order_ok_at) { /* first the transport order, then the road */
          if (!(await tbDialog({ title: '✍️ ' + tr('Спершу підтверди заявку'), text: orderNo(l) + '\n' + l.from_label + ' → ' + l.to_label + ' · ' + eur(l.agreed || l.price) + '\n\n' + tr('Ти погоджуєшся виконати перевезення на цих умовах. Логіст отримає сповіщення.'), ok: 'Підтверджую й їду', cancel: 'Скасувати', center: true }))) { b.disabled = false; return; }
          try { await rpc('tb_order_ok', { p_id: id }); } catch (e) { b.disabled = false; await fail(e); return load(true); }
        }
        const ok = await act('tb_load_step', { p_id: id, p_status: to });
        if (ok && to === 'delivered') {
          const dl = Object.assign({}, l, { status: 'delivered', delivered_at: new Date().toISOString() }); await tripSync(dl);
          if (await tbDialog({ title: '📷 ' + tr('Сфотографуй підписаний CMR'), text: 'Логіст одразу побачить фото, а воно збережеться у твоїй поїздці.', ok: 'Сфотографувати', cancel: 'Пізніше', center: true })) await podAdd(dl);
          return;
        }
        if (ok && to === 'loaded' && !live && (await bgStart(true))) return load(true); return;
      }
      if (a === 'refuse') {
        const x = l.bids.find((q) => q.driver === b.getAttribute('data-d'));
        if (await tbDialog({ title: tr('Відхилити ціну') + ' ' + eur(x.price) + '?', text: (x.name ? x.name + '\n' : '') + tr('Водій зможе запропонувати іншу.'), ok: 'Відхилити', cancel: 'Скасувати', danger: true, center: true })) return act('tb_bid_decline', { p_id: id, p_driver: x.driver, p_price: x.price }, 'Ціну відхилено');
        return;
      }
      if (a === 'accept') {
        const x = l.bids.find((q) => q.driver === b.getAttribute('data-d'));
        if (await tbDialog({ title: tr('Вибрати водія') + ': ' + (x.name || '') + '?', text: eur(x.price) + ' · ' + l.from_label + ' → ' + l.to_label + (l.bids.length > 1 ? '\n\n' + tr('Інші пропозиції закриються.') : ''), ok: 'Вибрати', cancel: 'Скасувати', center: true })) return act('tb_bid_accept', { p_id: id, p_driver: x.driver, p_price: x.price }, 'Водія знайдено');
        return;
      }
      if (a === 'cancel') {
        if (await tbDialog({ title: LG ? 'Скасувати вантаж?' : 'Відмовитися від вантажу?', text: LG ? (active(l) ? 'Водій уже взяв його й отримає сповіщення.' : '') : 'Логіст отримає сповіщення, а вантаж повернеться на дошку.', ok: LG ? 'Скасувати вантаж' : 'Відмовитися', cancel: 'Назад', danger: true, center: true })) return act('tb_load_cancel', { p_id: id });
        return;
      }
      if (a === 'rate') { const st = +b.getAttribute('data-n'), t = await tbDialog({ title: '★'.repeat(st) + '☆'.repeat(5 - st), text: 'Кілька слів про співпрацю, якщо хочеш. Їх побачать інші.', input: '', placeholder: tr(st >= 4 ? 'Усе вчасно, рекомендую' : 'Що пішло не так?'), ok: 'Надіслати', cancel: 'Без відгуку' });
        return act('tb_load_rate', { p_id: id, p_stars: st, p_text: t || null }, 'Дякую за оцінку'); }
    });
    root.addEventListener('change', async (ev) => {
      if (ev.target.id === 'mk-tpl' && ev.target.value !== '') { const t = LX.tpl[+ev.target.value]; if (t) { const F = JSON.parse(JSON.stringify(t.f)); openForm(Object.assign(F, { target: form.target, name: form.name })); tbxToast('✓ ' + t.name, 1500); } return; }
      const cw = ev.target.getAttribute && ev.target.getAttribute('data-crew'); if (cw) { act('tb_load_crew', { p_id: cw, p_driver: ev.target.value || null }, ev.target.value ? 'Водієві надіслано рейс' : 'Готово'); return; }
      const f2 = ev.target.getAttribute && ev.target.getAttribute('data-ff2'); if (f2) { F[f2] = ev.target.value.trim(); fsave(); const l2 = root.querySelector('.mk-list'); if (l2) l2.innerHTML = boardList(); if (F.map) paintBoard(); draw(); return; }
      if (ev.target.id === 'mk-body') root.querySelector('.mk-tw').style.display = ev.target.value === 'reefer' ? '' : 'none';
      if (ev.target.id === 'mk-pack' && ev.target.value === 'euro') { [['l', 120], ['w', 80]].forEach((x) => { root.querySelector('#mk-' + x[0]).value = x[1]; }); ldmShow(); }
      if (ev.target.getAttribute('data-f') !== 'km') return;
      ls.set('tb_mk_km', ev.target.value === '0' ? '' : ev.target.value);
      if (!pos && ev.target.value !== '0') { try { await locate(); } catch (e) { ls.set('tb_mk_km', ''); tbDialog({ title: 'Не вдалося', text: 'Немає доступу до GPS – дозволь місцезнаходження для TB Transport.', ok: 'Зрозуміло', center: true }); } }
      draw();
    });
    let st = null, seq = 0;
    root.addEventListener('input', (ev) => {
      if (ev.target.id === 'mk-q') { const l2 = root.querySelector('.mk-list'); if (LG) { LF.q = ev.target.value; if (l2) l2.innerHTML = logistList(); } else { F.q = ev.target.value; fsave(); if (l2) l2.innerHTML = boardList(); if (F.map) paintBoard(); } return; }
      const inp = ev.target, k = inp.getAttribute('data-pl'); if (/^mk-(qty|l|w)$/.test(inp.id)) ldmShow(); if (inp.id === 'mk-price') wayShow(); const t2 = inp.getAttribute('data-town'); if (!k && !t2) return;
      if (k) { if (form[k]) { form[k] = null; wayCalc(); } root.querySelector(`[data-ap="${k}"]`).innerHTML = ''; }
      clearTimeout(st); const mine = ++seq, q = inp.value.trim();
      const box = () => { const n = inp.nextElementSibling; return n && n.classList.contains('mk-ac') ? n : null; };
      if (q.length < 3) { if (box()) box().remove(); return; }
      st = setTimeout(async () => {
        let R = []; try { R = await search(q); } catch (e) {}
        if (mine !== seq || !inp.isConnected) return; if (box()) box().remove(); if (!R.length && !k) return;
        const d = document.createElement('div'); d.className = 'mk-ac'; d._r = R;
        d.innerHTML = R.map((r, i) => `<button type="button" data-pick="${i}">${esc(k ? r.addr : r.label)}</button>`).join('') + (k ? `<button type="button" data-own style="color:#1d4f9c;font-weight:800">＋ ${H(R.length ? 'Немає в списку? Додати так, як написано' : 'Адресу не знайдено. Додати так, як написано')}</button>` : '');
        inp.insertAdjacentElement('afterend', d);
      }, 350);
    });

    /* ---------- bottom menu (the «Кабінет» tab is added by index.js) ---------- */
    const svg = (p) => `<span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg></span>`;
    const nav = document.createElement('nav'); nav.id = 'tbnav'; nav.className = 'tbnav'; nav.setAttribute('aria-label', 'Розділи');
    const N = LG ? [['home', 'Огляд', ICON.home], ['loads', 'Вантажі', ICON.box], ['drivers', 'Водії', ICON.van], ['inv', 'Рахунки', ICON.exp]] : [['status.html#edit-xdb74p99pkx74x', 'Статус', ICON.van], ['fahrtenbuch.html', 'Поїздки', ICON.log], ['ausgaben.html', 'Витрати', ICON.exp], ['planer.html', 'Планер', ICON.plan], ['', 'Вантажі', ICON.box]];
    nav.innerHTML = N.map((n) => (LG ? `<a href="#" data-n="${n[0]}">` : n[0] ? `<a href="${n[0]}">` : '<a class="on" aria-current="page">') + svg(n[2]) + n[1] + '</a>').join('');
    function navMark() { if (!LG || document.querySelector('.tbx-cab')) return; nav.querySelectorAll('[data-n]').forEach((x) => x.classList.toggle('on', x.getAttribute('data-n') === view)); }
    nav.addEventListener('click', (ev) => {
      const x = ev.target.closest('a'); if (!x || x.classList.contains('tbx-tab')) return;
      if (x.hasAttribute('data-n')) { ev.preventDefault(); if (window.tbHidden) window.tbHidden(); form = null; view = x.getAttribute('data-n'); draw(); load(true); }
      if (x.classList.contains('on')) window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    document.body.appendChild(nav);
    window.tbMkBack = () => { if (window.tbMkDoc) { window.tbMkDoc(); return true; } if (form) { closeForm(); return true; } if (LG && view !== 'home') { view = 'home'; draw(); load(true); return true; } return false; };
    const enter = () => { const v = ls.get(KEY_VIEW); if (v) { ls.set(KEY_VIEW, ''); if (!form) view = LG ? 'home' : v; } if (!LG) locateQuiet().then((p) => { if (p && !form) draw(); }); load(true); };
    window.tbShown = enter; window.tbMkEnter = enter;
    draw(); if (visible()) enter(); else load(true);
    document.addEventListener('visibilitychange', () => { if (visible()) enter(); });
    setInterval(() => { if (visible() && !document.querySelector('.tbx-dlg')) load(false); else follow().catch(() => {}); }, 20e3);
    /* instant refresh: the database pings both sides of a load (Realtime broadcast with nothing inside); the poll above is only the fallback */
    let rtT = null;
    const rtGo = () => { if (CH) CH.pull(); clearTimeout(rtT); rtT = setTimeout(() => { if (!visible()) return; if (busy) { rtT = setTimeout(rtGo, 500); return; } if (LG) { LX.stats = null; if (view === 'inv') lxInv(true); } load(false); }, 250); };
    try { const u = user(); if (u) { sb.channel('tb-u-' + u.id).on('broadcast', { event: 'ping' }, rtGo).subscribe(); if (!LG) sb.channel('tb-board').on('broadcast', { event: 'ping' }, rtGo).subscribe(); } } catch (e) {}
    /* still free after a while: keep the approximate place fresh, without changing until when */
    setInterval(() => { const f = data.free; if (LG || !f || document.hidden || Date.now() - new Date(f.updated_at) < 30 * 6e4) return; const h = Math.floor((new Date(f.until) - Date.now()) / 36e5); if (h >= 1 && ls.get('tb_geo_ok')) sendFree(h).then(() => load(false)).catch(() => {}); }, 5 * 6e4);
  }

  /* the driver's other pages get the «Вантажі» tab */
  const tab = () => { const a = document.createElement('a'); a.href = 'loads.html'; a.className = 'mk-tab'; a.innerHTML = '<span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON.box + '</svg></span>Вантажі'; return a; };
  function addTab() { const n = document.getElementById('tbnav'); if (!on() || role() === 'logist' || PAGE === 'loads' || !n || n.querySelector('.mk-tab')) return; n.insertBefore(tab(), n.querySelector('.tbx-tab')); tabBadge();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tabBadge(); }); }
  /* unread chat on the other pages too: a red number on the «Вантажі» tab */
  async function tabBadge() {
    const a = document.querySelector('#tbnav .mk-tab'); if (!a || !user()) return; let n = 0;
    try { n = ((await rpc('tb_msg_unread')) || []).reduce((x, u) => x + (u.n || 0), 0); } catch (e) { return; }
    let b = a.querySelector('.mk-nb'); if (!n) { if (b) b.remove(); return; } if (!b) { b = document.createElement('span'); b.className = 'mk-nb'; a.querySelector('.ic').appendChild(b); } b.textContent = n > 99 ? '99+' : n;
  }
  /* a tapped notification */
  const fromPush = (d) => { if (d.what === 'firm') return window.tbOpenFirms(); if (d.what === 'doc_exp' && window.tbProfile) return window.tbProfile(); /* a document runs out: straight to the profile */
    ls.set(KEY_VIEW, /^(offer|alert|counter|bid)$/.test(d.what) ? 'board' : 'mine'); /* a new or counter offer is on the board; chat, trip, order, CMR and invoice are in «Мої» */ if (PAGE === 'loads') { if (window.tbMkEnter) window.tbMkEnter(); } else if (TOP) TOP.tbShow('loads'); else window.location.href = 'loads.html'; };
  const meGet = () => rpc('tb_me');
  const meSave = (v) => rpc('tb_me_set', { p_role: role(), p_name: v.name, p_company: v.company || null, p_phone: v.phone, p_vehicle: v.vehicle || null });
  return { on, role, init, signUpOn, signedOut, profile, switchRole, boot, bgKeep, addTab, fromPush, firms, firmsCount, firm: firmDialog, fleet: fleetDialog, meGet, meSave, phoneOf };
}
const ICON = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-6h4v6"/>',
  box: '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  van: '<path d="M3 6h11v10H3z"/><path d="M14 9h4l3 3v4h-7"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>',
  log: '<path d="M5 4h11a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z"/><path d="M9 8h5M9 12h5M5 18a2 2 0 0 1 2-2h11"/>',
  exp: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  plan: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>'
};
