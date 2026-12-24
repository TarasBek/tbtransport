// TB Transport – push notifications about loads, and the check of a dispatcher's VAT number in the EU database (VIES).
// Called by the database (trigger tb_load_push in market.sql).
// Verify JWT: OFF. Secrets: FCM_SERVICE_ACCOUNT, TB_SERVICE_KEY (the same as for notify-feedback).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { JWT } from 'npm:google-auth-library@9';

function serviceKey(): string {
  const own = Deno.env.get('TB_SERVICE_KEY'); if (own) return own;
  try { const j = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'); const k = j.default || (Object.values(j)[0] as string); if (k) return k; } catch { /* not set */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
}
const sb = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey(), { auth: { persistSession: false } });

const T: Record<string, Record<string, string>> = {
  offer: { en: 'New load for you', de: 'Neue Ladung für dich', fr: 'Nouveau fret pour toi', pl: 'Nowy ładunek dla ciebie', es: 'Nueva carga para ti', cs: 'Nový náklad pro tebe', sk: 'Nový náklad pre teba', uk: 'Новий вантаж для тебе' },
  accepted: { en: 'Your price was accepted', de: 'Dein Preis wurde angenommen', fr: 'Ton prix a été accepté', pl: 'Twoja cena została przyjęta', es: 'Tu precio ha sido aceptado', cs: 'Tvoje cena byla přijata', sk: 'Tvoja cena bola prijatá', uk: 'Твою ціну прийнято' },
  cancelled: { en: 'Load cancelled', de: 'Ladung storniert', fr: 'Fret annulé', pl: 'Ładunek odwołany', es: 'Carga cancelada', cs: 'Náklad zrušen', sk: 'Náklad zrušený', uk: 'Вантаж скасовано' },
  taken: { en: 'A driver took your load', de: 'Ein Fahrer hat deine Ladung angenommen', fr: 'Un chauffeur a pris ton fret', pl: 'Kierowca wziął twój ładunek', es: 'Un conductor ha aceptado tu carga', cs: 'Řidič vzal tvůj náklad', sk: 'Vodič vzal tvoj náklad', uk: 'Водій узяв твій вантаж' },
  bid: { en: 'A driver offers a price', de: 'Ein Fahrer schlägt einen Preis vor', fr: 'Un chauffeur propose un prix', pl: 'Kierowca proponuje cenę', es: 'Un conductor propone un precio', cs: 'Řidič navrhuje cenu', sk: 'Vodič navrhuje cenu', uk: 'Водій пропонує ціну' },
  returned: { en: 'The driver gave the load back', de: 'Der Fahrer hat die Ladung zurückgegeben', fr: 'Le chauffeur a rendu le fret', pl: 'Kierowca zrezygnował z ładunku', es: 'El conductor ha devuelto la carga', cs: 'Řidič náklad vrátil', sk: 'Vodič náklad vrátil', uk: 'Водій відмовився від вантажу' },
  order_ok: { en: 'The driver confirmed the transport order', de: 'Der Fahrer hat den Transportauftrag bestätigt', fr: "Le chauffeur a confirmé l'ordre de transport", pl: 'Kierowca potwierdził zlecenie', es: 'El conductor ha confirmado la orden de transporte', cs: 'Řidič potvrdil přepravní objednávku', sk: 'Vodič potvrdil prepravnú objednávku', uk: 'Водій підтвердив заявку' },
  pod: { en: 'Signed CMR received', de: 'Unterschriebener CMR ist da', fr: 'CMR signé reçu', pl: 'Podpisany CMR jest gotowy', es: 'CMR firmado recibido', cs: 'Podepsaný CMR je tady', sk: 'Podpísaný CMR je tu', uk: 'Є фото підписаного CMR' },
  invoice: { en: 'New invoice from the driver', de: 'Neue Rechnung vom Fahrer', fr: 'Nouvelle facture du chauffeur', pl: 'Nowa faktura od kierowcy', es: 'Nueva factura del conductor', cs: 'Nová faktura od řidiče', sk: 'Nová faktúra od vodiča', uk: 'Новий рахунок від водія' },
  alert: { en: 'New load for your saved search', de: 'Neue Ladung für deine gespeicherte Suche', fr: 'Nouveau fret pour ta recherche', pl: 'Nowy ładunek dla twojego wyszukiwania', es: 'Nueva carga para tu búsqueda', cs: 'Nový náklad pro tvé hledání', sk: 'Nový náklad pre tvoje hľadanie', uk: 'Новий вантаж за твоїм пошуком' },
  counter: { en: 'The dispatcher offers another price', de: 'Der Disponent schlägt einen anderen Preis vor', fr: "L'affréteur propose un autre prix", pl: 'Spedytor proponuje inną cenę', es: 'El logístico propone otro precio', cs: 'Dispečer navrhuje jinou cenu', sk: 'Dispečer navrhuje inú cenu', uk: 'Логіст пропонує іншу ціну' },
  msg: { en: 'New message', de: 'Neue Nachricht', fr: 'Nouveau message', pl: 'Nowa wiadomość', es: 'Nuevo mensaje', cs: 'Nová zpráva', sk: 'Nová správa', uk: 'Нове повідомлення' },
  crew: { en: 'You have a new trip', de: 'Du hast eine neue Fahrt', fr: 'Tu as un nouveau trajet', pl: 'Masz nowy kurs', es: 'Tienes un nuevo viaje', cs: 'Máš novou jízdu', sk: 'Máš novú jazdu', uk: 'Тобі призначили рейс' },
  doc_exp: { en: 'A document expires soon', de: 'Ein Dokument läuft bald ab', fr: 'Un document expire bientôt', pl: 'Dokument wkrótce wygasa', es: 'Un documento caduca pronto', cs: 'Dokument brzy vyprší', sk: 'Dokument čoskoro vyprší', uk: 'Скоро закінчується документ' },
  ecmr: { en: 'The e-CMR was signed', de: 'Der e-CMR wurde unterschrieben', fr: "L'e-CMR a été signé", pl: 'e-CMR został podpisany', es: 'Se firmó el e-CMR', cs: 'e-CMR byl podepsán', sk: 'e-CMR bol podpísaný', uk: 'Підписано e-CMR' },
  firm: { en: 'A dispatcher is waiting for approval', de: 'Ein Disponent wartet auf Freigabe', fr: 'Un affréteur attend ta validation', pl: 'Spedytor czeka na zatwierdzenie', es: 'Un logístico espera tu aprobación', cs: 'Dispečer čeká na schválení', sk: 'Dispečer čaká na schválenie', uk: 'Логіст чекає на підтвердження' },
  firm_ok: { en: 'Your company is approved', de: 'Deine Firma ist freigegeben', fr: 'Ton entreprise est validée', pl: 'Twoja firma została zatwierdzona', es: 'Tu empresa está aprobada', cs: 'Tvoje firma je schválena', sk: 'Tvoja firma je schválená', uk: 'Твою фірму підтверджено' },
  firm_no: { en: 'Your company was not approved', de: 'Deine Firma wurde nicht freigegeben', fr: "Ton entreprise n'a pas été validée", pl: 'Twoja firma nie została zatwierdzona', es: 'Tu empresa no ha sido aprobada', cs: 'Tvoje firma nebyla schválena', sk: 'Tvoja firma nebola schválená', uk: 'Твою фірму не підтверджено' },
};

