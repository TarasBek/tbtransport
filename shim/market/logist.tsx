/* 🏢 The dispatcher's screens: own loads with drivers' offers, overview (what needs attention, trips on the road, statistics),
   drivers' invoices, own and free drivers. Clicks are handled in market.js (data-m). */
import { Badge, Btn, Card, Empty, Head, Link, Note, Summary, Tag, Trust, type AnyLoad, type Ctx } from './parts';
import { Contact, Docs, Rate, active } from './mine';
import { hay } from './board-logic';
import { Invite } from './board';

export interface LgCtx extends Ctx {
  today: () => string;
  ago: (t: string) => string;
  eta: (l: AnyLoad) => string;
  isPartner: (id: string) => boolean;
  LF: { q: string; st: 'act' | 'open' | 'done' | 'all' };
}
const openOrActive = (l: AnyLoad) => l.status === 'open' || active(l);
const FILTERS: [LgCtx['LF']['st'], string][] = [['act', 'Активні'], ['open', 'Відкриті'], ['done', 'Завершені'], ['all', 'Усі']];
const inFilter = (st: string, l: AnyLoad) => (st === 'act' ? openOrActive(l) : st === 'open' ? l.status === 'open' : st === 'done' ? !openOrActive(l) : true);

const LgTag = ({ c, l }: { c: Ctx; l: AnyLoad }) => (l.status === 'open' && l.bids.length ? <span class="mk-tag g">{c.tr('Вибери водія')} · {l.bids.length}</span> : <Tag c={c} l={l} />);
function Hint({ c, l }: { c: LgCtx; l: AnyLoad }) {
  const t = c.today();
  if (l.status === 'taken' && !l.order_ok_at) return <>✍️ {c.tr('Водій ще не підтвердив заявку')}</>;
  if (l.status === 'delivered' && !(l.pod || []).length) return <>📷 {c.tr('Чекаємо фото CMR')}</>;
  if (l.inv && !l.paid_at) return l.inv.due < t ? <b style="color:#c93c3c">⚠️ {c.tr('Прострочено')}</b> : <>🧾 {c.tr('Оплата до')} {c.dmy(l.inv.due)}</>;
  return l.paid_at ? <>✓ {c.tr('Оплачено')}</> : null;
}
const hasHint = (c: LgCtx, l: AnyLoad) => (l.status === 'taken' && !l.order_ok_at) || (l.status === 'delivered' && !(l.pod || []).length) || !!l.inv || !!l.paid_at;

/** a driver's offer: choose, refuse, counter-offer, chat, reviews */
function Bid({ c, l, b }: { c: LgCtx; l: AnyLoad; b: any }) {
  const ta = c.trustArr(b.trust);
  return <>
    <div class="mk-bid">
      <div>{b.partner ? '⭐ ' : ''}{b.name || ''} · {c.eur(b.price)}{l.price && Number(b.price) === Number(l.price) ? ' ✓' : ''}<small>{b.vehicle || ''}{c.stars(b.stars)}{ta.length ? [<br />, ta.join(' · ')] : null}{b.away != null ? [<br />, '📍 ~' + b.away + ' km ' + c.tr('до завантаження')] : null}{b.busy ? [<br />, '⚠️ ' + c.tr('уже має інший вантаж')] : null}{b.counter ? [<br />, '↔️ ' + c.tr('ти запропонував') + ' ' + c.eur(b.counter)] : null}</small></div>
      {b.partner ? null : <button type="button" class="mb w" data-m="star" data-id={b.driver} aria-label={c.tr('Додати водія до моїх')} style="min-width:44px">☆</button>}
      <button type="button" class="mb g" data-m="accept" data-id={l.id} data-d={b.driver} data-p={String(b.price)}>{c.tr('Вибрати')}</button>
      <button type="button" class="mb w mk-x" data-m="refuse" data-id={l.id} data-d={b.driver} aria-label={c.tr('Відхилити')}>✕</button>
    </div>
    <div class="mk-bl" style="margin:-4px 0 8px">
      <button type="button" class="ml" data-m="counter" data-id={l.id} data-d={b.driver}>↔️ {c.tr('Своя ціна')}</button>{' '}
      <button type="button" class="ml" data-m="chat" data-id={l.id} data-d={b.driver}>💬 {c.tr('Чат')}<Badge n={c.unread(l.id, b.driver)} /></button>{' '}
      <button type="button" class="ml" data-m="revs" data-id={l.id} data-d={b.driver}>⭐ {c.tr('Відгуки')}</button>
    </div>
  </>;
}

