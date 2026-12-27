// Estudos: cronômetro, matérias, cronograma e horas. #estudos/hoje, /materias, /cronograma/<segunda>, /horas/<período>/<data> e #estudos/<matéria>.
import { $, esc, icon, uid, toast, today, plus, monday, cap, MONTHS, DAYS, date, iso } from '../util.js';
import * as store from '../store.js';
import * as E from '../estudos.js';
import * as H from '../habitos.js';
import * as D from '../dados.js';
import * as C from '../cronometro.js';
import * as lembretes from '../lembretes.js';
import { habitForm } from '../form-habito.js';
import { show, close, head, opts } from '../formularios.js';
import { heading, html, empty, seg, meter, bars, bind, taskRow, near, br, calm } from '../ui.js';
const TABS = { hoje: 'Estudar', materias: 'Matérias', cronograma: 'Cronograma', horas: 'Horas' }, MODES = { livre: 'Cronômetro', tempo: 'Temporizador', pomodoro: 'Pomodoro' }, SPAN = { semana: 'Semana', mes: 'Mês', ano: 'Ano' }, S = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
let root = null, tab = 'hoje', cur = '', at = today(), span = 'semana', mode = 'livre', sub = '', topic = '', draws = [], perm = '';
export const page = () => cur ? 'estudos/' + cur : 'estudos';
export function mount(el) { root = el; C.setTick(clock); try { mode = localStorage.getItem('mlp-estudo-modo') in MODES ? localStorage.getItem('mlp-estudo-modo') : 'livre'; } catch {} lembretes.state().then(s => { perm = s; refresh(); }); }
export function leave() { root = null; draws = []; C.setTick(() => {}); }
export function route(rest) {
  if (!root) return; const [a, b, c] = rest.split('/'), day = d => /^\d{4}-\d\d-\d\d$/.test(d || '') && iso(date(d)) === d ? d : today();
  cur = E.get(a) ? a : ''; tab = a in TABS ? a : 'hoje'; if (tab === 'horas') { span = b in SPAN ? b : 'semana'; at = day(c); } else at = day(b); draws = [];
  const n = root.cloneNode(false); root.replaceWith(n); root = n; cur ? one() : build(); refresh();
}
const dot = c => `<i class="fdot" style="background:${/^#[0-9a-f]{6}$/i.test(c || '') ? c : 'var(--accent)'}"></i>`;

