/* «ausgaben» page – the script that used to sit inside www/ausgaben.html; built to www/ausgaben.page.js (strict mode – checked by tests/unit/source.test.mjs).
   Plain logic moves to shim/pages/logic/*.ts step by step. */
import { VIGC, VIGK, vigEnd, vrDef, netOf } from './logic/expenses';
(function(){
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function pad(n){return String(n).padStart(2,'0');}
function today(){var d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}
function num(v){ v=parseFloat(String(v==null?'':v).replace(',','.')); return isNaN(v)?null:v; }
function eur(v){ return new Intl.NumberFormat('de-AT',{minimumFractionDigits:2,maximumFractionDigits:2}).format(v||0)+' €'; }
function eur0(v){ return new Intl.NumberFormat('de-AT',{maximumFractionDigits:0}).format(Math.round(v||0))+' €'; }
var CATS=[['Diesel','⛽',20],['Maut/Vignette','🛣️',20],['Unterkunft','🛏️',10],['Parken','🅿️',20],['Service/Reparatur','🔧',20],['Reifen','🛞',20],['Versicherung','🛡️',0],['Telefon/Internet','📱',20],['Software/Börse','💻',20],['Buchhaltung','📒',20],['Spesen/Essen','🍽️',10],['Waschen','🧽',20],['Sonstiges','📦',20]];
var CATUA={'Diesel':'Дизель','Maut/Vignette':'Мито/віньєтка','Parken':'Паркування','Service/Reparatur':'Сервіс/ремонт','Reifen':'Шини','Versicherung':'Страховка','Telefon/Internet':'Телефон/інтернет','Software/Börse':'Програми/біржа','Buchhaltung':'Бухгалтерія','Spesen/Essen':'Харчування/добові','Unterkunft':'Житло','Waschen':'Мийка','Sonstiges':'Інше'};
function catName(c){ return CATUA[c]||c; }
var CATMAP={}; CATS.forEach(function(c){ CATMAP[c[0]]={icon:c[1],vat:c[2]}; });
/* ПДВ повертаю (Vorsteuerabzug): за замовчуванням так, крім 0 %, харчування і житла */
/* для нової витрати: якщо востаннє вимкнули «ПДВ повертаю», лишається вимкненим, поки не ввімкнуть знову */
function vrNew(cat,vat){ var off=false; try{ off=localStorage.getItem('tb_vr')==='0'; }catch(e){} return !off&&vrDef(cat,vat); }
var FUEL={'Diesel':1};
function vflag(c){ return String(c||'').toUpperCase().replace(/[A-Z]/g,function(ch){ return String.fromCodePoint(127397+ch.charCodeAt(0)); }); }
function isoD(d){ return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()); }
function vigReload(){ try{ localStorage.setItem('tb_vig',String(Date.now())); }catch(e){} if(window.tbVigReload) window.tbVigReload(); }
function vigHint(){ if(!F.vigC) return '';
 var s=F.vigMan?'✏️ Дату «до» ти змінив вручну.':'Дата «до» рахується сама з типу і дати «з».';
 if(F.vigC==='AT'&&(F.vigT==='m2'||F.vigT==='y')) s+=' Якщо купив 2-місячну чи річну онлайн як приватна особа, вона діє лише з 18-го дня після покупки – тоді зміни «Діє з».';
 if(F.vigC==='AT') s+=' <a href="https://evidenz.asfinag.at" target="_blank" rel="noopener" style="font-weight:800;color:#1d4f9c">Перевірити в ASFINAG ↗</a>';
 return s; }
function vigRecalc(){ if(F.vigMan) return; F.vigTo=vigEnd(F.vigC,F.vigT,F.vigFrom); var e=document.getElementById('vto'); if(e) e.value=F.vigTo; }
function vigBox(){ var b=document.getElementById('vigbox'); if(!b) return; if(F.cat!=='Maut/Vignette'){ b.innerHTML=''; return; }
 var C=VIGC[F.vigC];
 b.innerHTML='<div style="margin-top:12px;padding:12px;border:1px dashed #d8d3c9;border-radius:14px"><label style="margin-top:0">🛣 Це віньєтка? Країна</label><div class="cats"><button type="button" data-vc="" class="'+(!F.vigC?'on':'')+'">Ні, мито / інше</button>'+
  VIGK.map(function(k){ return '<button type="button" data-vc="'+k+'" class="'+(F.vigC===k?'on':'')+'">'+vflag(k)+' '+esc(VIGC[k][0])+'</button>'; }).join('')+'</div>'+
  (C?'<label>Тип віньєтки</label><div class="cats">'+C[1].map(function(t){ return '<button type="button" data-vt="'+t[0]+'" class="'+(F.vigT===t[0]?'on':'')+'">'+esc(t[1])+'</button>'; }).join('')+'</div>'+
   '<div class="g2"><div><label>Діє з</label><input type="date" id="vfrom" value="'+esc(F.vigFrom)+'"></div><div><label>Діє до</label><input type="date" id="vto" value="'+esc(F.vigTo)+'"></div></div>'+
   '<div class="hint" id="vhint" style="margin-top:6px">'+vigHint()+'</div>':'')+'</div>';
 b.querySelectorAll('[data-vc]').forEach(function(x){ x.onclick=function(){ var k=x.getAttribute('data-vc'); F.vigC=k;
  if(k){ var ts=VIGC[k][1]; if(!ts.some(function(t){return t[0]===F.vigT;})) F.vigT=ts[ts.length-1][0]; if(!F.vigFrom) F.vigFrom=F.date; F.vigMan=false; vigRecalc(); }
  else { F.vigT=''; F.vigFrom=''; F.vigTo=''; F.vigMan=false; F.vigFromSet=false; }
  vigBox(); }; });
 b.querySelectorAll('[data-vt]').forEach(function(x){ x.onclick=function(){ F.vigT=x.getAttribute('data-vt'); F.vigMan=false; vigRecalc(); vigBox(); }; });
 var vf=document.getElementById('vfrom'), vt=document.getElementById('vto'), vh=function(){ var h=document.getElementById('vhint'); if(h) h.innerHTML=vigHint(); };
 if(vf) vf.addEventListener('change',function(){ F.vigFrom=vf.value; F.vigFromSet=true; vigRecalc(); vh(); });
 if(vt) vt.addEventListener('change',function(){ F.vigTo=vt.value; F.vigMan=!!vt.value&&vt.value!==vigEnd(F.vigC,F.vigT,F.vigFrom); if(!vt.value){ F.vigMan=false; vigRecalc(); } vh(); });
}
var PAYS=['Karte','Bar','UTA','Überweisung'];
var VATS=['20','19','13','10','7','0'];
var LOG=null, LOGERR='', LOGUID=null, LOGMONTH='', EDIT=null;
function blank(){ return {date:today(),cat:'Diesel',vendor:'',amount:'',vat:'20',liters:'',pay:'Karte',odo:'',note:'',vigC:'',vigT:'',vigFrom:'',vigTo:'',vigMan:false,vigFromSet:false,vr:vrNew('Diesel',20),vrMan:false}; }
var F=blank();
async function col(){ var db=await claude.use('db'); return db.collection('data/users/'+LOGUID); }
function toast(t){ var e=document.getElementById('toast'); if(!e){ e=document.createElement('div'); e.id='toast'; e.className='toast'; document.body.appendChild(e); } e.textContent=t; e.style.opacity='1'; clearTimeout(e._t); e._t=setTimeout(function(){ e.style.opacity='0'; },3500); }
async function init(){
 var db=null,u=null; try{ db=await claude.use('db'); u=await claude.use('user'); }catch(e){}
 if(!db||!u){ LOGERR='Журнал недоступний у цьому перегляді.'; paint(); return; }
 try{ LOGUID=await u.id(); }catch(e){}
 if(!LOGUID){ LOGERR='Не вдалося визначити акаунт.'; paint(); return; }
 var timer=setTimeout(function(){ if(LOG===null){ LOGERR='Журнал поки не завантажився – перевір інтернет.'; paint(); } },10000);
 db.collection('data/users/'+LOGUID).onSnapshot(function(snap){
  clearTimeout(timer); LOGERR='';
  LOG=snap.docs.filter(function(dc){return dc.id!=='settings';}).map(function(dc){ var x=dc.data()||{}; return {id:dc.id,date:x.date||'',cat:x.cat||'Sonstiges',vendor:x.vendor||'',vendorG:Array.isArray(x.vendorG)?x.vendorG:null,amount:+x.amount||0,vat:x.vat==null?20:+x.vat,liters:+x.liters||0,pay:x.pay||'',odo:+x.odo||0,note:x.note||'',vr:x.vr==null?vrDef(x.cat||'Sonstiges',x.vat==null?20:x.vat):!!x.vr,vigC:x.vigC||'',vigT:x.vigT||'',vigFrom:x.vigFrom||'',vigTo:x.vigTo||'',fileOn:!!x.fileOn,files:Array.isArray(x.files)?x.files:[],created:x.created||''}; })
   .filter(function(x){return x.date;}).sort(function(a,b){return b.date.localeCompare(a.date)||String(b.created).localeCompare(String(a.created));});
  paint();
 },function(e){ clearTimeout(timer); LOGERR='Помилка журналу: '+(e&&e.code||e); paint(); });
}
function rows(){ return (LOG||[]).filter(function(x){ return !LOGMONTH || x.date.slice(0,7)===LOGMONTH; }); }


/* ---------- місце / постачальник: TomTom пошук + Google Maps ---------- */
var MYPOS=null, MYPLACE=''; try{ var _lp=JSON.parse(localStorage.getItem('tb_lastpos')||'null'); if(_lp&&_lp.g){ MYPOS=_lp.g; MYPLACE=_lp.q||''; } }catch(e){}
var NEARCAT={'Diesel':['FUEL_STATION','TRUCK_STOP'],'Maut/Vignette':['FUEL_STATION','REST_AREA'],'Parken':['OPEN_CAR_PARKING_AREA','PARKING_GARAGE','TRUCK_STOP','REST_AREA'],'Service/Reparatur':['VEHICLE_REPAIR'],'Reifen':['VEHICLE_REPAIR'],'Spesen/Essen':['RESTAURANT','REST_AREA','TRUCK_STOP'],'Unterkunft':['HOTEL_MOTEL'],'Waschen':['CAR_WASH']};
function gmUrl(x){ var q=x.vendor||''; if(!q&&x.vendorG) q=x.vendorG[0]+','+x.vendorG[1]; return 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q); }
function vgmUpd(){ var a=document.getElementById('vgm'); if(!a) return; if(F.vendor&&String(F.vendor).trim()){ a.href=gmUrl(F); a.classList.remove('dis'); } else { a.classList.add('dis'); a.removeAttribute('href'); } }
function hav2(a,b){ var r=Math.PI/180,dl=(b[0]-a[0])*r,dn=(b[1]-a[1])*r,x=Math.sin(dl/2)*Math.sin(dl/2)+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin(dn/2)*Math.sin(dn/2); return 12742*Math.asin(Math.sqrt(x)); }
function ttP(r){ var p=(r&&r.payload!==undefined)?r.payload:r; if(typeof p==='string'){ try{ p=JSON.parse(p); }catch(e){} } return p; }
function ttErrTxt(e){ var c=e&&e.code;
 if(c==='not_in_manifest'||c==='approval_required'||c==='not_granted'||c==='declined') return 'Потрібен дозвіл на TomTom – спробуй ще раз і дозволь.';
 return 'TomTom не відповів – впиши вручну.'; }
