// Estudos: escolher a matéria e começar, a semana e o histórico. #estudos/hoje, /cronograma/<segunda>, /horas/<período>/<data> e #estudos/<matéria>.
import { CLIENTES } from '../config.js';
import { $, esc, icon, uid, toast, today, plus, monday, cap, MONTHS, DAYS, date, iso } from '../util.js';
import * as store from '../store.js';
import * as E from '../estudos.js';
import * as H from '../habitos.js';
import * as D from '../dados.js';
import * as C from '../cronometro.js';
import * as lembretes from '../lembretes.js';
import { show, close, head, opts } from '../formularios.js';
import { heading, html, empty, seg, meter, bars, bind, near, br, calm, dateBar, weekTitle, monthTitle } from '../ui.js';
const TABS = { hoje: 'Estudar', cronograma: 'Semana', horas: 'Histórico' }, MODES = { livre: 'Livre', tempo: 'Com tempo', pomodoro: 'Pomodoro' }, SPAN = { semana: 'Semana', mes: 'Mês', ano: 'Ano' }, S = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
let root = null, tab = 'hoje', cur = '', at = today(), span = 'semana', mode = 'livre', draws = [], perm = '';
export const page = () => cur ? 'estudos/' + cur : 'estudos';
export function mount(el) { root = el; E.settle(); C.setTick(clock); try { mode = localStorage.getItem('mlp-estudo-modo') in MODES ? localStorage.getItem('mlp-estudo-modo') : 'livre'; } catch {} lembretes.state().then(s => { perm = s; refresh(); }); }
export function leave() { root = null; draws = []; C.setTick(() => {}); }
export function route(rest) {
  if (!root) return; const [a, b, c] = rest.split('/'), day = d => /^\d{4}-\d\d-\d\d$/.test(d || '') && iso(date(d)) === d ? d : today();
  cur = E.get(a) ? a : ''; tab = a in TABS ? a : 'hoje'; if (tab === 'horas') { span = b in SPAN ? b : 'semana'; at = day(c); if (at > today()) at = today(); } else at = day(b); draws = [];
  const n = root.cloneNode(false); root.replaceWith(n); root = n; cur ? one() : build(); refresh();
}
const dot = c => `<i class="fdot" style="background:${/^#[0-9a-f]{6}$/i.test(c || '') ? c : 'var(--accent)'}"></i>`;

