/* Regras da academia. Não mexe na tela.
   workouts/<id> ficha: {t, days: dias da semana (vazio = em sequência), note, ex: [{id, t, sets, reps: texto, kg: número ou '', kgs: carga de cada série na última vez, rest: segundos, note}], at, gone}
   gyms/<id>     treino feito ou em andamento: {w: ficha ('' = livre), t, date, at: início, end: 0 enquanto dura, min, note, gone,
                 ex: [{id, t, reps, rest, note, sets: [{kg, reps, done, at}]}]}
   config/academia {sound}
   O treino terminado entra em health/<data>.moves com {gym: id}, então os minutos aparecem em Bem-estar sem registrar de novo.
   O histórico junta exercícios pelo nome, mesmo em fichas diferentes. */
import * as store from './store.js';
import { date, today, uid, monday, plus } from './util.js';
import { plain } from './dados.js';
import * as B from './bem.js';
import * as H from './habitos.js';

export const cfg = () => ({ sound: true, ...store.get('config/academia') });
export const setCfg = p => store.edit('config/academia', p);
export const NAMES = ['Abdominal', 'Abdução de quadril', 'Adução de quadril', 'Agachamento livre', 'Agachamento no Smith', 'Agachamento sumô', 'Avanço', 'Bicicleta', 'Búlgaro', 'Cadeira abdutora', 'Cadeira adutora', 'Cadeira extensora', 'Cadeira flexora', 'Coice na polia', 'Crucifixo', 'Desenvolvimento de ombro', 'Elevação frontal', 'Elevação lateral', 'Elevação pélvica', 'Elíptico', 'Escada', 'Esteira', 'Hack machine', 'Leg press', 'Levantamento terra', 'Mesa flexora', 'Panturrilha em pé', 'Panturrilha sentada', 'Peck deck', 'Prancha', 'Puxada frontal', 'Remada baixa', 'Remada curvada', 'Rosca direta', 'Rosca martelo', 'Stiff', 'Supino inclinado', 'Supino reto', 'Tríceps corda', 'Tríceps testa'];
export const RESTS = [0, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300];
export const secs = n => n < 60 ? n + ' s' : (n / 60 | 0) + ' min' + (n % 60 ? ' ' + n % 60 + ' s' : '');
export const kgText = v => v === '' || v == null ? '' : (+v).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' kg';
export const num = s => { const v = String(s ?? '').trim().replace(',', '.'); return v === '' ? '' : /^\d{1,4}(\.\d+)?$/.test(v) ? Math.round(+v * 100) / 100 : null; }; // null = não é número

let memo = {};
store.onChange(() => { memo = {}; });
const kept = (k, fn) => memo[k] ??= fn();
export const fichas = () => kept('w', () => store.list('workouts').filter(w => !w.gone && w.t).sort((a, b) => (a.at || 0) - (b.at || 0)));
export const get = id => fichas().find(w => w.id === id);
const every = () => kept('g', () => store.list('gyms').filter(g => !g.gone && g.date).sort((a, b) => (b.at || 0) - (a.at || 0)));
export const sessions = () => every().filter(g => g.end).sort((a, b) => b.date.localeCompare(a.date) || (b.at || 0) - (a.at || 0));
export const active = () => every().find(g => !g.end);
export const sessionsIn = (a, b) => sessions().filter(s => s.date >= a && s.date <= b);
export const tally = s => { const all = s.ex.flatMap(e => e.sets); return { done: all.filter(x => x.done).length, all: all.length }; };
export const exDone = e => e.sets.length > 0 && e.sets.every(x => x.done);
export const planText = e => [`${e.sets} × ${e.reps || '?'}`, kgText(e.kg), e.rest ? 'descanso ' + secs(e.rest) : ''].filter(Boolean).join(' · ');
export const setText = x => [kgText(x.kg), x.reps].filter(Boolean).join(' × ') || 'feita';

