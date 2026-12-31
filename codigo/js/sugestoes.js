/* Sugestões para começar: hábitos e estudos. São exemplos: este arquivo é público, então nunca coloque aqui horários ou dados de verdade. */
import { CLIENTES } from './config.js';
const W = [1, 2, 3, 4, 5], ALL = [0, 1, 2, 3, 4, 5, 6];
const PESSOAL = [
  ['ingles', { t: 'Estudar inglês', days: W, time: '08:00', dur: 40, mini: '5 min de inglês', icon: 'h_fala', color: '#4a6bc0' }],
  ['leitura', { t: 'Ler no Kindle', days: W, time: '12:30', dur: 20, mini: 'Ler 1 página', icon: 'h_livro', color: '#8257b8' }],
  ['casa', { t: 'Cuidar da casa ou de uma pendência', days: W, time: '19:30', dur: 20, mini: 'Arrumar uma coisa só', icon: 'h_casa', color: '#b5562b' }],
  ['academia', { t: 'Academia', days: [1, 3, 5], time: '18:00', dur: 60, mini: 'Caminhar 10 min', icon: 'h_peso', color: '#b8407a' }],
  ['acordar', { t: 'Acordar', days: W, time: '07:00', check: false, icon: 'h_relogio' }],
  ['trabalho', { t: 'Trabalho', days: W, time: '09:00', dur: 480, check: false, icon: 'h_relogio' }],
  ['almoco', { t: 'Almoço e descanso', days: W, time: '12:00', dur: 60, check: false, icon: 'h_relogio' }],
  ['dormir', { t: 'Dormir', days: W, time: '23:00', check: false, icon: 'h_lua' }],
  ['agua', { t: 'Beber água', days: ALL, mini: 'Um copo', icon: 'h_agua', color: '#2c7f8f', extra: true }],
  ['comer', { t: 'Me alimentar bem', days: ALL, mini: 'Uma refeição caprichada', icon: 'h_prato', color: '#3f7d4e', extra: true }],
  ['sono', { t: 'Dormir bem', days: ALL, mini: 'Deitar 15 min mais cedo', icon: 'h_lua', color: '#8257b8', extra: true }],
  ['cuidar', { t: 'Cuidar de mim', days: [3, 0], mini: '5 min só para mim', icon: 'h_coracao', color: '#b8407a', extra: true }],
  ['gastar', { t: 'Evitar gasto desnecessário', days: ALL, mini: 'Esperar um dia antes de comprar', icon: 'h_moeda', color: '#8a6d1d', extra: true }],
];
/* Edição de clientes: ideias gerais, que servem para qualquer pessoa. */
const GERAL = [
  ['agua', { t: 'Beber água', days: ALL, mini: 'Um copo', icon: 'h_agua', color: '#2c7f8f' }],
  ['exercicio', { t: 'Fazer exercício', days: [1, 3, 5], time: '18:00', dur: 30, mini: 'Caminhar 10 min', icon: 'h_peso', color: '#b8407a' }],
  ['leitura', { t: 'Ler', days: ALL, time: '21:00', dur: 15, mini: 'Ler 1 página', icon: 'h_livro', color: '#8257b8' }],
  ['estudar', { t: 'Estudar', days: W, time: '19:00', dur: 30, mini: 'Estudar 5 min', icon: 'h_livro', color: '#4a6bc0' }],
  ['casa', { t: 'Organizar a casa', days: W, time: '19:30', dur: 20, mini: 'Arrumar uma coisa só', icon: 'h_casa', color: '#b5562b' }],
  ...PESSOAL.filter(([id, h]) => h.check === false || h.extra && id !== 'agua'),
];
export const SUGGEST = CLIENTES ? GERAL : PESSOAL;
export const ESTUDOS = { ingles: { name: 'Inglês', kind: 'curso', c: '#4a6bc0', week: 200, days: W, time: '08:00', dur: 40, remind: '', note: '' }, leitura: { name: 'Leitura', kind: 'leitura', c: '#8257b8', week: 100, days: W, time: '12:30', dur: 20, remind: '', note: 'No Kindle' } };