function build() {
  const any = E.all().length;
  root.innerHTML = `<div class="row between">${heading('Estudos')}${any ? '<button type="button" id="snew">Nova matéria</button>' : ''}</div>${any ? seg('et', 'Parte dos estudos', TABS, tab, 'fill') : ''}<div id="out" style="margin-top:20px"></div>`;
  if ($('et')) $('et').onclick = e => { const v = e.target.dataset.v; if (v) location.hash = 'estudos/' + v; }; if ($('snew')) $('snew').onclick = () => subjectForm();
  if (!any) {
    $('out').innerHTML = `<div class="hcard hnext"><h2>${CLIENTES ? 'Crie a sua primeira matéria' : 'Comece com inglês e leitura'}</h2><p>${CLIENTES ? 'Pode ser um curso, uma prova, um idioma ou uma leitura. Depois é só tocar em Começar quando for estudar.' : 'Crio as duas matérias com dias e horários de exemplo. Depois você muda o que quiser.'}</p><div class="row">${CLIENTES ? '' : '<button type="button" class="main" id="sug">Criar as duas</button>'}<button type="button" ${CLIENTES ? 'class="main"' : ''} id="zero">${CLIENTES ? 'Criar matéria' : 'Criar outra matéria'}</button></div></div>`;
    if ($('sug')) $('sug').onclick = () => { E.addSuggested(); route('hoje'); }; $('zero').onclick = () => subjectForm(); return;
  }
  if (tab === 'hoje') $('out').innerHTML = `<section class="hcard timer" data-anc="tempo" id="timer" hidden></section><section data-anc="hoje" id="subs"></section><section data-anc="rev" id="revs" hidden></section><section data-anc="feito"><div class="row between nw"><h2>Estudado hoje</h2><button type="button" class="quiet" data-a="add" id="tnew">Registrar tempo</button></div><div id="ses"></div></section><details class="more" id="howto"><summary>Como contar o tempo</summary><div id="how"></div></details><section id="offs" hidden></section>`;
  $('out').onclick = click; $('out').onchange = change;
}
function begin(sub) { if (C.state()) return toast('Termine o estudo que está aberto antes de começar outro.'); C.start(mode, sub, ''); if (cur || tab !== 'hoje') location.hash = 'estudos/hoje'; else { refresh(); scrollTo({ top: 0, behavior: 'smooth' }); } }
function click(e) {
  const b = e.target.closest('[data-a]'); if (!b) return; const [a, x, y] = b.dataset.a.split('|');
  ({
    mode: () => { mode = x; try { localStorage.setItem('mlp-estudo-modo', x); } catch {} refresh(); }, start: () => begin(x), pause: C.pause, resume: C.resume, skip: C.skipRest, finish: C.finish, edit: () => subjectForm(x),
    add: () => C.sessionForm(null, { sub: x || E.subjects()[0]?.id, date: today() }), rev: () => { E.doneReview(x, +y); toast('Revisão feita.', () => E.doneReview(x, +y, false)); }, ses: () => C.sessionForm(x), ck: () => E.toggleTopic(x), on: () => store.edit('subjects/' + x, { off: false }),
  })[a]?.();
}
function change(e) {
  const t = e.target; if (t.id === 'ttop') { C.update({ topic: t.value }); refresh(); }
  if (t.dataset.cfg) { const k = t.dataset.cfg, n = Math.round(+t.value); if (t.type === 'checkbox') return E.setCfg({ [k]: t.checked }); const [a, b] = k === 'every' ? [2, 10] : k === 'day' ? [0, 960] : [1, 240]; if (n >= a && n <= b) E.setCfg({ [k]: n }); else { t.value = E.cfg()[k]; toast(`Use um número de ${a} a ${b}.`); } }
}

