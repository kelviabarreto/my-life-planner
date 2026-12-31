/* Regras do planner: compromissos, tarefas, repetição, feriados e listas. Não mexe na tela.
   events/<id>  {t, kind, date, end?, time, until_t, repeat, days, until, place, note, remind, fav, gone, s_<data>: pulado neste dia}
   tasks/<id>   {t, when: dia|semana|mes|depois, date, time, repeat, days, until, status, doneAt, pri, cat, sub:[{t,done}], note, remind, fav, gone, goal: meta ou projeto (ver metas.js),
                 x_<data>: feita neste dia (quando repete), u_<data>: subtarefas feitas neste dia}
   lists/<id>   {name, fav, gone}      items/<id> {list, t, note, done, doneAt, at, gone}
   weeks/<segunda>, months/<AAAA-MM>, years/<AAAA>: metas, prioridades, projetos e revisões.
   Repetições não geram cópias: cada dia pergunta "isto acontece hoje?" (occurs). */
import * as TR from './trato.js';
import * as store from './store.js';
import * as T from './tranca.js';
import { uid, iso, date, plus, monday, today } from './util.js';

export const KINDS = { compromisso: 'Compromisso', consulta: 'Consulta', evento: 'Evento', importante: 'Data importante', aniversario: 'Aniversário', viagem: 'Viagem', comemoracao: 'Comemoração' };
export const WHEN = { dia: 'Em um dia', semana: 'Na semana', mes: 'No mês', depois: 'Mais para frente' };
export const REPEAT = { '': 'Não repete', dia: 'Todo dia', semana: 'Toda semana', quinzena: 'A cada 2 semanas', mes: 'Todo mês', ano: 'Todo ano' };
export const STATUS = { pendente: 'Pendente', andamento: 'Em andamento', feita: 'Concluída' };
export const PRI = ['Normal', 'Importante', 'Urgente'];
export const REMIND = { '': 'Sem lembrete', 0: 'Na hora', 10: '10 minutos antes', 30: '30 minutos antes', 60: '1 hora antes', 1440: '1 dia antes' };
export const LISTS = { compras: 'Lista de compras', desejos: 'Lista de desejos', livros: 'Livros para ler', filmes: 'Filmes e séries', lugares: 'Lugares para conhecer', presentes: 'Presentes', ideias: 'Ideias', projetos: 'Projetos' };

/* leitura com memória curta: refeita quando algo muda */
let memo = {};
store.onChange(() => { memo = {}; });
const kept = (k, fn) => memo[k] ??= fn();
export const events = () => kept('events', () => store.list('events').filter(e => !e.gone && e.t && e.date));
export const tasks = () => kept('tasks', () => store.list('tasks').filter(t => !t.gone && t.t));
export const items = l => kept('items' + l, () => store.list('items').filter(i => !i.gone && i.list === l).sort((a, b) => !!a.done - !!b.done || a.at - b.at));
export const lists = () => kept('lists', () => {
  const saved = new Map(store.list('lists').map(l => [l.id, l]));
  const base = Object.entries(LISTS).map(([id, name]) => ({ id, name, ...saved.get(id) }));
  return [...base, ...[...saved.values()].filter(l => !(l.id in LISTS)).sort((a, b) => (a.at || 0) - (b.at || 0))].filter(l => !l.gone && l.name);
});
export const cats = () => [...new Set(['Pessoal', 'Trabalho', 'Estudos', 'Casa', 'Saúde', 'Finanças', ...tasks().map(t => t.cat).filter(Boolean)])];

const gap = (a, b) => Math.round((date(b) - date(a)) / 864e5);
export const lastDay = m => new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate();
export function occurs(r, d) {
  if (!r.date || d < r.date) return false;
  if (!r.repeat) return d === r.date || (!!r.end && d <= r.end);
  if ((r.until && d > r.until) || r['s_' + d]) return false;
  const n = gap(r.date, d), day = +r.date.slice(8);
  if (r.repeat === 'dia') return true;
  if (r.repeat === 'semana') return r.days?.length ? r.days.includes(date(d).getDay()) : n % 7 === 0;
  if (r.repeat === 'quinzena') return n % 14 === 0;
  if (+d.slice(8) !== Math.min(day, lastDay(d))) return false; // dia 31 vira o último dia do mês
  return r.repeat === 'mes' || d.slice(5, 7) === r.date.slice(5, 7);
}
export function next(r, from = today()) { // próxima data, em até dois anos
  if (!r.repeat) return r.date; let d = from > r.date ? from : r.date;
  for (let i = 0; i < 740; i++, d = plus(d, 1)) if (occurs(r, d)) return d;
  return r.date;
}

