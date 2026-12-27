/* Caneta: folhas escritas à mão.
   Folha: pages/<id> {title, paper, at, folder, about}. Pasta: folders/<id> {name, c, at, gone}; folha de pasta excluída volta para "Sem pasta".
   Traços: ink/<folha>_<n> {page, n, s:[{i, k, o, w, p}]}
   p = "x,y,pressão;..." em décimos de unidade, em uma folha lógica de 1000 x 1400.
   Camadas da folha, de baixo para cima: papel, peças coladas (mural.js), escrita e o traço do momento.
   k = c (caneta) ou m (marca-texto). Os traços são divididos em blocos para caber no banco. */
import { $, esc, icon, uid, toast, today } from '../util.js';
import * as store from '../store.js';
import { saveFile, native } from '../platform.js';
import * as escrita from '../escrita.js';
import { show, close, head } from '../formularios.js';
import { mural, paint, lettersHtml, letters, fonts } from '../mural.js';
import { prefs, setPrefs } from '../theme.js';
const W = 1000, H = 1400, LIMIT = 90000;
const INKS = { c: ['#2b1a22', '#8c1f45', '#c2456b', '#2f5fa8', '#3f6b39'], m: ['#ffd84d', '#ffa3c4', '#9be0c0', '#a9cdff', '#d9b8ff'] };
const NAMES = { '#2b1a22': 'Preto', '#8c1f45': 'Vinho', '#c2456b': 'Rosa', '#2f5fa8': 'Azul', '#3f6b39': 'Verde', '#ffd84d': 'Amarelo', '#ffa3c4': 'Rosa claro', '#9be0c0': 'Verde claro', '#a9cdff': 'Azul claro', '#d9b8ff': 'Lilás' };
const PAPER = { pautado: 'Pautado', quadriculado: 'Quadriculado', pontilhado: 'Pontilhado', liso: 'Liso' };
const tool = { k: 'c', c: '#2b1a22', m: '#ffd84d', wc: 3, wm: 22 };
let root = null, page = null, strokes = [], cur = null, undo = [], redo = [], pen = false, finger = false, lastPen = 0, scroll = null, base, live, sheetc, ro, erased = null, info = '', deco = null, picked = null, lasso = null, drag = null, filter = '', panel = ''; // panel: 'folhas' ou 'opcoes', o que está aberto. filter: '' todas, '-' sem pasta, ou a pasta aberta

const pages = () => store.list('pages').filter(p => !p.gone).sort((a, b) => (a.at || 0) - (b.at || 0));
const FOLDER_COLORS = { '#a83e63': 'Rosa', '#5e1730': 'Vinho', '#a5502c': 'Terracota', '#d9a21b': 'Amarelo', '#47703c': 'Verde', '#35648f': 'Azul', '#5f4a9c': 'Roxo', '#6b5a62': 'Cinza' };
const folders = () => store.list('folders').filter(f => !f.gone).sort((a, b) => (a.name || '').localeCompare(b.name || '', 'pt'));
const folderOf = p => { const f = p?.folder && store.get('folders/' + p.folder); return f && !f.gone ? p.folder : ''; };
const inView = p => !filter || (filter === '-' ? !folderOf(p) : folderOf(p) === filter);
const spotOf = f => `<i class="fdot" style="background:${f.c in FOLDER_COLORS ? f.c : '#a83e63'}"></i>`;
const pack = pts => pts.map(p => p.map((v, i) => Math.round(v * (i < 2 ? 10 : 100))).join()).join(';');
const unpack = s => s.split(';').map(t => { const [x, y, z] = t.split(',').map(Number); return [x / 10, y / 10, (z ?? 50) / 100]; }).filter(p => p.every(Number.isFinite));

