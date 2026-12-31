// Peças de tela usadas por várias áreas: linhas com marcação, tarefas, compromissos e campos ligados ao banco.
import { esc, icon, date, MONTHS, DAYS, cap, today, plus, monday } from './util.js';
import * as store from './store.js';
import * as D from './dados.js';

export const br = (d, year) => { const x = date(d); return `${x.getDate()} de ${MONTHS[x.getMonth()]}${year || d.slice(0, 4) !== today().slice(0, 4) ? ' de ' + x.getFullYear() : ''}`; };
export const near = d => d === today() ? 'Hoje' : d === plus(today(), 1) ? 'Amanhã' : d === plus(today(), -1) ? 'Ontem' : `${cap(DAYS[date(d).getDay()])}, ${br(d)}`;

/* Barra de data, igual em todas as áreas: voltar, data em uma linha só, avançar e o atalho para hoje. Nada muda de lugar quando o texto muda;
   o que não vale no momento (avançar para o futuro, ir para hoje estando em hoje) fica apagado, mas continua ali.
   prev, next e now são atributos: 'href="#..."' vira link, o resto vira botão, e '' fica apagado. */
const D3 = d => cap(DAYS[date(d).getDay()].slice(0, 3)), M3 = d => MONTHS[date(d).getMonth()].slice(0, 3), Y = d => d.slice(0, 4);
export const dayTitle = d => { const n = near(d); return ['Hoje', 'Amanhã', 'Ontem'].includes(n) ? `${n}, ${+d.slice(8)} de ${MONTHS[date(d).getMonth()]}` : `${D3(d)}, ${+d.slice(8)} ${Y(d) === Y(today()) ? 'de ' + MONTHS[date(d).getMonth()] : M3(d) + ' ' + Y(d)}`; };
export const weekTitle = d => { const a = monday(d), b = plus(a, 6), y = Y(today()), far = Y(a) !== y && Y(b) !== y, one = a.slice(0, 7) === b.slice(0, 7); return far ? `${+a.slice(8)}${one ? '' : ' ' + M3(a)} a ${+b.slice(8)} ${M3(b)} ${Y(b)}` : one ? `${+a.slice(8)} a ${+b.slice(8)} de ${MONTHS[date(b).getMonth()]}` : `${+a.slice(8)} ${M3(a)} a ${+b.slice(8)} ${M3(b)}`; };
export const monthTitle = d => `${cap(MONTHS[date(d).getMonth()])} de ${Y(d)}`;
export function dateBar(t, { prev = '', next = '', now = '', text = 'Hoje', id = '', names = ['Anterior', 'Próximo'] }) {
  const b = (a, cls, inner, label = '') => { const l = label && `aria-label="${label}"`; return !a ? `<button type="button" class="${cls}" ${l} disabled>${inner}</button>` : a.startsWith('href') ? `<a class="${cls === 'dnow' ? 'btn dnow' : cls}" ${a} ${l}>${inner}</a>` : `<button type="button" class="${cls}" ${a} ${l}>${inner}</button>`; };
  return `<div class="dnav">${b(prev, 'sq', icon('left'), names[0])}<h2 ${id && `id="${id}"`}>${t}</h2>${b(next, 'sq', icon('right'), names[1])}${b(now, 'dnow', text)}</div>`;
}

/* Sair de um campo de texto direto para um botão salva o campo e redesenha a tela. Se isso acontece com o dedo ainda no botão,
   ele é trocado antes do clique e o toque se perde. Por isso, nesse caso, o desenho espera o dedo sair: calm(refresh). */
let held = 0; const queue = new Set(), TYPED = 'textarea,select,input:not([type=checkbox],[type=radio],[type=range],[type=color],[type=file])';
const free = () => { held = 0; const l = [...queue]; queue.clear(); l.forEach(fn => fn()); };
export function calm(fn) { if (Date.now() - held >= 3000) return fn(); if (!queue.size) setTimeout(() => queue.size && free(), 3000); queue.add(fn); }
addEventListener('pointerdown', () => { held = document.activeElement?.matches(TYPED) ? Date.now() : 0; }, true);
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { const h = held; if (h) setTimeout(() => held === h && free(), 150); }, true);
addEventListener('click', () => { if (held) { held = 0; setTimeout(free); } }, true);

