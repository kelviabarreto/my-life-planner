// Academia: treino com descanso, fichas e evolução. #academia/hoje, #academia/fichas, #academia/fichas/<ficha> e #academia/evolucao.
import { $, esc, icon, uid, toast, today, plus, monday, date, DAYS } from '../util.js';
import * as store from '../store.js';
import * as A from '../academia.js';
import * as foto from '../foto-treino.js';
import { CLIENTES } from '../config.js'; // sem o aplicativo Android, a leitura da foto não existe: nem mostra o botão
import * as H from '../habitos.js';
import * as descanso from '../descanso.js';
import * as lembretes from '../lembretes.js';
import { native } from '../platform.js';
import { show, close, head, opts } from '../formularios.js';
import { line } from '../graficos.js';
import { heading, html, empty, seg, meter, bars, near, br } from '../ui.js';
const TABS = { hoje: 'Treinar', fichas: 'Fichas', evolucao: 'Evolução' }, WEEK = [1, 2, 3, 4, 5, 6, 0], S3 = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
let root = null, tab = 'hoje', cur = '', open = null, chart = '', shape = '', timer = 0, lock = null, late = false, held = 0;
const many = (n, one, more) => `${n} ${n === 1 ? one : more}`, series = n => many(n, 'série', 'séries');
export const page = () => cur ? 'academia/' + cur : 'academia';

export function mount(el) {
  root = el; for (const t of ['pointerdown', 'pointerup', 'pointercancel']) document.addEventListener(t, press); timer = setInterval(clock, 1000); document.addEventListener('visibilitychange', awake);
  if (native) lembretes.exactState().then(s => { late = !!s && s !== 'granted'; refresh(); });
}
/* Com o dedo na tela nada é redesenhado: sair de um campo direto para um botão trocaria o botão antes do clique, e o toque se perderia. */
function press(e) { if (e.type === 'pointerdown') held = Date.now(); else { const h = held; setTimeout(() => { if (held === h) { held = 0; refresh(); } }, 150); } }
export function leave() { root = null; held = 0; for (const t of ['pointerdown', 'pointerup', 'pointercancel']) document.removeEventListener(t, press); clearInterval(timer); document.removeEventListener('visibilitychange', awake); awake(); }
export function route(rest) {
  if (!root) return; const [a, b] = rest.split('/'); tab = a in TABS ? a : 'hoje'; cur = tab === 'fichas' && A.get(b) ? b : '';
  const n = root.cloneNode(false); root.replaceWith(n); root = n; shape = '';
  root.innerHTML = cur ? `<a href="#academia/fichas" class="back">${icon('left')}Todas as fichas</a><div class="row between">${heading('<span id="wname" data-l="ficha"></span>')}<div class="row"><button type="button" class="main" data-a="start|${esc(cur)}">Começar treino</button><button type="button" data-a="wedit|${esc(cur)}">Editar ficha</button></div></div><p class="mute" id="winfo" style="margin-top:6px"></p><div id="out"></div>`
    : `<div class="row between">${heading('Academia')}${tab === 'fichas' ? '<button type="button" class="main" data-a="wnew">Nova ficha</button>' : ''}</div>${seg('gt', 'Parte da academia', TABS, tab, 'fill')}<div id="out"></div>`;
  if ($('gt')) $('gt').onclick = e => { const v = e.target.dataset.v; if (v) location.hash = 'academia/' + v; };
  root.addEventListener('click', click); root.addEventListener('input', typed); root.addEventListener('change', changed);
  root.addEventListener('focusin', e => { if (e.target.dataset.f) e.target.dataset.was = e.target.value; }); root.addEventListener('focusout', () => setTimeout(refresh));
  refresh(); awake();
}
/* Durante o treino a tela não apaga, quando o aparelho permite. */
async function awake() {
  const want = !!root && tab === 'hoje' && !document.hidden && !!A.active();
  try { if (want && !lock) { lock = 'wait'; lock = await navigator.wakeLock?.request('screen') || null; lock?.addEventListener('release', () => { lock = null; }); } else if (!want && lock?.release) { const l = lock; lock = null; await l.release(); } } catch { lock = null; }
}
function clock() { const s = tab === 'hoje' && A.active(); if (s && $('gclock')) { const n = Math.max(0, Math.floor((Date.now() - s.at) / 1000)), p = x => String(x).padStart(2, '0'), h = n / 3600 | 0; $('gclock').textContent = `${h ? h + ':' + p(n % 3600 / 60 | 0) : n / 60 | 0}:${p(n % 60)}`; } }