export async function mount(el) {
  root = el; el.innerHTML = '<p>Abrindo suas folhas…</p>';
  await store.follow('pages', 'pages'); if (root !== el || !el.isConnected) return;
  const T = (k, ic, n) => `<button type="button" data-k="${k}">${icon(ic)}<span>${n}</span></button>`;
  el.innerHTML = `<div class="row between"><h1>Caneta</h1><div class="row"><button type="button" class="ibtn" id="pbtn" aria-expanded="false" aria-controls="plist">${icon('folhas')}<span></span></button><button type="button" class="main" id="pnew">Nova folha</button></div></div>
<div class="cpanel" id="plist" hidden><h3>Pastas</h3><div class="chips" id="folders" role="group" aria-label="Pastas"></div><h3>Folhas</h3><div class="leaves" id="sheets" role="group" aria-label="Folhas"></div><p class="mute" id="nosheet" hidden>Nenhuma folha aqui ainda. Toque em Nova folha para começar.</p></div>
<div id="work" hidden><div class="row ptop"><input data-l="folha" id="ptitle" class="big-in" aria-label="Nome da folha" maxlength="60" autocomplete="off"><button type="button" class="ibtn" id="obtn" aria-expanded="false" aria-controls="opts">${icon('mais')}<span>Opções da folha</span></button></div><p class="mute" id="pmeta" hidden></p>
<div class="cpanel" id="opts" hidden><div class="fields"><label>Pasta<select id="pfolder"></select></label><label>Papel<select id="paper">${Object.entries(PAPER).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label><label class="wide">Sobre o que é esta folha?<input data-l="folha-sobre" id="pabout" maxlength="120" autocomplete="off" placeholder="Ex.: aula de inglês sobre o passado"></label></div>
<label class="row"><input type="checkbox" id="fing">Desenhar com o dedo</label><p class="mute">Quando o planner reconhece a caneta, o dedo passa a rolar a página e a palma da mão não risca. Marque para o dedo também desenhar.</p>
<div class="row">${native ? '<button type="button" id="alltext">Passar a folha para texto</button>' : ''}<button type="button" id="pdf">Baixar em PDF</button><button type="button" class="quiet" id="del">Excluir folha</button></div></div>
<div class="tools" id="tools"><div class="tset"><div role="group" aria-label="Escrever">${T('c', 'caneta', 'Caneta')}${T('m', 'marca', 'Marca-texto')}${T('e', 'borracha', 'Borracha')}</div><div role="group" aria-label="Mexer no que escrevi">${T('s', 'selecionar', 'Selecionar')}</div><div role="group" aria-label="Textos, adesivos e fotos">${T('d', 'decorar', 'Decorar')}</div></div>
<div class="topts" id="topts"><span class="mute" id="ttip"></span><div class="row" id="selb" hidden><button type="button" id="sdup">Duplicar</button><button type="button" id="sdel">Apagar</button></div><span id="inks" role="group" aria-label="Cor"></span><input type="color" id="ownc" aria-label="Outra cor"><label class="thick">Espessura<input type="range" id="w" min="1" max="12" step="0.5"></label>${native ? '<button type="button" id="totext">Passar para texto</button>' : ''}</div>
<div class="hist"><button type="button" id="un" aria-label="Desfazer">${icon('undo')}</button><button type="button" id="re" aria-label="Refazer">${icon('redo')}</button></div></div>
<div class="sheet" id="sheet" role="img" aria-label="Folha para escrever à mão"><canvas></canvas><canvas></canvas><canvas></canvas></div><p class="mute" id="info" role="status" style="margin-top:8px"></p></div>`;
  [sheetc, base, live] = el.querySelectorAll('canvas');
  $('sheets').onclick = e => { const b = e.target.closest('button'); if (b) { panel = ''; b.dataset.p === page ? panels() : open(b.dataset.p); } };
  $('pnew').onclick = create; $('pbtn').onclick = () => { panel = panel === 'folhas' ? '' : 'folhas'; panels(); }; $('obtn').onclick = () => { panel = panel === 'opcoes' ? '' : 'opcoes'; panels(); };
  $('folders').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.f !== undefined) look(b.dataset.f); else folderForm(b.id === 'fedit' ? filter : null); };
  $('pfolder').onchange = e => { const v = e.target.value, to = page; if (v !== '+') return store.edit('pages/' + to, { folder: v }); refresh(['pages/']); folderForm(null, id => store.edit('pages/' + to, { folder: id })); };
  $('pabout').oninput = e => store.edit('pages/' + page, { about: e.target.value });
  $('ptitle').oninput = e => store.edit('pages/' + page, { title: e.target.value });
  $('paper').onchange = e => store.edit('pages/' + page, { paper: e.target.value });
  $('tools').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.closest('.dbar')) return; if (b.dataset.k) use(b.dataset.k); if (b.dataset.c) { if (tool.k === 's') recolor(b.dataset.c); else tool[tool.k] = b.dataset.c; } if (b.id === 'sdel') { swap([]); picked = null; sketch(); } if (b.id === 'sdup') moved({ dx: 40, dy: 40, k: 1 }, true); if (b.id === 'un') step(undo, redo); if (b.id === 're') step(redo, undo); bar(); };
  $('ownc').oninput = e => { tool[tool.k] = e.target.value; bar(); };
  $('w').oninput = e => { tool.k === 'm' ? tool.wm = e.target.value * 5 : tool.wc = +e.target.value; };
  $('fing').onchange = e => { finger = e.target.checked; };
  $('del').onclick = () => { const id = page; store.edit('pages/' + id, { gone: true }); page = null; const n = pages().filter(inView)[0]; n ? open(n.id) : shut(); toast('Folha excluída.', () => { store.edit('pages/' + id, { gone: false }); open(id); }); };
  $('pdf').onclick = pdf; if (native) { $('totext').onclick = toText; $('alltext').onclick = () => { picked = null; sketch(); bar(); toText(); }; } $('fing').checked = finger;
  const s = $('sheet'); s.onpointerdown = down; s.onpointermove = move; s.onpointerup = s.onpointercancel = up; s.oncontextmenu = e => e.preventDefault();
  s.addEventListener('touchstart', e => { if (tool.k !== 'd') e.preventDefault(); }, { passive: false });
  ro = new ResizeObserver(size); ro.observe(s); addEventListener('keydown', keys); if (tool.k === 'd') tool.k = 'c';
  const f = pages(); const id = f.some(p => p.id === page) ? page : f[f.length - 1]?.id; page = null; id ? open(id) : refresh(['pages/']); bar();
}
export function route(id) { if (!id || id === page) return; root && $('work') ? open(id) : page = id; }
export function leave() { panel = ''; ro?.disconnect(); removeEventListener('keydown', keys); if (cur) commit(); picked = lasso = drag = null; deco?.destroy(); deco = null; root = null; }
function use(k) { tool.k = k; picked = lasso = null; sketch(); $('sheet').classList.toggle('deco', k === 'd'); deco?.edit(k === 'd'); }
function keys(e) { if (tool.k === 'd' || $('dlg').open) return; if ((e.key === 'Delete' || e.key === 'Backspace') && picked && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { swap([]); picked = null; sketch(); return bar(); } if (!(e.ctrlKey || e.metaKey) || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return; const k = e.key.toLowerCase(); if (k === 'z') { e.preventDefault(); e.shiftKey ? step(redo, undo) : step(undo, redo); } if (k === 'y') { e.preventDefault(); step(redo, undo); } }
const panels = () => { const none = $('work').hidden, l = none || panel === 'folhas', o = !none && panel === 'opcoes'; $('plist').hidden = !l; $('opts').hidden = !o; $('pbtn').setAttribute('aria-expanded', l); $('obtn').setAttribute('aria-expanded', o); };
function create() { panel = ''; const id = uid(); store.edit('pages/' + id, { title: 'Folha ' + (pages().length + 1), paper: 'pautado', at: Date.now(), ...(folder(filter) && { folder: filter }) }); open(id); }
const folder = id => folders().find(f => f.id === id);
function shut() { if (cur) commit(); page = null; undo = []; redo = []; strokes = []; picked = lasso = drag = null; if (tool.k === 'd') tool.k = 'c'; $('sheet').classList.remove('deco'); deco?.destroy(); deco = null; refresh(['pages/']); bar(); }
function look(f) { filter = f; const l = pages().filter(inView); if (l.some(p => p.id === page)) return refresh(['pages/']); l.length ? open(l[l.length - 1].id) : shut(); }
function open(id) { if (cur) commit(); page = id; undo = []; redo = []; strokes = []; picked = lasso = drag = null; if (tool.k === 'd') tool.k = 'c'; $('sheet').classList.remove('deco'); deco?.destroy(); deco = mural($('sheet'), { page: 'caneta/' + id, size: [W, H], z: 2, bar: x => $('tools').append(x), done: on => { $('tools').classList.toggle('deco', on); if (!on && tool.k === 'd') { tool.k = 'c'; $('sheet').classList.remove('deco'); bar(); } } }); $('sheet').insertBefore($('sheet').querySelector('.dlayer'), base); store.follow('ink', 'ink', q => q.where('page', '==', id), id); load(); refresh(['pages/']); bar(); }
function load() { strokes = store.list('ink').filter(b => b.page === page).sort((a, b) => a.n - b.n).flatMap(b => (b.s || []).map(s => ({ ...s, n: b.n, pts: unpack(s.p) }))); draw(); }
const saved = () => store.list('ink').filter(b => b.page === page).flatMap(b => (b.s || []).map(s => s.i)).sort().join();
export function refresh(paths) {
  if (!root?.isConnected || !$('sheets')) return;
  if (paths.some(p => /^(pages|folders)\//.test(p))) {
    const every = pages(), p = every.find(x => x.id === page), F = folders();
    if (filter && (filter === '-' ? !F.length : !folder(filter))) { filter = ''; if (!p && every.length) return open(every[every.length - 1].id); }
    if (p && !inView(p)) filter = folderOf(p);
    const all = every.filter(inView), n = f => every.filter(x => folderOf(x) === f).length, chip = (f, t, c = '') => `<button type="button" data-f="${esc(f)}" aria-pressed="${f === filter}">${c}${t}</button>`;
    $('folders').innerHTML = (F.length ? chip('', `Todas <small>${every.length}</small>`) + F.map(f => chip(f.id, `${esc(f.name)} <small>${n(f.id)}</small>`, spotOf(f))).join('') + chip('-', `Sem pasta <small>${n('')}</small>`) : '') + `${folder(filter) ? '<button type="button" id="fedit">Editar pasta</button>' : ''}<button type="button" id="fnew">Nova pasta</button>`;
    $('pfolder').innerHTML = `<option value="">Sem pasta</option>${F.map(f => `<option value="${esc(f.id)}">${esc(f.name)}</option>`).join('')}<option value="+">Nova pasta…</option>`; $('pfolder').value = folderOf(p); $('nosheet').hidden = !!all.length;
    $('sheets').innerHTML = all.map(x => `<button type="button" data-p="${esc(x.id)}" aria-pressed="${x.id === page}">${!filter && folderOf(x) ? spotOf(folder(x.folder)) : ''}<b data-l="folha">${esc(x.title || 'Sem nome')}</b>${x.about ? `<small data-l="folha-sobre">${esc(x.about)}</small>` : ''}</button>`).join('');
    $('pbtn').lastElementChild.innerHTML = `Minhas folhas <small>${every.length}</small>`; const box = p && folder(folderOf(p)), meta = [box && spotOf(box) + esc(box.name), p?.about && esc(p.about)].filter(Boolean).join(' · '); $('pmeta').innerHTML = meta; $('pmeta').hidden = !meta;
    $('work').hidden = !p; panels(); if (p) { if (document.activeElement !== $('ptitle')) $('ptitle').value = p.title || ''; if (document.activeElement !== $('pabout')) $('pabout').value = p.about || ''; $('paper').value = p.paper in PAPER ? p.paper : 'liso'; size(); }
  }
  if (paths.some(x => x.startsWith('decor/'))) deco?.sync();
  if (!cur && !erased && !drag && page && paths.some(x => x.startsWith('ink/' + page + '_')) && saved() !== strokes.map(s => s.i).sort().join()) { picked = null; load(); sketch(); }
  $('un').disabled = !undo.length; $('re').disabled = !redo.length;
}
function folderForm(id, then) {
  const f = id ? folder(id) : { name: '', c: Object.keys(FOLDER_COLORS)[folders().length % 8] }; if (!f) return; let c = f.c;
  show(`<form class="edit" novalidate>${head(id ? 'Editar pasta' : 'Nova pasta')}<label>Nome<input data-l="pasta" name="name" maxlength="40" autocomplete="off" value="${esc(f.name)}" placeholder="Ex.: Inglês" ${id ? '' : 'autofocus'}></label><div><b>Cor</b><div class="row" id="fcs" style="gap:2px">${Object.entries(FOLDER_COLORS).map(([k, n]) => `<button type="button" class="dot" data-c="${k}" aria-pressed="${k === c}" aria-label="${n}"><i style="background:${k}"></i></button>`).join('')}</div></div><p id="fmsg" role="alert"></p><div class="row between foot"><div>${id ? '<button type="button" id="fdel">Excluir pasta</button>' : ''}</div><button class="main">${id ? 'Salvar' : 'Criar pasta'}</button></div></form>`, () => {
    $('fcs').onclick = e => { const b = e.target.closest('button'); if (!b) return; c = b.dataset.c; $('fcs').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); };
    document.querySelector('#dlg form').onsubmit = e => {
      e.preventDefault(); const name = e.target.elements.name.value.trim(), no = t => { $('fmsg').textContent = t; e.target.elements.name.focus(); }; if (!name) return no('Dê um nome à pasta.');
      if (folders().some(x => x.id !== id && x.name.toLowerCase() === name.toLowerCase())) return no('Já existe uma pasta com esse nome.');
      const to = id || uid(); close(); store.edit('folders/' + to, { name, c, ...(id ? {} : { at: Date.now(), gone: false }) }); if (!id) then ? then(to) : look(to);
    };
    if ($('fdel')) $('fdel').onclick = () => { close(); store.edit('folders/' + id, { gone: true }); toast('Pasta excluída. As folhas dela ficaram em Sem pasta.', () => store.edit('folders/' + id, { gone: false })); };
  });
}
function bar() {
  if (!$('tools')) return;
  $('tools').querySelectorAll('[data-k]').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === tool.k));
  const has = !!(tool.k === 's' && picked), pen_ = !!INKS[tool.k]; $('inks').hidden = !pen_ && !has; $('ownc').hidden = $('w').closest('label').hidden = !pen_; if (pen_) $('ownc').value = tool[tool.k]; $('selb').hidden = !has; if ($('totext')) { $('totext').hidden = tool.k !== 'c' && tool.k !== 's'; $('totext').classList.toggle('late', !has); }
  $('ttip').textContent = tool.k === 'e' ? 'Passe por cima do traço para apagar.' : tool.k === 's' && !has ? 'Circule o que você quer mexer.' : ''; $('ttip').hidden = !$('ttip').textContent;
  $('inks').innerHTML = (INKS[tool.k] || INKS.c).map(c => `<button type="button" class="dot" data-c="${c}" aria-pressed="${tool[tool.k] === c}" aria-label="${NAMES[c]}"><i style="background:${c}"></i></button>`).join('');
  $('w').value = tool.k === 'm' ? tool.wm / 5 : tool.wc; $('un').disabled = !undo.length; $('re').disabled = !redo.length; $('info').textContent = info;
}
/* desenho */
function size() { if (!$('sheet')) return; const w = $('sheet').clientWidth; if (!w) return; const px = Math.round(w * Math.min(devicePixelRatio || 1, 2.5)); if (base.width !== px) for (const c of [sheetc, base, live]) { c.width = px; c.height = Math.round(px * H / W); } draw(); }
function paper(g, kind) {
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.strokeStyle = g.fillStyle = '#e3cfd8'; g.lineWidth = 1.2; g.beginPath();
  if (kind === 'pautado' || kind === 'quadriculado') for (let y = 100; y < H; y += 40) { g.moveTo(0, y); g.lineTo(W, y); }
  if (kind === 'quadriculado') { for (let y = 60; y > 0; y -= 40) { g.moveTo(0, y); g.lineTo(W, y); } for (let x = 20; x < W; x += 40) { g.moveTo(x, 0); g.lineTo(x, H); } }
  g.stroke(); if (kind === 'pontilhado') for (let y = 40; y < H; y += 40) for (let x = 40; x < W; x += 40) { g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill(); }
}
function ink(g, s) {
  const p = s.pts; if (!p.length) return; g.save(); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = /^#[0-9a-f]{6}$/i.test(s.o) ? s.o : '#2b1a22';
  if (s.k === 'm') { g.globalAlpha = .45; g.globalCompositeOperation = 'multiply'; g.lineWidth = s.w; g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (const q of p) g.lineTo(q[0] + .01, q[1]); g.stroke(); }
  else if (p.length === 1) { g.beginPath(); g.arc(p[0][0], p[0][1], s.w * (.4 + p[0][2]) / 2, 0, 7); g.fill(); }
  else for (let i = 1; i < p.length; i++) { // curva suave, com a largura seguindo a pressão
    const a = p[i - 1], b = p[i], m = i > 1 ? [(p[i - 2][0] + a[0]) / 2, (p[i - 2][1] + a[1]) / 2] : a, n = i < p.length - 1 ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : b;
    g.lineWidth = s.w * (.4 + (a[2] + b[2]) / 2 * 1.2); g.beginPath(); g.moveTo(m[0], m[1]); g.quadraticCurveTo(a[0], a[1], n[0], n[1]); g.stroke();
  }
  g.restore();
}
const scaled = c => { const g = c.getContext('2d'); g.setTransform(c.width / W, 0, 0, c.width / W, 0, 0); return g; };
function draw() { if (!base?.width || !root) return; paper(scaled(sheetc), store.get('pages/' + page)?.paper); const g = scaled(base); g.clearRect(0, 0, W, H); for (const s of strokes) if (!drag || !picked?.has(s.i)) ink(g, s); }
let frame = 0; function sketch() { if (frame) return; frame = requestAnimationFrame(() => { frame = 0; const g = live.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, live.width, live.height); if (cur) ink(scaled(live), cur); if (tool.k === 's') choice(scaled(live)); }); }
/* entrada */
const at = e => { const r = $('sheet').getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H, e.pointerType === 'mouse' || !e.pressure ? .5 : e.pressure]; };
function down(e) {
  if (tool.k === 'd') return;
  if (e.pointerType === 'pen') {
    lastPen = Date.now(); if (!pen) { pen = true; }
    if (cur && cur.type !== 'pen') { cur = null; sketch(); } scroll = null;
  }
  if (e.pointerType === 'touch') { if (cur || erased || lasso || drag || Date.now() - lastPen < 400) return; if (pen && !finger) { scroll = { id: e.pointerId, y: e.clientY }; $('sheet').setPointerCapture(e.pointerId); return; } }
  if (cur || erased || lasso || drag || (e.pointerType === 'mouse' && e.button)) return;
  e.preventDefault(); document.activeElement?.blur?.(); $('sheet').setPointerCapture(e.pointerId);
  if (tool.k === 's' && !(e.buttons & 34 && e.pointerType === 'pen')) return grab(e);
  if (tool.k === 'e' || e.buttons & 34 && e.pointerType === 'pen') { erased = { id: e.pointerId, gone: [] }; rub(at(e)); return; }
  cur = { id: e.pointerId, type: e.pointerType, i: uid(), k: tool.k, o: tool[tool.k], w: tool.k === 'm' ? tool.wm : tool.wc, pts: [at(e)], lo: 1, hi: 0 }; sketch();
}
function move(e) {
  if (lasso?.id === e.pointerId) { const q = at(e); lasso.p.push([q[0], q[1]]); if (e.pointerType === 'pen') lastPen = Date.now(); return sketch(); }
  if (drag?.id === e.pointerId) { const q = at(e), b = drag.b; if (e.pointerType === 'pen') lastPen = Date.now(); if (drag.z) drag.t = { dx: 0, dy: 0, k: Math.min(6, Math.max(.2, ((q[0] - b.x) * (drag.q[0] - b.x) + (q[1] - b.y) * (drag.q[1] - b.y)) / ((drag.q[0] - b.x) ** 2 + (drag.q[1] - b.y) ** 2 || 1))) }; else drag.t = { dx: q[0] - drag.q[0], dy: q[1] - drag.q[1], k: 1 }; return sketch(); }
  if (scroll?.id === e.pointerId) { scrollBy(0, scroll.y - e.clientY); scroll.y = e.clientY; return; }
  if (erased?.id === e.pointerId) { rub(at(e)); return; }
  if (cur?.id !== e.pointerId) return; const all = e.getCoalescedEvents?.() || []; if (e.pointerType === 'pen') lastPen = Date.now();
  for (const q of all.length ? all : [e]) { const p = at(q), l = cur.pts[cur.pts.length - 1]; cur.lo = Math.min(cur.lo, q.pressure); cur.hi = Math.max(cur.hi, q.pressure); if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 1.2) cur.pts.push(p); }
  if (cur.pts.length > 4000) { const c = cur; commit(); cur = { ...c, i: uid(), pts: [c.pts[c.pts.length - 1]] }; } sketch();
}
function up(e) {
  if (lasso?.id === e.pointerId) { const p = lasso.p; lasso = null; choose(p); sketch(); return bar(); }
  if (drag?.id === e.pointerId) { const t = drag.t; drag = null; if (t && (Math.hypot(t.dx, t.dy) > 2 || Math.abs(t.k - 1) > .01)) moved(t); else { draw(); sketch(); } return bar(); }
  if (scroll?.id === e.pointerId) { scroll = null; return; }
  if (erased?.id === e.pointerId) { const g = erased.gone; erased = null; if (g.length) { undo.push({ add: [], del: g }); redo = []; save(g.map(s => s.n)); } bar(); return; }
  if (cur?.id !== e.pointerId) return;
  if (e.type === 'pointercancel' && cur.type === 'touch') { cur = null; sketch(); return; }
  info = cur.type === 'pen' ? (cur.hi - cur.lo > .03 ? 'Caneta reconhecida, com pressão.' : 'Caneta reconhecida. Não percebi variação de pressão neste traço.') : cur.type === 'touch' ? 'Escrevendo com o dedo.' : 'Escrevendo com o mouse.';
  commit(); bar();
}
function commit() { const s = { i: cur.i, k: cur.k, o: cur.o, w: cur.w, pts: cur.pts }; cur = null; s.p = pack(s.pts); s.n = room(s.p.length); strokes.push(s); if (root) { ink(ctx(), s); sketch(); } undo.push({ add: [s], del: [] }); redo = []; save([s.n]); }
const ctx = () => scaled(base);
const room = len => { let n = Math.max(0, ...strokes.map(s => s.n)); const used = strokes.filter(s => s.n === n).reduce((a, s) => a + s.p.length + 80, 0); return used + len > LIMIT && used ? n + 1 : n; };
const touches = (s, q, r) => s.pts.some((p, i) => { const a = s.pts[i - 1] || p, dx = p[0] - a[0], dy = p[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l)) : 0; return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy) < r + s.w / 2; });
/* selecionar: circular a escrita, arrastar para mover, puxar o canto para mudar o tamanho */
const mine = () => strokes.filter(s => picked?.has(s.i));
const bounds = () => { let x = 1e9, y = 1e9, X = -1e9, Y = -1e9; for (const s of mine()) for (const p of s.pts) { x = Math.min(x, p[0]); y = Math.min(y, p[1]); X = Math.max(X, p[0]); Y = Math.max(Y, p[1]); } return { x: x - 12, y: y - 12, X: X + 12, Y: Y + 12 }; };
const grip = () => 26 * W / ($('sheet').clientWidth || W); // alça com o mesmo tamanho na tela
function grab(e) {
  const q = at(e); if (picked) { const b = bounds(), z = Math.hypot(q[0] - b.X, q[1] - b.Y) < grip(); if (z || (q[0] > b.x && q[0] < b.X && q[1] > b.y && q[1] < b.Y)) { drag = { id: e.pointerId, q, b, z, t: null }; return draw(); } }
  picked = null; lasso = { id: e.pointerId, p: [[q[0], q[1]]] }; sketch();
}
function choose(p) {
  const inside = q => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > q[1]) !== (p[j][1] > q[1]) && q[0] < (p[j][0] - p[i][0]) * (q[1] - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; };
  const xs = p.map(q => q[0]), ys = p.map(q => q[1]), tap = Math.max(...xs) - Math.min(...xs) + Math.max(...ys) - Math.min(...ys) < 24;
  const got = tap ? strokes.filter(s => touches(s, p[0], 16)).slice(-1) : strokes.filter(s => s.pts.filter(inside).length >= s.pts.length * .6);
  picked = got.length ? new Set(got.map(s => s.i)) : null; info = picked ? 'Arraste para mover. Puxe o canto para mudar o tamanho.' : 'Nada selecionado. Circule o que você escreveu.';
}
function choice(g) {
  g.strokeStyle = '#8c1f45'; g.fillStyle = '#8c1f45'; g.lineWidth = 2.5; g.setLineDash([12, 9]);
  if (lasso) { g.beginPath(); lasso.p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1])); g.stroke(); }
  if (picked) { const b = drag?.b || bounds(), t = drag?.t || { dx: 0, dy: 0, k: 1 }; g.save(); g.translate(b.x + t.dx, b.y + t.dy); g.scale(t.k, t.k); g.translate(-b.x, -b.y); if (drag) { g.setLineDash([]); for (const s of mine()) ink(g, s); g.setLineDash([12, 9]); g.strokeStyle = g.fillStyle = '#8c1f45'; } g.lineWidth = 2.5 / t.k; g.strokeRect(b.x, b.y, b.X - b.x, b.Y - b.y); g.setLineDash([]); g.beginPath(); g.arc(b.X, b.Y, grip() / 2.2 / t.k, 0, 7); g.fill(); g.restore(); }
  g.setLineDash([]);
}
function swap(add, del = mine()) { // troca traços por outros, com desfazer; ids novos fazem os outros aparelhos perceberem
  const out = new Set(del.map(s => s.i)); strokes = strokes.filter(s => !out.has(s.i)); for (const s of add) { s.p = pack(s.pts); s.n = room(s.p.length); strokes.push(s); }
  undo.push({ add, del }); redo = []; draw(); save([...add, ...del].map(s => s.n)); picked = add.length ? new Set(add.map(s => s.i)) : null; sketch();
}
function moved(t, copy) { const b = bounds(), l = mine().map(s => ({ i: uid(), k: s.k, o: s.o, w: Math.round(s.w * t.k * 10) / 10, pts: s.pts.map(p => [b.x + (p[0] - b.x) * t.k + t.dx, b.y + (p[1] - b.y) * t.k + t.dy, p[2]]) })); swap(l, copy ? [] : mine()); }
function recolor(c) { swap(mine().map(s => ({ i: uid(), k: s.k, o: c, w: s.w, pts: s.pts }))); }
function rub(q) { const r = 14, g = strokes.filter(s => touches(s, q, r)); if (!g.length) return; erased.gone.push(...g); strokes = strokes.filter(s => !g.includes(s)); draw(); }
function step(from, to) { const o = from.pop(); if (!o) return; picked = null; sketch(); const out = new Set(o.add.map(s => s.i)); strokes = strokes.filter(s => !out.has(s.i)).concat(o.del); to.push({ add: o.del, del: o.add }); draw(); save([...o.add, ...o.del].map(s => s.n)); bar(); }
function save(ns) { for (const n of new Set(ns)) store.edit(`ink/${page}_${n}`, { page, n, s: strokes.filter(s => s.n === n).map(({ i, k, o, w, p }) => ({ i, k, o, w, p })) }); }
/* escrita em texto: usa o que estiver selecionado ou a folha toda; a escrita original sempre fica */
async function toText() {
  const all = picked ? mine() : strokes, src = all.filter(s => s.k === 'c'), from = page; if (!src.length) return toast('Não há escrita com a caneta para ler.');
  const b = src.flatMap(s => s.pts), low = Math.max(...b.map(p => p[1])), left = Math.min(...b.map(p => p[0]));
  const stage = (body, on) => { show(`<div class="edit" id="ocr">${head('Passar para texto')}${body}</div>`, on); };
  const fail = t => stage(`<p>${t}</p><div class="row"><button type="button" class="main" id="again">Tentar de novo</button></div>`, () => { $('again').onclick = toText; });
  if (!escrita.available()) return stage('<p>Este aplicativo é o antigo e ainda não lê escrita à mão. Instale o aplicativo novo por cima, sem apagar este. Nada do que você escreveu se perde.</p>');
  stage('<p id="ocrs" role="status">Preparando…</p>'); const open_ = () => $('ocr') && page === from;
  try {
    if (!await escrita.ready()) {
      if (!open_()) return; if (!await new Promise(ok => { stage('<p>Na primeira vez, o aplicativo precisa baixar o reconhecimento de português. É gratuito, usa a internet uma vez e depois funciona sem ela.</p><div class="row"><button type="button" class="main" id="getm">Baixar e continuar</button></div>', () => { $('getm').onclick = () => ok(true); }); $('dlg').addEventListener('close', () => ok(false), { once: true }); })) return;
      stage('<p id="ocrs" role="status">Baixando o português. Pode levar alguns minutos…</p>'); try { await escrita.download(); } catch { return open_() && fail('Não consegui baixar o reconhecimento. Confira a internet e o espaço livre no aparelho.'); }
    }
    const text = await escrita.read(src, (i, n) => { if ($('ocrs')) $('ocrs').textContent = n > 1 ? `Lendo a linha ${i} de ${n}…` : 'Lendo…'; }); if (!open_()) return;
    if (!text) return fail('Não consegui ler essa escrita. Tente selecionar só uma parte.');
    stage(`<label>Confira e corrija se precisar<textarea id="ocrt" rows="4" maxlength="4000">${esc(text)}</textarea></label>${lettersHtml()}<p class="mute">A sua escrita continua na folha.</p><div class="pick"><button type="button" class="main" id="ohere">Colocar nesta folha</button><button type="button" id="onew">Colocar em uma folha nova</button><button type="button" id="ocopy">Copiar</button></div>`, () => {
      const o = prefs(), st = { f: fonts().includes(o.ocrFont) ? o.ocrFont : 'Figtree', tc: /^#[0-9a-f]{6}$/i.test(o.ocrColor || '') ? o.ocrColor : '#2b1a22' };
      const style = () => { if (st.f !== o.ocrFont || st.tc !== o.ocrColor) setPrefs({ ocrFont: st.f, ocrColor: st.tc }); }; // a próxima conversão já começa com a última escolha
      letters($('ocr'), st, () => { $('ocrt').style.cssText = `font:500 24px/1.3 '${st.f}',cursive;color:${st.tc};background:#fff`; });
      const T = () => $('ocrt').value.trim(), put = (y, x) => { const t = T(), id = uid(), w = Math.min(860, W - x - 40), h = Math.max(50, t.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length * 17 / w)), 0) * 42 + 4); store.edit('decor/' + id, { page: 'caneta/' + page, k: 't', n: '', t, ...st, s: 34, al: 'e', w, h, x: x + w / 2, y: Math.min(H - h / 2 - 20, y + h / 2), r: 0, z: Date.now() % 1e6, at: Date.now(), gone: false }); style(); return id; };
      $('ohere').onclick = () => { if (!T()) return; const id = put(low + 24, Math.max(40, Math.min(left, W - 440))); close(); picked = null; sketch(); use('d'); bar(); deco.choose(id); toast('Texto colocado. Arraste para onde quiser.'); };
      $('onew').onclick = () => { if (!T()) return; const t = T(), was = store.get('pages/' + page), name = was?.title || 'Folha', id = uid(); store.edit('pages/' + id, { title: (name + ' em texto').slice(0, 60), paper: 'liso', at: Date.now(), folder: folderOf(was), about: was?.about || '' }); open(id); $('ocrt').value = t; const x = put(60, 60); close(); use('d'); bar(); deco.choose(x); toast('Folha nova criada.'); };
      $('ocopy').onclick = async () => { try { await navigator.clipboard.writeText(T()); } catch { $('ocrt').select(); document.execCommand('copy'); } toast('Texto copiado.'); };
    });
  } catch (e) { if (open_()) fail('Não consegui ler agora. ' + esc(e?.message || '')); }
}
async function pdf() {
  const b = $('pdf'); b.disabled = true;
  try {
    if (!window.jspdf) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'js/lib/jspdf.umd.min.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
    const c = document.createElement('canvas'); c.width = 1600; c.height = 2240; const g = scaled(c); paper(g, store.get('pages/' + page)?.paper); const lost = await paint(g, 'caneta/' + page), i = document.createElement('canvas'); i.width = c.width; i.height = c.height; for (const s of strokes) ink(scaled(i), s); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(i, 0, 0);
    const f = new window.jspdf.jsPDF({ unit: 'mm', format: [210, 294] }); f.addImage(c.toDataURL('image/jpeg', .92), 'JPEG', 0, 0, 210, 294);
    const name = (store.get('pages/' + page)?.title || 'folha').replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'folha';
    await saveFile(`${name}-${today()}.pdf`, f.output('blob')); toast(lost ? 'PDF pronto, mas faltou foto que ainda não chegou a este aparelho.' : 'PDF pronto.');
  } catch (e) { toast(e?.code === 'declined' ? 'O download foi cancelado.' : 'Não consegui gerar o PDF neste aparelho.'); }
  b.disabled = false;
}
