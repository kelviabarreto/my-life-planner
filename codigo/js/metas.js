/* Regras das metas e dos projetos. Não mexe na tela.
   goals/<id> {t, type: meta|projeto, cat, pri, status, due, desc, note, img: arquivo da foto, habit: hábito que ajuda,
               mode: etapas|medida|numero|mao|poupar (save: saves/<id>, ver financas.js), goal, unit: "3 de 12 livros", doneAt, fav, at, gone,
               from, fromD: de onde a medida começou e em que dia (só em medida; a meta pode ser menor que o começo, como no peso),
               now, pct: o que já havia antes de existir histórico (não mudam mais),
               steps: [{t, done, date, v, m}], v: valor de um objetivo menor, que vale no modo m e se conclui sozinho ao ser alcançado,
               r_<id>: {d: dia, m: modo, v, note, at}: um registro de avanço por campo, para dois aparelhos não apagarem o registro um do outro.
                 Em numero, v é quanto somou; em medida e mao, é o valor do dia. r_q_<modo>_<dia> vem dos botões rápidos. null: excluído}
   Em poupar não há registro próprio: o histórico são os lançamentos de Guardar em Finanças.
   Tarefas ligadas ficam em tasks/<id> com o campo goal. As que não repetem contam no progresso junto com as etapas.
   As metas soltas da semana, do mês e do ano continuam em weeks, months e years (as mesmas do Calendário). */
import * as store from './store.js';
import { date, today, iso } from './util.js';
import { tasks, plain } from './dados.js';
import * as F from './financas.js';

export const TYPES = { meta: 'Meta', projeto: 'Projeto' };
export const CATS = ['Pessoal', 'Profissional', 'Financeiro', 'Estudos', 'Saúde e bem-estar', 'Viagens', 'Família', 'Casa', 'Projetos'];
export const STATUS = { nova: 'Não comecei', andamento: 'Em andamento', pausada: 'Pausada', feita: 'Concluída' };
export const MODES = { etapas: 'Pelas etapas e tarefas concluídas', medida: 'Por uma medida que desce ou sobe, como o peso', numero: 'Somando aos poucos, como 3 de 12 livros', poupar: 'Pelo dinheiro guardado', mao: 'Informar a porcentagem à mão' };

let memo = {};
store.onChange(() => { memo = {}; });
const kept = (k, fn) => memo[k] ??= fn();
const rank = (a, b) => (b.pri || 0) - (a.pri || 0) || (a.due || '9').localeCompare(b.due || '9') || (a.at || 0) - (b.at || 0);
export const all = () => kept('all', () => store.list('goals').filter(g => !g.gone && g.t).sort(rank));
export const get = id => all().find(g => g.id === id);
export const open = () => all().filter(g => g.status !== 'feita');
export const running = () => all().filter(g => g.status === 'andamento');
export const tasksOf = id => kept('t' + id, () => tasks().filter(t => t.goal === id));
export function parts(g) { const l = [...steps(g), ...tasksOf(g.id).filter(t => !t.repeat).map(t => ({ done: t.status === 'feita' }))]; return { done: l.filter(x => x.done).length, all: l.length }; }
const clamp = n => Math.min(100, Math.max(0, Math.round(n) || 0));
const r2 = n => Math.round(n * 100) / 100;

