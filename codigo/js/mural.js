/* Mural: a camada de adesivos, textos, fitas, molduras e fotos. É a mesma em todo o planner.
   decor/<id> {page, k, n, c, x, y, w, h, r, z, a?, t?, f?, s?, tc?, al?, bo?, it?, un?, hl?, lk?, at, gone}
     page: endereço da página (calendario/dia/2027-01-04, inicio, caneta/<folha>, quadros/<quadro>)
     k: s adesivo, i ícone, w fita, m moldura, e emoji, t texto (n = fundo), f foto (n = arquivo, b = formato)
     x, y: centro; w, h: tamanho; r: graus; z: ordem; c: cor dos desenhos; lk: preso no lugar
   Folha (caneta e quadros): x e y em unidades da folha, que tem tamanho fixo e só muda de escala.
   Página (calendário e início): cada peça fica presa a um bloco (a), porque a página muda de forma entre celular e computador.
     x é a fração da largura do bloco; y são pontos a partir do topo, ou a fração da altura nos blocos fy.
     e = 1: y conta a partir do fim do bloco, para a peça descer quando a lista cresce. */
import { $, esc, icon, uid, toast } from './util.js';
import * as store from './store.js';
import * as A from './adesivos.js';
import * as fotos from './fotos.js';
import { FONTS, loadFont, prefs, setPrefs, contrast } from './theme.js';
import { show, close, head } from './formularios.js';

export const SHAPES = { reta: 'Reta', redonda: 'Cantos redondos', circulo: 'Círculo', coracao: 'Coração', polaroid: 'Polaroid' };
export const TEXTS = ['#2b1a22', '#5e1730', '#a83e63', '#5f4a9c', '#35648f', '#47703c', '#a5502c', '#ffffff'], TNAMES = ['Preto', 'Vinho', 'Rosa', 'Roxo', 'Azul', 'Verde', 'Terracota', 'Branco'];
const MARKS = ['', '#fff0a3', '#ffd0e0', '#cfeedd', '#d3e5ff', '#e6d6ff'], LH = 1.25;
const PHRASES = ['Um passo de cada vez.', 'Eu dou conta, no meu tempo.', 'O que eu planto hoje floresce amanhã.', 'Menos pressa, mais presença.', 'Coragem também se treina.', 'Hoje eu começo pelo mais simples.', 'Descansar faz parte do plano.', 'Minha vida, do meu jeito.', 'Tudo o que é meu encontra o caminho.', 'Constância vale mais que perfeição.'];
export const fonts = () => [...new Set(Object.values(FONTS).flatMap(g => Object.keys(g)))];
const SCRIPT = ['Caveat', 'Patrick Hand', 'Dancing Script', 'Satisfy', 'Kaushan Script', 'Great Vibes', 'Allura', 'Pinyon Script', 'Parisienne', 'Sacramento', 'Amatic SC'];
export const fontGroups = () => [['Caligrafia e letra de mão', SCRIPT], ['Outras letras', fonts().filter(f => !SCRIPT.includes(f))]];
const KINDS = 'siwmetf', num = (v, a, b, d) => Number.isFinite(+v) && v !== null && v !== '' ? Math.min(b, Math.max(a, +v)) : d, hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v || '') ? v : d;
const safe = o => ({ ...o, x: num(o.x, -5000, 5000, 0), y: num(o.y, -20000, 20000, 0), w: num(o.w, 8, 4000, 80), h: num(o.h, 8, 4000, 80), r: num(o.r, -360, 360, 0), z: num(o.z, -1e6, 1e6, 0), s: num(o.s, 6, 400, 24), tc: hex(o.tc, '#2b1a22'), hl: hex(o.hl, ''), f: fonts().includes(o.f) ? o.f : 'Caveat', t: String(o.t ?? '') });
export const objects = page => store.list('decor').filter(o => o.page === page && !o.gone && o.k && KINDS.includes(o.k)).map(safe).sort((a, b) => a.z - b.z || (a.at || 0) - (b.at || 0));

const HEART = 'M50 96C-20 54 0 6 28 6 40 6 48 14 50 24 52 14 60 6 72 6 100 6 120 54 50 96z';
const art = o => o.k === 's' ? A.sticker(o.n, o.c) : o.k === 'i' ? A.iconArt(o.n, o.c) : o.k === 'w' ? A.tape(o.n, o.c, o.w, o.h) : o.k === 'm' ? A.frame(o.n, o.c, o.w, o.h) : o.k === 't' && o.n ? A.box(o.n, o.c, o.w, o.h) : '';
const PAD = { '': [2, 4], nota: [20, 14], grade: [14, 14], clipe: [18, 14], etiqueta: [6, 20], faixa: [6, 26], balao: [14, 16] };
const pad = o => { const [a, b] = PAD[o.n] || PAD['']; return { t: a, l: b, r: b, b: o.n === 'balao' ? a + 16 : o.n === 'faixa' ? a + 6 : a }; };
const polar = o => o.b === 'polaroid' ? { t: o.w * .055, l: o.w * .055, r: o.w * .055, b: o.w * .2 } : null;

function textCss(o) { const p = pad(o); return `padding:${p.t}px ${p.r}px ${p.b}px ${p.l}px;font:${o.it ? 'italic ' : ''}${o.bo ? 700 : 500} ${o.s}px/${LH} '${o.f}',cursive;color:${o.tc};text-align:${{ e: 'left', d: 'right' }[o.al] || 'center'};${o.un ? 'text-decoration:underline;' : ''}`; }
const boxCss = o => textCss(o) + (o.n ? `background-image:url("${A.uri(art(o))}")` : '');
function inner(o) {
  if (o.k === 't') { loadFont(o.f); return `<div class="dtx" style="${esc(boxCss(o))}"><p><span${o.hl ? ` style="background:${o.hl}"` : ''}>${esc(o.t)}</span></p></div>`; }
  if (o.k === 'e') return `<span class="demo" style="font-size:${o.w * .8}px;line-height:${o.h}px">${esc(o.n)}</span>`;
  if (o.k === 'f') { const p = polar(o); return `<div class="dph ${esc(o.b)}" style="${p ? `padding:${p.t}px ${p.r}px ${p.b}px ${p.l}px` : ''}"><img alt="" draggable="false" data-photo="${esc(o.n)}"><em>Foto a caminho…</em></div>`; }
  const s = art(o); return s ? `<img alt="" draggable="false" src="${A.uri(s)}">` : '';
}
const title = o => ({ s: 'Adesivo ' + (A.STICKERS[o.n]?.[0] || ''), i: 'Ícone ' + (A.ICONS[o.n] || ''), w: 'Fita', m: 'Moldura', e: 'Emoji ' + o.n, t: 'Texto: ' + o.t.slice(0, 60), f: 'Foto' })[o.k];