function getPos(){ return new Promise(function(res,rej){ if(!navigator.geolocation) return rej({code:'nogeo'});
 navigator.geolocation.getCurrentPosition(function(p){ MYPOS=[p.coords.latitude,p.coords.longitude]; res(MYPOS); },function(e){ rej({code:'geo',e:e}); },{enableHighAccuracy:true,timeout:10000,maximumAge:120000}); }); }
/* ---------- вибір точки на карті: рухаєш карту під шпилькою → адреса цієї точки + місця поруч ---------- */
var LEAF=null;
function leaflet(){ if(window.L&&L.map) return Promise.resolve(window.L); if(LEAF) return LEAF;
 LEAF=new Promise(function(res,rej){ var c=document.createElement('link'); c.rel='stylesheet'; c.href='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'; document.head.appendChild(c);
  var j=document.createElement('script'); j.src='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js'; j.onload=function(){ res(window.L); }; j.onerror=function(){ LEAF=null; rej({code:'leaflet'}); }; document.head.appendChild(j); });
 return LEAF; }
function ttKey(){ return (window.TB_CONFIG&&TB_CONFIG.TOMTOM_KEY)||''; }
async function revGeo(lat,lon){
 var k=ttKey();
 if(k){ var r=await fetch('https://api.tomtom.com/search/2/reverseGeocode/'+lat+','+lon+'.json?language=de-DE&key='+encodeURIComponent(k)); var j=await r.json(); return (j.addresses&&j.addresses[0]&&j.addresses[0].address)||null; }
 var m=null; try{ m=(window.claude&&claude.use)?await claude.use('mcp'):null; }catch(e){} if(!m) return null;
 var p=ttP(await m.callTool('TomTom Maps','tomtom-reverse-geocode',{position:[lon,lat]},{cache:{staleTime:86400000,gcTime:86400000}}));
 var f=p&&p.features&&p.features[0]; return (f&&f.properties&&f.properties.address)||null; }
