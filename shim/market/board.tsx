/* 📋 Driver's board: filters, the list (or the map) of open loads, an empty board that still helps.
   boardItems() is plain logic (tested without a browser); the screen is drawn from components. */
import { Btn, Card, ChatBtn, Empty, Head, Link, Net, Note, Summary, Trust, BODY, type AnyLoad, type Ctx } from './parts';
import { filterCount, type BoardItem, type Filters } from './board-logic';
export { boardItems, filterCount, hay } from './board-logic';
export type { BoardItem, Filters } from './board-logic';

export interface BoardCtx extends Ctx { F: Filters; R: number; back: AnyLoad | null; alerts: any[] | null; alertTxt: (a: any) => string; stats: { drivers: any; logists: any; week: any } | null; selKey: string | null }
const keyOf = (l: AnyLoad) => l.from_lat + ',' + l.from_lng;
const tagOf = (c: Ctx, l: AnyLoad) => (l.direct ? <span class="mk-tag b">{c.tr('Особисто тобі')}</span> : l.first ? <span class="mk-tag g">⭐ {c.tr('Спершу для своїх водіїв')}</span> : null);

function BidLine({ c, l }: { c: Ctx; l: AnyLoad }) {
  return <>
    {l.my_bid ? <div class="mk-s"><b>{c.tr('Ти запропонував')} {c.eur(l.my_bid)}</b> · {l.my_bid_no ? <span style="color:#c93c3c">{c.tr('логіст відхилив, можеш запропонувати іншу')}</span> : c.tr('логіст вибирає водія')}</div> : null}
    {l.my_counter ? <div class="mk-pay"><div>↔️ {c.tr('Логіст пропонує')} <b>{c.eur(l.my_counter)}</b></div><Btn m="cok" cls="g" id={l.id}>{c.tr('Погоджуюсь')}</Btn></div> : null}
    {l.my_bid || l.direct ? <div class="mk-doc"><ChatBtn c={c} l={l} d={c.myId()} /></div> : null}
  </>;
}
const Acts = ({ c, l }: { c: Ctx; l: AnyLoad }) => <div class="mk-b">
  {l.price && Number(l.my_bid) !== Number(l.price) ? <Btn m="take" cls="g" id={l.id}>{c.tr('Беру')}</Btn> : null}
  <Btn m="bid" cls={l.price ? 'w' : ''} id={l.id}>{c.tr(l.my_bid ? 'Змінити ціну' : 'Своя ціна')}</Btn>
  {l.direct ? <Btn m="no" cls="w" id={l.id}>{c.tr('Ні')}</Btn> : null}
</div>;

export function BoardCard({ c, it }: { c: Ctx; it: BoardItem }) {
  const { l, d } = it;
  return <Card c={c} l={l} cls={l.direct ? 'me' : ''}
    full={() => <>
      <Head c={c} l={l} tag={tagOf(c, l)} />
      <Net c={c} l={l} d={d} />
      <div class="mk-s">{d != null ? [c.tr('До завантаження') + ' ~' + Math.round(d) + ' km', <br />] : null}🏢 {l.company || ''}{c.stars(l.stars)} <button type="button" class="ml" style="padding:0" data-m="revs" data-id={l.id}>{c.tr('Відгуки')}</button></div>
      <Trust c={c} t={l.trust} /><Note l={l} />
      <BidLine c={c} l={l} /><Acts c={c} l={l} />
      {l.my_bid && !l.my_bid_no ? <Link c={c} m="unbid" t="Забрати пропозицію" id={l.id} red /> : null}
    </>}
    short={() => <>
      <Summary c={c} l={l} tag={tagOf(c, l)}><Net c={c} l={l} d={d} />{d != null ? <div class="mk-s">{c.tr('До завантаження')} ~{Math.round(d)} km · 🏢 {l.company || ''}</div> : null}</Summary>
      <BidLine c={c} l={l} /><Acts c={c} l={l} />
    </>} />;
}

const Stats = ({ c }: { c: BoardCtx }) => (c.stats ? <div class="mk-kpi" style="margin:10px 0 0"><div><small>{c.tr('Водіїв')}</small><b>{c.stats.drivers}</b></div><div><small>{c.tr('Логістів')}</small><b>{c.stats.logists}</b></div><div><small>{c.tr('Вантажів за 7 днів')}</small><b>{c.stats.week}</b></div></div> : null);
export const Invite = ({ c, who }: { c: Ctx; who: 'logist' | 'driver' }) => <div class="mk-c mk-inv">
  <b>📨 {c.tr(who === 'logist' ? 'Знаєш логіста?' : 'Знаєш водіїв з бусами?')}</b>
  <div class="mk-s" style="margin:4px 0 10px">{c.tr(who === 'logist' ? 'Надішли йому посилання: його вантажі побачиш першим, а біржа швидше наповниться.' : 'Надішли їм посилання: що більше водіїв, то швидше беруть твої вантажі.')}</div>
  <Btn m="invite" cls="w">{c.tr('Запросити')}</Btn>
