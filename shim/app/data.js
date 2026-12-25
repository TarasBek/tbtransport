/* data – cut out of shim/index.js; shared names come in through the imports below */
import { PAGE, USER, sb } from './core.js';
import { tbxToast } from './dialogs.js';

/* ---------------- offline: copies on the phone + a queue of changes made without internet ----------------
   Everything the pages show is also kept in IndexedDB. A change made without connection is saved there,
   shown at once, and sent to the cloud as soon as the connection is back (all tabs share one queue). */
const OFF = (() => {
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('tb-offline', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction('kv', mode); const st = t.objectStore('kv'); const out = fn(st); t.oncomplete = () => res(out && out.result); t.onerror = () => rej(t.error); }); };
  const get = (k) => tx('readonly', (s) => s.get(k)).catch(() => undefined);
  const set = (k, v) => tx('readwrite', (s) => s.put(v, k)).catch(() => {});
  const lock = (fn) => (navigator.locks && navigator.locks.request ? navigator.locks.request('tb-queue', fn) : fn());
  const key = (k) => 'u:' + (USER ? USER.id : '-') + ':' + k;
  return {
    get: (k) => get(key(k)), set: (k, v) => set(key(k), v),
    async queue() { return (await get(key('queue'))) || []; },
    async push(op) { await lock(async () => { const q = (await get(key('queue'))) || []; q.push(Object.assign({ at: Date.now() }, op)); await set(key('queue'), q); }); },
    async take(fn) { return lock(async () => { const q = (await get(key('queue'))) || []; if (!q.length) return 0; const left = await fn(q); await set(key('queue'), left); return q.length - left.length; }); }
  };
})();
const isNetErr = (e) => navigator.onLine === false || /failed to fetch|networkerror|network request failed|load failed|fetch failed|timeout|aborted|err_internet|err_name_not_resolved/i.test(String((e && (e.message || e.code || e.details)) || e || ''));
let QTOAST = 0;
function queuedToast() { if (Date.now() - QTOAST > 20000) { QTOAST = Date.now(); tbxToast('📴 Без інтернету – збережено на телефоні, відправлю, коли з\'явиться зв\'язок', 5000); } }
/* apply waiting changes of one page on top of what the cloud returned, so nothing "disappears" before it is sent */
async function withPending(ns, rows) {
  const q = await OFF.queue(); if (!q.length) return rows;
  const m = new Map(rows.map((r) => [r.id, r.data]));
  q.forEach((op) => { if (op.ns !== ns) return; if (op.t === 'del') m.delete(op.id); else if (op.t === 'put') m.set(op.id, op.data); });
  return Array.from(m, ([id, data]) => ({ id, data }));
}
/* entries that were waiting on the old address (arrive.js) join this phone's queue */
async function queueArrived() {
  const j = localStorage.getItem('tb_q_in'); if (!j) return; localStorage.removeItem('tb_q_in');
  for (const op of (JSON.parse(j)[USER.id] || [])) if (op && /^(put|del|status)$/.test(op.t)) await OFF.push(op);
  setTimeout(flushQueue, 1500);
}
async function flushQueue() {
  if (!USER || navigator.onLine === false) return;
  let sent = 0;
  try {
    await sb.auth.getSession(); /* refreshes the sign-in if it ran out while offline */
    sent = await OFF.take(async (q) => {
      for (let i = 0; i < q.length; i++) {
        const op = q[i]; let error = null;
        if (op.t === 'put') ({ error } = await sb.from('docs').upsert({ user_id: USER.id, ns: op.ns, id: op.id, data: op.data, updated_at: new Date(op.at).toISOString() }));
        else if (op.t === 'del') ({ error } = await sb.from('docs').delete().eq('ns', op.ns).eq('id', op.id).eq('user_id', USER.id));
        else if (op.t === 'status') ({ error } = await sb.from('status').upsert({ user_id: USER.id, state: op.state, updated_at: new Date(op.at).toISOString() }));
        if (error) { if (isNetErr(error)) return q.slice(i); console.error('queue op dropped', op, error); }
      }
      return [];
    });
  } catch (e) { return; }
  if (sent > 0) { tbxToast('✅ Зв\'язок є – збережене без інтернету відправлено (' + sent + ')', 3500); (window.tbRefresh || []).forEach((f) => { try { f(); } catch (e) {} }); }
}
window.addEventListener('online', () => setTimeout(flushQueue, 1500));
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(flushQueue, 800); });
setInterval(flushQueue, 45e3);

/* ---------------- db: the pages' Firestore-like collection API ----------------
   The list is loaded once; after that only changes travel (own saves are applied locally,
   other phones' changes come through Supabase realtime). A full reload happens only after a long pause. */
