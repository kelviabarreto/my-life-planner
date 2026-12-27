// Áreas que já funcionam, na ordem padrão. O menu mostra só o que está aqui.
import { prefs } from './theme.js';
export const NAMES = { inicio: 'Início', habitos: 'Hábitos', calendario: 'Calendário', tarefas: 'Tarefas', metas: 'Metas', financas: 'Finanças', estudos: 'Estudos', diario: 'Diário', academia: 'Academia', bem: 'Bem-estar', listas: 'Listas', quadros: 'Quadro dos sonhos', caneta: 'Caneta', personalizar: 'Personalizar', ajustes: 'Conta' };
export const order = () => { const o = (prefs().order || []).filter(a => a in NAMES); Object.keys(NAMES).forEach((a, i) => { if (!o.includes(a)) o.splice(i, 0, a); }); return o; }; // área nova entra na posição padrão
/* Abas do menu. Uma aba pode juntar duas áreas, que continuam separadas por dentro: endereço (#listas), dados, decoração e letras não mudam.
   A aba fica no lugar da área dela que vier primeiro na ordem salva, e abre na última que foi usada neste aparelho. */
const PAIRS = { tarefas: ['tarefas', 'listas'], metas: ['metas', 'quadros'], diario: ['diario', 'bem'], ajustes: ['personalizar', 'ajustes'] }, KEY = 'mlp-abas';
let last = {}; try { last = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
export const tabOf = a => Object.keys(PAIRS).find(t => PAIRS[t].includes(a)) || a;
export const areasOf = t => PAIRS[t] || [t];
export const tabName = t => t === 'ajustes' ? 'Ajustes' : NAMES[t];
export const tabIcon = t => t === 'ajustes' ? 'controles' : t;
export const tabs = () => [...new Set(order().map(tabOf))];
export const opens = t => areasOf(t).includes(last[t]) ? last[t] : order().find(a => tabOf(a) === t);
export function used(a) { const t = tabOf(a); if (!PAIRS[t] || last[t] === a) return; last = { ...last, [t]: a }; try { localStorage.setItem(KEY, JSON.stringify(last)); } catch {} }
/* Ordem nova das abas, guardada como lista de áreas, que é o formato de sempre. */
export const toOrder = l => l.flatMap(t => order().filter(a => tabOf(a) === t));
