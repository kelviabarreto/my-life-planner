// Metas e projetos: janela de cadastro e o cartão usado em Início e Metas.
import { $, esc, uid, toast, today } from './util.js';
import * as store from './store.js';
import * as D from './dados.js';
import * as H from './habitos.js';
import * as M from './metas.js';
import * as fotos from './fotos.js';
import * as F from './financas.js';
import { show, close, head, opts } from './formularios.js';
import { meter, br } from './ui.js';

/* Fotos: quem desenha a tela põe data-pic="<arquivo>" e chama pics(raiz). Se a foto ainda não chegou, a próxima atualização tenta de novo. */
export function pics(root) { root.querySelectorAll('img[data-pic]:not([src])').forEach(e => fotos.url(e.dataset.pic).then(u => { e.src = u; e.parentNode.classList.add('ok'); }, () => {})); }
export function goalCard(g, short) {
  const p = M.pct(g), next = g.status !== 'feita' && M.nextStep(g), due = M.dueText(g), info = [short ? '' : esc(g.cat), g.pri ? `<b>${D.PRI[g.pri]}</b>` : '', due].filter(Boolean).join(' · ');
  return `<a class="gcard ${short ? 'mini-g' : ''}" href="#metas/${esc(g.id)}" data-k="g${esc(g.id)}">${!short && g.img && fotos.OK.test(g.img) ? `<span class="gpic"><img alt="" data-pic="${esc(g.img)}"></span>` : ''}<span data-l="meta" class="gt">${esc(g.t)}</span>${info ? `<small>${info}</small>` : ''}<span class="gbar">${meter(p)}<b>${p}%</b></span>${next ? `<small>A seguir: <span data-l="etapa">${esc(next)}</span></small>` : short ? '' : `<small>${esc(M.progressText(g))}</small>`}</a>`;
}

