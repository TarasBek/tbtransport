/* Contents of the loads dialogs and small screens: profile, my company, company checks (app owner), fleet, history of a load,
   e-CMR, reviews, «I'm free», the dispatcher's company check. The dialog frame itself is tbDialog (shim/app/dialogs.js);
   buttons inside carry data-… attributes that market.js reads. */
import type { ComponentChildren } from 'preact';
import { Trust, type Ctx } from './parts';

const Err = ({ c, t, top }: { c: Ctx; t?: string; top?: boolean }) => <div class="mk-err" style={'color:#c93c3c;font-weight:700;font-size:14px' + (top ? ';margin:0 0 4px' : '')}>{t ? c.tr(t) : ''}</div>;
const fmt = (t: string) => new Date(t).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/* ---------- profile ---------- */
export function ProfileFields({ c, v, err, lg }: { c: Ctx; v: Record<string, string>; err?: string; lg: boolean }) {
  const F = ({ k, l, ph, type }: { k: string; l: string; ph: string; type?: string }) => <><label>{c.tr(l)}</label><input data-pf={k} type={type || 'text'} maxLength={80} value={v[k] || ''} placeholder={ph} /></>;
  return <div class="mk-pf" data-noi18n=""><F k="name" l="Ім'я" ph="" />{lg ? null : <F k="vehicle" l="Авто" ph="Fiat Doblo, 750 kg" />}<F k="phone" l="Телефон (WhatsApp)" ph="+43 660 1234567" type="tel" /><Err c={c} t={err} /></div>;
}

/* ---------- my company ---------- */
export interface FirmMe { vat?: string | null; vat_status?: string | null; admin?: boolean }
export function FirmFields({ c, v, me, err, lg, insHtml }: { c: Ctx; v: Record<string, any>; me: FirmMe; err?: string; lg: boolean; insHtml: string }) {
  const adm = !!me.admin, s = me.vat_status || '';
  const vatLock = !adm && (/^(pending|blocked)$/.test(s) || (/^(ok|review)$/.test(s) && !!me.vat)); /* a firm checked without a UID may add it later */
  const nameLock = /^(pending|blocked)$/.test(s) && !adm, recheck = /^(ok|review)$/.test(s) && !adm; /* a checked name can change, then it is checked again */
  const st = !me.vat ? '' : s === 'ok' ? '✅ ' + c.tr('Фірму перевірено') : s === 'pending' ? '🔎 ' + c.tr('Перевіряємо UID у базі ЄС…') : s === 'review' ? '📨 ' + c.tr('UID перевіряє власник додатка') : s === 'no' ? '⚠️ ' + c.tr('UID не підтверджено') : '';
  const F = ({ k, l, ph, ...x }: { k: string; l: string; ph?: string; [a: string]: any }) => <><label>{c.tr(l)}</label><input data-ff={k} maxLength={k === 'addr' ? 120 : 80} value={v[k] == null ? '' : String(v[k])} placeholder={ph || ''} {...x} /></>;
  return <div class="mk-pf" data-noi18n="">
    {err ? <Err c={c} t={err} top /> : null}
    <F k="company" l="Назва фірми" ph="Bek Transport" readOnly={nameLock} />
    {nameLock ? <div class="mk-s" style="margin-top:6px">🔒 {c.tr(s === 'pending' ? 'Назву можна буде змінити, коли закінчиться перевірка.' : 'Фірму заблоковано. Напиши через «Є ідея» в Кабінеті.')}</div> : recheck && s === 'ok' ? <div class="mk-s" style="margin-top:6px">{c.tr('Якщо зміниш назву, фірму перевіримо ще раз.')}</div> : null}
    <F k="addr" l="Вулиця, будинок" ph="Hauptstraße 1/5" />
    <div style="display:grid;grid-template-columns:1fr 2fr 1fr;gap:8px"><div><F k="zip" l="Індекс" ph="1100" /></div><div><F k="city" l="Місто" ph="Wien" /></div><div><F k="country" l="Країна" ph="AT" maxLength={2} style="text-transform:uppercase" /></div></div>
    <F k="vat" l="UID (номер ПДВ)" ph="ATU12345678" readOnly={vatLock} />
    {st ? <div class="mk-s" style="margin-top:6px">{st}</div> : null}
    <F k="email" l="E-mail для рахунків" ph="office@firma.at" type="email" />
    {lg ? null : <>
      <F k="gisa" l="GISA або номер ліцензії" ph="12345678" />
      <h4>🛡 {c.tr('CMR-страховка')}</h4><F k="ins_company" l="Страхова компанія" ph="Zurich, Allianz …" /><F k="ins_until" l="Дійсна до" type="date" />
      <div data-insbox="" style="margin-top:10px" dangerouslySetInnerHTML={{ __html: insHtml }} />
      <h4>📅 {c.tr('Строки документів')}</h4><div class="mk-s" style="margin:0 0 4px">{c.tr('Нагадаємо за 30 і 7 днів до кінця.')}</div>
      <F k="lic_until" l="Ліцензія ЄС дійсна до" type="date" /><F k="dl_until" l="Посвідчення водія дійсне до" type="date" />
      <h4>🏦 {c.tr('Для рахунків')}</h4><F k="iban" l="IBAN" ph="AT12 3456 7890 1234 5678" /><F k="bic" l="BIC" ph="BKAUATWW" />
      <label class="chk"><input type="checkbox" data-ff="small" checked={!!v.small} /> {c.tr('Малий підприємець (Kleinunternehmer): рахунки без ПДВ')}</label>
    </>}
    <Err c={c} t={err} />
  </div>;
}

