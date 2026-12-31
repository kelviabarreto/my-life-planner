/* Desenho do ícone: um planner espiral nas cores de cada tema pronto. Sem depender do resto do planner, porque ferramentas/icones.mjs também usa.
   Tema pronto novo: incluir em LOOK, rodar icones.mjs, incluir o activity-alias no AndroidManifest.xml e o nome em IconePlugin.java. Até sair o APK, o aparelho fica com o ícone que tinha. */
const NOVO = false; // laço da marca, igual ao do topo. montar.mjs --clientes e icones-web.mjs trocam para true; o APK da Kelvia tem o antigo
const half = '<path d="M56 50C46 34 27 26 9 29Q7 29.5 7 32V72Q7 74.5 9.5 74C27 71 45 70 56 58Z"/>', lines = '<path d="M16 41C28 40 38 43 46 49M16 51.5C27 50.5 36 51.5 43 53.5M16 62C27 61 35 60 42 58.5"/>', pair = x => x + `<g transform="matrix(-1 0 0 1 120 0)">${x}</g>`;
const brand = (l, r, d) => `<g transform="translate(0 5.68) scale(.682) translate(-60 -66)"><g fill="${r}"><path d="M54 60L36 101L46.5 98.5L52 108L62 64Z"/><path d="M66 60L84 101L73.5 98.5L68 108L58 64Z"/></g><g fill="${l}">${pair(half)}</g><g fill="none" stroke="${d}" stroke-width="3" stroke-linecap="round">${pair(lines)}</g><rect x="50" y="42" width="20" height="25" rx="7" fill="${r}"/></g>`;
const bow = (l, m, d, n = [l, d, d]) => NOVO ? brand(...n) : `<path d="M-3 5C-8 16-15 25-22 33L-13 33L-10 40C-3 30 1 18 2 6Z" fill="${m}"/><path d="M3 5C8 16 15 25 22 33L13 33L10 40C3 30-1 18-2 6Z" fill="${m}"/><path d="M0 0C-9-15-27-22-35-16C-41-11-41 9-35 14C-27 19-9 12 0 0Z" fill="${l}"/><path d="M0 0C9-15 27-22 35-16C41-11 41 9 35 14C27 19 9 12 0 0Z" fill="${l}"/><path d="M-4 0C-13-7-24-10-31-7C-34-2-33 5-30 7C-22 8-12 6-4 0Z" fill="${d}"/><path d="M4 0C13-7 24-10 31-7C34-2 33 5 30 7C22 8 12 6 4 0Z" fill="${d}"/><rect x="-8" y="-9" width="16" height="18" rx="6" fill="${l}"/><path d="M-3-5V5M3-5V5" stroke="${d}" stroke-width="1.6" stroke-linecap="round"/>`;
const bee = '<g transform="translate(-1 9) rotate(-18) scale(1.5)"><ellipse cx="-4" cy="-13" rx="7" ry="10" fill="#fff" stroke="#c9a54e" stroke-width="1.5" transform="rotate(-20 -4 -13)"/><ellipse cx="8" cy="-13" rx="7" ry="10" fill="#fff" stroke="#c9a54e" stroke-width="1.5" transform="rotate(20 8 -13)"/><ellipse rx="19" ry="12" fill="#ffd84d" stroke="#5a3d1c" stroke-width="1.8"/><path d="M-6-11.4V11.4M3-11.8V11.8" stroke="#5a3d1c" stroke-width="5"/><circle cx="13" cy="-2" r="2" fill="#5a3d1c"/></g>';
const flower = (c, k) => [0, 72, 144, 216, 288].map(a => `<ellipse cy="-11" rx="8" ry="11" fill="${c}" transform="rotate(${a})"/>`).join('') + `<circle r="6.5" fill="${k}"/>`;
const flowers = `<g transform="translate(-8 -4) scale(1.4)">${flower('#fff5f8', '#f6c945')}</g><g transform="translate(21 27) scale(.9)">${flower('#fbd0dd', '#fff')}</g>`;
// fundo (de cima e de baixo), capa (clara e escura), espiral, enfeite, abinhas
const LOOK = {
  vinho: ['#fff3f7', '#f6cfdd', '#a83a62', '#7c1a3e', '#d9b07a', bow('#ffe9f0', '#f9cfdc', '#e08aa8', ['#fff4f8', '#f3a9c0', '#c98aa0']), ['#f7d9a8', '#f3a9c0', '#d9cdec']],
  caderno: ['#ffffff', '#f1dfee', '#dcaed3', '#bd7fb3', '#8f4c84', bow('#ffffff', '#f7e6f4', '#d29ac8'), ['#f7d9a8', '#cfe3d2', '#f5bfd0']],
  lavanda: ['#fbf9ff', '#ddd3f8', '#b8a6ee', '#8b73d6', '#d9b07a', bow('#ffffff', '#ece5ff', '#b3a0ea'), ['#f7d9a8', '#f5bfd0', '#cfe3d2']],
  ceu: ['#f8fdff', '#cde8f1', '#97cfe0', '#5aa6bf', '#ffffff', bow('#ffffff', '#e2f4f9', '#8cc6d8'), ['#fbe2a6', '#f5bfd0', '#d9cdec']],
  jardim: ['#fbfdf7', '#dcebcf', '#84b178', '#4f8048', '#d9b07a', bow('#fde9ed', '#f3cfd6', '#dd9dab'), ['#f7d9a8', '#f3cfd6', '#fff']],
  pessego: ['#fffaf6', '#fbd9c9', '#fabfa4', '#ee9069', '#ffffff', bow('#ffffff', '#ffeade', '#f0a17f'), ['#fbe2a6', '#cfe3d2', '#f5bfd0']],
  bebe: ['#fff7f9', '#fbdde6', '#f9c3d2', '#ee9db6', '#d9b07a', bow('#fff8fa', '#fde3ea', '#e99ab2'), ['#f7d9a8', '#cfe3d2', '#d9cdec']],
  abelhas: ['#fffdf3', '#fdeeb5', '#fde389', '#f6c945', '#8a6416', bee, ['#ffffff', '#f3d9a0', '#e8b04a']],
  flores: ['#fff1f5', '#f6b9cb', '#ee8fae', '#d9648b', '#ffffff', flowers, ['#cfe3d2', '#fbe2a6', '#ffffff']],
  azul: ['#2b3f77', '#14203f', '#4a63ad', '#2f4584', '#e3c274', bow('#f6e3b0', '#e3c274', '#b48d3c'), ['#d9b566', '#f0dca8', '#8fa3d9']],
  noite: ['#5a2036', '#210811', '#a23a62', '#6d1d3b', '#f6b9cd', bow('#fbd3e0', '#ee9db9', '#c0668a'), ['#ee9db9', '#f0d3a0', '#fbe6ee']],
  ouro: ['#2f2a25', '#0d0b0a', '#46403a', '#24201c', '#d9b45f', bow('#f0d48c', '#d9b45f', '#a57f34'), ['#d9b45f', '#8c7440', '#f0e2bd']],
  grafite: ['#45414f', '#1c1b20', '#6d6780', '#49445a', '#d5a6e6', bow('#efd9f7', '#d5a6e6', '#a273b5'), ['#d5a6e6', '#efecf3', '#a9c7d9']],
};
export const ICONS = Object.keys(LOOK);
const lin = (id, a, b, d) => `<linearGradient id="${id}" ${d}><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
/* O planner, em um quadro de 180 por 180. */
export function book(id) {
  const [, , c1, c2, ring, deco, marks] = LOOK[id];
  return `<defs>${lin('capa', c1, c2, 'x2="1" y2="1"')}</defs><rect x="46" y="38" width="98" height="116" rx="12" fill="#000" opacity=".1"/>${marks.map((m, i) => `<rect x="130" y="${50 + i * 24}" width="19" height="19" rx="5" fill="${m}"/>`).join('')}<rect x="46" y="34" width="94" height="114" rx="9" fill="#fffaf7"/><rect x="42" y="30" width="94" height="114" rx="11" fill="url(#capa)"/><rect x="60" y="38" width="68" height="98" rx="7" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.8" stroke-dasharray="4 4"/>${[46, 66.5, 87, 107.5, 128].map(y => `<circle cx="51" cy="${y}" r="3.6" fill="#000" opacity=".22"/><path d="M51 ${y}C48 ${y - 9} 32 ${y - 9} 32 ${y}C32 ${y + 5} 40 ${y + 5} 44 ${y + 3}" fill="none" stroke="${ring}" stroke-width="4.6" stroke-linecap="round"/>`).join('')}<g transform="translate(94 82) scale(.88)">${deco}</g>`;
}
export const ground = id => LOOK[id].slice(0, 2);
export const drawing = id => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180" width="180" height="180"><defs>${lin('fundo', ...ground(id), 'x2="0" y2="1"')}</defs><rect width="180" height="180" rx="42" fill="url(#fundo)"/>${book(id)}</svg>`;
export const picture = id => 'data:image/svg+xml,' + encodeURIComponent(drawing(id));
