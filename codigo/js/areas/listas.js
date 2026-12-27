// Listas: oito prontas e quantas mais quiser. #listas mostra todas; #listas/<id> abre uma.
import { $, esc, icon, uid, toast } from '../util.js';
import * as store from '../store.js';
import * as D from '../dados.js';
import { moveForm } from '../form-financas.js';
import { heading, decBtn, html, empty, calm } from '../ui.js';
let root = null, cur = '';
export function mount(el) { root = el; }
export function route(rest) {
  cur = D.lists().some(l => l.id === rest) ? rest : ''; if (!root) return;
  if (!cur) {
    root.innerHTML = `${heading('Listas')}<div class="lists" id="ls"></div><form class="quick" id="nl"><input data-l="lista" name="t" maxlength="60" autocomplete="off" placeholder="Nome de uma lista nova" aria-label="Nome de uma lista nova"><button class="main">Criar lista</button></form>`;
    $('nl').onsubmit = e => { e.preventDefault(); const i = e.target.t, name = i.value.trim(); if (!name) return i.focus(); const id = uid(); store.edit('lists/' + id, { name, at: Date.now() }); location.hash = 'listas/' + id; };
  } else {
    root.innerHTML = `<a href="#listas" class="back">${icon('left')}Todas as listas</a><div class="row between"><input data-l="lista" id="lname" class="big-in" maxlength="60" aria-label="Nome da lista" autocomplete="off">${decBtn}<button type="button" class="sq" id="lfav" aria-label="Favorito">${icon('star')}</button></div>
<form class="quick" id="ni"><input data-l="item" name="t" maxlength="200" autocomplete="off" placeholder="Incluir na lista" aria-label="Incluir na lista"><button class="main">Incluir</button></form><div id="li"></div><div class="row" style="margin-top:28px">${cur === 'compras' ? '<button type="button" id="lbuy">Lançar quanto gastei</button>' : ''}<button type="button" id="clr">Remover os marcados</button><button type="button" id="ldel">Excluir lista</button></div>`;
    const path = 'lists/' + cur, all = () => store.list('items').filter(i => i.list === cur && !i.gone);
    $('lname').oninput = e => e.target.value.trim() && store.edit(path, { name: e.target.value }); $('lfav').onclick = () => store.edit(path, { fav: !store.get(path)?.fav });
    $('ni').onsubmit = e => { e.preventDefault(); const i = e.target.t, t = i.value.trim(); if (!t) return i.focus(); D.addItem(cur, t); i.value = ''; i.focus(); };
    $('li').onclick = e => { const b = e.target.closest('[data-ck],[data-rm]'); if (!b) return; const id = b.dataset.ck || b.dataset.rm, x = store.get('items/' + id); if (b.dataset.ck) store.edit('items/' + id, { done: !x.done }); else { store.edit('items/' + id, { gone: true }); toast('Item removido.', () => store.edit('items/' + id, { gone: false })); } };
    $('li').oninput = e => { const { id, f } = e.target.dataset; if (id) store.edit('items/' + id, { [f]: e.target.value }); };
    $('li').addEventListener('focusout', () => setTimeout(() => calm(refresh)));
    $('clr').onclick = () => { const d = all().filter(i => i.done); if (!d.length) return toast('Nenhum item marcado.'); d.forEach(i => store.edit('items/' + i.id, { gone: true })); toast(`${d.length} ${d.length === 1 ? 'item removido' : 'itens removidos'}.`, () => d.forEach(i => store.edit('items/' + i.id, { gone: false }))); };
    if ($('lbuy')) $('lbuy').onclick = () => { const d = all().filter(i => i.done), ids = d.map(i => i.id); moveForm(null, { k: 's', t: 'Mercado', cat: 'alimentacao', note: d.map(i => i.t).join(', ').slice(0, 900), from: () => { if (ids.length) toast(`Gasto salvo. Tirar da lista ${ids.length === 1 ? 'o item marcado' : `os ${ids.length} marcados`}?`, () => ids.forEach(i => store.edit('items/' + i, { gone: true })), 'Tirar'); } }); };
    $('ldel').onclick = () => { store.edit(path, { gone: true }); location.hash = 'listas'; toast('Lista excluída.', () => store.edit(path, { gone: false })); };
  }
  refresh();
}
export function refresh() {
  if (!root?.isConnected) return;
  if (!cur) { if ($('ls')) html($('ls'), D.lists().map(l => { const it = D.items(l.id), n = it.filter(i => !i.done).length; return `<a class="lcard" href="#listas/${esc(l.id)}" data-k="${esc(l.id)}"><h2 data-l="lista">${esc(l.name)}</h2><p>${it.length ? `${n} de ${it.length} em aberto` : 'Vazia'}${l.fav ? ' · Favorita' : ''}</p><ul>${it.filter(i => !i.done).slice(0, 3).map(i => `<li data-l="item">${esc(i.t)}</li>`).join('')}</ul></a>`; }).join('')); return; }
  const l = D.lists().find(x => x.id === cur); if (!l) { location.hash = 'listas'; return; } if (!$('li')) return;
  if (document.activeElement !== $('lname')) $('lname').value = l.name; $('lfav').setAttribute('aria-pressed', !!l.fav);
  if ($('li').contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return; // não troca a linha enquanto escreve
  html($('li'), D.items(cur).map(i => `<div class="item ${i.done ? 'done' : ''}"><button type="button" class="ck" aria-pressed="${!!i.done}" aria-label="Marcar ${esc(i.t)}" data-ck="${esc(i.id)}" data-k="c${esc(i.id)}">${icon('check')}</button><div class="two-in"><input data-l="item" value="${esc(i.t)}" data-id="${esc(i.id)}" data-f="t" maxlength="200" aria-label="Item"><input data-l="item-nota" value="${esc(i.note)}" data-id="${esc(i.id)}" data-f="note" maxlength="200" placeholder="Detalhe (quantidade, link, autor)" aria-label="Detalhe"></div><button type="button" class="sq" data-rm="${esc(i.id)}" aria-label="Remover ${esc(i.t)}">${icon('x')}</button></div>`).join('') || empty('A lista está vazia.'));
}