/* Troca o conteúdo só quando mudou, sem perder o foco (data-k identifica cada controle). */
export function html(el, s) {
  if (!el || el.dataset.h === s) return; const f = el.contains(document.activeElement) && document.activeElement.dataset.k;
  el.dataset.h = s; el.innerHTML = s; if (f) [...el.querySelectorAll('[data-k]')].find(x => x.dataset.k === f)?.focus();
}
const ck = (on, label, attrs = '') => `<button type="button" class="ck" aria-pressed="${!!on}" aria-label="${esc(label)}" ${attrs}>${icon('check')}</button>`;

export function taskRow(t, d) {
  const done = D.isDone(t, d), s = D.subs(t, d), meta = [t.pri ? `<b>${D.PRI[t.pri]}</b>` : '', !done && t.status === 'andamento' ? 'Em andamento' : '', t.time || '', t.when === 'dia' && t.date && !t.repeat && t.date < today() && !done ? 'era para ' + br(t.date) : '', esc(t.cat || ''), t.goal ? esc((g => g && !g.gone && location.hash !== '#metas/' + t.goal ? g.t : '')(store.get('goals/' + t.goal))) : '', s.length ? `${s.filter(x => x.done).length} de ${s.length} etapas` : '', t.repeat ? D.REPEAT[t.repeat].toLowerCase() : ''].filter(Boolean).join(' · ');
  return `<div class="item ${done ? 'done' : ''}">${ck(done, 'Concluir ' + t.t, `data-task-ck="${esc(t.id)}" data-d="${d || ''}" data-k="c${esc(t.id)}"`)}<button type="button" class="open" data-task="${esc(t.id)}" data-d="${d || ''}" data-k="t${esc(t.id)}"><span data-l="tarefa">${esc(t.t)}</span>${meta ? `<small>${meta}</small>` : ''}</button></div>`;
}
export const eventRow = (e, d, full) => `<div class="item"><span class="hour">${full ? esc(full) : e.time || 'Dia todo'}</span><button type="button" class="open" data-event="${esc(e.id)}" data-d="${d}" data-k="e${esc(e.id)}${d}"><span data-l="compromisso">${esc(e.t)}</span><small>${[D.KINDS[e.kind] || '', e.time && e.until_t ? 'até ' + e.until_t : '', esc(e.place || '')].filter(Boolean).join(' · ')}</small></button></div>`;
export const holidayRow = (n, when) => `<div class="item"><span class="hour">${when || 'Feriado'}</span><span class="open"><span>${esc(n)}</span></span></div>`;
// Botão discreto ao lado do título; quem abre a decoração é js/app.js.
export const heading = t => `<div class="row hhead"><h1>${t}</h1>${decBtn}</div>`;
export const seg = (id, label, o, v, cls = '') => `<div class="seg ${cls}" id="${id}" role="group" aria-label="${label}">${Object.entries(o).map(([k, n]) => `<button type="button" data-v="${k}" aria-pressed="${k === v}">${n}</button>`).join('')}</div>`;
export const meter = (pct, label = '') => `<div class="prog" ${label ? `role="img" aria-label="${esc(label)}"` : ''}><i style="width:${Math.min(100, Math.max(0, pct))}%"></i></div>`;
/* Prazo de meta ou de etapa, na lista de um dia (x vem de metas.dueOn). */
export const dueRow = (x, when = 'Prazo') => `<div class="item"><span class="hour">${when}</span><a class="open" href="#metas/${esc(x.id)}" data-k="g${esc(x.id + x.t)}"><span data-l="meta">${esc(x.t)}</span><small>${esc(x.sub)}</small></a></div>`;
/* Barras de uma medida só: list = [{name, short, v, text}]. A maior ocupa a altura toda. */
export function bars(list, label) { const top = Math.max(...list.map(x => x.v), 1); return `<div class="hbars" role="img" aria-label="${esc(label + ': ' + (list.filter(x => x.v).map(x => `${x.name} ${x.text}`).join(', ') || 'nada registrado'))}">${list.map(x => `<div title="${esc(x.name)}${x.v ? ': ' + esc(x.text) : ''}"><u><b>${x.v ? esc(x.tip ?? x.text) : ''}</b><i style="height:${x.v / top * 100}%"></i></u><small>${esc(x.short)}</small></div>`).join('')}</div>`; }
export const MOODS = [['Muito mal', 'M8 17q4-5 8 0'], ['Mal', 'M8 16.500q4-3 8 0'], ['Normal', 'M8 15.500h8'], ['Bem', 'M8 14.500q4 3 8 0'], ['Muito bem', 'M7.500 14q4.500 6 9 0']];
export const face = i => `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.500"/><path d="M9 9.500v.6M15 9.500v.6"/><path d="${MOODS[i][1]}"/></svg>`;
export const moods = () => `<div class="moods" id="mood" role="group" aria-label="Como me senti">${MOODS.map(([n], i) => `<button type="button" data-v="${i + 1}">${face(i)}<small>${n}</small></button>`).join('')}</div>`;
export const decBtn = `<button type="button" class="btn-dec soft" data-decorar aria-label="Decorar">${icon('decorar')}<span>Decorar</span></button>`;
export const empty = t => `<p class="mute none">${t}</p>`;