const EU = 'AT BE BG CY CZ DE DK EE EL ES FI FR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK XI'.split(' ');
/* not valid → refused at once. Everything else goes to the app owner, who sees the result and decides. A valid number brings
   the official name along, but it does not prove who is applying. Germany and Spain never tell the name, a country's server may be down, and other countries are not in VIES at all. */
async function checkFirm(user: string) {
  const { data: p } = await sb.from('tb_people').select('vat,vat_status').eq('user_id', user).maybeSingle();
  if (!p || !p.vat || p.vat_status !== 'pending') return;
  const cc = p.vat.slice(0, 2);
  let status = 'review', note = 'non_eu', name: string | null = null, address: string | null = null;
  if (EU.includes(cc)) {
    note = 'down';
    for (let i = 0; i < 4; i++) {
      if (i) await new Promise((r) => setTimeout(r, i * 1500));
      try {
        const r = await fetch(`https://ec.europa.eu/taxation_customs/vies/rest-api/ms/${cc}/vat/${encodeURIComponent(p.vat.slice(2))}`, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
        const j = await r.json(), clean = (s: unknown) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return /[\p{L}\d]/u.test(t) ? t : null; };
        if (j.isValid === true) { name = clean(j.name); address = clean(j.address); status = 'review'; note = name ? 'vies' : 'no_name'; break; }
        if (j.userError === 'INVALID' || j.userError === 'INVALID_INPUT') { status = 'no'; note = 'invalid'; break; }
        console.log('vies', cc, r.status, j.userError);
      } catch (e) { console.log('vies', cc, String(e)); }
    }
  }
  const { data, error } = await sb.rpc('tb_firm_result', { p_user: user, p_vat: p.vat, p_status: status, p_note: note, p_company: name, p_address: address });
  if (error) console.error('firm result', error.message); else console.log('firm', cc, note, data);
}

