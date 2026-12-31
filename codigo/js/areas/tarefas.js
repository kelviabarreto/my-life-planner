// Tarefas: hoje, semana, mês, mais para frente e concluídas, com categoria e inclusão rápida.
import { $, esc, today, plus, monday, MONTHS, date } from '../util.js';
import * as D from '../dados.js';
import { heading, html, taskRow, empty, near, br } from '../ui.js';
const TABS = { hoje: 'Hoje', semana: 'Semana', mes: 'Mês', depois: 'Futuras', feitas: 'Concluídas' };
let root = null, tab = 'hoje', cat = '', limit = 60;
export function mount(el) {
  root = el; limit = 60;
  el.innerHTML = `${heading('Tarefas')}<div class="seg fill" id="tt" role="group" aria-label="Período">${Object.entries(TABS).map(([k, n]) => `<button type="button" data-v="${k}">${n}</button>`).join('')}</div>
<form class="quick" id="qk"><input data-l="tarefa" name="t" maxlength="200" autocomplete="off" aria-label="Nova tarefa"><button class="main">Incluir</button></form><div class="row" style="margin-top:14px"><label class="row">Categoria<select id="cat" style="width:auto"></select></label></div><div id="out"></div>`;
  $('tt').onclick = e => { const v = e.target.dataset.v; if (v) location.hash = 'tarefas/' + v; };
  $('cat').onchange = e => { cat = e.target.value; refresh(); };
  $('qk').onsubmit = e => { e.preventDefault(); const i = e.target.t, t = i.value.trim(); if (!t) return i.focus(); const when = { hoje: 'dia', feitas: 'dia' }[tab] || tab; D.addTask({ t, when, date: D.keyFor(when, today()), cat }); i.value = ''; i.focus(); };
  $('out').onclick = e => { if (e.target.id === 'morebtn') { limit += 100; refresh(); } };
}
export function route(rest) { tab = rest in TABS ? rest : tab; refresh(); }
const group = (t, rows) => rows.length ? `<section><h2>${t}</h2>${rows.join('')}</section>` : '';
export function refresh() {
  if (!root?.isConnected || !$('out')) return;
  const n = today(), w = monday(n), m = n.slice(0, 7), own = l => l.filter(t => !cat || t.cat === cat), rows = (l, d) => own(l).map(t => taskRow(t, d));
  $('tt').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === tab));
  const C = D.cats(); if (cat && !C.includes(cat)) cat = ''; html($('cat'), `<option value="">Todas</option>${C.map(c => `<option ${c === cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}`);
  $('qk').hidden = tab === 'feitas'; $('qk').t.placeholder = { hoje: 'Nova tarefa para hoje', semana: 'Nova tarefa para esta semana', mes: 'Nova tarefa para este mês', depois: 'Algo para mais tarde' }[tab] || '';
  const days = (a, b) => { let s = ''; for (let d = a; d <= b; d = plus(d, 1)) s += group(near(d), rows(D.tasksOn(d), d)); return s; };
  let s = '';
  if (tab === 'hoje') s = group('Atrasadas', rows(D.late())) + group('Hoje', rows(D.tasksOn(n), n));
  if (tab === 'semana') s = group('Esta semana', rows(D.tasksIn('semana', w))) + days(w, plus(w, 6));
  if (tab === 'mes') s = group('Este mês', rows(D.tasksIn('mes', m + '-01'))) + days(m + '-01', m + '-' + D.lastDay(m));
  if (tab === 'depois') {
    const f = D.tasks().filter(t => t.date && t.date > n && !t.repeat && t.status !== 'feita' && (t.when !== 'dia' || t.date > n)).sort((a, b) => a.date.localeCompare(b.date)), by = new Map();
    for (const t of own(f)) { const k = t.when === 'dia' ? near(t.date) : t.when === 'semana' ? 'Semana de ' + br(t.date) : `Em ${MONTHS[date(t.date).getMonth()]} de ${t.date.slice(0, 4)}`; by.set(k, [...(by.get(k) || []), taskRow(t)]); }
    s = [...by].map(([k, r]) => group(k, r)).join('') + group('Sem data', rows(D.tasksIn('depois').filter(t => t.status !== 'feita'))) + group('Que se repetem', rows(D.tasks().filter(t => t.repeat && (!t.until || t.until >= n)), n));
  }
  if (tab === 'feitas') {
    const h = D.history().filter(([, t]) => !cat || t.cat === cat), by = new Map(); for (const [d, t] of h.slice(0, limit)) by.set(d, [...(by.get(d) || []), taskRow(t, d)]);
    s = [...by].map(([d, r]) => group(d ? near(d) : 'Sem data', r)).join('') + (h.length > limit ? '<button type="button" id="morebtn" style="margin-top:20px">Mostrar mais antigas</button>' : '');
  }
  html($('out'), s || empty({ hoje: 'Nada para hoje. Escreva a primeira tarefa acima.', feitas: 'As tarefas concluídas aparecem aqui.' }[tab] || 'Nenhuma tarefa aqui ainda.'));
}
