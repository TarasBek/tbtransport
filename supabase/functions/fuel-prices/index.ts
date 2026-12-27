// TB Transport – diesel prices along a planned road (Spain and France, official open data).
// Switch "Verify JWT" OFF (the sign-in is checked here, like in read-receipt). Needs supabase/fuel-prices.sql.
// The whole list of a country is kept for an hour, so phones do not load it; the road itself is not stored.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { along, france, spain, type Station } from './stations.ts';

const FRESH_MS = 3_600_000, KEEP_MS = 48 * FRESH_MS, TIMEOUT_MS = 25_000;
const MAX_POINTS = 700, CORRIDOR_KM = 5, MAX_OUT = 2500;
const SOURCES: Record<string, { url: string; read: (j: never) => Station[] }> = {
  ES: { url: 'https://sedeaplicaciones.minetur.gob.es/ServiciosRESTCarburantes/PreciosCarburantes/EstacionesTerrestres/', read: spain as never },
  FR: { url: 'https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/prix-des-carburants-en-france-flux-instantane-v2/exports/json?select=geom,adresse,ville,gazole_prix,gazole_maj&where=gazole_prix%20is%20not%20null', read: france as never },
};
function serviceKey(): string {
  const own = Deno.env.get('TB_SERVICE_KEY'); if (own) return own;
  try { const j = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'); const k = j.default || (Object.values(j)[0] as string); if (k) return k; } catch { /* not set */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
}
const sb = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey(), { auth: { persistSession: false } });
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

/** the list of a country: kept, or new; when the ministry does not answer, the kept one up to two days old */
async function list(cc: string): Promise<{ at: string; data: Station[] } | null> {
  const { data: kept } = await sb.from('tb_fuel').select('at,data').eq('cc', cc).maybeSingle();
  const age = kept ? Date.now() - new Date(kept.at).getTime() : Infinity;
  if (kept && age < FRESH_MS) return kept;
  try {
    const r = await fetch(SOURCES[cc].url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!r.ok) throw new Error(cc + ' http ' + r.status);
    const data = SOURCES[cc].read((await r.json()) as never), at = new Date().toISOString();
    if (data.length < 1000) throw new Error(cc + ' only ' + data.length + ' stations');
    const { error } = await sb.from('tb_fuel').upsert({ cc, at, data });
    if (error) console.error('keep', cc, error.message);
    return { at, data };
  } catch (e) { console.error(e); return kept && age < KEEP_MS ? kept : null; }
}
const isPoint = (p: unknown) => Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number' && Number.isFinite(n));

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  try {
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer /i, '');
    const { data: me } = await sb.auth.getUser(jwt);
    if (!me?.user?.id) return json({ error: 'not_signed_in' }, 401);
    const { line, cc } = await req.json().catch(() => ({}));
    if (!Array.isArray(line) || line.length < 2 || line.length > MAX_POINTS || !line.every(isPoint) || !Array.isArray(cc)) return json({ error: 'bad_line' }, 400);
    const at: Record<string, string> = {}, stations: (string | number)[][] = [];
    for (const c of Object.keys(SOURCES).filter((x) => cc.includes(x))) {
      const l = await list(c); if (!l) continue;
      at[c] = l.at;
      for (const s of along(line, l.data, CORRIDOR_KM)) stations.push([c, ...s]);
    }
    return json({ at, stations: stations.slice(0, MAX_OUT) });
  } catch (e) { console.error(e); return json({ error: 'failed' }, 500); }
});
