/* 🚐 «Мої»: the driver's own loads – next step, route, documents, payment. Docs() is shared with the dispatcher's cards. */
import { Arrived, Btn, Card, ChatBtn, Empty, Head, Link, Note, Summary, Tag, Trust, type AnyLoad, type Ctx } from './parts';

export interface MineCtx extends Ctx {
  today: () => string;
  go: (l: AnyLoad, k: 'from' | 'to') => string;
  live: boolean; bgCan: boolean;
  crew: { id: string; name?: string; vehicle?: string }[];
}
export const active = (l: AnyLoad) => ['taken', 'onway', 'loaded'].includes(l.status);

export const Contact = ({ c, l }: { c: Ctx; l: AnyLoad }) => (l.other && l.other.phone ? <div class="mk-b"><a class="mb w" href={'tel:+' + l.other.phone}>📞 {c.tr('Подзвонити')}</a><a class="mb w" href={'https://wa.me/' + l.other.phone} target="_blank" rel="noopener">💬 WhatsApp</a></div> : null);
export const Rate = ({ c, l }: { c: Ctx; l: AnyLoad }) => (l.status === 'delivered' && l.other ? <>
  <div class="mk-s">{c.tr(l.rated ? 'Твоя оцінка' : c.LG ? 'Оціни водія' : 'Оціни логіста')}</div>
  <div class="mk-st">{[1, 2, 3, 4, 5].map((n) => <button type="button" data-m="rate" data-id={l.id} data-n={String(n)} aria-label={String(n)} class={l.rated >= n ? 'on' : undefined}>★</button>)}</div>
</> : null);

/** chat, history, e-CMR, order, CMR photos, invoice – and where the payment stands */
export function Docs({ c, l, today }: { c: Ctx; l: AnyLoad; today: string }) {
  if (!['taken', 'onway', 'loaded', 'delivered'].includes(l.status) || !l.other) return null;
  const LG = c.LG;
  if (!LG && l.crew && l.status === 'taken' && !l.order_ok_at) return <><div class="mk-doc"><ChatBtn c={c} l={l} d={c.myId()} /></div><div class="mk-tr">⏳ {c.tr('Фірма ще не підтвердила заявку. Їхати можна після підтвердження.')}</div></>;
  const pod: { url: string }[] = Array.isArray(l.pod) ? l.pod : [];
  let pay = null;
  if (l.inv) {
    const late = !l.paid_at && l.inv.due < today, days = Math.round((Date.now() - Date.parse(l.inv.due + 'T12:00:00')) / 864e5);
    pay = <div class={'mk-pay' + (late ? ' late' : '')}>
      <div>{LG ? ['🧾 ' + c.tr('Рахунок') + ' ' + l.inv.no + ' · ' + c.eur(l.inv.total), <br />] : null}{l.paid_at ? ['✓ ', <b>{c.tr('Оплачено')}</b>, ' ' + c.dmy(l.paid_at)] : late ? ['⚠️ ', <b>{c.tr('Прострочено на') + ' ' + days + ' ' + c.tr('дн.')}</b>] : ['💶 ' + c.tr('Оплата до') + ' ', <b>{c.dmy(l.inv.due)}</b>]}{!l.paid_at && l.pay_sent_at ? [<br />, '💸 ' + c.tr(LG ? 'ти позначив оплату' : 'логіст позначив оплату') + ' ' + c.dmy(l.pay_sent_at)] : null}</div>
      {LG ? (l.paid_at ? null : <button type="button" class="ml" style="padding:0" data-m="paysent" data-id={l.id}>{c.tr(l.pay_sent_at ? 'Скасувати позначку' : 'Я оплатив')}</button>)
        : l.paid_at ? <button type="button" class="ml" style="padding:0" data-m="unpaid" data-id={l.id}>{c.tr('Скасувати')}</button> : <Btn m="paid" cls="g" id={l.id}>✓ {c.tr('Гроші прийшли')}</Btn>}
    </div>;
  } else if (LG && l.status === 'delivered') pay = <div class="mk-tr">🧾 {c.tr(pod.length ? 'Рахунку від водія ще немає' : 'Чекаємо фото CMR і рахунок від водія')}</div>;
  return <>
    <div class="mk-doc">
      <ChatBtn c={c} l={l} d={LG ? l.other.id : c.myId()} />
      {!LG ? <button type="button" data-m="hist" data-id={l.id}>🕓 {c.tr('Історія')}</button> : null}
      <button type="button" data-m="ecmr" data-id={l.id}>✍️ e-CMR</button>
      {!LG && !l.crew && !l.order_ok_at ? <button type="button" class="hot" data-m="orderok" data-id={l.id}>✍️ {c.tr('Підтвердити заявку')}</button> : null}
      {!l.crew ? <button type="button" data-m="order" data-id={l.id}>📄 {c.tr('Заявка')}{l.order_ok_at ? ' ✓' : LG ? ' · ' + c.tr('не підтверджено') : ''}</button> : null}
      {LG && l.other.firm && l.other.firm.ins ? <a href={l.other.firm.ins} target="_blank" rel="noopener">🛡 {c.tr('Поліс CMR')}</a> : null}
      {pod.map((f, i) => <a href={f.url} target="_blank" rel="noopener">📎 CMR{pod.length > 1 ? ' ' + (i + 1) : ''}</a>)}
      {!LG && ['loaded', 'delivered'].includes(l.status) ? <button type="button" class={l.status === 'delivered' && !pod.length ? 'warn' : undefined} data-m="pod" data-id={l.id}>📷 {c.tr(pod.length ? 'Ще фото CMR' : 'Фото CMR')}</button> : null}
      {!LG && !l.crew && l.status === 'delivered' ? <button type="button" class={l.inv || !pod.length ? undefined : 'hot'} data-m="inv" data-id={l.id}>🧾 {l.inv ? c.tr('Рахунок') + ' ' + l.inv.no : c.tr('Виставити рахунок')}</button> : null}
      {LG && l.inv && l.inv.doc ? <button type="button" data-m="invview" data-id={l.id}>🧾 {c.tr('Рахунок')} {l.inv.no}</button> : null}
    </div>
    {pay}
    <Arrived c={c} l={l} />
  </>;
}

