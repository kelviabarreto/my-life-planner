// Calendário: páginas de dia, semana, mês e ano. O endereço diz onde está: #calendario/semana/2027-01-04.
import { $, esc, icon, cap, DAYS, MONTHS, iso, date, today, plus, monday } from '../util.js';
import * as store from '../store.js';
import * as D from '../dados.js';
import { habitBlock } from '../form-habito.js';
import { current } from '../theme.js';
import { mural } from '../mural.js';
import * as M from '../metas.js';
import * as T from '../tranca.js';
import { shut } from '../form-tranca.js';
import * as F from '../financas.js';
import { finRow } from '../form-financas.js';
import { html, dueRow, moods, lines, bind, taskRow, eventRow, holidayRow, empty, near, br } from '../ui.js';
const VIEWS = { dia: 'Dia', semana: 'Semana', mes: 'Mês', ano: 'Ano' }, S = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
let deco = null;
let root = null, view = 'mes', at = today(), draws = [], closed = false;
export const selected = () => at;
export const month = () => +at.slice(5, 7) - 1;
export const goMonth = m => { location.hash = `calendario/mes/${at.slice(0, 4)}-${String(m + 1).padStart(2, '0')}-01`; };
const go = (v, d) => { location.hash = `calendario/${v}/${d}`; };

export function mount(el) { root = el; }
export function route(rest) {
  const [v, d] = rest.split('/'), ok = /^\d{4}-\d\d-\d\d$/.test(d || '') && iso(date(d)) === d;
  view = v in VIEWS ? v : view; at = ok ? d : v in VIEWS ? at : today(); build();
}
function step(n) {
  if (view === 'dia') return go(view, plus(at, n)); if (view === 'semana') return go(view, plus(monday(at), 7 * n));
  const y = +at.slice(0, 4), m = +at.slice(5, 7) - 1; go(view, iso(view === 'mes' ? new Date(y, m + n, 1, 12) : new Date(y + n, 0, 1, 12)));
}
const title = () => { const d = date(at); if (view === 'dia') return `${cap(DAYS[d.getDay()])}, ${d.getDate()} de ${MONTHS[d.getMonth()]}`; if (view === 'mes') return `${cap(MONTHS[d.getMonth()])} de ${d.getFullYear()}`; if (view === 'ano') return String(d.getFullYear()); const a = monday(at), b = plus(a, 6), x = date(a), y = date(b); return x.getMonth() === y.getMonth() ? `${x.getDate()} a ${y.getDate()} de ${MONTHS[y.getMonth()]}` : `${x.getDate()} de ${MONTHS[x.getMonth()]} a ${y.getDate()} de ${MONTHS[y.getMonth()]}`; };
const area = (doc, f, label, ph, d) => `<section><h2><label for="f-${f}">${label}</label></h2><textarea data-l="${f === 'note' ? 'nota-dia' : 'pagina-' + f}" id="f-${f}" class="paper" maxlength="20000" data-doc="${doc}" data-f="${f}" ${d ? `data-date="${d}"` : ''} placeholder="${ph}"></textarea></section>`;
const block = (id, t, add = '') => `<section><div class="row between"><h2>${t}</h2>${add}</div><div id="${id}"></div></section>`;
const ALL = '<a href="#metas">Ver minhas metas</a>';
const plusEvent = (d, kind = '') => `<button type="button" class="quiet" data-new="event" data-d="${d}" ${kind ? `data-kind="${kind}"` : ''}>Adicionar</button>`, plusTask = (d, w) => `<button type="button" class="quiet" data-new="task" data-d="${d}" data-when="${w}">Adicionar</button>`;

