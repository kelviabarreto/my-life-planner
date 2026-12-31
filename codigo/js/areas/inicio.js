// Início: dia, calendário, três prioridades, anotações, frase e semana. Um registro por dia em days/AAAA-MM-DD.
import { $, esc, icon, cap, guard, DAYS, MONTHS, iso, date, today, plus, monday, toast } from '../util.js';
import * as store from '../store.js';
import { prefs, setPrefs, current } from '../theme.js';
import * as D from '../dados.js';
import { habitBlock, habitSummary } from '../form-habito.js';
import * as M from '../metas.js';
import { goalCard } from '../form-meta.js';
import { finHome } from '../form-financas.js';
import { dueOn } from '../financas.js';
import { mural } from '../mural.js';
import { html as rows, dueRow, taskRow, eventRow, holidayRow } from '../ui.js';
let deco = null, sel = today(), month = sel.slice(0, 7), root = null;
const PHRASES = ['Um dia de cada vez.', 'Feito é melhor que perfeito.', 'Pequenos passos também levam longe.'];
const S = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
const rec = d => store.get('days/' + d) || {};
const top = d => [0, 1, 2].map(i => ({ t: '', done: false, ...(rec(d).top || [])[i] }));
const full = d => top(d).some(x => x.t) || !!rec(d).note || D.eventsOn(d).length > 0 || D.tasksOn(d).length > 0 || guard(() => M.dueOn(d), []).length > 0 || guard(() => dueOn(d), []).length > 0;
export const selected = () => sel === today() ? null : sel;
export const follow = () => store.follow('days', 'days');
export function select(d) { sel = d; month = d.slice(0, 7); follow(d); refresh(); }
export function goMonth(m) { month = month.slice(0, 4) + '-' + String(m + 1).padStart(2, '0'); refresh(); }
export function newDay(old) { sel === old ? select(today()) : refresh(); }
const step = n => { const d = date(month + '-01'); d.setMonth(d.getMonth() + n); month = iso(d).slice(0, 7); follow(month + '-01'); refresh(); };
const phrases = () => { const p = (prefs().phrases || PHRASES).filter(Boolean); return p.length ? p : PHRASES; };