</div>;
/** a new exchange: an empty board must not look dead – what is there, an alert for new loads, «I'm free», an invite */
export function EmptyBoard({ c, filtered }: { c: BoardCtx; filtered: boolean }) {
  if (filtered) return <Empty c={c} t="Нічого не знайдено. Спробуй інші фільтри." />;
  return <>
    <div class="mk-c mk-e" style="text-align:left"><div style="font-size:30px">📭</div><b>{c.tr('Зараз вантажів немає')}</b><div class="mk-s" style="margin:4px 0 0">{c.tr('Біржа нова й росте. Ось що можна зробити:')}</div><Stats c={c} />
      <div style="height:12px" /><Btn m="alertnow" cls="g">🔔 {c.tr('Сповістити, коли з’явиться вантаж')}</Btn><div style="height:8px" /><Btn m="free" cls="w">🟢 {c.tr('Увімкнути «Я вільний»')}</Btn><div class="mk-s" style="margin:6px 0 0">{c.tr('Логісти побачать тебе на карті й запропонують вантаж самі.')}</div></div>
    <Invite c={c} who="logist" />
  </>;
}

export function BoardList({ c, items }: { c: BoardCtx; items: BoardItem[] }) {
  if (!items.length) return <EmptyBoard c={c} filtered={!!(c.R || c.F.q.trim() || filterCount(c.F) || c.F.back)} />;
  const cnt = <div class="mk-s" style="margin:0 4px 8px">{c.tr('Знайдено')}: {items.length}</div>;
  if (c.F.map) {
    const sel = c.selKey ? items.filter((x) => keyOf(x.l) === c.selKey) : [];
    return <>{cnt}<div class="mk-bmap" /><div class="mk-bsel">{sel.length ? sel.map((it) => <BoardCard c={c} it={it} />) : <div class="mk-s" style="text-align:center;margin:8px 0 14px">{c.tr('Натисни на ціну на карті, щоб побачити вантаж')}</div>}</div></>;
  }
  return <>{cnt}{items.map((it) => <BoardCard c={c} it={it} />)}{items.length < 5 ? <Invite c={c} who="logist" /> : null}</>;
}

/** filter bar + filter panel + the list */
export function BoardScreen({ c, items }: { c: BoardCtx; items: BoardItem[] }) {
  const F = c.F, n = filterCount(F), bk = c.back;
  const opt = (k: keyof Filters, v: string | number, t: string) => <option value={String(v)} selected={String(F[k]) === String(v)}>{c.tr(t)}</option>;
  return <>
    <div class="mk-fbar">
      <input id="mk-q" type="search" autoComplete="off" value={F.q} placeholder={c.tr('Пошук: місто, країна, вантаж')} aria-label={c.tr('Пошук')} />
      <button type="button" class="mb w" data-m="fmap" style="width:auto" aria-label={c.tr(F.map ? 'Список' : 'Карта')}>{F.map ? '☰' : '🗺'}</button>
      <button type="button" class="mb w" data-m="fopen" style="width:auto">⚙️{n ? ' ' + n : ''}</button>
    </div>
    {bk ? <button type="button" class={'mk-chip' + (F.back ? ' on' : '')} data-m="fback">🔁 {c.tr('Зворотний вантаж')}: {c.tr('біля')} {bk.to_label}</button> : null}
    <select data-f="km" aria-label={c.tr('Відстань')} style="margin-bottom:10px">{[0, 50, 100, 200, 500].map((x) => <option value={String(x)} selected={x === c.R}>{x ? c.tr('Завантаження ближче ніж') + ' ' + x + ' km' : c.tr('Будь-яка відстань')}</option>)}</select>
    {F.open ? <div class="mk-c mk-fp">
      <div class="g2"><div><label>{c.tr('Дата завантаження')}</label><select data-ff2="date">{opt('date', 'all', 'Будь-яка')}{opt('date', 'today', 'Сьогодні')}{opt('date', 'tomorrow', 'Завтра')}{opt('date', 'week', 'Найближчі 7 днів')}</select></div>
        <div><label>{c.tr('Мінімум €/км')}</label><select data-ff2="kmin">{opt('kmin', 0, 'Будь-яка ціна')}{[0.8, 1, 1.2, 1.5, 2].map((x) => <option value={String(x)} selected={+F.kmin === x}>≥ {x.toFixed(2)} €/km</option>)}</select></div></div>
      <div class="g2"><div><label>{c.tr('Кузов')}</label><select data-ff2="body">{opt('body', 'any', 'Будь-який')}{['van', 'tent', 'box', 'reefer'].map((k) => opt('body', k, BODY[k]))}</select></div>
        <div><label>{c.tr('Моя вантажність, кг')}</label><input data-ff2="wmax" inputMode="numeric" value={String(F.wmax || '')} placeholder="950" /></div></div>
      <label>{c.tr('Сортування')}</label><select data-ff2="sort">{opt('sort', 'near', 'Найближчі')}{opt('sort', 'new', 'Нові')}{opt('sort', 'date', 'За датою')}{opt('sort', 'price', 'Найдорожчі')}{opt('sort', 'pkm', 'Найкраще €/км')}</select>
      {n ? <div style="text-align:center"><Link c={c} m="freset" t="Скинути фільтри" /></div> : null}
      <div style="height:10px" /><Btn m="alertadd" cls="w">🔔 {c.tr('Сповіщати про нові такі вантажі')}</Btn>
      {c.alerts && c.alerts.length ? <><h4 style="margin:12px 0 4px">🔔 {c.tr('Мої сповіщення')}</h4>{c.alerts.map((x) => <div class="mk-li"><button type="button" class="ml" style="text-align:left;padding:6px 0" data-m="alertuse" data-id={x.id}>{c.alertTxt(x)}</button><button type="button" class="ml r" data-m="alertdel" data-id={x.id} aria-label={c.tr('Видалити')}>✕</button></div>)}</> : null}
    </div> : null}
    <div class="mk-list"><BoardList c={c} items={items} /></div>
  </>;
}
