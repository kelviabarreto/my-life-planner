// Bem-estar: água, sono, exercício, autocuidado e evolução. #bem/hoje/<data>, #bem/cuidados e #bem/evolucao/<período>/<data>.
import * as T from '../tranca.js';
import { shut } from '../form-tranca.js';
import { $, esc, icon, cap, uid, toast, today, plus, monday, date, iso, DAYS, MONTHS } from '../util.js';
import * as store from '../store.js';
import * as D from '../dados.js';
import * as H from '../habitos.js';
import * as B from '../bem.js';
import { show, close, head, opts } from '../formularios.js';
import { heading, html, empty, seg, meter, bars, bind, eventRow, near, br, MOODS } from '../ui.js';
const TABS = { hoje: 'Meu dia', cuidados: 'Autocuidado', evolucao: 'Evolução' }, S = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'], REST = ['Péssimo', 'Ruim', 'Normal', 'Bom', 'Ótimo'];
let root = null, tab = 'hoje', at = today(), span = 'semana', draws = [];
export function mount(el) { root = el; }
export function leave() { root = null; draws = []; }
export function route(rest) {
  if (!root) return; const [a, b, c] = rest.split('/'), day = d => /^\d{4}-\d\d-\d\d$/.test(d || '') && iso(date(d)) === d && d <= today() ? d : today(); tab = a in TABS ? a : 'hoje'; if (tab === 'evolucao') { span = b === 'mes' ? 'mes' : 'semana'; at = day(c); } else at = tab === 'hoje' ? day(b) : today();
  draws = []; const n = root.cloneNode(false); root.replaceWith(n); root = n; build(); refresh();
}
const told = h => { if (h) { const d = at; toast(`Marquei também o hábito “${h.t}”.`, () => H.setMark(h.id, d, 0)); } };
const hours = m => m ? H.len(m) : '0 min';
const plain = n => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

