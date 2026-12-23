/* TB Transport – settings. Fill in TOMTOM_KEY (developer.tomtom.com, free) and PUBLIC_BASE_URL (GitHub Pages address). */
window.TB_CONFIG = {
  SUPABASE_URL: 'https://uftcnjfqkazlertwsrfx.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_7qHStmnO37sMocLVY14J-g_RB2kyGyR',
  TOMTOM_KEY: '5nDDLUgfQ6FMOlLYHwna6QAKEszr0Knm',
  PUBLIC_BASE_URL: 'https://tarasbek.github.io/tbtransport', /* old address: still serves older APKs and catches links from e-mails (moved.js forwards them) */
  LINK_BASE_URL: 'https://tbtransport.online' /* nice address for links that are sent to people (repository tbtransport-links). The app itself runs on …/app */
};
/* Inside the app shell (index.html) the pages run in frames. Android lets only the main frame talk to
   the phone (camera, files, share, HTTP), so a page borrows the shell's connection. Must run before shim.js. */
(function () {
  try {
    var P = window.parent;
    if (P && P !== window && P.TB_SHELL && P.Capacitor && P.Capacitor.nativePromise) window.Capacitor = Object.create(P.Capacitor);
  } catch (e) {}
})();
