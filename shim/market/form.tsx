/* ＋ New load (or an offer to one driver): places, dates, stops, cargo, vehicle, price. Field ids (mk-…) are read by market.js when posting;
   the address search, kilometres and templates are wired there too. */
import { BODY, PACK, PAY, REQ, type Ctx } from './parts';

export interface Place { label: string; addr?: string; p?: [number, number]; manual?: boolean }
export interface StopIn { t: 'l' | 'u'; date?: string; time?: string; gone?: boolean }
export interface FormState { target?: string; name?: string; date?: string; udate?: string; weight?: string | number; price?: string | number; note?: string; priv?: string; who?: number | string; info?: any; stops?: StopIn[]; [k: string]: any }
export interface FormCtx extends Ctx { today: () => string; templates: { name: string }[]; hasPartners: boolean }

/** typed by hand and not found: from which town the kilometres are counted (or a question for it) */
export function Manual({ c, k, label, ask }: { c: Ctx; k: string; label?: string; ask?: boolean }) {
  return ask
    ? <><label for={'mk-t-' + k}>{c.tr('Яке це місто? Потрібно для кілометрів')}</label><input id={'mk-t-' + k} data-town={k} autoComplete="off" placeholder={c.tr('Місто або індекс')} /></>
    : <div class="mk-s">✓ {c.tr('Додано так, як написано. Кілометри рахую від')} <b>{label}</b> <button type="button" class="ml" style="padding:0 4px" data-m="town" data-id={k}>{c.tr('Змінити')}</button></div>;
}
function PlaceIn({ c, f, k, l }: { c: Ctx; f: FormState; k: string; l: string }) {
  const v: Place | undefined = f[k];
  return <>
    <label for={'mk-' + k}>{c.tr(l)}</label>
    <input id={'mk-' + k} data-pl={k} maxLength={200} autoComplete="off" value={v ? v.addr || v.label : ''} placeholder={c.tr('Адреса або місто')} />
    <div class="mk-ap" data-ap={k}>{v && v.manual ? <Manual c={c} k={k} label={v.label} /> : null}</div>
  </>;
}
function When({ c, k, v, l }: { c: FormCtx; k: string; v?: string; l: string }) {
  return <>
    <label for={`mk-${k}d`}>{c.tr(l)}</label><input id={`mk-${k}d`} type="date" min={c.today()} value={v || ''} />
    <div class="g2"><div><label for={`mk-${k}1`}>{c.tr('Час від')}</label><input id={`mk-${k}1`} type="time" /></div><div><label for={`mk-${k}2`}>{c.tr('Час до')}</label><input id={`mk-${k}2`} type="time" /></div></div>
  </>;
}
export function Stop({ c, f, st, j }: { c: Ctx; f: FormState; st: StopIn; j: number }) {
  const k = 's' + j;
  return <div class="mk-stop" data-si={String(j)} style={st.gone ? 'display:none' : undefined}>
    <div class="g2"><div><label for={'mk-st' + j}>{c.tr('Що там')}</label><select id={'mk-st' + j}><option value="l" selected={st.t === 'l'}>{c.tr('Завантаження')}</option><option value="u" selected={st.t === 'u'}>{c.tr('Вивантаження')}</option></select></div>
      <div style="display:flex;align-items:flex-end;justify-content:flex-end"><button type="button" class="ml r" data-m="stopdel" data-id={String(j)}>{c.tr('Прибрати')}</button></div></div>
    <PlaceIn c={c} f={f} k={k} l="Адреса" />
    <div class="g2"><div><label for={'mk-sd' + j}>{c.tr('Дата')}</label><input id={'mk-sd' + j} type="date" value={st.date || ''} /></div><div><label for={'mk-sh' + j}>{c.tr('Час')}</label><input id={'mk-sh' + j} type="time" value={st.time || ''} /></div></div>
  </div>;
}
const In = ({ c, k, l, v, ...x }: { c: Ctx; k: string; l: string; v?: unknown; [a: string]: any }) => <><label for={'mk-' + k}>{c.tr(l)}</label><input id={'mk-' + k} autoComplete="off" value={v == null ? '' : String(v)} {...x} /></>;
const Sel = ({ c, k, l, O, v }: { c: Ctx; k: string; l: string; O: Record<string, string>; v: string }) => <><label for={'mk-' + k}>{c.tr(l)}</label><select id={'mk-' + k}>{Object.keys(O).map((o) => <option value={o} selected={o === v}>{c.tr(O[o])}</option>)}</select></>;