const COLS = {}; /* one shared list per page, however often the page asks for it */
function makeDb() {
  function collection() { return COLS[PAGE] || (COLS[PAGE] = makeCollection()); }
  function makeCollection() {
    const ns = PAGE;
    const listeners = new Set();
    let rows = null;               /* Map id -> data, what the page sees */
    let channel = null, timer = null, loadedAt = 0, hiddenAt = 0;
    const cacheKey = 'ns:' + ns;
    const snap = () => { const list = Array.from(rows || new Map(), ([id, data]) => ({ id, data })); return { docs: list.map((r) => ({ id: r.id, exists: true, data: () => r.data })), size: list.length, empty: !list.length }; };
    const notify = () => { const s = snap(); listeners.forEach((l) => { try { l.cb(s); } catch (e) { console.error(e); } }); };
    const saveCache = () => OFF.set(cacheKey, Array.from(rows || new Map(), ([id, data]) => ({ id, data })));
    async function fetchAll() {
      const out = []; let from = 0;
      for (;;) {
        const { data, error } = await sb.from('docs').select('id,data').eq('ns', ns).range(from, from + 999);
        if (error) throw { code: error.code || error.message, message: error.message };
        out.push(...data); if (data.length < 1000) break; from += 1000;
      }
      return out;
    }
    /* full load from the cloud; without internet – the copy on the phone */
    async function load() {
      try {
        const list = await withPending(ns, await fetchAll());
        rows = new Map(list.map((r) => [r.id, r.data])); loadedAt = Date.now(); saveCache();
      } catch (e) {
        if (!isNetErr(e) && rows) throw e;
        const cached = await OFF.get(cacheKey);
        if (!cached && !rows) throw e;
        if (cached) rows = new Map((await withPending(ns, cached)).map((r) => [r.id, r.data]));
      }
      return rows;
    }
    async function emit() { try { await load(); } catch (e) { listeners.forEach((l) => l.err && l.err(e)); return; } notify(); }
    const later = () => { clearTimeout(timer); timer = setTimeout(emit, 250); };
    (window.tbRefresh = window.tbRefresh || []).push(() => { if (listeners.size) later(); });
    const ensure = async () => rows || load();
    async function put(id, d) {
      d = JSON.parse(JSON.stringify(d));
      if (await ensure().then(() => true, () => false)) { rows.set(id, d); saveCache(); notify(); }
      const { error } = await sb.from('docs').upsert({ user_id: USER.id, ns, id, data: d, updated_at: new Date().toISOString() });
      if (error) { if (isNetErr(error)) { await OFF.push({ t: 'put', ns, id, data: d }); queuedToast(); return; } throw { code: error.message }; }
    }
    function doc(id) {
      id = id || ('d' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
      return {
        id,
        async get() {
          try {
            const { data, error } = await sb.from('docs').select('data').eq('ns', ns).eq('id', id).maybeSingle();
            if (error) throw error;
            const pend = (await withPending(ns, data ? [{ id, data: data.data }] : [])).find((r) => r.id === id);
            return { id, exists: !!pend, data: () => (pend ? pend.data : undefined) };
          } catch (e) {
            if (!isNetErr(e)) throw e;
            const m = await ensure(); const v = m.get(id);
            return { id, exists: v !== undefined, data: () => v };
          }
        },
        async set(obj, opt) {
          let d = obj;
          if (opt && opt.merge) { const cur = await this.get(); d = Object.assign({}, cur.data() || {}, obj); }
          await put(id, d);
        },
        async update(patch) {
          const cur = await this.get(); if (!cur.exists) throw { code: 'not_found' };
          const d = JSON.parse(JSON.stringify(cur.data()));
          Object.keys(patch).forEach((k) => {
            if (k.indexOf('.') < 0) { d[k] = patch[k]; return; }
            const ps = k.split('.'); let o = d; for (let i = 0; i < ps.length - 1; i++) { o[ps[i]] = Object.assign({}, o[ps[i]] || {}); o = o[ps[i]]; } o[ps[ps.length - 1]] = patch[k];
          });
          await put(id, d);
        },
        async delete() {
          if (await ensure().then(() => true, () => false)) { rows.delete(id); saveCache(); notify(); }
          const { error } = await sb.from('docs').delete().eq('ns', ns).eq('id', id).eq('user_id', USER.id);
          if (error) { if (isNetErr(error)) { await OFF.push({ t: 'del', ns, id }); queuedToast(); return; } throw { code: error.message }; }
        }
      };
    }
    /* a change from another phone (or another tab): apply just that row */
    function onRealtime(p) {
      const r = p.new && p.new.ns ? p.new : p.old;
      if (!r || r.ns !== ns || !rows) { if (!rows) later(); return; }
      if (p.eventType === 'DELETE') rows.delete(r.id); else rows.set(r.id, p.new.data);
      saveCache(); clearTimeout(timer); timer = setTimeout(notify, 120);
    }
    return {
      doc,
      async add(obj) { const d = doc(); await d.set(obj); return d; },
      async get() { await load(); return snap(); },
      onSnapshot(cb, err) {
        const l = { cb, err }; listeners.add(l);
        if (rows) { setTimeout(() => { try { cb(snap()); } catch (e) { console.error(e); } }, 0); if (Date.now() - loadedAt > 10 * 60e3) later(); }
        else emit();
        if (!channel) {
          channel = sb.channel('docs-' + ns + '-' + Math.random().toString(36).slice(2))
            .on('postgres_changes', { event: '*', schema: 'public', table: 'docs', filter: 'user_id=eq.' + USER.id }, onRealtime)
            .subscribe((s) => { if (s === 'SUBSCRIBED' && loadedAt && Date.now() - loadedAt > 5e3) later(); /* reconnected: catch up once */ });
          document.addEventListener('visibilitychange', () => {
            if (document.hidden) { hiddenAt = Date.now(); return; }
            if (hiddenAt && Date.now() - hiddenAt > 2 * 60e3) later(); /* back after a long pause: one full check */
          });
        }
        return () => { listeners.delete(l); };
      }
    };
  }
  return { collection };
}

export { OFF, flushQueue, isNetErr, makeDb, queueArrived, queuedToast, withPending };
