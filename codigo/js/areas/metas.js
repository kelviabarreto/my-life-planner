// Metas e projetos. #metas, #metas/periodo, #metas/projetos e #metas/<id> (uma meta aberta).
import { $, esc, icon, toast, today, plus, monday, cap, MONTHS, date } from '../util.js';
import * as store from '../store.js';
import * as M from '../metas.js';
import * as H from '../habitos.js';
import * as fotos from '../fotos.js';
import { lastDay } from '../dados.js';
import { heading, html, empty, seg, meter, lines, bind, taskRow, dueRow, br } from '../ui.js';
import { habitRow } from '../form-habito.js';
import { goalCard, goalForm, number, pics } from '../form-meta.js';
const TABS = { metas: 'Minhas metas', periodo: 'Semana, mês e ano', projetos: 'Projetos' };
let root = null, tab = 'metas', cur = '', cat = '', ahead = false, draws = [];
export const page = () => cur ? 'metas/' + cur : 'metas';
export function mount(el) { root = el; }
export function leave() { root = null; draws = []; }
export function route(rest) {
  if (!root) return; cur = M.get(rest) ? rest : ''; tab = rest in TABS ? rest : 'metas'; draws = [];
  const n = root.cloneNode(false); root.replaceWith(n); root = n; cur ? one() : list(); refresh();
}

/* listas */
function list() {
  const pj = tab === 'projetos';
  root.innerHTML = `<div class="row between">${heading('Metas')}${tab === 'periodo' ? '' : `<button type="button" class="main" data-goal-new="${pj ? 'projeto' : 'meta'}">${pj ? 'Novo projeto' : 'Nova meta'}</button>`}</div>${seg('mt', 'Tipo de meta', TABS, tab)}<div id="out"></div>`;
  $('mt').onclick = e => { const v = e.target.dataset.v; if (v) location.hash = v === 'metas' ? 'metas' : 'metas/' + v; };
  if (tab === 'periodo') period(); else $('out').onclick = e => { const b = e.target.closest('[data-cat]'); if (b) { cat = b.dataset.cat; refresh(); } };
}
function period() { // as mesmas linhas das páginas de semana, mês e ano do Calendário
  let w = monday(today()), m = today().slice(0, 7), y = +today().slice(0, 4);
  if (ahead) { w = plus(w, 7); const d = date(m + '-01'); d.setMonth(d.getMonth() + 1); m = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; y++; }
  const x = date(m + '-01'), sec = (id, t, link) => `<section data-anc="${id}"><div class="row between"><h2>${t}</h2>${link ? `<a href="#calendario/${link}">Abrir página</a>` : ''}</div><div id="${id}"></div><div id="${id}-d"></div></section>`;
  $('out').innerHTML = `<p class="mute" style="max-width:62ch">São as mesmas metas das páginas do Calendário: o que você escreve aqui aparece lá.</p>${seg('ah', 'Período', { 0: 'Agora', 1: 'A seguir' }, String(+ahead))}<div class="cols"><div>${sec('gw', `Semana de ${br(w)}`, 'semana/' + w)}${sec('gm', `${cap(MONTHS[x.getMonth()])} de ${x.getFullYear()}`, `mes/${m}-01`)}</div><div>${sec('gy', 'Ano de ' + y, `ano/${y}-01-01`)}${[1, 2, 3, 4].map(q => sec('gq' + q, `${cap(MONTHS[q * 3 - 3])} a ${MONTHS[q * 3 - 1]}`)).join('')}</div></div>`;
  $('ah').onclick = e => { const v = e.target.dataset.v; if (v) { ahead = v === '1'; route('periodo'); } };
  const L = (id, doc, field) => draws.push(lines($(id), { doc, field, label: 'Meta', ph: ['Escreva uma meta', 'Mais uma'] })), due = (id, a, b) => draws.push(() => html($(id + '-d'), M.dueIn(a, b).map(g => dueRow({ id: g.id, t: g.t, sub: M.progressText(g) }, `${+g.due.slice(8)}/${g.due.slice(5, 7)}`)).join('')));
  L('gw', 'weeks/' + w, 'goals'); L('gm', 'months/' + m, 'goals'); L('gy', 'years/' + y, 'goals'); for (const q of [1, 2, 3, 4]) L('gq' + q, 'years/' + y, 'q' + q);
  due('gw', w, plus(w, 6)); due('gm', m + '-01', `${m}-${lastDay(m)}`); due('gy', y + '-01-01', y + '-12-31');
}

