/* Regras dos hábitos e da rotina. Não mexe na tela.
   habits/<id>  {t, check: true = hábito de marcar, false = horário fixo da rotina, icon, color, mode: dias|vezes, days, times, time, dur, mini, note, remind,
                 from, to, chFrom, chTime, chDur: novo horário a partir de uma data, monthGoal, pauses: [[início, fim ou '']],
                 was: [{to, mode, days, times}]: frequência que valia até uma data, para o histórico não mudar, at, gone}
   marks/<data> {date, easy: dia difícil, h_<id>: 0 | 1 feito | 2 feito na versão mínima}
   A versão mínima vale igual. Uma falta sozinha não zera a sequência: ela recomeça só depois de duas seguidas. */
import * as store from './store.js';
import { date, plus, monday, today } from './util.js';
import { plain } from './dados.js';
import { CLIENTES } from './config.js';
import { SUGGEST } from './sugestoes.js'; export { SUGGEST };

export const ICONS = { h_estrela: 'Estrela', h_fala: 'Conversa', h_livro: 'Livro', h_peso: 'Exercício', h_casa: 'Casa', h_agua: 'Água', h_prato: 'Comida', h_lua: 'Sono', h_coracao: 'Coração', h_moeda: 'Dinheiro', h_relogio: 'Relógio' };
export const COLORS = { '': 'Do tema', '#b8407a': 'Rosa', '#b5562b': 'Terracota', '#8a6d1d': 'Mostarda', '#3f7d4e': 'Verde', '#2c7f8f': 'Azul-água', '#4a6bc0': 'Azul', '#8257b8': 'Lilás' };
export const colorOf = h => h.color in COLORS && h.color ? h.color : 'var(--accent)';

let memo = {};
store.onChange(() => { memo = {}; });
const kept = (k, fn) => memo[k] ??= fn();
const byTime = (a, b) => (a.time || '99').localeCompare(b.time || '99') || (a.at || 0) - (b.at || 0);
export const all = () => kept('all', () => store.list('habits').filter(h => !h.gone && h.t).sort(byTime));
export const habits = () => all().filter(h => h.check !== false);
const marks = () => kept('marks', () => new Map(store.list('marks').map(m => [m.id, m])));
export const markOf = (h, d) => marks().get(d)?.['h_' + h.id] || 0;
export const easy = d => !!marks().get(d)?.easy;
export const setEasy = (d, on) => store.edit('marks/' + d, { date: d, easy: on });
export function setMark(id, d, v) { store.edit('marks/' + d, { date: d, ['h_' + id]: v }); }
export function toggle(id, d) { // devolve falso se o dia ainda não chegou
  if (d > today()) return false; const h = store.get('habits/' + id); if (!h) return false;
  setMark(id, d, markOf({ id }, d) ? 0 : easy(d) && h.mini ? 2 : 1); return true;
}

/* quando o hábito vale */
export const freq = (h, d) => (h.was || []).filter(w => d <= w.to).sort((a, b) => a.to.localeCompare(b.to))[0] || h;
export const paused = (h, d) => (h.pauses || []).some(([a, b]) => d >= a && (!b || d <= b));
export const active = (h, d) => (!h.from || d >= h.from) && (!h.to || d <= h.to) && !paused(h, d);
export const planned = (h, d) => { if (!active(h, d)) return false; const f = freq(h, d); return f.mode === 'vezes' || (f.days || []).includes(date(d).getDay()); };
export const fixedDay = (h, d) => planned(h, d) && freq(h, d).mode !== 'vezes';
export const on = (h, d) => h.chFrom && d >= h.chFrom ? { ...h, time: h.chTime || h.time || '', dur: h.chDur || h.dur || 0 } : h;

/* contas: semana por semana, para valer também quando ela faz em outro dia da mesma semana */
const span = (a, b) => { const out = []; for (let d = a; d <= b; d = plus(d, 1)) out.push(d); return out; };
export function count(h, a, b) { // feitos e esperados entre duas datas da mesma semana
  let done = 0, goal = 0, free = 0, times = 0;
  for (const d of span(a, b)) { if (markOf(h, d)) done++; if (active(h, d)) { const f = freq(h, d); if (f.mode === 'vezes') { free++; times = +f.times || 1; } else if ((f.days || []).includes(date(d).getDay())) goal++; } }
  if (free) goal += Math.round(times * free / 7);
  return { done, goal, hit: Math.min(done, goal) };
}
export const week = (h, d) => count(h, monday(d), plus(monday(d), 6));
export function stats(h, a, b) { // hoje só entra na conta depois de feito
  return kept('s' + h.id + a + b, () => {
    const now = today(), last = b < now ? b : markOf(h, now) ? now : plus(now, -1); let done = 0, goal = 0, hit = 0;
    for (let d = a; d <= b && d <= now;) { const end = plus(monday(d), 6), e = end < last ? end : last; if (e >= d) { const c = count(h, d, e); done += c.done; goal += c.goal; hit += c.hit; } d = plus(end, 1); }
    return { done, goal, hit, pct: goal ? Math.round(hit / goal * 100) : null };
  });
}
export const total = (list, a, b) => { let hit = 0, goal = 0, done = 0; for (const h of list) { const s = stats(h, a, b); hit += s.hit; goal += s.goal; done += s.done; } return { hit, goal, done, pct: goal ? Math.round(hit / goal * 100) : null }; };