/* ---------- company checks (app owner) ---------- */
const NOTE: Record<string, string> = { rename: 'Змінив назву фірми – перевір ще раз', no_vat: 'Без UID', no_name: 'UID дійсний, але ця країна не показує назву фірми', down: 'База ЄС не відповіла', used: 'Цей UID уже має інший логіст', non_eu: 'Країни немає в базі ЄС', vies: 'UID дійсний, назва з бази ЄС', owner: 'Підтверджено вручну' };
const MARK: Record<string, string> = { vies: '✅ ', no_name: '☑️ ', owner: '' };
export function FirmCard({ c, x }: { c: Ctx; x: any }) {
  const f = x.firm || {}, br = (t: ComponentChildren) => [<br />, t];
  return <div class="card mk" style="max-width:none;padding:14px" data-noi18n="">
    <div class="mk-r">{x.role === 'driver' ? '🚐 ' : '🏢 '}{x.company || ''}</div>
    <div class="mk-s">
      {x.vat ? [<b>{x.vat}</b>, ' · '] : null}
      {x.status === 'blocked' ? '🚫 ' + c.tr('Заблоковано') : (MARK[x.note] ?? (x.status === 'pending' ? '' : '⚠️ ')) + c.tr(x.status === 'pending' ? 'Перевіряємо UID у базі ЄС…' : NOTE[x.note] || '')}
      {x.address ? br('📍 ' + x.address) : f.addr ? br('📍 ' + [f.addr, f.zip, f.city, f.country].filter(Boolean).join(', ')) : null}
      {f.gisa ? br('GISA ' + f.gisa) : null}
      {x.role === 'driver' ? br(<>{'🛡 ' + (x.ins_company ? x.ins_company + (x.ins_until ? ' · ' + c.tr('до') + ' ' + String(x.ins_until).split('-').reverse().join('.') : '') : c.tr('страховки немає'))}{x.ins_url ? <> · <a href={x.ins_url} target="_blank" rel="noopener" style="color:#1d4f9c;font-weight:800">{c.tr('поліс')} ↗</a></> : null}</>) : null}
      {br((x.name || '') + ' · +' + (x.phone || ''))}{br(x.email || '')}{br('📦 ' + x.loads + (x.stars && x.stars.n ? ' · ⭐ ' + Number(x.stars.avg).toFixed(1) : ''))}
    </div>
    <div class="mk-b">
      {x.status !== 'ok' ? <button type="button" class="mb g" data-fd="1" data-id={x.id}>{c.tr('Підтвердити')}</button> : null}
      {x.status !== 'blocked' ? <button type="button" class="mb w" style="color:#c93c3c" data-fd="0" data-id={x.id}>{c.tr(x.status === 'ok' ? 'Заблокувати' : 'Відхилити')}</button> : null}
    </div>
  </div>;
}
export function FirmsList({ c, list }: { c: Ctx; list: any[] }) {
  const wait = list.filter((x) => /pending|review/.test(x.status)), rest = list.filter((x) => !wait.includes(x));
  return <>
    {wait.length ? wait.map((x) => <FirmCard c={c} x={x} />) : <div class="card pk-empty">{c.tr('Нових заявок немає.')}</div>}
    {rest.length ? <><div class="sm" style="margin:16px 4px 8px">{c.tr('Перевірені')}</div>{rest.map((x) => <FirmCard c={c} x={x} />)}</> : null}
  </>;
}

