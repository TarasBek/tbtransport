// TB Transport – push notification «🆕 Нова версія» to every phone with an older app, sent by the APK build on GitHub.
// Secrets: TB_NOTIFY_SECRET (same value as the GitHub secret), FCM_SERVICE_ACCOUNT, TB_SERVICE_KEY (as for notify-feedback).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { JWT } from 'npm:google-auth-library@9';

function serviceKey(): string {
  const own = Deno.env.get('TB_SERVICE_KEY'); if (own) return own;
  try { const j = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'); const k = j.default || (Object.values(j)[0] as string); if (k) return k; } catch { /* not set */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
}
const sb = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey(), { auth: { persistSession: false } });

Deno.serve(async (req) => {
  try {
    const secret = Deno.env.get('TB_NOTIFY_SECRET');
    if (!secret || req.headers.get('x-tb-secret') !== secret) return new Response('forbidden', { status: 403 });
    const body = await req.json().catch(() => ({}));
    const version = parseInt(String(body.version), 10);
    if (!version) return new Response('no version', { status: 400 });

    const { data: toks, error } = await sb.from('push_tokens').select('token,app_build');
    if (error) { console.error('read push_tokens', error.message); return new Response('db error: ' + error.message, { status: 500 }); }
    const list = (toks || []).filter((t) => !t.app_build || t.app_build < version);
    if (!list.length) { console.log('nobody with an older version'); return new Response('nobody'); }

    const sa = JSON.parse(Deno.env.get('FCM_SERVICE_ACCOUNT') || '{}');
    const jwt = new JWT({ email: sa.client_email, key: sa.private_key, scopes: ['https://www.googleapis.com/auth/firebase.messaging'] });
    const { token: access } = await jwt.getAccessToken();

    let sent = 0;
    for (const t of list) {
      const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: {
            token: t.token,
            notification: { title: `🆕 Нова версія TB Transport 1.${version}`, body: 'Натисни, щоб оновити – дані залишаться.' },
            data: { kind: 'update', version: String(version) },
            android: { priority: 'HIGH', notification: { channel_id: 'tb' } },
          },
        }),
      });
      if (res.ok) { sent++; continue; }
      const txt = await res.text();
      if (res.status === 404 || /UNREGISTERED/i.test(txt)) await sb.from('push_tokens').delete().eq('token', t.token);
      console.error('fcm', res.status, txt.slice(0, 300));
    }
    console.log('version 1.' + version + ': sent', sent, 'of', list.length);
    return new Response(JSON.stringify({ sent }), { headers: { 'Content-Type': 'application/json' } });
  } catch (e) {
    console.error(e);
    return new Response('error: ' + (e && (e as Error).message), { status: 500 });
  }
});
