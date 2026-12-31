// Quadro dos sonhos: murais livres. boards/<id> {name, cat, year, fmt, bg, at, gone}; as peças ficam em decor (ver mural.js).
import { $, esc, icon, uid, toast, today, date } from '../util.js';
import * as store from '../store.js';
import { mural, paint, objects } from '../mural.js';
import { show, close, head, opts } from '../formularios.js';
import { empty, heading } from '../ui.js';
import { saveFile } from '../platform.js';
const CATS = ['Todos os sonhos', 'Pessoal', 'Profissional', 'Financeiro', 'Estudos', 'Saúde e bem-estar', 'Viagens', 'Família', 'Casa', 'Projetos'];
const FMT = { pe: ['Em pé, melhor no celular', 1000, 1400], deitado: ['Deitado, melhor no computador', 1400, 1000], quadrado: ['Quadrado', 1200, 1200] };
const dot = c => `<circle cx="20" cy="20" r="3" fill="${c}"/>`;
const BG = { branco: ['Branco', '#ffffff'], rosa: ['Rosa claro', '#fdeef3'], areia: ['Areia', '#f4ece1'], lilas: ['Lilás claro', '#f1ecfb'], azul: ['Azul claro', '#eaf4fa'], verde: ['Verde claro', '#edf5e8'], vinho: ['Vinho', '#4a0a22'], poa: ['Bolinhas', '#fdeef3', dot('#f2b8cb')], grade: ['Quadriculado', '#fffdf9', '<path d="M40 0H0V40" fill="none" stroke="#e6d8c8" stroke-width="1.500"/>'], xadrez: ['Xadrez rosa', '#ffffff', '<path d="M0 0H20V40H0z" fill="#f6b9cd" opacity=".35"/><path d="M0 0H40V20H0z" fill="#f6b9cd" opacity=".35"/>'], cortica: ['Cortiça', '#d9b48a', '<g fill="#b98d5e"><circle cx="7" cy="9" r="1.600"/><circle cx="25" cy="5" r="1.100"/><circle cx="33" cy="20" r="1.700"/><circle cx="14" cy="26" r="1.200"/><circle cx="24" cy="33" r="1.500"/><circle cx="4" cy="36" r="1"/></g><g fill="#ecd2b0"><circle cx="17" cy="14" r="1.400"/><circle cx="36" cy="34" r="1.300"/><circle cx="6" cy="22" r="1.100"/></g>'] };
const tileOf = b => { const t = (BG[b] || BG.branco)[2]; return t && 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="160" height="160">${t}</svg>`); };
const back = (b, z = 40) => `background-color:${(BG[b] || BG.branco)[1]};${tileOf(b) ? `background-image:url(&quot;${tileOf(b)}&quot;);background-size:${z}px` : ''}`;
const fmt = b => FMT[b.fmt] || FMT.pe;
let root = null, cur = '', cat = '', decos = [], wantEdit = false;
const boards = () => store.list('boards').filter(b => !b.gone).sort((a, b) => (b.at || 0) - (a.at || 0));
const nextYear = () => { const d = date(today()); return d.getFullYear() + (d.getMonth() > 9 ? 1 : 0); };
const clear = () => { decos.forEach(d => d.destroy()); decos = []; };
export function mount(el) { root = el; }
export function leave() { clear(); root = null; }
export function route(id) { if (!root) return; cur = boards().some(b => b.id === id) ? id : ''; build(); }

function build() {
  clear(); if (!cur) {
    const y = nextYear(), has = boards().some(b => +b.year === y && b.cat === CATS[0]);
    root.innerHTML = `<div class="row between">${heading('Quadro dos sonhos')}<button type="button" class="main" id="nb">Novo quadro</button></div><p class="mute" style="margin-top:8px;max-width:62ch">Junte fotos, frases e adesivos do que você quer viver.</p>${has ? '' : `<div class="hcard hnext" style="margin-top:20px"><h2>Sonhos de ${y}</h2><p>Monte um quadro com tudo o que você quer para ${y}.</p><div class="row"><button type="button" class="main" id="ny">Criar o quadro de ${y}</button></div></div>`}<div class="seg" id="bc" role="group" aria-label="Categoria"></div><div class="boards" id="bl"></div>`;
    $('nb').onclick = () => form(); if ($('ny')) $('ny').onclick = () => create({ name: 'Sonhos de ' + y, cat: CATS[0], year: String(y), fmt: innerWidth > innerHeight ? 'deitado' : 'pe', bg: 'rosa' });
    $('bc').onclick = e => { const b = e.target.closest('button'); if (b) { cat = b.dataset.c; list(); } }; return list();
  }
  const b = store.get('boards/' + cur);
  root.innerHTML = `<a href="#quadros" class="back">${icon('left')}Todos os quadros</a><div class="row between"><div style="flex:1 1 240px"><h1 id="bn"></h1><p class="mute" id="bi" style="margin-top:4px"></p></div><div class="row" id="bacts"><button type="button" class="main" id="bedit">Montar</button><button type="button" id="bset">Nome e fundo</button><button type="button" id="bimg">Baixar imagem</button><button type="button" id="brm">Excluir</button></div></div><div id="bbar"></div><div class="board bopen" id="board"></div>`;
  $('bset').onclick = () => form(cur); $('brm').onclick = () => remove(cur); $('bimg').onclick = picture; paintBoard(b);
  const d = mural($('board'), { page: 'quadros/' + cur, size: fmt(b).slice(1), z: 2.4, ink: () => store.get('boards/' + cur)?.bg === 'vinho' ? '#ffffff' : '#5e1730', bar: x => $('bbar').replaceWith(Object.assign(x, { id: 'bbar' })), done: on => { $('bacts').hidden = on; if (!on) root.querySelector('.bopen').insertAdjacentHTML('beforebegin', '<div id="bbar"></div>'); hint(); }, empty: hint });
  decos = [d]; $('bedit').onclick = () => d.edit(true); if (wantEdit) { wantEdit = false; d.edit(true); }
}
function hint() { const h = $('board'); if (!h) return; const none = !objects('quadros/' + cur).length; let e = h.querySelector('.bempty'); if (!none) return e?.remove(); if (!e) { e = document.createElement('p'); e.className = 'bempty'; h.append(e); } e.textContent = decos[0]?.editing ? 'Comece por uma foto ou uma frase.' : 'Toque em Montar para começar.'; }
function paintBoard(b) {
  const [, w, h] = fmt(b), e = $('board'); $('bn').textContent = b.name || 'Sem nome'; $('bi').textContent = [b.cat, b.year].filter(Boolean).join(', ');
  e.setAttribute('style', (back(b.bg) + `;aspect-ratio:${w}/${h};width:min(100%,max(320px,calc((100vh - 130px)*${(w / h).toFixed(3)})))`).replace(/&quot;/g, '"'));
}
function list() {
  if (!$('bl')) return; clear(); const all = boards(), cs = CATS.filter(c => all.some(b => b.cat === c)); if (!cs.includes(cat)) cat = '';
  $('bc').hidden = cs.length < 2; $('bc').innerHTML = [['', 'Todos'], ...cs.map(c => [c, c])].map(([k, n]) => `<button type="button" data-c="${k}" aria-pressed="${k === cat}">${n}</button>`).join('');
  const l = all.filter(b => !cat || b.cat === cat); $('bl').innerHTML = l.map(b => `<a class="bcard" href="#quadros/${esc(b.id)}"><div class="board" data-id="${esc(b.id)}" style="${back(b.bg, 14)};aspect-ratio:${fmt(b)[1]}/${fmt(b)[2]}"></div><b data-l="quadro">${esc(b.name || 'Sem nome')}</b><small>${esc([b.cat, b.year].filter(Boolean).join(', '))}</small></a>`).join('') || empty('Nenhum quadro ainda.');
  decos = l.map(b => mural($('bl').querySelector(`[data-id="${b.id}"]`), { page: 'quadros/' + b.id, size: fmt(b).slice(1) }));
}
let sig = '';
export function refresh(paths = []) {
  if (!root?.isConnected) return; const boardsMoved = paths.some(p => p.startsWith('boards/'));
  if (!cur) { const s = JSON.stringify(boards()); if (boardsMoved && s !== sig) { sig = s; build(); } else if (paths.some(p => p.startsWith('decor/'))) decos.forEach(d => d.sync()); return; }
  const b = store.get('boards/' + cur); if (!b || b.gone) { location.hash = 'quadros'; return; }
  if (boardsMoved) { const was = $('board').style.aspectRatio.replace(/\s/g, ''), [, w, h] = fmt(b); if (was !== `${w}/${h}`) { wantEdit = decos[0]?.editing; return build(); } paintBoard(b); }
  if (paths.some(p => p.startsWith('decor/'))) { decos.forEach(d => d.sync()); hint(); }
}
function create(v) { const id = uid(); store.edit('boards/' + id, { ...v, at: Date.now() }); wantEdit = true; location.hash = 'quadros/' + id; }
function form(id) {
  const b = id ? store.get('boards/' + id) : { cat: CATS[0], year: '', fmt: innerWidth > innerHeight ? 'deitado' : 'pe', bg: 'rosa' };
  show(`<form class="edit" novalidate>${head(id ? 'Nome e fundo' : 'Novo quadro')}<label>Nome<input data-l="quadro" name="name" maxlength="60" autocomplete="off" value="${esc(b.name)}" placeholder="Ex.: Minha viagem" ${id ? '' : 'autofocus'}></label>
<div class="two"><label>Categoria<select name="cat">${opts(Object.fromEntries(CATS.map(c => [c, c])), b.cat)}</select></label><label>Ano (opcional)<input name="year" inputmode="numeric" maxlength="4" autocomplete="off" value="${esc(b.year)}"></label></div>
${id ? '' : `<label>Formato<select name="fmt">${opts(Object.fromEntries(Object.entries(FMT).map(([k, f]) => [k, f[0]])), b.fmt)}</select></label>`}
<fieldset class="bgs"><legend>Fundo</legend>${Object.entries(BG).map(([k, [n]]) => `<label><input type="radio" name="bg" value="${k}" aria-label="${n}" ${k === b.bg ? 'checked' : ''}><span style="${back(k, 20)}"></span></label>`).join('')}</fieldset>
<p id="fmsg" role="alert"></p><div class="row between foot"><div>${id ? '<button type="button" id="bdel">Excluir quadro</button>' : ''}</div><button class="main">${id ? 'Salvar' : 'Criar'}</button></div></form>`, () => {
    const f = document.querySelector('#dlg form');
    f.onsubmit = e => { e.preventDefault(); const o = Object.fromEntries(new FormData(f)); o.name = o.name.trim(); if (!o.name) { $('fmsg').textContent = 'Dê um nome ao quadro.'; return f.querySelector('[name=name]').focus(); } if (o.year && !/^\d{4}$/.test(o.year)) { $('fmsg').textContent = 'Escreva o ano com quatro números, como 2027.'; return; } close(); id ? store.edit('boards/' + id, o) : create(o); };
    if ($('bdel')) $('bdel').onclick = () => { close(); remove(id); };
  });
}
function remove(id) { store.edit('boards/' + id, { gone: true }); location.hash = 'quadros'; toast('Quadro excluído.', () => store.edit('boards/' + id, { gone: false })); }
async function picture() {
  const btn = $('bimg'), b = store.get('boards/' + cur), [, w, h] = fmt(b); btn.disabled = true;
  try {
    const c = document.createElement('canvas'), k = 1.6; c.width = w * k; c.height = h * k; const g = c.getContext('2d'); g.scale(k, k); g.fillStyle = (BG[b.bg] || BG.branco)[1]; g.fillRect(0, 0, w, h);
    const t = tileOf(b.bg); if (t) { const i = new Image(); i.src = t; await i.decode(); for (let y = 0; y < h; y += 40) for (let x = 0; x < w; x += 40) g.drawImage(i, x, y, 40, 40); }
    const lost = await paint(g, 'quadros/' + cur), blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .92));
    await saveFile(`${(b.name || 'quadro').replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'quadro'}.jpg`, blob); toast(lost ? `Imagem pronta, mas ${lost === 1 ? 'uma foto ainda não chegou' : lost + ' fotos ainda não chegaram'} a este aparelho.` : 'Imagem pronta.');
  } catch (e) { toast(e?.code === 'declined' ? 'O download foi cancelado.' : 'Não consegui gerar a imagem neste aparelho.'); }
  btn.disabled = false;
}