export function LoadForm({ c, f }: { c: FormCtx; f: FormState }) {
  const i = f.info || {}, T = c.templates, req: string[] = i.req || [];
  return <>
    <button type="button" class="ml" data-m="close" style="padding:0 0 12px;font-size:15px">‹ {c.tr('Назад')}</button>
    <h1>{f.target ? c.tr('Вантаж для') + ' ' + (f.name || '') : c.tr('Новий вантаж')}</h1>
    {T.length ? <div class="mk-tpl"><select id="mk-tpl" aria-label={c.tr('Шаблони')}><option value="">📋 {c.tr('Із шаблону…')}</option>{T.map((t, j) => <option value={String(j)}>{t.name}</option>)}</select><button type="button" class="mb w" data-m="tpldel" style="width:auto;min-width:48px" aria-label={c.tr('Видалити шаблон')}>🗑</button></div> : null}
    <div class="mk-c"><h3>⬆️ {c.tr('Завантаження')}</h3><PlaceIn c={c} f={f} k="from" l="Звідки" /><When c={c} k="l" v={f.date} l="Дата завантаження" /></div>
    <div class="mk-c"><h3>⬇️ {c.tr('Вивантаження')}</h3><PlaceIn c={c} f={f} k="to" l="Куди" /><When c={c} k="u" v={f.udate} l="Дата вивантаження" /></div>
    <div class="mk-c"><h3>↕️ {c.tr('Проміжні точки')}</h3><div class="mk-stops">{(f.stops || []).map((st, j) => <Stop c={c} f={f} st={st} j={j} />)}</div><button type="button" class="ml" data-m="stopadd" style="padding:10px 0 0">＋ {c.tr('Додати завантаження або розвантаження')}</button></div>
    <div class="mk-c mk-km" style="display:none;font-weight:800" />
    <div class="mk-s" style="margin:0 4px 10px">🔒 {c.tr('На дошці видно лише місто. Точну адресу й твій телефон побачить водій, який візьме вантаж.')}</div>
    <div class="mk-c"><h3>📦 {c.tr('Вантаж')}</h3>
      <In c={c} k="cargo" l="Що везти" v={i.cargo} maxLength={80} placeholder={c.tr('Наприклад: меблі, запчастини')} />
      <div class="g2"><div><In c={c} k="weight" l="Вага разом, кг" v={f.weight} inputMode="numeric" /></div><div><In c={c} k="qty" l="Кількість" v={i.qty} inputMode="numeric" /></div></div>
      <Sel c={c} k="pack" l="Упаковка" O={PACK} v={i.pack || 'euro'} />
      <label>{c.tr('Розмір одного місця, см')}</label>
      <div class="g3">{([['l', 'Довжина'], ['w', 'Ширина'], ['h', 'Висота']] as const).map(([k, t]) => <div><input id={'mk-' + k} inputMode="numeric" aria-label={c.tr(t)} placeholder={c.tr(t)} value={String(i[k] || (i.pack || k === 'h' ? '' : k === 'l' ? 120 : 80))} /></div>)}</div>
      <div class="mk-s mk-ldm" />
    </div>
    <div class="mk-c"><h3>🚐 {c.tr('Яке авто потрібне')}</h3>
      <Sel c={c} k="body" l="Кузов" O={BODY} v={i.body || 'any'} />
      <div class="mk-tw" style={i.body === 'reefer' ? undefined : 'display:none'}><In c={c} k="temp" l="Температура" v={i.temp} maxLength={20} placeholder="+2…+8 °C" /></div>
      <div class="mk-rq">{Object.keys(REQ).map((k) => <button type="button" data-rq={k} aria-pressed={req.includes(k)} class={req.includes(k) ? 'on' : undefined}>{c.tr(REQ[k])}</button>)}</div>
    </div>
    <div class="mk-c"><h3>💶 {c.tr('Ціна й оплата')}</h3>
      <div class="g2"><div><In c={c} k="price" l="Ціна без ПДВ, €" v={f.price} inputMode="decimal" /></div><div><Sel c={c} k="pay" l="Оплата, днів" O={PAY} v={String(i.pay ?? 30)} /></div></div>
      <div class="mk-s mk-ek" />
      {c.hasPartners && !f.target ? <Sel c={c} k="who" l="Кому показати" O={{ 0: 'Усім на дошці одразу', 30: 'Спершу моїм водіям (30 хв)', 120: 'Спершу моїм водіям (2 год)' }} v={String(f.who || 0)} /> : null}
    </div>
    <div class="mk-c">
      <label for="mk-note" style="margin-top:0">{c.tr('Коментар для всіх')}</label><textarea id="mk-note" maxLength={600}>{f.note || ''}</textarea>
      <label for="mk-priv">🔒 {c.tr('Лише для водія, який візьме вантаж')}</label><textarea id="mk-priv" maxLength={400} placeholder={c.tr('Номер завантаження, контакт на складі, рампа')}>{f.priv || ''}</textarea>
      <div class="mk-err" /><button type="button" class="mb g" data-m="post">{c.tr(f.target ? 'Запропонувати' : 'Викласти')}</button>
      <div style="text-align:center"><button type="button" class="ml " data-m="tplsave">{c.tr('💾 Зберегти як шаблон')}</button></div>
    </div>
  </>;
}