function build() {
  root.innerHTML = `<div class="row between">${heading('Estudos')}${E.all().length ? `<button type="button" id="${tab === 'materias' ? 'snew' : 'tnew'}">${tab === 'materias' ? 'Nova matéria' : 'Registrar tempo'}</button>` : ''}</div>${E.all().length ? seg('et', 'Parte dos estudos', TABS, tab) : ''}<div id="out"></div>`;
  if ($('et')) $('et').onclick = e => { const v = e.target.dataset.v; if (v) location.hash = 'estudos/' + v; };
  if ($('snew')) $('snew').onclick = () => subjectForm(); if ($('tnew')) $('tnew').onclick = () => C.sessionForm(null, { sub: sub || E.subjects()[0]?.id, date: today() });
  if (!E.all().length) {
    $('out').innerHTML = `<div class="hcard hnext"><h2>Comece com inglês e leitura</h2><p>Crio as duas matérias, ligadas aos hábitos de mesmo nome quando eles existirem. Depois você muda o que quiser.</p><div class="row"><button type="button" class="main" id="sug">Criar as duas</button><button type="button" id="zero">Criar outra matéria</button></div></div>`;
    $('sug').onclick = () => { E.addSuggested(); route('hoje'); }; $('zero').onclick = () => subjectForm(); return;
  }
  if (tab === 'hoje') $('out').innerHTML = `<div class="cols" style="margin-top:0"><div><section class="hcard timer" data-anc="tempo" id="timer"></section><section data-anc="rev" id="revs"></section></div><div><section data-anc="hoje" id="tot"></section><section data-anc="feito"><h2>Estudado hoje</h2><div id="ses"></div></section></div></div>`;
  $('out').onclick = click; $('out').onchange = change;
}
function click(e) {
  const b = e.target.closest('[data-a]'); if (!b) return; const [a, x, y] = b.dataset.a.split('|');
  ({
    mode: () => { mode = x; try { localStorage.setItem('mlp-estudo-modo', x); } catch {} refresh(); }, start: () => { if (sub) C.start(mode, sub, topic); refresh(); }, pause: C.pause, resume: C.resume, skip: C.skipRest, finish: C.finish,
    rev: () => { E.doneReview(x, +y); toast('Revisão feita.', () => E.doneReview(x, +y, false)); }, ses: () => C.sessionForm(x), nav: () => { location.hash = x; }, plan: () => plan(x), sug: () => { E.addSuggested(); route(tab); }, ck: () => E.toggleTopic(x), on: () => store.edit('subjects/' + x, { off: false }),
  })[a]?.();
}
const plan = id => { const s = E.get(id); habitForm(null, { t: 'Estudar ' + s.name, icon: 'h_livro', color: s.c in H.COLORS ? s.c : '', dur: 30, mini: '5 min de ' + s.name }, h => { store.edit('subjects/' + id, { habit: h }); toast('Pronto. O horário aparece no cronograma e nos Hábitos.'); }); };
function change(e) {
  const t = e.target, st = C.state();
  if (t.id === 'tsub') { sub = t.value; topic = ''; if (st) C.update({ sub, topic }); refresh(); } if (t.id === 'ttop') { topic = t.value; if (st) C.update({ topic }); refresh(); }
  if (t.dataset.cfg) { const k = t.dataset.cfg, n = Math.round(+t.value); if (t.type === 'checkbox') return E.setCfg({ [k]: t.checked }); const [a, b] = k === 'every' ? [2, 10] : k === 'day' ? [0, 960] : [1, 240]; if (n >= a && n <= b) E.setCfg({ [k]: n }); else { t.value = E.cfg()[k]; toast(`Use um número de ${a} a ${b}.`); } }
}

