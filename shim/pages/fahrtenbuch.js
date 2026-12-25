/* «fahrtenbuch» page – the script that used to sit inside www/fahrtenbuch.html; built to www/fahrtenbuch.page.js (strict mode – checked by tests/unit/source.test.mjs).
   Plain logic moves to shim/pages/logic/*.ts step by step. */
import { norm, addrVariants, logSum, gmapQ, gmapPlace, gmapRoute, short, viaClean, viaTxt, ttSplit } from './logic/trips';
(function(){
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function pad(n){return String(n).padStart(2,'0');}
function today(){var d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}

var PL=null;
function places(){ if(PL) return PL; var PT=document.getElementById('places').textContent; if(!PT) return []; PL=PT.split('\n').map(function(l){var p=l.split('|'), g=(p[2]||'').split('.');return {n:p[0],c:p[1],a:p[3]||'',g:g.length===2?[parseInt(g[0],36)/100-90,parseInt(g[1],36)/100-90]:null,k:norm(p[0]),ka:p[3]?norm(p[3]):''};}); return PL; }
var PIDX=null;
function coordOf(label){ if(!label) return null; var L=places(); if(!PIDX){ PIDX={}; for(var i=L.length-1;i>=0;i--){ var x=L[i]; if(!x.g) continue; PIDX[x.k+'|'+x.c]=x.g; PIDX[x.k]=PIDX[x.k]||x.g; if(x.ka){ PIDX[x.ka+'|'+x.c]=x.g; } } for(var j=L.length-1;j>=0;j--){ if(L[j].g) PIDX[L[j].k]=L[j].g; } }
 var m=String(label).match(/^(.*?),\s*([A-Za-z]{2})\s*$/); if(m) return PIDX[norm(m[1])+'|'+m[2].toUpperCase()]||PIDX[norm(m[1])]||null; return PIDX[norm(label)]||null; }
function hav(a,b){ var R=6371,r=Math.PI/180,dl=(b[0]-a[0])*r,dn=(b[1]-a[1])*r,x=Math.sin(dl/2)*Math.sin(dl/2)+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin(dn/2)*Math.sin(dn/2); return 2*R*Math.asin(Math.sqrt(x)); }
function nearestTo(pt){ var L=places(), best=null, bd=36; for(var i=0;i<4000&&i<L.length;i++){ var x=L[i]; if(!x.g) continue; var d=hav(pt,x.g); if(d<bd){bd=d;best=x;} } return best ? best.n+', '+best.c : ''; }
function search(q){ q=norm(q.replace(/,\s*[A-Za-z]{2}$/,'')); if(q.length<2) return []; var L=places(),pre=[],mid=[];
 for(var i=0;i<L.length&&pre.length<8;i++){var x=L[i]; if(x.k.indexOf(q)===0||(x.ka&&x.ka.indexOf(q)===0)) pre.push(x); else if(mid.length<8&&(x.k.indexOf(' '+q)>=0||x.k.indexOf(q)>0&&q.length>=4)) mid.push(x);}
 return pre.concat(mid).slice(0,8); }

/* postal code only ("1100", "A-1100", "D 80331", "00-950", "110 00") → all towns with that code (TomTom), like in the Planer */
var PZC={A:'AT',AT:'AT',D:'DE',DE:'DE',CH:'CH',I:'IT',IT:'IT',F:'FR',FR:'FR',PL:'PL',CZ:'CZ',H:'HU',HU:'HU',SK:'SK',SLO:'SI',SI:'SI',HR:'HR',B:'BE',BE:'BE',NL:'NL',L:'LU',LU:'LU',E:'ES',ES:'ES',P:'PT',PT:'PT',DK:'DK',S:'SE',SE:'SE',N:'NO',NO:'NO',FIN:'FI',FI:'FI',GB:'GB',UK:'GB',RO:'RO',BG:'BG',SRB:'RS',RS:'RS',UA:'UA',LT:'LT',LV:'LV',EST:'EE',EE:'EE',IRL:'IE',IE:'IE',GR:'GR',BIH:'BA',BA:'BA',MNE:'ME',ME:'ME',NMK:'MK',MK:'MK',AL:'AL',MD:'MD',TR:'TR',CY:'CY',LI:'LI',FL:'LI'};
function plzQ(v){ var m=String(v||'').trim().match(/^(?:([A-Za-z]{1,3})\s?[-–]?\s?)?(\d{2}-\d{3}|\d{3}\s\d{2}|\d{3,6})$/); if(!m) return null; var cc=m[1]?PZC[m[1].toUpperCase()]:''; if(m[1]&&!cc) return null; return {q:m[2],cc:cc}; }
var PCC=null; function placeCC(){ if(!PCC){ PCC={}; places().forEach(function(x){ PCC[x.c]=1; }); } return PCC; }
function canonPlace(name,cc){ var k=norm(name), L=places(); for(var i=0;i<L.length;i++){ var x=L[i]; if(x.c===cc&&(x.k===k||x.ka===k)) return x.n; } return name; }
async function plzSearch(P){ var m=null; try{ m=(window.claude&&claude.use)?await claude.use('mcp'):null; }catch(e){} if(!m) return null;
 var q={query:P.q,typeahead:true,idxSet:'Geo',limit:30}; if(P.cc) q.countries=[P.cc];
 var r=await m.callTool('TomTom Maps','tomtom-fuzzy-search',q,{cache:{staleTime:604800000,gcTime:604800000}}); var p=(r&&r.payload!==undefined)?r.payload:r; if(typeof p==='string'){ try{ p=JSON.parse(p); }catch(e){} }
 var ok=placeCC(), want=P.q.replace(/\D/g,''), seen={}, out=[];
 ((p&&p.features)||[]).forEach(function(f){ var a=(f.properties&&f.properties.address)||{}, g=f.geometry&&f.geometry.coordinates; if(!a.municipality||!a.countryCode||!ok[a.countryCode]||!g) return;
  var pc=String(a.postalCode||'').split(',')[0].trim(); if(!pc||pc.replace(/\D/g,'').indexOf(want)!==0) return;
  var n=canonPlace(a.municipality,a.countryCode), k=n+'|'+a.countryCode+'|'+pc; if(seen[k]) return; seen[k]=1;
  out.push({n:n,c:a.countryCode,a:pc+(a.municipalitySubdivision&&norm(a.municipalitySubdivision)!==norm(n)?' · '+a.municipalitySubdivision:''),pg:g}); });
 return out.slice(0,10); }
/* a whole address typed into a city field ("1100 Laaer-Berg-Straße 47 wien", "Laaer-Berg-Straße 47, Wien") → TomTom addresses */
async function addrSearch(q){ var m=null; try{ m=(window.claude&&claude.use)?await claude.use('mcp'):null; }catch(e){} if(!m) return [];
 var V=addrVariants(q), seen={}, out=[];
 for(var i=0;i<V.length&&!out.length;i++){
  var p=null; try{ p=ttPay(await m.callTool('TomTom Maps','tomtom-fuzzy-search',{query:V[i],typeahead:true,idxSet:'PAD,Addr,Str',limit:6},{cache:{staleTime:86400000,gcTime:86400000}})); }catch(e){ return out; }
  ((p&&p.features)||[]).forEach(function(f){ var a=(f.properties&&f.properties.address)||{}, g=f.geometry&&f.geometry.coordinates; if(!a.streetName||!a.municipality||!a.countryCode||!g) return;
   var st=a.streetName+(a.streetNumber?' '+a.streetNumber:''), k=st+'|'+a.postalCode+'|'+a.municipality; if(seen[k]) return; seen[k]=1;
   out.push({addr:true,n:st,c:a.countryCode,a:'📍 '+[a.postalCode,a.municipality].filter(Boolean).join(' ')+(a.streetNumber?'':' · допиши №'),city:a.municipality,st:st,num:!!a.streetNumber,pg:g}); }); }
 return out.slice(0,6); }
function attachAC(inp){
 inp.setAttribute('autocomplete','off'); var dd=null, items=[], sel=0, pzT=null, pzSeq=0, adT=null, adSeq=0;
 function close(){ if(dd){dd.remove();dd=null;} }
 function pick(x){ if(!x) return;
  if(x.addr){ close(); inp.value=x.city+', '+x.c; inp.dispatchEvent(new Event('input'));
   var j=inp.getAttribute('data-j'), vi=inp.getAttribute('data-vi'), sf=j?document.querySelector('[data-j="'+j+'A"]'):(vi!=null?document.querySelector('[data-vi="'+vi+'"][data-vk="a"]'):null);
   if(sf){ sf.value=x.st+(x.num?'':' '); sf.dispatchEvent(new Event('input')); }
   if(x.num){ if(j==='from'||j==='to') JF[j+'G']=x.pg; else if(vi!=null&&JF.via&&JF.via[vi]) JF.via[vi].g=x.pg; }
   else if(sf){ sf.focus(); try{ sf.setSelectionRange(sf.value.length,sf.value.length); }catch(e){} }
   return; }
  inp.value=x.n+', '+x.c; inp.dispatchEvent(new Event('input')); close();
  /* exact point of the postal area → TomTom km go there (only while no street address is filled in) */
  var j=inp.getAttribute('data-j'); if(x.pg&&(j==='from'||j==='to')&&typeof JF!=='undefined'&&!String(JF[j+'A']||'').trim()) JF[j+'G']=x.pg; }
 function draw(){ close(); if(!items.length) return; dd=document.createElement('div'); dd.className='ac';
  items.forEach(function(x,i){ var el=document.createElement('div'); if(i===sel) el.className='on';
   el.innerHTML='<b>'+esc(x.n)+'</b>, '+esc(x.c)+(x.a?'<span>'+esc(x.a)+'</span>':'');
   el.addEventListener('pointerdown',function(e){e.preventDefault();pick(x);}); dd.appendChild(el); });
  inp.insertAdjacentElement('afterend',dd); }
 inp.addEventListener('input',function(e){ if(!e.isTrusted) return; clearTimeout(pzT); pzSeq++; var PZ=plzQ(inp.value);
  if(PZ){ var s=pzSeq; items=[]; close(); dd=document.createElement('div'); dd.className='ac'; var w=document.createElement('div'); w.textContent='⏳ Шукаю міста з індексом '+PZ.q+'…'; dd.appendChild(w); inp.insertAdjacentElement('afterend',dd);
   pzT=setTimeout(function(){ plzSearch(PZ).then(function(r){ if(s!==pzSeq||document.activeElement!==inp) return; items=r||[]; sel=0; draw();
    if(!items.length){ dd=document.createElement('div'); dd.className='ac'; var n=document.createElement('div'); n.textContent=r===null?'Пошук за індексом недоступний – впиши назву міста.':'Нічого не знайдено за індексом '+PZ.q+'.'; dd.appendChild(n); inp.insertAdjacentElement('afterend',dd); } })
    .catch(function(){ if(s!==pzSeq) return; close(); dd=document.createElement('div'); dd.className='ac'; var n=document.createElement('div'); n.textContent='TomTom не відповів – спробуй ще раз або впиши назву міста.'; dd.appendChild(n); inp.insertAdjacentElement('afterend',dd); }); },350);
   return; }
  items=search(inp.value); if(!items.length&&window.tbAddrParse){ var P=tbAddrParse(inp.value); if(P&&P.city){ items=search(P.city).filter(function(x){ return !P.cc||x.c===P.cc; }); if(!items.length&&P.cc) items=[{n:P.city,c:P.cc,a:P.postal}]; } } sel=0; draw();
  clearTimeout(adT); var aq=inp.value.trim(), as=++adSeq;
  if(items.length<3&&aq.length>=5&&/\s/.test(aq)){ adT=setTimeout(function(){ addrSearch(aq).then(function(r){ if(as!==adSeq||document.activeElement!==inp||!r.length) return; items=items.concat(r); draw(); }); },450); } });
 inp.addEventListener('keydown',function(e){ if(!dd) return;
  if(e.key==='ArrowDown'){sel=Math.min(sel+1,items.length-1);draw();e.preventDefault();}
  else if(e.key==='ArrowUp'){sel=Math.max(sel-1,0);draw();e.preventDefault();}
  else if(e.key==='Enter'){pick(items[sel]);e.preventDefault();}
  else if(e.key==='Escape'){close();} });
 inp.addEventListener('blur',function(){ setTimeout(close,150); });
 if(window.tbHere) window.tbHere(inp,function(f){ var a=(f.properties&&f.properties.address)||{}; inp.value=(a.municipality||a.freeformAddress||'')+(a.countryCode?', '+a.countryCode:''); inp.dispatchEvent(new Event('input')); inp.dispatchEvent(new Event('change',{bubbles:true})); });
}

/* ---------- private trip journal (db: data/users/<uid>/<tripId>) ---------- */
var EDIT=null;
var LOG=null, LOGERR='', LOGSUB=false, LOGUID=null, LOGMONTH='', JF={date:'',from:'',fromA:'',to:'',toA:'',km:'',price:'',client:'',paid:false,note:'',via:[]};
async function logInit(){
 if(LOGSUB) return; LOGSUB=true;
 var db=null,u=null;
 try{ db=(window.claude&&claude.use)?await claude.use('db'):null; u=(window.claude&&claude.use)?await claude.use('user'):null; }catch(e){}
 if(!db||!u){ LOGERR='Журнал недоступний у цьому перегляді.'; logPaint(); return; }
 try{ LOGUID=await u.id(); }catch(e){}
 if(!LOGUID){ LOGERR='Журнал недоступний: не вдалося визначити акаунт.'; logPaint(); return; }
 var timer=setTimeout(function(){ if(LOG===null){ LOGERR='Журнал поки не завантажився – перевір інтернет.'; logPaint(); } },10000);
 db.collection('data/users/'+LOGUID).onSnapshot(function(snap){
  clearTimeout(timer); LOGERR='';
  snap.docs.forEach(function(dc){ if(dc.id==='logists'){ var lg=dc.data()||{}; LOGISTS=Array.isArray(lg.list)?lg.list.filter(function(x){return x&&typeof x==='string';}):[]; logistsPaint(); } });
  LOG=snap.docs.map(function(dc){ var x=dc.data()||{}; return {id:dc.id,date:x.date||'',from:x.from||'',fromA:x.fromA||'',to:x.to||'',toA:x.toA||'',km:x.km||0,price:x.price||0,client:x.client||'',paid:!!x.paid,note:x.note||'',cmrOn:!!x.cmrOn,cmr:Array.isArray(x.cmr)?x.cmr:[],via:Array.isArray(x.via)?x.via.filter(function(v){return v&&(v.c||v.a);}).map(function(v){return {c:v.c||'',a:v.a||''};}):[]}; })
   .filter(function(x){return x.date;}).sort(function(a,b){return b.date.localeCompare(a.date)||b.id.localeCompare(a.id);});
  logPaint();
 },function(e){ clearTimeout(timer); LOGERR='Помилка журналу: '+(e&&e.code||e); logPaint(); });
}
async function logCol(){ var db=await claude.use('db'); return db.collection('data/users/'+LOGUID); }
function n2(v){ return (Math.round(v*100)/100).toFixed(2).replace('.',','); }
function eur0(v){ return new Intl.NumberFormat('de-AT',{maximumFractionDigits:0}).format(Math.round(v))+' €'; }
function logRows(){ return (LOG||[]).filter(function(x){ return !LOGMONTH || x.date.slice(0,7)===LOGMONTH; }); }
var LOGISTS=[];
function logistHas(n){ n=String(n||'').trim().toLowerCase(); return LOGISTS.some(function(x){ return x.toLowerCase()===n; }); }
async function logistsSave(list){ LOGISTS=list; logistsPaint(); await (await logCol()).doc('logists').set({list:list}); }
function logistsPaint(){
 var s=document.getElementById('jlogsel'); if(!s) return;
 s.innerHTML='<option value="" selected hidden>Мої логісти</option>'+(LOGISTS.length?LOGISTS.map(function(x){ return '<option value="'+esc(x)+'">'+esc(x)+'</option>'; }).join('')+'<option value="__del">🗑 Прибрати когось зі списку…</option>':'<option value="__none" disabled>Список порожній – впиши логіста й збережи рейс</option>');
 s.onchange=async function(){ var v=s.value; s.value='';
  if(v==='__del'){ logistDel(); return; }
  if(!v||v==='__none') return;
  var el=document.querySelector('[data-j="client"]'); if(el){ el.value=v; el.dispatchEvent(new Event('input',{bubbles:true})); } JF.client=v; };
}
function logistDel(){
 var m=document.getElementById('jmsg'); if(!m) return;
 var w=document.createElement('div'); w.className='logoff';
 w.innerHTML='Кого прибрати зі списку?<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">'+LOGISTS.map(function(x,i){ return '<button type="button" class="no" data-ld="'+i+'">🗑 '+esc(x)+'</button>'; }).join('')+'<button type="button" class="no" data-ld="x">Готово</button></div>';
 m.innerHTML=''; m.appendChild(w);
 w.onclick=async function(e){ var b=e.target.closest('[data-ld]'); if(!b) return; var i=b.getAttribute('data-ld'); if(i==='x'){ w.remove(); return; }
  var n=LOGISTS[+i]; try{ await logistsSave(LOGISTS.filter(function(x){ return x!==n; })); }catch(err){} if(LOGISTS.length) logistDel(); else m.textContent='Список логістів порожній.'; };
}
function logistOffer(m,n){
 if(!n||logistHas(n)) return;
 var w=document.createElement('div'); w.className='logoff';
 w.innerHTML='Додати «<b></b>» у список логістів? Наступного разу вибереш його кнопкою ▾ біля поля.<div class="seg2" style="margin-top:8px"><button type="button" class="btn" data-lo="y" style="background:var(--ink);color:#fff">+ Додати</button><button type="button" class="no" data-lo="n">Ні</button></div>';
 w.querySelector('b').textContent=n; m.appendChild(w);
 w.onclick=async function(e){ var b=e.target.closest('[data-lo]'); if(!b) return;
  if(b.getAttribute('data-lo')==='y'){ try{ await logistsSave(LOGISTS.concat([n])); w.textContent='«'+n+'» додано в список ✓'; }catch(err){ w.textContent='Не вдалося: '+(err&&err.code||err); } }
  else w.remove(); };
}
function logCard(){
 if(!JF.date) JF.date=today();
 function li(k,label,ph,type){ return '<div><label>'+label+'</label><input data-j="'+k+'" type="'+(type||'text')+'" value="'+esc(JF[k])+'" placeholder="'+esc(ph||'')+'"'+(type==='num'?' inputmode="decimal"':'')+'></div>'; }
 return '<div class="card"><h2 id="jtitle">Новий запис</h2>'+
  '<div class="hint" style="margin:0 0 4px">Бачиш лише ти – логісти й інші люди його не бачать.</div>'+
  '<div class="g2">'+li('date','Дата','','date')+li('price','Ціна, €','350','num')+'</div>'+
  '<div class="g2">'+li('from','Звідки','Linz, AT')+li('to','Куди','München, DE')+'</div>'+
  '<div class="g2">'+li('fromA','Вулиця, № (звідки)','почни вводити вулицю')+li('toA','Вулиця, № (куди)','почни вводити вулицю')+'</div>'+
  '<div id="jviabox">'+viaHtml()+'</div>'+
  '<div class="jmaps" id="jmaps"></div>'+
  '<div class="g2">'+li('km','Км (по дорогах, TomTom)','рахується само','num')+'<div><label for=\"jlogsel\">Клієнт / логіст</label><div class="cliw"><input data-j="client" type="text" value="'+esc(JF.client)+'" placeholder="Spedition XY"><select id="jlogsel" aria-label="Мої логісти"></select></div></div>'+'</div>'+
  '<div class="hint" id="jkmst"></div>'+
  li('note','Примітка','CMR-Nr., Rechnung-Nr. …')+
  '<label class="chk"><input type="checkbox" data-j="paid"'+(JF.paid?' checked':'')+'> Оплачено</label>'+
  '<button type="button" id="jadd" class="btn" style="width:100%;margin-top:12px;background:var(--ink);color:#fff">+ Додати в журнал</button>'+
  '<div id="jeditbar" class="seg2" style="display:none;margin-top:12px"><a id="jsave" class="btn" style="background:var(--ink);color:#fff;text-decoration:none" target="_blank" rel="noopener">💾 Зберегти зміни</a><button type="button" id="jcancel" class="no">Скасувати</button></div>'+
  '<div class="msg" id="jmsg"></div>'+
  '</div><div class="card"><h2>Записи</h2><div id="logbox"></div></div>';
}
function logPaint(){
 var box=document.getElementById('logbox'); if(!box) return;
 if(LOGERR&&!LOG){ box.innerHTML='<div class="cl mute">'+esc(LOGERR)+'</div>'; return; }
 if(LOG===null){ box.innerHTML='<div class="cl mute">Завантажую журнал…</div>'; return; }
 var months={}; LOG.forEach(function(x){ months[x.date.slice(0,7)]=1; }); var ms=Object.keys(months).sort().reverse();
 var rows=logRows(), s=logSum(rows), all=logSum(LOG);
 var sel='<select id="jmonth"><option value="">Усі місяці</option>'+ms.map(function(m){ return '<option value="'+m+'"'+(m===LOGMONTH?' selected':'')+'>'+new Intl.DateTimeFormat('uk-UA',{month:'long',year:'numeric'}).format(new Date(m+'-15T12:00:00'))+'</option>'; }).join('')+'</select>';
 var sum='<div class="jsum"><div><b>'+s.n+'</b><span>рейсів</span></div><div><b>'+Math.round(s.km)+'</b><span>км</span></div><div><b>'+eur0(s.eur)+'</b><span>дохід</span></div><div><b>'+(s.km?n2(s.eur/s.km):'–')+'</b><span>€/км</span></div></div>'+
  (s.open?'<div class="verd bad" style="margin-top:8px">Не оплачено: '+eur0(s.open)+'</div>':'');
 var list=rows.length?rows.map(function(x){
   var d=new Date(x.date+'T12:00:00'), pk=x.km?n2(x.price/x.km):'–';
   return '<div class="jrow"><div class="jd">'+new Intl.DateTimeFormat('uk-UA',{day:'2-digit',month:'2-digit'}).format(d)+'</div>'+
    '<div class="jm"><b>'+esc(String(x.from).replace(/,\s*[A-Z]{2}$/,''))+(x.via&&x.via.length?' → <span class="jvia">'+esc(viaTxt(x.via))+'</span>':'')+' → '+esc(String(x.to).replace(/,\s*[A-Z]{2}$/,''))+'</b><small>'+Math.round(x.km)+' км · '+pk+' €/км'+(x.client?' · '+esc(x.client):'')+(x.note?' · '+esc(x.note):'')+'</small>'+((x.fromA||x.toA||(x.via||[]).some(function(v){return v.a;}))?'<small class="jaddr">'+esc([x.fromA||short(x.from)].concat((x.via||[]).map(function(v){return v.a||short(v.c);}),[x.toA||short(x.to)]).join(' → '))+'</small>':'')+'<div class="jmaps">'+mapsLinks(x)+'</div></div>'+
    '<div class="jp"><b>'+eur0(x.price)+'</b>'+'<button type="button" data-jpaid="'+x.id+'" class="pbtn '+(x.paid?'paid':'unpaid')+'">'+(x.paid?'✓ оплачено':'не оплачено')+'</button>'+'</div>'+
    '<div class="jact"><button type="button" class="jx" data-jedit="'+x.id+'" title="Редагувати">✏️</button><button type="button" class="jx" data-jdel="'+x.id+'">✕</button>'+
    '</div>'+
    '<div class="jgs">'+'<button type="button" class="gsrow again" data-tbf="'+x.id+'">📎 CMR'+(x.cmr.length?' ('+x.cmr.length+')':'')+'</button>'+'</div></div>';
  }).join(''):'<div class="cl mute">Записів поки немає.</div>';
 box.innerHTML='<div class="jhead" style="margin-top:0;padding-top:0;border-top:0">'+sel+'<span class="mute" style="font-size:13px">усього: '+all.n+' · '+eur0(all.eur)+'</span></div>'+sum+'<div class="jlist">'+list+'</div>'+
  '';
 var js=document.getElementById('jmonth'); if(js) js.onchange=function(){ LOGMONTH=js.value; logPaint(); };
 box.querySelectorAll('[data-jpaid]').forEach(function(b){ b.addEventListener('click',async function(){ var id=b.getAttribute('data-jpaid'), x=LOG.find(function(r){return r.id===id;}); if(!x) return; try{ await (await logCol()).doc(id).update({paid:!x.paid}); }catch(e){} }); });
 box.querySelectorAll('[data-tbf]').forEach(function(b){ b.onclick=function(){ var x=LOG.find(function(r){return r.id===b.getAttribute('data-tbf');}); if(x&&window.TB_FILES) TB_FILES(x.id,short(x.from)+' → '+short(x.to)); }; });
 box.querySelectorAll('[data-jdel]').forEach(function(b){ b.onclick=function(){ var x=LOG.find(function(r){return r.id===b.getAttribute('data-jdel');}); if(x) askDelete(x); }; });
 box.querySelectorAll('[data-jedit]').forEach(function(b){ b.onclick=function(){ var x=LOG.find(function(r){return r.id===b.getAttribute('data-jedit');}); if(!x) return; startEdit(x); }; });
}
function toast(t){ var e=document.getElementById('toast'); if(!e){ e=document.createElement('div'); e.id='toast'; e.className='toast'; document.body.appendChild(e); } e.textContent=t; e.style.opacity='1'; clearTimeout(e._t); e._t=setTimeout(function(){ e.style.opacity='0'; },3500); }
function askDelete(x){
 var old=document.getElementById('jmodal'); if(old) old.remove();
 var d=new Date(x.date+'T12:00:00');
 var m=document.createElement('div'); m.id='jmodal'; m.className='jmodal';
 m.innerHTML='<div class="jbox" role="dialog" aria-modal="true"><div class="jicon">🗑</div><h3>Видалити цей рейс?</h3>'+
  '<p><b>'+esc(short(x.from))+' → '+esc(short(x.to))+'</b><br>'+new Intl.DateTimeFormat('uk-UA',{day:'2-digit',month:'2-digit',year:'numeric'}).format(d)+' · '+eur0(x.price)+'</p>'+
  '<p class="mute" style="font-size:14px">'+((x.cmr||[]).length?'Рейс буде видалено з журналу разом зі сканами CMR.':'Рейс буде видалено з журналу.')+' Це не можна скасувати.</p>'+
  '<div class="jbtns"><button type="button" class="jcancel">Скасувати</button>'+
  '<button type="button" class="jok">Видалити</button>'+'</div></div>';
 document.body.appendChild(m);
 function close(){ m.remove(); document.removeEventListener('keydown',key); }
 function key(e){ if(e.key==='Escape') close(); }
 document.addEventListener('keydown',key);
 m.addEventListener('click',function(e){ if(e.target===m) close(); });
 m.querySelector('.jcancel').onclick=close;
 m.querySelector('.jok').addEventListener('click',async function(){ close(); try{ await (await logCol()).doc(x.id).delete(); }catch(e){} try{ var as=await claude.use('assets'); if(as) for(var i=0;i<(x.cmr||[]).length;i++){ try{ await as.delete(x.cmr[i].id); }catch(e){} } }catch(e){} });
 m.querySelector('.jcancel').focus();
}
function mapsLinks(x){ var h=[]; if(x.from||x.fromA) h.push('<a href="'+esc(gmapPlace(x.from,x.fromA))+'" target="_blank" rel="noopener">📍 Звідки</a>'); if(x.to||x.toA) h.push('<a href="'+esc(gmapPlace(x.to,x.toA))+'" target="_blank" rel="noopener">📍 Куди</a>'); if((x.from||x.fromA)&&(x.to||x.toA)) h.push('<a href="'+esc(gmapRoute(x))+'" target="_blank" rel="noopener">🗺 Маршрут</a>'); return h.join(''); }
function jmapsUpd(){ var e=document.getElementById('jmaps'); if(e) e.innerHTML=(JF.from||JF.fromA||JF.to||JF.toA)?mapsLinks(JF):''; }
/* intermediate points (e.g. empty run to the loading place): JF.via=[{c:city,a:street,g:coords}] */
function viaHtml(){ return (JF.via||[]).map(function(p,i){
  return '<div class="vrow"><div class="vhd"><span>↳ Проміжна точка '+(i+1)+'</span><button type="button" class="vx" data-vdel="'+i+'" title="Прибрати точку">✕</button></div>'+
   '<div class="g2"><div><label>Місто</label><input data-vi="'+i+'" data-vk="c" value="'+esc(p.c||'')+'" placeholder="Wels, AT"></div>'+
   '<div><label>Вулиця, №</label><input data-vi="'+i+'" data-vk="a" value="'+esc(p.a||'')+'" placeholder="почни вводити вулицю"></div></div></div>'; }).join('')+
  '<button type="button" class="vadd" id="jvadd">+ Проміжна точка (напр. завантаження)</button>'; }
var VIABIND=null;
function viaPaint(){ var box=document.getElementById('jviabox'); if(!box) return; box.innerHTML=viaHtml(); if(VIABIND) VIABIND(box); }
function setForm(){ TTSEQ++; clearTimeout(TTT); kmStatus(''); ['date','from','fromA','to','toA','km','price','client','note'].forEach(function(k){ var el=document.querySelector('[data-j="'+k+'"]'); if(el) el.value=JF[k]; }); viaPaint(); jmapsUpd(); var pc=document.querySelector('[data-j="paid"]'); if(pc) pc.checked=!!JF.paid; }
function editUpd(){ if(!EDIT) return; var a=document.getElementById('jsave'); var x={id:EDIT.id,date:JF.date,from:JF.from,to:JF.to,km:JF.km,price:num(JF.price)||'',client:JF.client,paid:JF.paid,note:JF.note,via:JF.via};
 a.href='#'; }
function startEdit(x){
 EDIT={id:x.id,orig:x}; JF={date:x.date,from:x.from,fromA:x.fromA||'',to:x.to,toA:x.toA||'',km:String(Math.round(x.km)||''),price:String(x.price).replace('.',','),client:x.client,paid:x.paid,note:x.note,via:(x.via||[]).map(function(v){return {c:v.c,a:v.a};})}; setForm();
 document.getElementById('jadd').style.display='none'; document.getElementById('jeditbar').style.display=''; document.getElementById('jtitle').textContent='✏️ Редагування запису';
 document.getElementById('jmsg').textContent=''; editUpd();
 document.getElementById('jtitle').scrollIntoView({behavior:'smooth',block:'start'});
}
function stopEdit(keepMsg){ EDIT=null; JF={date:today(),from:'',fromA:'',to:'',toA:'',km:'',price:'',client:'',paid:false,note:'',via:[]}; setForm();
 document.getElementById('jadd').style.display=''; document.getElementById('jeditbar').style.display='none'; document.getElementById('jtitle').textContent='Новий запис'; if(!keepMsg) document.getElementById('jmsg').textContent=''; }
var TTSEQ=0, TTT=null;
function ttPay(r){ var p=(r&&r.payload!==undefined)?r.payload:r; if(typeof p==='string'){ try{ p=JSON.parse(p); }catch(e){} } return p; }
async function ttGeo(m,city,addr){ var s=ttSplit(city), q=[String(addr||'').trim(),s.city].filter(Boolean).join(', '); if(!q) return null; var inp={query:q,limit:1}; if(s.cc) inp.countries=[s.cc];
 var p=ttPay(await m.callTool('TomTom Maps','tomtom-geocode',inp,{cache:{staleTime:604800000,gcTime:604800000}})); var f=p&&p.features&&p.features[0]; return (f&&f.geometry&&f.geometry.coordinates)||null; }
function ttAddrAC(inp){
 var vi=inp.getAttribute('data-vi'), side=vi!=null?null:(inp.getAttribute('data-j')==='fromA'?'from':'to'), dd=null, items=[], sel=0, tmr=null, seq=0;
 inp.setAttribute('autocomplete','off');
 function close(){ if(dd){ dd.remove(); dd=null; } }
 function cityOf(){ return vi!=null?((JF.via[vi]||{}).c||''):JF[side]; }
 function setG(g){ if(vi!=null){ if(JF.via[vi]) JF.via[vi].g=g; } else JF[side+'G']=g; }
 function line1(a){ return [a.streetName,a.streetNumber].filter(Boolean).join(' '); }
 function line2(a){ return [a.postalCode,a.municipality].filter(Boolean).join(' ')+(a.countryCode?', '+a.countryCode:''); }
 function pick(f){ if(!f) return; var a=(f.properties&&f.properties.address)||{}, isStr=!a.streetNumber&&!(f.properties&&f.properties.myPlace);
  close();
  var cf=vi!=null?document.querySelector('[data-vi="'+vi+'"][data-vk="c"]'):document.querySelector('[data-j="'+side+'"]');
  if(a.municipality&&a.countryCode&&!String(cityOf()||'').trim()&&cf){ cf.value=a.municipality+', '+a.countryCode; cf.dispatchEvent(new Event('input')); }
  inp.value=isStr?(a.streetName||'')+' ':[line1(a),[a.postalCode,a.municipality].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  inp.dispatchEvent(new Event('input'));
  if(!isStr&&f.geometry&&f.geometry.coordinates) setG(f.geometry.coordinates);
  if(f.properties&&f.properties.myPlace&&a.municipality&&a.countryCode&&cf){ cf.value=a.municipality+', '+a.countryCode; cf.dispatchEvent(new Event('input')); setG(f.geometry.coordinates); }
  if(isStr){ inp.focus(); try{ inp.setSelectionRange(inp.value.length,inp.value.length); }catch(e){} }
 }
 function draw(){ close(); if(!items.length) return; dd=document.createElement('div'); dd.className='ac';
  items.forEach(function(f,i){ var a=(f.properties&&f.properties.address)||{}, el=document.createElement('div'); if(i===sel) el.className='on';
   var b=document.createElement('b'); b.textContent=line1(a)||a.freeformAddress||''; var s=document.createElement('span'); s.textContent=line2(a)+(a.streetNumber?'':' · допиши №');
   el.appendChild(b); el.appendChild(s); el.addEventListener('pointerdown',function(e){ e.preventDefault(); pick(f); }); dd.appendChild(el); });
  inp.insertAdjacentElement('afterend',dd); }
 function here(){ if(!window.tbMyPlace) return; close(); items=[]; dd=document.createElement('div'); dd.className='ac';
  var el=document.createElement('div'); el.className='on'; var b=document.createElement('b'); b.textContent='📍 Моє місцезнаходження'; var sp=document.createElement('span'); sp.textContent='адреса по GPS телефона'; el.appendChild(b); el.appendChild(sp);
  el.addEventListener('pointerdown',function(e){ e.preventDefault(); if(el.getAttribute('data-busy')) return; el.setAttribute('data-busy','1'); b.textContent='⏳ Визначаю, де ти…';
   window.tbMyPlace().then(function(f){ pick(f); }).catch(function(er){ close(); if(typeof toast==='function') toast((er&&er.msg)||'Не вдалося визначити місце.'); }); });
  dd.appendChild(el); inp.insertAdjacentElement('afterend',dd); }
 inp.addEventListener('focus',function(){ if(inp.value.trim().length<3) here(); });
 async function run(q){ var s=++seq, m=null; try{ m=(window.claude&&claude.use)?await claude.use('mcp'):null; }catch(e){} if(!m) return;
  var c=ttSplit(cityOf()), inp2={query:c.city?q+', '+c.city:q,typeahead:true,idxSet:'PAD,Addr,Str',limit:6}; if(c.cc) inp2.countries=[c.cc];
  var p=null; try{ p=ttPay(await m.callTool('TomTom Maps','tomtom-fuzzy-search',inp2,{cache:{staleTime:86400000,gcTime:86400000}})); }catch(e){ return; }
  if(s!==seq||document.activeElement!==inp) return;
  var seen={}; items=((p&&p.features)||[]).filter(function(f){ var a=(f.properties&&f.properties.address)||{}; if(!a.streetName) return false; var k=line1(a)+'|'+line2(a); if(seen[k]) return false; seen[k]=1; return true; });
  sel=0; draw(); }
 inp.addEventListener('input',function(e){ if(!e.isTrusted) return; clearTimeout(tmr); seq++; var q=inp.value.trim(); if(q.length<3){ here(); return; } tmr=setTimeout(function(){ run(q); },350); });
 inp.addEventListener('keydown',function(e){ if(!dd) return;
  if(e.key==='ArrowDown'){ sel=Math.min(sel+1,items.length-1); draw(); e.preventDefault(); }
  else if(e.key==='ArrowUp'){ sel=Math.max(sel-1,0); draw(); e.preventDefault(); }
  else if(e.key==='Enter'){ if(items[sel]) pick(items[sel]); e.preventDefault(); }
  else if(e.key==='Escape'){ close(); } });
 inp.addEventListener('blur',function(){ setTimeout(function(){ if(!(dd&&dd.querySelector('[data-busy]'))) close(); },150); });
}
async function ttRoute(x){ var m=null; try{ m=(window.claude&&claude.use)?await claude.use('mcp'):null; }catch(e){} if(!m) throw {code:'no_mcp'};
 var pts=[{c:x.from,a:x.fromA,g:x.fromG,w:'from'}].concat((x.via||[]).filter(function(v){ return String(v.c||'').trim()||String(v.a||'').trim(); }).map(function(v,i){ return {c:v.c,a:v.a,g:v.g,w:'via',i:i+1}; }),[{c:x.to,a:x.toA,g:x.toG,w:'to'}]);
 var gs=await Promise.all(pts.map(async function(p){ var g=p.g||await ttGeo(m,p.c,p.a); if(!g&&p.a&&p.c) g=await ttGeo(m,p.c,''); return g; }));
 for(var i=0;i<gs.length;i++) if(!gs[i]) throw {code:'not_found',w:pts[i].w,i:pts[i].i};
 var legs=await Promise.all(gs.slice(1).map(async function(b,i){ var p=ttPay(await m.callTool('TomTom Maps','tomtom-routing',{locations:[gs[i],b],routeType:'fast'})); var f=p&&p.features&&p.features[0], s=f&&f.properties&&f.properties.summary;
  if(!s||!s.lengthInMeters) throw {code:'no_route'}; return {km:Math.round(s.lengthInMeters/1000),min:Math.round((s.travelTimeInSeconds||0)/60)}; }));
 return {km:legs.reduce(function(t,l){return t+l.km;},0),min:legs.reduce(function(t,l){return t+l.min;},0),legs:legs}; }
function ttErr(e){ var c=e&&e.code;
 if(c==='no_mcp'||c==='not_granted'||c==='capability_disabled'||c==='capability_removed') return 'TomTom тут недоступний – впиши км вручну.';
 if(c==='not_in_manifest'||c==='approval_required') return 'Потрібен дозвіл на TomTom – натисни «Порахувати ще раз» і дозволь.';
 if(c==='not_found') return 'TomTom не знайшов адресу «'+(e.w==='from'?'звідки':e.w==='via'?'проміжна точка '+e.i:'куди')+'» – перевір її або впиши км вручну.';
 if(c==='no_route') return 'TomTom не побудував маршрут – впиши км вручну.';
 return 'TomTom не відповів – спробуй ще раз або впиши км вручну.'; }
function kmStatus(h){ var e=document.getElementById('jkmst'); if(e) e.innerHTML=h; }
function logBind(){
 function autoKm(){ var cs=[coordOf(JF.from)].concat(viaClean(JF.via).filter(function(v){return v.c;}).map(function(v){return coordOf(v.c);}),[coordOf(JF.to)]), k=document.querySelector('[data-j="km"]'), est=0; for(var ci=1;ci<cs.length;ci++){ if(!cs[ci-1]||!cs[ci]){ est=0; break; } est+=hav(cs[ci-1],cs[ci]); } JF.kmEst=est?Math.round(est*1.25):0; JF.km=''; if(k){ k.value=''; k.placeholder=JF.kmEst?'≈'+JF.kmEst+' – рахую…':'рахується само'; }
  clearTimeout(TTT); var seq=++TTSEQ;
  if(String(JF.from||'').trim().length<3||String(JF.to||'').trim().length<3){ kmStatus(''); return; }
  kmStatus('⏳ Рахую маршрут через TomTom…');
  TTT=setTimeout(async function(){
   try{ var r=await ttRoute({from:JF.from,fromA:JF.fromA,to:JF.to,toA:JF.toA,fromG:JF.fromG,toG:JF.toG,via:JF.via}); if(seq!==TTSEQ) return;
    JF.km=String(r.km); var k2=document.querySelector('[data-j="km"]'); if(k2) k2.value=JF.km; editUpd();
    kmStatus('✓ TomTom: '+(r.legs.length>1?r.legs.map(function(l){return l.km;}).join(' + ')+' = ':'')+'<b>'+r.km+' км</b>'+(r.min?' · ~'+Math.floor(r.min/60)+' год '+(r.min%60)+' хв':'')+' (найшвидший маршрут)');
   }catch(e){ if(seq!==TTSEQ) return;
    kmStatus('<span style="color:var(--soon);font-weight:700">'+esc(ttErr(e))+'</span><br><button type="button" class="gsbtn" id="jkmre" style="margin:6px 0 0">↻ Порахувати ще раз</button>');
    var rb=document.getElementById('jkmre'); if(rb) rb.onclick=function(){ autoKm(); }; }
  },800);
 }
 logistsPaint();
 root.querySelectorAll('[data-j]').forEach(function(el){ var k=el.getAttribute('data-j');
  el.addEventListener(k==='paid'?'change':'input',function(){ JF[k]= k==='paid'?el.checked:el.value; if(k==='from'||k==='to'||k==='fromA'||k==='toA'){ JF[(k==='from'||k==='fromA')?'fromG':'toG']=null; autoKm(); jmapsUpd(); } if(k==='km'){ TTSEQ++; clearTimeout(TTT); kmStatus(el.value?'✎ Вписано вручну':''); } editUpd(); }); });
 root.querySelectorAll('[data-j="from"],[data-j="to"]').forEach(attachAC);
 root.querySelectorAll('[data-j="fromA"],[data-j="toA"]').forEach(ttAddrAC);
 VIABIND=function(box){
  box.querySelectorAll('[data-vi]').forEach(function(el){ var i=+el.getAttribute('data-vi'), k=el.getAttribute('data-vk');
   el.addEventListener('input',function(){ if(!JF.via[i]) return; JF.via[i][k]=el.value; JF.via[i].g=null; autoKm(); jmapsUpd(); editUpd(); });
   if(k==='c') attachAC(el); else ttAddrAC(el); });
  box.querySelectorAll('[data-vdel]').forEach(function(b){ b.onclick=function(){ JF.via.splice(+b.getAttribute('data-vdel'),1); viaPaint(); autoKm(); jmapsUpd(); editUpd(); }; });
  var ad=document.getElementById('jvadd'); if(ad) ad.onclick=function(){ if(!JF.via) JF.via=[]; if(JF.via.length>=5) return; JF.via.push({c:'',a:''}); viaPaint(); var f=box.querySelector('[data-vi="'+(JF.via.length-1)+'"][data-vk="c"]'); if(f) f.focus(); };
 };
 viaPaint();
 document.getElementById('jadd').onclick=async function(){
  var m=document.getElementById('jmsg'), btn=this, price=num(JF.price), km=num(JF.km)||JF.kmEst||null;
  if(!JF.date||!JF.from||!JF.to){ m.textContent='Заповни дату, звідки і куди.'; return; }
  if(price===null){ m.textContent='Впиши ціну.'; return; }
  if(!LOGUID){ m.textContent=LOGERR||'Журнал ще завантажується…'; return; }
  btn.disabled=true; m.textContent='Зберігаю…';
  try{ var nid='t'+Date.now().toString(36); await (await logCol()).doc(nid).set({date:JF.date,from:JF.from,fromA:(JF.fromA||'').trim(),to:JF.to,toA:(JF.toA||'').trim(),km:km||0,price:price,client:JF.client||'',paid:!!JF.paid,note:JF.note||'',via:viaClean(JF.via),created:new Date().toISOString()});
   var newCl=(JF.client||'').trim(); m.textContent='Додано в журнал ✓';
   logistOffer(m,newCl); JF={date:today(),from:'',fromA:'',to:'',toA:'',km:'',price:'',client:'',paid:false,note:'',via:[]};
   ['date','from','fromA','to','toA','km','price','client','note'].forEach(function(k){ var el=document.querySelector('[data-j="'+k+'"]'); if(el) el.value=JF[k]; }); viaPaint(); jmapsUpd(); var pc=document.querySelector('[data-j="paid"]'); if(pc) pc.checked=false; var k0=document.querySelector('[data-j="km"]'); if(k0) k0.placeholder='рахується само'; TTSEQ++; clearTimeout(TTT); kmStatus('');
  }catch(e){ m.textContent='Не вдалося зберегти: '+(e&&e.code||e); }
  btn.disabled=false;
 };
 document.getElementById('jcancel').onclick=function(){ stopEdit(); };
 document.getElementById('jsave').addEventListener('click',async function(ev){
  var m=document.getElementById('jmsg'), price=num(JF.price);
  if(!EDIT){ ev.preventDefault(); return; }
  if(!JF.date||!JF.from||!JF.to||price===null){ ev.preventDefault(); m.textContent='Заповни дату, звідки, куди і ціну.'; return; }
  ev.preventDefault();
  
  try{ await (await logCol()).doc(EDIT.id).update({date:JF.date,from:JF.from,fromA:(JF.fromA||'').trim(),to:JF.to,toA:(JF.toA||'').trim(),km:num(JF.km)||JF.kmEst||0,price:price,client:JF.client||'',paid:!!JF.paid,note:JF.note||'',via:viaClean(JF.via)});
   m.textContent='Збережено ✓'; stopEdit(true); }catch(e){ m.textContent='Не вдалося зберегти: '+(e&&e.code||e); }
 });
 logPaint(); logInit();
}

function num(v){ v=parseFloat(String(v||'').replace(',','.')); return isNaN(v)?null:v; }
var root=document.getElementById('root');
async function start(){
 root.innerHTML='<div class="wrap"><div class="foot" style="margin-top:40px">…</div></div>';
 var u=null; try{ u=(window.claude&&claude.use)?await claude.use('user'):null; }catch(e){}
 var ok=false; if(u){ try{ ok=!!(await Promise.resolve(u.isOwner&&u.isOwner())); }catch(e){} }
 if(!ok){ root.innerHTML='<div class="wrap"><div class="card" style="margin-top:40px;text-align:center">🔒 Приватна сторінка.</div></div>'; return; }
 root.innerHTML='<div class="wrap ed"><div class="homebar"><a class="homebtn" href="status.html#edit-xdb74p99pkx74x">🏠 Головна</a></div><div class="edhead"><div class="who">📒 Журнал поїздок<small>Бачиш лише ти</small></div><span style="display:flex;flex-direction:column;align-items:flex-end;gap:4px"><a href="ausgaben.html">💶 Витрати →</a><a href="status.html">Сторінка статусу →</a></span></div>'+logCard()+
  '<details class="tbhelp"><summary>ⓘ Як рахується</summary><div class="hint">Рахується тільки в один бік. Км рахує TomTom по дорогах від адреси до адреси (найшвидший маршрут) – з усіма проміжними точками, наприклад доїздом до місця завантаження. Можна звірити через «🗺 Маршрут» і змінити вручну.</div></details></div>';
 logBind();
}
start();

})();