async function poisNear(lat,lon){ var m=null; try{ m=(window.claude&&claude.use)?await claude.use('mcp'):null; }catch(e){} if(!m) return [];
 var p=ttP(await m.callTool('TomTom Maps','tomtom-nearby',{position:[lon,lat],radius:120,limit:8},{cache:{staleTime:86400000,gcTime:86400000}}));
 return ((p&&p.features)||[]).filter(function(f){ return f.properties&&f.properties.poi&&f.properties.poi.name; })
  .sort(function(a,b){ var ga=a.geometry.coordinates, gb=b.geometry.coordinates; return hav2([lat,lon],[ga[1],ga[0]])-hav2([lat,lon],[gb[1],gb[0]]); }).slice(0,6); }
function addrLine(a){ if(!a) return ''; var st=a.streetName?(a.streetName+(a.streetNumber?' '+a.streetNumber:'')):''; return [st,[a.postalCode,a.municipality].filter(Boolean).join(' ')].filter(Boolean).join(', ')+(a.countryCode?', '+a.countryCode:''); }
function mapPick(onPick){
 var old=document.getElementById('mpk'); if(old) old.remove();
 var w=document.createElement('div'); w.id='mpk'; w.className='mpk';
 w.innerHTML='<div class="mtop"><input id="mpq" placeholder="Знайти місто або адресу…" autocomplete="off"><button type="button" id="mpgo">🔍</button><button type="button" id="mpx" aria-label="Закрити">✕</button></div>'+
  '<div class="mmap"><div id="mpmap" style="position:absolute;inset:0"></div><svg class="mpin" viewBox="0 0 36 46"><path d="M18 45s15-15.6 15-27A15 15 0 0 0 3 18c0 11.4 15 27 15 27z" fill="#c93c3c" stroke="#fff" stroke-width="2"/><circle cx="18" cy="18" r="5.5" fill="#fff"/></svg><button type="button" class="mgps" id="mpgps" title="Де я">📍</button></div>'+
  '<div class="mbot"><div class="maddr" id="mpaddr">Посунь карту так, щоб шпилька стояла на потрібному місці</div><div class="mpois" id="mppois"></div>'+
  '<div class="mbtns"><button type="button" class="mno" id="mpno">Скасувати</button><button type="button" class="mok" id="mpok" disabled>✓ Вставити</button></div></div>';
 document.body.appendChild(w);
 var map=null, ADDR=null, POI=null, POIS=[], seq=0, tmr=null, back=null;
 var gone=false, onPop=null;
 function close(){ if(gone) return; gone=true; if(onPop) window.removeEventListener('popstate',onPop); try{ if(map) map.remove(); }catch(e){} w.remove(); }
 try{ history.pushState({mpk:1},''); onPop=function(){ back=null; close(); }; back=onPop; window.addEventListener('popstate',onPop); }catch(e){}
 function quit(){ if(back){ history.back(); } else close(); }
 w.querySelector('#mpx').onclick=quit; w.querySelector('#mpno').onclick=quit;
 var ae=w.querySelector('#mpaddr'), pe=w.querySelector('#mppois'), ok=w.querySelector('#mpok');
 function paint(){ var t=POI?POI.properties.poi.name:'', a=addrLine(POI?POI.properties.address:ADDR);
  ae.innerHTML=(t?esc(t)+'<small>'+esc(a)+'</small>':esc(a||'⏳ Шукаю адресу…'));
  pe.innerHTML=POIS.map(function(f,i){ return '<button type="button" data-pi="'+i+'" class="'+(POI===f?'on':'')+'">'+esc(f.properties.poi.name)+'</button>'; }).join('');
  pe.querySelectorAll('[data-pi]').forEach(function(b){ b.onclick=function(){ var f=POIS[+b.getAttribute('data-pi')]; POI=(POI===f)?null:f; paint(); }; });
  ok.disabled=!(ADDR||POI); }
 function lookup(){ var c=map.getCenter(), s=++seq; ADDR=null; POI=null; POIS=[]; ok.disabled=true; ae.textContent='⏳ Шукаю адресу…'; pe.innerHTML='';
  clearTimeout(tmr); tmr=setTimeout(async function(){
   var a=null, ps=[]; try{ a=await revGeo(c.lat,c.lng); }catch(e){} if(s!==seq) return;
   ADDR=a||{freeformAddress:c.lat.toFixed(5)+', '+c.lng.toFixed(5)}; if(!a) ADDR.streetName=c.lat.toFixed(5)+', '+c.lng.toFixed(5); paint();
   try{ ps=await poisNear(c.lat,c.lng); }catch(e){} if(s!==seq) return; POIS=ps; paint(); },450); }
 ok.onclick=function(){ var c=map.getCenter(), g=POI?[POI.geometry.coordinates[1],POI.geometry.coordinates[0]]:[c.lat,c.lng];
  var v=POI?[POI.properties.poi.name,addrLine(POI.properties.address)].filter(Boolean).join(', '):addrLine(ADDR);
  quit(); onPick(v,[Math.round(g[0]*1e5)/1e5,Math.round(g[1]*1e5)/1e5]); };
 var start=F.vendorG||MYPOS||[48.2082,16.3738], z=(F.vendorG||MYPOS)?16:12;
 leaflet().then(function(L){
  if(!document.body.contains(w)) return; map=L.map(w.querySelector('#mpmap'),{zoomControl:false,attributionControl:true}).setView(start,z);
  var k=ttKey(), osm=function(){ return L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}); };
  var lay=k?L.tileLayer('https://api.tomtom.com/map/1/tile/basic/main/{z}/{x}/{y}.png?key='+encodeURIComponent(k),{maxZoom:22,tileSize:256,attribution:'© TomTom'}):osm(), bad=0;
  lay.on('tileerror',function(){ if(++bad===3&&k){ map.removeLayer(lay); lay=osm().addTo(map); } }); lay.addTo(map);
  map.on('moveend',lookup); lookup();
  if(!F.vendorG&&!MYPOS) getPos().then(function(p){ map.setView(p,16); }).catch(function(){});
 }).catch(function(){ ae.textContent='Карта не завантажилась – перевір інтернет.'; });
 w.querySelector('#mpgps').onclick=function(){ var b=this; b.textContent='⏳'; getPos().then(function(p){ b.textContent='📍'; if(map) map.setView(p,17); }).catch(function(){ b.textContent='📍'; ae.textContent='Немає доступу до GPS – знайди місце пошуком угорі.'; }); };
 var q=w.querySelector('#mpq');
 async function find(){ var t=q.value.trim(); if(t.length<2||!map) return; var m=null; try{ m=(window.claude&&claude.use)?await claude.use('mcp'):null; }catch(e){} if(!m) return;
  var mm=t.match(/(-?\d{1,2}[.,]\d+)\s*[,; ]\s*(-?\d{1,3}[.,]\d+)/); if(mm){ map.setView([parseFloat(mm[1].replace(',','.')),parseFloat(mm[2].replace(',','.'))],17); q.blur(); return; }
  try{ var c=map.getCenter(), p=ttP(await m.callTool('TomTom Maps','tomtom-fuzzy-search',{query:t,limit:1,position:[c.lng,c.lat]},{cache:{staleTime:604800000,gcTime:604800000}}));
   var g=p&&p.features&&p.features[0]&&p.features[0].geometry&&p.features[0].geometry.coordinates; if(g){ map.setView([g[1],g[0]],16); q.blur(); } else ae.textContent='Не знайшов «'+t+'».'; }catch(e){ ae.textContent=ttErrTxt(e); } }
 w.querySelector('#mpgo').onclick=find; q.addEventListener('keydown',function(e){ if(e.key==='Enter'){ e.preventDefault(); find(); } });
}
function vendorPicker(){
 var inp=document.querySelector('[data-f="vendor"]'), st=document.getElementById('vst'); if(!inp) return;
 inp.setAttribute('autocomplete','off'); var dd=null, items=[], sel=0, tmr=null, seq=0;
 function close(){ if(dd){ dd.remove(); dd=null; } }
 function name(f){ var p=f.properties||{}; return (p.poi&&p.poi.name)||(p.address&&p.address.freeformAddress)||''; }
 function addr(f){ var a=(f.properties&&f.properties.address)||{}; return [a.streetName?(a.streetName+(a.streetNumber?' '+a.streetNumber:'')):'',[a.postalCode,a.municipality].filter(Boolean).join(' ')].filter(Boolean).join(', ')+(a.countryCode?', '+a.countryCode:''); }
 function pick(f){ var g=f.geometry&&f.geometry.coordinates; close();
  var v=[name(f),addr(f)].filter(Boolean).join(', '); inp.value=v; F.vendor=v; F.vendorG=g?[Math.round(g[1]*1e5)/1e5,Math.round(g[0]*1e5)/1e5]:null; vgmUpd(); if(st) st.textContent='✓ Вибрано. Можеш звірити в Google Maps.'; }
 function draw(){ close(); if(!items.length) return; dd=document.createElement('div'); dd.className='ac';
  items.forEach(function(f,i){ var el=document.createElement('div'); if(i===sel) el.className='on';
   var b=document.createElement('b'); b.textContent=name(f); var s=document.createElement('span');
   var g=f.geometry&&f.geometry.coordinates, km=(MYPOS&&g)?hav2(MYPOS,[g[1],g[0]]):null;
   s.textContent=addr(f)+(km!==null?' · '+(km<1?Math.round(km*1000)+' м':km.toFixed(1).replace('.',',')+' км'):'');
   el.appendChild(b); el.appendChild(s); el.addEventListener('pointerdown',function(e){ e.preventDefault(); pick(f); }); dd.appendChild(el); });
  inp.insertAdjacentElement('afterend',dd); }
 async function mcp(){ var m=null; try{ m=(window.claude&&claude.use)?await claude.use('mcp'):null; }catch(e){} return m; }
 async function run(q){ var s=++seq, m=await mcp(); if(!m){ if(st) st.textContent='Пошук місць тут недоступний – впиши вручну.'; return; }
  var a={query:q,typeahead:true,idxSet:'POI',limit:7}; if(MYPOS) a.position=[MYPOS[1],MYPOS[0]];
  var p=null; try{ p=ttP(await m.callTool('TomTom Maps','tomtom-fuzzy-search',a,{cache:{staleTime:86400000,gcTime:86400000}})); }catch(e){ if(s===seq&&st) st.textContent=ttErrTxt(e); return; }
  if(s!==seq||document.activeElement!==inp) return; if(st) st.textContent='';
  items=((p&&p.features)||[]).filter(function(f){ return name(f); }); sel=0; draw(); }
 inp.addEventListener('input',function(e){ if(!e.isTrusted) return; clearTimeout(tmr); seq++; var q=inp.value.trim(); if(q.length<3){ close(); return; } tmr=setTimeout(function(){ run(q); },350); });
 inp.addEventListener('keydown',function(e){ if(!dd) return;
  if(e.key==='ArrowDown'){ sel=Math.min(sel+1,items.length-1); draw(); e.preventDefault(); }
  else if(e.key==='ArrowUp'){ sel=Math.max(sel-1,0); draw(); e.preventDefault(); }
  else if(e.key==='Enter'){ pick(items[sel]); e.preventDefault(); }
  else if(e.key==='Escape'){ close(); } });
 inp.addEventListener('blur',function(){ setTimeout(close,200); });
 async function nearAt(pos,label){ var m=await mcp(); if(!m) throw {code:'no_mcp'};
  if(st) st.textContent='⏳ Шукаю поруч'+(label?' з «'+label+'»':'')+'…'; seq++;
  var cats=NEARCAT[F.cat], a={position:[pos[1],pos[0]],radius:3000,limit:8}, p;
  if(cats){ a.poiCategories=cats; p=ttP(await m.callTool('TomTom Maps','tomtom-nearby',a,{cache:false})); }
  else { p=ttP(await m.callTool('TomTom Maps','tomtom-fuzzy-search',{query:F.vendor&&F.vendor.trim()?F.vendor.trim():F.cat,position:[pos[1],pos[0]],radius:3000,idxSet:'POI',limit:8},{cache:false})); }
  items=((p&&p.features)||[]).filter(function(f){ return name(f); });
  items.sort(function(x,y){ var gx=x.geometry.coordinates, gy=y.geometry.coordinates; return hav2(pos,[gx[1],gx[0]])-hav2(pos,[gy[1],gy[0]]); });
  sel=0; if(items.length){ if(st) st.textContent='Вибери зі списку:'; inp.focus(); draw(); } else if(st) st.textContent='Поруч (3 км) нічого не знайдено – введи назву.'; }
 var vw=document.getElementById('vwhere'), vq=document.getElementById('vwq');
 if(window.tbHere&&vq) window.tbHere(vq,function(f){ var g=f.geometry.coordinates; vq.value=g[1].toFixed(5)+', '+g[0].toFixed(5); var gb=document.getElementById('vwgo'); if(gb) gb.click(); });
 function showWhere(txt){ vw.style.display='flex'; if(!vq.value) vq.value=MYPLACE; if(st) st.textContent=txt||''; vq.focus(); }
 async function whereGo(){ var q=vq.value.trim(); if(q.length<2){ vq.focus(); return; } var b=document.getElementById('vwgo'); b.disabled=true;
  try{ var pos=null, mm=q.match(/(-?\d{1,2}[.,]\d+)\s*[,; ]\s*(-?\d{1,3}[.,]\d+)/) || q.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
   if(mm) pos=[parseFloat(mm[1].replace(',','.')),parseFloat(mm[2].replace(',','.'))];
   else { var m=await mcp(); if(!m) throw {code:'no_mcp'}; if(st) st.textContent='⏳ Шукаю «'+q+'»…';
    var g=ttP(await m.callTool('TomTom Maps','tomtom-fuzzy-search',{query:q,idxSet:'Geo,PAD,Addr,Str',limit:1},{cache:{staleTime:604800000,gcTime:604800000}}));
    var c=g&&g.features&&g.features[0]&&g.features[0].geometry&&g.features[0].geometry.coordinates; if(c) pos=[c[1],c[0]]; }
   if(!pos){ if(st) st.textContent='Не знайшов «'+q+'» – спробуй інакше.'; b.disabled=false; return; }
   MYPOS=pos; MYPLACE=q; try{ localStorage.setItem('tb_lastpos',JSON.stringify({g:pos,q:q})); }catch(e){}
   await nearAt(pos,q);
  }catch(e){ if(st) st.textContent= e&&e.code==='no_mcp' ? 'Пошук місць тут недоступний – впиши вручну.' : ttErrTxt(e); }
  b.disabled=false; }
 document.getElementById('vwgo').onclick=whereGo;
 vq.addEventListener('keydown',function(e){ if(e.key==='Enter'){ e.preventDefault(); whereGo(); } });
 var mb=document.getElementById('vmapb'); if(mb) mb.onclick=function(){ close(); mapPick(function(v,g){ inp.value=v; F.vendor=v; F.vendorG=g; vgmUpd(); if(st) st.textContent='✓ Вставлено з карти. Можеш звірити в Google Maps.'; }); };
 var wb=document.getElementById('vwhereb'); if(wb) wb.onclick=function(){ showWhere('Впиши, де ти: місто, адресу або координати (у Google Maps натисни на точку і скопіюй цифри).'); };
 document.getElementById('vnear').onclick=async function(){ var btn=this; btn.disabled=true; if(st) st.textContent='⏳ Визначаю, де ти…';
  var pos=null; try{ pos=await getPos(); }catch(e){}
  if(!pos){ btn.disabled=false; if(st) st.textContent='GPS недоступний – вибери місце на карті.'; var mb2=document.getElementById('vmapb'); if(mb2) mb2.click(); return; }
  try{ await nearAt(pos,''); }catch(e){ if(st) st.textContent= e&&e.code==='no_mcp' ? 'Пошук місць тут недоступний – впиши вручну.' : ttErrTxt(e); }
  btn.disabled=false; };
}
function formHTML(){
 function inp(k,label,ph,type){ return '<div><label>'+label+'</label><input data-f="'+k+'" type="'+(type||'text')+'" value="'+esc(F[k])+'" placeholder="'+esc(ph||'')+'"'+(type==='num'?' inputmode="decimal"':'')+'></div>'; }
 function sel(k,label,opts,fmt){ return '<div><label>'+label+'</label><select data-f="'+k+'">'+opts.map(function(o){ return '<option value="'+esc(o)+'"'+(String(F[k])===String(o)?' selected':'')+'>'+esc(fmt?fmt(o):o)+'</option>'; }).join('')+'</select></div>'; }
 return '<div class="card"><h2 id="ftitle">Нова витрата</h2>'+
  '<div class="hint" style="margin:0 0 4px">Бачиш лише ти.</div>'+
  (window.TB_OCR&&!EDIT?'<button type="button" id="fscan" class="btn" style="width:100%;margin:6px 0 4px;background:#fff;color:var(--ink);border:1.5px solid var(--ink)">📷 Сканувати чек</button><div class="hint" style="margin:0 0 6px">Сфотографуй чек – сума, дата, літри й ПДВ впишуться самі. Фото піде на твій Google Диск.</div>':'')+
  '<label>Категорія</label><div class="cats">'+CATS.map(function(c){ return '<button type="button" data-cat="'+esc(c[0])+'" class="'+(F.cat===c[0]?'on':'')+'">'+c[1]+' '+esc(catName(c[0]))+'</button>'; }).join('')+'</div><div id="vigbox"></div>'+
  '<div class="g2">'+inp('date','Дата','','date')+inp('amount','Сума з ПДВ (Brutto), €','84,50','num')+'</div>'+
  '<div class="g2">'+sel('vat','ПДВ (USt), %',VATS,function(v){return v+' %';})+sel('pay','Оплата',PAYS)+'</div>'+
  '<label class="chk" id="vrrow" style="margin-top:10px"><input type="checkbox" id="fvr"'+(F.vr?' checked':'')+'> ↩️ ПДВ повертаю (Vorsteuer)</label>'+
  '<div id="calcvat" class="hint" style="margin-top:6px"></div>'+
  '<div class="vwrap">'+inp('vendor','Де / постачальник','почни вводити: OMV, Shell, ASFINAG …')+'<div class="vtools"><button type="button" id="vnear">📍 Поруч зі мною</button><button type="button" id="vmapb">🗺 Вибрати на карті</button><a id="vgm" class="dis" target="_blank" rel="noopener">🗺 Перевірити в Google Maps ↗</a></div><div class="vst" id="vst"></div><div id="vwhere" class="vwhere" style="display:none"><input id="vwq" placeholder="Місто, адреса або координати з Google Maps"><button type="button" id="vwgo">Шукати</button></div></div>'+
  '<div class="g2">'+inp('odo','Пробіг, км (необовʼязково)','123456','num')+'<div></div></div>'+
  '<div id="fuelrow" class="g2"'+(FUEL[F.cat]?'':' style="display:none"')+'>'+inp('liters','Літри','52,3','num')+'<div><label>Ціна за літр</label><div class="lpr" id="lpr">–</div></div></div>'+
  inp('note','Примітка','Rechnung-Nr. …')+
  '<button type="button" id="fadd" class="btn" style="width:100%;margin-top:12px;background:var(--ink);color:#fff">+ Додати витрату</button>'+
  '<div id="feditbar" class="seg2" style="display:none;margin-top:12px"><button type="button" id="fsave" class="btn" style="background:var(--ink);color:#fff">💾 Зберегти</button><button type="button" id="fcancel" class="no">Скасувати</button></div>'+
  '<div class="msg" id="fmsg"></div></div>';
}
function formCalc(){
 var a=num(F.amount), v=num(F.vat)||0, el=document.getElementById('calcvat');
 var vrr=document.getElementById('vrrow'), vrc=document.getElementById('fvr'); if(vrr) vrr.style.setProperty('display',v>0?'flex':'none','important'); if(vrc) vrc.checked=!!F.vr;
 if(el) el.textContent = !a ? '' : v<=0 ? 'Без ПДВ · у витрати йде '+eur(a) : F.vr ? 'Netto '+eur(a/(1+v/100))+' · ПДВ до повернення '+eur(a-a/(1+v/100)) : 'ПДВ '+eur(a-a/(1+v/100))+' не повертається · у витрати йде вся сума '+eur(a);
 var l=num(F.liters), lp=document.getElementById('lpr'); if(lp) lp.textContent = a&&l ? (a/l).toFixed(3).replace('.',',')+' €/л' : '–';
 var fr=document.getElementById('fuelrow'); if(fr) fr.style.display=FUEL[F.cat]?'':'none';
}
function setForm(){ ['date','amount','vendor','odo','liters','note'].forEach(function(k){ var el=document.querySelector('[data-f="'+k+'"]'); if(el) el.value=F[k]==null?'':F[k]; });
 ['vat','pay'].forEach(function(k){ var el=document.querySelector('[data-f="'+k+'"]'); if(el) el.value=String(F[k]); }); vgmUpd(); var vs=document.getElementById('vst'); if(vs) vs.textContent='';
 document.querySelectorAll('[data-cat]').forEach(function(b){ b.classList.toggle('on',b.getAttribute('data-cat')===F.cat); }); vigBox(); formCalc(); }