/* ---------- fleet ---------- */
export function FleetBody({ c, crew, code }: { c: Ctx; crew: any[]; code?: string | null }) {
  return <div data-noi18n="">
    {crew.length ? crew.map((x) => <div class="mk-rv"><b>{x.name || ''}</b>{x.vehicle ? ' · 🚐 ' + x.vehicle : ''}{x.phone ? ' · +' + x.phone : ''}<br /><small>{x.load ? x.load.from + ' → ' + x.load.to : c.tr('вільний')}</small>
      <span class="mk-bl"><button type="button" class="ml" data-r="0" data-fl={'veh:' + x.id}>✏️ {c.tr('Машина')}</button> <button type="button" class="ml r" data-r="0" data-fl={'rm:' + x.id}>{c.tr('Прибрати')}</button></span></div>)
      : <div class="mk-s" style="margin:4px 0 8px">{c.tr('Поки нікого. Надішли водієві код: він вводить його у себе в «Мій флот».')}</div>}
    <h4 style="margin:14px 0 6px">➕ {c.tr('Додати водія')}</h4>
    {code ? <div style="font-size:26px;font-weight:800;letter-spacing:3px;text-align:center;margin:4px 0">{code}</div> : null}
    <div class="mk-b"><button type="button" class={'mb ' + (code ? 'w' : 'g')} data-r="0" data-fl={code ? 'share' : 'code'}>{c.tr(code ? 'Надіслати код' : 'Отримати код')}</button>{code ? <button type="button" class="mb w" data-r="0" data-fl="code">{c.tr('Новий код')}</button> : null}</div>
    {crew.length ? null : <div style="text-align:center;margin-top:10px"><button type="button" class="ml" data-r="0" data-fl="join">{c.tr('Я водій фірми – маю код')}</button></div>}
  </div>;
}

/* ---------- history of a load ---------- */
const HIST: Record<string, [string, string]> = { posted: ['📦', 'Вантаж викладено'], bid: ['🙋', 'Ставка'], counter: ['↔️', 'Логіст запропонував'], bid_no: ['✕', 'Ставку відхилено'], price: ['✏️', 'Ціну змінено'],
  taken: ['🤝', 'Водія вибрано'], onway: ['🚐', 'Водій їде на завантаження'], at_from: ['🟢', 'Водій на місці завантаження (GPS)'], loaded: ['📦', 'Завантажено, в дорозі'], at_to: ['🟢', 'Водій на місці розвантаження (GPS)'],
  delivered: ['✅', 'Доставлено'], order_ok: ['✍️', 'Водій підтвердив заявку'], pod: ['📷', 'Додано фото CMR'], invoice: ['🧾', 'Виставлено рахунок'], pay_sent: ['💸', 'Логіст позначив оплату'], pay_sent_off: ['↩️', 'Логіст зняв позначку оплати'],
  paid: ['💶', 'Водій отримав гроші'], paid_off: ['↩️', 'Позначку «оплачено» знято'], crew: ['👤', 'Рейс призначено'], cancelled: ['⛔', 'Вантаж скасовано'], declined: ['✕', 'Водій відмовився'], returned: ['↩️', 'Водій повернув вантаж на дошку'], ecmr: ['✍️', 'Підписано e-CMR'] };
