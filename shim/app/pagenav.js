/* The bottom menu of the four classic pages (Статус, Поїздки, Витрати, Планер) – was copied into every page, now here once.
   The loads page builds its own menu (market.js). */
export const PAGENAV_CSS = `
.tbnav{position:fixed;left:0;right:0;bottom:0;z-index:90;display:flex;justify-content:space-around;background:rgba(255,255,255,.97);border-top:1px solid #e6e2da;padding:6px 4px calc(6px + env(safe-area-inset-bottom));background:#fff;height:calc(64px + env(safe-area-inset-bottom));box-sizing:border-box;transform:translateZ(0);will-change:transform}
body.tb-kb .tbnav{display:none}
body.tb-kb.has-tbnav{padding-bottom:0}
.tbnav a{flex:1;display:flex;flex-direction:column;align-items:center;gap:3px;text-decoration:none;color:#8a8d92;font:700 11px/1.1 Manrope,system-ui,sans-serif;padding:4px 2px;-webkit-tap-highlight-color:transparent}
.tbnav .ic{display:flex;align-items:center;justify-content:center;width:56px;height:32px;border-radius:999px}
.tbnav svg{width:22px;height:22px}
.tbnav a.on{color:#1c1d1f}
.tbnav a.on .ic{background:#1c1d1f;color:#fff}
body.has-tbnav{padding-bottom:calc(78px + env(safe-area-inset-bottom))}
body.has-tbnav .homebar{display:none}
body.has-tbnav .edhead a[href*=".html"]{display:none}
body.has-tbnav .toast{bottom:calc(90px + env(safe-area-inset-bottom))}
body.has-tbnav .savebar{bottom:calc(72px + env(safe-area-inset-bottom))}
body{overflow-x:hidden}
.bgfx{overflow:hidden}
.g2>*,.seg>*,.seg2>*,.phedit>*,.jsum>*{min-width:0}
.g2>div{display:flex;flex-direction:column}
.g2>div>label:first-child{flex:1 0 auto}
.g2>div>input:not([type=checkbox]):not([type=radio]),.g2>div>select{height:48px;box-sizing:border-box}
input,select,textarea{max-width:100%;min-width:0}
body.has-tbnav a.jlink[href*=".html"]{display:none}
body.has-tbnav .jlinks{grid-template-columns:1fr!important}
body.has-tbnav .who,body.has-tbnav .jm b,body.has-tbnav .row .v{overflow-wrap:anywhere}
@media (max-width:600px){
 body.has-tbnav .wrap{padding:14px 12px 20px}
 body.has-tbnav .card{border-radius:16px;padding:16px 14px}
 body.has-tbnav .btn{min-height:50px}
 body.has-tbnav .jx{min-width:38px;height:38px}
 body.has-tbnav .pbtn,body.has-tbnav .gsrow{padding:8px 11px}
 body.has-tbnav .who{font-size:20px}
}
@media (max-width:600px){
 .card:has(.jlist){padding-left:10px;padding-right:10px}
 .jlist{margin-top:12px}
 .jlist .jrow{display:grid!important;grid-template-columns:minmax(0,1fr) auto auto!important;grid-template-areas:"d p p" "m m m" "g g a";gap:6px 10px;align-items:center;background:#fff;border:1px solid #e6e2da;border-radius:16px;padding:12px 12px 10px;margin-bottom:10px}
 .jlist .jrow:last-child{margin-bottom:0}
 .jlist .jd{grid-area:d;justify-self:start;background:#f3f1ec;color:#6b6e73;border-radius:8px;padding:4px 8px;font-size:12px}
 .jlist .jp{grid-area:p;display:flex;align-items:center;gap:8px;text-align:right}
 .jlist .jp b{font-size:18px;font-weight:800;white-space:nowrap}
 .jlist .jp .pbtn,.jlist .jp button{margin:0;white-space:nowrap;padding:6px 9px;font-size:12px}
 .jlist .jm{grid-area:m;min-width:0}
 .jlist .jm b{font-size:16px;font-weight:800;line-height:1.3;overflow-wrap:anywhere}
 .jlist .jm small{font-size:13px;line-height:1.45;margin-top:3px;overflow-wrap:anywhere}
 .jlist .jm .jaddr{font-size:12px;color:#8a8d92}
 .jlist .jmaps{margin-top:8px;gap:6px}
 .jlist .jmaps a,.jlist .vmap{display:inline-flex;align-items:center;height:30px;padding:0 10px;font-size:12px;border-radius:9px;white-space:nowrap;background:#eef3fb;color:#1d4f9c;font-weight:800;text-decoration:none}
 .jlist .vmap{margin-left:6px;vertical-align:middle;font-size:12px}
 .jlist .jgs{grid-column:1 / 3!important;grid-row:3!important;display:flex;flex-wrap:wrap;gap:6px;align-items:center;min-width:0;padding-top:8px;border-top:1px solid #efebe4}
 .jlist .jgs:empty{display:none}
 .jlist .gsrow{display:inline-flex;align-items:center;height:34px;padding:0 10px!important;font-size:12px;border-radius:10px;white-space:nowrap}
 .jlist .sentok{width:24px;height:24px}
 .jlist .jact{grid-column:3!important;grid-row:3!important;align-self:end;display:flex;gap:6px;padding-top:8px;border-top:1px solid #efebe4}
 .jlist .jx{width:36px!important;min-width:36px!important;height:36px!important;padding:0!important;border-radius:10px;font-size:15px;display:inline-flex;align-items:center;justify-content:center}
 .jlist .jact .jx[data-jdel],.jlist .jact .jx[data-del]{background:#fbe9e9;color:#c93c3c}
 .jlist .jcmr{grid-column:1/-1}
}
`;
export function pageNav(page) {
  if (!/^(status|fahrtenbuch|ausgaben|planer)$/.test(page)) return;
  const run = () => {
  /* after the page's own styles, as when it sat at the end of each page */
  const st = document.createElement('style'); st.id = 'tbnav-css'; st.textContent = PAGENAV_CSS; document.head.appendChild(st);
  (function(){
   var ME=({status:'status',fahrtenbuch:'log',ausgaben:'exp',planer:'plan'})[page];
   var I={
    status:'<path d="M3 6h11v10H3z"/><path d="M14 9h4l3 3v4h-7"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>',
    log:'<path d="M5 4h11a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z"/><path d="M9 8h5M9 12h5M5 18a2 2 0 0 1 2-2h11"/>',
    exp:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    plan:'<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>'
   };
   var P=[['status','Статус','status.html#edit-xdb74p99pkx74x'],['log','Поїздки','fahrtenbuch.html'],['exp','Витрати','ausgaben.html'],['plan','Планер','planer.html']];
   function allowed(){ if(ME==='status') return location.hash.indexOf('#edit')===0; var r=document.getElementById('root'); if(!r) return false; var t=r.textContent||''; return t.indexOf('Приватна сторінка')<0; }
   function nav(){ var n=document.getElementById('tbnav'); if(n) return n; n=document.createElement('nav'); n.id='tbnav'; n.className='tbnav'; n.setAttribute('aria-label','Розділи');
    n.innerHTML=P.map(function(p){ var on=p[0]===ME; return '<a '+(on?'class="on" aria-current="page"':'href="'+p[2]+'"')+'><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+I[p[0]]+'</svg></span>'+p[1]+'</a>'; }).join('');
    n.querySelector('a.on').addEventListener('click',function(e){ e.preventDefault(); window.scrollTo({top:0,behavior:'smooth'}); });
    document.body.appendChild(n); return n; }
   function upd(){ var ok=allowed(), n=document.getElementById('tbnav'); if(ok){ nav().style.display=''; document.body.classList.add('has-tbnav'); } else { if(n) n.style.display='none'; document.body.classList.remove('has-tbnav'); } }
   var r=document.getElementById('root'); if(r) new MutationObserver(upd).observe(r,{childList:true});
   window.addEventListener('hashchange',upd); upd();
   var vv=window.visualViewport, base=window.innerHeight;
   function kb(){ if(!vv) return; var open=(base-vv.height)>150 && /INPUT|TEXTAREA|SELECT/.test((document.activeElement||{}).tagName||''); document.body.classList.toggle('tb-kb',open); }
   if(vv){ vv.addEventListener('resize',kb); window.addEventListener('orientationchange',function(){ setTimeout(function(){ base=window.innerHeight; },400); }); document.addEventListener('focusout',function(){ setTimeout(kb,100); }); }
  })();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
}