export function mount(el) {
  root = el;
  el.innerHTML = `<div class="row hhead"><h1 id="hi"></h1><button type="button" class="btn-dec soft" id="dec" aria-label="Decorar">${icon('decorar')}<span>Decorar</span></button><button type="button" id="back" hidden>Voltar para hoje</button></div>
<div class="home"><div><div class="card"><span class="big" id="num"></span><b id="dow"></b><div><span id="mon"></span><div class="meter"><i id="bar"></i></div><span id="sum"></span></div></div>
<div class="cal"><div class="row between"><button type="button" class="arrow" id="pm" aria-label="Mês anterior">${icon('left')}</button><h3 id="mname"></h3><button type="button" class="arrow" id="nm" aria-label="Próximo mês">${icon('right')}</button></div><div class="days" id="days"></div></div><section class="fhome"><div class="row between"><h2>Finanças</h2><a href="#financas">Ver tudo</a></div><div id="hfi"></div></section></div>
<div><h2 id="ptitle"></h2><div id="prios">${[0, 1, 2].map(i => `<div class="prio"><button type="button" class="ck" data-i="${i}" aria-label="Prioridade ${i + 1} feita">${icon('check')}</button><input data-l="prioridade" type="text" id="p${i}" maxlength="140" autocomplete="off" aria-label="Prioridade ${i + 1}" placeholder="${['O mais importante', 'Depois', 'Se der tempo'][i]}"></div>`).join('')}</div>
<section class="hhome"><div class="row between"><h2>Hábitos</h2><a id="hlink" href="#habitos">Ver tudo</a></div><p class="mute" id="hsum"></p><div id="hhb"></div></section>
<div class="agenda"><div><div class="row between"><h2>Compromissos</h2><button type="button" class="quiet" id="aev" data-new="event">Adicionar</button></div><div id="hev"></div></div><div><div class="row between"><h2>Tarefas</h2><button type="button" class="quiet" id="atk" data-new="task" data-when="dia">Adicionar</button></div><div id="htk"></div></div></div>
<section class="ghome gohome"><div class="row between"><h2>Metas em andamento</h2><a href="#metas">Ver tudo</a></div><div id="hgo"></div></section>
<div class="lower"><div><h2><label for="note">Anotações do dia</label></h2><textarea data-l="nota-dia" id="note" class="paper" maxlength="20000"></textarea></div>
<div class="note"><svg viewBox="0 0 20 44" aria-hidden="true"><path d="M5 12v20a5 5 0 0010 0V9a4 4 0 00-8 0v21a2 2 0 004 0V13" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round"/></svg><span data-l="frases" id="phrase"></span><button type="button" id="other">Outra frase</button></div></div>
<section><h2>Sua semana</h2><div class="week" id="week"></div></section></div></div>`;
  $('back').onclick = () => select(today()); $('pm').onclick = () => step(-1); $('nm').onclick = () => step(1);
  $('days').onclick = $('week').onclick = e => { const b = e.target.closest('[data-d]'); if (b) select(b.dataset.d); };
  $('prios').onclick = e => {
    const b = e.target.closest('.ck'); if (!b) return; const t = top(sel), x = t[b.dataset.i];
    if (!x.t.trim()) { $('p' + b.dataset.i).focus(); return toast('Escreva a prioridade antes de marcar.'); }
    x.done = !x.done; save({ top: t });
  };
  $('prios').oninput = e => { const i = +e.target.id[1], t = top(sel); t[i].t = e.target.value; if (!t[i].t.trim()) t[i].done = false; save({ top: t }); };
  $('note').oninput = e => save({ note: e.target.value });
  $('other').onclick = () => setPrefs({ phrase: ((prefs().phrase || 0) + 1) % phrases().length });
  deco = mural(el, { page: 'inicio', bar: b => el.prepend(b), ink: () => current().colors.title, done: on => { $('dec').hidden = on; }, anchors: () => [['hi', 'h1'], ['card', '.card'], ['cal', '.cal'], ['prios', '#prios'], ['habitos', '.hhome'], ['ag', '.agenda>div'], ['tk', '.agenda>div+div'], ['fin', '.fhome'], ['metas', '.gohome'], ['note', '.lower>div'], ['frase', '.note'], ['semana', '.week']].map(([k, q]) => [k, el.querySelector(q)]) });
  $('dec').onclick = () => deco.edit(true);
  refresh();
}
export function leave() { deco?.destroy(); deco = null; }
const save = p => store.edit('days/' + sel, { date: sel, ...p });
const put = (id, v) => { const e = $(id); if (e.value !== v && document.activeElement !== e || e.dataset.d !== sel) e.value = v; e.dataset.d = sel; };

/* Tarefas do dia, da semana e do mês. As que não têm dia certo ficam aqui até serem feitas, e no dia em que foram feitas. */
function tasks() {
  const w = monday(sel), m = sel.slice(0, 7), cur = sel === today(), open = l => l.filter(t => t.status !== 'feita' || t.doneAt === sel), day = [...(cur ? D.late().map(t => taskRow(t)) : []), ...D.tasksOn(sel).map(t => taskRow(t, sel))];
  const part = (t, l, to) => l.length ? `<h3 class="tgrp">${t}</h3>${l.slice(0, 5).map(x => taskRow(x)).join('')}${l.length > 5 ? `<a class="tmore" href="#tarefas/${to}">Ver mais ${l.length - 5}</a>` : ''}` : '';
  const more = part(cur ? 'Esta semana' : `Semana de ${+w.slice(8)}/${w.slice(5, 7)}`, open(D.tasksIn('semana', w)), 'semana') + part(m === today().slice(0, 7) ? 'Este mês' : cap(MONTHS[+m.slice(5) - 1]), open(D.tasksIn('mes', m + '-01')), 'mes');
  rows($('htk'), (more ? `<h3 class="tgrp">${cur ? 'Hoje' : 'Neste dia'}</h3>` : '') + (day.join('') || `<p class="mute none">Nada pendente${more ? ' para o dia' : ''}.</p>`) + more);
}