/** one line of the history in words (exported for tests) */
export function historyText(c: Ctx, x: { kind: string; data?: any }): string {
  const d = x.data || {}, h = HIST[x.kind] || ['•', x.kind]; let t = c.tr(h[1]);
  if (x.kind === 'posted' && d.direct) t = c.tr('Вантаж запропоновано водієві');
  if (x.kind === 'crew' && !d.name) t = c.tr('Фірма їде сама');
  if (x.kind === 'ecmr') t = c.tr(d.role === 'sender' ? 'Відправник підписав e-CMR' : 'Отримувач підписав e-CMR');
  if (x.kind === 'ecmr' && d.name) t += ' · ' + d.name;
  if (d.name && /^(bid|counter|bid_no|crew)$/.test(x.kind)) t += ' · ' + d.name;
  if (d.price != null && !/^(onway|loaded|delivered|cancelled|declined|returned)$/.test(x.kind)) t += ' · ' + c.eur(d.price);
  if (x.kind === 'price' && d.old != null) t += ': ' + c.eur(d.old) + ' → ' + c.eur(d.new);
  if (x.kind === 'invoice') t += ' ' + (d.no || '') + (d.total ? ' · ' + c.eur(d.total) : '') + (d.due ? ' · ' + c.tr('до') + ' ' + c.dmy(d.due) : '');
  if (x.kind === 'pod' && d.n > 1) t += ' (' + d.n + ')';
  return t;
}
export const History = ({ c, list }: { c: Ctx; list: any[] }) => <div class="mk-hl" data-noi18n="">{list.map((x) => <div class="mk-hi"><span>{(HIST[x.kind] || ['•'])[0]}</span><div>{historyText(c, x)}{x.me ? <> <small>({c.tr('ти')})</small></> : null}<small>{fmt(x.at)}</small></div></div>)}</div>;

/* ---------- e-CMR ---------- */
export function EcmrBody({ c, rows, any, canAsk }: { c: Ctx; rows: { role: string; title: string; x: any; km: number | null }[]; any: boolean; canAsk: boolean }) {
  return <div data-noi18n="">
    {rows.map(({ role, title, x, km }) => <div class="mk-rv"><b>{title}</b><br />
      {x.signed ? <>✓ {x.name}{x.company ? ', ' + x.company : ''} · {fmt(x.signed)}<br /><small>{x.geo ? '📍 ' + (km != null && km < 3 ? c.tr('на місці') : km + ' km ' + c.tr('від адреси')) : '📍 ' + c.tr('без GPS')} · {x.same_device ? '⚠️ ' + c.tr('на телефоні водія') : '📱 ' + c.tr('на своєму телефоні')}{x.remarks ? [<br />, c.tr('Застереження') + ': ' + x.remarks] : null}</small></>
        : <><small>{c.tr('ще не підписано')}</small>{canAsk ? <span class="mk-bl"><button type="button" class="ml" data-r="0" data-ec={'qr:' + role}>▦ {c.tr('Показати QR')}</button> <button type="button" class="ml" data-r="0" data-ec={'send:' + role}>📤 {c.tr('Надіслати посилання')}</button></span> : null}</>}
    </div>)}
    {any ? <div style="margin-top:12px"><button type="button" class="mb w" data-r="0" data-ec="pdf">📄 {c.tr('Відкрити e-CMR')}</button></div> : null}
  </div>;
}
export const QrBody = ({ c, svg, url }: { c: Ctx; svg: string; url: string }) => <div data-noi18n="" style="text-align:center">
  <div style="max-width:280px;margin:0 auto" dangerouslySetInnerHTML={{ __html: svg }} />
  <div class="mk-s" style="margin:8px 0 0">{c.tr('Хай людина відкриє камеру свого телефону й наведе на код.')}</div>
  <div class="mk-s" style="word-break:break-all;margin-top:6px">{url}</div>