function build() {
  root.innerHTML = `<div class="row between">${heading('<span style="white-space:nowrap">Bem-estar</span>')}${tab === 'cuidados' ? '<button type="button" class="main" id="cnew">Nova rotina</button>' : '<button type="button" id="bcfg">Ajustar metas</button>'}</div>${seg('bt', 'Parte do bem-estar', TABS, tab)}<div id="bout" style="margin-top:24px"></div>`;
  $('bt').onclick = e => { const v = e.target.dataset.v; if (v) location.hash = 'bem/' + v; }; if ($('bcfg')) $('bcfg').onclick = config; if ($('cnew')) $('cnew').onclick = () => careForm();
  if (tab === 'hoje') {
    $('bout').innerHTML = `<div class="row between"><h2>${near(at)}</h2><div class="row"><a class="sq" href="#bem/hoje/${plus(at, -1)}" aria-label="Dia anterior">${icon('left')}</a>${at < today() ? `<a class="sq" href="#bem/hoje/${plus(at, 1)}" aria-label="Próximo dia">${icon('right')}</a>` : ''}</div></div>
<div class="cols" style="margin-top:16px"><div><section class="hcard" data-anc="agua" id="bw"></section><section class="hcard" data-anc="sono"><h2>Sono desta noite</h2><div class="two" style="margin-top:10px"><label>Dormi às<input type="time" id="bed"></label><label>Acordei às<input type="time" id="wake"></label></div><div id="bs"></div></section></div>
<div><section class="hcard" data-anc="exercicio"><div class="row between"><h2>Exercício</h2><a href="#academia">Academia</a></div><div id="bm"></div><form class="quick" id="mv"><input data-l="movimento" name="t" maxlength="60" autocomplete="off" list="moves" placeholder="O que você fez?" aria-label="Exercício"><input name="min" type="number" inputmode="numeric" min="1" max="600" placeholder="min" aria-label="Minutos" style="flex:0 0 84px;width:84px"><button class="main">Incluir</button></form><datalist id="moves">${B.MOVES.map(m => `<option value="${m}">`).join('')}</datalist></section>
<section class="hcard" data-anc="cuidados"><div class="row between"><h2>Autocuidado</h2><a href="#bem/cuidados">Rotinas</a></div><div id="bc"></div></section><section data-anc="corpo2"><h2><label for="bnote">Como está o meu corpo</label></h2><textarea data-l="bem-corpo" id="bnote" class="paper" maxlength="4000" data-doc="health/${at}" data-f="note" data-date="${at}" placeholder="Energia, dores, disposição"></textarea></section></div></div>`;
    draws.push(bind(root)); const me = at;
    $('bw').onclick = e => { const n = +e.target.closest('[data-n]')?.dataset.n; if (!n) return; const w = Math.min(40, Math.max(0, (+B.rec(me).water || 0) + n)); told(B.save(me, { water: w }, n > 0 && w >= B.cfg().water ? 'agua' : '')); };
    $('bed').onchange = $('wake').onchange = e => { const p = { [e.target.id]: e.target.value }; store.edit('health/' + me, { date: me, ...p }); told(B.save(me, p, B.slept(me) >= B.cfg().sleep * 60 ? 'sono' : '')); };
    $('bs').onclick = e => { const v = +e.target.closest('[data-v]')?.dataset.v; if (v) B.save(me, { rest: B.rec(me).rest === v ? 0 : v }); };
    $('mv').onsubmit = e => { e.preventDefault(); const f = e.target, t = f.t.value.trim(), min = Math.round(+f.min.value); if (!t) return f.t.focus(); if (!(min > 0 && min <= 600)) { toast('Informe os minutos, de 1 a 600.'); return f.min.focus(); } const h = B.save(me, { moves: [...(B.rec(me).moves || []), { t, min }] }, 'exercicio'); f.reset(); f.t.focus(); told(h); };
    $('bm').onclick = e => { const i = e.target.closest('[data-rm]')?.dataset.rm; if (i === undefined) return; const was = B.rec(me).moves; B.save(me, { moves: was.filter((_, k) => k !== +i) }); toast('Exercício removido.', () => B.save(me, { moves: was })); };
  }
  if (tab === 'cuidados') {
    $('bout').innerHTML = `<div class="cols" style="margin-top:0"><div><section data-anc="rotinas"><h2>Para hoje</h2><div id="bc"></div></section><section data-anc="todas" id="ball"></section></div><div><section data-anc="consultas"><div class="row between"><h2>Consultas</h2><button type="button" class="quiet" data-new="event" data-kind="consulta" data-d="${today()}">Marcar</button></div><div id="bv"></div></section><section data-anc="mim"><h2><label for="bself">O que fiz por mim hoje</label></h2><textarea data-l="bem-mim" id="bself" class="paper" maxlength="4000" data-doc="health/${today()}" data-f="self" data-date="${today()}" placeholder="Um banho demorado também conta"></textarea><p class="mute" id="bcount" style="margin-top:10px"></p></section></div></div>`;
    draws.push(bind(root)); $('ball').onclick = e => { const b = e.target.closest('[data-care],[data-tpl]'); if (!b) return; b.dataset.care ? careForm(b.dataset.care) : B.addTemplate(b.dataset.tpl); };
  }
  if ($('bc')) { const me = at; $('bc').onclick = e => { const b = e.target.closest('[data-c]'); if (b) told(B.tick(b.dataset.c, +b.dataset.i, me)); }; }
}
const careBox = (c, d) => { const s = B.ticks(c, d); return `<div class="care"><b data-l="cuidado">${esc(c.t)}</b><div class="seg" role="group" aria-label="${esc(c.t)}">${s.map((x, i) => `<button type="button" data-c="${esc(c.id)}" data-i="${i}" data-k="c${esc(c.id)}${i}" aria-pressed="${x.done}">${x.done ? icon('check') : ''}${esc(x.t)}</button>`).join('')}</div></div>`; };
const S3 = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'], when = c => !c.days?.length ? 'Quando quiser' : c.days.length === 7 ? 'Todos os dias' : [1, 2, 3, 4, 5, 6, 0].filter(i => c.days.includes(i)).map(i => S3[i]).join(', ');