const NEXT: Record<string, [string, string]> = { taken: ['onway', 'Їду на завантаження'], onway: ['loaded', 'Завантажився'], loaded: ['delivered', 'Доставив'] };
function Hint({ c, l, today }: { c: MineCtx; l: AnyLoad; today: string }) {
  if (l.status !== 'delivered') return null; const pd = (l.pod || []).length;
  return <div class="mk-s">{!pd ? '📷 ' + c.tr('Додай фото CMR') : !l.inv ? '🧾 ' + c.tr('Виставити рахунок') : l.paid_at ? '✓ ' + c.tr('Оплачено') : l.inv.due < today ? <b style="color:#c93c3c">⚠️ {c.tr('Прострочено')}</b> : '💶 ' + c.tr('Оплата до') + ' ' + c.dmy(l.inv.due)}</div>;
}
const RouteBtn = ({ c, l }: { c: MineCtx; l: AnyLoad }) => <a class="mb w" href={c.go(l, l.status !== 'loaded' ? 'from' : 'to')} target="_blank" rel="noopener">🗺 {c.tr('Маршрут')}</a>;
function CrewSel({ c, l }: { c: MineCtx; l: AnyLoad }) {
  if (c.LG || l.crew || !c.crew.length || !active(l)) return null;
  return <><label style="margin-top:6px">👤 {c.tr('Хто їде')}</label><select data-crew={l.id}><option value="">{c.tr('Я сам')}</option>{c.crew.map((x) => <option value={x.id} selected={!!(l.crew_of && l.crew_of.id === x.id)}>{(x.name || '') + (x.vehicle ? ' · ' + x.vehicle : '')}</option>)}</select></>;
}

