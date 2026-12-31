// Funções pequenas usadas por todas as áreas.
export const $ = id => document.getElementById(id);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const DAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const cap = s => s[0].toUpperCase() + s.slice(1);

// Datas são sempre texto AAAA-MM-DD no horário local (nunca UTC).
export const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const date = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const today = () => iso(new Date());
export const plus = (s, n) => { const d = date(s); d.setDate(d.getDate() + n); return iso(d); };
export const monday = s => plus(s, -((date(s).getDay() + 6) % 7));

export const P = {
  financas: 'M4 7.500h14.500V19H4zM4 7.500l11.500-3.500v3.500M18.500 11.500H21V15h-2.500a1.750 1.750 0 010-3.500z', f_outros: 'M4 4h8l8.500 8.500-7.500 7.500L4.500 12zM8.500 8.500v.01', f_raio: 'M13 3L5.500 13.500H11L10 21l8-11h-5.500z', f_repete: 'M5 11a7 7 0 0112-4l2 2M19 4.500V9h-4.500M19 13a7 7 0 01-12 4l-2-2M5 19.500V15h4.500', f_cartao: 'M3.500 6h17v12.500h-17zM3.500 10h17M7 15h4', f_olho: 'M2.500 12c5-8 14-8 19 0-5 8-14 8-19 0zM12 9.500a2.500 2.500 0 100 5 2.500 2.500 0 000-5z', f_fechado: 'M2.500 10c5 6.500 14 6.500 19 0M6 14l-1.500 2.500M12 15v3M18 14l1.500 2.500', f_cofre: 'M4 5h16v13H4zM6.500 18v2.500M17.500 18v2.500M12 8.500a3 3 0 100 6 3 3 0 000-6zM12 8.500V7M12 16v-1.500M15 11.500h1.500M7.500 11.500H9',
  quadros: 'M4 4h7v9H4zM13.500 4H20v6h-6.500zM13.500 12.500H20V20h-6.500zM4 15.500h7V20H4z', a_texto: 'M5 7V5h14v2M12 5v14M9 19h6', a_nota: 'M4 4h16v10l-6 6H4zM14 20v-6h6', a_foto: 'M4 7h3l2-3h6l2 3h3v12H4zM12 9.500a3.500 3.500 0 100 7 3.500 3.500 0 000-7z', a_fita: 'M3 15L15 3l6 6L9 21zM8 10l6 6M11 7l6 6', a_moldura: 'M3 4h18v16H3zM7 8h10v8H7z', a_emoji: 'M12 3a9 9 0 100 18 9 9 0 000-18zM8.500 14a4 4 0 007 0M9 9.500v.5M15 9.500v.5', a_adesivo: 'M12 20S4 15 4 9.500A4 4 0 0112 8a4 4 0 018 1.500C20 15 12 20 12 20z', decorar: 'M10 4c.6 4 2 5.400 6 6-4 .6-5.400 2-6 6-.6-4-2-5.400-6-6 4-.6 5.400-2 6-6zM17.500 14c.3 2 1 2.700 3 3-2 .3-2.700 1-3 3-.3-2-1-2.700-3-3 2-.3 2.700-1 3-3z', girar: 'M19 12a7 7 0 11-2-5M19 4v4h-4', esticar: 'M8 16L16 8M10.500 8H16v5.500M13.500 16H8v-5.500',
  i_seta: 'M4 12h15M13 6l6 6-6 6', i_mercado: 'M3 5h3l2.500 10h9L20 8H7M10 19v.01M16.500 19v.01', i_fone: 'M6 3.500l3.500 1 1 4-2 1.500c1 2.500 3 4.500 5.500 5.500l1.500-2 4 1 1 3.500c-1 2-3 2.500-5 2-6-1.500-10-5.500-11.500-11.500-.5-2 0-4 2-5z', i_presente: 'M4 9h16v4H4zM5.500 13v7.500h13V13M12 9v11.500M12 9C9 3 4.500 5 7 9M12 9c3-6 7.500-4 5 0', i_aviao: 'M21 4L3 11l6 3 3 6zM9 14l5-5', i_remedio: 'M5 12l7-7a4.500 4.500 0 016.500 6.500l-7 7A4.500 4.500 0 015 12zM8.500 8.500l6.500 6.500', i_carro: 'M4 12l2-6h12l2 6v6H4zM4 12h16M7.500 15v.01M16.500 15v.01M6 18v2M18 18v2', i_carta: 'M3.500 6h17v12h-17zM3.500 7l8.500 6.500L20.500 7', i_alerta: 'M12 4l9 16H3zM12 10v5M12 17.500v.01', i_camera: 'M4 8h4l1.500-3h5L16 8h4v11H4zM12 10a3.500 3.500 0 100 7 3.500 3.500 0 000-7z', i_musica: 'M9 18V6l10-2v12M9 18a2.500 2.500 0 11-5 0 2.500 2.500 0 015 0zM19 16a2.500 2.500 0 11-5 0 2.500 2.500 0 015 0z', i_flor: 'M12 9.500a2.500 2.500 0 100 5 2.500 2.500 0 000-5zM12 9.500C8 5 10 3 12 3s4 2 0 6.500zM12 14.500c-4 4.500-2 6.500 0 6.500s4-2 0-6.500zM9.500 12C5 8 3 10 3 12s2 4 6.500 0zM14.500 12c4.500-4 6.500-2 6.500 0s-2 4-6.500 0z',
  metas: 'M6 21V4M6 5h11l-2.500 4L17 13H6', estudos: 'M12 6L2.500 10.500 12 15l9.500-4.500zM6.500 12.500V17c3 2.500 8 2.500 11 0v-4.500M21.500 10.500V16', diario: 'M6 3.500h12v17H6zM9.500 3.500v17M12.500 8h3M12.500 11.500h3', bem: 'M12 21c0-5 0-8 0-9M12 13C6 13 4 9 4 5c5 0 8 3 8 8zM12 16c0-5 3-7 8-7 0 5-3 7-8 7z',
  academia: 'M7 6v12M17 6v12M4 9v6M20 9v6M7 12h10',
  inicio: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  caneta: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4',
  marca: 'M8 15l8-11 4 3-8 11zM8 15l-2 4 6-1M4 21.500h9', borracha: 'M9 20h11M4.500 14.500l9-10 6.500 5.500-8.500 10H9z', selecionar: 'M12 4.500c5 0 8.500 2 8.500 5s-3.500 5-8.500 5-8.500-2-8.500-5 3.500-5 8.500-5zM7.500 13.800c-2.500 1-2 3 0 3.200s2 2.500 0 4', folhas: 'M8 3.500h8l4 4V17H8zM16 3.500v4h4M4 7.500v13h12',
  controles: 'M4 7h8M16 7h4M4 17h4M12 17h8M14 9a2 2 0 100-4 2 2 0 000 4zM10 19a2 2 0 100-4 2 2 0 000 4z',
  personalizar: 'M12 3a9 9 0 100 18c2 0 2-1.500 1.300-2.500C12.500 17 13.500 15.500 15 15.500h2.500A3.500 3.500 0 0021 12c0-5-4-9-9-9zM8 9.500v.01M12 7v.01M16 9.500v.01M7.500 14v.01',
  calendario: 'M4 6h16v14H4zM4 10.500h16M8 3.500V8M16 3.500V8', tarefas: 'M4 7l2 2 3-4M4 16l2 2 3-4M12 7h8M12 16h8', listas: 'M8 6h12M8 12h12M8 18h12M4 6v.01M4 12v.01M4 18v.01',
  habitos: 'M4 12a8 8 0 108-8M4 12a8 8 0 014-6.900M8.500 12l2.500 2.500 4.500-5',
  h_estrela: 'M12 3.500l2.600 5.500 6 .800-4.400 4.200 1.100 6L12 17.100 6.700 20l1.100-6L3.400 9.800l6-.800z', h_fala: 'M4 5h16v11h-9l-4 4v-4H4zM8 9h8M8 12h5', h_livro: 'M12 6c-2-1.500-5-2-8-2v14c3 0 6 .500 8 2 2-1.500 5-2 8-2V4c-3 0-6 .500-8 2zM12 6v14', h_peso: 'M7 6v12M17 6v12M4 9v6M20 9v6M7 12h10',
  h_casa: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', h_agua: 'M12 3.500c4 5 6 7.500 6 10.500a6 6 0 01-12 0c0-3 2-5.500 6-10.500z', h_prato: 'M7 3v7a2.500 2.500 0 01-5 0V3M4.500 12.500V21M20 21V3c-3 1-4.500 4-4.500 8.500H20', h_lua: 'M19.500 14.500A8.500 8.500 0 019.500 4.500a8.500 8.500 0 1010 10z', h_coracao: 'M12 20C5 15 3 11.500 3 8.500A4.500 4.500 0 0112 7a4.500 4.500 0 019 1.500c0 3-2 6.500-9 11.500z', h_moeda: 'M12 3.500a8.500 8.500 0 100 17 8.500 8.500 0 000-17zM14.500 9.500c-.500-1-1.500-1.300-2.500-1.300-1.500 0-2.500.700-2.500 1.900 0 2.700 5.200 1.200 5.200 3.900 0 1.200-1.200 1.900-2.700 1.900-1.200 0-2.300-.500-2.700-1.500M12 6.500v11', h_relogio: 'M12 3.500a8.500 8.500 0 100 17 8.500 8.500 0 000-17zM12 7.500V12l3 2',
  cadeado: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 017 0v3M12 14.500v2', plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', star: 'M12 3.500l2.600 5.500 6 .800-4.400 4.200 1.100 6L12 17.100 6.700 20l1.100-6L3.400 9.800l6-.800z', busca: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l4.500 4.500', mais: 'M5 12v.01M12 12v.01M19 12v.01',
  ajustes: 'M4 7h16v12H4zM4 7l3-3h10l3 3M12 10v6M9.500 13.500L12 16l2.500-2.500',
  check: 'M5 13l5 5 9-11', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', up: 'M5 15l7-7 7 7', down: 'M5 9l7 7 7-7',
  undo: 'M8 5L4 9l4 4M4 9h10a6 6 0 010 12h-3', redo: 'M16 5l4 4-4 4M20 9H10a6 6 0 000 12h3',
};
export const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;

/* Isolamento: um erro em uma parte não pode derrubar as outras. O erro continua aparecendo para os testes e no console. */
export function guard(fn, other) { try { return fn(); } catch (e) { reportError(e); return other; } }

let timer = 0, undo = null;
export function toast(text, onUndo, label = 'Desfazer') {
  const el = $('toast'); clearTimeout(timer); undo = onUndo || null;
  el.firstChild.textContent = text; el.lastChild.hidden = !onUndo; el.lastChild.textContent = label; el.hidden = false;
  el.lastChild.onclick = () => { el.hidden = true; undo?.(); };
  timer = setTimeout(() => { el.hidden = true; }, 7000);
}