export function refresh() {
  if (!root?.isConnected || !$('hi')) return;
  const now = today(), d = date(sel), h = new Date().getHours(), t = top(sel), had = t.filter(x => x.t.trim()), ok = had.filter(x => x.done).length, name = prefs().name;
  $('hi').textContent = (h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite') + (name ? ', ' + name : '');
  $('back').hidden = sel === now;
  $('num').textContent = d.getDate(); $('dow').textContent = cap(DAYS[d.getDay()]) + (sel === now ? ', hoje' : ''); $('mon').textContent = cap(MONTHS[d.getMonth()]) + ' de ' + d.getFullYear();
  $('bar').style.width = (had.length ? ok / had.length * 100 : 0) + '%'; $('sum').textContent = had.length ? `${ok} de ${had.length} ${had.length === 1 ? 'prioridade feita' : 'prioridades feitas'}` : 'Nenhuma prioridade escrita';
  $('ptitle').textContent = sel === now ? 'Prioridades de hoje' : `Prioridades de ${d.getDate()} de ${MONTHS[d.getMonth()]}`;
  t.forEach((x, i) => { put('p' + i, x.t); $('p' + i).classList.toggle('done', x.done); root.querySelector(`.ck[data-i="${i}"]`).setAttribute('aria-pressed', x.done); });
  put('note', rec(sel).note || '');
  $('aev').dataset.d = $('atk').dataset.d = sel; const hol = D.holiday(sel);
  guard(() => rows($('hev'), (hol ? holidayRow(hol) : '') + D.eventsOn(sel).map(e => eventRow(e, sel)).join('') + guard(() => M.dueOn(sel), []).map(x => dueRow(x)).join('') || '<p class="mute none">Nada marcado.</p>'));
  guard(tasks);
  $('hlink').href = '#habitos/hoje/' + sel; guard(() => { rows($('hhb'), habitBlock(sel)); $('hsum').textContent = habitSummary(sel); });
  guard(() => rows($('hfi'), finHome()));
  guard(() => { const go = M.running(); rows($('hgo'), go.slice(0, 3).map(g => goalCard(g, true)).join('') + (go.length > 3 ? `<p class="mute" style="margin-top:10px">E mais ${go.length - 3} em andamento.</p>` : '') || '<p class="mute none">Nenhuma meta em andamento. Que tal escolher uma?</p>'); });
  $('phrase').textContent = phrases()[(prefs().phrase || 0) % phrases().length];
  const first = date(month + '-01'), a = monday(month + '-01'), n = Math.ceil(((first.getDay() + 6) % 7 + new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()) / 7) * 7;
  $('mname').textContent = cap(MONTHS[first.getMonth()]) + ' de ' + first.getFullYear();
  html('days', S.map(s => `<span>${s[0].toUpperCase()}</span>`).join('') + Array.from({ length: n }, (_, i) => { const x = plus(a, i), e = date(x); return `<button type="button" data-d="${x}" aria-pressed="${x === sel}" class="${x.slice(0, 7) !== month ? 'out' : ''} ${x === now ? 'today' : ''} ${full(x) ? 'has' : ''}" aria-label="${e.getDate()} de ${MONTHS[e.getMonth()]}${full(x) ? ', com anotações' : ''}">${e.getDate()}</button>`; }).join(''));
  const m = monday(sel);
  html('week', S.map((s, i) => { const x = plus(m, i), k = top(x).filter(p => p.t && p.done).length; return `<button type="button" data-d="${x}" aria-label="${DAYS[date(x).getDay()]}, ${k} prioridades feitas"><i>${[3, 2, 1].map(r => `<u class="${k >= r ? 'on' : ''}"></u>`).join('')}</i>${s}</button>`; }).join(''));
  document.querySelectorAll('#tabs button').forEach((b, i) => b.setAttribute('aria-pressed', i === first.getMonth()));
  deco?.sync();
}
function html(id, s) { const e = $(id); if (e.dataset.h === s) return; const f = e.contains(document.activeElement) && document.activeElement.dataset.d; e.dataset.h = s; e.innerHTML = s; if (f) e.querySelector(`[data-d="${f}"]`)?.focus(); }
