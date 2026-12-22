// TB Transport – connects a user's own Google Drive (permission drive.file: only files this app created).
// Supabase → Edge Functions → new function "google-drive", paste this file, switch "Verify JWT" OFF
// (Google's redirect has no Supabase login; every other call is checked here).
// Secrets: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET. Needs supabase/google-drive.sql.
import { createClient } from 'npm:@supabase/supabase-js@2';

const APP = 'https://tarasbek.github.io/tbtransport/drive.html';
const SCOPE = 'https://www.googleapis.com/auth/drive.file';
function serviceKey(): string {
  const own = Deno.env.get('TB_SERVICE_KEY'); if (own) return own;
  try { const j = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'); const k = j.default || (Object.values(j)[0] as string); if (k) return k; } catch { /* not set */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
}
const BASE = Deno.env.get('SUPABASE_URL')!;
const sb = createClient(BASE, serviceKey(), { auth: { persistSession: false } });
const ID = Deno.env.get('GOOGLE_CLIENT_ID') || '', SECRET = Deno.env.get('GOOGLE_CLIENT_SECRET') || '';
const REDIRECT = BASE + '/functions/v1/google-drive';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const back = (r: string) => new Response(null, { status: 302, headers: { Location: APP + '#' + r } });
const google = (path: string, p: Record<string, string>) => fetch('https://oauth2.googleapis.com/' + path, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(p) });
const fresh = () => new Date(Date.now() - 10 * 60e3).toISOString();
const must = <T extends { error: { message: string } | null }>(r: T): T => { if (r.error) throw new Error(r.error.message); return r; };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    if (req.method === 'GET') { // Google sends the person back here
      const q = new URL(req.url).searchParams, state = q.get('state') || '', code = q.get('code') || '';
      if (!state) return back('error');
      // one use only: the row is deleted as it is read
      const { data: st } = must(await sb.from('google_drive_states').delete().eq('state', state).gt('created_at', fresh()).select('user_id').maybeSingle());
      if (!st) return back('expired');
      if (!code) return back('denied');
      const r = await google('token', { code, client_id: ID, client_secret: SECRET, redirect_uri: REDIRECT, grant_type: 'authorization_code' });
      const t = await r.json();
      if (!r.ok || !t.refresh_token) { console.error('code exchange failed', t.error, t.error_description); return back('error'); }
      if (!String(t.scope || '').split(' ').includes(SCOPE)) return back('denied'); // the Drive box was left unticked
      must(await sb.from('google_drive').upsert({ user_id: st.user_id, refresh_token: t.refresh_token, updated_at: new Date().toISOString() }));
      return back('done');
    }
    if (req.method !== 'POST') return json({ error: 'method' }, 405);
    const b = await req.json().catch(() => ({}));

    // drive.html asks which account this link belongs to, so nobody connects their Drive to a stranger's account
    if (b.action === 'start') {
      const { data: st } = must(await sb.from('google_drive_states').select('user_id').eq('state', String(b.state || '')).gt('created_at', fresh()).maybeSingle());
      if (!st) return json({ error: 'expired' });
      const { data: u } = await sb.auth.admin.getUserById(st.user_id);
      const url = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: ID, redirect_uri: REDIRECT, response_type: 'code', scope: SCOPE, access_type: 'offline', prompt: 'consent', state: String(b.state) });
      return json({ email: u?.user?.email || '', url });
    }

    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer /i, '');
    const { data: me } = await sb.auth.getUser(jwt);
    const uid = me?.user?.id; if (!uid) return json({ error: 'not_signed_in' }, 401);
    if (!ID || !SECRET) return json({ configured: false, connected: false });

    if (b.action === 'connect') {
      must(await sb.from('google_drive_states').delete().or('user_id.eq.' + uid + ',created_at.lt.' + fresh()));
      const state = Array.from(crypto.getRandomValues(new Uint8Array(32)), (x) => x.toString(16).padStart(2, '0')).join('');
      must(await sb.from('google_drive_states').insert({ state, user_id: uid }));
      return json({ url: APP + '#s=' + state });
    }
    const { data: row } = must(await sb.from('google_drive').select('refresh_token').eq('user_id', uid).maybeSingle());
    if (b.action === 'status') return json({ configured: true, connected: !!row });
    if (b.action === 'token') {
      if (!row) return json({ configured: true, connected: false });
      const r = await google('token', { refresh_token: row.refresh_token, client_id: ID, client_secret: SECRET, grant_type: 'refresh_token' });
      const t = await r.json();
      if (r.ok) return json({ configured: true, connected: true, token: t.access_token, expires: t.expires_in });
      if (t.error === 'invalid_grant') { must(await sb.from('google_drive').delete().eq('user_id', uid).eq('refresh_token', row.refresh_token)); return json({ configured: true, connected: false, lost: true }); }
      console.error('refresh failed', t.error, t.error_description); return json({ error: 'google' }, 502);
    }
    if (b.action === 'disconnect') {
      if (row) { await google('revoke', { token: row.refresh_token }).catch(() => null); must(await sb.from('google_drive').delete().eq('user_id', uid)); }
      return json({ configured: true, connected: false });
    }
    return json({ error: 'action' }, 400);
  } catch (e) {
    console.error(e); return req.method === 'GET' ? back('error') : json({ error: 'server' }, 500);
  }
});