export function LgCard({ c, l }: { c: LgCtx; l: AnyLoad }) {
  const o = l.other, tracked = ['taken', 'onway', 'loaded', 'delivered'].includes(l.status);
  return <Card c={c} l={l}
    short={() => <Summary c={c} l={l} tag={<LgTag c={c} l={l} />}><div class="mk-s">{o ? ['🚐 ', <b>{o.name || ''}</b>, o.company ? ' · ' + o.company : ''] : l.status === 'open' ? c.tr(l.bids.length ? 'Відкрий, щоб вибрати водія' : 'Чекає на водія') : null}{hasHint(c, l) ? [<br />, <Hint c={c} l={l} />] : null}</div></Summary>}
    full={() => <>
      <Head c={c} l={l} tag={<LgTag c={c} l={l} />} /><Note l={l} />
      {o ? <><div class="mk-s">🚐 <b>{o.name || ''}</b>{o.company ? ' · ' + o.company : ''}{o.vehicle ? ' · ' + o.vehicle : ''}{c.stars(o.stars)} <button type="button" class="ml" style="padding:0" data-m="revs" data-id={l.id} data-d={o.id || ''}>{c.tr('Відгуки')}</button></div><Trust c={c} t={o.trust} /></> : null}
      <Docs c={c} l={l} today={c.today()} />
      {tracked ? <><div class="mk-doc"><button type="button" data-m="share" data-id={l.id}>🔗 {c.tr('Посилання для клієнта')}</button></div><div class="mk-s" style="margin-top:-2px">{c.tr('Клієнт бачить машину на карті й час прибуття – без телефонів і точних адрес.')}</div></> : null}
      {active(l) ? <>{l.pos_at ? <div class="mk-s">📍 <a href={`https://www.google.com/maps/search/?api=1&query=${l.pos_lat},${l.pos_lng}`} target="_blank" rel="noopener" style="color:#1d4f9c;font-weight:800">{c.tr('Де водій')}</a> · {c.tr(c.ago(l.pos_at))}</div> : null}<Contact c={c} l={l} /></> : null}
      {l.bids.map((b: any) => <Bid c={c} l={l} b={b} />)}
      {o && o.id && !c.isPartner(o.id) && l.status !== 'open' ? <Link c={c} m="star" t={'⭐ ' + c.tr('Додати водія до моїх')} id={o.id} /> : null}
      <Rate c={c} l={l} />
      {['open', 'taken', 'onway'].includes(l.status) ? <Link c={c} m="cancel" t="Скасувати вантаж" id={l.id} red /> : null}
      <Link c={c} m="again" t={openOrActive(l) ? 'Копіювати' : 'Викласти ще раз'} id={l.id} />
      <Link c={c} m="hist" t={'🕓 ' + c.tr('Історія')} id={l.id} />
    </>} />;
}

/** the list alone (redrawn while typing in the search field) */
export function LgList({ c, mine }: { c: LgCtx; mine: AnyLoad[] }) {
  const q = c.LF.q.trim().toLowerCase();
  const L = mine.filter((l) => inFilter(c.LF.st, l) && (!q || q.split(/\s+/).every((w) => hay(l).includes(w))));
  if (!L.length) return <Empty c={c} t={q || c.LF.st !== 'act' ? 'Нічого не знайдено. Спробуй інші фільтри.' : 'Виклади перший вантаж, і водії зможуть його взяти.'} />;
  const first = L.map((l, i): [AnyLoad, number] => [l, i]).sort((a, b) => Number(c.att(b[0]) > 0) - Number(c.att(a[0]) > 0) || a[1] - b[1]).map((x) => x[0]);
  return <>{first.map((l) => <LgCard c={c} l={l} />)}</>;
}
export function LgLoads({ c, mine }: { c: LgCtx; mine: AnyLoad[] }) {
  return <>
    <Btn m="new">＋ {c.tr('Новий вантаж')}</Btn><div style="height:12px" />
    <div class="mk-fbar"><input id="mk-q" type="search" autoComplete="off" value={c.LF.q} placeholder={c.tr('Пошук: місто, водій, вантаж')} aria-label={c.tr('Пошук')} /></div>
    <div class="mk-g4">{FILTERS.map(([k, t]) => <button type="button" data-lst={k} class={c.LF.st === k ? 'on' : undefined}>{c.tr(t)}<Badge n={mine.filter((l) => inFilter(k, l) && c.att(l)).length} /></button>)}</div>
    <div class="mk-list"><LgList c={c} mine={mine} /></div>
  </>;
}