/* o: {page, size: [L, A] | null, anchors: () => [[nome, elemento, {fy, s}]], z: escala das peças novas, ink: cor da letra nova, bar: onde pôr a barra, done: () => {}, scroller} */
export function mural(host, o) {
  const layer = document.createElement('div'); layer.className = 'dlayer'; host.append(layer);
  const els = new Map(), W = o.size?.[0]; let bar = null, sel = null, act = null, typing = null, undo = [], redo = [], editing = false, alive = true, retry = 0, map = null, boxEl = null;
  const pts = new Map();

  /* lugar de cada peça */
  const blocks = () => { const l = layer.getBoundingClientRect(); return o.anchors().filter(a => a[1]?.isConnected && a[1].offsetParent).map(([k, el, x = {}]) => { const r = el.getBoundingClientRect(); return { k, x: r.left - l.left, y: r.top - l.top, w: r.width || 1, h: r.height || 1, fy: x.fy, end: x.end, s: x.s || Math.min(1.25, Math.max(.6, r.width / 440)) }; }); };
  function geo(b) {
    if (W) { const s = layer.clientWidth / W; return { x: b.x * s, y: b.y * s, s }; }
    const a = map.find(m => m.k === b.a) || map[0]; if (!a) return { x: 0, y: 0, s: 1 };
    const L = layer.clientWidth, half = L < 700 && b.w * a.s < L ? b.w * a.s / 2 : 0; // no celular a peça sempre cabe inteira
    return { x: Math.min(L - half, Math.max(half, a.x + b.x * a.w)), y: a.y + (a.fy ? b.y * a.h : a.end && b.e ? a.h + b.y : b.y), s: a.s };
  }
  function store_(b, g) { // de volta para o que fica salvo
    const R = v => Math.round(v * 10) / 10;
    if (W) return { x: R(g.x / g.s), y: R(g.y / g.s) };
    map = blocks(); const inside = map.filter(m => g.x >= m.x && g.x <= m.x + m.w && g.y >= m.y && g.y <= m.y + m.h).sort((p, q) => p.w * p.h - q.w * q.h)[0];
    const far = m => Math.hypot(Math.max(m.x - g.x, 0, g.x - m.x - m.w), Math.max(m.y - g.y, 0, g.y - m.y - m.h)), a = inside || map.sort((p, q) => far(p) - far(q))[0]; if (!a) return {};
    const low = !!a.end && g.y > a.y + a.h / 2; // na metade de baixo de uma lista, acompanha o fim dela
    const k = g.s / a.s, z = Math.abs(k - 1) > .01 ? { w: R(b.w * k), h: R(b.h * k), ...(b.k === 't' && { s: R(b.s * k) }) } : {};
    return { a: a.k, x: Math.round((g.x - a.x) / a.w * 1e4) / 1e4, y: a.fy ? Math.round((g.y - a.y) / a.h * 1e4) / 1e4 : R(g.y - a.y - (low ? a.h : 0)), e: low ? 1 : 0, ...z };
  }
  const get = id => { const v = store.get('decor/' + id); return v && !v.gone ? safe({ id, ...v }) : null; };

  /* tela */
  const css = (el, b, g) => { el.style.width = b.w + 'px'; el.style[b.k === 't' ? 'minHeight' : 'height'] = b.h + 'px'; el.style.transformOrigin = `${b.w / 2}px ${b.h / 2}px`; el.style.transform = `translate(${g.x - b.w / 2}px,${g.y - b.h / 2}px) rotate(${b.r}deg) scale(${g.s})`; };
  function photo(el) {
    const i = el.querySelector('[data-photo]'); if (!i || i.dataset.on) return; i.dataset.on = 1;
    fotos.url(i.dataset.photo).then(u => { i.src = u; i.parentNode.classList.add('ok'); }, () => { delete i.dataset.on; clearTimeout(retry); retry = setTimeout(() => alive && els.forEach(photo), 8000); });
  }
  function put(b, i) {
    let el = els.get(b.id); if (!el) { el = document.createElement('div'); el.dataset.id = b.id; els.set(b.id, el); layer.append(el); }
    const h = inner(b); if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; if (b.k === 'f') photo(el); }
    el.className = `dobj k-${b.k}${b.lk ? ' lk' : ''}`; if (i !== undefined) el.style.zIndex = i + 1; if (editing) { el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', title(b)); } else { el.removeAttribute('tabindex'); el.removeAttribute('role'); el.removeAttribute('aria-label'); }
    css(el, b, geo(b)); return el;
  }
  function sync() {
    if (!alive || !layer.isConnected) return; if (!W) map = blocks();
    const all = objects(o.page), ids = new Set(all.map(b => b.id));
    for (const [id, el] of els) if (!ids.has(id)) { el.remove(); els.delete(id); if (sel === id) { sel = null; typing = null; act = null; tools(); } }
    all.forEach((b, i) => { if (act?.id === b.id || typing?.id === b.id) return; put(b, i); }); mark();
    if (bar) { bar.querySelector('[data-b=undo]').disabled = !undo.length; bar.querySelector('[data-b=redo]').disabled = !redo.length; }
    o.empty?.(!all.length);
  }
  function mark(b = sel && get(sel), g = b && geo(b)) { // contorno e alças da peça escolhida
    if (!editing || !b) { boxEl?.remove(); boxEl = null; return; }
    if (!boxEl) { boxEl = document.createElement('div'); boxEl.className = 'dsel'; layer.append(boxEl); }
    const el = els.get(b.id), H = b.k === 't' && el ? Math.max(b.h, el.offsetHeight) : b.h, want = b.lk ? '' : `<i class="dh" data-h="r">${icon('girar')}</i><i class="dh" data-h="z">${icon('esticar')}</i><i class="dh" data-h="x">${icon('x')}</i>`; if (boxEl.dataset.h !== want) { boxEl.dataset.h = want; boxEl.innerHTML = want; }
    boxEl.style.width = b.w * g.s + 'px'; boxEl.style.height = H * g.s + 'px'; boxEl.style.transformOrigin = `${b.w * g.s / 2}px ${b.h * g.s / 2}px`; boxEl.style.transform = `translate(${g.x - b.w * g.s / 2}px,${g.y - b.h * g.s / 2}px) rotate(${b.r}deg)`;
  }

  /* mudanças, com desfazer */
  function change(list, keep = true) { // [[id, campos]]
    if (keep) { undo.push(list.map(([id, p]) => { const v = store.get('decor/' + id) || { gone: true }; return [id, Object.fromEntries(Object.keys(p).map(k => [k, v[k] ?? null])), p]; })); if (undo.length > 80) undo.shift(); redo = []; }
    list.forEach(([id, p]) => store.edit('decor/' + id, p)); sync();
  }
  function step(from, to, i) { finish(); const s = from.pop(); if (!s) return; to.push(s); for (const r of i === 1 ? [...s].reverse() : s) store.edit('decor/' + r[0], r[i]); sync(); tools(); }
  const top = () => Math.max(0, ...objects(o.page).map(b => b.z)) + 1;
  function spot() { // meio do que está visível
    const l = layer.getBoundingClientRect(), a = Math.max(l.top, bar ? Math.min(bar.getBoundingClientRect().bottom, innerHeight / 2) : 0), b = Math.min(l.bottom, innerHeight - (innerWidth < 701 ? 90 : 0)), n = undo.length % 6;
    return { x: l.width / 2 + n * 12 - 30, y: Math.min(l.height, Math.max(0, (a + b) / 2 - l.top)) + n * 12 - 30 };
  }
  function add(p, at = spot()) {
    if (!W) map = blocks(); const z = o.z || 1, id = uid(), s = W ? layer.clientWidth / W : 1, b = { k: 's', r: 0, ...p, w: Math.round(p.w * z), h: Math.round(p.h * z), ...(p.s && { s: Math.round(p.s * z) }), ...(p.k === 't' && !p.tc && { tc: !p.n && o.ink ? o.ink() : '#2b1a22' }) };
    if (W) { const k = Math.min(1, W * .92 / b.w); b.w *= k; b.h *= k; }
    change([[id, { page: o.page, ...b, ...store_(b, { ...at, s }), z: top(), at: Date.now(), gone: false }]]); pick(id); return id;
  }
  function pick(id) { if (typing && typing.id !== id) finish(); sel = id; mark(); tools(); }
  function fit(id) { // altura do texto acompanha o que foi escrito, sem mover o topo
    const b = get(id), el = els.get(id); if (!b || b.k !== 't' || !el) return null; const d = el.firstChild, old = el.style.minHeight; el.style.minHeight = '0'; const min = b.n && b.n !== 'etiqueta' && b.n !== 'faixa' ? b.h : 0, h = Math.max(20, min, Math.ceil(d.offsetHeight)); el.style.minHeight = old;
    if (Math.abs(h - b.h) < 2) return null; const g = geo(b), t = b.r * Math.PI / 180, m = (h - b.h) / 2 * g.s; return { h, ...store_({ ...b, h }, { x: g.x - Math.sin(t) * m, y: g.y + Math.cos(t) * m, s: g.s }) };
  }
  const refit = id => { const p = fit(id); if (p) change([[id, p]], false); };
  function set(p) { if (!sel) return; const b = get(sel); change([[sel, p]]); if (typing?.id === sel) { const n = get(sel); loadFont(n.f); els.get(sel).firstChild.style.cssText = boxCss(n); typing.s.style.background = n.hl; css(els.get(sel), n, geo(n)); } if (b.k === 't') { refit(sel); document.fonts?.load(`${b.bo ? 700 : 500} 20px "${p.f || b.f}"`).then(() => alive && refit(b.id), () => {}); } tools(); }

  /* escrever no texto */
  function write(id) {
    if (typing?.id === id) return; finish(); const b = get(id), el = els.get(id); if (!b || b.k !== 't' || b.lk) return; const s = el.querySelector('span'); s.contentEditable = 'plaintext-only'; if (s.contentEditable !== 'plaintext-only') s.contentEditable = 'true';
    s.dataset.ph = 'Escreva aqui'; el.classList.add('typing'); typing = { id, s, was: b.t }; pick(id); s.focus(); const r = document.createRange(); r.selectNodeContents(s); r.collapse(false); const q = getSelection(); q.removeAllRanges(); q.addRange(r);
    s.oninput = () => { store.edit('decor/' + id, { t: read(s) }); mark(); }; s.onblur = () => setTimeout(() => { if (typing?.s === s && document.activeElement !== s && !bar?.contains(document.activeElement)) finish(); }, 150);
  }
  const read = s => s.innerText.replace(/\r/g, '').replace(/\n$/, '').slice(0, 4000);
  function finish() {
    if (!typing) return; const { id, s, was } = typing, t = read(s); typing = null; s.onblur = s.oninput = null; els.get(id)?.classList.remove('typing'); const el = els.get(id); if (el) el.dataset.h = '';
    if (!t.trim()) { store.edit('decor/' + id, { t: was, gone: true }); undo.push([[id, { gone: false }, { gone: true }]]); if (!was) undo.splice(-2); sel = null; }
    else if (t !== was) { undo.push([[id, { t: was }, { t }]]); redo = []; }
    sync(); refit(id); mark(); tools();
  }

  /* dedo, caneta e mouse */
  const at = e => { const l = layer.getBoundingClientRect(); return { x: e.clientX - l.left, y: e.clientY - l.top }; };
  function down(e) {
    if (!editing || (e.pointerType === 'mouse' && e.button)) return; const q = at(e), h = e.target.closest('.dh'), el = e.target.closest('.dobj'); if (typing && el?.dataset.id === typing.id && !h) return;
    pts.set(e.pointerId, q);
    if (act && !act.kill && pts.size === 2 && !act.pinch && e.pointerType === 'touch') { e.preventDefault(); const [a, b] = [...pts.values()]; act.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, a: Math.atan2(a.y - b.y, a.x - b.x), b: { ...act.b }, g: { ...act.g }, m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }; act.moved = true; layer.setPointerCapture(e.pointerId); return; }
    if (act) return;
    if (h?.dataset.h === 'x') { e.preventDefault(); act = { kill: true, id: sel, pid: e.pointerId }; layer.setPointerCapture(e.pointerId); return; }
    const id = h ? sel : el?.dataset.id; if (!id) { pts.clear(); finish(); pick(null); return; }
    const b = get(id); if (!b) return; if (!W) map = blocks(); const was = sel === id; if (typing) finish(); if (!was) pick(id); if (b.lk) { pts.clear(); return; }
    e.preventDefault(); if (document.activeElement?.closest?.('.dbar,.dobj')) document.activeElement.blur(); layer.setPointerCapture(e.pointerId);
    act = { id, was, mode: h?.dataset.h || 'm', p: q, b, g: geo(b), b0: b, g0: geo(b), pid: e.pointerId };
  }
  const turn = v => { const r = ((Math.round(v) + 180) % 360 + 360) % 360 - 180, n = Math.round(r / 90) * 90; return Math.abs(r - n) < 4 ? n : r; };
  function move(e) {
    if (!act || act.kill || !pts.has(e.pointerId)) return; const q = at(e); pts.set(e.pointerId, q); const { b0, g0, p } = act;
    if (act.pinch) { if (pts.size < 2) return; const [a, b] = [...pts.values()], c = act.pinch, k = Math.min(8, Math.max(.15, (Math.hypot(a.x - b.x, a.y - b.y) || 1) / c.d)), w = Math.max(16, c.b.w * k), z = w / c.b.w; act.b = { ...c.b, w, h: c.b.h * z, ...(c.b.k === 't' && { s: Math.max(6, c.b.s * z) }), r: turn(c.b.r + (Math.atan2(a.y - b.y, a.x - b.x) - c.a) * 180 / Math.PI) }; act.g = { ...c.g, x: c.g.x + (a.x + b.x) / 2 - c.m.x, y: c.g.y + (a.y + b.y) / 2 - c.m.y }; }
    else {
      if (e.pointerId !== act.pid) return; if (!act.moved && Math.hypot(q.x - p.x, q.y - p.y) < 4) return; act.moved = true;
      if (act.mode === 'm') act.g = { ...g0, x: g0.x + q.x - p.x, y: g0.y + q.y - p.y };
      if (act.mode === 'r') act.b = { ...b0, r: turn(Math.atan2(q.y - g0.y, q.x - g0.x) * 180 / Math.PI + 90) };
      if (act.mode === 'z') { // o canto oposto fica parado
        const t = b0.r * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), rot = (x, y) => [x * c - y * s, x * s + y * c], [ox, oy] = rot(-b0.w / 2 * g0.s, -b0.h / 2 * g0.s), o0 = { x: g0.x + ox, y: g0.y + oy }, dx = (q.x - p.x) / g0.s, dy = (q.y - p.y) / g0.s;
        let w = b0.w + dx * c + dy * s, h = b0.h - dx * s + dy * c; const free = 'wmt'.includes(b0.k), lo = 14;
        if (!free) { const k = Math.max(lo / Math.min(b0.w, b0.h), (w * b0.w + h * b0.h) / (b0.w * b0.w + b0.h * b0.h)); w = b0.w * k; h = b0.h * k; } else { w = Math.max(b0.k === 't' ? b0.s * 1.6 + 8 : 24, w); h = Math.max(lo, h); if (b0.k === 't' && (!b0.n || b0.n === 'etiqueta' || b0.n === 'faixa')) h = b0.h; }
        const [mx, my] = rot(w / 2 * g0.s, h / 2 * g0.s); act.b = { ...b0, w: Math.round(w), h: Math.round(h) }; act.g = { ...g0, x: o0.x + mx, y: o0.y + my };
      }
    }
    if (!act.f) act.f = requestAnimationFrame(() => { if (!act) return; act.f = 0; const el = els.get(act.id); if (!el) return; if (act.b.w !== act.dw || act.b.h !== act.dh) { act.dw = act.b.w; act.dh = act.b.h; const h = inner(act.b); if (h !== el.dataset.h) { el.dataset.h = h; el.innerHTML = h; if (act.b.k === 'f') photo(el); } } css(el, act.b, act.g); mark(act.b, act.g); });
  }
  function up(e) {
    pts.delete(e.pointerId); if (!act || (act.pinch && pts.size)) return; const a = act; act = null; pts.clear(); cancelAnimationFrame(a.f);
    if (a.kill) { if (e.type === 'pointerup' && document.elementFromPoint(e.clientX, e.clientY)?.closest('.dh[data-h=x]')) doit('del'); return; }
    if (!a.moved) { sync(); if (a.was && a.b.k === 't' && a.mode === 'm' && e.type === 'pointerup') write(a.id); return; }
    const p = { w: a.b.w, h: a.b.h, r: a.b.r, ...(a.b.k === 't' && { s: Math.round(a.b.s * 10) / 10 }) }, s = store_(a.b, a.g); change([[a.id, { ...p, ...s }]]); refit(a.id);
  }
  function keys(e) {
    const t = document.activeElement; if (!layer.isConnected || $('dlg').open || /INPUT|TEXTAREA|SELECT/.test(t.tagName) && t.type !== 'color') return; const k = e.key.toLowerCase();
    if (typing) { if (k === 'escape') finish(); return; }
    if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) { e.preventDefault(); return k === 'y' || e.shiftKey ? step(redo, undo, 2) : step(undo, redo, 1); }
    if ((k === 'enter' || k === ' ') && t.classList?.contains('dobj')) { e.preventDefault(); return sel === t.dataset.id ? write(sel) : pick(t.dataset.id); }
    const b = sel && get(sel); if (!b) return; if (k === 'escape') return pick(null); if (b.lk) return;
    if (k === 'delete' || k === 'backspace') { e.preventDefault(); return doit('del'); }
    const d = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k]; if (d) { e.preventDefault(); const g = geo(b), n = e.shiftKey ? 20 : 4; change([[sel, store_(b, { ...g, x: g.x + d[0] * n, y: g.y + d[1] * n })]]); }
  }
  const files = async (list, where) => {
    const f = [...list].filter(x => /^image\//.test(x.type) || /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(x.name || '')); if (!f.length) return; toast(f.length > 1 ? 'Preparando as fotos…' : 'Preparando a foto…'); let bad = 0;
    for (const x of f.slice(0, 20)) { try { const p = await fotos.add(x); if (!alive) return; const k = 190 / Math.max(p.w, p.h); add({ k: 'f', n: p.name, b: 'redonda', q: Math.round(p.w / p.h * 1000) / 1000, w: p.w * k, h: p.h * k }, where); } catch { bad++; } }
    toast(bad ? `Não consegui abrir ${bad === 1 ? 'uma foto' : bad + ' fotos'}. Use fotos em JPG, PNG ou WebP.` : f.length > 1 ? 'Fotos colocadas.' : 'Foto colocada.');
  };
  const drop = e => { if (!e.dataTransfer?.files.length) return; e.preventDefault(); files(e.dataTransfer.files, at(e)); }, over = e => { if ([...e.dataTransfer?.types || []].includes('Files')) e.preventDefault(); };
  const paste = e => { if (layer.isConnected && !typing && e.clipboardData?.files.length) { e.preventDefault(); files(e.clipboardData.files); } };

  /* barra */
  const dots = (list, on, k, name) => list.map((c, i) => `<button type="button" class="dot" data-${k}="${c}" aria-pressed="${c === on}" aria-label="${name(c, i)}"><i style="background:${k === 'c' ? A.PAL[c][2] : c || 'linear-gradient(135deg,#fff 46%,#a83e63 46% 54%,#fff 54%)'};border:1px solid var(--line)"></i></button>`).join('');
  const B = (b, t, on) => `<button type="button" data-b="${b}" ${on === undefined ? '' : `aria-pressed="${!!on}"`}>${t}</button>`;
  function tools() {
    if (!bar) return; const b = sel && get(sel), box = bar.lastElementChild; box.hidden = !b; bar.querySelector('.dtip').hidden = !!b; if (!b) { box.dataset.h = box.innerHTML = ''; return; }
    const colors = Object.keys(A.PAL), h = b.lk ? `<span class="mute">Preso no lugar</span>${B('lock', 'Soltar')}${B('del', 'Excluir')}` : [B('del', 'Excluir'),
      b.k === 't' ? `${B('write', 'Escrever')}<select data-f="f" aria-label="Fonte">${fontGroups().map(([n, l]) => `<optgroup label="${n}">${l.map(f => `<option ${f === b.f ? 'selected' : ''}>${f}</option>`).join('')}</optgroup>`).join('')}</select>${B('less', '<span aria-hidden="true">A−</span><span class="sr">Diminuir letra</span>')}${B('more', '<span aria-hidden="true">A+</span><span class="sr">Aumentar letra</span>')}${B('bo', '<b>N</b><span class="sr">egrito</span>', b.bo)}${B('it', '<i>I</i><span class="sr">tálico</span>', b.it)}${B('un', '<u>S</u><span class="sr">ublinhado</span>', b.un)}${B('al', { e: 'À esquerda', d: 'À direita' }[b.al] || 'No centro')}<span class="dset"><small>Letra</small>${dots(TEXTS, b.tc, 't', (c, i) => 'Letra ' + TNAMES[i])}<input type="color" data-f="tc" value="${b.tc}" aria-label="Outra cor de letra"></span><span class="dset"><small>Marca-texto</small>${dots(MARKS, b.hl, 'm', (c, i) => ['Sem marca-texto', 'Amarelo', 'Rosa', 'Verde', 'Azul', 'Lilás'][i])}</span><select data-f="n" aria-label="Fundo">${Object.entries(A.BOXES).map(([k, n]) => `<option value="${k}" ${k === (b.n || '') ? 'selected' : ''}>${n}</option>`).join('')}</select>` : '',
      b.k === 'f' ? `<select data-f="b" aria-label="Formato da foto">${Object.entries(SHAPES).map(([k, n]) => `<option value="${k}" ${k === b.b ? 'selected' : ''}>${n}</option>`).join('')}</select>` : '',
      'siwm'.includes(b.k) || (b.k === 't' && b.n) ? `<span class="dset"><small>Cor</small>${dots(colors, b.c, 'c', c => A.PAL[c][0])}</span>` : '',
      B('front', 'Para frente') + B('back', 'Para trás') + B('dup', 'Duplicar') + B('lock', 'Prender')].join('');
    if (box.dataset.h !== h) { const x = box.scrollLeft; box.dataset.h = h; box.innerHTML = h; box.scrollLeft = x; }
  }
  function doit(k) {
    if (k === 'undo') return step(undo, redo, 1); if (k === 'redo') return step(redo, undo, 2); if (k === 'done') return edit(false);
    if (k === 'stickers' || k === 'tape' || k === 'frame' || k === 'emoji' || k === 'text') { finish(); return k === 'text' ? textWindow(add, write, choose, o.ink?.() || '#2b1a22') : library(k, add); } if (k === 'note') { const id = add({ k: 't', n: 'nota', c: color, t: '', f: prefs().fHand, s: 22, w: 170, h: 150, tc: '#2b1a22' }); return write(id); }
    if (k === 'photo') return bar.querySelector('input[type=file]').click();
    const b = sel && get(sel); if (!b) return; if (k === 'write') return write(sel); if (k !== 'less' && k !== 'more' && typing) finish();
    if (k === 'less' || k === 'more') return set({ s: Math.round(Math.min(300, Math.max(8, b.s * (k === 'more' ? 1.12 : .89))) * 10) / 10 });
    if (k === 'bo' || k === 'it' || k === 'un') return set({ [k]: !b[k] }); if (k === 'al') return set({ al: { e: 'c', d: 'e' }[b.al] || 'd' });
    if (k === 'front') return set({ z: top() }); if (k === 'back') return set({ z: Math.min(0, ...objects(o.page).map(x => x.z)) - 1 }); if (k === 'lock') return set({ lk: !b.lk });
    if (k === 'del') { const id = sel; sel = null; change([[id, { gone: true }]]); tools(); return toast('Peça excluída.', () => { store.edit('decor/' + id, { gone: false }); sync(); }); }
    if (k === 'dup') { const { id: _, ...v } = store.get('decor/' + sel), g = geo(b), id = uid(); change([[id, { ...v, ...store_(b, { ...g, x: g.x + 24, y: g.y + 24 }), z: top(), at: Date.now(), gone: false }]]); pick(id); }
  }
  function edit(on) {
    if (on === editing) return; if (!on) { finish(); sel = null; } editing = on; layer.classList.toggle('on', on); host.classList.toggle('decorating', on); document.body.classList.toggle('decor-on', on);
    if (on) {
      bar = document.createElement('div'); bar.className = 'dbar'; bar.innerHTML = `<div class="dtop"><button type="button" data-b="undo" aria-label="Desfazer">${icon('undo')}</button><button type="button" data-b="redo" aria-label="Refazer">${icon('redo')}</button>${o.stay ? '' : '<b>Decorar</b><button type="button" class="main" data-b="done">Pronto</button>'}</div><div class="dkit" role="toolbar" aria-label="Decorar">${[['stickers', 'Adesivos', 'a_adesivo'], ['text', 'Texto', 'a_texto'], ['note', 'Nota', 'a_nota'], ['photo', 'Foto', 'a_foto'], ['tape', 'Fita', 'a_fita'], ['frame', 'Moldura', 'a_moldura'], ['emoji', 'Emoji', 'a_emoji']].map(([k, t, i]) => B(k, icon(i) + `<span>${t}</span>`)).join('')}<input type="file" accept="image/*" multiple hidden></div><p class="mute dtip">Escolha o que colocar. Depois arraste para mover, puxe o canto para mudar o tamanho e use a setinha para girar. Para excluir, toque na peça e depois no X.</p><div class="drow dopt" role="toolbar" aria-label="Peça escolhida" hidden></div>`;
      bar.onpointerdown = e => { if (typing && e.target.closest('button')) e.preventDefault(); };
      bar.onclick = e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (d.b) doit(d.b); else if (d.c) set({ c: color = d.c }); else if (d.t) set({ tc: d.t }); else if ('m' in d) set({ hl: d.m }); };
      bar.addEventListener('change', e => { const t = e.target; if (t.type === 'file') { files(t.files); t.value = ''; } else if (t.dataset.f && sel) { const v = t.value, b = get(sel), q = num(b.q, .1, 10, b.w / b.h); set({ [t.dataset.f]: v, ...(t.dataset.f === 'b' && { h: Math.round(v === 'circulo' || v === 'coracao' ? b.w : v === 'polaroid' ? b.w * .89 / q + b.w * .255 : b.w / q) }), ...(t.dataset.f === 'n' && v && !A.PAL[get(sel).c] && { c: color }) }); } });
      o.bar(bar); addEventListener('keydown', keys); addEventListener('paste', paste); host.addEventListener('drop', drop); host.addEventListener('dragover', over);
      if (!W) for (const x of host.children) if (x !== layer && !x.contains(bar)) x.inert = true;
    } else { bar?.remove(); bar = null; off(); if (!W) for (const x of host.children) x.inert = false; }
    sync(); tools(); o.done?.(on);
  }
  const off = () => { removeEventListener('keydown', keys); removeEventListener('paste', paste); host.removeEventListener('drop', drop); host.removeEventListener('dragover', over); };
  layer.onpointerdown = down; layer.onpointermove = move; layer.onpointerup = layer.onpointercancel = up;
  layer.addEventListener('touchstart', e => { if (act || e.target.closest('.dobj:not(.lk):not(.typing),.dh')) e.preventDefault(); }, { passive: false });
  const ro = new ResizeObserver(() => { if (!act) sync(); }); ro.observe(host);
  document.fonts?.ready.then(() => alive && sync()); sync();
  const choose = id => { sync(); pick(id); const b = get(id); if (b?.k === 't') { refit(id); document.fonts?.load(`500 20px "${b.f}"`).then(() => alive && refit(id), () => {}); } };
  return { edit, sync, choose, get editing() { return editing; }, destroy() { if (typing) finish(); alive = false; ro.disconnect(); clearTimeout(retry); off(); bar?.remove(); layer.remove(); if (editing) document.body.classList.remove('decor-on'); } };
}