export function MineCard({ c, l }: { c: MineCtx; l: AnyLoad }) {
  const n = NEXT[l.status], load0 = l.status !== 'loaded', t = c.today(), o = l.other || {};
  return <Card c={c} l={l}
    short={() => <>
      <Summary c={c} l={l} tag={<Tag c={c} l={l} />}><div class="mk-s">🏢 {o.company || ''}{l.crew_of ? ' · 👤 ' + (l.crew_of.name || '') : ''}</div><Hint c={c} l={l} today={t} /></Summary>
      {n ? <div class="mk-b">{l.status === 'taken' && !l.order_ok_at ? (l.crew ? <div class="mk-s">⏳ {c.tr('Чекає підтвердження фірми')}</div> : <Btn m="orderok" cls="g" id={l.id}>✍️ {c.tr('Підтвердити заявку')}</Btn>) : <><RouteBtn c={c} l={l} /><Btn m="step" cls="g" id={l.id}>{c.tr(n[1])}</Btn></>}</div> : null}
    </>}
    full={() => <>
      <Head c={c} l={l} tag={<Tag c={c} l={l} />} />
      <div class="mk-s">🏢 {o.company || ''}{o.vat ? ' · ' + o.vat : ''}{o.name ? ' · ' + o.name : ''}{l.other ? [c.stars(o.stars), ' ', <button type="button" class="ml" style="padding:0" data-m="revs" data-id={l.id}>{c.tr('Відгуки')}</button>] : null}</div>
      <Trust c={c} t={o.trust} /><Note l={l} /><Docs c={c} l={l} today={t} /><CrewSel c={c} l={l} />
      {n ? <>
        <Contact c={c} l={l} />
        {load0 ? null : c.live ? <div class="mk-s">📡 {c.tr('Логіст бачить, де ти, навіть коли додаток закритий')}</div> : c.bgCan ? <div class="mk-s">📡 {c.tr('Логіст бачить тебе, лише поки додаток відкритий.')} <button type="button" class="ml" style="padding:0" data-m="live">{c.tr('Показувати постійно')}</button></div> : null}
        <div class="mk-b"><RouteBtn c={c} l={l} />{l.crew && l.status === 'taken' && !l.order_ok_at ? null : <Btn m="step" cls="g" id={l.id}>{c.tr(n[1])}</Btn>}</div>
        {load0 && !l.crew ? <Link c={c} m="cancel" t="Відмовитися від вантажу" id={l.id} red /> : null}
      </> : l.crew ? null : <Rate c={c} l={l} />}
    </>} />;
}

/** active loads (what needs attention first), offers that went to someone else, finished ones */
export function MineScreen({ c, mine, lost }: { c: MineCtx; mine: AnyLoad[]; lost: AnyLoad[] }) {
  const A = mine.filter(active), Z = mine.filter((l) => !active(l));
  const first = A.map((l, i): [AnyLoad, number] => [l, i]).sort((a, b) => Number(c.att(b[0]) > 0) - Number(c.att(a[0]) > 0) || a[1] - b[1]).map((x) => x[0]);
  return <>
    {A.length ? <div class="mk-list">{first.map((l) => <MineCard c={c} l={l} />)}</div> : <Empty c={c} t="Тут будуть вантажі, для яких логіст вибрав тебе." />}
    {lost.length ? <><h2>{c.tr('Не цього разу')}</h2>{lost.map((l) => <div class="mk-c"><div class="mk-r">{l.from_label} <i>→</i> {l.to_label}</div><div class="mk-s">{c.day(l.load_date)} · {c.eur(l.price!)}<br />{c.tr(l.cancelled ? 'Логіст скасував вантаж' : 'Логіст вибрав іншого водія')}</div></div>)}</> : null}
    {Z.length ? <><h2>{c.tr('Завершені')}</h2><div class="mk-list">{Z.map((l) => <MineCard c={c} l={l} />)}</div></> : null}
  </>;
}
