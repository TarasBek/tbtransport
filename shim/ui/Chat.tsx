/* 💬 Chat of one load between the dispatcher and a driver – the first screen on Preact components.
   Looks the same as before (classes .mk-chat …). Messages typed without signal wait in chatQueue and go out by themselves. */
import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { chatQueue, flushChat, type QueuedMsg } from '../chat/queue';

export interface ServerMsg { id: number | string; me: boolean; txt: string; at: string }
export interface ChatDeps {
  rpc: (fn: string, args?: Record<string, unknown>) => Promise<any>;
  tr: (s: string) => string;
  isNetErr: (e: unknown) => boolean;
  toast: (text: string, ms?: number) => void;
  fail: (e: unknown) => unknown;
}
export interface ChatProps { load: string; driver: string; title: string; logist: boolean; deps: ChatDeps; onClose: () => void; api: { pull?: () => void } }

const QUICK = { logist: ['Коли будеш на завантаженні?', 'Надішли, будь ласка, фото CMR', 'Дякую!'], driver: ['Я на місці', 'Запізнююсь приблизно на 30 хв', 'Завантажився, їду', 'Вивантажив', 'Дякую!'] };
const when = (at: string) => new Date(at).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

export function Chat({ load, driver, title, logist, deps, onClose, api }: ChatProps) {
  const { rpc, tr, isNetErr, toast, fail } = deps;
  const [msgs, setMsgs] = useState<ServerMsg[]>([]);
  const [waiting, setWaiting] = useState<QueuedMsg[]>(() => chatQueue.thread(load, driver));
  const [text, setText] = useState('');
  const list = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null);
  const sendOne = (m: QueuedMsg) => rpc('tb_msg_send', { p_id: m.load, p_driver: m.driver, p_text: m.txt });
  const reQueue = () => setWaiting(chatQueue.thread(load, driver));

  const pull = async () => {
    try { const m: ServerMsg[] = await rpc('tb_msgs_get', { p_id: load, p_driver: driver }); setMsgs((old) => (JSON.stringify(old.map((x) => x.id)) === JSON.stringify(m.map((x) => x.id)) ? old : m)); }
    catch (e) { console.warn('chat', e); }
  };
  api.pull = pull;

  useEffect(() => {
    pull().then(() => flushChat(sendOne, isNetErr)).then(() => { reQueue(); pull(); });
    const t = setInterval(() => { if (!document.hidden) pull(); }, 6000);
    const online = () => setTimeout(() => flushChat(sendOne, isNetErr).then(() => { reQueue(); pull(); }), 1500);
    window.addEventListener('online', online);
    return () => { clearInterval(t); window.removeEventListener('online', online); };
  }, []);
  useEffect(() => { const l = list.current; if (l) l.scrollTop = l.scrollHeight; }, [msgs, waiting]);

  async function send(raw: string) {
    const t = raw.trim(); if (!t) return;
    const q = chatQueue.add(load, driver, t); reQueue(); /* first into the waiting list, so nothing is lost if the signal drops right now */
    try { await sendOne(q); chatQueue.remove(q.id); }
    catch (e) { if (!isNetErr(e)) { chatQueue.remove(q.id); fail(e); } else toast('⏳ ' + tr('Немає інтернету – повідомлення надішлеться саме'), 3000); }
    reQueue(); pull();
  }

  const all = msgs.filter((m) => !String(m.id).startsWith('x')).map((m) => ({ ...m, wait: false })).concat(waiting.map((w) => ({ id: w.id, me: true, txt: w.txt, at: w.at, wait: true })));
  return (
    <div class="mk-chat" data-noi18n="">
      <div class="mk-chh"><button type="button" aria-label={tr('Закрити')} onClick={onClose}>←</button><b>💬 {title}</b></div>
      <div class="mk-chl" ref={list}>
        {all.length ? all.map((m) => (
          <div key={m.id} class={'mk-m' + (m.me ? ' me' : '')}>
            {m.txt.split('\n').map((line, i) => (i ? [<br />, line] : line))}
            <small>{m.wait ? '⏳ ' + tr('надішлеться, коли буде інтернет') : when(m.at)}</small>
          </div>
        )) : <div class="mk-s" style="text-align:center;margin-top:30px">{tr('Тут можна домовитися про деталі. Друга сторона отримає сповіщення.')}</div>}
      </div>
      <div class="mk-chq">{(logist ? QUICK.logist : QUICK.driver).map((q) => <button type="button" onClick={() => send(tr(q))}>{tr(q)}</button>)}</div>
      <form class="mk-chf" onSubmit={(e) => { e.preventDefault(); const t = text; setText(''); send(t); input.current && input.current.focus(); }}>
        <input ref={input} maxLength={1000} autoComplete="off" enterKeyHint="send" placeholder={tr('Повідомлення')} aria-label={tr('Повідомлення')} value={text} onInput={(e) => setText((e.target as HTMLInputElement).value)} />
        <button type="submit" aria-label={tr('Надіслати')}>➤</button>
      </form>
    </div>
  );
}

/** opens the chat over the page; returns pull() for instant refresh and close() */
export function openChat(p: Omit<ChatProps, 'onClose' | 'api'> & { onClosed: () => void }) {
  const host = document.createElement('div'); document.body.appendChild(host);
  const api: { pull?: () => void } = {};
  const close = () => { render(null, host); host.remove(); p.onClosed(); };
  render(<Chat {...p} api={api} onClose={close} />, host);
  return { pull: () => api.pull && api.pull(), close };
}
/** sends messages that waited for the internet (also when no chat is open) */
export const flushWaiting = (deps: Pick<ChatDeps, 'rpc' | 'isNetErr'>) => flushChat((m) => deps.rpc('tb_msg_send', { p_id: m.load, p_driver: m.driver, p_text: m.txt }), deps.isNetErr);
