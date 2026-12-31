// Personalizar: temas prontos, cores próprias, favoritos, fontes, frases e ordem das áreas.
import * as TR from '../trato.js';
import { $, esc, icon, uid, toast } from '../util.js';
import * as store from '../store.js';
import { PRESETS, COLORS, FONTS, prefs, setPrefs, current, isDark, contrast, loadFont } from '../theme.js';
import { ART } from '../arte.js';
import * as icone from '../icone.js';
import { ICONS, picture } from '../icone-desenho.js';
import { heading } from '../ui.js';
import { CLIENTES } from '../config.js';
import { tabs, tabName, tabIcon, toOrder } from '../registry.js';
let root = null;
const ICO = { novo: 'O ícone troca alguns segundos depois que você sai do planner. Em alguns aparelhos, o atalho some da tela inicial na troca: abra a lista de aplicativos e coloque de novo.', antigo: 'Para o ícone mudar neste aparelho, instale o aplicativo novo. O resto do planner continua igual.', web: CLIENTES ? 'Muda o desenho na aba do navegador. O ícone do planner instalado continua o mesmo.' : 'Muda no celular e no tablet, com o aplicativo novo instalado. No computador, muda só o desenho na aba do navegador.' };
const mine = () => store.list('themes').filter(t => !t.gone);
const card = (id, t, on) => { const c = t.colors; return `<button type="button" class="theme" data-t="${esc(id)}" aria-pressed="${on}"><span style="background-color:${c.day};color:${contrast(c.day, '#ffffff') > contrast(c.day, '#24101a') ? '#fff' : '#24101a'}${ART[t.art] ? `;background-image:url('${ART[t.art].cartao}')` : ''}">27<em>${['bg', 'accent', 'soft', 'title'].map(k => `<i style="background:${c[k]}"></i>`).join('')}</em></span><b data-l="tema">${esc(t.name)}</b></button>`; };
const safe = t => ({ ...t, colors: Object.fromEntries(Object.keys(COLORS).map(k => [k, /^#[0-9a-f]{6}$/i.test(t.colors?.[k]) ? t.colors[k] : PRESETS.vinho.colors[k]])) });
const pick = (id, key, group, label) => `<label>${label}<select id="${id}" data-font="${key}">${Object.entries(FONTS[group]).map(([f, n]) => `<option value="${f}" style="font-family:'${f}'">${n} (${f})</option>`).join('')}</select></label>`;

export function mount(el) {
  root = el; for (const g of ['title', 'text', 'hand']) Object.keys(FONTS[g]).forEach(loadFont);
  el.innerHTML = `${heading('Personalizar')}<p class="mute" style="margin-top:8px">Toque em um tema para usar na hora. Tudo é salvo sozinho.</p>
<section><h2>Claro ou escuro</h2><div class="seg" id="mode">${[['claro', 'Claro'], ['escuro', 'Escuro'], ['auto', 'Seguir o aparelho']].map(([k, n]) => `<button type="button" data-v="${k}">${n}</button>`).join('')}</div></section>
<section><div data-base><h2 id="tt"></h2><div class="themes" id="themes"></div></div>
<div id="ico"><img id="icov" alt="" width="84" height="84"><div><h3>Ícone do aplicativo</h3><div class="seg" id="icom"><button type="button" data-v="tema">Mudar com o tema</button><button type="button" data-v="fixo">Ficar sempre com o mesmo</button></div></div><div id="icol" role="group" aria-label="Escolher o ícone">${ICONS.map(k => `<button type="button" data-i="${k}" aria-label="${PRESETS[k].name}" title="${PRESETS[k].name}"><img src="${picture(k)}" alt="" width="60" height="60"></button>`).join('')}</div><p class="mute" id="icot"></p></div></section>
<section><h2>Suas cores</h2><p class="mute">Mude qualquer cor do tema atual. Ao mudar um tema pronto, criamos uma cópia sua e o original continua igual.</p><div class="colors">${Object.entries(COLORS).map(([k, n]) => `<label><input type="color" id="c-${k}" data-c="${k}">${n}</label>`).join('')}</div><p class="warn" id="warn" role="status" hidden></p><div class="fields" id="own"><label>Nome do seu tema<input data-l="tema" id="tname" maxlength="40" autocomplete="off"></label><div class="row" style="align-self:end"><button type="button" id="dup">Salvar como outro tema</button><button type="button" class="quiet" id="rm">Excluir tema</button></div></div></section>
<section><h2>Fontes</h2><div class="fields">${pick('ft', 'fTitle', 'title', 'Títulos')}${pick('fx', 'fText', 'text', 'Textos')}${pick('fh', 'fHand', 'hand', 'Detalhes manuscritos')}<label>Tamanho do texto<input type="range" id="size" min="14" max="22" step="1"></label></div><p class="mute" style="margin-top:12px">Quer outra letra em um lugar só, como as metas ou o diário? Toque no campo para escrever e depois no botão Aa.</p></section>
<section><h2>Nome e frases</h2><div class="fields"><label>Como o planner chama você<input data-l="nome" id="name" maxlength="40" autocomplete="off"></label></div><p style="margin-top:16px;font-weight:600">Como o planner fala com você</p><div id="ptrato"></div><label style="display:block;margin-top:16px;font-weight:600">Suas frases, uma por linha<textarea data-l="frases" id="phr" rows="4" maxlength="4000" placeholder="Escreva frases que animam você"></textarea></label></section>
<section><h2>Ordem das abas</h2><p class="mute">A primeira da lista abre quando você entra no planner.</p><div class="list" id="ord"></div></section>`;
  $('mode').onclick = e => e.target.dataset.v && setPrefs({ mode: e.target.dataset.v });
  $('themes').onclick = e => { const b = e.target.closest('[data-t]'); if (b) setPrefs({ [isDark(prefs()) ? 'dark' : 'light']: b.dataset.t }); };
  $('icom').onclick = e => { const v = e.target.dataset.v; if (v) setPrefs({ icon: v === 'fixo' ? icone.chosen() : '' }); };
  $('icol').onclick = e => { const b = e.target.closest('[data-i]'); if (b) setPrefs({ icon: b.dataset.i }); };
  el.querySelector('.colors').oninput = e => color(e.target.dataset.c, e.target.value);
  $('dup').onclick = () => { copy(current(), current().colors, current().name + ' 2'); toast('Tema salvo nos seus temas.'); };
  $('rm').onclick = () => { const id = current().id, slot = isDark(prefs()) ? 'dark' : 'light'; store.edit('themes/' + id, { gone: true }); setPrefs({ [slot]: slot === 'dark' ? 'azul' : 'vinho' }); toast('Tema excluído.', () => { store.edit('themes/' + id, { gone: false }); setPrefs({ [slot]: id }); }); };
  $('tname').oninput = e => { const c = current(); if (!(c.id in PRESETS)) store.edit('themes/' + c.id, { name: e.target.value || 'Meu tema' }); };
  el.addEventListener('change', e => { const k = e.target.dataset.font; if (k) setPrefs({ [k]: e.target.value }); });
  $('size').oninput = e => setPrefs({ size: +e.target.value });
  $('ptrato').onchange = e => setPrefs({ trato: e.target.value });
  $('name').oninput = e => setPrefs({ name: e.target.value.trim() });
  $('phr').oninput = e => setPrefs({ phrases: e.target.value.split('\n').map(s => s.trim()).filter(Boolean), phrase: 0 });
  $('ord').onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; const o = tabs(), i = o.indexOf(b.dataset.a), j = i + +b.dataset.n; if (o[j]) { [o[i], o[j]] = [o[j], o[i]]; setPrefs({ order: toOrder(o) }); $('ord').querySelector(`[data-a="${b.dataset.a}"][data-n="${b.dataset.n}"]:not(:disabled)`)?.focus(); } };
  refresh();
}
function copy(from, colors, name) { const p = prefs(), id = uid(), dark = isDark(p); store.edit('themes/' + id, { name, dark, colors: { ...colors }, ...(from.art ? { art: from.art } : {}), at: Date.now() }); setPrefs({ [dark ? 'dark' : 'light']: id }); }
function color(k, v) { const c = current(); c.id in PRESETS ? copy(c, { ...c.colors, [k]: v }, c.name + ' (meu)') : store.edit('themes/' + c.id, { colors: { ...c.colors, [k]: v } }); }
const put = (id, v) => { const e = $(id); if (document.activeElement !== e && e.value !== String(v)) e.value = v; };
export function refresh() {
  if (!root?.isConnected || !$('themes')) return;
  const p = prefs(), dark = isDark(p), c = safe(current()), own = !(c.id in PRESETS);
  $('mode').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === p.mode));
  $('tt').textContent = dark ? 'Temas escuros' : 'Temas claros';
  const all = [...Object.entries(PRESETS), ...mine().map(t => [t.id, t])].filter(([, t]) => !!t.dark === dark), h = all.map(([id, t]) => card(id, safe(t), id === c.id)).join('');
  if ($('themes').dataset.h !== h) { const f = document.activeElement?.dataset.t; $('themes').dataset.h = h; $('themes').innerHTML = h; if (f) [...$('themes').children].find(b => b.dataset.t === f)?.focus(); }
  const ic = icone.chosen(), keep = icone.fixed(), near = !keep && !(c.id in PRESETS); if ($('icov').dataset.i !== ic) { $('icov').dataset.i = ic; $('icov').src = picture(ic); }
  $('icom').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.v === 'fixo') === keep)); $('icol').hidden = !keep; $('icol').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.i === ic));
  $('icot').textContent = [near && 'Seu tema tem cores próprias, então usei o ícone mais parecido.', !keep && p.mode === 'auto' && 'Com “Seguir o aparelho”, o ícone acompanha o tema claro.', ICO[icone.place()]].filter(Boolean).join(' ');
  for (const k in COLORS) { const e = $('c-' + k); if (e.value !== c.colors[k]) e.value = c.colors[k]; }
  const bad = [['ink', 'bg', 'texto e fundo'], ['title', 'bg', 'títulos e fundo'], ['ink', 'box', 'texto e caixas'], ['accent', 'bg', 'destaque e fundo']].filter(([a, b]) => contrast(c.colors[a], c.colors[b]) < 4.5).map(x => x[2]);
  $('warn').hidden = !bad.length; $('warn').textContent = 'Pode ficar difícil de ler: ' + bad.join('; ') + '. Tente cores mais diferentes entre si.';
  $('tname').parentElement.hidden = $('rm').hidden = !own; put('tname', c.name);
  put('ft', p.fTitle); put('fx', p.fText); put('fh', p.fHand); put('size', p.size); put('name', p.name || ''); if (!$('ptrato').innerHTML) $('ptrato').innerHTML = TR.pick(TR.now()); $('ptrato').querySelectorAll('input').forEach(i => { i.checked = i.value === TR.now(); }); put('phr', (p.phrases || []).join('\n'));
  const o = tabs(); $('ord').innerHTML = o.map((a, i) => `<div>${icon(tabIcon(a))}<span>${tabName(a)}</span><button type="button" data-a="${a}" data-n="-1" ${i ? '' : 'disabled'} aria-label="Subir ${tabName(a)}">${icon('up')}</button><button type="button" data-a="${a}" data-n="1" ${i < o.length - 1 ? '' : 'disabled'} aria-label="Descer ${tabName(a)}">${icon('down')}</button></div>`).join('');
}
