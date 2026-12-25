const fs=require('fs'),acorn=require('acorn'),walk=require('acorn-walk');
const CYR=/[А-ЯҐЄІЇа-яґєії]/;
const keys=new Map();
function add(raw,src){
  if(!raw||!CYR.test(raw)) return;
  raw=raw.replace(/\b(?:placeholder|title|aria-label|alt|value)="([^"]*)"/g,(_,v)=>{ if(v!==raw) add(v,src); return ' '; });
  raw=raw.replace(/[\w-]+="[^"]*"/g,' ').replace(/^[^<>]*">/,' ').replace(/^\s*"\s*/,' ');
  // split on html tags and entities-ish
  raw.replace(/<[^>]*$/,"").split(/<[^>]*>|\n/).forEach(p=>{
    if(!CYR.test(p)) return;
    // core: from first letter/digit to last letter/digit or closing punct
    const m=p.match(/[A-Za-zÀ-ž0-9А-ЯҐЄІЇа-яґєії«"(„][\s\S]*[A-Za-zÀ-ž0-9А-ЯҐЄІЇа-яґєії.!?…)»"%]/);
    let k=(m?m[0]:p).trim(); if(!CYR.test(k)) return;
    if(!keys.has(k)) keys.set(k,new Set()); keys.get(k).add(src);
  });
}
function js(code,src){
  let ast; try{ ast=acorn.parse(code,{ecmaVersion:'latest',sourceType:'module',allowHashBang:true}); }catch(e){ try{ ast=acorn.parse(code,{ecmaVersion:'latest',sourceType:'script'}); }catch(e2){ console.error('PARSE FAIL',src,e2.message); return; } }
  walk.full(ast,n=>{ if(n.type==='Literal'&&typeof n.value==='string') add(n.value,src); if(n.type==='TemplateElement') add(n.value.cooked||n.value.raw,src); });
}
function html(f){
  const s=fs.readFileSync(f,'utf8'), src=f.split('/').pop();
  // scripts
  const re=/<script(\b[^>]*)>([\s\S]*?)<\/script>/g; let m, rest=s;
  while((m=re.exec(s))){ if(/id="places"/.test(m[1])||/src=/.test(m[1])||/application\/json/.test(m[1])) continue; js(m[2],src); }
  rest=s.replace(re,'').replace(/<style[\s\S]*?<\/style>/g,'').replace(/<!--[\s\S]*?-->/g,'');
  // attributes
  rest.replace(/\b(?:placeholder|title|aria-label|alt|value|content)="([^"]*)"/g,(_,v)=>{add(v,src);});
  rest.replace(/>([^<]+)</g,(_,t)=>{add(t,src);});
}
['status','fahrtenbuch','ausgaben','planer','reset','index','offline','404'].forEach(p=>{ const f=__dirname+'/../www/'+p+'.html'; if(fs.existsSync(f)) html(f); });
/* page scripts moved out of the html files */
fs.readdirSync(__dirname+'/../shim/pages').filter(f=>f.endsWith('.js')).forEach(f=>js(fs.readFileSync(__dirname+'/../shim/pages/'+f,'utf8'),'page'));
/* the app's own code: index, market and every module folder (JavaScript or TypeScript) */
const SHIM=__dirname+'/../shim', walkTs=(d)=>fs.existsSync(d)?fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walkTs(d+'/'+e.name):/\.(js|ts|tsx)$/.test(e.name)?[d+'/'+e.name]:[]):[];
[SHIM+'/index.js',SHIM+'/market.js'].concat(...['app','market','ui','pages/logic'].map(x=>walkTs(SHIM+'/'+x))).forEach(f=>{let c=fs.readFileSync(f,'utf8'); if(/\.tsx?$/.test(f)) c=require('esbuild').transformSync(c,{loader:f.endsWith('x')?'tsx':'ts',format:'esm'}).code; js(c,'shim');});
const arr=[...keys.keys()].sort((a,b)=>a.localeCompare(b,'uk'));
// strings that are not yet in the English dictionary
const en=JSON.parse(fs.readFileSync(__dirname+'/../www/i18n/en.json','utf8'));
const miss=arr.filter(k=>en[k]===undefined);
const OK=new Set(['Українська', '"Як бачить логіст" as a small button, not an underlined link']); /* names a language in its own words */
const real=miss.filter(k=>!OK.has(k)&&/[а-яіїєґ]/i.test(k));
console.log('strings',arr.length,'missing in i18n/en.json:',real.length); real.forEach(k=>console.log('  '+k));
if(process.argv.includes('--check')&&real.length) process.exit(1);
