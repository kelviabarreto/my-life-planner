// Temas, cores e fontes. Um tema tem sete cores; o resto é calculado a partir delas.
import * as store from './store.js';
import { ART } from './arte.js';
import { bars as systemBars } from './platform.js';
import { CLIENTES } from './config.js';
export const COLORS = { bg: 'Fundo', ink: 'Texto', title: 'Títulos', box: 'Caixas', accent: 'Destaque', day: 'Cartão do dia', soft: 'Notas e abas' };
// O campo art (opcional) escolhe os desenhos do tema em js/arte.js.
const t = (name, dark, ...c) => ({ name, dark, colors: Object.fromEntries(Object.keys(COLORS).map((k, i) => [k, c[i]])) });
export const PRESETS = {
  vinho: t('Vinho e rosa', false, '#fff7fa', '#35101f', '#4a0a22', '#ffffff', '#8c1f45', '#4a0a22', '#f6cfdd'),
  caderno: t('Caderno rosé', false, '#ffffff', '#3d3440', '#6b3a62', '#ffffff', '#8f4c84', '#dba9d1', '#f1dfee'),
  lavanda: t('Lavanda', false, '#f7f4ff', '#2c2546', '#46338a', '#ffffff', '#6044b0', '#46338a', '#ddd3f8'),
  ceu: t('Céu de verão', false, '#f3fafc', '#14313d', '#0d4a60', '#ffffff', '#0f6683', '#a9d5e2', '#d3ebf2'),
  jardim: t('Jardim', false, '#f8fbf3', '#22301f', '#2d4a2a', '#ffffff', '#3f6b39', '#2d4a2a', '#f3cfd6'),
  pessego: t('Pêssego', false, '#fff6f0', '#442318', '#8a2f1c', '#ffffff', '#a83c22', '#f7b79b', '#fbd9c9'),
  bebe: t('Rosa bebê', false, '#fff8fa', '#4a2835', '#8a3f5c', '#ffffff', '#ad3f69', '#fbcbd9', '#fde3eb'),
  abelhas: { ...t('Abelhinhas', false, '#ffffff', '#3a2c0e', '#5c4308', '#ffffff', '#875d00', '#ffd84d', '#fff0b3'), art: 'abelhas' },
  flores: { ...t('Rosa florido', false, '#fff2f6', '#42162a', '#9c2458', '#ffffff', '#b32860', '#c4336f', '#ffcfde'), art: 'flores' },
  azul: t('Azul e dourado', true, '#14203f', '#f3eedf', '#f0dca8', '#1c2b52', '#d9b566', '#22335f', '#2f4275'),
  noite: t('Vinho à noite', true, '#210811', '#fbe6ee', '#f6b9cd', '#320f1c', '#ee9db9', '#5b1530', '#4b1a2c'),
  ouro: t('Preto e dourado', true, '#0c0b09', '#f5ecd7', '#ecca6c', '#1a1713', '#dcb552', '#d8b04a', '#3b3016'),
  grafite: t('Grafite', true, '#1c1b20', '#efecf3', '#ffffff', '#29282f', '#d5a6e6', '#37343f', '#44404e'),
};
export const FONTS = {
  title: { 'Bodoni Moda': 'Elegante', 'Playfair Display': 'Clássica', 'Cormorant Garamond': 'Delicada', 'Quicksand': 'Moderna', 'Dancing Script': 'Manuscrita', 'Figtree': 'Simples' },
  text: { 'Figtree': 'Simples', 'Nunito': 'Arredondada', 'Lora': 'Tradicional', 'Quicksand': 'Delicada', 'Patrick Hand': 'Manuscrita' },
  hand: { 'Caveat': 'Solta', 'Dancing Script': 'Cursiva', 'Patrick Hand': 'Caprichada', 'Sacramento': 'Fina' },
  extra: { 'Great Vibes': 'Convite', 'Parisienne': 'Romântica', 'Satisfy': 'Pincel', 'Amatic SC': 'Divertida', 'Josefin Sans': 'Moderna fina', 'DM Serif Display': 'Marcante', 'Allura': 'Assinatura', 'Pinyon Script': 'Clássica', 'Kaushan Script': 'Pincel forte' }, // só nos textos das páginas e quadros
};
const DEFAULT = { mode: 'claro', light: 'vinho', dark: 'azul', fTitle: 'Bodoni Moda', fText: 'Figtree', fHand: 'Caveat', size: 16 };
export const prefs = () => ({ ...DEFAULT, ...store.get('config/prefs') });
export const setPrefs = p => store.edit('config/prefs', p);
export const themeOf = id => PRESETS[id] || store.get('themes/' + id) || PRESETS.vinho;
export const isDark = p => p.mode === 'escuro' || (p.mode === 'auto' && (document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches));
export const current = () => { const p = prefs(), id = isDark(p) ? p.dark : p.light; return { id, ...themeOf(id) }; };