</div>;

/* ---------- reviews ---------- */
export const Reviews = ({ c, trust, list }: { c: Ctx; trust: unknown; list: any[] }) => <div data-noi18n="">
  <Trust c={c} t={trust} />
  {list.length ? list.map((x) => <div class="mk-rv">{'★'.repeat(x.stars)}{'☆'.repeat(5 - x.stars)} <small>{c.dmy(x.at)}</small><br />{x.txt}</div>) : <div class="mk-s" style="margin:8px 0">{c.tr('Відгуків словами ще немає.')}</div>}
</div>;

/* ---------- «I'm free» ---------- */
export const FreeSwitch = ({ c, free }: { c: Ctx; free: { place?: string; until: string } | null }) => <div class="mk-c"><div class="mk-f">
  <div><b style="font-size:16px;font-weight:800">{c.tr('Я вільний, шукаю вантаж')}</b><div class="mk-s" style="margin-top:2px">{free ? '📍 ' + (free.place || '') + ' · ' + c.tr('вільний до') + ' ' + new Date(free.until).toLocaleString('uk-UA', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : c.tr('Логісти побачать тебе на карті, лише приблизно')}</div></div>
  <button type="button" class={'mk-sw' + (free ? ' on' : '')} role="switch" aria-checked={!!free} aria-label={c.tr('Я вільний, шукаю вантаж')} data-m="free" />
</div></div>;

/* ---------- the dispatcher's company check ---------- */
export function Gate({ c, g }: { c: Ctx; g: any }) {
  const s = g.vat_status;
  const Box = ({ i, t }: { i: string; t: string }) => <><h1>{c.tr('Моя фірма')}</h1><div class="mk-c mk-e"><div style="font-size:34px;line-height:1.3">{i}</div><b style="color:#1c1d1f">{g.company || ''}</b><br />{c.tr(t)}</div></>;
  if (s === 'blocked') return <Box i="🚫" t="Доступ логіста закрито. Напиши розробнику через «Є ідея» в Кабінеті." />;
  if (s === 'review') return <Box i="📨" t="Заявку надіслано. Коли її перевірять, прийде сповіщення." />;
  if (s === 'pending') return <Box i="🔎" t="Перевіряємо UID у базі ЄС…" />;
  const F = ({ k, l, ph, val, type }: { k: string; l: string; ph: string; val?: string; type?: string }) => <><label for={'mk-' + k}>{c.tr(l)}</label><input id={'mk-' + k} type={type || 'text'} maxLength={80} autoComplete="off" value={val || ''} placeholder={ph} /></>;
  return <><h1>{c.tr('Підтвердь фірму')}</h1><div class="mk-c">
    {s === 'no' ? <div class="mk-err" style="margin:0 0 6px">{c.tr(g.vat_note === 'invalid' ? 'Цей UID не дійсний у базі ЄС. Перевір номер.' : 'Заявку відхилено. Можеш виправити дані й надіслати ще раз.')}</div> : null}
    <div class="mk-s" style="margin-top:0">{c.tr('Щоб водії знали, з ким працюють, ми перевіряємо UID логіста в базі ЄС і підтверджуємо кожну фірму вручну.')}</div>
    <F k="vat" l="UID (номер ПДВ)" ph="ATU12345678" val={g.vat} /><F k="company" l="Фірма" ph="Cargo GmbH" val={g.company} /><F k="name" l="Ім'я" ph="" val={g.name} /><F k="phone" l="Телефон (WhatsApp)" ph="+43 660 1234567" val={g.phone ? '+' + g.phone : ''} type="tel" />
    <div class="mk-err mk-fe" /><button type="button" class="mb g" data-m="apply">{c.tr('Перевірити')}</button><div style="text-align:center"><button type="button" class="ml " data-m="novat">{c.tr('У мене немає UID')}</button></div>
  </div></>;
}