/* Ficha de hoje: a do dia da semana; sem dia marcado, a seguinte à última feita. */
export function forToday(d = today()) {
  const all = fichas().filter(w => w.ex?.length), day = all.find(w => (w.days || []).includes(date(d).getDay()));
  if (day) return { w: day, why: 'dia' };
  const free = all.filter(w => !w.days?.length); if (!free.length) return null;
  const last = sessions().find(s => free.some(w => w.id === s.w)), i = last ? free.findIndex(w => w.id === last.w) : -1;
  return { w: free[(i + 1) % free.length], why: 'vez' };
}
export function week(d = today()) { // dias treinados na semana e a meta do hábito ligado, se houver
  const a = monday(d), h = B.linkOf('exercicio'); return { done: new Set(sessionsIn(a, plus(a, 6)).map(s => s.date)).size, goal: h ? H.week(h, d).goal : 0 };
}

/* fichas */
export const saveFicha = (id, p) => store.edit('workouts/' + id, p);
export function setEx(id, fn) { const w = store.get('workouts/' + id); if (!w) return; const ex = structuredClone(w.ex || []); store.edit('workouts/' + id, { ex: fn(ex) || ex }); }
export function copyFicha(id) { const w = store.get('workouts/' + id), n = uid(); store.edit('workouts/' + n, { t: (w.t + ' (cópia)').slice(0, 80), days: [], note: w.note || '', ex: structuredClone(w.ex || []).map(e => ({ ...e, id: uid() })), at: Date.now(), gone: false }); return n; }

