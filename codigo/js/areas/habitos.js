// Hábitos: o dia, a semana, o mês, o ano e a rotina. O endereço diz onde está: #habitos/semana/2027-01-04.
import { CLIENTES } from '../config.js';
import { $, esc, icon, cap, DAYS, MONTHS, iso, date, today, plus, monday, toast } from '../util.js';
import * as H from '../habitos.js';
import { heading, html, near, br, dateBar, dayTitle, weekTitle, monthTitle } from '../ui.js';
import { tick, habitRow, mark } from '../form-habito.js';
const VIEWS = { hoje: 'Dia', semana: 'Semana', mes: 'Mês', ano: 'Ano', rotina: 'Rotina' }, S = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'], CLOCK = 'mlp-cinco';
let root = null, view = 'hoje', at = today();
const go = (v, d = at) => { location.hash = `habitos/${v}/${d}`; };

/* cronômetro de 5 minutos: só para vencer o começo */
let timer = null; try { timer = JSON.parse(localStorage.getItem(CLOCK)); } catch {}
const setTimer = t => { timer = t; try { t ? localStorage.setItem(CLOCK, JSON.stringify(t)) : localStorage.removeItem(CLOCK); } catch {} refresh(); };
const left = () => Math.max(0, Math.ceil((timer.end - Date.now()) / 1000)), clock = n => `${n / 60 | 0}:${String(n % 60).padStart(2, '0')}`;
setInterval(() => {
  if (!timer) return; const n = left();
  if (!n && !timer.told) { timer.told = true; setTimer(timer); if (Date.now() - timer.end < 6e4) toast('5 minutos feitos. Você já começou!'); }
  if (n && $('clock')) $('clock').textContent = clock(n);
}, 1000);