/* cronômetro */
let shape = '';
function clock() { if (!root?.isConnected || cur || tab !== 'hoje' || !$('timer')) return; const s = C.state(), now = s ? [s.id, s.phase, !!s.since, s.sub, s.n].join() : ''; if (now !== shape) return timer(); if ($('clock') && s) $('clock').textContent = C.shown(); if ($('tbar') && s?.len) $('tbar').firstElementChild.style.width = Math.min(100, C.elapsed() / s.len * 100) + '%'; }
function timer() {
  const s = C.state(), c = E.cfg(), subs = E.subjects(); shape = s ? [s.id, s.phase, !!s.since, s.sub, s.n].join() : ''; if (s) { sub = s.sub; topic = s.topic; if (s.mode in MODES) mode = s.mode; } else if (!subs.some(x => x.id === sub)) { sub = subs[0]?.id || ''; topic = ''; }
  const open = E.topics(sub).filter(t => !t.done || t.id === topic), pick = `<div class="two"><label>Matéria<select id="tsub" data-k="tsub">${opts(Object.fromEntries(subs.map(x => [x.id, esc(x.name)])), sub)}</select></label>${open.length ? `<label>Conteúdo<select id="ttop" data-k="ttop">${opts({ '': 'Nenhum', ...Object.fromEntries(open.map(t => [t.id, esc(t.t)])) }, topic)}</select></label>` : ''}</div>`;
  const n = (k, t, a, b) => `<label>${t}<input type="number" inputmode="numeric" min="${a}" max="${b}" value="${c[k]}" data-cfg="${k}"></label>`, key = [!!s, mode, shape, sub, topic, perm, JSON.stringify([c, subs.map(x => [x.id, x.name]), open.map(t => [t.id, t.t])])].join('|');
  if ($('timer').dataset.key === key) return; const opened = $('timer').querySelector('details')?.open, foc = $('timer').contains(document.activeElement) && (document.activeElement.dataset.cfg || document.activeElement.dataset.k); $('timer').dataset.key = key;
  const warn = !s || !s.len ? '' : { on: 'O aparelho avisa no fim, mesmo com o planner fechado. O Android pode atrasar alguns minutos.', ask: 'Para o aviso tocar com o planner fechado, permita os lembretes em Ajustes, na tela Conta.', old: 'O aviso toca só com o planner aberto neste aplicativo antigo.' }[perm] || 'Neste aparelho o aviso toca só com o planner aberto. O tempo continua contando mesmo se você fechar.';
  $('timer').innerHTML = !s ? `<div class="seg" style="margin-top:0" role="group" aria-label="Tipo de cronômetro">${Object.entries(MODES).map(([k, t]) => `<button type="button" data-a="mode|${k}" data-k="m${k}" aria-pressed="${k === mode}">${t}</button>`).join('')}</div>
<p style="margin:12px 0">${{ livre: 'Conta o tempo até você terminar.', tempo: `Conta ${E.len(c.count)} para trás e avisa no fim.`, pomodoro: `${c.focus} min de foco e ${c.rest} de pausa. A cada ${c.every} focos, uma pausa de ${c.long} min.` }[mode]}</p>${pick}<div class="row" style="margin-top:16px"><button type="button" class="main" data-a="start" data-k="go" ${sub ? '' : 'disabled'}>Começar</button></div>
${mode === 'livre' ? '' : `<details ${opened ? 'open' : ''}><summary>Mudar os tempos</summary><div class="two">${mode === 'tempo' ? n('count', 'Minutos', 1, 240) : n('focus', 'Foco, em minutos', 1, 240) + n('rest', 'Pausa curta', 1, 240) + n('long', 'Pausa longa', 1, 240) + n('every', 'Focos até a pausa longa', 2, 10)}</div><label class="row chk"><input type="checkbox" data-cfg="sound" ${c.sound ? 'checked' : ''}>Som e vibração no fim</label></details>`}`
    : `<p>${s.phase === 'foco' ? (s.mode === 'pomodoro' ? `Foco ${s.n + 1}` : MODES[s.mode]) + (s.since ? '' : ', parado') : s.phase === 'pausa' ? 'Pausa' : 'A pausa acabou'}</p><span class="clock" id="clock">${C.shown()}</span>${s.len ? `<div class="prog" id="tbar"><i style="width:${Math.min(100, C.elapsed() / s.len * 100)}%"></i></div>` : ''}<div style="margin-top:14px">${pick}</div>
<div class="row" style="margin-top:16px">${s.phase === 'pausa' ? '<button type="button" class="main" data-a="skip" data-k="go">Pular a pausa</button>' : s.since ? '<button type="button" class="main" data-a="pause" data-k="go">Pausar</button>' : `<button type="button" class="main" data-a="resume" data-k="go">${s.phase === 'espera' ? 'Começar outro foco' : 'Continuar'}</button>`}<button type="button" data-a="finish" data-k="end">Terminar</button></div>${warn ? `<p class="mute" style="margin-top:12px;font-size:15px">${warn}</p>` : ''}`;
  if (foc) $('timer').querySelector(`[data-cfg="${foc}"],[data-k="${foc}"]`)?.focus();
}
const sesRow = (s, day) => `<div class="item"><span class="hour">${E.len(Math.max(1, Math.round(s.sec / 60))).replace(' min', 'min').replace(' h', 'h')}</span><button type="button" class="open" data-a="ses|${esc(s.id)}" data-k="s${esc(s.id)}"><span data-l="materia">${dot(store.get('subjects/' + s.sub)?.c)}${esc(E.nameOf(s.sub))}</span><small>${[day && near(s.date), esc(store.get('topics/' + s.topic)?.t || ''), esc(s.note || '')].filter(Boolean).join(' · ')}</small></button></div>`;
const revRow = r => `<div class="item"><button type="button" class="ck" aria-pressed="false" aria-label="Revisei ${esc(r.t)}" data-a="rev|${esc(r.id)}|${r.i}" data-k="r${esc(r.id)}${r.i}">${icon('check')}</button><a class="open" href="#estudos/${esc(r.sub.id)}"><span data-l="conteudo">${esc(r.t)}</span><small>${esc(r.sub.name)}, revisão ${r.i + 1}${r.d < today() ? ', era para ' + br(r.d) : ''}</small></a></div>`;
const goalLine = (t, n, goal) => `<div class="gline"><div class="row between"><b>${t}</b><span>${E.len(n)}${goal ? ` de ${E.len(goal)}` : ''}</span></div>${goal ? meter(n / goal * 100) : ''}</div>`;

