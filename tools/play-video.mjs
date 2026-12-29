/* Only for the branch play-video: drives the demo app in the emulator and records the screen. */
import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
const P = 'at.tbtransport.app';
const sh = (c) => execSync(c, { encoding: 'utf8', maxBuffer: 1e8, timeout: 60000 });
const adb = (c) => sh('adb ' + c);
const zz = (ms) => new Promise((r) => setTimeout(r, ms));
const t0 = { v: 0 }; const marks = [];
const mark = (n) => { marks.push([((Date.now() - t0.v) / 1000).toFixed(1), n]); console.log(marks.at(-1).join(' ')); };
const shot = (n) => execSync(`adb exec-out screencap -p > out/${n}.png`);
fs.mkdirSync('out', { recursive: true });
let ws, id = 0; const wait = new Map();
async function connect() {
  const pid = adb(`shell pidof ${P}`).trim();
  adb(`forward tcp:9333 localabstract:webview_devtools_remote_${pid}`);
  for (let i = 0; i < 20; i++) {
    try {
      const l = await (await fetch('http://127.0.0.1:9333/json')).json(), p = l.find((x) => x.type === 'page');
      ws = new WebSocket(p.webSocketDebuggerUrl.replace(/ws:\/\/[^/]+/, 'ws://127.0.0.1:9333'));
      await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
      ws.onmessage = (m) => { const d = JSON.parse(m.data); wait.get(d.id)?.(d); };
      return;
    } catch (e) { console.log('devtools', String(e?.message ?? e)); await zz(1500); }
  }
  throw new Error('no devtools');
}
const js = async (e) => {
  const n = ++id; ws.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression: e, returnByValue: true, awaitPromise: true } }));
  const r = await new Promise((ok) => wait.set(n, ok));
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400));
  return r.result?.result?.value;
};
/* system windows and the place of the web page on the screen */
const dump = () => { try { adb('shell uiautomator dump /sdcard/u.xml'); return adb('shell cat /sdcard/u.xml'); } catch { return ''; } };
const mid = (b) => { const [a, c, d, e] = b.match(/\d+/g).map(Number); return [(a + d) / 2, (c + e) / 2]; };
let off = [0, 0];
const tap = (x, y) => adb(`shell input swipe ${Math.round(x)} ${Math.round(y)} ${Math.round(x)} ${Math.round(y)} 90`);
async function tapWeb(sel, text) {
  for (let i = 0; i < 15; i++) {
    const r = await js(`(()=>{const e=[...document.querySelectorAll(${JSON.stringify(sel)})].filter(e=>e.innerText&&e.innerText.trim().match(new RegExp(${JSON.stringify(text)}))&&e.getClientRects().length).pop();if(!e)return null;const r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,devicePixelRatio]})()`);
    if (r) return tap(off[0] + r[0] * r[2], off[1] + r[1] * r[2]);
    await zz(700);
  }
  shot('fail'); throw new Error('not found: ' + text);
}
async function tapNative(re, tries = 8) {
  for (let i = 0; i < tries; i++) {
    const x = dump(), n = [...x.matchAll(/<node[^>]*>/g)].map((m) => m[0]).find((s) => re.test((s.match(/ text="([^"]*)"/) || [])[1] ?? ''));
    if (n) { tap(...mid(n.match(/bounds="([^"]+)"/)[1])); return true; }
    await zz(600);
  }
  console.log('no native', String(re)); return false;
}
const scrollTo = (sel) => js(`document.querySelector(${JSON.stringify(sel)})?.scrollIntoView({behavior:'smooth',block:'center'})`);

try { adb('root'); } catch {}
await zz(4000); adb('wait-for-device');
adb('shell settings put global hide_error_dialogs 1'); await zz(45000);
adb('install -r app-debug.apk'); adb('shell settings put secure location_mode 3'); adb('shell settings put system show_touches 1');
adb('emu geo fix 16.38 48.18');
adb(`shell am start -W -n ${P}/.MainActivity`); await zz(15000); await connect();
await js(`localStorage.setItem('tb_lang','en');localStorage.setItem('tb_theme','light');location.hash='#/cabinet';location.reload()`).catch(() => 0);
await zz(9000); ws.close(); await connect();
let w = null;
for (let i = 0; i < 12 && !w; i++) { w = dump().match(/class="android\.webkit\.WebView"[^>]*bounds="\[(\d+),(\d+)\]/); if (!w) { await tapNative(/^Wait$/, 1); await zz(4000); } }
if (!w) { shot('fail'); throw new Error('no web page on the screen'); }
off = [Number(w[1]), Number(w[2])]; console.log('web page at', off, await js('location.href+" "+innerWidth+"x"+innerHeight+" "+devicePixelRatio'));
await js('scrollTo(0,0)'); shot('0-start');

const rec = spawn('adb', ['shell', 'screenrecord', '--time-limit', '170', '--bit-rate', '8000000', '/sdcard/v.mp4'], { stdio: 'inherit' });
await zz(1500); t0.v = Date.now(); mark('account'); await zz(2500);
await tapWeb('a,button', '^.{0,4}\\s*Friends on the road'); mark('friends'); await zz(5000); shot('1-friends');
await scrollTo('tb-bg-card'); mark('card'); await zz(4000); shot('2-card');
await tapWeb('tb-bg-card button, tb-bg-card label, tb-bg-card [role=radio]', '^On$'); mark('ask'); await zz(4500); shot('3-ask');
await tapWeb('[role=dialog] button', '^Turn on$'); mark('permission'); await zz(2500); shot('4-perm');
await tapNative(/^While using the app$/); await zz(2500); shot('5-perm2'); await tapNative(/^Allow$/, 4); await zz(3500);
mark('after'); shot('6-after');
if (!/mCurrentFocus.*MainActivity/.test(adb('shell dumpsys window')) ) { mark('battery list'); await zz(1500); adb('shell input keyevent BACK'); await zz(2500); }
mark('on'); await zz(3500); shot('7-on');
adb('shell input keyevent HOME'); mark('home'); await zz(3000);
adb('shell cmd statusbar expand-notifications'); mark('shade'); await zz(5500); shot('8-shade');
{ const n = [...dump().matchAll(/<node[^>]*>/g)].map((m) => m[0]); fs.writeFileSync('out/shade.xml', n.join('\n'));
  const e = n.find((q) => /content-desc="Expand/.test(q)); if (e) { tap(...mid(e.match(/bounds="([^"]+)"/)[1])); await zz(3000); shot('8b'); } }
adb('shell cmd statusbar collapse'); await zz(1200); adb(`shell am start -n ${P}/.MainActivity`); mark('back in app'); await zz(3500);
await tapWeb('tb-bg-card button, tb-bg-card label, tb-bg-card [role=radio]', '^Off$'); mark('off'); await zz(3500); shot('9-off');
console.log(adb(`shell dumpsys activity services ${P}`).includes('NearbyService') ? 'SERVICE STILL RUNNING' : 'service is off');
adb('shell cmd statusbar expand-notifications'); mark('shade empty'); await zz(3500); shot('10-shade'); adb('shell cmd statusbar collapse'); await zz(1500);
adb('shell pkill -2 screenrecord'); await zz(4000); rec.kill();
adb('pull /sdcard/v.mp4 out/v.mp4'); fs.writeFileSync('out/marks.json', JSON.stringify(marks)); process.exit(0);