/* ---------- overview ---------- */
export interface Stats { err?: string; done: number; sum: number; km: number; posted: number; cancelled: number; open_sum: number; late?: number; months: { m: string; sum: number }[]; drivers: { name: string; n: number; sum: number }[] }
const ARRV: Record<string, string> = { to: 'Водій на місці розвантаження', from: 'Водій на місці завантаження' };
type Task = [string, string, string, string];
export function tasksOf(c: LgCtx, M: AnyLoad[]): Task[] {
  const T: Task[] = [], td = c.today();
  M.forEach((l) => {
    const r = l.from_label + ' → ' + l.to_label, a = l.status === 'loaded' && l.at_to ? ['to', l.at_to] : ['taken', 'onway'].includes(l.status) && l.at_from ? ['from', l.at_from] : null;
    if (l.status === 'open' && l.bids.length) T.push(['🙋', c.tr('Вибери водія') + ' · ' + l.bids.length, r, 'loads']);
    if (l.status === 'taken' && !l.order_ok_at) T.push(['✍️', c.tr('Водій ще не підтвердив заявку'), r, 'loads']);
    if (c.unread(l.id)) T.push(['💬', c.tr('Нові повідомлення') + ' · ' + c.unread(l.id), r, 'loads']);
    if (a) T.push(['🟢', c.tr(ARRV[a[0]]) + ' ' + c.tr('з') + ' ' + c.hm(a[1]), r, 'loads']);
    if (l.status === 'delivered' && !(l.pod || []).length) T.push(['📷', c.tr('Чекаємо фото CMR'), r, 'loads']);
    if (l.inv && !l.paid_at && !l.pay_sent_at) T.push([l.inv.due < td ? '⚠️' : '🧾', c.tr('Рахунок') + ' ' + l.inv.no + ' · ' + c.eur(l.inv.total) + ' · ' + (l.inv.due < td ? c.tr('прострочено') : c.tr('до') + ' ' + c.dmy(l.inv.due)), r, 'inv']);
  });
  return T;
}
const PER: [string, string][] = [['m', 'Місяць'], ['q', 'Квартал'], ['y', 'Рік']];
export function Home({ c, mine, stats, per, market }: { c: LgCtx; mine: AnyLoad[]; stats: Stats | null; per: string; market: { drivers: any; logists: any; week: any } | null }) {
  const A = mine.filter(active), T = tasksOf(c, mine), S = stats;
  const mx = S && S.months && S.months.length ? Math.max(1, ...S.months.map((x) => Number(x.sum) || 0)) : 0;
  return <div class="mk-home">
    <div class="mk-ha"><h2>{c.tr('Потребує уваги')}</h2>
      {!mine.length ? <><div class="mk-c"><b>👋 {c.tr('Виклади перший вантаж – водії поруч побачать його одразу')}</b>{market ? <div class="mk-kpi" style="margin:10px 0 0"><div><small>{c.tr('Водіїв')}</small><b>{market.drivers}</b></div><div><small>{c.tr('Логістів')}</small><b>{market.logists}</b></div><div><small>{c.tr('Вантажів за 7 днів')}</small><b>{market.week}</b></div></div> : null}<div style="height:10px" /><Btn m="new">＋ {c.tr('Новий вантаж')}</Btn></div><Invite c={c} who="driver" /></> : null}
      {T.length ? T.map((t) => <button type="button" class="mk-c mk-att" data-m="go" data-id={t[3]}><b>{t[0]} {t[1]}</b><span>{t[2]}</span></button>) : <div class="mk-c mk-e" style="padding:16px">✓ {c.tr('Усе під контролем')}</div>}
    </div>
    <div class="mk-hb"><h2>{c.tr('Рейси в дорозі')} · {A.length}</h2>
      {A.length ? <>{A.some((l) => l.pos_at) ? <div class="mk-map" /> : null}{A.map((l) => <div class="mk-c">
        <div class="mk-top"><div><Tag c={c} l={l} /></div><div class="mk-p">{c.eur(l.agreed || l.price || 0)}</div></div>
        <div class="mk-r">{l.from_label} <i>→</i> {l.to_label}</div>
        <div class="mk-s">🚐 <b>{(l.other && l.other.name) || ''}</b>{l.other && l.other.company ? ' · ' + l.other.company : ''}{l.pos_at ? [<br />, '📍 ' + c.eta(l) + ' · ' + c.tr(c.ago(l.pos_at))] : null}</div>
        <div class="mk-doc"><button type="button" data-m="share" data-id={l.id}>🔗 {c.tr('Посилання для клієнта')}</button>{l.pos_at ? <a href={`https://www.google.com/maps/search/?api=1&query=${l.pos_lat},${l.pos_lng}`} target="_blank" rel="noopener">📍 {c.tr('Де водій')}</a> : null}{l.other && l.other.phone ? <a href={'tel:+' + l.other.phone}>📞</a> : null}</div>
      </div>)}</> : <Empty c={c} t="Зараз немає вантажів у дорозі." />}
    </div>
    <div class="mk-hc"><h2>{c.tr('Статистика')}</h2>
      <div class="mk-g3">{PER.map(([k, t]) => <button type="button" data-per={k} class={per === k ? 'on' : undefined}>{c.tr(t)}</button>)}</div>
      {!S ? <Empty c={c} t="" /> : S.err ? <div class="mk-err">{S.err}</div> : <>
        <div class="mk-kpi">
          <div><small>{c.tr('Доставлено')}</small><b>{S.done}</b></div><div><small>{c.tr('Оборот')}</small><b>{c.eur(S.sum)}</b></div><div><small>€/km</small><b>{S.km ? (S.sum / S.km).toFixed(2) : '–'}</b></div>
          <div><small>{c.tr('Викладено')}</small><b>{S.posted}</b></div><div><small>{c.tr('Скасовано')}</small><b>{S.cancelled}</b></div><div><small>{c.tr('До оплати')}</small><b style={S.late ? 'color:#c93c3c' : undefined}>{c.eur(S.open_sum)}</b></div>
        </div>
        {mx ? <div class="mk-c"><div class="mk-s" style="margin:0 0 8px">{c.tr('Оборот за 12 місяців')}</div><div class="mk-bars">{S.months.map((x) => <div><i style={`height:${Math.round((Number(x.sum) || 0) / mx * 100)}%`} /><span>{x.m.slice(5)}</span></div>)}</div></div> : null}
        {S.drivers.length ? <div class="mk-c"><div class="mk-s" style="margin:0 0 4px">{c.tr('Найкращі водії')}</div>{S.drivers.map((d) => <div class="mk-li"><span>{d.name}</span><b>{d.n} · {c.eur(d.sum)}</b></div>)}</div> : null}
      </>}
    </div>
  </div>;
}

