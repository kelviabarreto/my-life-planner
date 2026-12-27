/* Qual ícone o aplicativo usa: o do tema ou um fixo, escolhido em Personalizar (prefs.icon).
   No Android, os ícones já vão prontos dentro do APK (5 em diante) e IconePlugin.java faz a troca quando o planner sai da tela. Os desenhos ficam em icone-desenho.js. */
import { PRESETS, prefs, themeOf } from './theme.js';
import { ICONS, picture } from './icone-desenho.js';
import { native } from './platform.js';

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const far = (a, b) => ['bg', 'accent', 'day', 'soft'].reduce((n, k) => { const x = rgb(a[k] || '#ffffff'), y = rgb(b[k]); return n + x.reduce((m, v, i) => m + (v - y[i]) ** 2, 0); }, 0);
/* Tema com cores próprias usa o ícone do tema pronto mais parecido. */
export function iconFor(id, th = themeOf(id)) {
  if (ICONS.includes(id)) return id; if (ICONS.includes(th.art)) return th.art;
  return ICONS.filter(k => !!PRESETS[k].dark === !!th.dark).sort((a, b) => far(th.colors || {}, PRESETS[a].colors) - far(th.colors || {}, PRESETS[b].colors))[0];
}
/* prefs.icon vazio: acompanha o tema. Com "Seguir o aparelho" vale o tema claro, para o ícone não trocar toda manhã e toda noite. */
export const fixed = () => ICONS.includes(prefs().icon);
export const chosen = () => { const p = prefs(); return fixed() ? p.icon : iconFor(p.mode === 'escuro' ? p.dark : p.light); };
const plugin = () => native && window.Capacitor.isPluginAvailable?.('Icone') ? window.Capacitor.Plugins.Icone : null;
export const place = () => !native ? 'web' : plugin() ? 'novo' : 'antigo';
export function apply() {
  const id = chosen(), tab = document.querySelector('link[rel=icon]');
  if (!native && tab && tab.dataset.i !== id) { tab.dataset.i = id; tab.type = 'image/svg+xml'; tab.href = picture(id); }
  plugin()?.set({ name: id }).catch(() => {});
}
