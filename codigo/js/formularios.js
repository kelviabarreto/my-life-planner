// Janelas: compromisso, tarefa, Adicionar e busca. Um só <dialog>, reaproveitado.
import { $, esc, icon, uid, date, DAYS, cap, today, plus, toast } from './util.js';
import * as store from './store.js';
import * as D from './dados.js';
import { near, br } from './ui.js';
import * as H from './habitos.js';
import { habitForm } from './form-habito.js';
import * as M from './metas.js';
import * as E from './estudos.js';
import * as B from './bem.js';
import * as A from './academia.js';
import { goalForm } from './form-meta.js';
import * as F from './financas.js';
import { moveForm, openFound } from './form-financas.js';
const dlg = $('dlg');
let after = null;
export const opts = (o, v) => Object.entries(o).map(([k, n]) => `<option value="${k}" ${String(v ?? '') === k ? 'selected' : ''}>${n}</option>`).join('');
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const days = v => `<fieldset class="wd" data-show="semana"><legend>Em quais dias</legend>${WEEK.map(i => `<label><input type="checkbox" name="days" value="${i}" ${v?.includes(i) ? 'checked' : ''}><span aria-label="${DAYS[i]}">${DAYS[i].slice(0, 3)}</span></label>`).join('')}</fieldset>`;
export const head = (t, fav) => `<div class="row between"><h2 id="dt">${t}</h2><div class="row">${fav === undefined ? '' : `<button type="button" class="sq" id="fav" aria-pressed="${!!fav}" aria-label="Favorito">${icon('star')}</button>`}<button type="button" class="sq" data-close aria-label="Fechar">${icon('x')}</button></div></div>`;
export function show(html, ready) { after = null; dlg.innerHTML = html; ready?.(); if (!dlg.open) dlg.showModal(); const f = dlg.querySelector('[autofocus]'); f?.focus(); }
export const close = () => { if (dlg.open) dlg.close(); };
dlg.addEventListener('click', e => { if (e.target.closest('[data-close]') || (e.target === dlg && !dlg.querySelector('form.edit'))) close(); });
dlg.addEventListener('close', () => { after?.(); after = null; dlg.innerHTML = ''; });

const read = f => { const o = Object.fromEntries(new FormData(f)); o.t = o.t.trim(); o.days = o.repeat === 'semana' ? [...f.querySelectorAll('[name=days]:checked')].map(x => +x.value) : []; if (!o.repeat) o.until = ''; return o; };
function live(f) { // mostra só os campos que valem para a escolha atual
  const go = () => { const rep = f.repeat?.value || '', when = f.when?.value; f.querySelectorAll('[data-show]').forEach(e => { const s = e.dataset.show; e.hidden = s === 'semana' ? rep !== 'semana' || (when && when !== 'dia') : s === 'rep' ? !rep || (when && when !== 'dia') : s === 'norep' ? !!rep : s === 'dia' ? when !== 'dia' : s === 'data' ? when === 'depois' : s === 'fim' ? !f.time.value : false; }); };
  f.addEventListener('change', go); f.addEventListener('input', go); go();
  if ($('fav')) $('fav').onclick = () => $('fav').setAttribute('aria-pressed', $('fav').getAttribute('aria-pressed') !== 'true');
}
const fav = () => $('fav').getAttribute('aria-pressed') === 'true';
const bad = (f, m, el) => { $('fmsg').textContent = m; el?.focus(); };
const foot = (id, rep, d) => `<p id="fmsg" role="alert"></p><div class="row between foot"><div class="row">${id ? `${rep && d ? '<button type="button" id="skip">Excluir só este dia</button>' : ''}<button type="button" id="del">${rep ? 'Excluir todos' : 'Excluir'}</button>` : ''}</div><button class="main">Salvar</button></div>`;
function removal(path, name, d) {
  if ($('del')) $('del').onclick = () => { store.edit(path, { gone: true }); close(); toast(name + ' excluído da agenda.', () => store.edit(path, { gone: false })); };
  if ($('skip')) $('skip').onclick = () => { store.edit(path, { ['s_' + d]: true }); close(); toast('Excluído só em ' + br(d) + '.', () => store.edit(path, { ['s_' + d]: false })); };
}

