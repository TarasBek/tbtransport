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
    if (page !== 'index.html' || location.hash) return;
    /* back from Google (or an e-mail link): index.html has just taken the sign-in out of the address. It goes along to the new
       address, after «#», which browsers never send to a server; without it people landed on the sign-in page again */
    var signIn = sessionStorage.getItem('tb_oauth');
    if (signIn) { sessionStorage.removeItem('tb_oauth'); location.replace(to + 'app/index.html' + signIn); return; }
    var app = to + 'app/index.html?from=old'; /* the app in the browser: tbtransport.online/app, which takes the sign-in along (arrive.js ↔ handoff.html) */
    if (/(^|[?&])app=1/.test(location.search)) { location.replace(app); return; }
    if (location.search) return;
    for (var i = 0; i < localStorage.length; i++) if (/^sb-.*-auth-token$/.test(localStorage.key(i) || '')) { location.replace(app); return; } /* signed in here */
    if (localStorage.getItem('tb_join')) return;
    location.replace(to);
  } catch (e) {}
})();