/* biblioteca */
let color = 'rosa', group = '';
function library(kind, add) {
  const im = (s, w) => `<img alt="" src="${A.uri(s)}" ${w ? `style="width:${w}px"` : ''}>`, cap = { stickers: 'Adesivos', tape: 'Fitas', frame: 'Molduras', emoji: 'Emojis' }[kind], tabs = [...Object.keys(A.GROUPS), 'Ícones'];
  if (!tabs.includes(group)) group = tabs[0];
  const body = () => {
    if (kind === 'stickers') return group === 'Ícones' ? `<div class="lib">${Object.entries(A.ICONS).map(([k, n]) => `<button type="button" data-i="${k}" aria-label="${n}">${im(A.iconArt(k, color))}</button>`).join('')}</div>` : `<div class="lib">${Object.entries(A.GROUPS[group]).map(([k, [n]]) => `<button type="button" data-s="${k}" aria-label="${n}">${im(A.sticker(k, color))}</button>`).join('')}</div>`;
    if (kind === 'tape') return `<div class="lib wide">${Object.entries(A.TAPES).map(([k, n]) => `<button type="button" data-w="${k}" aria-label="${n}">${im(A.tape(k, color, 190, 30))}</button>`).join('')}</div>`;
    if (kind === 'frame') return `<div class="lib wide">${Object.entries(A.FRAMES).map(([k, n]) => `<button type="button" data-fr="${k}" aria-label="${n}">${im(A.frame(k, color, 180, 120))}</button>`).join('')}</div>`;
    return `<form class="row" id="eform" style="flex-wrap:nowrap"><input name="t" maxlength="12" autocomplete="off" placeholder="Outro emoji do seu teclado" aria-label="Outro emoji do seu teclado"><button>Colocar</button></form><div class="lib emo">${A.EMOJIS.map(e => `<button type="button" data-e="${e}">${e}</button>`).join('')}</div>`;
  };
  const draw = () => { $('libb').innerHTML = body(); document.querySelectorAll('#libt [data-g]').forEach(b => b.setAttribute('aria-pressed', b.dataset.g === group)); document.querySelectorAll('#libc [data-c]').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === color)); };
  show(`<div class="edit libd">${head(cap)}${kind === 'emoji' ? '' : `<div class="row" id="libc" role="group" aria-label="Cor" style="gap:2px">${Object.entries(A.PAL).map(([k, p]) => `<button type="button" class="dot" data-c="${k}" aria-label="${p[0]}"><i style="background:${p[2]}"></i></button>`).join('')}</div>`}${kind === 'stickers' ? `<div class="seg" id="libt" role="group" aria-label="Tipo" style="margin:0">${tabs.map(t => `<button type="button" data-g="${t}">${t}</button>`).join('')}</div>` : ''}<div id="libb"></div></div>`, () => {
    draw(); const place = p => { close(); add(p); };
    document.querySelector('.libd').onclick = e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if (d.c) { color = d.c; draw(); } else if (d.g) { group = d.g; draw(); }
      else if (d.s) place({ k: 's', n: d.s, c: color, w: 92, h: 92 }); else if (d.i) place({ k: 'i', n: d.i, c: color, w: 48, h: 48 }); else if (d.w) place({ k: 'w', n: d.w, c: color, w: 210, h: 28 }); else if (d.fr) place({ k: 'm', n: d.fr, c: color, w: 230, h: 160 }); else if (d.e) place({ k: 'e', n: d.e, w: 56, h: 56 });
    };
    if ($('eform')) $('eform').onsubmit = e => { e.preventDefault(); const t = e.target.t.value.trim(); if (t) place({ k: 'e', n: [...new Intl.Segmenter('pt', { granularity: 'grapheme' }).segment(t)][0].segment, w: 56, h: 56 }); };
  });
}