/* cliques */
function click(e) {
  const b = e.target.closest('[data-a]'); if (!b) return; held = 0; const [a, x, y] = b.dataset.a.split('|'), s = A.active(); if (document.activeElement?.tagName === 'INPUT') document.activeElement.blur();
  ({
    start: () => begin(x), wnew: () => fichaForm(), wedit: () => fichaForm(x), go: () => { location.hash = x; },
    enew: () => exForm(null, v => A.setEx(cur, ex => { ex.push(v); })), paste: () => pasteForm(), photo: photoForm, eedit: () => editEx(x),
    up: () => A.setEx(cur, ex => { const i = ex.findIndex(v => v.id === x); if (i > 0) ex.splice(i - 1, 0, ex.splice(i, 1)[0]); }),
    open: () => { open = open === x ? '' : x; refresh(); }, tick: () => tick(s, x, +y), all: () => tickAll(s, x),
    plus: () => A.change(s.id, ex => { const v = ex.find(k => k.id === x), l = v.sets.at(-1); v.sets.push({ kg: l?.kg ?? '', reps: l?.reps ?? v.reps, done: false }); }),
    minus: () => A.change(s.id, ex => { const v = ex.find(k => k.id === x); if (v.sets.length > 1 && !v.sets.at(-1).done) v.sets.pop(); }),
    extra: () => extra(s), finish: () => finish(s), past: () => pastForm(x),
  })[a]?.(); refresh();
}
function begin(id) {
  const on = A.active(); if (on) { location.hash = 'academia/hoje'; return toast(`O treino “${on.t}” ainda está aberto. Termine esse primeiro.`); }
  if (id && !A.get(id).ex?.length) return toast('Inclua pelo menos um exercício na ficha.');
  A.start(id); open = null; location.hash === '#academia/hoje' ? (refresh(), awake()) : location.hash = 'academia/hoje'; scrollTo(0, 0);
}
function after(s, from) { // o que vem depois desta série
  const e = A.nextUp(s, from); return e ? `série ${e.sets.findIndex(x => !x.done) + 1} de ${e.t}` : 'terminar o treino';
}
function tick(s, id, i) {
  const was = s.ex.find(e => e.id === id), on = !was.sets[i].done;
  A.change(s.id, ex => { Object.assign(ex.find(e => e.id === id).sets[i], on ? { done: true, at: Date.now() } : { done: false, at: 0 }); });
  if (!on) return descanso.stop(); moved(s.id, id, was.rest);
}
function tickAll(s, id) {
  const e = s.ex.find(x => x.id === id), on = !A.exDone(e), old = e.sets.map(x => ({ ...x }));
  A.change(s.id, ex => { ex.find(x => x.id === id).sets.forEach(x => { if (x.done !== on) Object.assign(x, on ? { done: true, at: Date.now() } : { done: false, at: 0 }); }); });
  if (on) return moved(s.id, id, e.rest); descanso.stop(); open = id; refresh();
  toast('Exercício desmarcado.', () => A.change(s.id, ex => { ex.find(x => x.id === id).sets = old; }));
}
function moved(sid, id, rest) { // depois de marcar: descanso e próximo exercício
  const s = store.get('gyms/' + sid), next = A.nextUp(s, id); if (A.exDone(s.ex.find(e => e.id === id))) open = next?.id || '';
  if (next) descanso.start(rest, after(s, id)); else { descanso.stop(); toast('Todas as séries feitas. Toque em Terminar treino.'); } refresh();
}
function typed(e) {
  const { f, e: id, i } = e.target.dataset, s = A.active(); if (!f || !s || f === 'rest') return; const v = f === 'kg' ? A.num(e.target.value) : e.target.value.slice(0, 20);
  e.target.setAttribute('aria-invalid', v === null); if (v === null) return; A.change(s.id, ex => { ex.find(x => x.id === id).sets[+i][f] = v; });
}
function changed(e) {
  const t = e.target, { f, e: id, i } = t.dataset, s = A.active(); if (t.id === 'exsel') { chart = t.value; refresh(); } if (t.id === 'gsound') return A.setCfg({ sound: t.checked }); if (!f || !s) return;
  if (f === 'rest') return A.change(s.id, ex => { ex.find(x => x.id === id).rest = +t.value; });
  const v = f === 'kg' ? A.num(t.value) : t.value, was = f === 'kg' ? A.num(t.dataset.was) : t.dataset.was; if (v === null) { $('glist').dataset.h = ''; return toast('Escreva a carga só com números, como 12,5.'); }
  A.change(s.id, ex => { ex.find(x => x.id === id).sets.forEach((x, k) => { if (k > +i && !x.done && x[f] === was) x[f] = v; }); }); // as séries seguintes acompanham
}