/* telas */
export function refresh() {
  if (!root?.isConnected) return; if (cur) return refreshOne(); if (!$('out') || !E.all().length) return; if (!$('et')) return route(tab); ({ hoje, materias, cronograma, horas })[tab]();
}
function hoje() {
  if (!$('timer')) return; timer(); const n = today(), w = monday(n), c = E.cfg(), r = E.dueReviews();
  html($('revs'), r.length ? `<h2>Revisões para hoje</h2>${r.map(revRow).join('')}` : ''); $('revs').hidden = !r.length;
  if (!($('tot').contains(document.activeElement) && document.activeElement.tagName === 'INPUT')) html($('tot'), `<h2>Seu tempo</h2>${goalLine('Hoje', E.minutes(n, n), +c.day)}${E.subjects().filter(s => +s.week || E.minutes(w, plus(w, 6), s.id)).map(s => goalLine(`${dot(s.c)}${esc(s.name)} na semana`, E.minutes(w, plus(w, 6), s.id), +s.week)).join('')}<details><summary>Meta do dia</summary><label>Minutos por dia, 0 para não ter meta<input type="number" inputmode="numeric" min="0" max="960" value="${c.day}" data-cfg="day"></label></details>`);
  html($('ses'), E.between(n, n).map(s => sesRow(s)).join('') || empty('O tempo aparece aqui quando você termina.'));
}
function materias() {
  const card = s => { const t = E.topics(s.id), ok = t.filter(x => x.done).length, h = E.habitOf(s), w = monday(today()), m = E.minutes(w, plus(w, 6), s.id); return `<a class="lcard" href="#estudos/${esc(s.id)}" data-k="${esc(s.id)}" style="min-height:0"><h2 data-l="materia">${dot(s.c)}${esc(s.name)}</h2><p>${E.KINDS[s.kind] || ''}${h ? ' · ' + esc(H.freqText(h)) + (H.on(h, today()).time ? ', ' + H.on(h, today()).time : '') : ''}</p><p>${E.len(m)}${+s.week ? ' de ' + E.len(+s.week) : ''} nesta semana</p>${t.length ? `<p>${ok} de ${t.length} conteúdos</p>${meter(ok / t.length * 100)}` : ''}</a>`; }, off = E.all().filter(s => s.off);
  html($('out'), `<div class="lists" style="margin-top:0">${E.subjects().map(card).join('')}</div>${off.length ? `<section><h2>Encerradas</h2>${off.map(s => `<div class="item"><a class="open" href="#estudos/${esc(s.id)}"><span data-l="materia">${esc(s.name)}</span></a><button type="button" data-a="on|${esc(s.id)}">Reabrir</button></div>`).join('')}</section>` : ''}`);
}
function cronograma() {
  const a = monday(at), days = S.map((_, i) => plus(a, i)), free = E.subjects().filter(s => !E.habitOf(s)), flex = E.subjects().filter(s => { const h = E.habitOf(s); return h && h.mode === 'vezes'; }), rv = E.reviews(a, plus(a, 6));
  const row = (x, d) => { const n = E.minutes(d, d, x.s.id); return `<div class="item"><span class="hour">${x.h.time || 'Livre'}</span><button type="button" class="open" data-habit="${esc(x.h.id)}" data-k="p${esc(x.s.id)}${d}"><span data-l="materia">${dot(x.s.c)}${esc(x.s.name)}</span><small>${[x.h.dur && H.len(x.h.dur), n && 'estudou ' + E.len(n), H.markOf(x.h, d) && 'feito'].filter(Boolean).join(' · ')}</small></button></div>`; };
  html($('out'), `<div class="row between"><h2>${br(a)} a ${br(plus(a, 6))}</h2><div class="row"><button type="button" class="sq" data-a="nav|estudos/cronograma/${plus(a, -7)}" data-k="pv" aria-label="Semana anterior">${icon('left')}</button><button type="button" data-a="nav|estudos/cronograma" data-k="nw">Hoje</button><button type="button" class="sq" data-a="nav|estudos/cronograma/${plus(a, 7)}" data-k="nx" aria-label="Próxima semana">${icon('right')}</button></div></div>
<p class="mute" style="max-width:62ch;margin-top:6px">Os dias e horários são os dos seus Hábitos. Toque em um para mudar.</p>${free.length || flex.length ? `<section>${free.map(s => `<div class="item"><span class="open"><span data-l="materia">${dot(s.c)}${esc(s.name)}</span><small>Ainda sem dias e horário</small></span><button type="button" data-a="plan|${esc(s.id)}">Definir</button></div>`).join('')}${flex.map(s => `<div class="item"><span class="open"><span data-l="materia">${dot(s.c)}${esc(s.name)}</span><small>${H.freqText(E.habitOf(s))}, em qualquer dia</small></span></div>`).join('')}</section>` : ''}
<div class="wk">${days.map(d => { const l = E.planOn(d).map(x => row(x, d)).join('') + rv.filter(r => r.d === d).map(revRow).join('') + D.tasksOn(d).filter(t => t.cat === 'Estudos').map(t => taskRow(t, d)).join(''); return `<section ${d === today() ? 'class="now"' : ''}><h3>${cap(DAYS[date(d).getDay()])}, ${+d.slice(8)}</h3>${l || '<p class="mute">Livre</p>'}</section>`; }).join('')}</div>`);
}
function horas() {
  const y = at.slice(0, 4), m = at.slice(0, 7), [a, b] = span === 'semana' ? [monday(at), plus(monday(at), 6)] : span === 'mes' ? [m + '-01', `${m}-${D.lastDay(m)}`] : [y + '-01-01', y + '-12-31'], n = today(), w = monday(n), tm = n.slice(0, 7), v = (p, q) => E.minutes(p, q);
  const go = k => { const d = date(at); return 'estudos/horas/' + span + '/' + (span === 'semana' ? plus(at, 7 * k) : iso(span === 'mes' ? new Date(d.getFullYear(), d.getMonth() + k, 1, 12) : new Date(d.getFullYear() + k, 0, 1, 12))); }, tiny = t => t < 60 ? t + 'min' : (t / 60).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + 'h', bar = (name, short, p, q) => { const t = v(p, q); return { name, short, v: t, text: E.len(t), tip: tiny(t) }; }, list = [];
  if (span === 'semana') S.forEach((s, i) => { const d = plus(a, i); list.push(bar(near(d), s, d, d)); }); else if (span === 'mes') for (let d = a; d <= b;) { let e = plus(monday(d), 6); if (e > b) e = b; list.push(bar(`${+d.slice(8)} a ${+e.slice(8)}`, `${+d.slice(8)} a ${+e.slice(8)}`, d, e)); d = plus(e, 1); } else MONTHS.forEach((t, i) => { const k = `${y}-${String(i + 1).padStart(2, '0')}`; list.push(bar(t, t.slice(0, 3), k + '-01', `${k}-${D.lastDay(k)}`)); });
  const all = v(a, b), days = new Set(E.between(a, b).map(s => s.date)).size, by = [...new Set(E.between(a, b).map(s => s.sub))].map(id => [id, E.minutes(a, b, id)]).sort((p, q) => q[1] - p[1]), rows = E.between(a, b), top = by[0]?.[1] || 1;
  html($('out'), `<div class="tiles">${[['Hoje', v(n, n)], ['Esta semana', v(w, plus(w, 6))], ['Este mês', v(tm + '-01', `${tm}-${D.lastDay(tm)}`)]].map(([t, k]) => `<div><span>${t}</span><b>${E.len(k)}</b></div>`).join('')}</div>
<div class="row between" style="margin-top:28px"><div class="seg" style="margin:0" role="group" aria-label="Período">${Object.entries(SPAN).map(([k, t]) => `<button type="button" data-a="nav|estudos/horas/${k}/${at}" data-k="v${k}" aria-pressed="${k === span}">${t}</button>`).join('')}</div><div class="row"><button type="button" class="sq" data-a="nav|${go(-1)}" data-k="pv" aria-label="Anterior">${icon('left')}</button><button type="button" class="sq" data-a="nav|${go(1)}" data-k="nx" aria-label="Próximo">${icon('right')}</button></div></div>
<h2 style="margin-top:18px">${span === 'semana' ? `${br(a)} a ${br(b)}` : span === 'mes' ? `${cap(MONTHS[+m.slice(5) - 1])} de ${y}` : y}</h2><p class="mute">${all ? `${E.len(all)} em ${days} ${days === 1 ? 'dia' : 'dias'} de estudo` : 'Nenhum tempo registrado.'}</p>${all ? `${bars(list, 'Tempo de estudo')}<section><h2>Por matéria</h2>${by.map(([id, k]) => `<div class="gline"><div class="row between"><b>${dot(store.get('subjects/' + id)?.c)}${esc(E.nameOf(id))}</b><span>${E.len(k)}</span></div>${meter(k / top * 100)}</div>`).join('')}</section><section><h2>Registros</h2>${rows.slice(0, 80).map(s => sesRow(s, true)).join('')}${rows.length > 80 ? `<p class="mute none">Mostrando os 80 mais novos de ${rows.length}.</p>` : ''}</section>` : ''}`);
}