/* Escolha de letra e cor, usada ao digitar um texto e ao passar a escrita para texto.
   st: {f: fonte, tc: cor, ou '' para a cor automática}; see() roda a cada mudança. */
export const lettersHtml = (auto, mid = '') => `<div><b>Cor da letra</b><div class="row tcs" role="group" aria-label="Cor da letra">${auto ? '<button type="button" class="autoc" data-tc="">Automática</button>' : ''}${TEXTS.filter(c => auto || c !== '#ffffff').map(c => `<button type="button" class="dot" data-tc="${c}" aria-label="${TNAMES[TEXTS.indexOf(c)]}"><i style="background:${c};border:1px solid var(--line)"></i></button>`).join('')}<input type="color" class="ownt" aria-label="Outra cor"></div></div>${mid}${fontGroups().map(([n, l]) => `<div><b>${n}</b><div class="fonts" role="group" aria-label="${n}">${l.map(f => `<button type="button" data-ft="${f}" style="font-family:'${f}',cursive">${f}</button>`).join('')}</div></div>`).join('')}`;
export function letters(box, st, see) {
  const own = box.querySelector('.ownt'), go = () => {
    box.querySelectorAll('[data-ft]').forEach(b => b.setAttribute('aria-pressed', b.dataset.ft === st.f)); box.querySelectorAll('[data-tc]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tc === st.tc));
    own.classList.toggle('on', !!st.tc && !TEXTS.includes(st.tc)); if (st.tc) own.value = st.tc; see();
  };
  fonts().forEach(loadFont); own.oninput = () => { st.tc = own.value; go(); };
  box.addEventListener('click', e => { const b = e.target.closest('[data-ft],[data-tc]'); if (!b) return; if (b.dataset.ft) st.f = b.dataset.ft; else st.tc = b.dataset.tc; go(); }); go();
}
/* Texto: escrever já vendo a letra e a cor. A última escolha fica em config/prefs (txFont, txColor, txSize). */
const SIZES = { titulo: ['Título', 42, 300, 56], sub: ['Subtítulo', 28, 260, 40], texto: ['Texto', 18, 240, 28] };
function textWindow(add, write, choose, ink) {
  const o = prefs(), pale = c => contrast(c, '#ffffff') < 3, last = hex(o.txColor, '');
  // uma cor guardada que sumiria neste fundo (letra escura no tema escuro, branca no claro) volta para a automática
  const st = { f: fonts().includes(o.txFont) ? o.txFont : o.fHand, tc: last && (pale(ink) ? !pale(last) : contrast(last, '#ffffff') < 1.3) ? '' : last, z: o.txSize in SIZES ? o.txSize : 'sub' }, was = { ...st };
  const P = [...new Set([...(o.phrases || []), ...PHRASES])], papers = () => Object.entries(A.BOXES).filter(([k]) => k).map(([k, n]) => `<button type="button" data-bx="${k}"><img alt="" src="${A.uri(A.box(k, color, 130, ['etiqueta', 'faixa'].includes(k) ? 44 : 96))}"><small>${n}</small></button>`).join('');
  show(`<div class="edit" id="txw">${head('Texto')}<label>Escreva<textarea id="txt" rows="2" maxlength="4000" placeholder="Escreva aqui"></textarea></label>
${lettersHtml(true, `<div><b>Tamanho</b><div class="seg" role="group" aria-label="Tamanho" style="margin-top:6px">${Object.entries(SIZES).map(([k, [n]]) => `<button type="button" data-tx="${k}">${n}</button>`).join('')}</div></div>`)}
<details id="txp"><summary>Colocar em um papel ou etiqueta</summary><div class="row" id="txc" role="group" aria-label="Cor do papel" style="gap:2px">${Object.entries(A.PAL).map(([k, p]) => `<button type="button" class="dot" data-c="${k}" aria-label="${p[0]}"><i style="background:${p[2]}"></i></button>`).join('')}</div><div class="lib wide" id="txb"></div></details>
<details id="txf"><summary>Frases prontas</summary><div class="pick">${P.map((t, i) => `<button type="button" data-ph="${i}"><span>${esc(t)}</span></button>`).join('')}</div></details>
<div class="row between foot"><span class="mute" id="txh"></span><button type="button" class="main" id="txgo">Colocar na página</button></div></div>`, () => {
    const box = $('txw'), T = $('txt'), q = s => box.querySelectorAll(s);
    const see = () => {
      const c = st.tc || ink, bg = pale(c) ? '#4a2636' : '#fff'; T.style.cssText = `font:500 ${{ titulo: 34, sub: 26, texto: 19 }[st.z]}px/1.3 '${st.f}',cursive;color:${c};background:${bg}`;
      q('[data-ph] span').forEach(s => { s.style.cssText = `font:500 23px/1.25 '${st.f}',cursive`; }); q('[data-tx]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tx === st.z)); q('[data-c]').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === color));
      $('txb').innerHTML = papers(); $('txf').hidden = !!T.value.trim(); $('txh').textContent = T.value.trim() ? '' : 'Se preferir, coloque vazio e escreva direto na página.';
    };
    const place = p => {
      const t = p.t ?? T.value.trim(); if (st.f !== was.f || st.tc !== was.tc || st.z !== was.z) setPrefs({ txFont: st.f, txColor: st.tc, txSize: st.z });
      close(); const id = add({ k: 't', n: '', c: color, f: st.f, ...(st.tc && { tc: st.tc }), ...p, t }); t ? choose(id) : write(id);
    };
    letters(box, st, see); T.oninput = see;
    box.addEventListener('click', e => {
      const d = e.target.closest('button')?.dataset; if (!d) return; const [, s, w, h] = SIZES[st.z];
      if (d.tx) { st.z = d.tx; see(); } else if (d.c) { color = d.c; see(); }
      else if (d.bx) place({ n: d.bx, s: 22, w: 170, h: ['etiqueta', 'faixa'].includes(d.bx) ? 42 : 130 });
      else if (d.ph) place({ t: P[d.ph], s: Math.max(18, s), w, h }); else if (e.target.closest('#txgo')) place({ s, w, h, ...(st.z === 'texto' && { al: 'e' }) });
    });
  });
}

/* Desenha as peças de uma folha em um canvas (PDF e imagem). g já está em unidades da folha. */
const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
export async function paint(g, page) {
  let lost = 0;
  for (const b of objects(page)) {
    let pic = null; if (b.k === 'f') { try { pic = await image(await fotos.url(b.n)); } catch { lost++; continue; } } else if (b.k !== 'e') { const s = art(b); if (s) pic = await image(A.uri(s)); }
    if (b.k === 't') { loadFont(b.f); await document.fonts.load(`${b.it ? 'italic ' : ''}${b.bo ? 700 : 500} 40px "${b.f}"`, b.t).catch(() => {}); }
    g.save(); g.translate(b.x, b.y); g.rotate(b.r * Math.PI / 180); g.translate(-b.w / 2, -b.h / 2);
    if (b.k === 'f') photoTo(g, b, pic); else if (pic) g.drawImage(pic, 0, 0, b.w, b.h);
    if (b.k === 'e') { g.font = `${b.w * .8}px sans-serif`; g.fillStyle = '#000'; g.textAlign = 'center'; const m = g.measureText(b.n); g.textBaseline = 'alphabetic'; g.fillText(b.n, b.w / 2, b.h / 2 + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2); }
    if (b.k === 't') textTo(g, b); g.restore();
  }
  return lost;
}
function photoTo(g, b, i) {
  const p = polar(b) || { t: 0, l: 0, r: 0, b: 0 }, w = b.w - p.l - p.r, h = b.h - p.t - p.b, c = new Path2D();
  if (b.b === 'polaroid') { g.fillStyle = 'rgba(43,26,34,.14)'; g.fillRect(2, 4, b.w, b.h); g.fillStyle = '#fff'; g.fillRect(0, 0, b.w, b.h); }
  if (b.b === 'circulo') c.ellipse(b.w / 2, b.h / 2, b.w / 2, b.h / 2, 0, 0, 7); else if (b.b === 'coracao') c.addPath(new Path2D(HEART), new DOMMatrix([b.w / 100, 0, 0, b.h / 100, 0, 0])); else c.roundRect(p.l, p.t, w, h, b.b === 'redonda' ? Math.min(b.w, b.h) * .07 : 0);
  g.clip(c); const k = Math.max(w / i.naturalWidth, h / i.naturalHeight), sw = w / k, sh = h / k; g.drawImage(i, (i.naturalWidth - sw) / 2, (i.naturalHeight - sh) / 2, sw, sh, p.l, p.t, w, h);
}
function textTo(g, b) {
  const p = pad(b), max = b.w - p.l - p.r, lh = b.s * LH; g.font = `${b.it ? 'italic ' : ''}${b.bo ? 700 : 500} ${b.s}px "${b.f}",cursive`; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  const rows = []; for (const para of b.t.split('\n')) { let row = ''; for (let w of para.split(/(?<=\s)/)) { while (g.measureText(w.trimEnd()).width > max && w.length > 1) { if (row) { rows.push(row); row = ''; } let n = w.length; while (n > 1 && g.measureText(w.slice(0, n)).width > max) n--; rows.push(w.slice(0, n)); w = w.slice(n); } if (row && g.measureText((row + w).trimEnd()).width > max + .5) { rows.push(row); row = w; } else row += w; } rows.push(row); }
  const m = g.measureText('Mg'), up = m.fontBoundingBoxAscent, dn = m.fontBoundingBoxDescent; let y = Math.max(p.t, p.t + (b.h - p.t - p.b - rows.length * lh) / 2);
  for (const r of rows) { const s = r.trimEnd(), w = g.measureText(s).width, x = b.al === 'e' ? p.l : b.al === 'd' ? b.w - p.r - w : p.l + (max - w) / 2, base = y + (lh - up - dn) / 2 + up; if (b.hl && s) { g.fillStyle = b.hl; g.fillRect(x, base - up, w, up + dn); } g.fillStyle = b.tc; g.fillText(s, x, base); if (b.un && s) g.fillRect(x, base + b.s * .1, w, Math.max(1, b.s * .055)); y += lh; }
}