function build() {
  if (!root?.isConnected) return; draws = []; deco?.destroy(); closed = T.locked();
  const w = monday(at), m = at.slice(0, 7), y = at.slice(0, 4), key = { dia: 'days/' + at, semana: 'weeks/' + w, mes: 'months/' + m, ano: 'years/' + y }[view];
  const body = {
    dia: `<div class="cols"><div>${block('l-top', 'Prioridades do dia')}${block('ev', 'Compromissos', plusEvent(at))}${block('fd', 'Contas do dia', '<a href="#financas/contas">Ver contas</a>')}${block('tk', 'Tarefas', plusTask(at, 'dia'))}${block('hb', 'Hábitos', '<a href="#habitos/hoje/' + at + '">Ver tudo</a>')}</div><div>${area(key, 'note', 'Anotações', '', at)}${closed ? `<section><h2>Gratidão e humor</h2><div id="dlock">${shut('Estão guardados com a senha do Diário.')}</div></section>` : `${area(key, 'thanks', 'Gratidão do dia', 'Pelo que você agradece hoje?', at)}<section><h2>Como me senti</h2>${moods()}</section>`}<section><h2>Nota para o meu dia</h2><div class="stars" id="score" role="group" aria-label="Nota do dia">${[1, 2, 3, 4, 5].map(i => `<button type="button" data-v="${i}" aria-label="${i} de 5">${icon('star')}</button>`).join('')}</div><p style="margin-top:18px"><a href="#diario/${at}">Escrever no diário deste dia</a></p></section></div></div>`,
    semana: `<div class="w7" id="w7"></div><div class="cols"><div>${block('l-goals', 'Metas da semana', ALL)}${block('l-pri', 'Prioridades')}${block('tk', 'Tarefas da semana', plusTask(w, 'semana'))}</div><div>${area(key, 'good', 'O que deu certo', '')}${area(key, 'hard', 'O que foi difícil', '')}${area(key, 'next', 'Para a próxima semana', '')}</div></div>`,
    mes: `<div class="grid7" id="mg"></div><div class="cols"><div>${block('l-goals', 'Objetivos do mês', ALL)}${block('l-projects', 'Projetos do mês')}${block('tk', 'Tarefas do mês', plusTask(m + '-01', 'mes'))}</div><div>${block('im', 'Datas importantes', plusEvent(m + '-01', 'importante'))}${area(key, 'review', 'Revisão do mês', 'O que marcou este mês?')}</div></div>`,
    ano: `<div class="y12" id="y12"></div><div class="cols"><div>${block('l-goals', 'Objetivos do ano', ALL)}${block('l-projects', 'Grandes projetos')}${block('im', 'Datas importantes', plusEvent(y === today().slice(0, 4) ? today() : y + '-01-01', 'importante'))}</div><div>${[1, 2, 3, 4].map(q => block('l-q' + q, `Metas de ${MONTHS[q * 3 - 3]} a ${MONTHS[q * 3 - 1]}`)).join('')}</div></div>`,
  }[view];
  root.innerHTML = `<div class="row between top"><div class="seg views" role="group" aria-label="Tipo de página">${Object.entries(VIEWS).map(([k, n]) => `<button type="button" data-v="${k}" aria-pressed="${k === view}">${n}</button>`).join('')}</div><div class="row"><button type="button" class="sq" id="cp" aria-label="Anterior">${icon('left')}</button><button type="button" id="ct">Hoje</button><button type="button" class="sq" id="cn" aria-label="Próximo">${icon('right')}</button></div></div><div class="row between"><h1 id="ch">${title()}</h1><div class="row"><button type="button" class="btn-dec soft" id="dec" aria-label="Decorar">${icon('decorar')}<span>Decorar</span></button>${view === 'dia' ? `<button type="button" class="sq" id="dfav" aria-label="Favoritar esta página">${icon('star')}</button>` : ''}</div></div>${view === 'dia' && D.holiday(at) ? `<p class="mute" style="margin-top:6px">${D.holiday(at)}</p>` : ''}${body}`;
  root.querySelector('.views').onclick = e => { const v = e.target.dataset.v; if (v) go(v, (view === 'mes' || view === 'ano') && at.slice(0, view === 'mes' ? 7 : 4) === today().slice(0, view === 'mes' ? 7 : 4) ? today() : at); };
  $('cp').onclick = () => step(-1); $('cn').onclick = () => step(1); $('ct').onclick = () => go(view, today());
  const L = (id, field, label, ph, fixed) => $(id) && draws.push(lines($(id), { doc: key, field, label, ph, fixed, base: view === 'dia' ? { date: at } : {} }));
  L('l-top', 'top', 'Prioridade', ['O mais importante', 'Depois', 'Se der tempo'], 3); L('l-goals', 'goals', 'Meta', ['Escreva uma meta', 'Mais uma']); L('l-pri', 'pri', 'Prioridade', ['Escreva uma prioridade', 'Mais uma']); L('l-projects', 'projects', 'Projeto', ['Escreva um projeto', 'Mais um']);
  for (const q of [1, 2, 3, 4]) L('l-q' + q, 'q' + q, 'Meta', ['Escreva uma meta', 'Mais uma']);
  const n = root.cloneNode(false); // troca o elemento para não acumular escutas da página anterior
  while (root.firstChild) n.append(root.firstChild); root.replaceWith(n); root = n; draws.push(bind(root));
  if (view === 'dia') for (const [id, f] of [['mood', 'mood'], ['score', 'score']]) if ($(id)) $(id).onclick = e => { const v = +e.target.closest('[data-v]')?.dataset.v; if (v) store.edit(key, { date: at, [f]: store.get(key)?.[f] === v ? 0 : v }); };
  if ($('dfav')) $('dfav').onclick = () => store.edit(key, { date: at, fav: !store.get(key)?.fav });
  // Adesivos presos aos blocos da página: título, seções, e os quadradinhos de cada dia ou mês.
  const me = root; deco = mural(me, { page: `calendario/${view}/${{ dia: at, semana: w, mes: m + '-01', ano: y + '-01-01' }[view]}`, bar: b => me.prepend(b), ink: () => current().colors.title, done: on => { $('dec').hidden = on; }, anchors: () => [
    ['ch', $('ch')], ...[...me.querySelectorAll('.cols section')].map(s => [s.querySelector('[id]:not(label)')?.id, s]), ...(closed && $('dlock') ? ['f-thanks', 'mood'].map(k => [k, $('dlock').parentNode]) : []), // trancado: as peças desses blocos ficam perto do lugar delas
   
    ...[...me.querySelectorAll('.wday')].map(e => [e.firstChild.dataset.k, e, { fy: true, s: 1 }]), ...[...me.querySelectorAll('.cell')].map(e => [e.firstChild.dataset.k, e, { fy: true, s: e.offsetWidth / 130 }]), ...[...me.querySelectorAll('.mini')].map(e => [e.dataset.k, e, { fy: true, s: e.offsetWidth / 230 }])] });
  $('dec').onclick = () => deco.edit(true);
  refresh();
}
export function leave() { deco?.destroy(); deco = null; root = null; }
const chips = d => [D.holiday(d) && `<span class="chip hol">${esc(D.holiday(d).replace(/ \(.*/, ''))}</span>`, ...D.eventsOn(d).map(e => `<button type="button" class="chip" data-l="compromisso" data-event="${esc(e.id)}" data-d="${d}" data-k="${esc(e.id)}${d}">${e.time ? `<b>${e.time}</b> ` : ''}${esc(e.t)}</button>`), ...D.tasksOn(d).map(t => `<button type="button" data-l="tarefa" class="chip task ${D.isDone(t, d) ? 'done' : ''}" data-task="${esc(t.id)}" data-d="${d}" data-k="${esc(t.id)}${d}">${esc(t.t)}</button>`), ...M.dueOn(d).map(x => `<a data-l="meta" class="chip due" href="#metas/${esc(x.id)}" data-k="g${esc(x.id)}${d}">Prazo: ${esc(x.t)}</a>`), ...F.dueOn(d).map(l => `<button type="button" class="chip due ${l.paid ? 'done' : ''}" data-fin="${esc(F.ref(l))}" data-k="f${esc(F.ref(l))}">${l.src === 'inv' ? '' : 'Conta: '}${esc(l.t)}</button>`)].filter(Boolean);
const tasksHtml = (list, none, d) => list.length ? list.map(t => taskRow(t, d)).join('') : empty(none);