export function mount(el) {
  root = el;
  el.innerHTML = `<div class="row between">${heading('Hábitos')}<button type="button" data-habit-new>Novo hábito</button></div><div class="seg fill" id="hv" role="group" aria-label="Tipo de página">${Object.entries(VIEWS).map(([k, n]) => `<button type="button" data-v="${k}">${n}</button>`).join('')}</div>
<div id="hnav">${dateBar('', { prev: 'id="hp"', next: 'id="hx"', now: 'id="hn"', id: 'ht' })}</div><div id="hout"></div>`;
  $('hv').onclick = e => { const v = e.target.dataset.v; if (v) go(v); };
  $('hp').onclick = () => step(-1); $('hx').onclick = () => step(1); $('hn').onclick = () => go(view, today());
  $('hout').onclick = e => {
    const b = e.target.closest('[data-a]'); if (!b) return; const [a, id] = b.dataset.a.split('|');
    if (a === 'five') setTimer({ id, d: at, end: Date.now() + 3e5 }); if (a === 'stop') setTimer(null);
    if (a === 'did') { mark(id, at); if (timer?.id === id) setTimer(null); }
    if (a === 'resume') { H.pause(id, false); toast('Retomado a partir de hoje.'); }
  };
  $('hout').onchange = e => { if (e.target.id === 'easy') H.setEasy(at, e.target.checked); };
}
export function route(rest) {
  const [v, d] = rest.split('/'); view = v in VIEWS ? v : 'hoje'; at = /^\d{4}-\d\d-\d\d$/.test(d || '') && iso(date(d)) === d ? d : today(); refresh();
}
function step(n) {
  const y = +at.slice(0, 4), m = +at.slice(5, 7) - 1;
  go(view, view === 'hoje' ? plus(at, n) : view === 'semana' ? plus(monday(at), 7 * n) : iso(view === 'mes' ? new Date(y, m + n, 1, 12) : new Date(y + n, 0, 1, 12)));
}
export function refresh() {
  if (!root?.isConnected || !$('hout')) return;
  root.querySelectorAll('#hv button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === view)); $('hnav').hidden = view === 'rotina';
  const m = monday(at), z = plus(m, 6); $('ht').textContent = { hoje: dayTitle(at), semana: weekTitle(at), mes: monthTitle(at), ano: at.slice(0, 4), rotina: '' }[view]; $('hn').disabled = today() >= { hoje: at, semana: m, mes: at.slice(0, 7) + '-01', ano: at.slice(0, 4) }[view] && today() <= { hoje: at, semana: z, mes: at.slice(0, 7) + '-31', ano: at.slice(0, 4) + '-12-31' }[view];
  html($('hout'), H.all().length ? { hoje: day, semana: weekView, mes: monthView, ano: yearView, rotina: routine }[view]() : first());
}
const first = () => `<div class="hcard hnext">${CLIENTES ? '<h2>Comece com poucos hábitos</h2><p>Veja algumas ideias, escolha o que combina com você e mude o que quiser. Ou crie os seus do zero.</p>' : '<h2>Comece com o que já combinamos</h2><p>Preparei os hábitos e os horários da sua rotina para 4 de janeiro. Você escolhe o que entra e muda o que quiser.</p>'}<div class="row"><button type="button" class="main" data-habit-start>Ver sugestões</button><button type="button" data-habit-new>Criar do zero</button></div></div>`;

function day() {
  const plan = H.dayPlan(at), e = H.easy(at), c = H.dayCount(at), any = plan.some(h => h.check !== false);
  const rows = plan.map(h => h.check !== false ? habitRow(h, at) : `<div class="item fix"><span class="hour">${h.time || 'Livre'}</span><button type="button" class="open" data-habit="${esc(h.id)}" data-k="ho${esc(h.id)}"><span data-l="habito">${esc(h.t)}</span><small>${esc([h.dur && h.time ? 'até ' + H.endTime(h) : '', h.note].filter(Boolean).join(' · '))}</small></button></div>`).join('');
  return `<div class="hday"><div>${any ? `<div class="row between"><b>${c.goal ? `${c.done} de ${c.goal} feitos` : 'Dia livre, faça se quiser'}</b><label class="row"><input type="checkbox" id="easy" data-k="easy" ${e ? 'checked' : ''}>Dia difícil: só o mínimo</label></div>` : ''}${rows || '<p class="mute none">Nada planejado para este dia.</p>'}</div>${next()}</div>`;
}
function next() {
  const box = (a, t, p, btn = '') => `<div class="hcard hnext"><p>${a}</p><h2>${esc(t)}</h2>${p ? `<p>${p}</p>` : ''}${btn ? `<div class="row">${btn}</div>` : ''}</div>`, now = at === today();
  const did = id => `<button type="button" class="main" data-k="did" data-a="did|${esc(id)}">Já fiz</button>`;
  if (now && timer?.d === at) { const h = H.habits().find(x => x.id === timer.id); if (h && !H.markOf(h, at)) { const n = left(); return n ? box('Só 5 minutos de', h.t, `<span class="clock" id="clock">${clock(n)}</span>`, did(h.id) + '<button type="button" data-a="stop">Parar</button>') : box('5 minutos feitos', h.t, 'Você já começou. Continue se quiser, ou marque como feito.', did(h.id) + '<button type="button" data-a="stop">Fechar</button>'); } }
  const h = H.nextStep(at), c = H.dayCount(at);
  if (h) { const mini = H.easy(at) && h.mini; return box(now ? 'Próximo passo' : at < today() ? 'Ainda dá para marcar, se você fez' : 'Primeiro passo do dia', mini ? h.mini : h.t, [h.time && 'Às ' + h.time, !mini && h.dur && H.len(h.dur)].filter(Boolean).join(', '), now ? `<button type="button" class="main" data-k="five" data-a="five|${esc(h.id)}">Começar só 5 minutos</button><button type="button" data-k="did" data-a="did|${esc(h.id)}">Já fiz</button>` : ''); }
  if (c.done) return box('Tudo feito', 'O resto do dia é seu.');
  const start = H.habits().map(x => x.from).filter(f => f > at).sort()[0];
  return start && !H.habits().some(x => H.active(x, at)) ? box('Sua rotina começa em', `${br(start)}, ${DAYS[date(start).getDay()]}`, 'Até lá, ajuste os horários com calma.', `<a class="btn" href="#habitos/hoje/${start}">Ver o primeiro dia</a>`) : box('Dia livre', 'Descansar também faz parte.');
}

const name = h => `<button type="button" class="open hname" data-habit="${esc(h.id)}" data-k="hn${esc(h.id)}"><span class="hic" style="--c:${H.colorOf(h)}">${icon(h.icon in H.ICONS ? h.icon : 'h_estrela')}</span><span data-l="habito">${esc(h.t)}</span></button>`;
const shown = (a, b) => H.habits().filter(h => H.stats(h, a, b).done || days(a, b).some(d => H.planned(h, d)));
const days = (a, b) => { const o = []; for (let d = a; d <= b; d = plus(d, 1)) o.push(d); return o; };
const cell = (h, d) => tick(h, d, `${H.planned(h, d) ? '' : 'off'} ${d === today() ? 'now' : ''}`);
const none = '<p class="mute none">Nenhum hábito neste período.</p>';

function weekView() {
  const a = monday(at), ds = days(a, plus(a, 6)), l = shown(a, ds[6]);
  return (l.length ? '<p class="mute">Fez em outro dia? Pode marcar também nos quadros tracejados.</p>' : '') + (l.map(h => { const w = H.week(h, a), q = H.streakText(h); return `<div class="hweek"><div>${name(h)}<p class="mute">${w.goal ? `${w.done} de ${w.goal} na semana` : `${w.done} na semana`}${q ? ' · ' + q : ''}</p></div><div class="cells">${S.map((s, i) => `<span ${ds[i] === today() ? 'class="now"' : ''}>${s}</span>`).join('')}${ds.map(d => cell(h, d)).join('')}</div></div>`; }).join('') || none);
}

/* barras de uma medida só (0 a 100%), com o número escrito em cada uma */
const bars = (list, label) => `<div class="hbars" role="img" aria-label="${esc(label + ': ' + list.filter(x => x.pct).map(x => `${x.name} ${x.pct}%`).join(', '))}">${list.map(x => `<div title="${esc(x.name)}${!x.pct ? '' : `: ${x.pct}%, ${x.hit} de ${x.goal}`}"><u><b>${x.pct ? x.pct + '%' : ''}</b><i style="height:${x.pct || 0}%"></i></u><small>${x.short}</small></div>`).join('')}</div>`;
const pctText = s => !s.pct ? 'sem marcações por enquanto' : `${s.pct}% de constância`;

function monthView() {
  const m = at.slice(0, 7), a = m + '-01', b = plus(iso(new Date(+m.slice(0, 4), +m.slice(5, 7), 1, 12)), -1), l = shown(a, b), all = H.total(l, a, b), off = (date(a).getDay() + 6) % 7; if (!l.length) return none;
  const weeks = []; for (let d = a; d <= b;) { let e = plus(monday(d), 6); if (e > b) e = b; weeks.push({ ...H.total(l, d, e), name: `${+d.slice(8)} a ${+e.slice(8)}`, short: `${+d.slice(8)} a ${+e.slice(8)}` }); d = plus(e, 1); }
  return `${!all.pct ? '' : `<section class="hsum"><div><span class="huge">${all.pct}%</span><p>de constância no mês, com ${all.done} ${all.done === 1 ? 'marcação' : 'marcações'}</p></div><div><h3>Por semana do mês</h3>${bars(weeks, 'Constância por semana')}</div></section>`}
<div class="hgrid">${l.map(h => { const s = H.stats(h, a, b), g = +h.monthGoal || 0, q = H.streakText(h); return `<div class="hcard">${name(h)}<div class="mcells">${S.map(x => `<span>${x[0].toUpperCase()}</span>`).join('')}${'<i></i>'.repeat(off)}${days(a, b).map(d => cell(h, d).replace('</button>', `<em>${+d.slice(8)}</em></button>`)).join('')}</div><p><b>${g ? `${s.done} de ${g} vezes` : `${s.done} ${s.done === 1 ? 'vez' : 'vezes'}`}</b>${!s.pct ? '' : ` · ${pctText(s)}`}${g && s.done >= g ? ' · meta do mês cumprida' : ''}</p>${q ? `<p class="mute">${q}</p>` : ''}</div>`; }).join('')}</div>`;
}
function yearView() {
  const y = at.slice(0, 4), a = y + '-01-01', b = y + '-12-31', l = shown(a, b); if (!l.length) return none;
  const months = f => MONTHS.map((n, i) => { const m = `${y}-${String(i + 1).padStart(2, '0')}`; return { ...f(m + '-01', plus(iso(new Date(+y, i + 1, 1, 12)), -1)), name: n, short: n.slice(0, 3) }; }), all = H.total(l, a, b);
  return `${!all.pct ? '<p class="mute none">Os números aparecem depois do primeiro dia marcado.</p>' : `<section class="hsum"><div><span class="huge">${all.pct}%</span><p>de constância no ano, com ${all.done} ${all.done === 1 ? 'marcação' : 'marcações'}</p></div><div><h3>Todos os hábitos, por mês</h3>${bars(months((p, q) => H.total(l, p, q)), 'Constância por mês')}</div></section>`}
<div class="hgrid">${l.map(h => { const s = H.stats(h, a, b), k = H.streak(h); return `<div class="hcard" style="--c:${H.colorOf(h)}">${name(h)}${bars(months((p, q) => H.stats(h, p, q)), h.t)}<p><b>${s.done} ${s.done === 1 ? 'vez' : 'vezes'}</b> · ${pctText(s)}</p>${k.best ? `<p class="mute">${H.streakText(h)}</p>` : ''}</div>`; }).join('')}</div>`;
}
function routine() {
  const row = h => `<div class="item"><span class="hour">${h.time || 'Livre'}</span><button type="button" class="open" data-habit="${esc(h.id)}" data-k="ho${esc(h.id)}"><span data-l="habito">${esc(h.t)}</span><small>${esc([H.freqText(h), h.dur && H.len(h.dur), h.mini && 'mínimo: ' + h.mini].filter(Boolean).join(' · '))}</small>${h.chFrom ? `<small>A partir de ${br(h.chFrom)}: ${[h.chTime && 'às ' + h.chTime, h.chDur && H.len(h.chDur)].filter(Boolean).join(', ')}</small>` : ''}${h.from > today() || h.to ? `<small>${[h.from > today() && 'Começa em ' + br(h.from), h.to && 'Vai até ' + br(h.to)].filter(Boolean).join(' · ')}</small>` : ''}</button>${H.isPaused(h) ? `<button type="button" data-a="resume|${esc(h.id)}">Retomar</button>` : ''}</div>`;
  const all = H.all(), run = all.filter(h => !H.isPaused(h)), stop = all.filter(H.isPaused), block = (t, l) => l.length ? `<section><h2>${t}</h2>${l.map(row).join('')}</section>` : '';
  return `<p class="mute" style="margin-top:18px">Toque em um item para mudar nome, dias, horário, lembrete ou a versão mínima.</p>${block('Hábitos', run.filter(h => h.check !== false))}${block('Horários fixos', run.filter(h => h.check === false))}${block('Pausados', stop)}${H.toSuggest().length ? '<section><button type="button" data-habit-start>Ver mais sugestões</button></section>' : ''}<section class="mute"><h3>Como a sequência funciona</h3><p style="max-width:62ch">A versão mínima vale igual. Dias fora do plano, pausas e uma falta sozinha não zeram a sequência. Ela só recomeça depois de duas faltas seguidas, e a sua melhor marca fica guardada.</p></section>`;
}
