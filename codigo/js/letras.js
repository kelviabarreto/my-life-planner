/* A letra de cada lugar de escrever. Todo campo de texto tem data-l="<lugar>", e onde o texto aparece depois leva o mesmo data-l.
   A escolha vale para o lugar (todas as metas, todas as tarefas), não para um texto só. Fica em config/letras: {<lugar>: fonte ou 'auto', todos: fonte ou 'auto'}.
   As cores ficam do mesmo jeito em config/cores: {<lugar>: '#rrggbb' ou 'auto', todos}.
   'auto' é a letra ou a cor do planner, escolhida em Personalizar. Para um campo novo, basta pôr o data-l. */
import { $, esc, icon } from './util.js';
import * as store from './store.js';
import { loadFont, current, contrast, PRESETS } from './theme.js';
import { fonts, fontGroups, lettersHtml } from './mural.js';
const DOC = 'config/letras', START = { 'diario-diary': 'Satisfy', 'diario-best': 'Satisfy', 'diario-think': 'Satisfy', 'diario-thanks': 'Satisfy' }; // o Diário já começa manuscrito
const all = () => store.get(DOC) || {}, known = f => f === 'auto' || fonts().includes(f), pickOf = (...l) => l.find(known);
const letterOf = k => { const s = all(); return pickOf(s[k], s.todos, START[k]) || 'auto'; };
const TINT = 'config/cores', tints = () => store.get(TINT) || {}, hue = c => c === 'auto' || /^#[0-9a-f]{6}$/i.test(c || ''), tintOf = k => [tints()[k], tints().todos].find(hue) || 'auto';
const script = f => fontGroups()[0][1].includes(f);
const css = f => `font-family:"${f}",${script(f) ? 'cursive' : 'sans-serif'}!important;${script(f) ? 'font-size-adjust:.47;font-weight:400!important;' : ''}`; // letra de mão é miúda: iguala a altura para dar para ler

/* Uma cor que sumiria no fundo do tema (escura no tema escuro, clara no claro) é misturada com a cor do texto. O fundo escuro do dia de hoje fica com a cor dele. */
const safe = c => { const b = current().colors?.bg, bg = hue(b) && b !== 'auto' ? b : PRESETS.vinho.colors.bg; return contrast(c, bg) < 3 ? `color-mix(in srgb,${c} 45%,var(--ink))` : c; };
const paintTint = (sel, c) => c === 'auto' ? '' : `${sel}:not(.wday.today *,.hnext *,.cface *){color:${safe(c)}!important}`;

const sheet = document.createElement('style'); document.head.append(sheet); let last = '';
export function paint() {
  const s = all(), own = Object.keys(s).filter(k => k !== 'todos' && /^[a-z0-9-]+$/i.test(k) && known(s[k])), one = (k, f) => { if (f === 'auto') return ''; loadFont(f); return `[data-l="${k}"]{${css(f)}}`; }, out = [];
  if (known(s.todos)) { if (s.todos !== 'auto') { loadFont(s.todos); out.push(`[data-l]${own.map(k => `:not([data-l="${k}"])`).join('')}{${css(s.todos)}}`); } }
  else for (const k in START) if (!own.includes(k)) out.push(one(k, START[k]));
  for (const k of own) out.push(one(k, s[k]));
  const c = tints(), mine = Object.keys(c).filter(k => k !== 'todos' && /^[a-z0-9-]+$/i.test(k) && hue(c[k])); if (hue(c.todos)) out.push(paintTint(`[data-l]${mine.map(k => `:not([data-l="${k}"])`).join('')}`, c.todos));
  for (const k of mine) out.push(paintTint(`[data-l="${k}"]`, c[k])); const t = out.join('\n'); if (t !== last) sheet.textContent = last = t;
}

