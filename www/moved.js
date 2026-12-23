/* People who open the old address in a browser go to tbtransport.online. The Android app loads its pages from this very
   address, so it must never be sent away: three independent signs of the app, and any one of them stops the redirect. */
(function () {
  try {
    if (location.hostname !== 'tarasbek.github.io' || window.top !== window) return;
    if (window.androidBridge || window.Capacitor || /; wv\)/.test(navigator.userAgent)) return;
    var page = location.pathname.split('/').pop() || 'index.html', q = new URLSearchParams(location.search), to = 'https://tbtransport.online/';
    if (page === 'status.html') { var k = q.get('s') ? 's' : q.get('u') ? 'u' : ''; if (!k || location.hash) return; location.replace(to + '?' + k + '=' + encodeURIComponent(q.get(k))); return; }
    if (page === 'join.html') { if (!q.get('web')) location.replace(to + 'join' + location.hash); return; }
    if (page === 'about.html') { location.replace(to); return; }
    if (page === 'privacy.html') { location.replace(to + 'privacy'); return; }
    if (page !== 'index.html' || location.search || location.hash) return; /* ?app=1: the app in the browser, chosen on purpose; #…: links from e-mails */
    if (localStorage.getItem('tb_join')) return;
    for (var i = 0; i < localStorage.length; i++) if (/^sb-.*-auth-token$/.test(localStorage.key(i) || '')) return; /* signed in here */
    location.replace(to);
  } catch (e) {}
})();
