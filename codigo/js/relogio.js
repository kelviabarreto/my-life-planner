/* Escolher horário no celular e no tablet. O relógio do sistema corta os botões em algumas telas, então o planner usa o dele: todo input[type=time] abre esta janela ao toque.
   Com mouse ou teclado continua o campo comum do navegador. O campo guarda HH:MM e avisa com input e change, como se a pessoa tivesse digitado. */
import { $, esc } from './util.js';
const touch = () => matchMedia('(pointer:coarse)').matches, p2 = n => String(n).padStart(2, '0');
let box = null;
function open(el) {
  if (box?.open) return; box ||= document.body.appendChild(Object.assign(document.createElement('dialog'), { id: 'clk' }));
  const [h0, m0] = /^\d\d:\d\d/.test(el.value) ? el.value.split(':').map(Number) : [null, null]; let h = h0, m = m0;
  const name = el.getAttribute('aria-label') || [...(el.labels?.[0]?.childNodes || [])].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(' ') || 'Horário';
  const grid = (k, l) => `<div class="ckg" data-g="${k}">${l.map(n => `<button type="button" data-${k}="${n}">${p2(n)}</button>`).join('')}</div>`;
  box.innerHTML = `<form novalidate><h2>${esc(name.replace(/\(opcional\)/, '').trim())}</h2><div class="ckv"><input id="ckh" inputmode="numeric" maxlength="2" autocomplete="off" aria-label="Hora" placeholder="--"><span>:</span><input id="ckm" inputmode="numeric" maxlength="2" autocomplete="off" aria-label="Minutos" placeholder="--"></div>
<b>Hora</b>${grid('h', Array.from({ length: 24 }, (_, i) => i))}<b>Minutos</b>${grid('m', Array.from({ length: 12 }, (_, i) => i * 5))}<p id="ckmsg" role="alert"></p><div class="ckf"><button type="button" id="ckx">Limpar</button><button type="button" id="ckc">Cancelar</button><button class="main">Definir</button></div></form>`;
  const H = $('ckh'), M = $('ckm'), f = box.firstChild, draw = skip => {
    if (skip !== H) H.value = h === null ? '' : p2(h); if (skip !== M) M.value = m === null ? '' : p2(m); $('ckmsg').textContent = '';
    f.querySelectorAll('[data-h]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.h === h)); f.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.m === m));
  }, put = v => { box.close(); if (el.value === v) return; el.value = v; for (const t of ['input', 'change']) el.dispatchEvent(new Event(t, { bubbles: true })); };
  const typed = (i, max) => { const v = i.value.replace(/\D/g, ''); if (i.value !== v) i.value = v; return v === '' ? null : +v <= max ? +v : NaN; };
  H.oninput = () => { h = typed(H, 23); draw(H); if (H.value.length === 2 && !isNaN(h)) M.select(); }; M.oninput = () => { m = typed(M, 59); draw(M); };
  H.onfocus = () => H.select(); M.onfocus = () => M.select();
  f.onclick = e => { const b = e.target.closest('[data-h],[data-m]'); if (!b) return; if (b.dataset.h) { h = +b.dataset.h; if (m === null) m = 0; } else m = +b.dataset.m; draw(); };
  f.onsubmit = e => { e.preventDefault(); if (h === null || isNaN(h) || isNaN(m)) { $('ckmsg').textContent = h === null ? 'Escolha a hora.' : 'Use a hora de 0 a 23 e os minutos de 0 a 59.'; return; } put(`${p2(h)}:${p2(m ?? 0)}`); };
  $('ckc').onclick = () => box.close(); $('ckx').onclick = () => put(''); box.onclick = e => { if (e.target === box) box.close(); };
  box.showModal(); document.activeElement?.blur(); draw();
}
const target = e => { const el = e.target.closest?.('input[type=time]'); return el && !el.disabled && touch() ? el : null; };
document.addEventListener('pointerdown', e => { const el = target(e); if (el) el.readOnly = true; }, true); // sem isto o Android abriria o relógio dele
document.addEventListener('click', e => { const el = target(e) || (touch() && e.target.closest?.('label')?.control?.type === 'time' ? e.target.closest('label').control : null); if (!el) return; e.preventDefault(); el.readOnly = true; open(el); }, true);