/* cronômetro: só aparece enquanto há um estudo aberto */
let shape = ''; const shapeOf = s => s ? [s.id, s.phase, !!s.since, s.sub, s.topic, s.n].join() : '';
function clock() { if (!root?.isConnected || cur || tab !== 'hoje' || !$('timer')) return; const s = C.state(); if (shapeOf(s) !== shape) return refresh(); if ($('clock') && s) $('clock').textContent = C.shown(); if ($('tbar') && s?.len) $('tbar').firstElementChild.style.width = Math.min(100, C.elapsed() / s.len * 100) + '%'; }
function timer() {
  const s = C.state(); shape = shapeOf(s); $('timer').hidden = !s; if (!s) { $('timer').dataset.key = ''; $('timer').innerHTML = ''; return; }
  const open = E.topics(s.sub).filter(t => !t.done || t.id === s.topic), key = [shape, perm, JSON.stringify(open.map(t => [t.id, t.t])), E.nameOf(s.sub)].join('|'); if ($('timer').dataset.key === key) return;
  const foc = $('timer').contains(document.activeElement) && document.activeElement.dataset.k; $('timer').dataset.key = key;
  const warn = !s.len ? '' : { on: 'O aparelho avisa no fim, mesmo com o planner fechado. O Android pode atrasar alguns minutos.', ask: 'Para o aviso tocar com o planner fechado, permita os lembretes em Ajustes, na tela Conta.', old: 'O aviso toca só com o planner aberto neste aplicativo antigo.' }[perm] || 'Neste aparelho o aviso toca só com o planner aberto. O tempo continua contando mesmo se você fechar.';
  $('timer').innerHTML = `<h2 data-l="materia">${dot(store.get('subjects/' + s.sub)?.c)}${esc(E.nameOf(s.sub))}</h2><p class="mute">${s.phase === 'foco' ? (s.mode === 'pomodoro' ? `Foco ${s.n + 1}` : 'Estudando') + (s.since ? '' : ', em pausa') : s.phase === 'pausa' ? 'Hora da pausa' : 'A pausa acabou'}</p><span class="clock" id="clock">${C.shown()}</span>${s.len ? `<div class="prog" id="tbar"><i style="width:${Math.min(100, C.elapsed() / s.len * 100)}%"></i></div>` : ''}
<div class="row" style="margin-top:14px">${s.phase === 'pausa' ? '<button type="button" class="main" data-a="skip" data-k="go">Pular a pausa</button>' : s.since ? '<button type="button" data-a="pause" data-k="go">Pausar</button>' : `<button type="button" class="main" data-a="resume" data-k="go">${s.phase === 'espera' ? 'Começar outro foco' : 'Continuar'}</button>`}<button type="button" ${s.since && s.phase === 'foco' ? 'class="main"' : ''} data-a="finish" data-k="end">Terminar</button></div>${open.length ? `<label style="display:block;margin-top:16px">O que você está estudando (opcional)<select id="ttop" data-k="ttop">${opts({ '': 'Não informar', ...Object.fromEntries(open.map(t => [t.id, esc(t.t)])) }, s.topic)}</select></label>` : ''}${warn ? `<p class="mute" style="margin-top:12px;font-size:15px">${warn}</p>` : ''}`;
  if (foc) $('timer').querySelector(`[data-k="${foc}"]`)?.focus();
}
const sesRow = (s, day) => `<div class="item"><span class="hour">${E.len(Math.max(1, Math.round(s.sec / 60))).replace(' min', 'min').replace(' h', 'h')}</span><button type="button" class="open" data-a="ses|${esc(s.id)}" data-k="s${esc(s.id)}"><span data-l="materia">${dot(store.get('subjects/' + s.sub)?.c)}${esc(E.nameOf(s.sub))}</span><small>${[day && near(s.date), esc(store.get('topics/' + s.topic)?.t || ''), esc(s.note || '')].filter(Boolean).join(' · ')}</small></button></div>`;
const revRow = r => `<div class="item"><button type="button" class="ck" aria-pressed="false" aria-label="Revisei ${esc(r.t)}" data-a="rev|${esc(r.id)}|${r.i}" data-k="r${esc(r.id)}${r.i}">${icon('check')}</button><a class="open" href="#estudos/${esc(r.sub.id)}"><span data-l="conteudo">${esc(r.t)}</span><small>${esc(r.sub.name)}, revisão ${r.i + 1}${r.d < today() ? ', era para ' + br(r.d) : ''}</small></a></div>`;
const goalLine = (t, n, goal) => `<div class="gline"><div class="row between"><b>${t}</b><span>${E.len(n)}${goal ? ` de ${E.len(goal)}` : ''}</span></div>${goal ? meter(n / goal * 100) : ''}</div>`;

