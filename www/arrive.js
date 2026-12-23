/* Moving from tarasbek.github.io to tbtransport.online/app: the first start on the new address fetches the sign-in, the
   settings and entries that were not sent yet from the old one (handoff.html), so nobody has to sign in again.
   The one-time number makes sure that only an answer to our own question is accepted: a link made by somebody else
   can't sign a person in to a foreign account. */
(function () {
  try {
    if (location.hostname !== 'tbtransport.online' || window.top !== window) return;
    var L = localStorage, has = function () { for (var i = 0; i < L.length; i++) if (/^sb-.*-auth-token$/.test(L.key(i) || '')) return true; return false; };
    var m = /^#tbh=([0-9a-f]{32})\.(.*)$/.exec(location.hash);
    if (m) {
      var n = sessionStorage.getItem('tb_hand'); sessionStorage.removeItem('tb_hand');
      history.replaceState(null, '', location.pathname);
      if (!n || n !== m[1]) return;
      L.setItem('tb_moved', '1');
      if (!m[2] || has()) return;
      var d = JSON.parse(decodeURIComponent(m[2]));
      Object.keys(d.ls || {}).forEach(function (k) { if (/^(sb-[a-z0-9]+-auth-token$|tb[_x-])/.test(k) && L.getItem(k) === null) L.setItem(k, String(d.ls[k])); });
      if (d.q && Object.keys(d.q).length) L.setItem('tb_q_in', JSON.stringify(d.q));
      return;
    }
    var app = !!window.androidBridge, old = /[?&]from=old/.test(location.search);
    if (old) history.replaceState(null, '', location.pathname);
    if (has() || L.getItem('tb_moved') || !(app || old) || navigator.onLine === false) return;
    var a = new Uint8Array(16); crypto.getRandomValues(a);
    var x = Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    sessionStorage.setItem('tb_hand', x); window.TB_LEAVING = true;
    location.replace('https://tarasbek.github.io/tbtransport/handoff.html#' + x);
  } catch (e) {}
})();