/* O botão Letra aparece no campo em que se está escrevendo. */
const btn = document.createElement('button'); btn.type = 'button'; btn.id = 'ltb'; btn.setAttribute('aria-label', 'Escolher a letra e a cor'); btn.innerHTML = '<span aria-hidden="true">Aa</span>'; let field = null, timer = 0;
const box = document.createElement('dialog'); box.id = 'ltr'; box.setAttribute('aria-labelledby', 'lth'); document.body.append(box);
const canPick = e => e?.matches?.('input[data-l],textarea[data-l]') && !e.readOnly && !e.disabled;
function hide() { clearInterval(timer); field?.classList.remove('lt-on'); field = null; btn.remove(); }
function place() {
  if (!field?.isConnected || !field.offsetWidth) return hide(); const r = field.getBoundingClientRect(), host = btn.parentNode, d = host.id === 'dlg', o = d ? host.getBoundingClientRect() : { left: 0, top: 0 }, sx = d ? host.scrollLeft : scrollX, sy = d ? host.scrollTop : scrollY, area = field.tagName === 'TEXTAREA';
  btn.style.left = r.right - o.left + sx - btn.offsetWidth - (area ? 0 : 3) + 'px'; btn.style.top = (area ? r.top - btn.offsetHeight - 3 : r.top + (r.height - btn.offsetHeight) / 2) - o.top + sy + 'px';
}
document.addEventListener('focusin', e => {
  const t = e.target; if (t === btn || box.contains(t)) return; if (!canPick(t)) return hide(); if (t === field) return;
  hide(); field = t; if (t.tagName === 'INPUT') t.classList.add('lt-on'); ($('dlg').contains(t) ? $('dlg') : document.body).append(btn); place(); timer = setInterval(place, 250); // a página pode crescer enquanto se escreve
});
document.addEventListener('focusout', () => setTimeout(() => { const a = document.activeElement; if (field && a !== field && a !== btn && !box.open) hide(); }));
document.addEventListener('input', () => field && place()); addEventListener('resize', () => field && place()); addEventListener('hashchange', () => box.open && box.close());
btn.onpointerdown = e => e.preventDefault(); // o campo continua ativo e o teclado não fecha
let caret = [0, 0]; btn.onclick = () => { if (field) { caret = [field.selectionStart, field.selectionEnd]; open(field); } };

const nameOf = e => (e.labels?.[0] && [...e.labels[0].childNodes].filter(n => n.nodeType === 3).map(n => n.data).join(' ').trim()) || e.getAttribute('aria-label') || e.placeholder || 'este campo';
function open(e) {
  const k = e.dataset.l, text = e.value.trim().slice(0, 90) || 'Um dia de cada vez.'; let undo = null; fonts().forEach(loadFont);
  box.innerHTML = `<div class="edit"><div class="row between"><h2 id="lth">Letra e cor</h2><button type="button" class="sq" data-x aria-label="Fechar">${icon('x')}</button></div><p id="lts" data-l="${esc(k)}">${esc(text)}</p><p class="mute">Vale sempre em “${esc(nameOf(e).replace(/ \d+$/, ''))}”, no que já está escrito e no que você escrever depois.</p>
${lettersHtml(true, '<div class="fonts"><button type="button" data-ft="auto" style="font-size:16px">Letra do planner</button></div>')}
<div class="row between foot"><button type="button" id="ltall"></button><button type="button" class="main" data-x>Pronto</button></div><p class="mute" id="ltm" role="status"></p></div>`;
  const own = box.querySelector('.ownt'), draw = () => { const f = letterOf(k), c = tintOf(k), any = [...box.querySelectorAll('[data-tc]')].some(b => b.dataset.tc === c); box.querySelectorAll('[data-tc]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.tc || 'auto') === c)); own.classList.toggle('on', c !== 'auto' && !any); if (c !== 'auto') own.value = c; box.querySelectorAll('[data-ft]').forEach(b => b.setAttribute('aria-pressed', b.dataset.ft === f)); $('ltall').textContent = undo ? 'Desfazer' : 'Usar em todos os lugares'; };
  const change = (doc, v) => { undo = null; $('ltm').textContent = ''; store.edit(doc, { [k]: v }); paint(); draw(); }, spread = (doc, s, v) => store.edit(doc, { ...Object.fromEntries(Object.keys(s).map(n => [n, null])), todos: v });
  own.oninput = () => change(TINT, own.value);
  box.onclick = x => {
    if (x.target === box || x.target.closest('[data-x]')) return box.close(); const b = x.target.closest('button'); if (!b) return;
    if (b.dataset.ft) return change(DOC, b.dataset.ft); if (b.dataset.tc !== undefined) return change(TINT, b.dataset.tc || 'auto');
    if (undo) { store.edit(DOC, undo[0]); store.edit(TINT, undo[1]); undo = null; $('ltm').textContent = 'Voltou como estava.'; }
    else { const s = all(), c = tints(), f = letterOf(k), t = tintOf(k); undo = [s, c].map(x => ({ ...x, todos: x.todos ?? null })); spread(DOC, s, f); spread(TINT, c, t); $('ltm').textContent = 'Todos os lugares de escrever estão com esta letra e esta cor.'; }
    paint(); draw();
  };
  draw(); box.showModal(); box.scrollTop = 0;
}
box.addEventListener('close', () => { if (field?.isConnected) { field.focus({ preventScroll: true }); try { field.setSelectionRange(...caret); } catch {} place(); } else hide(); });