export function eventForm(id, d = today(), preset = {}) {
  const e = id ? store.get('events/' + id) : { date: d, kind: 'compromisso', ...preset }; if (!e) return;
  show(`<form class="edit" novalidate>${head(id ? 'Editar compromisso' : 'Novo compromisso', !!e.fav)}
<label>O que é<input data-l="compromisso" name="t" maxlength="140" autocomplete="off" value="${esc(e.t)}" ${id ? '' : 'autofocus'}></label>
<div class="two"><label>Tipo<select name="kind">${opts(D.KINDS, e.kind)}</select></label><label>Data<input type="date" name="date" value="${e.date}"></label>
<label>Começa às<input type="time" name="time" value="${e.time || ''}"></label><label data-show="fim">Termina às<input type="time" name="until_t" value="${e.until_t || ''}"></label>
<label data-show="norep">Último dia, se durar mais de um<input type="date" name="end" value="${e.end || ''}"></label><label>Repetição<select name="repeat">${opts(D.REPEAT, e.repeat)}</select></label>
<label data-show="rep">Repetir até (opcional)<input type="date" name="until" value="${e.until || ''}"></label><label>Lembrete<select name="remind">${opts(D.REMIND, e.remind)}</select></label></div>${days(e.days)}
<label>Lugar<input data-l="compromisso-lugar" name="place" maxlength="140" autocomplete="off" value="${esc(e.place)}"></label><label>Anotações<textarea data-l="compromisso-nota" name="note" rows="3" maxlength="4000">${esc(e.note)}</textarea></label>${foot(id, e.repeat, d)}</form>`, () => {
    const f = dlg.querySelector('form'); live(f);
    // Compromisso novo com horário já sugere um lembrete, visível no campo e fácil de trocar.
    let touched = !!id; f.remind.addEventListener('change', () => { touched = true; }); f.time.addEventListener('input', () => { if (!touched) f.remind.value = f.time.value ? '30' : ''; });
    if (!id) f.kind.addEventListener('change', () => { if (f.kind.value === 'aniversario') { f.repeat.value = 'ano'; f.dispatchEvent(new Event('change')); } });
    f.onsubmit = x => {
      x.preventDefault(); const o = read(f); if (!o.t) return bad(f, 'Escreva o que é.', f.t); if (!o.date) return bad(f, 'Escolha a data.', f.date);
      if (o.repeat || (o.end && o.end <= o.date)) o.end = ''; if (o.until && o.until < o.date) return bad(f, 'O fim da repetição precisa ser depois da data.', f.until);
      if (!o.time) o.until_t = ''; if (o.until_t && o.until_t <= o.time) return bad(f, 'O término precisa ser depois do início.', f.until_t);
      if (o.days.length && !o.days.includes(date(o.date).getDay())) { let n = o.date; while (!o.days.includes(date(n).getDay())) n = plus(n, 1); o.date = n; }
      store.edit('events/' + (id || uid()), { ...o, fav: fav(), ...(id ? {} : { at: Date.now() }) }); close(); toast(id ? 'Compromisso salvo.' : `Compromisso adicionado: ${near(o.date)}.`);
    };
    removal('events/' + id, 'Compromisso', d);
  });
}

