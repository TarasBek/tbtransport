// TB Transport – push notification «💡 Нова ідея» to the app owner(s) when someone sends an idea.
// Called by a Supabase Database Webhook on INSERT into public.feedback.
// Needs one secret: FCM_SERVICE_ACCOUNT = the whole JSON of the Firebase service account key.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { JWT } from 'npm:google-auth-library@9';

// works with both the old service_role key and the new sb_secret_… keys
function serviceKey(): string {
  const k = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'); if (k) return k;
  try { const j = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'); return j.default || (Object.values(j)[0] as string) || ''; } catch { return ''; }
}
const sb = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey());

Deno.serve(async (req) => {
  try {
    const body = await req.json().catch(() => ({}));
    const id = body && body.record && body.record.id;
    if (!id) return new Response('no record', { status: 400 });

    // Don't trust the request: read the idea from the database, and only very recent ones (no replays / spam).
    const { data: r } = await sb.from('feedback').select('id,user_id,email,text,created_at').eq('id', id).maybeSingle();
    if (!r) return new Response('unknown idea', { status: 404 });
    if (Date.now() - new Date(r.created_at).getTime() > 5 * 60_000) return new Response('too old');

    const { data: admins } = await sb.from('app_admins').select('user_id');
    const ids = (admins || []).map((a) => a.user_id).filter((u) => u !== r.user_id);
    if (!ids.length) return new Response('nobody to notify');
    const { data: toks } = await sb.from('push_tokens').select('token').in('user_id', ids);
    if (!toks || !toks.length) return new Response('no phones');

    const sa = JSON.parse(Deno.env.get('FCM_SERVICE_ACCOUNT') || '{}');
    const jwt = new JWT({ email: sa.client_email, key: sa.private_key, scopes: ['https://www.googleapis.com/auth/firebase.messaging'] });
    const { token: access } = await jwt.getAccessToken();

    let sent = 0;
    for (const t of toks) {
      const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: {
            token: t.token,
            notification: { title: '💡 Нова ідея', body: `${r.email || 'Хтось'}: ${String(r.text).slice(0, 140)}` },
            data: { kind: 'feedback', id: String(r.id) },
            android: { priority: 'HIGH', notification: { channel_id: 'tb' } },
          },
        }),
      });
      if (res.ok) { sent++; continue; }
      const txt = await res.text();
      if (res.status === 404 || /UNREGISTERED|INVALID_ARGUMENT.*registration/i.test(txt)) await sb.from('push_tokens').delete().eq('token', t.token);
      console.error('fcm', res.status, txt.slice(0, 300));
    }
    return new Response(JSON.stringify({ sent }), { headers: { 'Content-Type': 'application/json' } });
  } catch (e) {
    console.error(e);
    return new Response('error: ' + (e && (e as Error).message), { status: 500 });
  }
});