export function streak(h) {
  return kept('q' + h.id, () => {
    const first = [...marks()].filter(([, m]) => m['h_' + h.id]).map(([d]) => d).sort()[0], now = today(), weekly = h.mode === 'vezes';
    let run = 0, best = 0, miss = 0; const step = (ok, due) => { if (ok) { run++; miss = 0; best = Math.max(best, run); } else if (due && ++miss > 1) run = 0; };
    if (first && first <= now) {
      if (weekly) for (let w = monday(first); w <= now; w = plus(w, 7)) { const c = week(h, w); step(c.done > 0 && c.done >= c.goal, c.goal > 0 && plus(w, 6) < now); }
      else for (let d = first; d <= now; d = plus(d, 1)) step(!!markOf(h, d), d < now && fixedDay(h, d));
    }
    return { run, best, unit: weekly ? 'semana' : 'dia' };
  });
}
const many = (n, u) => `${n} ${u}${n === 1 ? '' : 's'}`;
export const streakText = h => { const s = streak(h); return s.run ? `Sequência de ${many(s.run, s.unit)}${s.best > s.run ? `, melhor: ${s.best}` : ''}` : s.best ? `Melhor sequência: ${many(s.best, s.unit)}` : ''; };

/* o dia */
export const dayPlan = d => kept('p' + d, () => all().filter(h => planned(h, d) || (h.check !== false && markOf(h, d))).map(h => on(h, d)).sort(byTime));
export const dayHabits = d => dayPlan(d).filter(h => h.check !== false);
export const enough = (h, d) => freq(h, d).mode === 'vezes' && !markOf(h, d) && week(h, d).done >= week(h, d).goal; // meta da semana já cumprida
export function dayCount(d) { const l = dayHabits(d).filter(h => markOf(h, d) || fixedDay(h, d)); return { done: l.filter(h => markOf(h, d)).length, goal: l.length }; }
export const nextStep = d => { const l = dayHabits(d).filter(h => !markOf(h, d) && !enough(h, d)); return l.find(h => fixedDay(h, d)) || l[0]; };
export const toRemind = d => dayPlan(d).filter(h => h.time && !markOf(h, d) && !(h.check !== false && enough(h, d)));

const S = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export function freqText(h) {
  if (h.mode === 'vezes') return `${many(+h.times || 1, 'vez').replace('vezs', 'vezes')} por semana`;
  const a = [1, 2, 3, 4, 5, 6, 0].filter(x => (h.days || []).includes(x)), j = a.join(); return j === '1,2,3,4,5' ? 'Segunda a sexta' : a.length === 7 ? 'Todos os dias' : a.map(x => S[x]).join(', ');
}
export const len = n => n < 60 ? n + ' min' : (n / 60 | 0) + ' h' + (n % 60 ? ' ' + n % 60 + ' min' : '');
export const endTime = h => { const [a, b] = h.time.split(':').map(Number), t = (a * 60 + b + +h.dur) % 1440; return String(t / 60 | 0).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
export function search(q) { const w = plain(q).split(/\s+/).filter(Boolean); return w.length ? all().filter(h => { const x = plain([h.t, h.note, h.mini].join(' ')); return w.every(k => x.includes(k)); }).map(h => ({ type: 'habit', id: h.id, t: h.t, kind: h.check === false ? 'Rotina' : 'Hábito' })) : []; }

/* pausar e mudar a frequência sem mexer no que já passou */
export function pause(id, onOff) {
  const h = store.get('habits/' + id), n = today(), list = (h.pauses || []).map(p => [...p]);
  if (onOff) list.push([n, '']); else { const open = list.find(p => !p[1]); if (open) open[1] = plus(n, -1); }
  store.edit('habits/' + id, { pauses: list.filter(([a, b]) => !b || b >= a) });
}
export const isPaused = h => (h.pauses || []).some(p => !p[1]);
export function keepPast(old, now) { // chamado ao salvar: guarda a frequência antiga até ontem
  const key = x => x.mode === 'vezes' ? 'v' + (+x.times || 1) : [...(x.days || [])].sort().join(), same = key(old) === key(now), y = plus(today(), -1), was = old.was || [];
  if (same || (old.from && old.from > y) || was.some(w => w.to === y)) return {};
  return { was: [...was, { to: y, mode: old.mode || 'dias', days: old.days || [], times: +old.times || 0 }] };
}

/* Sugestões para começar. As oito primeiras são a rotina do planner simples. */
const START = '2027-01-04';
export const toSuggest = () => { const have = new Set(all().map(h => h.id)); return SUGGEST.filter(([id]) => !have.has(id)); };
export function addSuggested(ids, remind) {
  const from = CLIENTES || today() > START ? today() : START;
  SUGGEST.filter(([id]) => ids.includes(id)).forEach(([id, { extra, ...h }], i) => store.edit('habits/' + id, { check: true, mode: 'dias', days: [], times: 0, time: '', dur: 0, mini: '', note: '', to: '', chFrom: '', chTime: '', chDur: 0, color: '', monthGoal: 0, pauses: [], was: [], ...h, from, remind: remind && h.check !== false && h.time ? '0' : '', gone: false, at: Date.now() + i }));
}