/* registros de avanço */
export const counts = g => ['medida', 'numero', 'mao', 'poupar'].includes(g.mode); // tem um valor que anda até a meta final
export const logs = g => Object.keys(g).filter(k => k.startsWith('r_') && g[k]?.d && g[k].m === g.mode).map(k => ({ key: k, ...g[k] })).sort((a, b) => a.d.localeCompare(b.d) || (a.at || 0) - (b.at || 0));
export const start = g => g.mode === 'medida' ? +g.from || 0 : 0;
export const target = g => g.mode === 'poupar' ? F.save(g.save)?.goal || 0 : g.mode === 'mao' ? 100 : +g.goal || 0;
/* O valor em cada momento, do começo até hoje: [{d, v, first, log}] */
export const series = g => kept('s' + g.id + g.mode + today(), () => {
  if (g.mode === 'poupar') { const s = F.save(g.save); if (!s) return []; const l = F.deposits(s.id), ds = [...new Set([s.from || l.at(-1)?.date || today(), ...l.map(m => m.date), ...Object.keys(s).filter(k => k.startsWith('p_') && s[k]).map(k => k.slice(2))])].filter(d => d <= today()).sort(); return ds.map((d, i) => ({ d, v: F.worth(s, d), first: !i })); }
  const l = logs(g), base = g.mode === 'medida' ? start(g) : g.mode === 'numero' ? +g.now || 0 : clamp(+g.pct), born = g.fromD || (g.at ? iso(new Date(g.at)) : today()); let v = base;
  return [{ d: l[0] && l[0].d < born ? l[0].d : born, v: base, first: true }, ...l.map(x => ({ d: x.d, v: v = g.mode === 'numero' ? r2(Math.max(0, v + +x.v)) : +x.v, log: x }))];
});
export const current = g => series(g).at(-1)?.v ?? 0;
export const share = (g, v) => { const a = start(g), b = target(g); return a === b ? 0 : (v - a) / (b - a); }; // 0 no começo, 1 na meta, também quando o número diminui
export const left = g => share(g, current(g)) >= 1 ? 0 : r2(Math.abs(target(g) - current(g)));
export const fmt = (g, v, mode = g.mode) => mode === 'poupar' ? F.money(v) : mode === 'mao' ? `${num(v)}%` : `${num(v)}${g.unit ? ' ' + g.unit : ''}`;
/* Etapas prontas para mostrar. i é a posição em g.steps; val diz que é um objetivo menor com valor; on é o dia em que foi alcançado. */
export const steps = g => {
  const l = (g.steps || []).map((s, i) => { const val = counts(g) && s.m === g.mode && s.v != null, hit = val && series(g).find(x => share(g, x.v) >= share(g, s.v) - 1e-9); return { ...s, i, val, on: hit ? hit.d : '', done: val ? !!hit : !!s.done, t: s.t || (s.v != null ? `${s.m === 'poupar' ? 'Juntar' : 'Chegar a'} ${fmt(g, s.v, s.m)}` : '') }; });
  return [...l.filter(s => s.val).sort((a, b) => share(g, a.v) - share(g, b.v)), ...l.filter(s => !s.val)];
};
/* Três paradas no caminho, em números redondos */
export function split(g) {
  const a = start(g), b = target(g), w = Math.abs(b - a), k = g.mode === 'poupar' ? (w >= 4e4 ? 1000 : 100) : g.mode === 'mao' ? 5 : w >= 8 ? (g.mode === 'medida' ? .5 : 1) : w >= 2 ? .5 : .1;
  return [...new Set([.25, .5, .75].map(p => r2(Math.round((a + (b - a) * p) / k) * k)))].filter(v => share(g, v) > 0 && share(g, v) < 1);
}
export function pct(g) {
  if (g.status === 'feita') return 100;
  if (counts(g)) { const x = share(g, current(g)); return x >= 1 ? 100 : Math.min(99, clamp(x * 100)); }
  const p = parts(g); return p.all ? clamp(p.done / p.all * 100) : 0;
}
export const num = n => (Math.round((+n || 0) * 100) / 100).toLocaleString('pt-BR');
export function progressText(g) {
  if (g.mode === 'numero') return `${num(current(g))} de ${fmt(g, g.goal)}`;
  if (g.mode === 'medida') return `${fmt(g, current(g))} agora, meta de ${fmt(g, g.goal)}`;
  if (g.mode === 'mao') return `${pct(g)}%`;
  if (g.mode === 'poupar') { const s = F.save(g.save); return s ? `${F.money(F.worth(s))} de ${F.money(s.goal)}` : g.status === 'feita' ? 'Concluída' : g.save ? 'O lugar onde guardava foi excluído' : 'Escolha onde o dinheiro vai ficar'; }
  const p = parts(g); return p.all ? `${p.done} de ${p.all} ${p.all === 1 ? 'etapa' : 'etapas'}` : 'Sem etapas ainda';
}
export const days = d => Math.round((date(d) - date(today())) / 864e5);
export function dueText(g) {
  if (!g.due || g.status === 'feita') return ''; const n = days(g.due);
  return n < 0 ? `prazo passou há ${-n} ${n === -1 ? 'dia' : 'dias'}` : n === 0 ? 'o prazo é hoje' : n === 1 ? 'falta 1 dia' : n < 60 ? `faltam ${n} dias` : `faltam ${Math.round(n / 30.4)} meses`;
}
export const nextStep = g => steps(g).find(s => !s.done && s.t)?.t || tasksOf(g.id).find(t => !t.repeat && t.status !== 'feita')?.t || '';
/* prazos que aparecem no Calendário e no Início */
export const dueOn = d => kept('d' + d, () => open().filter(g => g.status !== 'pausada').flatMap(g => [...(g.due === d ? [{ id: g.id, t: g.t, sub: 'Prazo d' + (g.type === 'projeto' ? 'o projeto' : 'a meta') }] : []), ...steps(g).filter(s => s.date === d && !s.done && s.t).map(s => ({ id: g.id, t: s.t, sub: (s.val ? 'Objetivo de ' : 'Etapa de ') + g.t }))]));
export const dueIn = (a, b) => open().filter(g => g.due && g.due >= a && g.due <= b);
export function setStatus(id, status) { store.edit('goals/' + id, { status, doneAt: status === 'feita' ? today() : '' }); }
export function search(q) {
  const w = plain(q).split(/\s+/).filter(Boolean); if (!w.length) return [];
  return all().filter(g => { const x = plain([g.t, g.desc, g.note, g.cat, ...(g.steps || []).map(s => s.t)].join(' ')); return w.every(k => x.includes(k)); }).map(g => ({ type: 'go', id: 'metas/' + g.id, t: g.t, kind: TYPES[g.type] || 'Meta' }));
}
