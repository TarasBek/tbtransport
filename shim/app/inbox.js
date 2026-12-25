/* inbox – cut out of shim/index.js; shared names come in through the imports below */
import { sb } from './core.js';
import { admPreview } from './admin.js';
import { tbDialog, tbxToast } from './dialogs.js';
import { MK } from '../index.js';
import { fbMarkSeen } from './push.js';
import { esc } from './ui.js';

/* ---------------- ideas from users: everyone can send, only the app owner (table app_admins) reads them ---------------- */
async function inboxCount(ov) {
  try {
    const { data: adm, error } = await sb.rpc('is_app_admin'); if (error || !adm) return;
    const row = ov.querySelector('#tbx-inbox'); if (row) row.style.display = '';
    const admRow = ov.querySelector('#tbx-adm'); if (admRow) { admRow.style.display = ''; admPreview(ov); }
    const tl = ov.querySelector('#tbx-tiles'); if (tl) tl.classList.add('four');
    MK.firmsCount(ov);
    const { count } = await sb.from('feedback').select('id', { count: 'exact', head: true }).eq('done', false);
    const el = ov.querySelector('#tbx-inbox-n'); if (el) { el.textContent = count ? count + ' нових' : 'від користувачів'; el.classList.toggle('new', !!count); }
  } catch (e) {}
}
function inboxView(ov) {
  fbMarkSeen();
  const main = ov.querySelector('.w'); main.style.display = 'none';
  const v = document.createElement('div'); v.className = 'w'; ov.appendChild(v); ov.scrollTop = 0;
  let list = [];
  const back = () => { v.remove(); main.style.display = ''; inboxCount(ov); };
  const dt = (x) => new Date(x).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const PG = { status: 'Статус', fahrtenbuch: 'Поїздки', ausgaben: 'Витрати', planer: 'Планер' };
  function draw(msg) {
    const open = list.filter((x) => !x.done), done = list.filter((x) => x.done);
    const item = (x) => `<div class="card" style="${x.done ? 'opacity:.55' : ''}">
        <div class="sm" style="margin:0 0 6px">${esc(x.email || '')} · ${esc(dt(x.created_at))}${x.page ? ' · ' + esc(PG[x.page] || x.page) : ''}</div>
        <div data-noi18n style="white-space:pre-wrap;overflow-wrap:anywhere;font-weight:600;font-size:15px;line-height:1.45">${esc(x.text)}</div>
        <div style="display:flex;gap:8px;margin-top:10px">
          <button class="btn" data-ia="done" data-id="${x.id}" style="height:40px;margin:0;flex:1;font-size:14px;${x.done ? 'background:#f3f1ec;color:#1c1d1f' : 'background:#178a4c'}">${x.done ? '↩ Повернути' : '✓ Зроблено'}</button>
          <button class="btn" data-ia="del" data-id="${x.id}" style="height:40px;margin:0;width:56px;font-size:14px;background:#f3f1ec;color:#c93c3c">🗑</button>
        </div></div>`;
    v.innerHTML = `<button class="tbx-link" data-ia="back" style="margin:0 0 10px;font-size:15px">‹ Кабінет</button>
      <h1>📬 Ідеї${open.length ? ' (' + open.length + ' нов.)' : ''}</h1>
      ${open.length ? '<button class="btn" data-ia="copy" style="margin:0 0 12px">📋 Копіювати нові для Claude</button>' : ''}
      ${msg ? '<div class="msg" style="color:#178a4c;margin:0 0 10px">' + esc(msg) + '</div>' : ''}
      ${list.length ? open.map(item).join('') + (done.length ? '<div class="sm" style="margin:16px 4px 8px">Зроблено</div>' + done.map(item).join('') : '') : '<div class="card pk-empty">Поки що ідей немає.</div>'}`;
  }
  async function load() {
    v.innerHTML = '<div class="card pk-empty">⏳ Завантажую…</div>';
    const { data, error } = await sb.from('feedback').select('*').order('created_at', { ascending: false }).limit(300);
    if (error) { v.innerHTML = '<button class="tbx-link" data-ia="back">‹ Кабінет</button><div class="card pk-empty">Не вдалося завантажити: ' + esc(error.message) + '</div>'; return; }
    list = data || []; draw();
  }
  v.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-ia]'); if (!b) return; const a = b.getAttribute('data-ia'), id = +b.getAttribute('data-id');
    if (a === 'back') return back();
    if (a === 'copy') {
      const open = list.filter((x) => !x.done);
      const txt = 'Ідеї користувачів TB Transport:\n\n' + open.map((x, i) => (i + 1) + ') ' + x.text + '\n   — ' + (x.email || '') + ', ' + dt(x.created_at) + (x.page ? ', ' + (PG[x.page] || x.page) : '')).join('\n\n');
      let ok = true; try { await navigator.clipboard.writeText(txt); } catch (e) { ok = false; }
      if (ok) draw('Скопійовано ✓ Встав у чат з Claude.'); else tbDialog({ title: 'Скопіюй вручну', value: txt, ok: 'Готово' });
      return;
    }
    const x = list.find((y) => y.id === id); if (!x) return;
    if (a === 'done') { const { error } = await sb.from('feedback').update({ done: !x.done }).eq('id', id); if (!error) { x.done = !x.done; draw(); } else tbxToast('Не вдалося: ' + error.message, 5000); }
    if (a === 'del') { if (!(await tbDialog({ title: 'Видалити цю ідею?', ok: 'Видалити', cancel: 'Скасувати', danger: true }))) return; const { error } = await sb.from('feedback').delete().eq('id', id); if (!error) { list = list.filter((y) => y.id !== id); draw(); } else tbxToast('Не вдалося: ' + error.message, 5000); }
  });
  load();
}

export { inboxCount, inboxView };