export function refresh() {
  if (!root?.isConnected || !$('ch')) return; if (view === 'dia' && closed !== T.locked()) return build(); draws.forEach(f => f()); const now = today();
  if (view === 'dia') {
    const r = store.get('days/' + at) || {}, h = D.holiday(at);
    html($('ev'), (h ? holidayRow(h) : '') + D.eventsOn(at).map(e => eventRow(e, at)).join('') + M.dueOn(at).map(x => dueRow(x)).join('') || empty('Nenhum compromisso.')); { const l = F.dueOn(at); $('fd').closest('section').hidden = !l.length; html($('fd'), l.map(x => finRow(x)).join('')); } html($('tk'), tasksHtml(D.tasksOn(at), 'Nenhuma tarefa para este dia.', at));
    html($('hb'), habitBlock(at));
    $('mood')?.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === r.mood)); $('score').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v <= (r.score || 0))); $('dfav').setAttribute('aria-pressed', !!r.fav);
  }
  if (view === 'semana') {
    const w = monday(at);
    html($('w7'), S.map((s, i) => { const d = plus(w, i), p = store.get('days/' + d)?.top?.find(x => x.t?.trim() && !x.done); return `<div class="wday ${d === now ? 'today' : ''}"><a href="#calendario/dia/${d}" data-k="${d}"><span>${s}</span><b>${date(d).getDate()}</b></a>${p ? `<p data-l="prioridade" class="hand">${esc(p.t)}</p>` : ''}${chips(d).join('')}<button type="button" class="quiet add" data-new="event" data-d="${d}" aria-label="Adicionar em ${DAYS[date(d).getDay()]}">${icon('plus')}</button></div>`; }).join(''));
    html($('tk'), tasksHtml(D.tasksIn('semana', w), 'Nenhuma tarefa para a semana.'));
  }
  if (view === 'mes') {
    const m = at.slice(0, 7), a = monday(m + '-01'), n = Math.ceil(((date(m + '-01').getDay() + 6) % 7 + D.lastDay(m)) / 7) * 7;
    html($('mg'), S.map(s => `<span class="wh">${s}</span>`).join('') + Array.from({ length: n }, (_, i) => { const d = plus(a, i), c = chips(d), x = date(d); return `<div class="cell ${d.slice(0, 7) !== m ? 'out' : ''} ${d === now ? 'today' : ''}"><a href="#calendario/dia/${d}" data-k="${d}" aria-label="${x.getDate()} de ${MONTHS[x.getMonth()]}${c.length ? `, ${c.length} ${c.length === 1 ? 'anotação' : 'anotações'}` : ''}">${x.getDate()}</a>${c.slice(0, c.length > 3 ? 2 : 3).join('')}${c.length > 3 ? `<a class="chip more" href="#calendario/dia/${d}">mais ${c.length - 2}</a>` : ''}${c.length ? `<i class="dots">${c.slice(0, 3).map(() => '<u></u>').join('')}</i>` : ''}</div>`; }).join(''));
    html($('tk'), tasksHtml(D.tasksIn('mes', m + '-01'), 'Nenhuma tarefa para o mês.')); html($('im'), important(m + '-01', m + '-' + D.lastDay(m)));
  }
  if (view === 'ano') {
    const y = at.slice(0, 4);
    html($('y12'), MONTHS.map((n, i) => { const m = `${y}-${String(i + 1).padStart(2, '0')}`, off = (date(m + '-01').getDay() + 6) % 7; return `<a href="#calendario/mes/${m}-01" class="mini ${m === now.slice(0, 7) ? 'now' : ''}" data-k="${m}"><h3>${cap(n)}</h3><span class="mdays">${'<i></i>'.repeat(off)}${Array.from({ length: D.lastDay(m) }, (_, k) => { const d = `${m}-${String(k + 1).padStart(2, '0')}`; return `<i class="${d === now ? 'today' : D.holiday(d) || D.eventsOn(d).length ? 'has' : ''}">${k + 1}</i>`; }).join('')}</span></a>`; }).join(''));
    html($('im'), important(y + '-01-01', y + '-12-31'));
  }
  deco?.sync();
}
function important(a, b) {
  const out = []; for (let d = a; d <= b; d = plus(d, 1)) { const s = `${+d.slice(8)}/${d.slice(5, 7)}`; if (D.holiday(d)) out.push(holidayRow(D.holiday(d), s)); for (const e of D.eventsOn(d)) if (!['compromisso', 'consulta'].includes(e.kind) && (e.repeat || d === e.date || d === a) && !['dia', 'semana', 'quinzena'].includes(e.repeat)) out.push(eventRow(e, d, s)); out.push(...M.dueOn(d).map(x => dueRow(x, s))); }
  return out.join('') || empty('Nenhuma data importante.');
}