/* feriados nacionais (Páscoa pelo cálculo gregoriano) */
export const holidays = y => kept('h' + y, () => {
  const a = y % 19, b = y / 100 | 0, c = y % 100, h = (19 * a + b - (b >> 2) - ((b - ((b + 8) / 25 | 0) + 1) / 3 | 0) + 15) % 30, l = (32 + 2 * (b % 4) + 2 * (c >> 2) - h - c % 4) % 7, m = (a + 11 * h + 22 * l) / 451 | 0, k = h + l - 7 * m + 114;
  const easter = iso(new Date(y, (k / 31 | 0) - 1, k % 31 + 1, 12));
  return { [y + '-01-01']: 'Confraternização Universal', [plus(easter, -47)]: 'Carnaval (ponto facultativo)', [plus(easter, -2)]: 'Paixão de Cristo', [easter]: 'Páscoa', [y + '-04-21']: 'Tiradentes', [y + '-05-01']: 'Dia do Trabalho', [plus(easter, 60)]: 'Corpus Christi (ponto facultativo)', [y + '-09-07']: 'Independência do Brasil', [y + '-10-12']: 'Nossa Senhora Aparecida', [y + '-11-02']: 'Finados', [y + '-11-15']: 'Proclamação da República', [y + '-11-20']: 'Consciência Negra', [y + '-12-25']: 'Natal' };
});
export const holiday = d => holidays(+d.slice(0, 4))[d];
/* dia em que os bancos funcionam: fora fim de semana, os feriados acima e a segunda de Carnaval. Feriado só da cidade ou do estado não conta */
export const bankDay = d => date(d).getDay() % 6 > 0 && !holiday(d) && !holiday(plus(d, 1))?.startsWith('Carnaval');
export const nextBankDay = d => { while (!bankDay(d)) d = plus(d, 1); return d; };
export const eventsOn = d => kept('e' + d, () => events().filter(e => occurs(e, d)).sort((a, b) => (a.time || '').localeCompare(b.time || '') || a.t.localeCompare(b.t)));

/* tarefas */
export const isDone = (t, d) => t.repeat ? !!t['x_' + d] : t.status === 'feita';
export const subs = (t, d) => (t.sub || []).map((s, i) => ({ t: s.t, done: t.repeat ? !!(t['u_' + d] || [])[i] : !!s.done }));
const rank = d => (a, b) => isDone(a, d) - isDone(b, d) || (b.pri || 0) - (a.pri || 0) || (a.time || '99').localeCompare(b.time || '99') || (a.at || 0) - (b.at || 0);
export const tasksOn = d => kept('t' + d, () => tasks().filter(t => t.when === 'dia' && occurs(t, d)).sort(rank(d)));
export const tasksIn = (when, key) => tasks().filter(t => t.when === when && (when === 'depois' || t.date === key)).sort(rank());
export const late = () => { const n = today(), w = monday(n), m = n.slice(0, 7) + '-01'; return tasks().filter(t => !t.repeat && t.status !== 'feita' && t.date && t.date < { dia: n, semana: w, mes: m }[t.when]).sort((a, b) => a.date.localeCompare(b.date)); };
export function toggle(id, d) {
  const t = store.get('tasks/' + id); if (!t) return;
  if (t.repeat) return store.edit('tasks/' + id, { ['x_' + d]: !t['x_' + d] });
  const done = t.status !== 'feita'; store.edit('tasks/' + id, { status: done ? 'feita' : 'pendente', doneAt: done ? today() : '' });
}
export function toggleSub(id, i, d) {
  const t = store.get('tasks/' + id), now = subs(t, d); now[i].done = !now[i].done;
  store.edit('tasks/' + id, t.repeat ? { ['u_' + d]: now.map(s => s.done) } : { sub: now });
}
export const keyFor = (when, d) => when === 'semana' ? monday(d) : when === 'mes' ? d.slice(0, 7) + '-01' : when === 'depois' ? '' : d;
export function addTask(p) { const id = uid(); store.edit('tasks/' + id, { when: 'dia', date: today(), status: 'pendente', at: Date.now(), ...p }); return id; }
export function addItem(list, t) { const id = uid(); store.edit('items/' + id, { list, t, done: false, at: Date.now() }); return id; }
export function history() { // concluídas, da mais nova para a mais antiga
  const out = []; for (const t of tasks()) { if (t.repeat) { for (const k in t) if (k.startsWith('x_') && t[k]) out.push([k.slice(2), t]); } else if (t.status === 'feita') out.push([t.doneAt || t.date || '', t]); }
  return out.sort((a, b) => b[0].localeCompare(a[0]));
}