export function taskForm(id, d, preset = {}) {
  const t = id ? store.get('tasks/' + id) : { when: 'dia', date: d || today(), status: 'pendente', ...preset }; if (!t) return; d ||= t.date || today();
  const subs = D.subs(t, d), goals = M.all().filter(g => g.status !== 'feita' || g.id === t.goal);
  show(`<form class="edit" novalidate>${head(id ? 'Editar tarefa' : 'Nova tarefa', !!t.fav)}
<label>Tarefa<input data-l="tarefa" name="t" maxlength="200" autocomplete="off" value="${esc(t.t)}" ${id ? '' : 'autofocus'}></label>
<div class="two"><label>Quando<select name="when">${opts(D.WHEN, t.when)}</select></label><label data-show="data">Data ou prazo<input type="date" name="date" value="${t.date || today()}"></label>
<label data-show="dia">Horário<input type="time" name="time" value="${t.time || ''}"></label><label data-show="dia">Repetição<select name="repeat">${opts(D.REPEAT, t.repeat)}</select></label>
<label data-show="rep">Repetir até (opcional)<input type="date" name="until" value="${t.until || ''}"></label><label data-show="dia">Lembrete<select name="remind">${opts(D.REMIND, t.remind)}</select></label>
<label>Prioridade<select name="pri">${opts({ ...D.PRI }, t.pri || 0)}</select></label><label>Situação<select name="status">${opts(D.STATUS, t.repeat ? (D.isDone(t, d) ? 'feita' : t.status) : t.status)}</select></label>
<label>Categoria<input data-l="tarefa-categoria" name="cat" maxlength="40" autocomplete="off" list="cats" value="${esc(t.cat)}"></label>${goals.length ? `<label>Meta ou projeto<select name="goal">${opts({ '': 'Nenhum', ...Object.fromEntries(goals.map(g => [g.id, esc(g.t)])) }, t.goal)}</select></label>` : ''}</div><datalist id="cats">${D.cats().map(c => `<option value="${esc(c)}">`).join('')}</datalist>${days(t.days)}
<div><b>Etapas</b><div id="subs"></div><button type="button" class="quiet" id="addsub">Adicionar etapa</button></div>
<label>Anotações<textarea data-l="tarefa-nota" name="note" rows="3" maxlength="4000">${esc(t.note)}</textarea></label>${foot(id, t.when === 'dia' && t.repeat, d)}</form>`, () => {
    const f = dlg.querySelector('form'), box = $('subs'), add = s => { box.insertAdjacentHTML('beforeend', `<div class="sub"><input type="checkbox" aria-label="Etapa feita" ${s.done ? 'checked' : ''}><input data-l="tarefa-etapa" type="text" maxlength="200" value="${esc(s.t)}" aria-label="Etapa" autocomplete="off"></div>`); return box.lastChild.lastChild; };
    subs.forEach(add); $('addsub').onclick = () => add({ t: '' }).focus(); live(f);
    box.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); add({ t: '' }).focus(); } };
    f.onsubmit = x => {
      x.preventDefault(); const o = read(f); if (!o.t) return bad(f, 'Escreva a tarefa.', f.t); if (o.when !== 'depois' && !o.date) return bad(f, 'Escolha a data.', f.date);
      if (o.when !== 'dia') Object.assign(o, { repeat: '', days: [], until: '', time: '', remind: '' }); if (o.until && o.until < o.date) return bad(f, 'O fim da repetição precisa ser depois da data.', f.until);
      o.date = o.date ? D.keyFor(o.when, o.date) : ''; o.pri = +o.pri; o.cat = o.cat.trim();
      if (o.days.length && !o.days.includes(date(o.date).getDay())) { let n = o.date; while (!o.days.includes(date(n).getDay())) n = plus(n, 1); o.date = n; }
      const s = [...box.children].map(r => ({ t: r.lastChild.value.trim(), done: r.firstChild.checked })).filter(y => y.t);
      if (o.repeat) { o.sub = s.map(y => ({ t: y.t })); const on = t.repeat ? d : o.date; o['u_' + on] = s.map(y => y.done); o['x_' + on] = o.status === 'feita'; if (o.status === 'feita') o.status = 'pendente'; }
      else { o.sub = s; o.doneAt = o.status === 'feita' ? t.doneAt || today() : ''; }
      store.edit('tasks/' + (id || uid()), { ...o, fav: fav(), ...(id ? {} : { at: Date.now() }) }); close(); toast(id ? 'Tarefa salva.' : 'Tarefa adicionada.');
    };
    removal('tasks/' + id, 'Tarefa', d);
  });
  if ($('del')) $('del').onclick = () => { store.edit('tasks/' + id, { gone: true }); close(); toast('Tarefa excluída.', () => store.edit('tasks/' + id, { gone: false })); };
}