var PENDING=null; /* the scanned receipt photo, saved to Google Drive together with the new expense */
async function scanReceipt(){
 var m=document.getElementById('fmsg'), r=await window.TB_OCR(); if(!r) return;
 if(r.cat&&CATMAP[r.cat]&&r.cat!==F.cat){ F.cat=r.cat; F.vat=String(CATMAP[r.cat].vat); F.vr=vrNew(F.cat,F.vat); }
 ['date','amount','liters','vendor','pay'].forEach(function(k){ if(r[k]) F[k]=r[k]; }); if(r.vendor) F.vendorG=null;
 var odd='';
 if(r.vat!=null){ var v=String(r.vat).replace(',','.'); if(VATS.indexOf(String(Math.round(+v)))>=0&&Math.round(+v)==+v){ F.vat=String(+v); F.vr=vrNew(F.cat,F.vat); } else odd='USt '+r.vat+' %'; }
 if(r.cur){ odd=(odd?odd+' · ':'')+r.amount+' '+r.cur; }
 if(odd) F.note=(F.note?F.note+' · ':'')+odd;
 PENDING=r.blob||null; setForm();
 var T=window.tbTr||function(x){return x;}; if(m) m.textContent=r.cur?'⚠️ '+T('Чек не в євро – переведи суму в євро перед збереженням')+' ('+r.cur+')':T('Перевір дані й натисни «Додати витрату».');
}
function bindForm(){
 document.querySelectorAll('[data-f]').forEach(function(el){ el.addEventListener(el.tagName==='SELECT'?'change':'input',function(e){ var k=el.getAttribute('data-f'); F[k]=el.value; if(k==='vat'&&!F.vrMan) F.vr=vrNew(F.cat,F.vat); if(k==='vendor'&&e.isTrusted){ F.vendorG=null; vgmUpd(); } if(k==='date'&&F.vigC&&!F.vigFromSet){ F.vigFrom=F.date; vigRecalc(); var vf=document.getElementById('vfrom'); if(vf) vf.value=F.vigFrom; } formCalc(); }); });
 vendorPicker();
 document.querySelectorAll('[data-cat]').forEach(function(b){ b.onclick=function(){ F.cat=b.getAttribute('data-cat'); if(!EDIT){ F.vat=String(CATMAP[F.cat].vat); } if(!F.vrMan) F.vr=vrNew(F.cat,F.vat); if(!FUEL[F.cat]) F.liters=''; setForm(); }; });
 var vrc=document.getElementById('fvr'); if(vrc) vrc.onchange=function(){ F.vr=vrc.checked; F.vrMan=true; if(!EDIT){ try{ localStorage.setItem('tb_vr',F.vr?'1':'0'); }catch(e){} } formCalc(); };
 document.getElementById('fadd').onclick=function(){ saveForm(false); };
 var sc=document.getElementById('fscan'); if(sc) sc.onclick=scanReceipt;
 document.getElementById('fsave').onclick=function(){ saveForm(true); };
 document.getElementById('fcancel').onclick=stopEdit;
}
function formData(){ return {date:F.date,cat:F.cat,vendor:F.vendor||'',vendorG:F.vendorG||null,amount:num(F.amount),vat:num(F.vat)||0,liters:FUEL[F.cat]?(num(F.liters)||0):0,pay:F.pay||'',odo:num(F.odo)||0,note:F.note||'',vr:(num(F.vat)||0)>0&&!!F.vr,vigC:(F.cat==='Maut/Vignette'&&F.vigC)?F.vigC:'',vigT:(F.cat==='Maut/Vignette'&&F.vigC)?(F.vigT||''):'',vigFrom:(F.cat==='Maut/Vignette'&&F.vigC)?(F.vigFrom||''):'',vigTo:(F.cat==='Maut/Vignette'&&F.vigC)?(F.vigTo||''):''}; }
async function saveForm(isEdit){
 var m=document.getElementById('fmsg'), d=formData();
 if(!d.date){ m.textContent='Вкажи дату.'; return; }
 if(d.amount===null){ m.textContent='Впиши суму.'; return; }
 if(d.vigC&&!d.vigTo){ m.textContent='Вкажи, до якого числа діє віньєтка.'; return; }
 if(!LOGUID){ m.textContent=LOGERR||'Журнал ще завантажується…'; return; }
 try{
  if(isEdit&&EDIT){ await (await col()).doc(EDIT.id).update(d); m.textContent='Збережено ✓';
   stopEdit(true); vigReload();
  } else { d.created=new Date().toISOString(); var nid='e'+Date.now().toString(36); await (await col()).doc(nid).set(d); m.textContent='Додано ✓'; if(PENDING&&window.TB_ATTACH){ var pb=PENDING; PENDING=null; window.TB_ATTACH(nid,pb,d); } vigReload(); var keep=F.cat; F=blank(); F.cat=keep; F.vat=String(CATMAP[keep].vat); F.vr=vrNew(keep,F.vat); setForm(); }
 }catch(e){ m.textContent='Не вдалося зберегти: '+(e&&e.code||e); }
}
function startEdit(x){ var sb1=document.getElementById('fscan'); if(sb1) sb1.style.display='none'; EDIT=x; F={date:x.date,cat:x.cat,vendor:x.vendor,vendorG:x.vendorG||null,amount:String(x.amount).replace('.',','),vat:String(x.vat),liters:x.liters?String(x.liters).replace('.',','):'',pay:x.pay,odo:x.odo?String(x.odo):'',note:x.note,vigC:x.vigC||'',vigT:x.vigT||'',vigFrom:x.vigFrom||'',vigTo:x.vigTo||'',vigMan:!!x.vigTo&&x.vigTo!==vigEnd(x.vigC,x.vigT,x.vigFrom),vigFromSet:!!x.vigFrom,vr:x.vr,vrMan:true}; setForm();
 document.getElementById('fadd').style.display='none'; document.getElementById('feditbar').style.display=''; document.getElementById('ftitle').textContent='✏️ Редагування витрати'; document.getElementById('fmsg').textContent='';
 document.getElementById('ftitle').scrollIntoView({behavior:'smooth',block:'start'}); }