/* busca: ignora acentos e maiúsculas */
export const plain = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function search(q) {
  const w = plain(q).split(/\s+/).filter(Boolean), out = []; if (!w.length) return out;
  const hit = (...s) => { const x = plain(s.join(' ')); return w.every(k => x.includes(k)); };
  for (const e of events()) if (hit(e.t, e.place, e.note, KINDS[e.kind])) out.push({ type: 'event', id: e.id, t: e.t, d: next(e), kind: KINDS[e.kind] });
  for (const t of tasks()) if (hit(t.t, t.note, t.cat, ...(t.sub || []).map(s => s.t))) out.push({ type: 'task', id: t.id, t: t.t, d: t.repeat ? next(t) : t.date, kind: 'Tarefa' });
  for (const l of lists()) { if (hit(l.name)) out.push({ type: 'list', id: l.id, t: l.name, kind: 'Lista' }); for (const i of items(l.id)) if (hit(i.t, i.note)) out.push({ type: 'list', id: l.id, t: i.t, kind: l.name }); }
  for (const r of store.list('days')) { const s = [...(r.top || []).map(x => x.t), r.note, T.locked() ? '' : r.thanks]; if (hit(...s)) out.push({ type: 'go', id: 'calendario/dia/' + r.id, t: s.find(x => x && w.some(k => plain(x).includes(k))) || '', d: r.id, kind: 'Página do dia' }); }
  if (!T.locked()) for (const r of store.list('days')) { const s = [r.diary, r.best, r.think, ...(r.feel || []).map(TR.feel)]; if (hit(...s, ...(r.feel || []).flatMap(TR.words))) out.push({ type: 'go', id: 'diario/' + r.id, t: (s.find(x => x && w.some(k => plain(x).includes(k))) || '').slice(0, 120), d: r.id, kind: 'Diário' }); }
  for (const [c, v, n] of [['weeks', 'semana', 'Página da semana'], ['months', 'mes', 'Página do mês'], ['years', 'ano', 'Página do ano']]) for (const r of store.list(c)) {
    const s = Object.entries(r).filter(([k]) => k !== 'id').flatMap(([, x]) => Array.isArray(x) ? x.map(y => y.t) : typeof x === 'string' ? [x] : []);
    if (hit(...s)) out.push({ type: 'go', id: `calendario/${v}/${(r.id + '-01-01').slice(0, 10)}`, t: s.find(x => x && w.some(k => plain(x).includes(k))) || '', d: (r.id + '-01-01').slice(0, 10), kind: n });
  }
  for (const p of store.list('pages')) { if (p.gone) continue; const f = store.get('folders/' + p.folder), n = f && !f.gone ? f.name : ''; if (hit(p.title, p.about, n)) out.push({ type: 'go', id: 'caneta/' + p.id, t: p.title || 'Sem nome', kind: ['Folha da caneta', n && 'pasta ' + n, p.about].filter(Boolean).join(' · ') }); }
  for (const b of store.list('boards')) if (!b.gone && hit(b.name, b.cat, b.year)) out.push({ type: 'go', id: 'quadros/' + b.id, t: b.name, kind: 'Quadro dos sonhos' });
  const alive = p => { const [a, i] = p.split('/'); return a === 'listas' && i ? !store.get('lists/' + i)?.gone : a === 'caneta' ? !store.get('pages/' + i)?.gone : a === 'quadros' ? !store.get('boards/' + i)?.gone : a === 'metas' && i ? !store.get('goals/' + i)?.gone : a === 'estudos' && i ? !store.get('subjects/' + i)?.gone : true; };
  for (const o of store.list('decor')) if (!o.gone && o.k === 't' && o.page && hit(o.t) && alive(o.page) && !(T.locked() && o.page.split('/')[0] === 'diario')) out.push({ type: 'go', id: o.page, t: o.t, d: /^(calendario|diario)\//.test(o.page) ? o.page.slice(-10) : undefined, kind: 'Texto em ' + (o.page === 'inicio' ? 'Início' : { tarefas: 'Tarefas', habitos: 'Hábitos', listas: 'Listas', metas: 'Metas', financas: 'Finanças', estudos: 'Estudos', diario: 'Diário', bem: 'Bem-estar', personalizar: 'Personalizar', ajustes: 'Conta', calendario: 'página do calendário', caneta: 'folha da caneta', quadros: 'quadro dos sonhos' }[o.page.split('/')[0]] || 'página') });
  return out.slice(0, 60);
}
