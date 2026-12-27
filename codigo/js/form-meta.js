// Metas e projetos: janela de cadastro e o cartão usado em Início e Metas.
import { $, esc, uid, toast, today } from './util.js';
import * as store from './store.js';
import * as D from './dados.js';
import * as H from './habitos.js';
import * as M from './metas.js';
import * as fotos from './fotos.js';
import * as F from './financas.js';
import { show, close, head, opts } from './formularios.js';
import { meter } from './ui.js';

/* Fotos: quem desenha a tela põe data-pic="<arquivo>" e chama pics(raiz). Se a foto ainda não chegou, a próxima atualização tenta de novo. */
export function pics(root) { root.querySelectorAll('img[data-pic]:not([src])').forEach(e => fotos.url(e.dataset.pic).then(u => { e.src = u; e.parentNode.classList.add('ok'); }, () => {})); }
export function goalCard(g, short) {
  const p = M.pct(g), next = g.status !== 'feita' && M.nextStep(g), due = M.dueText(g), info = [short ? '' : esc(g.cat), g.pri ? `<b>${D.PRI[g.pri]}</b>` : '', due].filter(Boolean).join(' · ');
  return `<a class="gcard ${short ? 'mini-g' : ''}" href="#metas/${esc(g.id)}" data-k="g${esc(g.id)}">${!short && g.img && fotos.OK.test(g.img) ? `<span class="gpic"><img alt="" data-pic="${esc(g.img)}"></span>` : ''}<span class="gt">${esc(g.t)}</span>${info ? `<small>${info}</small>` : ''}<span class="gbar">${meter(p)}<b>${p}%</b></span>${next ? `<small>A seguir: ${esc(next)}</small>` : short ? '' : `<small>${esc(M.progressText(g))}</small>`}</a>`;
}

export function goalForm(id, preset = {}) {
  const g = id ? store.get('goals/' + id) : { type: 'meta', cat: M.CATS[0], status: 'andamento', mode: 'etapas', ...preset }; if (!g) return; const more = id && (g.pri || g.habit || g.mode !== 'etapas'), stash = F.saves().filter(s => s.goal > 0 && (!s.off || s.id === g.save));
  show(`<form class="edit" novalidate>${head(id ? 'Editar' : g.type === 'projeto' ? 'Novo projeto' : 'Nova meta', !!g.fav)}
<label>Nome<input name="t" maxlength="120" autocomplete="off" value="${esc(g.t)}" placeholder="Ex.: ${g.type === 'projeto' ? 'organizar o quarto' : 'ler 12 livros'}" ${id ? '' : 'autofocus'}></label>
<div class="two"><label>Tipo<select name="type">${opts(M.TYPES, g.type)}</select></label><label>Categoria<select name="cat">${opts(Object.fromEntries(M.CATS.map(c => [c, c])), g.cat)}</select></label>
<label>Prazo (opcional)<input type="date" name="due" value="${g.due || ''}"></label><label>Situação<select name="status">${opts(M.STATUS, g.status)}</select></label></div>
<label>Por que isso importa (opcional)<textarea name="desc" rows="2" maxlength="2000">${esc(g.desc)}</textarea></label>
<details ${more ? 'open' : ''}><summary>Mais opções</summary><div class="edit" style="padding:10px 0 0"><label>Como medir o progresso<select name="mode">${opts(Object.fromEntries(Object.entries(M.MODES).filter(([k]) => k !== 'poupar' || stash.length)), g.mode)}</select></label>
<div class="two" data-s="numero"><label>Quero chegar a<input name="goal" inputmode="decimal" maxlength="12" autocomplete="off" value="${g.goal ? M.num(g.goal) : ''}" placeholder="Ex.: 12"></label><label>De quê<input name="unit" maxlength="30" autocomplete="off" value="${esc(g.unit)}" placeholder="Ex.: livros"></label></div>
${stash.length ? `<label data-s="poupar">Onde está o dinheiro<select name="save">${opts(Object.fromEntries(stash.map(s => [s.id, esc(s.t)])), g.save)}</select></label>` : ''}<div class="two"><label>Prioridade<select name="pri">${opts({ ...D.PRI }, g.pri || 0)}</select></label><label>Hábito que ajuda<select name="habit">${opts({ '': 'Nenhum', ...Object.fromEntries(H.habits().map(h => [h.id, esc(h.t)])) }, g.habit)}</select></label></div></div></details>
<p id="fmsg" role="alert"></p><div class="row between foot"><div>${id ? '<button type="button" id="del">Excluir</button>' : ''}</div><button class="main">Salvar</button></div></form>`, () => {
    const f = $('dlg').querySelector('form'), look = () => { f.querySelectorAll('[data-s]').forEach(e => { e.hidden = f.mode.value !== e.dataset.s; }); }; f.onchange = look; look();
    $('fav').onclick = () => $('fav').setAttribute('aria-pressed', $('fav').getAttribute('aria-pressed') !== 'true');
    f.onsubmit = e => {
      e.preventDefault(); const o = Object.fromEntries(new FormData(f)), no = (m, el) => { $('fmsg').textContent = m; el.focus(); }; o.t = o.t.trim(); o.pri = +o.pri; o.unit = o.unit.trim();
      if (!o.t) return no('Dê um nome.', f.t); o.goal = number(o.goal); if (o.mode === 'numero' && !(o.goal > 0)) return no('Informe o número que você quer alcançar.', f.goal);
      if (o.status !== g.status) o.doneAt = o.status === 'feita' ? today() : '';
      const to = id || uid(); store.edit('goals/' + to, { ...o, fav: $('fav').getAttribute('aria-pressed') === 'true', ...(id ? {} : { steps: [], at: Date.now(), gone: false }) }); close();
      if (!id) location.hash = 'metas/' + to; else toast('Salvo.');
    };
    if ($('del')) $('del').onclick = () => { store.edit('goals/' + id, { gone: true }); close(); if (location.hash === '#metas/' + id) location.hash = g.type === 'projeto' ? 'metas/projetos' : 'metas'; toast(`“${g.t}” foi excluído. As tarefas ligadas continuam em Tarefas.`, () => store.edit('goals/' + id, { gone: false })); };
  });
}
export const number = s => { const t = String(s ?? '').trim(), n = parseFloat(t.includes(',') ? t.replaceAll('.', '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(t) ? t.replaceAll('.', '') : t); return n >= 0 ? n : 0; }; // aceita 1.500 e 2,5
document.addEventListener('click', e => { const b = e.target.closest('[data-goal-new]'); if (b && !$('dlg').contains(b)) goalForm(null, { type: b.dataset.goalNew || 'meta' }); });
