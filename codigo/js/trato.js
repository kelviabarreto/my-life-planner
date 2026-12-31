/* Como o planner fala com a pessoa. config/prefs.trato: 'f' (feminino), 'm' (masculino) ou 'n' (sem gênero). Enquanto não há escolha, vale 'n'.
   Os sentimentos do Diário ficam salvos sempre com a mesma chave, no feminino, para nada se perder ao trocar; aqui só muda o que aparece. */
import { $, esc } from './util.js';
import { prefs, setPrefs } from './theme.js';
import * as store from './store.js';
import { show, close, head } from './formularios.js';

const WORDS = { // chave: [masculino, sem gênero]
  Alegre: ['Alegre', 'Alegria'], Grata: ['Grato', 'Gratidão'], Calma: ['Calmo', 'Calma'], Animada: ['Animado', 'Ânimo'], Orgulhosa: ['Orgulhoso', 'Orgulho'], Confiante: ['Confiante', 'Confiança'], Amada: ['Amado', 'Amor'], Cansada: ['Cansado', 'Cansaço'], 'Com sono': ['Com sono', 'Sono'],
  Ansiosa: ['Ansioso', 'Ansiedade'], Triste: ['Triste', 'Tristeza'], Irritada: ['Irritado', 'Irritação'], Sobrecarregada: ['Sobrecarregado', 'Sobrecarga'], Sozinha: ['Sozinho', 'Solidão'],
};
export const FEEL = Object.keys(WORDS);
export const OPTIONS = { f: ['No feminino', 'Grata, animada, orgulhosa'], m: ['No masculino', 'Grato, animado, orgulhoso'], n: ['Sem gênero', 'Gratidão, ânimo, orgulho'] };
export const now = () => prefs().trato in OPTIONS ? prefs().trato : 'n';
export const feel = k => WORDS[k] ? { f: k, m: WORDS[k][0], n: WORDS[k][1] }[now()] : k;
export const words = k => [k, ...(WORDS[k] || [])]; // para a busca achar de qualquer jeito
export const pick = v => `<div class="trato" role="radiogroup" aria-label="Como o planner fala com você">${Object.entries(OPTIONS).map(([k, [t, x]]) => `<label><input type="radio" name="trato" value="${k}" ${k === v ? 'checked' : ''}><span><b>${t}</b><small>${x}</small></span></label>`).join('')}</div>`;

/* Pergunta uma vez, logo depois de entrar, em contas novas e antigas. Espera se outra janela estiver aberta. */
export function ask() {
  const dlg = $('dlg'); if (prefs().trato in OPTIONS || store.frozen()) return;
  if (dlg.open) return dlg.addEventListener('close', () => setTimeout(ask, 300), { once: true });
  let done = false; const name = prefs().name || '';
  show(`<form class="edit" novalidate id="tform">${head('Como prefere que eu fale com você?')}<p class="mute">Vale para os sentimentos do Diário. Dá para mudar quando quiser em Personalizar.</p>${pick('')}${name ? '' : '<label>Seu nome (opcional)<input data-l="nome" name="n" maxlength="40" autocomplete="off" placeholder="Para o planner cumprimentar você"></label>'}<p id="fmsg" role="alert"></p><div class="row between foot"><button type="button" id="tno">Agora não</button><button class="main">Continuar</button></div></form>`, () => {
    const f = $('tform'), save = v => { done = true; const n = f.n?.value.trim(); setPrefs({ trato: v, ...(n && { name: n }) }); close(); };
    $('tno').onclick = () => save('n'); f.onsubmit = e => { e.preventDefault(); const v = f.querySelector('[name=trato]:checked')?.value; v ? save(v) : $('fmsg').textContent = 'Escolha uma das três opções ou toque em Agora não.'; };
    dlg.addEventListener('close', () => { if (!done && !(prefs().trato in OPTIONS)) setPrefs({ trato: 'n' }); }, { once: true });
  });
}