/* uma meta aberta */
function one() {
  const g = M.get(cur), path = 'goals/' + cur;
  root.innerHTML = `<a href="#metas${g.type === 'projeto' ? '/projetos' : ''}" class="back">${icon('left')}${g.type === 'projeto' ? 'Todos os projetos' : 'Todas as metas'}</a><div class="row between">${heading('<span id="gname"></span>')}<button type="button" id="gedit">Editar</button></div><p class="mute" id="ginfo" style="margin-top:6px"></p>
<div class="cols"><div><section data-anc="prog" class="hcard"><div class="row between"><span class="huge" id="gpct"></span><label>Situação<select id="gst"></select></label></div><div id="gbar"></div><div id="gmode"></div><div id="gend"></div></section>
<section data-anc="etapas"><h2>Etapas</h2><div id="steps"></div><form class="quick" id="ns"><input name="t" maxlength="200" autocomplete="off" placeholder="Qual é o próximo passo?" aria-label="Nova etapa"><button class="main">Incluir</button></form></section>
<section data-anc="tarefas"><div class="row between"><h2>Tarefas ligadas</h2><button type="button" class="quiet" data-new="task" data-goal="${esc(cur)}">Adicionar</button></div><div id="gtk"></div></section></div>
<div><section data-anc="img"><div id="gimg"></div><div class="row" style="margin-top:10px"><label class="btn upl"><span id="gup"></span><input type="file" accept="image/*" id="gfile" class="sr"></label><button type="button" class="quiet" id="grm">Tirar imagem</button></div></section><section id="gwhy" data-anc="porque"><h2>Por que isso importa</h2><p id="gdesc" style="white-space:pre-wrap;margin-top:8px"></p></section>
<section id="ghab" data-anc="habito"><h2>Hábito que ajuda</h2><div id="ghb"></div></section><section data-anc="notas"><h2><label for="gnote">Anotações</label></h2><textarea id="gnote" class="paper" maxlength="20000" data-doc="${esc(path)}" data-f="note"></textarea></section></div></div>`;
  draws.push(bind(root));
  $('gedit').onclick = () => goalForm(cur); $('gst').onchange = e => { M.setStatus(cur, e.target.value); if (e.target.value === 'feita') toast('Parabéns! Meta concluída.'); };
  const steps = () => (store.get(path)?.steps || []).map(s => ({ ...s })), put = s => store.edit(path, { steps: s });
  $('ns').onsubmit = e => { e.preventDefault(); const i = e.target.t, t = i.value.trim(); if (!t) return i.focus(); put([...steps(), { t, done: false, date: '' }]); i.value = ''; i.focus(); };
  $('steps').onclick = e => {
    const b = e.target.closest('[data-ck],[data-rm]'); if (!b) return; const s = steps(), i = +(b.dataset.ck ?? b.dataset.rm); if (!s[i]) return;
    if (b.dataset.ck) { s[i].done = !s[i].done; put(s); } else { const was = steps(); s.splice(i, 1); put(s); toast('Etapa removida.', () => put(was)); }
  };
  $('steps').oninput = e => { const { i, f } = e.target.dataset, s = steps(); if (s[i]) { s[i][f] = e.target.value; put(s); } };
  $('steps').addEventListener('focusout', () => setTimeout(refresh));
  $('gmode').addEventListener('click', e => { const n = +e.target.closest('[data-add]')?.dataset.add; if (n) store.edit(path, { now: Math.max(0, Math.round(((+store.get(path).now || 0) + n) * 100) / 100) }); });
  $('gmode').addEventListener('change', e => { if (e.target.id === 'gnow') store.edit(path, { now: number(e.target.value) }); }); $('gmode').addEventListener('input', e => { if (e.target.id === 'grange') store.edit(path, { pct: +e.target.value }); });
  $('gend').onclick = e => { if (e.target.closest('button')) { M.setStatus(cur, 'feita'); toast('Parabéns! Meta concluída.'); } };
  $('gfile').onchange = async e => { const f = e.target.files[0], to = path; e.target.value = ''; if (!f) return; try { const p = await fotos.add(f); store.edit(to, { img: p.name }); } catch { toast('Não consegui abrir esta imagem.'); } };
  $('grm').onclick = () => { const img = store.get(path).img, to = path; store.edit(to, { img: '' }); toast('Imagem retirada.', () => store.edit(to, { img })); };
}
const stepRow = (s, i) => `<div class="item ${s.done ? 'done' : ''}"><button type="button" class="ck" aria-pressed="${!!s.done}" aria-label="Concluir ${esc(s.t)}" data-ck="${i}" data-k="c${i}">${icon('check')}</button><div class="two-in stp"><input value="${esc(s.t)}" data-i="${i}" data-f="t" maxlength="200" aria-label="Etapa"><input type="date" value="${esc(s.date)}" data-i="${i}" data-f="date" aria-label="Prazo da etapa" class="${s.date ? '' : 'nodate'}"></div><button type="button" class="sq" data-rm="${i}" aria-label="Remover ${esc(s.t)}">${icon('x')}</button></div>`;