/* Linhas de texto com marcação, salvas em um campo do tipo lista. Sempre há uma linha em branco no fim (ou um número fixo). */
export function lines(el, o) {
  el.classList.add('lines'); const place = o.field === 'top' ? 'prioridade' : 'linhas-' + (/^q\d$/.test(o.field) ? 'goals' : o.field);
  const row = (x, i) => `<div class="prio">${ck(x.done, 'Feito')}<input type="text" data-l="${place}" maxlength="200" autocomplete="off" value="${esc(x.t)}" placeholder="${esc([].concat(o.ph)[i] ?? [].concat(o.ph).at(-1))}" aria-label="${esc(o.label)}" class="${x.done ? 'done' : ''}"></div>`;
  const read = () => { const a = [...el.children].map(r => ({ t: r.lastChild.value, done: r.firstChild.getAttribute('aria-pressed') === 'true' && !!r.lastChild.value.trim() })); return o.fixed ? a : a.filter(x => x.t.trim()); };
  const want = () => { const a = (store.get(o.doc)?.[o.field] || []).map(x => ({ t: x.t || '', done: !!x.done })); return o.fixed ? Array.from({ length: o.fixed }, (_, i) => a[i] || { t: '', done: false }) : a; };
  const save = () => store.edit(o.doc, { ...o.base, [o.field]: read() });
  el.oninput = e => { save(); if (!o.fixed && el.lastChild.contains(e.target)) el.insertAdjacentHTML('beforeend', row({ t: '', done: false }, 9)); };
  el.onclick = e => { const b = e.target.closest('.ck'); if (!b) return; if (!b.nextSibling.value.trim()) return b.nextSibling.focus(); const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); b.nextSibling.classList.toggle('done', on); save(); };
  el.onkeydown = e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); e.target.parentNode.nextSibling?.lastChild.focus(); } };
  el.addEventListener('focusout', () => setTimeout(() => calm(draw)));
  function draw() {
    if (!el.isConnected || (el.contains(document.activeElement) && document.activeElement.tagName === 'INPUT')) return;
    const w = want(); if (el.children.length === w.length + (o.fixed ? 0 : 1) && JSON.stringify(read()) === JSON.stringify(o.fixed ? w : w.filter(x => x.t.trim()))) return;
    el.innerHTML = (o.fixed ? w : [...w, { t: '', done: false }]).map(row).join('');
  }
  draw(); return draw;
}
/* data-l é o lugar da letra: ver letras.js. */
/* Campo de texto ligado a um campo do banco: <textarea data-doc="days/2027-01-04" data-f="note">. */
export function bind(root) {
  root.addEventListener('input', e => { const { doc, f, date: d } = e.target.dataset; if (doc) store.edit(doc, { ...(d && { date: d }), [f]: e.target.value }); });
  return () => root.querySelectorAll('[data-doc]').forEach(e => { const v = store.get(e.dataset.doc)?.[e.dataset.f] || ''; if (e !== document.activeElement && e.value !== v) e.value = v; });
}
