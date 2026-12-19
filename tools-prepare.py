"""Turns the Claude artifact pages into app pages (same look and code, platform calls go to shim.js)."""
import re, sys, shutil, os
SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
LINKS = [('UYa54gmm6EA1QP86XwhTec', 'status.html'), ('LrsNNCSyzLtCK4ycTxxabv', 'fahrtenbuch.html'),
         ('U2oXJHHQ5FE7CP8LzubVVd', 'ausgaben.html'), ('9FkZVQsM12KiGEogYq4GaE', 'planer.html')]
def rep(s, old, new, count=None, must=True):
    n = s.count(old)
    if must and n == 0: raise SystemExit('not found: ' + old[:80])
    if count is not None and n != count: raise SystemExit(f'expected {count}x, found {n}x: ' + old[:80])
    return s.replace(old, new)
for page in ['status', 'fahrtenbuch', 'ausgaben', 'planer']:
    s = open(os.path.join(SRC, page + '.html'), encoding='utf8').read()
    s = s.replace('<head>', '<head>\n<script src="config.js"></script>\n<script src="shim.js"></script>', 1)
    # personal defaults out: each account sets its own Google sheet
    s = re.sub(r"url:'https://script\.google\.com/macros/s/[^']+/exec',key:'[A-Za-z0-9]+'", "url:'',key:''", s)
    s = re.sub(r"(var GSET=\{url:'[^']*',key:)'[A-Za-z0-9]{10,}'", r"\1''", s)
    if page == 'status':
        s = rep(s, "var PUBLIC_DEFAULT='https://claude.ai/artifact/UYa54gmm6EA1QP86XwhTec';", "var PUBLIC_DEFAULT=(window.TB_PUBLIC_URL||'');", 1)
        s = rep(s, 'href="https://docs.google.com/spreadsheets/d/1Jze35_X9Sk53jilMMQniXnSZrIMwQPgdVOX1y6sq79I/edit"', "href=\"'+esc(window.TB_SHEET_URL||'#')+'\"", 1)
        # no sheet saved yet: the button asks for the link instead of opening the logist view ('#')
        s = rep(s, """<a class="btn jlink" href="'+esc(window.TB_SHEET_URL||'#')+'" target="_blank" rel="noopener">📊 Google-таблиця</a>""", """'+(window.TB_SHEET_URL?'<a class="btn jlink" href="'+esc(window.TB_SHEET_URL)+'" target="_blank" rel="noopener">📊 Google-таблиця</a>':'<a class="btn jlink" href="#" data-tbsheet>📊 Google-таблиця</a>')+'""", must=False)
        s = rep(s, '<div class="edhead"><div class="who">Редагування статусу<small>Логісти бачать сторінку без цього токена</small></div><a href="#">Як бачить логіст →</a></div>', '<div class="edhead"><div class="who">🚐 Мій статус<small>Тут редагуєш ти – логісти бачать готову сторінку</small></div><a href="#" class="tbx-pill">👁 Як бачить логіст</a></div>', must=False)
        s = s.replace('<script id="app">', '<script id="app" type="text/plain">', 1)
        s = s.replace('відкрий сторінку в claude.ai під своїм акаунтом', 'увійди в акаунт і перевір інтернет')
    # bottom menu: in the app the pages open in place, not in a new window
    s = rep(s, "'href=\"'+p[2]+'\" target=\"_blank\" rel=\"noopener\"'", "'href=\"'+p[2]+'\"'", 1)
    s = s.replace('[href*="claude.ai/artifact/"]', '[href*=".html"]')
    for aid, f in LINKS:
        s = s.replace('https://claude.ai/artifact/' + aid, f)
    s = re.sub(r'href="((?:status|fahrtenbuch|ausgaben|planer)\.html[^"]*)" target="_blank" rel="noopener"', r'href="\1"', s)
    # the 1.3 MB list of places: one shared file (places.txt) instead of a copy in each page; shim.js loads it
    m = re.search(r'<script id="places" type="text/plain">(.*?)</script>', s, re.S)
    if m:
        import hashlib
        txt = m.group(1)
        open(os.path.join(OUT, 'places.txt'), 'w', encoding='utf8').write(txt)
        h = hashlib.sha1(txt.encode()).hexdigest()[:10]
        s = s[:m.start()] + '<script id="places" type="text/plain" data-src="places.txt?h=' + h + '"></script>' + s[m.end():]
        s = rep(s, "function places(){ if(PL) return PL; PL=document.getElementById('places').textContent.split",
                "function places(){ if(PL) return PL; var PT=document.getElementById('places').textContent; if(!PT) return []; PL=PT.split", 1)
    if 'claude.ai/artifact/' in s: raise SystemExit(page + ': artifact link left')
    if re.search(r"AKfycb|xhvvJoyMHQvyzucKwxGK|1Jze35_X9Sk5", s): raise SystemExit(page + ': personal data left')
    open(os.path.join(OUT, page + '.html'), 'w', encoding='utf8').write(s)
    print(page, 'ok')
shutil.copy(os.path.join(SRC, 'frtoll.json'), os.path.join(OUT, 'frtoll.json'))
if not os.path.exists(os.path.join(OUT, 'index.html')): open(os.path.join(OUT, 'index.html'), 'w', encoding='utf8').write('<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=status.html#edit-xdb74p99pkx74x"><script>location.replace("status.html#edit-xdb74p99pkx74x")</script></head><body></body></html>')