const lum = h => { const v = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const on = h => contrast(h, '#ffffff') >= contrast(h, '#24101a') ? '#ffffff' : '#24101a';
const valid = c => /^#[0-9a-f]{6}$/i.test(c || '');
const loaded = new Set(['Bodoni Moda', 'Figtree', 'Caveat']);
export function loadFont(f) {
  if (loaded.has(f) || !Object.values(FONTS).some(g => f in g)) return; loaded.add(f);
  const l = document.createElement('link'); l.rel = 'stylesheet'; const w = ['Patrick Hand', 'Sacramento', 'Great Vibes', 'Parisienne', 'Satisfy', 'Amatic SC', 'DM Serif Display', 'Allura', 'Pinyon Script', 'Kaushan Script'].includes(f) ? '' : ':wght@400;500;600;700';
  l.href = 'https://fonts.googleapis.com/css2?family=' + f.replaceAll(' ', '+') + w + '&display=swap'; document.head.append(l);
}
export function paint() {
  const p = prefs(), th = current(), r = document.documentElement.style, vars = {};
  for (const k in COLORS) vars['--' + k] = valid(th.colors?.[k]) ? th.colors[k] : PRESETS.vinho.colors[k];
  vars['--on-day'] = on(vars['--day']); vars['--on-accent'] = on(vars['--accent']); vars['--on-soft'] = on(vars['--soft']);
  const fam = (f, g, back) => { const n = f in FONTS[g] ? f : Object.keys(FONTS[g])[0]; loadFont(n); return `"${n}",${back}`; };
  vars['--f-title'] = fam(p.fTitle, 'title', 'Georgia,serif'); vars['--f-text'] = fam(p.fText, 'text', 'system-ui,sans-serif'); vars['--f-hand'] = fam(p.fHand, 'hand', 'cursive');
  const art = ART[th.art] || {}; for (const k of ['fundo', 'jardim', 'cartao']) vars['--art-' + k] = art[k] ? `url("${art[k]}")` : 'none';
  document.documentElement.toggleAttribute('data-arte', !!art.fundo);
  vars['--size'] = Math.min(22, Math.max(14, +p.size || 16)) + 'px'; vars['color-scheme'] = th.dark ? 'dark' : 'light';
  for (const k in vars) r.setProperty(k, vars[k]);
  try { localStorage.setItem('mlp-tema', JSON.stringify(vars)); } catch {}
  if (CLIENTES) document.querySelector('meta[name=theme-color]')?.setAttribute('content', vars['--bg']); // barra do relógio do aplicativo web
  bars();
}
/* Relógio, bateria e botões do Android: claros ou escuros conforme a cor que está atrás deles, e não conforme o modo do aparelho. */
export function bars() {
  const s = getComputedStyle(document.documentElement), tone = k => { const c = s.getPropertyValue(k).trim(); return valid(c) && on(c) === '#ffffff' ? 'DARK' : 'LIGHT'; };
  systemBars(tone('--bg'), tone(innerWidth <= 700 ? '--box' : '--bg'));
}
// Pinta com o último tema deste aparelho enquanto os dados carregam.
export function paintLast() { try { const v = JSON.parse(localStorage.getItem('mlp-tema')); for (const k in v) document.documentElement.style.setProperty(k, v[k]); } catch {} bars(); }