/* telas */
export function refresh() {
  if (!root?.isConnected || !$('out') || Date.now() - held < 3000) return; const f = document.activeElement; if (f?.tagName === 'INPUT' && $('out').contains(f) && f.type !== 'checkbox') return;
  if (cur) return ficha(); ({ hoje, fichas, evolucao })[tab]();
}
const daysText = w => !w.days?.length ? 'Sem dia fixo' : w.days.length === 7 ? 'Todos os dias' : WEEK.filter(i => w.days.includes(i)).map(i => S3[i]).join(', ');
const pastRow = s => { const n = A.tally(s); return `<div class="item"><span class="hour">${s.min < 60 ? s.min + ' min' : H.len(s.min).replace(' min', '')}</span><button type="button" class="open" data-a="past|${esc(s.id)}" data-k="p${esc(s.id)}"><span data-l="ficha">${esc(s.t)}</span><small>${near(s.date)} · ${n.done === n.all ? series(n.done) : `${n.done} de ${series(n.all)}`}</small></button></div>`; };
function hoje() {
  const s = A.active(); if (s) return training(s); shape = '';
  const all = A.fichas(), pick = A.forToday(), w = A.week(), done = A.sessionsIn(today(), today()), rest = all.filter(x => x.id !== pick?.w.id), last = A.sessions().slice(0, 5);
  if (!all.length) return html($('out'), `<div class="hcard hnext"><h2>Monte sua primeira ficha</h2><p>Coloque os exercícios do seu treino com séries, repetições, carga e descanso. Na academia, é só abrir e marcar.</p><div class="row"><button type="button" class="main" data-a="wnew">Criar ficha</button><button type="button" data-a="start|">Treinar sem ficha</button></div></div>${last.length ? `<section><h2>Últimos treinos</h2>${last.map(pastRow).join('')}</section>` : ''}`);
  const main = pick && !done.length ? `<div class="hcard hnext"><p>${pick.why === 'dia' ? 'Treino de hoje' : 'Próximo treino'}</p><h2 data-l="ficha">${esc(pick.w.t)}</h2><p>${pick.w.ex.map(e => esc(e.t)).join(', ')}</p><div class="row"><button type="button" class="main" data-a="start|${esc(pick.w.id)}">Começar treino</button><button type="button" data-a="go|academia/fichas/${esc(pick.w.id)}">Ver ficha</button></div></div>`
    : done.length ? `<div class="hcard hnext"><h2>Treino de hoje feito</h2><p>${done.map(x => `${esc(x.t)}, ${H.len(x.min)}`).join('. ')}.</p></div>` : `<div class="hcard hnext"><h2>Falta incluir os exercícios</h2><p>Sua ficha ainda está vazia.</p><div class="row"><button type="button" class="main" data-a="go|academia/fichas/${esc(all[0].id)}">Abrir ${esc(all[0].t)}</button></div></div>`;
  const list = done.length ? all : rest;
  html($('out'), `<div class="cols" style="margin-top:0"><div>${main}<section data-anc="outras"><h2>${done.length ? 'Fichas' : 'Outras opções'}</h2>${list.map(x => `<div class="item"><a class="open" href="#academia/fichas/${esc(x.id)}" data-k="w${esc(x.id)}"><span data-l="ficha">${esc(x.t)}</span><small>${daysText(x)} · ${many(x.ex?.length || 0, 'exercício', 'exercícios')}</small></a><button type="button" data-a="start|${esc(x.id)}" data-k="s${esc(x.id)}">Começar</button></div>`).join('')}<div class="item"><span class="open"><span>Treino livre</span><small>Vai incluindo os exercícios na hora</small></span><button type="button" data-a="start|" data-k="free">Começar</button></div></section></div>
<div><section data-anc="semana"><h2>Nesta semana</h2><p style="margin-top:8px">${w.goal ? `${w.done} de ${many(w.goal, 'dia', 'dias')} de treino` : many(w.done, 'dia de treino', 'dias de treino')}</p>${w.goal ? meter(w.done / w.goal * 100) : ''}</section><section data-anc="ultimos"><h2>Últimos treinos</h2>${last.map(pastRow).join('') || empty('Seus treinos aparecem aqui quando você terminar o primeiro.')}</section></div></div>`);
}
function training(s) {
  if (open === null || (open && !s.ex.some(e => e.id === open))) open = A.nextUp(s, s.ex[0]?.id)?.id || ''; const n = A.tally(s);
  if (shape !== s.id) { shape = s.id; $('out').dataset.h = ''; $('out').innerHTML = `<div class="ghead"><div><h2 data-l="ficha" id="gname"></h2><p id="gsum"></p></div><span class="clock" id="gclock" role="timer" aria-label="Tempo de treino"></span><div id="gprog"></div></div><div id="glist"></div><div class="row" style="margin-top:18px"><button type="button" class="main" data-a="finish">Terminar treino</button><button type="button" data-a="extra">Incluir exercício</button></div><label class="row chk gsound"><input type="checkbox" id="gsound">Som e vibração no fim do descanso</label><p class="mute" id="glate" hidden>Com a tela apagada, o Android pode atrasar o aviso do descanso. Para tocar na hora certa, libere o horário exato em <a href="#ajustes">Ajustes, na tela Conta</a>.</p>`; }
  $('gname').textContent = s.t; $('gsum').textContent = n.all ? `${n.done} de ${series(n.all)}` : 'Inclua o primeiro exercício'; html($('gprog'), n.all ? meter(n.done / n.all * 100, `${n.done} de ${series(n.all)} feitas`) : ''); $('gsound').checked = A.cfg().sound; $('glate').hidden = !late; clock();
  html($('glist'), s.ex.map(e => exCard(e)).join(''));
}
function exCard(e) {
  const id = esc(e.id), ok = A.exDone(e), on = open === e.id, k = e.sets.filter(x => x.done).length, last = A.history(e.t)[0];
  const top = `<div class="item ${ok ? 'done' : ''}"><button type="button" class="ck" aria-pressed="${ok}" aria-label="Concluir ${esc(e.t)}" data-a="all|${id}" data-k="a${id}">${icon('check')}</button><button type="button" class="open" aria-expanded="${on}" data-a="open|${id}" data-k="o${id}"><span data-l="exercicio">${esc(e.t)}</span><small>${k ? `${k} de ${series(e.sets.length)}` : A.planText({ ...e, sets: e.sets.length, kg: e.sets[0]?.kg })}</small></button><span class="gchev">${icon(on ? 'up' : 'down')}</span></div>`;
  if (!on) return `<section class="gex">${top}</section>`;
  return `<section class="gex on">${top}${e.note ? `<p class="mute" data-l="exercicio-nota">${esc(e.note)}</p>` : ''}${last ? `<p class="mute">Última vez, ${br(last.s.date)}: ${last.sets.map(x => esc(A.setText(x))).join(', ')}</p>` : ''}
<div class="gset gh" aria-hidden="true"><span></span><span>Carga (kg)</span><span>Repetições</span><span>Feita</span></div>${e.sets.map((x, i) => `<div class="gset ${x.done ? 'ok' : ''}"><b>${i + 1}</b><input inputmode="decimal" autocomplete="off" maxlength="7" value="${x.kg === '' || x.kg == null ? '' : String(x.kg).replace('.', ',')}" placeholder="–" data-f="kg" data-e="${id}" data-i="${i}" aria-label="Carga da série ${i + 1}, em kg"><input data-l="exercicio-reps" autocomplete="off" maxlength="20" value="${esc(x.reps)}" placeholder="–" data-f="reps" data-e="${id}" data-i="${i}" aria-label="Repetições da série ${i + 1}"><button type="button" class="ck" aria-pressed="${x.done}" aria-label="Série ${i + 1} feita" data-a="tick|${id}|${i}" data-k="t${id}${i}">${icon('check')}</button></div>`).join('')}
<div class="row between gopt"><label>Descanso<select data-f="rest" data-e="${id}">${restOpts(e.rest)}</select></label><div class="row"><button type="button" data-a="minus|${id}" data-k="m${id}" ${e.sets.length > 1 && !e.sets.at(-1).done ? '' : 'disabled'}>Tirar série</button><button type="button" data-a="plus|${id}" data-k="p${id}">Mais uma série</button></div></div></section>`;
}
const restOpts = v => opts(Object.fromEntries([...new Set([...A.RESTS, +v || 0])].sort((a, b) => a - b).map(n => ['r' + n, n ? A.secs(n) : 'Sem descanso'])), 'r' + (+v || 0)).replaceAll('value="r', 'value="');