export function refresh() {
  if (!root?.isConnected || !$('bout')) return; draws.forEach(f => f()); const c = B.cfg(), r = B.rec(at);
  if (tab === 'hoje') {
    const w = +r.water || 0, l = B.slept(at);
    html($('bw'), `<div class="row between"><h2>Água</h2><span>${w} de ${c.water} copos</span></div>${meter(w / c.water * 100, `${w} de ${c.water} copos`)}<div class="row" style="margin-top:14px"><button type="button" class="stepb" data-n="-1" data-k="m" aria-label="Tirar um copo" ${w ? '' : 'disabled'}>−</button><button type="button" class="main" data-n="1" data-k="p">Mais um copo</button><span class="mute">${plain(w * c.cup / 1000)} litro${w * c.cup >= 2000 ? 's' : ''}</span></div>`);
    for (const k of ['bed', 'wake']) if (document.activeElement !== $(k) && $(k).value !== (r[k] || '')) $(k).value = r[k] || '';
    html($('bs'), `${l ? `<p style="margin-top:12px"><b>${H.len(l)}</b> de sono, meta de ${plain(+c.sleep)} h</p>${meter(l / c.sleep / .6)}` : ''}<p style="margin-top:12px;font-weight:600">Como foi</p><div class="seg" style="margin-top:6px" role="group" aria-label="Qualidade do sono">${REST.map((n, i) => `<button type="button" data-v="${i + 1}" data-k="r${i}" aria-pressed="${r.rest === i + 1}">${n}</button>`).join('')}</div>`);
    html($('bm'), (r.moves || []).map((m, i) => `<div class="item"><span class="hour">${m.min} min</span><span class="open"><span data-l="movimento">${esc(m.t)}</span></span><button type="button" class="sq" data-rm="${i}" aria-label="Remover ${esc(m.t)}">${icon('x')}</button></div>`).join('') || '<p class="mute none">Nenhum exercício registrado.</p>');
    const k = B.caresOn(at); html($('bc'), k.map(x => careBox(x, at)).join('') || '<p class="mute none">Nenhuma rotina para este dia.</p>');
  }
  if (tab === 'cuidados') {
    const all = B.cares(), n = today(), due = B.caresOn(n), extra = all.filter(x => !due.includes(x) && !x.days?.length), have = new Set(all.map(x => x.t)), tpl = Object.entries(B.TEMPLATES).filter(([, t]) => !have.has(t.t));
    html($('bc'), [...due, ...extra].map(x => careBox(x, n)).join('') || empty(all.length ? 'Nenhuma rotina para hoje.' : 'Monte sua primeira rotina com um dos modelos abaixo.'));
    html($('ball'), `${all.length ? `<h2>Suas rotinas</h2>${all.map(x => `<div class="item"><button type="button" class="open" data-care="${esc(x.id)}" data-k="e${esc(x.id)}"><span data-l="cuidado">${esc(x.t)}</span><small>${esc([when(x), B.stepsOf(x).join(', ')].join(' · '))}</small></button></div>`).join('')}` : ''}${tpl.length ? `<h3 style="margin-top:22px">Modelos para começar</h3><div class="seg">${tpl.map(([k, t]) => `<button type="button" data-tpl="${k}">${t.t}</button>`).join('')}</div>` : ''}`);
    const ev = D.events().filter(e => e.kind === 'consulta').map(e => ({ e, d: D.next(e) })), nx = ev.filter(x => x.d >= n).sort((a, b) => a.d.localeCompare(b.d)), old = ev.filter(x => x.d < n).sort((a, b) => b.d.localeCompare(a.d)).slice(0, 5), row = x => eventRow(x.e, x.d, `${+x.d.slice(8)}/${x.d.slice(5, 7)}`);
    html($('bv'), (nx.map(row).join('') || empty('Nenhuma consulta marcada.')) + (old.length ? `<h3 style="margin-top:16px">Anteriores</h3>${old.map(row).join('')}` : ''));
    let k = 0; for (let d = n.slice(0, 7) + '-01'; d <= n; d = plus(d, 1)) k += B.careWas(d); $('bcount').textContent = k ? `${k} ${k === 1 ? 'rotina completa' : 'rotinas completas'} neste mês.` : '';
  }
  if (tab === 'evolucao') evolution();
}
function evolution() {
  const c = B.cfg(), m = at.slice(0, 7), wk = span === 'semana', a = wk ? monday(at) : m + '-01', b = wk ? plus(a, 6) : `${m}-${D.lastDay(m)}`, ds = []; for (let d = a; d <= b; d = plus(d, 1)) ds.push(d); const x = date(at);
  const go = k => { const d = wk ? plus(at, 7 * k) : iso(new Date(x.getFullYear(), x.getMonth() + k, 1, 12)); return `#bem/evolucao/${span}/${d > today() ? today() : d}`; }, last = b >= today();
  const wks = []; if (!wk) for (let d = a; d <= b;) { let e = plus(monday(d), 6); if (e > b) e = b; wks.push([d, e]); d = plus(e, 1); }
  // Na semana, uma barra por dia. No mês, uma por semana: média dos dias registrados (água, sono, humor) ou soma (exercício).
  const block = (key, t, f, text, tip, sum, foot) => {
    const got = ds.map(d => [d, f(d)]).filter(y => y[1]), avg = l => l.length ? l.reduce((n, y) => n + y[1], 0) / (sum ? 1 : l.length) : 0, total = avg(got);
    const list = wk ? ds.map((d, i) => { const v = f(d); return { name: near(d), short: S[i], v, text: text(v), tip: tip(v) }; }) : wks.map(([p, q]) => { const v = avg(got.filter(y => y[0] >= p && y[0] <= q)), n = `${+p.slice(8)} a ${+q.slice(8)}`; return { name: n, short: n, v, text: text(v), tip: tip(v) }; });
    return `<section class="hcard" data-anc="${key}" style="margin:0"><h2>${t}</h2>${got.length ? `<p>${sum ? `<b>${text(total)}</b> no total, em ${got.length} ${got.length === 1 ? 'dia' : 'dias'}` : `Média de <b>${text(total)}</b>, em ${got.length} ${got.length === 1 ? 'dia registrado' : 'dias registrados'}`}${foot || ''}</p>${bars(list, t)}` : '<p class="mute">Nada registrado neste período.</p>'}</section>`;
  }, cups = v => { const n = Math.round(v * 10) / 10; return `${plain(n)} ${n === 1 ? 'copo' : 'copos'}`; }, hm = v => hours(Math.round(v)), sh = v => plain(v / 60) + 'h', md = v => MOODS[Math.max(0, Math.round(v) - 1)][0];
  let care = 0; ds.forEach(d => { care += B.careWas(d); });
  html($('bout'), `<div class="row between"><div class="seg" style="margin:0" role="group" aria-label="Período"><a class="btn ${wk ? 'on' : ''}" href="#bem/evolucao/semana/${at}">Semana</a><a class="btn ${wk ? '' : 'on'}" href="#bem/evolucao/mes/${at}">Mês</a></div><div class="row"><a class="sq" href="${go(-1)}" aria-label="Anterior">${icon('left')}</a>${last ? '' : `<a class="sq" href="${go(1)}" aria-label="Próximo">${icon('right')}</a>`}</div></div><h2 style="margin-top:18px">${wk ? `${br(a)} a ${br(b)}` : `${cap(MONTHS[x.getMonth()])} de ${x.getFullYear()}`}</h2>
<div class="hgrid">${block('ev-sono', 'Sono', B.slept, hm, sh, false)}${block('ev-agua', 'Água', d => +B.rec(d).water || 0, cups, v => plain(v), false)}${block('ev-ex', 'Exercício', B.moved, hm, v => String(Math.round(v)), true, wk && +c.move ? `, meta de ${hours(+c.move)}` : '')}${T.locked() ? `<section class="hcard" data-anc="ev-humor" style="margin:0"><h2>Humor</h2>${shut('Está guardado com a senha do Diário.')}</section>` : block('ev-humor', 'Humor', d => +store.get('days/' + d)?.mood || 0, md, v => String(Math.round(v * 10) / 10).replace('.', ','), false)}</div><p class="mute" style="margin-top:18px">${care ? `${care} ${care === 1 ? 'rotina de autocuidado completa' : 'rotinas de autocuidado completas'} no período. ` : ''}O humor vai de 1, muito mal, a 5, muito bem, e vem do Diário e da página do dia.</p>`);
}