/* telas */
export function refresh() {
  if (!root?.isConnected) return; if (cur) return refreshOne(); if (!$('out') || !E.all().length) return; if (!$('et')) return route(tab); ({ hoje, cronograma, horas })[tab]();
}
const typing = el => el.contains(document.activeElement) && document.activeElement.tagName === 'INPUT';
function hoje() {
  if (!$('timer')) return; timer(); const n = today(), w = monday(n), c = E.cfg(), r = E.dueReviews(), run = C.state(), due = E.planOn(n), order = [...due.map(x => x.s), ...E.subjects().filter(s => !due.some(x => x.s.id === s.id))], off = E.all().filter(s => s.off), done = E.minutes(n, n);
  const row = s => { const p = E.plan(s), now = due.some(x => x.s.id === s.id), m = E.minutes(w, plus(w, 6), s.id); return `<div class="item"><a class="open" href="#estudos/${esc(s.id)}" data-k="${esc(s.id)}"><span data-l="materia">${dot(s.c)}${esc(s.name)}</span><small>${[now ? 'Hoje' + (p.time ? ', às ' + p.time : '') : E.daysText(p), +s.week ? `${E.len(m)} de ${E.len(+s.week)} na semana` : m ? `${E.len(m)} na semana` : ''].filter(Boolean).join(' · ')}</small></a><button type="button" class="${now ? 'main' : ''}" data-a="start|${esc(s.id)}" data-k="go${esc(s.id)}" aria-label="Começar ${esc(s.name)}" ${run ? 'disabled' : ''}>Começar</button></div>`; };
  html($('subs'), `<h2>${run ? 'Suas matérias' : 'O que você vai estudar?'}</h2>${order.map(row).join('') || empty('Nenhuma matéria aberta. Crie uma em Nova matéria.')}`);
  html($('revs'), r.length ? `<h2>Revisões para hoje</h2>${r.map(revRow).join('')}` : ''); $('revs').hidden = !r.length;
  html($('ses'), (+c.day || done ? `<p class="mute">${E.len(done)}${+c.day ? ` de ${E.len(+c.day)}` : ''}</p>${+c.day ? meter(done / c.day * 100) : ''}` : '') + E.between(n, n).map(s => sesRow(s)).join('') || '<p class="mute none">Quando você terminar um estudo, o tempo aparece aqui.</p>');
  const num = (k, t, a, b) => `<label>${t}<input type="number" inputmode="numeric" min="${a}" max="${b}" value="${c[k]}" data-cfg="${k}"></label>`;
  if (!typing($('how'))) html($('how'), `<div class="seg fill" role="group" aria-label="Como contar o tempo">${Object.entries(MODES).map(([k, t]) => `<button type="button" data-a="mode|${k}" data-k="m${k}" aria-pressed="${k === mode}">${t}</button>`).join('')}</div><p style="margin:12px 0">${{ livre: 'Conta o tempo até você terminar.', tempo: `Conta ${E.len(c.count)} para trás e avisa no fim.`, pomodoro: `${c.focus} min de foco e ${c.rest} de pausa. A cada ${c.every} focos, uma pausa de ${c.long} min.` }[mode]}</p>${mode === 'livre' ? '' : `<div class="two">${mode === 'tempo' ? num('count', 'Minutos', 1, 240) : num('focus', 'Foco, em minutos', 1, 240) + num('rest', 'Pausa curta', 1, 240) + num('long', 'Pausa longa', 1, 240) + num('every', 'Focos até a pausa longa', 2, 10)}</div><label class="row chk"><input type="checkbox" data-cfg="sound" ${c.sound ? 'checked' : ''}>Som e vibração no fim</label>`}<label style="display:block;max-width:320px;margin-top:14px">Meta do dia, em minutos (0 para não ter)${num('day', '', 0, 960).slice(7, -8)}</label>`);
  html($('offs'), off.length ? `<details class="more"><summary>Matérias encerradas (${off.length})</summary>${off.map(s => `<div class="item"><a class="open" href="#estudos/${esc(s.id)}"><span data-l="materia">${esc(s.name)}</span></a><button type="button" data-a="on|${esc(s.id)}">Reabrir</button></div>`).join('')}</details>` : ''); $('offs').hidden = !off.length;
}
function cronograma() {
  const a = monday(at), rv = E.reviews(a, plus(a, 6)), free = E.subjects().filter(s => !E.plan(s).days.length), n = today();
  const row = (x, d) => { const m = E.minutes(d, d, x.s.id); return `<button type="button" class="open" data-a="edit|${esc(x.s.id)}" data-k="p${esc(x.s.id)}${d}"><span data-l="materia">${dot(x.s.c)}${esc(x.s.name)}</span><small>${[x.time, x.dur && H.len(x.dur), m && 'estudou ' + E.len(m)].filter(Boolean).join(' · ') || 'Sem horário'}</small></button>`; };
  html($('out'), `${dateBar(weekTitle(a), { prev: `href="#estudos/cronograma/${plus(a, -7)}"`, next: `href="#estudos/cronograma/${plus(a, 7)}"`, now: a === monday(n) ? '' : 'href="#estudos/cronograma"', text: 'Atual', names: ['Semana anterior', 'Próxima semana'] })}
<div class="sweek">${S.map((t, i) => { const d = plus(a, i), l = E.planOn(d).map(x => row(x, d)).join('') + rv.filter(r => r.d === d).map(revRow).join(''); return `<div ${d === n ? 'class="now"' : ''}><b aria-label="${DAYS[date(d).getDay()]}, ${+d.slice(8)}"><span>${cap(t)}</span>${+d.slice(8)}</b><div>${l || '<p class="mute">Livre</p>'}</div></div>`; }).join('')}</div>
${free.length ? `<section><h2>Sem dia marcado</h2>${free.map(s => `<div class="item"><span class="open"><span data-l="materia">${dot(s.c)}${esc(s.name)}</span></span><button type="button" data-a="edit|${esc(s.id)}" data-k="f${esc(s.id)}">Escolher dias</button></div>`).join('')}</section>` : ''}<p class="mute" style="margin-top:18px">Toque em uma matéria para mudar os dias e o horário dela.</p>`);
}
function horas() {
  const y = at.slice(0, 4), m = at.slice(0, 7), [a, b] = span === 'semana' ? [monday(at), plus(monday(at), 6)] : span === 'mes' ? [m + '-01', `${m}-${D.lastDay(m)}`] : [y + '-01-01', y + '-12-31'], last = b >= today();
  const go = k => { const d = date(at), x = span === 'semana' ? plus(at, 7 * k) : iso(span === 'mes' ? new Date(d.getFullYear(), d.getMonth() + k, 1, 12) : new Date(d.getFullYear() + k, 0, 1, 12)); return `href="#estudos/horas/${span}/${x > today() ? today() : x}"`; }, tiny = t => t < 60 ? t + 'min' : (t / 60).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + 'h', bar = (name, short, p, q) => { const t = E.minutes(p, q); return { name, short, v: t, text: E.len(t), tip: tiny(t) }; }, list = [];
  if (span === 'semana') S.forEach((s, i) => { const d = plus(a, i); list.push(bar(near(d), s, d, d)); }); else if (span === 'mes') for (let d = a; d <= b;) { let e = plus(monday(d), 6); if (e > b) e = b; list.push(bar(`${+d.slice(8)} a ${+e.slice(8)}`, `${+d.slice(8)} a ${+e.slice(8)}`, d, e)); d = plus(e, 1); } else MONTHS.forEach((t, i) => { const k = `${y}-${String(i + 1).padStart(2, '0')}`; list.push(bar(t, t.slice(0, 3), k + '-01', `${k}-${D.lastDay(k)}`)); });
  const rows = E.between(a, b), all = E.minutes(a, b), days = new Set(rows.map(s => s.date)).size, by = [...new Set(rows.map(s => s.sub))].map(id => [id, E.minutes(a, b, id)]).sort((p, q) => q[1] - p[1]), top = by[0]?.[1] || 1;
  html($('out'), `<div class="seg fill" role="group" aria-label="Período" style="margin-bottom:14px">${Object.entries(SPAN).map(([k, t]) => `<a class="btn ${k === span ? 'on' : ''}" href="#estudos/horas/${k}/${at}" data-k="v${k}">${t}</a>`).join('')}</div>${dateBar(span === 'semana' ? weekTitle(a) : span === 'mes' ? monthTitle(at) : y, { prev: go(-1), next: last ? '' : go(1), now: last ? '' : `href="#estudos/horas/${span}"`, text: 'Atual' })}
${all ? `<p style="margin-top:16px"><b class="total">${E.len(all)}</b> em ${days} ${days === 1 ? 'dia' : 'dias'} de estudo</p>${bars(list, 'Tempo de estudo')}<section><h2>Por matéria</h2>${by.map(([id, k]) => `<div class="gline"><div class="row between"><b>${dot(store.get('subjects/' + id)?.c)}${esc(E.nameOf(id))}</b><span>${E.len(k)}</span></div>${meter(k / top * 100)}</div>`).join('')}</section><section><h2>Registros</h2>${rows.slice(0, 80).map(s => sesRow(s, true)).join('')}${rows.length > 80 ? `<p class="mute none">Mostrando os 80 mais novos de ${rows.length}.</p>` : ''}</section>` : `<div style="margin-top:16px">${empty('Nenhum tempo registrado neste período.')}</div>`}`);
}