/* uma matéria aberta */
function one() {
  root.innerHTML = `<a href="#estudos/materias" class="back">${icon('left')}Todas as matérias</a><div class="row between">${heading('<span data-l="materia" id="sname"></span>')}<div class="row"><button type="button" class="main" id="sgo">Estudar</button><button type="button" id="sedit">Editar</button></div></div><p class="mute" id="sinfo" style="margin-top:6px"></p>
<div class="cols"><div><section data-anc="conteudos"><div class="row between"><h2>Aulas e conteúdos</h2><button type="button" class="quiet" id="many">Adicionar várias</button></div><div id="tbar2"></div><form class="quick" id="nt"><input data-l="conteudo" name="t" maxlength="200" autocomplete="off" placeholder="Nome da aula ou do conteúdo" aria-label="Novo conteúdo"><button class="main">Incluir</button></form><div id="tl"></div></section></div>
<div><section data-anc="tempo" id="stime"></section><section data-anc="notas"><h2><label for="snote">Anotações</label></h2><textarea data-l="materia-nota" id="snote" class="paper" maxlength="20000" data-doc="subjects/${esc(cur)}" data-f="note"></textarea></section><section data-anc="folhas" id="sheets2"></section><section data-anc="ultimos" id="slast"></section></div></div>`;
  draws.push(bind(root)); const me = cur; $('sgo').onclick = () => { if (!C.state()) { sub = me; topic = ''; } location.hash = 'estudos/hoje'; }; $('sedit').onclick = () => subjectForm(me); $('many').onclick = () => manyForm(me);
  $('nt').onsubmit = e => { e.preventDefault(); const i = e.target.t, t = i.value.trim(); if (!t) return i.focus(); E.addTopics(me, [t]); i.value = ''; i.focus(); };
  root.addEventListener('click', click);
  $('tl').addEventListener('click', e => { const id = e.target.closest('[data-rm]')?.dataset.rm; if (id) { store.edit('topics/' + id, { gone: true }); toast('Conteúdo removido.', () => store.edit('topics/' + id, { gone: false })); } });
  $('tl').oninput = e => { if (e.target.dataset.id) store.edit('topics/' + e.target.dataset.id, { t: e.target.value }); }; $('tl').addEventListener('focusout', () => setTimeout(() => calm(refresh)));
}
function refreshOne() {
  const s = E.get(cur); if (!s) { location.hash = 'estudos/materias'; return; } if (!$('sname')) return; draws.forEach(f => f());
  const t = E.topics(cur), ok = t.filter(x => x.done).length, h = E.habitOf(s), w = monday(today()), m = today().slice(0, 7), last = E.sessions().filter(x => x.sub === cur).slice(0, 5), f = s.folder && store.get('folders/' + s.folder), pg = f && !f.gone ? store.list('pages').filter(p => !p.gone && p.folder === s.folder) : [];
  $('sname').textContent = s.name; $('sinfo').textContent = [E.KINDS[s.kind], s.off && 'encerrada', h ? `${H.freqText(h)}${H.on(h, today()).time ? ' às ' + H.on(h, today()).time : ''}` : ''].filter(Boolean).join(' · ');
  html($('tbar2'), t.length ? `<p class="mute">${ok} de ${t.length} concluídos</p>${meter(ok / t.length * 100, `${ok} de ${t.length} conteúdos concluídos`)}` : '');
  if (!($('tl').contains(document.activeElement) && document.activeElement.tagName === 'INPUT')) html($('tl'), t.map(x => { const r = (x.rev || []).find(y => !y.done); return `<div class="item ${x.done ? 'done' : ''}"><button type="button" class="ck" aria-pressed="${!!x.done}" aria-label="Concluir ${esc(x.t)}" data-a="ck|${esc(x.id)}" data-k="c${esc(x.id)}">${icon('check')}</button><div class="two-in one-in"><input data-l="conteudo" value="${esc(x.t)}" data-id="${esc(x.id)}" data-f="t" maxlength="200" aria-label="Conteúdo">${x.done ? `<small>${[x.doneAt && 'Feito em ' + br(x.doneAt), r && 'revisar em ' + br(r.d)].filter(Boolean).join(', ')}</small>` : ''}</div><button type="button" class="sq" data-rm="${esc(x.id)}" aria-label="Remover ${esc(x.t)}">${icon('x')}</button></div>`; }).join('') || empty('Liste as aulas ou os assuntos para ir marcando.'));
  html($('stime'), `<h2>Tempo</h2>${goalLine('Esta semana', E.minutes(w, plus(w, 6), cur), +s.week)}${goalLine('Este mês', E.minutes(m + '-01', `${m}-${D.lastDay(m)}`, cur))}${goalLine('Desde o começo', E.minutes('0', '9', cur))}${h ? '' : `<button type="button" data-a="plan|${esc(cur)}" style="margin-top:12px">Definir dias e horário</button>`}`);
  html($('sheets2'), f && !f.gone ? `<h2>Folhas da caneta</h2>${pg.map(p => `<div class="item"><a class="open" href="#caneta/${esc(p.id)}"><span data-l="folha">${esc(p.title || 'Sem nome')}</span><small data-l="folha-sobre">${esc(p.about || '')}</small></a></div>`).join('') || empty(`A pasta ${esc(f.name)} ainda está vazia.`)}` : ''); $('sheets2').hidden = !(f && !f.gone);
  html($('slast'), last.length ? `<h2>Últimos registros</h2>${last.map(x => sesRow(x, true)).join('')}` : ''); $('slast').hidden = !last.length;
}
function subjectForm(id) {
  const s = id ? store.get('subjects/' + id) : { kind: 'curso', c: Object.keys(H.COLORS)[1 + E.all().length % 7] }, F = store.list('folders').filter(f => !f.gone), cs = Object.entries(H.COLORS).filter(([k]) => k);
  show(`<form class="edit" novalidate>${head(id ? 'Editar matéria' : 'Nova matéria')}<label>Nome<input data-l="materia" name="name" maxlength="80" autocomplete="off" value="${esc(s.name)}" placeholder="Ex.: Inglês" ${id ? '' : 'autofocus'}></label>
<div class="two"><label>Tipo<select name="kind">${opts(E.KINDS, s.kind)}</select></label><label>Meta por semana, em minutos<input type="number" name="week" min="0" max="6000" inputmode="numeric" value="${s.week || ''}" placeholder="Sem meta"></label>
<label>Dias e horário vêm do hábito<select name="habit">${opts({ '': 'Definir depois', ...Object.fromEntries(H.habits().map(h => [h.id, esc(h.t)])), ...(s.habit && !H.habits().some(h => h.id === s.habit) ? { [s.habit]: 'Hábito ainda não criado' } : {}) }, s.habit)}</select></label>${F.length ? `<label>Pasta da Caneta<select name="folder">${opts({ '': 'Nenhuma', ...Object.fromEntries(F.map(f => [f.id, esc(f.name)])) }, s.folder)}</select></label>` : ''}</div>
<fieldset class="pics"><legend>Cor</legend>${cs.map(([k, n]) => `<label><input type="radio" name="c" value="${k}" ${s.c === k ? 'checked' : ''} aria-label="${n}"><span><i style="background:${k}"></i></span></label>`).join('')}</fieldset>
<label class="row"><input type="checkbox" name="rev" ${s.rev ? 'checked' : ''}><span>Lembrar de revisar cada conteúdo depois de 1, 7 e 30 dias</span></label>${id ? `<label class="row"><input type="checkbox" name="off" ${s.off ? 'checked' : ''}>Encerrada (o histórico continua guardado)</label>` : ''}
<p id="fmsg" role="alert"></p><div class="row between foot"><div>${id ? '<button type="button" id="del">Excluir</button>' : ''}</div><button class="main">Salvar</button></div></form>`, () => {
    const f = $('dlg').querySelector('form');
    f.onsubmit = e => { e.preventDefault(); const name = f.elements.name.value.trim(); if (!name) { $('fmsg').textContent = 'Dê um nome.'; return f.elements.name.focus(); } const to = id || uid(), o = { name, kind: f.kind.value, week: Math.max(0, Math.round(+f.week.value) || 0), habit: f.habit.value, c: f.querySelector('[name=c]:checked')?.value || '', rev: f.rev.checked, ...(f.folder && { folder: f.folder.value }), ...(id ? { off: f.off.checked } : { at: Date.now(), gone: false }) }; store.edit('subjects/' + to, o); close(); id ? toast('Matéria salva.') : location.hash = 'estudos/' + to; };
    if ($('del')) $('del').onclick = () => { store.edit('subjects/' + id, { gone: true }); close(); location.hash = 'estudos/materias'; toast('Matéria excluída. As horas continuam no histórico.', () => store.edit('subjects/' + id, { gone: false })); };
  });
}
function manyForm(id) {
  const last = Math.max(0, ...E.topics(id).map(t => +(t.t.match(/(\d+)\s*$/) || [])[1] || 0));
  show(`<form class="edit" novalidate>${head('Adicionar várias')}<p class="mute">Cria uma linha para cada número, como Aula 1, Aula 2 e Aula 3.</p><label>Nome<input data-l="conteudo" name="n" maxlength="60" value="Aula" autocomplete="off"></label><div class="two"><label>Do número<input type="number" name="a" min="1" max="9999" inputmode="numeric" value="${last + 1}"></label><label>Até o número<input type="number" name="b" min="1" max="9999" inputmode="numeric" autofocus></label></div><p id="fmsg" role="alert"></p><div class="row between foot"><span></span><button class="main">Adicionar</button></div></form>`, () => {
    const f = $('dlg').querySelector('form'); f.onsubmit = e => { e.preventDefault(); const a = Math.round(+f.a.value), b = Math.round(+f.b.value), n = f.n.value.trim(); if (!n || !(a > 0) || !(b >= a)) return $('fmsg').textContent = 'Confira o nome e os números.'; if (b - a > 99) return $('fmsg').textContent = 'Adicione no máximo 100 por vez.'; E.addTopics(id, Array.from({ length: b - a + 1 }, (_, i) => `${n} ${a + i}`)); close(); toast(`${b - a + 1} adicionados.`); };
  });
}
