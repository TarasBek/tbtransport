/* People who open the old address in a browser go to tbtransport.online. The Android app loads its pages from this very
   address, so it must never be sent away: three independent signs of the app, and any one of them stops the redirect. */
(function () {
  try {
    if (location.hostname !== 'tarasbek.github.io' || window.top !== window) return;
    if (window.androidBridge || window.Capacitor || /; wv\)/.test(navigator.userAgent)) return;
    var page = location.pathname.split('/').pop() || 'index.html', q = new URLSearchParams(location.search), to = 'https://tbtransport.online/';
    if (page === 'status.html') { var k = q.get('s') ? 's' : q.get('u') ? 'u' : ''; if (k && !location.hash) location.replace(to + '?' + k + '=' + encodeURIComponent(q.get(k))); if (k && !location.hash) return; }
    if (page === 'join.html') { location.replace(q.get('web') ? to + 'app/join.html?web=1' + location.hash : to + 'join' + location.hash); return; }
    if (page === 'about.html') { location.replace(to); return; }
    if (page === 'privacy.html') { location.replace(to + 'privacy'); return; }
    if (page === 'reset.html' || page === 'drive.html') { location.replace(to + 'app/' + page + location.search + location.hash); return; } /* links from e-mails, back from Google */
    for (var i = 0; i < localStorage.length; i++) if (/^sb-.*-auth-token$/.test(localStorage.key(i) || '')) { location.replace(to + 'app/index.html?from=old'); return; } /* signed in here: arrive.js takes the sign-in along */
    location.replace(page === 'index.html' && !location.search ? to : to + 'app/index.html');
  } catch (e) {}
})();