/* ---------- drivers' invoices ---------- */
type InvF = 'open' | 'late' | 'paid' | 'all';
export function Invoices({ c, list, f }: { c: LgCtx; list: any[] | { err: string } | null; f: InvF }) {
  const L = Array.isArray(list) ? list : [], td = c.today(), st = (x: any) => (x.paid_at ? 'paid' : x.inv.due < td ? 'late' : 'open');
  const F: Record<InvF, [string, (x: any) => boolean]> = { open: ['До оплати', (x) => st(x) !== 'paid'], late: ['Прострочені', (x) => st(x) === 'late'], paid: ['Оплачені', (x) => st(x) === 'paid'], all: ['Усі', () => true] };
  const V = L.filter(F[f][1]), sum = V.reduce((a, x) => a + (Number(x.inv.total) || 0), 0);
  return <>
    <div class="mk-g4">{(Object.keys(F) as InvF[]).map((k) => <button type="button" data-if={k} class={f === k ? 'on' : undefined}>{c.tr(F[k][0])}</button>)}</div>
    {list && !Array.isArray(list) && list.err ? <div class="mk-err">{list.err}</div> : !list ? <Empty c={c} t="" /> : V.length ? <>
      <div class="mk-s" style="margin:0 4px 10px">{V.length} · <b>{c.eur(sum)}</b></div>
      <div class="mk-list">{V.map((x) => { const s = st(x), d = x.inv.doc || {}; return <div class="mk-c">
        <div class="mk-top"><div><span class={'mk-tag ' + (s === 'paid' ? 'g' : s === 'late' ? 'r' : 'b')}>{c.tr(s === 'paid' ? 'Оплачено' : s === 'late' ? 'Прострочено' : 'До оплати')}</span></div><div class="mk-p">{c.eur(x.inv.total)}<small>{c.tr('до')} {c.dmy(x.inv.due)}</small></div></div>
        <div class="mk-r">🧾 {x.inv.no} · {x.company || x.name || ''}</div>
        <div class="mk-s">{x.from_label} → {x.to_label} · {c.dmy(x.load_date)}{x.vat ? [<br />, 'UID ' + x.vat] : null}{d.bank && d.bank.iban ? [<br />, 'IBAN ' + d.bank.iban] : null}{x.paid_at ? [<br />, '✓ ' + c.tr('водій отримав гроші') + ' ' + c.dmy(x.paid_at)] : x.pay_sent_at ? [<br />, '💸 ' + c.tr('ти позначив оплату') + ' ' + c.dmy(x.pay_sent_at)] : null}</div>
        <div class="mk-doc">{x.inv.doc ? <button type="button" data-m="invview" data-id={x.id}>👁 {c.tr('Переглянути')}</button> : null}{x.paid_at ? null : <button type="button" class={x.pay_sent_at ? undefined : 'hot'} data-m="paysent" data-id={x.id}>{x.pay_sent_at ? '↩️ ' + c.tr('Скасувати позначку') : '💸 ' + c.tr('Я оплатив')}</button>}</div>
      </div>; })}</div>
    </> : <Empty c={c} t="Рахунків тут немає." />}
    {L.length ? <><div style="height:8px" /><Btn m="invxls" cls="w">📤 {c.tr('Excel для бухгалтера')}</Btn></> : null}
  </>;
}