export function refresh() {
  if (!root?.isConnected) return; if (cur) return refreshOne(); if (!$('out')) return; draws.forEach(f => f()); if (tab === 'periodo') return;
  const pj = tab === 'projetos', mine = M.all().filter(g => (g.type === 'projeto') === pj), cs = M.CATS.filter(c => mine.some(g => g.cat === c)); if (!cs.includes(cat)) cat = '';
  const l = mine.filter(g => !cat || g.cat === cat), group = (t, st) => { const a = l.filter(g => (g.status || 'nova') === st); return a.length ? `<section><h2>${t}</h2><div class="goals">${a.map(g => goalCard(g)).join('')}</div></section>` : ''; };
  html($('out'), (cs.length > 1 ? `<div class="seg" style="margin:0 0 24px" role="group" aria-label="Categoria">${['', ...cs].map(c => `<button type="button" data-cat="${esc(c)}" data-k="k${esc(c)}" aria-pressed="${c === cat}">${c || 'Todas'}</button>`).join('')}</div>` : '') + (group('Em andamento', 'andamento') + group('Não começadas', 'nova') + group('Pausadas', 'pausada') + group('Concluídas', 'feita') || empty(pj ? 'Um projeto junta etapas, prazos e tarefas de algo maior, como uma mudança ou uma festa.' : 'Escolha uma meta e quebre em etapas pequenas. Só a primeira precisa ser feita agora.')));
  pics($('out'));
}
function refreshOne() {
  const g = M.get(cur); if (!g) { location.hash = 'metas'; return; } if (!$('gname')) return; draws.forEach(f => f()); const p = M.pct(g);
  $('gname').textContent = g.t; $('ginfo').textContent = [M.TYPES[g.type], g.cat, g.due && br(g.due, true), M.dueText(g), g.status === 'feita' && g.doneAt && 'concluída em ' + br(g.doneAt)].filter(Boolean).join(' · ');
  $('gpct').textContent = p + '%'; html($('gbar'), meter(p, `${p}% concluído`)); if (document.activeElement !== $('gst')) html($('gst'), Object.entries(M.STATUS).map(([k, n]) => `<option value="${k}" ${k === (g.status || 'nova') ? 'selected' : ''}>${n}</option>`).join(''));
  if (!$('gmode').contains(document.activeElement) || document.activeElement.tagName !== 'INPUT') html($('gmode'), g.mode === 'numero' ? `<div class="row" style="margin-top:12px"><button type="button" class="stepb" data-add="-1" data-k="m" aria-label="Diminuir 1">−</button><input id="gnow" inputmode="decimal" autocomplete="off" aria-label="Quanto já fiz" value="${M.num(g.now)}" style="width:92px;text-align:center"><button type="button" class="stepb" data-add="1" data-k="p" aria-label="Aumentar 1">+</button><span>de ${M.num(g.goal)} ${esc(g.unit)}</span></div>` : g.mode === 'mao' ? `<label>Arraste para atualizar<input type="range" id="grange" min="0" max="100" step="5" value="${p}"></label>` : `<p style="margin-top:8px">${esc(M.progressText(g))}</p>${g.mode === 'poupar' ? '<a href="#financas/guardado">Abrir em Finanças</a>' : ''}`);
  html($('gend'), p >= 100 && g.status !== 'feita' ? '<button type="button" class="main" style="margin-top:12px">Marcar como concluída</button>' : '');
  if (!($('steps').contains(document.activeElement) && document.activeElement.tagName === 'INPUT')) html($('steps'), (g.steps || []).map(stepRow).join('') || empty('Comece por uma etapa que caiba em um dia.'));
  html($('gtk'), M.tasksOf(cur).map(t => taskRow(t, t.repeat ? today() : undefined)).join('') || empty('As tarefas ligadas aparecem também em Tarefas e no Calendário.'));
  html($('gimg'), g.img && fotos.OK.test(g.img) ? `<span class="gpic big"><img alt="Imagem da meta" data-pic="${esc(g.img)}"><em>Foto a caminho…</em></span>` : ''); $('gup').textContent = g.img ? 'Trocar imagem' : 'Colocar uma imagem'; $('grm').hidden = !g.img;
  $('gwhy').hidden = !g.desc; $('gdesc').textContent = g.desc || ''; const h = g.habit && H.habits().find(x => x.id === g.habit); $('ghab').hidden = !h; if (h) html($('ghb'), habitRow(H.on(h, today()), today()));
  pics(root);
}