function stopEdit(keep){ var sb0=document.getElementById('fscan'); if(sb0) sb0.style.display=''; EDIT=null; var c=F.cat; F=blank(); F.cat=c; F.vat=String(CATMAP[c].vat); F.vr=vrNew(c,F.vat); setForm(); document.getElementById('fadd').style.display=''; document.getElementById('feditbar').style.display='none'; document.getElementById('ftitle').textContent='Нова витрата'; if(keep!==true) document.getElementById('fmsg').textContent=''; }

function paint(){
 var box=document.getElementById('list'); if(!box) return;
 if(LOGERR&&!LOG){ box.innerHTML='<div class="cl mute">'+esc(LOGERR)+'</div>'; return; }
 if(LOG===null){ box.innerHTML='<div class="cl mute">Завантажую…</div>'; return; }
 var months={}; LOG.forEach(function(x){ months[x.date.slice(0,7)]=1; }); var ms=Object.keys(months).sort().reverse();
 var R=rows(), br=0, ne=0, lit=0, fuelEur=0, bycat={};
 R.forEach(function(x){ br+=x.amount; ne+=netOf(x); if(x.cat==='Diesel'){ lit+=x.liters; fuelEur+=x.amount; } bycat[x.cat]=(bycat[x.cat]||0)+x.amount; });
 var cons=''; var dz=R.filter(function(x){return x.cat==='Diesel'&&x.odo&&x.liters;}).sort(function(a,b){return a.odo-b.odo;});
 if(dz.length>=2){ var km=dz[dz.length-1].odo-dz[0].odo, l=dz.slice(1).reduce(function(s,x){return s+x.liters;},0); if(km>0) cons=(l/km*100).toFixed(1).replace('.',',')+' л/100 км'; }
 var sel='<select id="month"><option value="">Усі місяці</option>'+ms.map(function(m){ return '<option value="'+m+'"'+(m===LOGMONTH?' selected':'')+'>'+new Intl.DateTimeFormat('uk-UA',{month:'long',year:'numeric'}).format(new Date(m+'-15T12:00:00'))+'</option>'; }).join('')+'</select>';
 var maxc=Math.max.apply(null,[1].concat(Object.keys(bycat).map(function(k){return bycat[k];})));
 var cats=Object.keys(bycat).sort(function(a,b){return bycat[b]-bycat[a];}).map(function(k){ return '<div class="crow"><span>'+(CATMAP[k]?CATMAP[k].icon:'📦')+' '+esc(catName(k))+'</span><div class="cbar"><i style="width:'+(bycat[k]/maxc*100).toFixed(1)+'%"></i></div><b>'+eur0(bycat[k])+'</b></div>'; }).join('');
 var list=R.length?R.map(function(x){
  var d=new Date(x.date+'T12:00:00');
  return '<div class="jrow"><div class="jd">'+new Intl.DateTimeFormat('uk-UA',{day:'2-digit',month:'2-digit'}).format(d)+'</div>'+
   '<div class="jm"><b>'+(CATMAP[x.cat]?CATMAP[x.cat].icon:'📦')+' '+esc(catName(x.cat))+(x.vendor?' · '+esc(x.vendor):'')+(x.vendor?'<a class="vmap" href="'+esc(gmUrl(x))+'" target="_blank" rel="noopener">📍 карта</a>':'')+'</b><small>Netto '+eur(netOf(x))+' · USt '+x.vat+' %'+(x.vat>0&&!x.vr?' (не повертаю)':'')+(x.liters?' · '+String(x.liters).replace('.',',')+' л · '+(x.amount/x.liters).toFixed(3).replace('.',',')+' €/л':'')+(x.vigC&&x.vigTo?' · '+vflag(x.vigC)+' віньєтка до '+x.vigTo.split('-').reverse().join('.'):'')+(x.pay?' · '+esc(x.pay):'')+(x.note?' · '+esc(x.note):'')+'</small></div>'+
   '<div class="jp"><b>'+eur(x.amount)+'</b></div>'+
   '<div class="jact"><button type="button" class="jx" data-edit="'+x.id+'">✏️</button><button type="button" class="jx" data-del="'+x.id+'">✕</button></div>'+
   '<div class="jgs">'+'<button type="button" class="gsrow again" data-tbf="'+x.id+'">📎 Чек'+(x.files.length?' ('+x.files.length+')':'')+'</button>'+
   '</div></div>';
 }).join(''):'<div class="cl mute">Витрат поки немає.</div>';
 box.innerHTML='<div class="jhead" style="margin-top:0;padding-top:0;border-top:0">'+sel+'<span class="mute" style="font-size:13px">записів: '+R.length+'</span></div>'+
  '<div class="jsum"><div><b>'+eur0(br)+'</b><span>Brutto</span></div><div><b>'+eur0(ne)+'</b><span>Netto</span></div><div><b>'+eur0(br-ne)+'</b><span>Vorsteuer</span></div><div><b>'+(lit?(fuelEur/lit).toFixed(2).replace('.',','):'–')+'</b><span>€/л дизель</span></div></div>'+
  (lit?'<div class="hint" style="text-align:center">Дизель: '+Math.round(lit)+' л · '+eur0(fuelEur)+(cons?' · середня витрата '+cons:'')+'</div>':'')+
  (cats?'<div class="cats2">'+cats+'</div>':'')+
  '<div class="jlist">'+list+'</div>';
 var ms2=document.getElementById('month'); if(ms2) ms2.onchange=function(){ LOGMONTH=ms2.value; paint(); };
 box.querySelectorAll('[data-edit]').forEach(function(b){ b.onclick=function(){ var x=LOG.find(function(r){return r.id===b.getAttribute('data-edit');}); if(x) startEdit(x); }; });
 box.querySelectorAll('[data-tbf]').forEach(function(b){ b.onclick=function(){ var x=LOG.find(function(r){return r.id===b.getAttribute('data-tbf');}); if(x&&window.TB_FILES) TB_FILES(x.id,catName(x.cat)+' '+eur(x.amount)); }; });
 box.querySelectorAll('[data-del]').forEach(function(b){ b.onclick=function(){ var x=LOG.find(function(r){return r.id===b.getAttribute('data-del');}); if(x) askDelete(x); }; });
}
function modal(icon,title,body,okHtml,onOk){
 var old=document.getElementById('jmodal'); if(old) old.remove();
 var m=document.createElement('div'); m.id='jmodal'; m.className='jmodal';
 m.innerHTML='<div class="jbox" role="dialog" aria-modal="true"><div class="jicon">'+icon+'</div><h3>'+title+'</h3>'+body+'<div class="jbtns"><button type="button" class="jcancel">Скасувати</button>'+okHtml+'</div></div>';
 document.body.appendChild(m);
 function close(){ m.remove(); document.removeEventListener('keydown',key); } function key(e){ if(e.key==='Escape') close(); }
 document.addEventListener('keydown',key); m.addEventListener('click',function(e){ if(e.target===m) close(); });
 m.querySelector('.jcancel').onclick=close; m.querySelector('.jok').addEventListener('click',function(){ setTimeout(close,30); onOk(); }); m.querySelector('.jcancel').focus();
}
function askDelete(x){
 modal('🗑','Видалити цю витрату?','<p><b>'+esc(catName(x.cat))+(x.vendor?' · '+esc(x.vendor):'')+'</b><br>'+x.date.split('-').reverse().join('.')+' · '+eur(x.amount)+'</p><p class="mute" style="font-size:14px">'+(x.files.length?'Буде видалено з журналу разом із чеками.':'Буде видалено з журналу.')+' Це не можна скасувати.</p>',
  '<button type="button" class="jok">Видалити</button>',
  async function(){ try{ await (await col()).doc(x.id).delete(); }catch(e){} try{ var as=x.files.length?await claude.use('assets'):null; if(as) for(var i=0;i<x.files.length;i++) await as.delete(x.files[i].id); }catch(e){} if(x.vigC) vigReload(); }); }