function fichas() {
  html($('out'), A.fichas().length ? `<div class="lists" style="margin-top:0">${A.fichas().map(w => `<a class="lcard" href="#academia/fichas/${esc(w.id)}" data-k="${esc(w.id)}"><h2 data-l="ficha">${esc(w.t)}</h2><p>${daysText(w)}</p>${w.ex?.length ? `<ul>${w.ex.slice(0, 5).map(e => `<li data-l="exercicio">${esc(e.t)}</li>`).join('')}</ul>${w.ex.length > 5 ? `<p>e mais ${w.ex.length - 5}</p>` : ''}` : '<p>Sem exercícios ainda</p>'}</a>`).join('')}</div>` : empty('Nenhuma ficha ainda. Crie uma para cada treino, como Treino A e Treino B.'));
}
function ficha() {
  const w = A.get(cur); if (!w) { location.hash = 'academia/fichas'; return; } const ex = w.ex || []; $('wname').textContent = w.t; $('winfo').textContent = [daysText(w), w.note].filter(Boolean).join(' · ');
  html($('out'), `<section data-anc="exercicios"><h2>Exercícios</h2>${ex.map((e, i) => `<div class="item"><span class="hour gnum">${i + 1}</span><button type="button" class="open" data-a="eedit|${esc(e.id)}" data-k="e${esc(e.id)}"><span data-l="exercicio">${esc(e.t)}</span><small>${esc([A.planText(e), e.note].filter(Boolean).join(' · '))}</small></button><button type="button" class="sq" data-a="up|${esc(e.id)}" data-k="u${esc(e.id)}" aria-label="Subir ${esc(e.t)}" ${i ? '' : 'disabled'}>${icon('up')}</button></div>`).join('') || empty('Inclua um por um, fotografe o treino ou cole o texto de uma vez.')}<div class="row" style="margin-top:16px"><button type="button" class="main" data-a="enew">Incluir exercício</button>${native || !CLIENTES ? '<button type="button" data-a="photo">Preencher por foto</button>' : ''}<button type="button" data-a="paste">Colar treino em texto</button></div></section>`);
}
// o que foi anotado na antiga parte de exercícios de Bem-estar: só leitura
const past = () => { const o = A.older(); return o.length ? `<details class="more" id="gold"><summary>Exercícios anotados antes em Bem-estar (${o.length})</summary>${o.slice(0, 120).map(x => `<div class="item"><span class="hour">${br(x.d)}</span><span class="open"><span>${esc(x.t)}</span><small>${x.min} min</small></span></div>`).join('')}</details>` : ''; };
function evolucao() {
  const n = today(), a = monday(n), m = n.slice(0, 7), names = A.known(), mon = A.sessionsIn(m + '-01', n), all = A.sessions(); if (!all.length) return html($('out'), empty('Termine o primeiro treino para ver sua evolução aqui.') + past());
  if (!names.includes(chart)) chart = names.find(t => A.history(t).some(h => h.kg !== null)) || names[0] || '';
  const wks = Array.from({ length: 8 }, (_, i) => plus(a, 7 * (i - 7))).map(d => { const k = new Set(A.sessionsIn(d, plus(d, 6)).map(s => s.date)).size; return { name: `Semana de ${br(d)}`, short: `${+d.slice(8)}/${+d.slice(5, 7)}`, v: k, text: many(k, 'dia', 'dias'), tip: k }; });
  const h = chart ? A.history(chart) : [], kg = h.filter(x => x.kg !== null).slice(0, 12).reverse(), top = Math.max(...kg.map(x => x.kg));
  html($('out'), `<div class="tiles"><div><span>Treinos no mês</span><b>${mon.length}</b></div><div><span>Tempo no mês</span><b>${H.len(mon.reduce((t, s) => t + s.min, 0))}</b></div><div><span>Desde o começo</span><b>${all.length}</b></div></div><section data-anc="semanas"><h2>Dias de treino por semana</h2>${bars(wks, 'Dias de treino por semana')}</section>
${names.length ? `<section data-anc="carga"><h2>Carga por exercício</h2><label class="gsel"><span class="sr">Exercício</span><select id="exsel">${names.map(t => `<option ${t === chart ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>${kg.length ? `<p style="margin-top:12px">Maior carga: <b>${A.kgText(top)}</b></p>` : ''}${kg.length > 1 ? line(kg.map(x => ({ name: br(x.s.date), short: `${+x.s.date.slice(8)}/${+x.s.date.slice(5, 7)}`, v: x.kg })), A.kgText, `Carga de ${chart}`) : `<p class="mute">${kg.length ? 'O gráfico aparece a partir do segundo treino com carga.' : 'Este exercício ainda não tem carga anotada.'}</p>`}
<div style="margin-top:14px">${h.slice(0, 5).map(x => `<div class="item"><span class="hour">${+x.s.date.slice(8)}/${x.s.date.slice(5, 7)}</span><span class="open"><span>${x.sets.map(y => esc(A.setText(y))).join(', ')}</span></span></div>`).join('')}</div></section>` : ''}
<section data-anc="registros"><h2>Treinos feitos</h2>${all.slice(0, 60).map(pastRow).join('')}${all.length > 60 ? `<p class="mute none">Mostrando os 60 mais novos de ${all.length}.</p>` : ''}</section>${past()}`);
}

/* janelas */
const form = () => $('dlg').querySelector('form'), no = (m, el) => { $('fmsg').textContent = m; el?.focus(); };
function fichaForm(id) {
  const w = id ? A.get(id) : { t: '', days: [], note: '' }, sug = ['Treino A', 'Treino B', 'Treino C', 'Treino D'].find(t => !A.fichas().some(x => x.t === t)) || '';
  show(`<form class="edit" novalidate>${head(id ? 'Editar ficha' : 'Nova ficha')}<label>Nome<input data-l="ficha" name="t" maxlength="80" autocomplete="off" value="${esc(id ? w.t : sug)}" ${id ? '' : 'autofocus'}></label><fieldset class="wd"><legend>Em quais dias (nenhum: uma ficha depois da outra)</legend>${WEEK.map(i => `<label><input type="checkbox" name="days" value="${i}" ${w.days?.includes(i) ? 'checked' : ''}><span aria-label="${DAYS[i]}">${DAYS[i].slice(0, 3)}</span></label>`).join('')}</fieldset>
<label>Anotação (opcional)<input data-l="ficha-nota" name="note" maxlength="300" autocomplete="off" value="${esc(w.note)}" placeholder="Ex.: pernas e glúteos"></label><p id="fmsg" role="alert"></p><div class="row between foot"><div class="row">${id ? '<button type="button" id="del">Excluir</button><button type="button" id="dup">Duplicar</button>' : ''}</div><button class="main">Salvar</button></div></form>`, () => {
    const f = form(); f.onsubmit = e => {
      e.preventDefault(); const t = f.t.value.trim(); if (!t) return no('Dê um nome à ficha.', f.t); const n = id || uid();
      A.saveFicha(n, { t, note: f.note.value.trim(), days: [...f.querySelectorAll('[name=days]:checked')].map(x => +x.value), ...(id ? {} : { ex: [], at: Date.now(), gone: false }) }); close(); if (!id) location.hash = 'academia/fichas/' + n; toast(id ? 'Ficha salva.' : 'Ficha criada. Agora inclua os exercícios.');
    };
    if (id) { $('del').onclick = () => { A.saveFicha(id, { gone: true }); close(); toast('Ficha excluída. Os treinos feitos continuam guardados.', () => A.saveFicha(id, { gone: false })); }; $('dup').onclick = () => { const n = A.copyFicha(id); close(); location.hash = 'academia/fichas/' + n; toast('Ficha duplicada.'); }; }
  });
}
/* Janela de um exercício. saved(valor, guardar na ficha?) */
function exForm(e, saved, o = {}) {
  const x = e || { t: '', sets: 3, reps: '12', kg: '', rest: 60, note: '' };
  show(`<form class="edit" novalidate>${head(e ? 'Editar exercício' : 'Incluir exercício')}<label>Exercício<input data-l="exercicio" name="t" maxlength="80" autocomplete="off" list="exs" value="${esc(x.t)}" placeholder="Ex.: Leg press" ${e ? '' : 'autofocus'}></label><datalist id="exs">${A.allNames().map(t => `<option value="${esc(t)}">`).join('')}</datalist>
<div class="two"><label>Séries<input name="sets" type="number" inputmode="numeric" min="1" max="20" value="${x.sets}"></label><label>Repetições ou tempo<input data-l="exercicio-reps" name="reps" maxlength="20" autocomplete="off" value="${esc(x.reps)}" placeholder="12, 10 a 12, 30 s"></label><label>Carga em kg (opcional)<input name="kg" inputmode="decimal" maxlength="7" autocomplete="off" value="${x.kg === '' || x.kg == null ? '' : String(x.kg).replace('.', ',')}"></label><label>Descanso<select name="rest">${restOpts(x.rest)}</select></label></div>
<label>Observação (opcional)<input data-l="exercicio-nota" name="note" maxlength="200" autocomplete="off" value="${esc(x.note)}" placeholder="Ex.: banco no 3, descer devagar"></label>${o.ficha ? `<label class="row chk" style="margin:0"><input type="checkbox" name="keep" checked>Guardar também na ficha ${esc(o.ficha)}</label>` : ''}<p id="fmsg" role="alert"></p><div class="row between foot"><div>${o.drop ? '<button type="button" id="del">Excluir</button>' : ''}</div><button class="main">Salvar</button></div></form>`, () => {
    const f = form(); f.onsubmit = ev => {
      ev.preventDefault(); const t = f.t.value.trim(), sets = Math.round(+f.sets.value), kg = A.num(f.kg.value); if (!t) return no('Escreva o nome do exercício.', f.t); if (!(sets >= 1 && sets <= 20)) return no('Use de 1 a 20 séries.', f.sets); if (kg === null) return no('Escreva a carga só com números, como 12,5.', f.kg);
      const v = { ...(e || { id: uid() }), t, sets, reps: f.reps.value.trim(), kg, rest: +f.rest.value, note: f.note.value.trim() }; if (e && kg !== e.kg) v.kgs = []; close(); saved(v, f.keep?.checked);
    };
    if ($('del')) $('del').onclick = () => { close(); o.drop(); };
  });
}
function editEx(id) {
  const me = cur, old = A.get(me).ex, e = old.find(x => x.id === id);
  exForm(e, v => A.setEx(me, ex => ex.map(x => x.id === id ? v : x)), { drop: () => { A.setEx(me, ex => ex.filter(x => x.id !== id)); toast('Exercício excluído.', () => A.saveFicha(me, { ex: old })); } });
}
function extra(s) { const w = s.w && A.get(s.w); exForm(null, (v, keep) => { A.addEx(s.id, v); if (keep) A.setEx(s.w, ex => { ex.push(v); }); open = v.id; refresh(); }, { ficha: w?.t }); }
/* Janela do treino em texto. Com uma foto (shot = {url, lines, out}), o texto já vem preenchido para ela conferir antes de incluir. */
function pasteForm(shot) {
  const me = cur, gone = () => { if (shot) URL.revokeObjectURL(shot.url); };
  show(`<form class="edit" novalidate>${head(shot ? 'Confira o treino' : 'Colar treino em texto')}<p class="mute">${shot ? 'Compare com a foto. Se algo saiu errado, corrija no texto, um exercício por linha.' : 'Um exercício por linha, com séries e repetições. Carga e descanso são opcionais.'}</p>${shot ? `<button type="button" class="gshot" id="gshot" aria-expanded="false" aria-label="Aumentar a foto"><img src="${shot.url}" alt="Foto do treino"></button>` : ''}<label>Treino<textarea data-l="treino-texto" name="x" rows="${shot ? Math.min(12, Math.max(4, shot.lines.length + 1)) : 8}" maxlength="6000" ${shot ? '' : 'autofocus'} placeholder="Leg press 4x12 80kg descanso 90s&#10;Supino reto 3x10 20kg&#10;Esteira 20 min">${shot ? esc(shot.lines.join('\n')) : ''}</textarea></label><p id="gw" class="gmiss" role="status" hidden></p><h3 id="pn"></h3><div id="pv"></div><div id="pout"></div><p id="fmsg" role="alert"></p><div class="row between foot">${shot ? '<button type="button" id="again">Outra foto</button>' : '<span></span>'}<button class="main">Incluir na ficha</button></div></form>`, () => {
    const f = form(), left = shot ? shot.out.slice(0, 12) : [], look = () => { const all = A.readings(f.x.value), l = all.map(r => r.ex), lines = f.x.value.split('\n').filter(s => s.trim()).length; $('pn').textContent = f.x.value.trim() ? `Entendi ${many(l.length, 'exercício', 'exercícios')}${lines > l.length ? ` de ${many(lines, 'linha', 'linhas')}` : ''}` : ''; const odd = all.filter(r => r.guess || !r.ex.reps).length; $('gw').hidden = !odd; $('gw').textContent = `Confira embaixo ${many(odd, 'exercício', 'exercícios')} com séries ou repetições faltando.`; $('pv').innerHTML = all.map(({ ex: e, guess }) => `<div class="item"><span class="open"><span data-l="exercicio">${esc(e.t)}</span><small>${esc([A.planText(e), e.note].filter(Boolean).join(' · '))}</small>${guess || !e.reps ? `<small class="gmiss">${guess ? 'Não achei as séries, coloquei 3.' : ''}${e.reps ? '' : ' Faltam as repetições.'} Confira.</small>` : ''}</span></div>`).join(''); return l; };
    const rest = () => { $('pout').innerHTML = left.length ? `<h3>Ficou de fora</h3><p class="mute">Não achei séries nestas linhas. Se for exercício, inclua com 3x12 e ajuste.</p>${left.map((t, i) => `<div class="item"><span class="open"><span>${esc(t)}</span></span><button type="button" data-add="${i}">Incluir</button></div>`).join('')}` : ''; };
    if (shot) {
      rest(); $('pout').onclick = e => { const i = e.target.dataset.add; if (i === undefined) return; f.x.value = [f.x.value.trimEnd(), left.splice(+i, 1)[0] + ' 3x12'].filter(Boolean).join('\n'); rest(); look(); };
      $('gshot').onclick = () => { const on = $('gshot').classList.toggle('big'); $('gshot').setAttribute('aria-expanded', on); $('gshot').setAttribute('aria-label', on ? 'Diminuir a foto' : 'Aumentar a foto'); }; $('again').onclick = () => { gone(); photoForm(); }; look();
    }
    f.x.oninput = look; f.onsubmit = e => { e.preventDefault(); const l = look(), old = A.get(me)?.ex || []; if (!l.length) return no('Não encontrei exercícios. Use uma linha para cada, como “Supino reto 3x12”.', f.x); A.saveFicha(me, { ex: [...old, ...l] }); gone(); close(); toast(`${many(l.length, 'exercício incluído', 'exercícios incluídos')}. Confira cada um.`, () => A.saveFicha(me, { ex: old })); };
  });
}
function photoForm() {
  const stage = (body, on) => show(`<div class="edit" id="gfoto">${head('Preencher por foto')}${body}</div>`, on), here = () => $('gfoto');
  if (!native) return stage('<p>A leitura da foto funciona no aplicativo do celular e do tablet. A ficha preenchida lá aparece aqui sozinha.</p><p>Neste aparelho, use “Colar treino em texto”.</p>');
  if (!foto.available()) return stage('<p>Este aplicativo ainda não lê fotos. Instale o aplicativo novo por cima, sem apagar este. Nada do que você já fez se perde.</p><p>Enquanto isso, use “Colar treino em texto”.</p>');
  const pick = (id, cam, t) => `<label class="btn upl ${cam ? 'main' : ''}">${t}<input type="file" accept="image/*" ${cam ? 'capture="environment"' : ''} id="${id}" class="sr"></label>`;
  const choose = (msg = '') => stage(`${msg ? `<p role="alert">${msg}</p>` : ''}<p>Pode ser a ficha impressa, um print ou o treino escrito à mão. Texto impresso e print costumam sair melhor.</p><p class="mute">Deixe o treino inteiro na foto, reto e com boa luz. A foto não sai do aparelho e não fica guardada.</p><div class="row">${pick('gcam', true, 'Tirar foto')}${pick('gpic', false, 'Escolher foto ou print')}</div>`, () => { for (const id of ['gcam', 'gpic']) $(id).onchange = e => { if (e.target.files[0]) run(e.target.files[0]); }; });
  const run = async file => {
    stage('<p role="status">Lendo o treino…</p>'); const me = here(); let r = null; try { r = await foto.read(file, A.allNames()); } catch { /* imagem que não abre ou falha na leitura */ }
    if (here() !== me) return; if (!r) return choose('Não consegui abrir essa imagem. Tente outra.'); if (!r.lines.length && !r.out.length) return choose('Não encontrei texto nessa imagem. Tente uma foto mais de perto e com mais luz.');
    pasteForm({ ...r, url: URL.createObjectURL(file) });
  };
  choose();
}
function finish(s) {
  const n = A.tally(s), min = A.spent(s), drop = () => { close(); A.remove(s.id); descanso.stop(); open = null; awake(); toast('Treino descartado.', () => A.remove(s.id, false)); };
  show(`<form class="edit" novalidate>${head('Terminar treino')}<p>${n.done ? n.done === n.all ? `Você fez todas as ${series(n.all)}.` : `Você marcou ${n.done} de ${series(n.all)}. O que não foi feito fica de fora.` : 'Nenhuma série foi marcada. Marque o que você fez ou descarte este treino.'}</p>${n.done ? `${min > 180 ? '<p class="warn" style="margin:0">O treino ficou aberto por muito tempo. Ajuste os minutos.</p>' : ''}<label>Minutos de treino<input type="number" name="min" min="1" max="600" inputmode="numeric" value="${Math.min(600, min)}"></label><label>Como foi (opcional)<input data-l="treino-nota" name="note" maxlength="300" autocomplete="off"></label>` : ''}<p id="fmsg" role="alert"></p><div class="row between foot"><button type="button" id="del">Descartar treino</button>${n.done ? '<button class="main">Terminar</button>' : '<button type="button" class="main" data-close>Voltar ao treino</button>'}</div></form>`, () => {
    const f = form(); $('del').onclick = drop; f.onsubmit = e => {
      e.preventDefault(); if (!n.done) return close(); const m = Math.round(+f.min.value); if (!(m >= 1 && m <= 600)) return no('Informe os minutos, de 1 a 600.', f.min);
      const r = A.finish(s.id, { min: m, note: f.note.value.trim() }); descanso.stop(); open = null; awake(); refresh(); scrollTo(0, 0);
      show(`<div class="edit">${head('Treino concluído')}<p>${esc(s.t)}: ${series(n.done)} em ${H.len(m)}.</p>${r.up.length ? `<div><h3>Você aumentou a carga</h3>${r.up.map(x => `<div class="item"><span class="open"><span data-l="exercicio">${esc(x.t)}</span><small>de ${A.kgText(x.from)} para ${A.kgText(x.to)}</small></span></div>`).join('')}</div>` : ''}${s.w ? '<p class="mute">As cargas de hoje ficam na ficha para a próxima vez.</p>' : ''}<div class="row between foot"><span></span><button type="button" class="main" data-close>Fechar</button></div></div>`);
    };
  });
}
function pastForm(id) {
  const s = store.get('gyms/' + id); if (!s) return;
  show(`<form class="edit" novalidate>${head(esc(s.t))}<div>${s.ex.map(e => { const d = e.sets.filter(x => x.done); return `<div class="item ${d.length ? '' : 'gskip'}"><span class="open"><span data-l="exercicio">${esc(e.t)}</span><small>${d.length ? d.map(x => esc(A.setText(x))).join(', ') : 'não feito'}</small></span></div>`; }).join('')}</div><div class="two"><label>Data<input type="date" name="date" value="${s.date}" max="${today()}"></label><label>Minutos<input type="number" name="min" min="1" max="600" inputmode="numeric" value="${s.min}"></label></div><label>Como foi<input data-l="treino-nota" name="note" maxlength="300" autocomplete="off" value="${esc(s.note)}"></label><p id="fmsg" role="alert"></p><div class="row between foot"><button type="button" id="del">Excluir</button><button class="main">Salvar</button></div></form>`, () => {
    const f = form(); f.onsubmit = e => { e.preventDefault(); const m = Math.round(+f.min.value); if (!f.date.value || f.date.value > today()) return no('Escolha uma data até hoje.', f.date); if (!(m >= 1 && m <= 600)) return no('Informe os minutos, de 1 a 600.', f.min); A.correct(id, { date: f.date.value, min: m, note: f.note.value.trim() }); close(); toast('Treino salvo.'); };
    $('del').onclick = () => { close(); A.remove(id); toast('Treino excluído.', () => A.remove(id, false)); };
  });
}