export function addMenu(d = today()) {
  const L = D.lists();
  show(`<div class="edit">${head('Adicionar')}<p class="mute">${near(d)}</p><div class="pick"><button type="button" data-n="money" autofocus>${icon('financas')}<span>Gasto ou entrada<small>Anotar em segundos</small></span></button><button type="button" data-n="event">${icon('calendario')}<span>Compromisso<small>Consulta, aniversário, viagem</small></span></button><button type="button" data-n="task">${icon('tarefas')}<span>Tarefa<small>Algo para fazer</small></span></button><button type="button" data-n="habit">${icon('habitos')}<span>Hábito<small>Algo para repetir e virar rotina</small></span></button><button type="button" data-n="goal">${icon('metas')}<span>Meta ou projeto<small>Algo para alcançar em etapas</small></span></button><button type="button" data-n="gym">${icon('academia')}<span>Treino<small>Abrir a ficha e contar o descanso</small></span></button><button type="button" data-n="note">${icon('caneta')}<span>Anotação do dia<small>Abre a página do dia</small></span></button><button type="button" data-n="diary">${icon('diario')}<span>Diário<small>Escrever sobre o dia</small></span></button></div>
<form id="ai"><label>Item de lista<input data-l="item" name="t" maxlength="200" autocomplete="off" placeholder="Ex.: leite"></label><div class="row"><select name="l" aria-label="Lista">${L.map(l => `<option value="${esc(l.id)}">${esc(l.name)}</option>`).join('')}</select><button>Incluir</button></div><p id="fmsg" role="status"></p></form></div>`, () => {
    dlg.querySelector('.pick').onclick = e => { const n = e.target.closest('[data-n]')?.dataset.n; if (n === 'money') moveForm(null, { date: d > today() ? today() : d }); if (n === 'event') eventForm(null, d); if (n === 'task') taskForm(null, d); if (n === 'habit') habitForm(); if (n === 'goal') goalForm(); if (n === 'diary') { close(); location.hash = 'diario/' + (d > today() ? today() : d); } if (n === 'gym') { close(); location.hash = 'academia/hoje'; } if (n === 'note') { close(); location.hash = 'calendario/dia/' + d; } };
    $('ai').onsubmit = e => { e.preventDefault(); const f = e.target, t = f.t.value.trim(); if (!t) return f.t.focus(); D.addItem(f.l.value, t); $('fmsg').textContent = `“${t}” entrou em ${f.l.selectedOptions[0].text}.`; f.t.value = ''; f.t.focus(); };
  });
}

export function searchBox() {
  const row = r => `<button type="button" class="open" data-r="${esc(r.type)}|${esc(r.id)}|${r.d || ''}"><span>${esc(r.t)}</span><small>${esc(r.kind)}${r.d ? ' · ' + br(r.d) : ''}</small></button>`;
  const favs = () => [...M.all().filter(g => g.fav).map(g => ({ type: 'go', id: 'metas/' + g.id, t: g.t, kind: M.TYPES[g.type] || 'Meta' })), ...D.events().filter(e => e.fav).map(e => ({ type: 'event', id: e.id, t: e.t, d: D.next(e), kind: D.KINDS[e.kind] })), ...D.tasks().filter(t => t.fav).map(t => ({ type: 'task', id: t.id, t: t.t, d: t.repeat ? D.next(t) : t.date, kind: 'Tarefa' })), ...D.lists().filter(l => l.fav).map(l => ({ type: 'list', id: l.id, t: l.name, kind: 'Lista' })), ...store.list('days').filter(x => x.fav).map(x => ({ type: 'go', id: 'calendario/dia/' + x.id, t: near(x.id), d: x.id, kind: 'Página do dia' }))];
  show(`<div class="edit">${head('Buscar')}<input id="q" type="search" autofocus autocomplete="off" placeholder="Tarefas, metas, finanças, diário, listas" aria-label="Buscar no planner"><h3 id="rt"></h3><div id="res" class="res"></div></div>`, () => {
    const go = () => { const q = $('q').value.trim(), r = q ? [...H.search(q), ...M.search(q), ...F.search(q), ...E.search(q), ...A.search(q), ...B.search(q), ...D.search(q)] : favs(); $('rt').textContent = q ? (r.length ? `${r.length} ${r.length === 1 ? 'resultado' : 'resultados'}` : 'Nada encontrado') : 'Favoritos'; $('res').innerHTML = r.map(row).join('') || (q ? '<p class="mute">Tente outra palavra. O que foi escrito com a caneta não entra na busca.</p>' : '<p class="mute">Toque na estrela de uma tarefa, compromisso, lista ou página do dia para encontrar aqui.</p>'); };
    $('q').oninput = go; go();
    $('res').onclick = e => { const b = e.target.closest('[data-r]'); if (!b) return; const [type, id, d] = b.dataset.r.split('|'); if (type === 'event') return eventForm(id, d); if (type === 'task') return taskForm(id, d); if (type === 'habit') return habitForm(id); if (type === 'fin') return openFound(id); close(); location.hash = type === 'list' ? 'listas/' + id : id; };
  });
}
/* Cliques em qualquer área: marcar tarefa, abrir tarefa ou compromisso, adicionar com data. */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-task-ck],[data-task],[data-event],[data-new]'); if (!b || dlg.contains(b)) return; const s = b.dataset, d = s.d || undefined;
  if (s.taskCk) D.toggle(s.taskCk, d); else if (s.task) taskForm(s.task, d); else if (s.event) eventForm(s.event, d);
  else if (s.new === 'event') eventForm(null, d, s.kind ? { kind: s.kind } : {}); else taskForm(null, d, { ...(s.when && { when: s.when }), ...(s.goal && { goal: s.goal }) });
});