var root=document.getElementById('root');
async function start(){
 root.innerHTML='<div class="wrap"><div class="foot" style="margin-top:40px">…</div></div>';
 var u=null; try{ u=(window.claude&&claude.use)?await claude.use('user'):null; }catch(e){}
 var ok=false; if(u){ try{ ok=!!(await Promise.resolve(u.isOwner&&u.isOwner())); }catch(e){} }
 if(!ok){ root.innerHTML='<div class="wrap"><div class="card" style="margin-top:40px;text-align:center">🔒 Приватна сторінка.</div></div>'; return; }
 root.innerHTML='<div class="wrap ed"><div class="homebar"><a class="homebtn" href="status.html#edit-xdb74p99pkx74x">🏠 Головна</a></div><div class="edhead"><div class="who">💶 Витрати<small>Бачиш лише ти</small></div><a href="fahrtenbuch.html">📒 Fahrtenbuch →</a></div>'+
  '<div id="tbvig"></div>'+formHTML()+'<div class="card"><h2>Витрати</h2><div id="list"></div></div>'+
  '<details class="tbhelp"><summary>ⓘ Як рахується</summary><div class="hint">Netto і Vorsteuer рахуються з суми та ставки ПДВ. Для страховки в Австрії ставка 0 % (Vorsteuer не віднімається).</div></details></div>';
 bindForm(); formCalc(); paint(); init();
}
start();
})();