/* uma matéria aberta */
function one() {
  root.innerHTML = `<a href="#estudos/hoje" class="back">${icon('left')}Todas as matérias</a><div class="row between">${heading('<span data-l="materia" id="sname"></span>')}<div class="row"><button type="button" class="main" data-a="start|${esc(cur)}">Começar</button><button type="button" id="sedit">Editar</button></div></div><p class="mute" id="sinfo" style="margin-top:6px"></p>
<div class="cols"><div><section data-anc="conteudos"><div class="row between nw"><h2>Aulas e conteúdos</h2><button type="button" class="quiet" id="many">Várias</button></div><div id="tbar2"></div><form class="quick" id="nt"><input data-l="conteudo" name="t" maxlength="200" autocomplete="off" placeholder="Nome da aula ou do conteúdo" aria-label="Novo conteúdo"><button class="main">Incluir</button></form><div id="tl"></div></section></div>
<div><section data-anc="tempo" id="stime"></section><section data-anc="notas"><h2><label for="snote">Anotações</label></h2><textarea data-l="materia-nota" id="snote" class="paper" maxlength="20000" data-doc="subjects/${esc(cur)}" data-f="note"></textarea></section><section data-anc="folhas" id="sheets2"></section><section data-anc="ultimos" id="slast"></section></div></div>`;
  draws.push(bind(root)); const me = cur; $('sedit').onclick = () => subjectForm(me); $('many').onclick = () => manyForm(me);
  $('nt').onsubmit = e => { e.preventDefault(); const i = e.target.t, t = i.value.trim(); if (!t) return i.focus(); E.addTopics(me, [t]); i.value = ''; i.focus(); };
  root.addEventListener('click', click);
  $('tl').addEventListener('click', e => { const id = e.target.closest('[data-rm]')?.dataset.rm; if (id) { store.edit('topics/' + id, { gone: true }); toast('Conteúdo removido.', () => store.edit('topics/' + id, { gone: false })); } });
  $('tl').oninput = e => { if (e.target.dataset.id) store.edit('topics/' + e.target.dataset.id, { t: e.target.value }); }; $('tl').addEventListener('focusout', () => setTimeout(() => calm(refresh)));
}
function refreshOne() {
  const s = E.get(cur); if (!s) { location.hash = 'estudos/hoje'; return; } if (!$('sname')) return; draws.forEach(f => f());
  const t = E.topics(cur), ok = t.filter(x => x.done).length, p = E.plan(s), w = monday(today()), m = today().slice(0, 7), last = E.sessions().filter(x => x.sub === cur).slice(0, 5), f = s.folder && store.get('folders/' + s.folder), pg = f && !f.gone ? store.list('pages').filter(p => !p.gone && p.folder === s.folder) : [];
  $('sname').textContent = s.name; $('sinfo').textContent = [E.KINDS[s.kind], s.off && 'encerrada', E.daysText(p) || 'sem dia marcado'].filter(Boolean).join(' · ');
  html($('tbar2'), t.length ? `<p class="mute">${ok} de ${t.length} concluídos</p>${meter(ok / t.length * 100, `${ok} de ${t.length} conteúdos concluídos`)}` : '');
  if (!($('tl').contains(document.activeElement) && document.activeElement.tagName === 'INPUT')) html($('tl'), t.map(x => { const r = (x.rev || []).find(y => !y.done); return `<div class="item ${x.done ? 'done' : ''}"><button type="button" class="ck" aria-pressed="${!!x.done}" aria-label="Concluir ${esc(x.t)}" data-a="ck|${esc(x.id)}" data-k="c${esc(x.id)}">${icon('check')}</button><div class="two-in one-in"><input data-l="conteudo" value="${esc(x.t)}" data-id="${esc(x.id)}" data-f="t" maxlength="200" aria-label="Conteúdo">${x.done ? `<small>${[x.doneAt && 'Feito em ' + br(x.doneAt), r && 'revisar em ' + br(r.d)].filter(Boolean).join(', ')}</small>` : ''}</div><button type="button" class="sq" data-rm="${esc(x.id)}" aria-label="Remover ${esc(x.t)}">${icon('x')}</button></div>`; }).join('') || empty('Liste as aulas ou os assuntos para ir marcando.'));
  html($('stime'), `<h2>Tempo</h2>${goalLine('Esta semana', E.minutes(w, plus(w, 6), cur), +s.week)}${goalLine('Este mês', E.minutes(m + '-01', `${m}-${D.lastDay(m)}`, cur))}${goalLine('Desde o começo', E.minutes('0', '9', cur))}<button type="button" class="quiet" data-a="add|${esc(cur)}" style="margin:10px 0 0 -8px">Registrar tempo</button>`);
  html($('sheets2'), f && !f.gone ? `<h2>Folhas da caneta</h2>${pg.map(p => `<div class="item"><a class="open" href="#caneta/${esc(p.id)}"><span data-l="folha">${esc(p.title || 'Sem nome')}</span><small data-l="folha-sobre">${esc(p.about || '')}</small></a></div>`).join('') || empty(`A pasta ${esc(f.name)} ainda está vazia.`)}` : ''); $('sheets2').hidden = !(f && !f.gone);
  html($('slast'), last.length ? `<h2>Últimos registros</h2>${last.map(x => sesRow(x, true)).join('')}` : ''); $('slast').hidden = !last.length;
}
function subjectForm(id) {
  const s = id ? store.get('subjects/' + id) : { kind: 'curso', c: Object.keys(H.COLORS)[1 + E.all().length % 7] }, p = E.plan(s), F = store.list('folders').filter(f => !f.gone), cs = Object.entries(H.COLORS).filter(([k]) => k);
  show(`<form class="edit" novalidate>${head(id ? 'Editar matéria' : 'Nova matéria')}<label>Nome<input data-l="materia" name="name" maxlength="80" autocomplete="off" value="${esc(s.name)}" placeholder="Ex.: Inglês" ${id ? '' : 'autofocus'}></label>
<fieldset class="wd"><legend>Em quais dias você estuda</legend>${[1, 2, 3, 4, 5, 6, 0].map(i => `<label><input type="checkbox" name="days" value="${i}" ${p.days.includes(i) ? 'checked' : ''}><span aria-label="${DAYS[i]}">${DAYS[i].slice(0, 3)}</span></label>`).join('')}</fieldset>
<div data-s="dias" class="edit" style="padding:0"><div class="two"><label>Horário (opcional)<input type="time" name="time" value="${esc(p.time)}"></label><label>Duração em minutos (opcional)<input type="number" name="dur" min="0" max="1440" inputmode="numeric" value="${p.dur || ''}"></label></div><label>Lembrete<select name="remind">${opts(D.REMIND, p.remind)}</select></label></div>
<fieldset class="pics"><legend>Cor</legend>${cs.map(([k, n]) => `<label><input type="radio" name="c" value="${k}" ${s.c === k ? 'checked' : ''} aria-label="${n}"><span><i style="background:${k}"></i></span></label>`).join('')}</fieldset>
<details><summary>Mais opções</summary><div class="edit" style="padding:10px 0 0"><div class="two"><label>Tipo<select name="kind">${opts(E.KINDS, s.kind)}</select></label><label>Meta por semana, em minutos<input type="number" name="week" min="0" max="6000" inputmode="numeric" value="${s.week || ''}" placeholder="Sem meta"></label></div>${F.length ? `<label>Pasta da Caneta<select name="folder">${opts({ '': 'Nenhuma', ...Object.fromEntries(F.map(f => [f.id, esc(f.name)])) }, s.folder)}</select></label>` : ''}
<label class="row"><input type="checkbox" name="rev" ${s.rev ? 'checked' : ''}><span>Lembrar de revisar cada conteúdo depois de 1, 7 e 30 dias</span></label>${id ? `<label class="row"><input type="checkbox" name="off" ${s.off ? 'checked' : ''}><span>Encerrada (o histórico continua guardado)</span></label>` : ''}</div></details>
<p id="fmsg" role="alert"></p><div class="row between foot"><div>${id ? '<button type="button" id="del">Excluir</button>' : ''}</div><button class="main">Salvar</button></div></form>`, () => {
    const f = $('dlg').querySelector('form'), days = () => [...f.querySelectorAll('[name=days]:checked')].map(x => +x.value), look = () => { f.querySelector('[data-s=dias]').hidden = !days().length; }; f.addEventListener('change', look); look();
    f.onsubmit = e => {
      e.preventDefault(); const name = f.elements.name.value.trim(), msg = (m, el) => { $('fmsg').textContent = m; el.focus(); }, d = days(), remind = d.length ? f.remind.value : ''; if (!name) return msg('Dê um nome.', f.elements.name); if (remind !== '' && !f.time.value) return msg('Para ter lembrete, escolha um horário.', f.time);
      const to = id || uid(), was = JSON.stringify([...p.days].sort()) === JSON.stringify([...d].sort()), o = { name, days: d, time: f.time.value, dur: Math.max(0, Math.round(+f.dur.value) || 0), remind, from: was ? p.from : '', kind: f.kind.value, week: Math.max(0, Math.round(+f.week.value) || 0), c: f.querySelector('[name=c]:checked')?.value || '', rev: f.rev.checked, ...(f.folder && { folder: f.folder.value }), ...(id ? { off: f.off.checked } : { at: Date.now(), gone: false }) }; store.edit('subjects/' + to, o); close(); toast(id ? 'Matéria salva.' : 'Matéria criada. Quando for estudar, toque em Começar.'); if (!id && (cur || !$('et') || tab !== 'hoje')) location.hash === '#estudos/hoje' ? route('hoje') : location.hash = 'estudos/hoje';
    };
    if ($('del')) $('del').onclick = () => { store.edit('subjects/' + id, { gone: true }); close(); if (cur) location.hash = 'estudos/hoje'; toast('Matéria excluída. As horas continuam no histórico.', () => store.edit('subjects/' + id, { gone: false })); };
  });
}
function manyForm(id) {
  const last = Math.max(0, ...E.topics(id).map(t => +(t.t.match(/(\d+)\s*$/) || [])[1] || 0));
  show(`<form class="edit" novalidate>${head('Adicionar várias')}<p class="mute">Cria uma linha para cada número, como Aula 1, Aula 2 e Aula 3.</p><label>Nome<input data-l="conteudo" name="n" maxlength="60" value="Aula" autocomplete="off"></label><div class="two"><label>Do número<input type="number" name="a" min="1" max="9999" inputmode="numeric" value="${last + 1}"></label><label>Até o número<input type="number" name="b" min="1" max="9999" inputmode="numeric" autofocus></label></div><p id="fmsg" role="alert"></p><div class="row between foot"><span></span><button class="main">Adicionar</button></div></form>`, () => {
    const f = $('dlg').querySelector('form'); f.onsubmit = e => { e.preventDefault(); const a = Math.round(+f.a.value), b = Math.round(+f.b.value), n = f.n.value.trim(); if (!n || !(a > 0) || !(b >= a)) return $('fmsg').textContent = 'Confira o nome e os números.'; if (b - a > 99) return $('fmsg').textContent = 'Adicione no máximo 100 por vez.'; E.addTopics(id, Array.from({ length: b - a + 1 }, (_, i) => `${n} ${a + i}`)); close(); toast(`${b - a + 1} adicionados.`); };
  });
}
