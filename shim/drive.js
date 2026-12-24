/* Google Drive of the signed-in person. The edge function "google-drive" keeps the long-lived permission and
   hands out short access tokens; files travel straight between the phone and Google. Stored ids look like "gd:<file id>". */
const API = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files';
export const isDrive = (id) => /^gd:/.test(String(id || ''));
const fid = (id) => encodeURIComponent(String(id).slice(3));
export function makeDrive(sb) {
  let tok = null, till = 0, off = 0; const folders = {};
  async function call(action) {
    const { data, error } = await sb.functions.invoke('google-drive', { body: { action } });
    if (error) throw error; if (!data || data.error) throw new Error((data && data.error) || 'google-drive'); return data;
  }
  /* null = Drive is not connected */
  async function token(force) {
    if (!force && tok && Date.now() < till) return tok;
    if (!force && Date.now() < off) return null;
    const j = await call('token'); tok = j.token || null;
    if (!tok) { off = Date.now() + 60e3; return null; }
    off = 0; till = Date.now() + ((j.expires || 3600) - 300) * 1000; return tok;
  }
  async function req(url, opt, again) {
    const t = await token(again); if (!t) throw new Error('drive_not_connected');
    const r = await fetch(url, Object.assign({}, opt, { headers: Object.assign({ Authorization: 'Bearer ' + t }, (opt && opt.headers) || {}) }));
    if (r.status === 401 && !again) return req(url, opt, true);
    if (!r.ok) { const e = new Error('Google Drive: HTTP ' + r.status); e.status = r.status; throw e; }
    return r;
  }
  const J = { 'Content-Type': 'application/json' }, FT = 'application/vnd.google-apps.folder';
  async function folder(kind, name, parent) {
    if (folders[kind]) return folders[kind];
    const q = `mimeType='${FT}' and trashed=false and appProperties has { key='tb' and value='${kind}' }`;
    const f = (await (await req(API + '?fields=files(id,name)&orderBy=createdTime&q=' + encodeURIComponent(q))).json()).files[0]
      || await (await req(API + '?fields=id', { method: 'POST', headers: J, body: JSON.stringify({ name, mimeType: FT, appProperties: { tb: kind }, parents: parent ? [parent] : undefined }) })).json();
    if (f.name === 'Belege') req(API + '/' + f.id + '?fields=id', { method: 'PATCH', headers: J, body: JSON.stringify({ name }) }).catch(() => {}); /* first version used a German name */
    return (folders[kind] = f.id);
  }
  return {
    token, call,
    reset() { tok = null; till = 0; off = 0; Object.keys(folders).forEach((k) => delete folders[k]); },
    async upload(blob, o) { try { return await this.put(blob, o); } catch (e) { if (e.status !== 404) throw e; Object.keys(folders).forEach((k) => delete folders[k]); return this.put(blob, o); } }, /* 404: the folder was deleted meanwhile */
    async put(blob, { type, name, kind, tag }) {
      const dir = await folder(kind, kind === 'cmr' ? 'CMR' : kind === 'backup' ? 'Backup' : kind === 'docs' ? 'Documents' : 'Receipts', await folder('root', 'TB Transport'));
      const b = 'tb' + Math.random().toString(36).slice(2) + Date.now().toString(36);
      const body = new Blob(['--' + b + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify({ name, parents: [dir], appProperties: { tb: tag || 'file' } }) + '\r\n--' + b + '\r\nContent-Type: ' + type + '\r\n\r\n', blob, '\r\n--' + b + '--']);
      const f = await (await req(UP + '?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body })).json();
      return { id: 'gd:' + f.id, contentType: type };
    },
    /* newest first: [{id, createdTime}] */
    async list(tag) { const q = `trashed=false and appProperties has { key='tb' and value='${tag}' }`; return (await (await req(API + '?pageSize=100&fields=files(id,createdTime)&orderBy=createdTime desc&q=' + encodeURIComponent(q))).json()).files.map((f) => ({ id: 'gd:' + f.id, at: f.createdTime })); },
    async text(id) { return (await req(API + '/' + fid(id) + '?alt=media')).text(); },
    link: (id) => 'https://drive.google.com/file/d/' + fid(id) + '/view',
    async blobUrl(id) { return URL.createObjectURL(await (await req(API + '/' + fid(id) + '?alt=media')).blob()); },
    /* to the Drive trash, so a mistake can be undone for 30 days */
    async trash(id) { try { await req(API + '/' + fid(id) + '?fields=id', { method: 'PATCH', headers: J, body: '{"trashed":true}' }); } catch (e) { if (e.status !== 404) throw e; } },
    async share(id) { await req(API + '/' + fid(id) + '/permissions?fields=id', { method: 'POST', headers: J, body: '{"role":"reader","type":"anyone"}' }); }
  };
}
