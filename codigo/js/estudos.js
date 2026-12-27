/* Regras dos estudos. Não mexe na tela.
   subjects/<id> {name, kind, c: cor, week: meta da semana em minutos, habit: hábito com os dias e o horário, folder: pasta da Caneta,
                  rev: agendar revisões, note, off: encerrada, at, gone}
   topics/<id>   {sub, t, done, doneAt, rev: [{d, done}], at, gone}      aulas e conteúdos
   sessions/<id> {sub, topic, date, at: início, sec, mode, note, gone}    tempo estudado
   config/estudo {day: meta do dia em minutos, focus, rest, long, every, count, sound}
   O cronograma não tem dados próprios: os dias e o horário são os do hábito ligado à matéria. */
import * as store from './store.js';
import { plus, today, uid } from './util.js';
import { plain } from './dados.js';
import * as H from './habitos.js';
import { ESTUDOS as SUGGEST } from './sugestoes.js'; export { SUGGEST };

export const KINDS = { curso: 'Curso', materia: 'Matéria', disciplina: 'Disciplina', concurso: 'Concurso', leitura: 'Leitura' };
export const DEFAULTS = { day: 0, focus: 25, rest: 5, long: 15, every: 4, count: 30, sound: true };
export const cfg = () => ({ ...DEFAULTS, ...store.get('config/estudo') });
export const setCfg = p => store.edit('config/estudo', p);

let memo = {};
store.onChange(() => { memo = {}; });
const kept = (k, fn) => memo[k] ??= fn();
export const all = () => kept('all', () => store.list('subjects').filter(s => !s.gone && s.name).sort((a, b) => (a.at || 0) - (b.at || 0)));
export const subjects = () => all().filter(s => !s.off);
export const get = id => all().find(s => s.id === id);
export const nameOf = id => store.get('subjects/' + id)?.name || 'Sem matéria';
export const topics = sub => kept('t' + sub, () => store.list('topics').filter(t => !t.gone && t.t && t.sub === sub).sort((a, b) => (a.at || 0) - (b.at || 0)));
export const habitOf = s => s?.habit ? H.habits().find(h => h.id === s.habit) : null;

/* tempo */
export const sessions = () => kept('s', () => store.list('sessions').filter(s => !s.gone && s.sec > 0 && s.date).sort((a, b) => b.date.localeCompare(a.date) || (b.at || 0) - (a.at || 0)));
export const between = (a, b, sub) => sessions().filter(s => s.date >= a && s.date <= b && (!sub || s.sub === sub));
export const minutes = (a, b, sub) => Math.round(between(a, b, sub).reduce((n, s) => n + s.sec, 0) / 60);
export const len = n => n ? H.len(n) : '0 min';
/* Guarda o tempo e marca o hábito ligado: com o tempo completo, feito; com 5 minutos, a versão mínima. Devolve o nome do hábito marcado. */
export function addSession(s, id = uid()) { store.edit('sessions/' + id, { topic: '', note: '', gone: false, ...s }); return markHabit(s.sub, s.date); }
export const remove = (id, gone = true) => store.edit('sessions/' + id, { gone });
function markHabit(sub, d) {
  const h = habitOf(get(sub)); if (!h || d > today() || !H.active(h, d)) return ''; const n = minutes(d, d, sub), was = H.markOf(h, d), dur = +H.on(h, d).dur || 0, to = n >= Math.max(1, dur) ? 1 : h.mini && n >= 5 ? 2 : 0;
  if (!to || was === 1 || was === to) return ''; H.setMark(h.id, d, to); return h.t + (to === 2 ? ' (versão mínima)' : '');
}

/* conteúdos e revisões */
export function toggleTopic(id) {
  const t = store.get('topics/' + id); if (!t) return; const done = !t.done, s = store.get('subjects/' + t.sub), n = today();
  store.edit('topics/' + id, { done, doneAt: done ? n : '', rev: done && s?.rev ? [1, 7, 30].map(k => ({ d: plus(n, k), done: false })) : [] });
}
export function addTopics(sub, names) { const at = Date.now(); names.forEach((t, i) => store.edit('topics/' + uid() + i, { sub, t, done: false, at: at + i, gone: false })); }
export const reviews = (a, b) => all().filter(s => !s.off).flatMap(s => topics(s.id).flatMap(t => (t.rev || []).map((r, i) => ({ ...r, i, id: t.id, t: t.t, sub: s })).filter(r => !r.done && r.d >= a && r.d <= b))).sort((x, y) => x.d.localeCompare(y.d));
export const dueReviews = () => reviews('0', today());
export function doneReview(id, i, on = true) { const t = store.get('topics/' + id); store.edit('topics/' + id, { rev: (t.rev || []).map((r, k) => k === i ? { ...r, done: on } : r) }); }

/* cronograma: o que está previsto em um dia */
export const planOn = d => subjects().map(s => ({ s, h: habitOf(s) })).filter(x => x.h && H.fixedDay(x.h, d)).map(x => ({ s: x.s, h: H.on(x.h, d) })).sort((a, b) => (a.h.time || '99').localeCompare(b.h.time || '99'));

export function addSuggested() { Object.entries(SUGGEST).forEach(([id, s], i) => store.edit('subjects/' + id, { folder: '', rev: false, off: false, ...s, at: Date.now() + i, gone: false })); }

export function search(q) {
  const w = plain(q).split(/\s+/).filter(Boolean), out = []; if (!w.length) return out; const hit = (...s) => { const x = plain(s.join(' ')); return w.every(k => x.includes(k)); };
  for (const s of all()) { if (hit(s.name, s.note, KINDS[s.kind])) out.push({ type: 'go', id: 'estudos/' + s.id, t: s.name, kind: 'Estudos' }); for (const t of topics(s.id)) if (hit(t.t)) out.push({ type: 'go', id: 'estudos/' + s.id, t: t.t, kind: 'Conteúdo de ' + s.name }); }
  for (const s of sessions()) if (s.note && hit(s.note)) out.push({ type: 'go', id: 'estudos/horas/semana/' + s.date, t: s.note, d: s.date, kind: 'Estudo de ' + nameOf(s.sub) });
  return out;
}