/* ---------- own and free drivers ---------- */
export function Drivers({ c, partners, free }: { c: LgCtx; partners: any[]; free: any[] }) {
  return <>
    <h2>⭐ {c.tr('Мої водії')} · {partners.length}</h2>
    {partners.length ? partners.map((d) => <div class="mk-c">
      <div class="mk-top"><div class="mk-r">⭐ {d.name}</div><div>{d.busy ? <span class="mk-tag">{c.tr('у рейсі')}</span> : d.free_at ? <span class="mk-tag g">{c.tr('вільний')}</span> : null}</div></div>
      <div class="mk-s">{d.company ? [d.company, <br />] : null}{d.vehicle ? '🚐 ' + d.vehicle : ''}{c.stars(d.stars)}{d.place ? [<br />, '📍 ~ ' + d.place] : null}<br />📦 {c.tr('рейсів разом')}: {d.n}{d.last ? ' · ' + c.tr('останній') + ' ' + c.dmy(d.last) : ''}</div>
      <Trust c={c} t={d.trust} />
      <div class="mk-b"><Btn m="offer" id={d.id}>{c.tr('Запропонувати вантаж')}</Btn>{d.phone ? <a class="mb w" href={'https://wa.me/' + d.phone} target="_blank" rel="noopener">💬 WhatsApp</a> : null}</div>
      <Link c={c} m="unstar" t="Прибрати з моїх" id={d.id} red />
    </div>) : <div class="mk-c mk-e" style="padding:16px">{c.tr('Додай водіїв, з якими працюєш: зірочкою ☆ біля пропозиції ціни, після рейсу або тут, серед вільних. Новий вантаж можна показати спершу їм.')}</div>}
    <h2>{c.tr('Вільні водії')} · {free.length}</h2>
    {free.length ? free.map((d) => <div class="mk-c">
      <div class="mk-r">{c.isPartner(d.id) ? '⭐ ' : ''}{d.name}</div>
      <div class="mk-s">📍 ~ {d.place || ''} · {c.tr(c.ago(d.updated_at))}<br />{d.vehicle ? '🚐 ' + d.vehicle : ''}{c.stars(d.stars)}</div>
      <div class="mk-b"><Btn m="offer" id={d.id}>{c.tr('Запропонувати вантаж')}</Btn></div>
      {c.isPartner(d.id) ? null : <Link c={c} m="star" t={'⭐ ' + c.tr('Додати до моїх')} id={d.id} />}
    </div>) : <Empty c={c} t="Зараз немає вільних водіїв. Виклади вантаж на дошку, його побачать усі." />}
  </>;
}