export function goalForm(id, preset = {}) {
  const g = id ? store.get('goals/' + id) : { type: 'meta', cat: M.CATS[0], status: 'andamento', mode: 'etapas', ...preset }; if (!g) return; const more = id && (g.pri || g.habit), stash = F.saves().filter(s => s.goal > 0 && (!s.off || s.id === g.save));
  show(`<form class="edit" novalidate>${head(id ? 'Editar' : g.type === 'projeto' ? 'Novo projeto' : 'Nova meta', !!g.fav)}
<label>Nome<input data-l="meta" name="t" maxlength="120" autocomplete="off" value="${esc(g.t)}" placeholder="Ex.: ${g.type === 'projeto' ? 'organizar o quarto' : 'ler 12 livros'}" ${id ? '' : 'autofocus'}></label>
<div class="two"><label>Tipo<select name="type">${opts(M.TYPES, g.type)}</select></label><label>Categoria<select name="cat">${opts(Object.fromEntries(M.CATS.map(c => [c, c])), g.cat)}</select></label>
<label>Prazo (opcional)<input type="date" name="due" value="${g.due || ''}"></label><label>Situação<select name="status">${opts(M.STATUS, g.status)}</select></label></div>
<label>Como acompanhar o avanço<select name="mode">${opts(M.MODES, g.mode)}</select></label>
<label data-s="medida">Começo em<input name="from" inputmode="decimal" maxlength="12" autocomplete="off" value="${g.from != null && g.from !== '' ? M.num(g.from) : ''}" placeholder="Ex.: 70"></label>
<div class="two" data-s="medida numero"><label>Quero chegar a<input name="goal" inputmode="decimal" maxlength="12" autocomplete="off" value="${g.goal || g.mode === 'medida' ? M.num(g.goal) : ''}" placeholder="Ex.: 12"></label><label>De quê<input data-l="meta-medida" name="unit" maxlength="30" autocomplete="off" value="${esc(g.unit)}" placeholder="Ex.: livros"></label></div>
<label data-s="poupar">Onde está o dinheiro<select name="save">${opts({ ...Object.fromEntries(stash.map(s => [s.id, esc(s.t)])), '': 'Criar um lugar novo em Guardado' }, g.save ?? stash[0]?.id ?? '')}</select></label>
<div class="two" data-s="novo"><label>Quanto quero juntar${cash('sgoal')}</label><label>Quanto já tenho guardado${cash('sstart')}</label></div>
<p class="mute" data-s="poupar">O dinheiro fica em Finanças, na aba Guardado. O que for guardado lá ou aqui conta uma vez só.</p>
<label>Por que isso importa (opcional)<textarea data-l="meta-porque" name="desc" rows="2" maxlength="2000">${esc(g.desc)}</textarea></label>
<details ${more ? 'open' : ''}><summary>Mais opções</summary><div class="edit" style="padding:10px 0 0"><div class="two"><label>Prioridade<select name="pri">${opts({ ...D.PRI }, g.pri || 0)}</select></label><label>Hábito que ajuda<select name="habit">${opts({ '': 'Nenhum', ...Object.fromEntries(H.habits().map(h => [h.id, esc(h.t)])) }, g.habit)}</select></label></div></div></details>
<p id="fmsg" role="alert"></p><div class="row between foot"><div>${id ? '<button type="button" id="del">Excluir</button>' : ''}</div><button class="main">Salvar</button></div></form>`, () => {
    const f = $('dlg').querySelector('form'), look = () => { f.querySelectorAll('[data-s]').forEach(e => { e.hidden = e.dataset.s === 'novo' ? f.mode.value !== 'poupar' || !!f.save.value : !e.dataset.s.split(' ').includes(f.mode.value); }); const m = f.mode.value === 'medida'; f.goal.placeholder = m ? 'Ex.: 62' : 'Ex.: 12'; f.unit.placeholder = m ? 'Ex.: kg' : 'Ex.: livros'; }; f.onchange = look; look();
    $('fav').onclick = () => $('fav').setAttribute('aria-pressed', $('fav').getAttribute('aria-pressed') !== 'true');
    f.onsubmit = e => {
      e.preventDefault(); const o = Object.fromEntries(new FormData(f)), no = (m, el) => { $('fmsg').textContent = m; el.focus(); }; o.t = o.t.trim(); o.pri = +o.pri; o.unit = o.unit.trim();
      if (!o.t) return no('Dê um nome.', f.t); const has = s => /\d/.test(s), typed = has(o.goal), { sgoal, sstart } = o; delete o.sgoal; delete o.sstart; o.goal = number(o.goal);
      if (o.mode === 'medida') { if (!has(o.from)) return no('Informe de onde você começa.', f.from); if (!typed) return no('Informe aonde você quer chegar.', f.goal); o.from = number(o.from); if (o.from === o.goal) return no('O começo e a meta precisam ser diferentes.', f.goal); if (!g.fromD) o.fromD = today(); } else delete o.from;
      if (o.mode === 'poupar' && !o.save) {
        const goal = F.cents(sgoal), start = sstart.trim() ? F.cents(sstart) : 0; if (!(goal > 0)) return no('Informe quanto você quer juntar.', f.sgoal); if (!(start >= 0)) return no('Não entendi este valor.', f.sstart);
        o.save = uid(); store.edit('saves/' + o.save, { t: o.t.slice(0, 60), kind: 'meta', type: '', goal, due: o.due, note: '', start, from: today(), at: Date.now(), gone: false });
      } else if (o.mode !== 'poupar') { if (g.save) o.save = g.save; else delete o.save; }
      if (o.mode === 'numero' && !(o.goal > 0)) return no('Informe o número que você quer alcançar.', f.goal);
      if (o.status !== g.status) o.doneAt = o.status === 'feita' ? today() : '';
      const to = id || uid(); store.edit('goals/' + to, { ...o, fav: $('fav').getAttribute('aria-pressed') === 'true', ...(id ? {} : { steps: [], at: Date.now(), gone: false }) }); close();
      if (!id) location.hash = 'metas/' + to; else toast('Salvo.');
    };
    if ($('del')) $('del').onclick = () => { store.edit('goals/' + id, { gone: true }); close(); if (location.hash === '#metas/' + id) location.hash = g.type === 'projeto' ? 'metas/projetos' : 'metas'; toast(`“${g.t}” foi excluído. As tarefas ligadas continuam em Tarefas.`, () => store.edit('goals/' + id, { gone: false })); };
  });
}
const cash = name => `<span class="money"><i>R$</i><input name="${name}" inputmode="decimal" autocomplete="off" maxlength="16" placeholder="0,00"></span>`;

