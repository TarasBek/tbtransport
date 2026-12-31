// TB Transport – follows a parcel with documents (DHL Express and other carriers, through 17TRACK) and tells the driver
// when the client has got them: writes it to his list «sendungen» and sends a notification.
// Two callers: the app ({num, bill, no}, signed in) and the database every 30 minutes ({cron: true}, supabase/track-docs.sql).
// Verify JWT: OFF (checked here). Secrets: TRACK17_KEY; FCM_SERVICE_ACCOUNT, TB_SERVICE_KEY as in notify-load.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { JWT } from 'npm:google-auth-library@9';
import { addDays, cleanNum, guessCarrier, refused, stateOf } from './parse.ts';

const API = 'https://api.17track.net/track/v2.4/';
const NS = 'sendungen';
const PER_USER = 5; // new parcels in 30 days: a number costs the owner's quota once; the owner himself has no limit
const BATCH = 40;
const FIRST_LOOK_MS = 20_000; // 17TRACK needs a moment to ask the carrier
const TIMEOUT_MS = 15_000;
function serviceKey(): string {
  const own = Deno.env.get('TB_SERVICE_KEY'); if (own) return own;
  try { const j = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'); const k = j.default || (Object.values(j)[0] as string); if (k) return k; } catch { /* not set */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
}
const sb = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey(), { auth: { persistSession: false } });
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const TITLE: Record<string, string> = {
  en: 'The client has your documents', de: 'Der Kunde hat deine Dokumente', fr: 'Le client a reçu tes documents', pl: 'Klient otrzymał dokumenty',
  es: 'El cliente ha recibido tus documentos', cs: 'Klient dostal tvoje dokumenty', sk: 'Klient dostal tvoje dokumenty', uk: 'Клієнт отримав документи',
};
type Row = { user_id: string; num: string; bill: string };

async function api(path: string, body: unknown) {
  const r = await fetch(API + path, {
    method: 'POST', signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { '17token': Deno.env.get('TRACK17_KEY')!, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error('17track ' + r.status);
  return await r.json();
}

async function push(user: string, no: string, day: string, bill: any, lang: string) {
  const { data: toks } = await sb.from('push_tokens').select('token').eq('user_id', user);
  if (!toks?.length) return;
  const dm = (s: string) => s.slice(8, 10) + '.' + s.slice(5, 7),
    b = bill?.buyer, due = b?.fromDocs ? ' → 💶 ' + dm(addDays(day, Number(b.days) || 0)) : '',
    body = [no, b?.company].filter(Boolean).join(' · ') + '\n' + dm(day) + due;
  const sa = JSON.parse(Deno.env.get('FCM_SERVICE_ACCOUNT') || '{}');
  const jwt = new JWT({ email: sa.client_email, key: sa.private_key, scopes: ['https://www.googleapis.com/auth/firebase.messaging'] });
  const { token: access } = await jwt.getAccessToken();
  for (const t of toks) {
    const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
      method: 'POST', headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: { token: t.token, notification: { title: '📬 ' + (TITLE[lang] || TITLE.en), body }, data: { kind: 'docs' }, android: { priority: 'HIGH', notification: { channel_id: 'tb' } } } }),
    });
    if (!res.ok) console.error('fcm', res.status, (await res.text()).slice(0, 200));
  }
}

const docOf = async (user: string, ns: string, id: string) =>
  (await sb.from('docs').select('data').eq('user_id', user).eq('ns', ns).eq('id', id).maybeSingle()).data?.data;

async function apply(row: Row, a: any) {
  const old = await docOf(row.user_id, NS, row.bill), end = () => sb.from('tb_parcels').update({ done: true }).eq('user_id', row.user_id).eq('num', row.num);
  if (!old || old.num !== row.num) { await end(); return; } // the driver took it away or typed another number
  const s = stateOf(a);
  const { error } = await sb.from('docs').update({ data: { ...old, ...s }, updated_at: new Date().toISOString() }).eq('user_id', row.user_id).eq('ns', NS).eq('id', row.bill);
  if (error) throw new Error(error.message);
  if (!s.delivered) return;
  await end();
  const [bill, me] = await Promise.all([docOf(row.user_id, 'rechnungen', row.bill), docOf(row.user_id, '_profile', 'me')]);
  await push(row.user_id, bill?.no || old.no, s.delivered, bill, me?.lang);
}

async function look(rows: Row[]) {
  for (let i = 0; i < rows.length; i += BATCH) {
    const part = rows.slice(i, i + BATCH), j = await api('gettrackinfo', [...new Set(part.map((r) => r.num))].map((number) => ({ number })));
    for (const a of j?.data?.accepted ?? [])
      for (const r of part.filter((x) => x.num === a.number)) await apply(r, a).catch((e) => console.error('apply', String(e)));
  }
}

async function add(uid: string, b: any) {
  const num = cleanNum(b.num), bill = String(b.bill ?? ''), no = String(b.no ?? '').slice(0, 40);
  if (!num) return json({ error: 'number' }, 422);
  if (!/^[\w-]{1,40}$/.test(bill)) return json({ error: 'bill' }, 400);
  const { data: known } = await sb.from('tb_parcels').select('num').eq('user_id', uid).eq('num', num).maybeSingle();
  if (!known) {
    const [{ data: admin }, { count }] = await Promise.all([
      sb.from('app_admins').select('user_id').eq('user_id', uid).maybeSingle(),
      sb.from('tb_parcels').select('num', { count: 'exact', head: true }).eq('user_id', uid).gt('created_at', new Date(Date.now() - 30 * 864e5).toISOString()),
    ]);
    if (!admin && (count ?? PER_USER) >= PER_USER) return json({ error: 'limit' }, 429);
    const carrier = guessCarrier(num);
    let j = await api('register', [{ number: num, lang: 'en' }]), why = refused(j);
    if (why === 'carrier' && carrier) { j = await api('register', [{ number: num, lang: 'en', carrier }]); why = refused(j); }
    if (why) { console.error('register', JSON.stringify(j).slice(0, 300)); return json({ error: why }, why === 'limit' ? 429 : 422); }
  }
  const { error } = await sb.from('tb_parcels').upsert({ user_id: uid, num, bill, done: false, checked_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
  const data = { no, num, st: 'NotFound', text: '', at: '', carrier: '', delivered: '' };
  const { error: e2 } = await sb.from('docs').upsert({ user_id: uid, ns: NS, id: bill, data, updated_at: new Date().toISOString() });
  if (e2) throw new Error(e2.message);
  (globalThis as any).EdgeRuntime.waitUntil(new Promise((r) => setTimeout(r, FIRST_LOOK_MS)).then(() => look([{ user_id: uid, num, bill }])).catch((e) => console.error('first look', String(e))));
  return json({ parcel: data });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  try {
    const b = await req.json().catch(() => ({}));
    if (!Deno.env.get('TRACK17_KEY')) return json({ error: 'not_configured' }, 503);
    if (b.cron) { // not trusted: whoever calls, the database hands out only parcels not looked at for a while, each once
      const { data, error } = await sb.rpc('tb_parcels_due');
      if (error) throw new Error(error.message);
      await look(data ?? []);
      return json({ looked: data?.length ?? 0 });
    }
    const { data: me } = await sb.auth.getUser((req.headers.get('Authorization') || '').replace(/^Bearer /i, ''));
    return me?.user ? await add(me.user.id, b) : json({ error: 'not_signed_in' }, 401);
  } catch (e) { console.error(e); return json({ error: 'failed' }, 500); }
});
