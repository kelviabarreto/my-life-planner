/* Regras dos estudos. Não mexe na tela.
   subjects/<id> {name, kind, c: cor, week: meta da semana em minutos, days: dias da semana em que estuda, time, dur: minutos, remind, from: a partir de quando, folder: pasta da Caneta,
                  rev: agendar revisões, note, off: encerrada, at, gone}
   topics/<id>   {sub, t, done, doneAt, rev: [{d, done}], at, gone}      aulas e conteúdos
   sessions/<id> {sub, topic, date, at: início, sec, mode, note, gone}    tempo estudado
   config/estudo {day: meta do dia em minutos, focus, rest, long, every, count, sound}
   Estudos só escreve nessas coleções: não marca hábitos nem lê tarefas.
   habit: até a versão 40 os dias e o horário eram os do hábito ligado. settle() copia uma vez para a matéria e o campo fica só como registro. */
import * as store from './store.js';
import { date, plus, today, uid } from './util.js';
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
const habitOf = s => s?.habit ? H.habits().find(h => h.id === s.habit) : null;

/* tempo */
export const sessions = () => kept('s', () => store.list('sessions').filter(s => !s.gone && s.sec > 0 && s.date).sort((a, b) => b.date.localeCompare(a.date) || (b.at || 0) - (a.at || 0)));
export const between = (a, b, sub) => sessions().filter(s => s.date >= a && s.date <= b && (!sub || s.sub === sub));
export const minutes = (a, b, sub) => Math.round(between(a, b, sub).reduce((n, s) => n + s.sec, 0) / 60);
export const len = n => n ? H.len(n) : '0 min';
export function addSession(s, id = uid()) { store.edit('sessions/' + id, { topic: '', note: '', gone: false, ...s }); }
export const remove = (id, gone = true) => store.edit('sessions/' + id, { gone });

/* conteúdos e revisões */
export function toggleTopic(id) {
  const t = store.get('topics/' + id); if (!t) return; const done = !t.done, s = store.get('subjects/' + t.sub), n = today();
  store.edit('topics/' + id, { done, doneAt: done ? n : '', rev: done && s?.rev ? [1, 7, 30].map(k => ({ d: plus(n, k), done: false })) : [] });
}
export function addTopics(sub, names) { const at = Date.now(); names.forEach((t, i) => store.edit('topics/' + uid() + i, { sub, t, done: false, at: at + i, gone: false })); }
export const reviews = (a, b) => all().filter(s => !s.off).flatMap(s => topics(s.id).flatMap(t => (t.rev || []).map((r, i) => ({ ...r, i, id: t.id, t: t.t, sub: s })).filter(r => !r.done && r.d >= a && r.d <= b))).sort((x, y) => x.d.localeCompare(y.d));
export const dueReviews = () => reviews('0', today());
export function doneReview(id, i, on = true) { const t = store.get('topics/' + id); store.edit('topics/' + id, { rev: (t.rev || []).map((r, k) => k === i ? { ...r, done: on } : r) }); }

/* semana: em quais dias cada matéria é estudada */
const fromHabit = s => { const h = habitOf(s); if (!h) return null; const o = H.on(h, today()); return { days: h.mode === 'vezes' ? [] : [...(h.days || [])], time: o.time || '', dur: +o.dur || 0, remind: '', from: h.from || '' }; }; // sem lembrete: o do hábito continua valendo
export const plan = s => Array.isArray(s.days) ? { days: s.days, time: s.time || '', dur: +s.dur || 0, remind: s.remind ?? '', from: s.from || '' } : fromHabit(s) || { days: [], time: '', dur: 0, remind: '', from: '' };
export function settle() { if (store.frozen()) return; for (const s of all()) if (!Array.isArray(s.days)) { const p = s.habit && fromHabit(s); if (p) store.edit('subjects/' + s.id, p); } }
export const planOn = d => subjects().map(s => ({ s, ...plan(s) })).filter(x => x.days.includes(date(d).getDay()) && d >= x.from).sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
export const toRemind = d => planOn(d).filter(x => x.time && x.remind !== '').map(x => ({ id: x.s.id, t: 'Estudar ' + x.s.name, time: x.time, remind: +x.remind }));
const S3 = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const daysText = p => !p.days.length ? '' : (p.days.length === 7 ? 'Todos os dias' : p.days.length === 5 && [1, 2, 3, 4, 5].every(d => p.days.includes(d)) ? 'Seg a sex' : [1, 2, 3, 4, 5, 6, 0].filter(d => p.days.includes(d)).map((d, i) => i ? S3[d] : S3[d][0].toUpperCase() + S3[d].slice(1)).join(', ')) + (p.time ? ', às ' + p.time : '');

export function addSuggested() { Object.entries(SUGGEST).forEach(([id, s], i) => store.edit('subjects/' + id, { folder: '', rev: false, off: false, ...s, at: Date.now() + i, gone: false })); }

export function search(q) {
  const w = plain(q).split(/\s+/).filter(Boolean), out = []; if (!w.length) return out; const hit = (...s) => { const x = plain(s.join(' ')); return w.every(k => x.includes(k)); };
  for (const s of all()) { if (hit(s.name, s.note, KINDS[s.kind])) out.push({ type: 'go', id: 'estudos/' + s.id, t: s.name, kind: 'Estudos' }); for (const t of topics(s.id)) if (hit(t.t)) out.push({ type: 'go', id: 'estudos/' + s.id, t: t.t, kind: 'Conteúdo de ' + s.name }); }
  for (const s of sessions()) if (s.note && hit(s.note)) out.push({ type: 'go', id: 'estudos/horas/semana/' + s.date, t: s.note, d: s.date, kind: 'Estudo de ' + nameOf(s.sub) });
  return out;
}
