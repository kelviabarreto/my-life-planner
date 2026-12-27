// Áreas que já funcionam, na ordem padrão. O menu mostra só o que está aqui.
import { prefs } from './theme.js';
export const NAMES = { inicio: 'Início', habitos: 'Hábitos', calendario: 'Calendário', tarefas: 'Tarefas', metas: 'Metas', financas: 'Finanças', estudos: 'Estudos', diario: 'Diário', academia: 'Academia', bem: 'Bem-estar', listas: 'Listas', quadros: 'Quadro dos sonhos', caneta: 'Caneta', personalizar: 'Personalizar', ajustes: 'Conta' };
export const order = () => { const o = (prefs().order || []).filter(a => a in NAMES); Object.keys(NAMES).forEach((a, i) => { if (!o.includes(a)) o.splice(i, 0, a); }); return o; }; // área nova entra na posição padrão
