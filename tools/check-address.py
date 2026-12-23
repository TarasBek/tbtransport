# Emulator only: looks into the app's web page through the debugging port.
import json, subprocess, time, urllib.request, sys
import websocket
P = 'at.tbtransport.app'; NEW = 'https://tbtransport.online/app/'; OLD = 'https://tarasbek.github.io/tbtransport/'
KEY = 'sb-uftcnjfqkazlertwsrfx-auth-token'; bad = 0
def sh(c): return subprocess.run(c, shell=True, capture_output=True, text=True, timeout=60).stdout.strip()
def ok(n, v, note=''):
    global bad
    print(('PASS ' if v else 'FAIL ') + n, note, flush=True); bad |= not v
def start(): sh('adb shell am force-stop ' + P); time.sleep(2); sh(f'adb shell am start -n {P}/.MainActivity'); time.sleep(20)
def page():
    for _ in range(10):
        pid = sh('adb shell pidof ' + P); sh(f'adb forward tcp:9333 localabstract:webview_devtools_remote_{pid}')
        try:
            L = [x for x in json.load(urllib.request.urlopen('http://127.0.0.1:9333/json', timeout=5)) if x['type'] == 'page' and x['url'].startswith('http')]
            if L: return L[0]
        except Exception as e: print('  waiting', e)
        time.sleep(4)
    return {'url': '', 'webSocketDebuggerUrl': ''}
def js(code):
    ws = websocket.create_connection(page()['webSocketDebuggerUrl'], timeout=20, suppress_origin=True)
    ws.send(json.dumps({'id': 1, 'method': 'Runtime.evaluate', 'params': {'expression': code, 'returnByValue': True}}))
    while True:
        m = json.loads(ws.recv())
        if m.get('id') == 1: ws.close(); return m['result']['result'].get('value')
def go(u): js(f"location.href={u!r};0"); time.sleep(6)
time.sleep(8)
u = page()['url']; ok('app opens on the new address', u.startswith(NEW), u)
ok('phone functions are available there', js("!!(window.androidBridge&&window.Capacitor&&Capacitor.isNativePlatform())"))
ok('asked the old address once', js("localStorage.getItem('tb_moved')") == '1')
ok('a person without an account sees the sign-in', js("[...document.querySelectorAll('iframe')].some(f=>f.contentDocument&&f.contentDocument.querySelector('#tbx-e'))"))
go(OLD + '404.html'); u = page()['url']; ok('old address opens inside the app', u.startswith(OLD), u)
s = json.dumps({'access_token': 'a.eyJzdWIiOiJ4In0.c', 'refresh_token': 'none', 'token_type': 'bearer', 'expires_in': 999999, 'expires_at': int(time.time()) + 999999, 'user': {'id': '11111111-1111-1111-1111-111111111111', 'email': 'test@example.com', 'aud': 'authenticated'}})
js(f"localStorage.setItem({KEY!r},{s!r});localStorage.setItem('tb_lang','de');0")
go(NEW + '404.html'); js("localStorage.clear();0"); time.sleep(2); start()
u = page()['url']; ok('after the update: new address', u.startswith(NEW), u)
ok('sign-in came along', js(f"(localStorage.getItem({KEY!r})||'').includes('test@example.com')"))
ok('settings came along', js("localStorage.getItem('tb_lang')") == 'de')
ok('no sign-in screen', js("document.querySelectorAll('iframe').length>0&&![...document.querySelectorAll('iframe')].some(f=>f.contentDocument&&f.contentDocument.querySelector('#tbx-e'))"))
sys.exit(1 if bad else 0)
