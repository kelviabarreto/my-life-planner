/* Regras de saúde e autocuidado. Não mexe na tela.
   health/<data> {date, water: copos, bed, wake: horários do sono desta noite, rest: 1 a 5, moves: [{t, min}], note, self, c_<rotina>: [etapa feita?]}
   cares/<id>    {t, kind, steps: [nome], days: dias da semana (vazio = quando quiser), at, gone}
   config/bem    {cup: ml, water: copos por dia, sleep: horas}
   Bem-estar só escreve em health, cares e config/bem: não marca hábitos. moves (exercícios), move e links ficaram de versões até a 40: não aparecem aqui, mas continuam salvos (ver academia.js).
   Consultas são compromissos do Calendário (tipo consulta). O humor é escrito no Diário. */
import * as store from './store.js';
import { date, today, uid } from './util.js';
import { plain } from './dados.js';

export const KINDS = { pele: 'Pele', cabelo: 'Cabelo', corpo: 'Corpo', outro: 'Outro cuidado' };
const DEFAULTS = { cup: 250, water: 8, sleep: 7 };
export const cfg = () => ({ ...DEFAULTS, ...store.get('config/bem') });
export const setCfg = p => store.edit('config/bem', p);

let memo = {};
store.onChange(() => { memo = {}; });
const kept = (k, fn) => memo[k] ??= fn();
export const rec = d => store.get('health/' + d) || {};
export const save = (d, p) => store.edit('health/' + d, { date: d, ...p });
const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const slept = d => { const r = rec(d); return r.bed && r.wake ? (mins(r.wake) - mins(r.bed) + 1440) % 1440 : 0; };

export const cares = () => kept('cares', () => store.list('cares').filter(c => !c.gone && c.t).sort((a, b) => (a.at || 0) - (b.at || 0)));
export const stepsOf = c => c.steps?.length ? c.steps : [c.t];
export const ticks = (c, d) => { const v = rec(d)['c_' + c.id] || []; return stepsOf(c).map((t, i) => ({ t, done: !!v[i] })); };
export const careDone = (c, d) => ticks(c, d).every(x => x.done);
export const careWas = d => Object.entries(rec(d)).filter(([k, v]) => k.startsWith('c_') && v?.length && v.every(Boolean)).length; // rotinas completas no dia, mesmo que as etapas tenham mudado depois
export const caresOn = d => cares().filter(c => (c.days || []).includes(date(d).getDay()) || ticks(c, d).some(x => x.done));
export function tick(id, i, d) {
  const c = cares().find(x => x.id === id); if (!c) return null; const v = ticks(c, d).map(x => x.done); v[i] = !v[i];
  return save(d, { ['c_' + id]: v });
}
export const TEMPLATES = { manha: { t: 'Pele, de manhã', kind: 'pele', steps: ['Lavar o rosto', 'Hidratante', 'Protetor solar'], days: [0, 1, 2, 3, 4, 5, 6] }, noite: { t: 'Pele, à noite', kind: 'pele', steps: ['Lavar o rosto', 'Hidratante'], days: [0, 1, 2, 3, 4, 5, 6] }, cabelo: { t: 'Cabelo', kind: 'cabelo', steps: ['Lavar', 'Hidratar', 'Finalizar'], days: [3, 6] } };
export const addTemplate = k => { const id = uid(); store.edit('cares/' + id, { ...TEMPLATES[k], at: Date.now(), gone: false }); return id; };
export function search(q) {
  const w = plain(q).split(/\s+/).filter(Boolean), out = []; if (!w.length) return out; const hit = (...s) => { const x = plain(s.filter(Boolean).join(' ')); return w.every(k => x.includes(k)); };
  for (const c of cares()) if (hit(c.t, KINDS[c.kind], ...(c.steps || []))) out.push({ type: 'go', id: 'bem/cuidados', t: c.t, kind: 'Autocuidado' });
  for (const r of store.list('health')) { const s = [r.note, r.self]; if (hit(...s)) out.push({ type: 'go', id: 'bem/hoje/' + r.id, t: s.find(x => x && w.some(k => plain(x).includes(k))) || '', d: r.id, kind: 'Bem-estar' }); }
  return out;
}