/* Registrar avanço. key: registro que já existe */
export function recordForm(id, key) {
  const g = M.get(id), r = key && g?.[key]; if (!g || (key && !r)) return; const add = g.mode === 'numero', last = M.logs(g).at(-1), unit = g.mode === 'mao' ? '%' : g.unit, path = 'goals/' + id;
  show(`<form class="edit" novalidate>${head(key ? 'Editar registro' : 'Registrar avanço')}<label class="bigv">${add ? 'Quanto avancei' : g.mode === 'mao' ? 'Em quantos por cento está' : 'Quanto está agora'}${unit ? ` (${esc(unit)})` : ''}<input name="v" inputmode="decimal" maxlength="12" autocomplete="off" value="${r ? M.num(r.v) : ''}" style="padding-left:16px!important" ${key ? '' : 'autofocus'}></label>
<p class="mute">${add ? `Até agora: ${esc(M.progressText(g))}. Escreva só o que fez a mais.` : last ? `Último registro: ${esc(M.fmt(g, last.v))}, em ${br(last.d)}.` : `Começo: ${esc(M.fmt(g, M.current(g)))}.`}</p>
<div class="two"><label>Dia<input type="date" name="d" max="${today()}" value="${r?.d || today()}"></label><label>Observação (opcional)<input data-l="avanco-nota" name="note" maxlength="300" autocomplete="off" value="${esc(r?.note)}"></label></div>
<p id="fmsg" role="alert"></p><div class="row between foot"><div>${key ? '<button type="button" id="del">Excluir</button>' : ''}</div><button class="main">Salvar</button></div></form>`, () => {
    const f = $('dlg').querySelector('form'), no = (m, el) => { $('fmsg').textContent = m; el.focus(); };
    f.onsubmit = e => {
      e.preventDefault(); const s = f.v.value.trim(), v = /^[-−]/.test(s) ? -number(s.slice(1)) : number(s), d = f.d.value; if (!/\d/.test(s) || (add && !v)) return no('Escreva um número.', f.v); if (!add && (v < 0 || (g.mode === 'mao' && v > 100))) return no(g.mode === 'mao' ? 'Use de 0 a 100.' : 'Escreva um número a partir de zero.', f.v); if (!d || d > today()) return no('Escolha hoje ou um dia que já passou.', f.d);
      const k = key || 'r_' + uid(), was = r || null; record(id, () => store.edit(path, { [k]: { d, m: g.mode, v, note: f.note.value.trim(), at: r?.at || Date.now() } }), () => store.edit(path, { [k]: was })); close();
    };
    if ($('del')) $('del').onclick = () => { store.edit(path, { [key]: null }); close(); toast('Registro excluído.', () => store.edit(path, { [key]: r })); };
  });
}
/* Faz a mudança e conta o que ela alcançou. */
export function record(id, change, undo) {
  const met = () => M.steps(M.get(id)).filter(s => s.val && s.done), old = new Set(met().map(s => s.i)); change(); const g = M.get(id), hit = met().filter(s => !old.has(s.i)).at(-1), rest = M.left(g);
  if (M.share(g, M.current(g)) >= 1) toast('Você chegou à meta! Marque como concluída quando quiser.', undo); else if (hit) toast(`Objetivo alcançado: ${hit.t}.`, undo); else if (undo) toast(`Registrado. ${rest === 1 ? 'Falta' : 'Faltam'} ${M.fmt(g, rest)}.`, undo);
}
/* Objetivo menor com valor, no caminho até a meta final. i: posição em steps */
export function stepForm(id, i) {
  const g = M.get(id), old = i == null ? null : g?.steps?.[i]; if (!g || (i != null && !old)) return; const cashy = g.mode === 'poupar', path = 'goals/' + id, read = () => (store.get(path)?.steps || []).map(s => ({ ...s })), put = steps => store.edit(path, { steps }), unit = g.mode === 'mao' ? '%' : g.unit;
  show(`<form class="edit" novalidate>${head(old ? 'Editar objetivo' : 'Novo objetivo')}<p class="mute">Uma parada no caminho entre ${esc(M.fmt(g, M.start(g)))} e ${esc(M.fmt(g, M.target(g)))}. Ela se conclui sozinha quando você chegar lá.</p><label>Chegar a${!cashy && unit ? ` (${esc(unit)})` : ''}${cashy ? cash('v') : '<input name="v" inputmode="decimal" maxlength="12" autocomplete="off">'}</label>
<div class="two"><label>Nome (opcional)<input data-l="etapa" name="t" maxlength="200" autocomplete="off" value="${esc(old?.t)}"></label><label>Prazo (opcional)<input type="date" name="date" value="${esc(old?.date)}"></label></div><p id="fmsg" role="alert"></p><div class="row between foot"><div>${old ? '<button type="button" id="del">Excluir</button>' : ''}</div><button class="main">Salvar</button></div></form>`, () => {
    const f = $('dlg').querySelector('form'); if (old) f.v.value = cashy ? F.input(old.v) : M.num(old.v); else f.v.focus();
    f.onsubmit = e => { e.preventDefault(); const s = f.v.value, v = cashy ? F.cents(s) : /\d/.test(s) ? number(s) : NaN, p = M.share(g, v); if (!(p > 0 && p < 1)) { $('fmsg').textContent = `Escolha um valor entre ${M.fmt(g, M.start(g))} e ${M.fmt(g, M.target(g))}.`; return f.v.focus(); } const l = read(), o = { t: f.t.value.trim(), done: false, date: f.date.value, v, m: g.mode }; if (old) l[i] = { ...l[i], ...o }; else l.push(o); put(l); close(); };
    if ($('del')) $('del').onclick = () => { const was = read(), l = read(); l.splice(i, 1); put(l); close(); toast('Objetivo removido.', () => put(was)); };
  });
}
export const number = s => { const t = String(s ?? '').trim(), n = parseFloat(t.includes(',') ? t.replaceAll('.', '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(t) ? t.replaceAll('.', '') : t); return n >= 0 ? n : 0; }; // aceita 1.500 e 2,5
document.addEventListener('click', e => { const b = e.target.closest('[data-goal-new]'); if (b && !$('dlg').contains(b)) goalForm(null, { type: b.dataset.goalNew || 'meta' }); });