Deno.serve(async (req) => {
  try {
    const { id } = await req.json().catch(() => ({}));
    if (!Number.isInteger(id)) return new Response('no id', { status: 400 });
    // The request itself is not trusted: only a fresh event from the database, and each one only once.
    const { data: ev, error } = await sb.from('tb_load_events').update({ sent_at: new Date().toISOString() }).eq('id', id).is('sent_at', null)
      .gt('created_at', new Date(Date.now() - 5 * 60_000).toISOString()).select('user_id,load_id,kind').maybeSingle();
    if (error) { console.error('events', error.message); return new Response('db error', { status: 500 }); }
    if (ev && ev.kind === 'check') { (globalThis as any).EdgeRuntime.waitUntil(checkFirm(ev.user_id)); return new Response('checking'); } // the database does not wait for VIES
    if (!ev || !T[ev.kind]) return new Response('nothing to send');
    const [{ data: l }, { data: toks }, { data: prof }] = await Promise.all([
      ev.load_id ? sb.from('tb_loads').select('from_label,to_label,price,agreed').eq('id', ev.load_id).maybeSingle() : { data: null },
      sb.from('push_tokens').select('token').eq('user_id', ev.user_id),
      sb.from('docs').select('data').eq('user_id', ev.user_id).eq('ns', '_profile').eq('id', 'me').maybeSingle(),
    ]);
    if ((ev.load_id && !l) || !toks || !toks.length) return new Response('no phones');
    const title = (l ? '📦 ' : '🏢 ') + (T[ev.kind][prof?.data?.lang] || T[ev.kind].en);
    const price = l && (l.agreed || l.price);
    let body = !l ? 'TB Transport' : `${l.from_label} → ${l.to_label}` + (price && !['bid', 'msg', 'crew'].includes(ev.kind) ? ` · ${Number(price)} €` : '');
    if (ev.kind === 'msg' && ev.load_id) { // the newest message from the other side, shortened
      const { data: m } = await sb.from('tb_msgs').select('txt').eq('load_id', ev.load_id).neq('from_user', ev.user_id).order('id', { ascending: false }).limit(1).maybeSingle();
      if (m?.txt) body = (m.txt.length > 120 ? m.txt.slice(0, 117) + '…' : m.txt) + '\n' + body;
    }

    const sa = JSON.parse(Deno.env.get('FCM_SERVICE_ACCOUNT') || '{}');
    const jwt = new JWT({ email: sa.client_email, key: sa.private_key, scopes: ['https://www.googleapis.com/auth/firebase.messaging'] });
    const { token: access } = await jwt.getAccessToken();
    let sent = 0;
    for (const t of toks) {
      const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: { token: t.token, notification: { title, body }, data: { kind: 'load', what: ev.kind }, android: { priority: 'HIGH', notification: { channel_id: 'tb' } } } }),
      });
      if (res.ok) { sent++; continue; }
      const txt = await res.text();
      if (res.status === 404 || /UNREGISTERED/i.test(txt)) await sb.from('push_tokens').delete().eq('token', t.token);
      console.error('fcm', res.status, txt.slice(0, 300));
    }
    return new Response(JSON.stringify({ sent }), { headers: { 'Content-Type': 'application/json' } });
  } catch (e) {
    console.error(e);
    return new Response('error', { status: 500 });
  }
});
