/* Regras das metas e dos projetos. Não mexe na tela.
   goals/<id> {t, type: meta|projeto, cat, pri, status, due, desc, note, img: arquivo da foto, habit: hábito que ajuda,
               mode: etapas|numero|mao|poupar (save: saves/<id>, ver financas.js), steps: [{t, done, date}], now, goal, unit: "3 de 12 livros", pct: informado por ela, doneAt, fav, at, gone}
   Tarefas ligadas ficam em tasks/<id> com o campo goal. As que não repetem contam no progresso junto com as etapas.
   As metas soltas da semana, do mês e do ano continuam em weeks, months e years (as mesmas do Calendário). */
import * as store from './store.js';
import { date, today } from './util.js';
import { tasks, plain } from './dados.js';
import * as F from './financas.js';

export const TYPES = { meta: 'Meta', projeto: 'Projeto' };
export const CATS = ['Pessoal', 'Profissional', 'Financeiro', 'Estudos', 'Saúde e bem-estar', 'Viagens', 'Família', 'Casa', 'Projetos'];
export const STATUS = { nova: 'Não comecei', andamento: 'Em andamento', pausada: 'Pausada', feita: 'Concluída' };
export const MODES = { etapas: 'Pelas etapas e tarefas concluídas', numero: 'Por um número, como 3 de 12 livros', mao: 'Informar a porcentagem à mão', poupar: 'Pelo dinheiro guardado em Finanças' };

let memo = {};
store.onChange(() => { memo = {}; });
const kept = (k, fn) => memo[k] ??= fn();
const rank = (a, b) => (b.pri || 0) - (a.pri || 0) || (a.due || '9').localeCompare(b.due || '9') || (a.at || 0) - (b.at || 0);
export const all = () => kept('all', () => store.list('goals').filter(g => !g.gone && g.t).sort(rank));
export const get = id => all().find(g => g.id === id);
export const open = () => all().filter(g => g.status !== 'feita');
export const running = () => all().filter(g => g.status === 'andamento');
export const tasksOf = id => kept('t' + id, () => tasks().filter(t => t.goal === id));
export function parts(g) { const l = [...(g.steps || []), ...tasksOf(g.id).filter(t => !t.repeat).map(t => ({ done: t.status === 'feita' }))]; return { done: l.filter(x => x.done).length, all: l.length }; }
const clamp = n => Math.min(100, Math.max(0, Math.round(n) || 0));
export function pct(g) {
  if (g.status === 'feita') return 100;
  if (g.mode === 'numero') return +g.goal > 0 ? clamp(+g.now / +g.goal * 100) : 0;
  if (g.mode === 'mao') return clamp(+g.pct);
  if (g.mode === 'poupar') { const s = F.save(g.save); return s ? F.pct(F.worth(s), s.goal) > 100 ? 100 : clamp(F.worth(s) / s.goal * 100) : 0; }
  const p = parts(g); return p.all ? clamp(p.done / p.all * 100) : 0;
}
export const num = n => (Math.round((+n || 0) * 100) / 100).toLocaleString('pt-BR');
export function progressText(g) {
  if (g.mode === 'numero') return `${num(g.now)} de ${num(g.goal)}${g.unit ? ' ' + g.unit : ''}`;
  if (g.mode === 'mao') return `${pct(g)}%`;
  if (g.mode === 'poupar') { const s = F.save(g.save); return s ? `${F.money(F.worth(s))} de ${F.money(s.goal)}` : 'O lugar onde guardava foi excluído'; }
  const p = parts(g); return p.all ? `${p.done} de ${p.all} ${p.all === 1 ? 'etapa' : 'etapas'}` : 'Sem etapas ainda';
}
export const days = d => Math.round((date(d) - date(today())) / 864e5);
export function dueText(g) {
  if (!g.due || g.status === 'feita') return ''; const n = days(g.due);
  return n < 0 ? `prazo passou há ${-n} ${n === -1 ? 'dia' : 'dias'}` : n === 0 ? 'o prazo é hoje' : n === 1 ? 'falta 1 dia' : n < 60 ? `faltam ${n} dias` : `faltam ${Math.round(n / 30.4)} meses`;
}
export const nextStep = g => (g.steps || []).find(s => !s.done && s.t)?.t || tasksOf(g.id).find(t => !t.repeat && t.status !== 'feita')?.t || '';
/* prazos que aparecem no Calendário e no Início */
export const dueOn = d => kept('d' + d, () => open().filter(g => g.status !== 'pausada').flatMap(g => [...(g.due === d ? [{ id: g.id, t: g.t, sub: 'Prazo d' + (g.type === 'projeto' ? 'o projeto' : 'a meta') }] : []), ...(g.steps || []).filter(s => s.date === d && !s.done && s.t).map(s => ({ id: g.id, t: s.t, sub: 'Etapa de ' + g.t }))]));
export const dueIn = (a, b) => open().filter(g => g.due && g.due >= a && g.due <= b);
export function setStatus(id, status) { store.edit('goals/' + id, { status, doneAt: status === 'feita' ? today() : '' }); }
export function search(q) {
  const w = plain(q).split(/\s+/).filter(Boolean); if (!w.length) return [];
  return all().filter(g => { const x = plain([g.t, g.desc, g.note, g.cat, ...(g.steps || []).map(s => s.t)].join(' ')); return w.every(k => x.includes(k)); }).map(g => ({ type: 'go', id: 'metas/' + g.id, t: g.t, kind: TYPES[g.type] || 'Meta' }));
}