/* Texto colado ou lido de uma foto: uma linha por exercício, como "Supino reto 3x12 20kg descanso 60s". Devolve só o que entendeu; o resto da ficha ela completa. */
export function reading(line) { // uma linha: {ex, found: achou séries ou repetições?, guess: as 3 séries são só um palpite}
  let s = ' ' + line.replace(/^\s*(?:\d{1,2}\s*[).ºª-]|[-•*–])\s*/, '') + ' ', sets = 3, reps = '', kg = '', rest = 60, note = '', guess = false; const cut = re => { const m = s.match(re); if (m) s = s.replace(m[0], ' '); return m; };
  let m = cut(/(?<!\p{L})obs\.?\s*:\s*(.+)$/iu); if (m) note = m[1].trim().slice(0, 200);
  const R = '(?:descanso|desc\\.?|intervalo|int\\.?|pausa)\\s*(?:de|:)?\\s*';
  m = cut(RegExp(R + "(\\d{1,2})\\s*(?:min(?:utos?)?\\s*(?:e\\s*)?|m|:|['’])\\s*([0-5]\\d)(?!\\d)\\s*(?:s(?:eg(?:undos?)?)?(?!\\p{L})|[\"”]|'')?", 'iu')); if (m) rest = Math.min(900, +m[1] * 60 + +m[2]);
  else { m = cut(RegExp(R + "(\\d+)\\s*(?:(?:a|-|–)\\s*\\d+\\s*)?(min(?:utos?)?|m|s(?:eg(?:undos?)?)?|[\"'”’])?", 'i')); if (m) rest = Math.min(900, +m[1] * (/^(m|['’]$)/i.test(m[2] || '') || (!m[2] && +m[1] < 10) ? 60 : 1)); }
  m = cut(/(?:(?:carga|peso)\s*:?\s*)?(\d+(?:[.,]\d+)?)\s*(?:kg|quilos?|kilos?)(?!\p{L})/iu) || cut(/(?:carga|peso)\s*:\s*(\d+(?:[.,]\d+)?)/i); if (m) kg = num(m[1]) ?? '';
  const span = t => /^\d+(\s*[-–]\s*\d+){2,}$/.test(t) ? t.replace(/\s*[-–]\s*/g, '/') : t.replace(/\s*[-–]\s*/g, ' a '), count = v => Math.min(20, Math.max(1, +v));
  m = cut(/(\d{1,2})\s*(?:s[ée]ries?)?\s*(?:x|×|\*|de|com)\s*(\d+(?:\s*(?:a|-|–|\/|até)\s*\d+)*)\s*(min(?:utos?)?|seg(?:undos?)?|s)?(?!\p{L})(?:\s*(?:repeti[çc][õo]es|reps?\.?)(?!\p{L}))?/iu)
    || cut(/(\d{1,2})\s*s[ée]ries?\s*[,;:|•·–-]?\s*(\d+(?:\s*(?:a|-|–|\/|até)\s*\d+)*)()\s*(?:repeti[çc][õo]es|reps?\.?)(?!\p{L})/iu) || cut(/s[ée]ries?\s*:?\s*(\d{1,2})\s*[,;|•·–-]?\s*(?:repeti[çc][õo]es|reps?\.?)\s*:?\s*(\d+(?:\s*(?:a|-|–|\/|até)\s*\d+)*)()/iu);
  if (m) { sets = count(m[1]); reps = span(m[2]) + (m[3] ? /^m/i.test(m[3]) ? ' min' : ' s' : ''); }
  else if ((m = cut(/(\d{1,2})\s*(?:s[ée]ries?)?\s*(?:x|×|\*|de|com)?\s*(?:até\s+(?:a\s+)?)?(falha|m[áa]x(?:imo)?)(?!\p{L})/iu))) { sets = count(m[1]); reps = /^f/i.test(m[2]) ? 'até a falha' : 'máximo'; }
  else if ((m = cut(/(\d+)\s*(min(?:utos?)?|seg(?:undos?)?|s)(?!\p{L})/iu))) { sets = 1; reps = m[1] + (/^m/i.test(m[2]) ? ' min' : ' s'); rest = 0; }
  else { const a = cut(/(\d{1,2})\s*s[ée]ries?(?!\p{L})/iu) || cut(/s[ée]ries?\s*:\s*(\d{1,2})/iu), b = cut(/(\d+(?:\s*(?:a|-|–|\/|até)\s*\d+)*)\s*(?:repeti[çc][õo]es|reps?\.?)(?!\p{L})/iu) || cut(/(?:repeti[çc][õo]es|reps?\.?)\s*:\s*(\d+(?:\s*(?:a|-|–|\/|até)\s*\d+)*)/iu); if (a) sets = count(a[1]); else guess = !!b; if (b) reps = span(b[1]); m = a || b; }
  const t = s.replace(/\(\s*\)/g, ' ').replace(/\s+/g, ' ').replace(/^[\s:;,.|–-]+|[\s:;,.|(–-]+$/g, '').slice(0, 80); return { ex: { id: uid(), t, sets, reps, kg, rest, note }, found: !!m, guess: guess || !m };
}
export const readings = text => text.split('\n').map(s => s.trim()).filter(s => /\p{L}{3}/u.test(s)).slice(0, 40).map(reading).filter(r => r.ex.t && (r.found || r.ex.kg !== ''));
export const parse = text => readings(text).map(r => r.ex);

/* treino em andamento */
const fill = e => ({ id: e.id, t: e.t, reps: e.reps || '', rest: +e.rest || 0, note: e.note || '', sets: Array.from({ length: +e.sets || 1 }, (_, i) => ({ kg: e.kgs?.[i] ?? e.kgs?.at(-1) ?? e.kg ?? '', reps: e.reps || '', done: false })) });
export function start(id = '') {
  if (active()) return active().id; const w = id && get(id), s = uid();
  store.edit('gyms/' + s, { w: id, t: w ? w.t : 'Treino livre', date: today(), at: Date.now(), end: 0, min: 0, note: '', gone: false, ex: (w?.ex || []).map(fill) }); return s;
}
export function change(id, fn) { const s = store.get('gyms/' + id); if (!s) return; const ex = structuredClone(s.ex); store.edit('gyms/' + id, { ex: fn(ex) || ex }); }
export const addEx = (id, e) => change(id, ex => { ex.push(fill(e)); });
export function spent(s, now = Date.now()) { // minutos; se ela esqueceu aberto, conta até a última série
  const last = Math.max(0, ...s.ex.flatMap(e => e.sets.map(x => x.done ? x.at || 0 : 0))), to = last && now - last > 20 * 60000 ? last : now; return Math.max(1, Math.round((to - s.at) / 60000));
}
export const nextUp = (s, from) => { const i = Math.max(0, s.ex.findIndex(e => e.id === from)); return [...s.ex.slice(i), ...s.ex.slice(0, i)].find(e => !exDone(e)); };

/* histórico */
const key = t => plain(t).trim();
const best = e => { const k = e.sets.filter(x => x.done && x.kg !== '' && x.kg != null).map(x => +x.kg); return k.length ? Math.max(...k) : null; };
export const history = t => sessions().map(s => { const e = s.ex.find(x => key(x.t) === key(t) && x.sets.some(y => y.done)); return e && { s, e, kg: best(e), sets: e.sets.filter(y => y.done) }; }).filter(Boolean); // mais novo primeiro
export const known = () => { const m = new Map(); for (const s of sessions()) for (const e of s.ex) if (e.sets.some(x => x.done) && !m.has(key(e.t))) m.set(key(e.t), e.t); return [...m.values()].sort((a, b) => a.localeCompare(b, 'pt-BR')); };
export const allNames = () => { const m = new Map(); for (const t of [...fichas().flatMap(w => (w.ex || []).map(e => e.t)), ...known(), ...NAMES]) if (!m.has(key(t))) m.set(key(t), t); return [...m.values()]; };

/* terminar, corrigir e excluir */
const unlink = (d, id) => { const m = B.rec(d).moves || []; if (m.some(x => x.gym === id)) B.save(d, { moves: m.filter(x => x.gym !== id) }); };
const link = (id, s) => { unlink(s.date, id); return B.save(s.date, { moves: [...(B.rec(s.date).moves || []), { t: s.w ? 'Academia: ' + s.t : 'Academia', min: s.min, gym: id }] }, 'exercicio'); };
export function finish(id, { min, note }) { // devolve o hábito marcado e os exercícios em que a carga subiu
  const s = store.get('gyms/' + id), up = [], w = store.get('workouts/' + s.w);
  for (const e of s.ex) { const now = best(e), old = Math.max(...history(e.t).map(h => h.kg ?? -1), -1); if (now !== null && old >= 0 && now > old) up.push({ t: e.t, from: old, to: now }); }
  if (w && !w.gone) setEx(s.w, ex => { for (const e of ex) { const d = s.ex.find(x => x.id === e.id), done = d?.sets.filter(x => x.done) || []; if (!done.length) continue; e.rest = d.rest; if (best(d) !== null) { e.kg = best(d); e.kgs = done.map(x => x.kg); } } });
  const p = { end: Date.now(), min, note }; store.edit('gyms/' + id, p); return { up, habit: link(id, { ...s, ...p }) };
}
export function correct(id, p) { const s = store.get('gyms/' + id); unlink(s.date, id); store.edit('gyms/' + id, p); link(id, { ...s, ...p }); }
export function remove(id, gone = true) { const s = store.get('gyms/' + id); store.edit('gyms/' + id, { gone }); if (s.end) gone ? unlink(s.date, id) : link(id, s); }

export function search(q) {
  const w = plain(q).split(/\s+/).filter(Boolean), out = []; if (!w.length) return out; const hit = (...s) => { const x = plain(s.filter(Boolean).join(' ')); return w.every(k => x.includes(k)); };
  for (const f of fichas()) { if (hit(f.t, f.note)) out.push({ type: 'go', id: 'academia/fichas/' + f.id, t: f.t, kind: 'Ficha de treino' }); for (const e of f.ex || []) if (hit(e.t)) out.push({ type: 'go', id: 'academia/fichas/' + f.id, t: e.t, kind: 'Exercício de ' + f.t }); }
  return out;
}