function careForm(id) {
  const c = id ? store.get('cares/' + id) : { kind: 'pele', steps: [], days: [0, 1, 2, 3, 4, 5, 6] };
  show(`<form class="edit" novalidate>${head(id ? 'Editar rotina' : 'Nova rotina')}<label>Nome<input data-l="cuidado" name="t" maxlength="80" autocomplete="off" value="${esc(c.t)}" placeholder="Ex.: cuidar das unhas" ${id ? '' : 'autofocus'}></label><label>Tipo<select name="kind">${opts(B.KINDS, c.kind)}</select></label>
<label>Passos, um por linha<textarea data-l="cuidado-passos" name="steps" rows="4" maxlength="2000">${esc((c.steps || []).join('\n'))}</textarea></label><fieldset class="wd"><legend>Em quais dias (nenhum: quando quiser)</legend>${[1, 2, 3, 4, 5, 6, 0].map(i => `<label><input type="checkbox" name="days" value="${i}" ${(c.days || []).includes(i) ? 'checked' : ''}><span aria-label="${DAYS[i]}">${DAYS[i].slice(0, 3)}</span></label>`).join('')}</fieldset>
<p id="fmsg" role="alert"></p><div class="row between foot"><div>${id ? '<button type="button" id="del">Excluir</button>' : ''}</div><button class="main">Salvar</button></div></form>`, () => {
    const f = $('dlg').querySelector('form'); f.onsubmit = e => { e.preventDefault(); const t = f.t.value.trim(); if (!t) { $('fmsg').textContent = 'Dê um nome.'; return f.t.focus(); } store.edit('cares/' + (id || uid()), { t, kind: f.kind.value, steps: f.steps.value.split('\n').map(s => s.trim().slice(0, 100)).filter(Boolean).slice(0, 20), days: [...f.querySelectorAll('[name=days]:checked')].map(x => +x.value), ...(id ? {} : { at: Date.now(), gone: false }) }); close(); toast('Rotina salva.'); };
    if ($('del')) $('del').onclick = () => { store.edit('cares/' + id, { gone: true }); close(); toast('Rotina excluída.', () => store.edit('cares/' + id, { gone: false })); };
  });
}
function config() {
  const c = B.cfg(), n = (k, t, a, b, s = 1) => `<label>${t}<input type="number" name="${k}" min="${a}" max="${b}" step="${s}" inputmode="decimal" value="${c[k]}"></label>`;
  show(`<form class="edit" novalidate>${head('Metas de bem-estar')}<p class="mute">Os números são só um ponto de partida. Use os que servem para você.</p><div class="two">${n('water', 'Copos de água por dia', 1, 40)}${n('cup', 'Tamanho do copo, em ml', 50, 1000)}${n('sleep', 'Horas de sono', 1, 14, .5)}${n('move', 'Minutos de exercício por semana', 0, 3000)}</div>
<h3>Hábito marcado junto</h3><p class="mute">Quando você registra aqui, o hábito escolhido é marcado sozinho.</p>${Object.entries(B.LINKS).map(([k, [t]]) => `<label>${t}<select name="l_${k}">${opts({ '': 'Nenhum', ...Object.fromEntries(H.habits().map(h => [h.id, esc(h.t)])) }, B.linkOf(k)?.id)}</select></label>`).join('')}<p id="fmsg" role="alert"></p><div class="row between foot"><span></span><button class="main">Salvar</button></div></form>`, () => {
    const f = $('dlg').querySelector('form'); f.onsubmit = e => {
      e.preventDefault(); const o = {}; for (const k of ['water', 'cup', 'sleep', 'move']) { const el = f[k], v = +String(el.value).replace(',', '.'); if (el.value === '' || !(v >= +el.min && v <= +el.max)) { $('fmsg').textContent = `Confira o número: use de ${el.min} a ${el.max}.`; return el.focus(); } o[k] = k === 'sleep' ? v : Math.round(v); }
      const links = { ...c.links }; for (const k in B.LINKS) { const v = f['l_' + k].value, now = B.linkOf(k)?.id || ''; if (v !== now) links[k] = v; } B.setCfg({ ...o, links }); close(); toast('Metas salvas.');
    };
  });
}
