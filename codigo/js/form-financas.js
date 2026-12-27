// Finanças: janelas (lançar, conta fixa, cartão, fatura, guardado, conta, categoria) e as linhas usadas em Início, Calendário e Finanças.
import { $, esc, icon, uid, toast, today, plus, date } from './util.js';
import * as store from './store.js';
import * as F from './financas.js';
import { show, close, head, opts } from './formularios.js';
import { learn } from './bancos-regras.js';
import { ownMoney, realMoney } from './tela-bancos.js';
import { br, meter } from './ui.js';

const M = v => esc(F.money(v)), field = (name, v, ph = '0,00', more = '') => `<span class="money"><i>R$</i><input name="${name}" inputmode="decimal" autocomplete="off" maxlength="16" value="${F.input(v)}" placeholder="${ph}" ${more}></span>`;
const foot = (left, main = 'Salvar') => `<p id="fmsg" role="alert"></p><div class="row between foot"><div class="row">${left}</div><button class="main">${main}</button></div>`;
const bad = (m, el) => { $('fmsg').textContent = m; el?.focus?.(); };
const form = () => $('dlg').querySelector('form');
const value = (f, name = 'v', what = 'Escreva o valor, por exemplo 25,90.', zero = false) => { const v = F.cents(f[name].value); if (!(v > 0 || (zero && v === 0))) { bad(what, f[name]); return null; } return v; };
const accs = () => Object.fromEntries(F.accounts().map(a => [a.id, esc(a.name)]));
const accPick = (name, label, v, extra = {}) => { const o = { ...accs(), ...extra }; if (v && v !== 'nada' && !(v in o)) o[v] = esc(F.account(v).name); return `<label ${Object.keys(o).length < 2 ? 'hidden' : ''}>${label}<select name="${name}">${opts(o, v || F.mainAcc())}</select></label>`; };
const LAST = 'mlp-pagou-com';

/* linha de um lançamento, conta ou fatura */
const days = d => Math.round((date(today()) - date(d)) / 864e5), dm = d => `${+d.slice(8)}/${d.slice(5, 7)}`;
export function finRow(l, o = {}) {
  const r = F.ref(l), tick = !l.card && (l.src === 'bill' || (l.src === 'move' && !l.paid)) || (l.src === 'inv' && l.v > 0), inc = l.k === 'e', c = F.cat(l.cat), late = !l.paid && l.src && l.date < today() && tick;
  const when = o.home ? (late ? `<b>${inc ? 'era para ' + dm(l.date) : `atrasada há ${days(l.date)} ${days(l.date) === 1 ? 'dia' : 'dias'}`}</b>` : l.paid && l.src !== 'move' ? (inc ? 'recebido' : 'paga') : l.date === today() ? 'vence hoje' : 'vence em ' + dm(l.date)) : tick ? (l.paid ? `${inc ? 'recebido' : 'paga'} em ${dm(l.paid)}` : late ? `<b>${inc ? 'ainda não marcado, era ' + dm(l.date) : `atrasada, venceu em ${dm(l.date)}`}</b>` : `${inc ? 'entra' : 'vence'} em ${dm(l.date)}${l.auto ? ', débito automático' : ''}`) : dm(l.date);
  const meta = [when, l.src !== 'inv' && l.t !== c.name ? esc(c.name) : '', l.of ? `parcela ${l.n} de ${l.of}` : '', l.vari ? 'valor previsto' : '', l.src === 'inv' && l.state === 'aberta' ? 'ainda aberta' : '', l.bk ? 'do banco' : '', o.card && l.card && l.src !== 'inv' ? esc(F.card(l.card)?.name || '') : ''].filter(Boolean).join(' · ');
  const lead = tick ? `<button type="button" class="ck" aria-pressed="${!!l.paid}" aria-label="${inc ? 'Recebi' : 'Paguei'} ${esc(l.t)}" data-fin-ck="${esc(r)}" data-k="fc${esc(r)}">${icon('check')}</button>` : `<span class="hic" style="--c:var(--accent)">${icon(l.src === 'inv' ? 'f_cartao' : c.icon in ICO ? c.icon : 'f_outros')}</span>`;
  const body = `<span data-l="${l.src === 'bill' ? 'conta' : 'gasto'}">${esc(l.t)}</span><small>${meta}</small>${l.src === 'move' && l.note && !o.home ? `<small class="fnt" data-l="gasto-nota">${esc(l.note)}</small>` : ''}`;
  return `<div class="item fin ${tick && l.paid ? 'done' : ''}">${lead}${['rest', 'diff', 'left'].includes(l.src) ? `<span class="open">${body}</span>` : `<button type="button" class="open" data-fin="${esc(r)}" data-k="fo${esc(r)}">${body}</button>`}<b class="val">${inc ? '+' : ''}${M(l.v)}</b></div>`;
}
const ICO = { ...F.ICONS, h_prato: 1, i_carro: 1, i_remedio: 1, estudos: 1, i_musica: 1, f_repete: 1, f_raio: 1, f_outros: 1 };
export const catIcon = id => { const c = F.cat(id); return icon(c.icon in ICO ? c.icon : 'f_outros'); };
const told = (l, on) => l.k === 'e' ? (on ? 'Marcado como recebido.' : 'Marcado como ainda não recebido.') : on ? `${l.src === 'inv' ? l.t + ' paga' : `“${l.t}” paga`}.` : 'Marcada como não paga.';
function check(r) { const l = F.find(r); if (!l) return; if (!l.paid && l.src === 'inv') return payForm(l.id, l.m); if (!l.paid && l.vari) return occForm(l.id, l.m, true); const on = !l.paid, undo = F.pay(l, on ? {} : { off: true }); toast(told(l, on), undo); }
function openLine(r) { const [src, id, m] = r.split(':'); if (src === 'inv') location.hash = `financas/cartao/${id}/${m}`; else if (src === 'bill') occForm(id, m); else moveForm(id); }
export function openFound(r) { const [k, id] = r.split(':'); if (k === 'conta') billForm(id); else if (k === 'guardado') { close(); location.hash = 'financas/guardado'; } else moveForm(id); }

/* aviso de limite depois de lançar um gasto */
function limitNote(c, m) { const b = F.budget(m), r = b.rows.find(x => x.id === c), l = r && F.level(r.v, r.lim), t = F.level(b.exp, b.total); if (l === 'over') return ` ${r.name} passou do limite de ${F.monthName(m)}.`; if (t === 'over') return ` As despesas passaram do limite de ${F.monthName(m)}.`; if (l === 'near') return ` ${r.name} já usou ${F.pct(r.v, r.lim)}% do limite de ${F.monthName(m)}.`; return ''; }

/* lançar: gasto, entrada, dinheiro guardado ou transferência */
const catPick = (k, v) => `<fieldset class="fcats" data-s="${k}"><legend>Categoria</legend>${F.cats(k).concat(v && F.cat(v).gone && F.cat(v).k === k ? [F.cat(v)] : []).map(c => `<label><input type="radio" name="cat_${k}" value="${esc(c.id)}" ${c.id === v ? 'checked' : ''}><span>${icon(c.icon in ICO ? c.icon : 'f_outros')}${esc(c.name)}</span></label>`).join('')}</fieldset>`;
export function moveForm(id, preset = {}) {
  const m = id ? store.get('moves/' + id) : { k: 's', date: today(), ...preset }; if (!m) return; const fromList = m.from; let k = m.k, last = ''; try { last = localStorage.getItem(LAST) || ''; } catch {}
  const cards = F.openCards(), old = m.card && !cards.some(c => c.id === m.card) ? F.card(m.card) : null, cs = old ? [...cards, old] : cards, A = F.accounts();
  const way = m.card ? 'c:' + m.card : m.acc ? 'a:' + m.acc : !id && cs.some(c => 'c:' + c.id === last) ? last : 'a:' + F.mainAcc(), ways = [...A.concat(A.some(a => 'a:' + a.id === way) || way[0] === 'c' ? [] : [F.account(m.acc)]).map(a => ['a:' + a.id, cs.length && A.length === 1 && a.name === 'Minha conta' ? 'Dinheiro, Pix ou débito' : a.name, 'financas']), ...cs.map(c => ['c:' + c.id, c.name, 'f_cartao'])];
  const S = F.saves().filter(s => !s.off || s.id === m.save);
  show(`<form class="edit" novalidate>${head(id ? 'Editar lançamento' : k === 't' ? 'Transferir entre contas' : 'Anotar')}
${id || k === 't' ? '' : `<div class="seg kinds" style="margin:0" role="group" aria-label="O que anotar">${Object.entries({ s: 'Gasto', e: 'Entrada', g: 'Guardar' }).map(([x, n]) => `<button type="button" data-kind="${x}">${n}</button>`).join('')}</div>`}
<label class="bigv">Valor${field('v', m.v, '0,00', id ? '' : 'autofocus')}</label>
${catPick('s', m.k === 's' ? m.cat : '')}${catPick('e', m.k === 'e' ? m.cat : '')}
<fieldset class="fcats ways" data-s="s" ${ways.length < 2 ? 'data-solo' : ''}><legend>Como paguei</legend>${ways.map(([v, n, i]) => `<label><input type="radio" name="way" value="${esc(v)}" ${v === way ? 'checked' : ''}><span>${icon(i)}${esc(n)}</span></label>`).join('')}</fieldset>
<div class="two" data-s="card"><label>Parcelas<input name="n" type="number" inputmode="numeric" min="1" max="120" value="${m.n || 1}"></label><label data-s="many">O valor acima é<select name="vt"><option value="total">o total da compra</option><option value="cada">de cada parcela</option></select></label></div>
<div data-s="g">${S.length ? `<div class="two"><label>O que fazer<select name="out">${opts({ '': 'Guardar', 1: 'Retirar' }, m.out ? 1 : '')}</select></label><label>Onde<select name="save">${opts(Object.fromEntries(S.map(s => [s.id, esc(s.t)])), m.save)}</select></label></div>` : '<p>Antes, crie um lugar para guardar, como a reserva de emergência.</p><button type="button" id="mksave" style="margin-top:10px">Criar agora</button>'}</div>
<div data-s="acc">${accPick('acc', k === 't' ? 'Sai de' : 'Conta', m.acc === 'nada' ? 'nada' : m.acc, m.bk && k === 't' ? { nada: 'Fora do planner' } : {})}</div><div data-s="gacc">${`<label>Mexe no saldo de<select name="gacc">${opts({ ...accs(), nada: 'Nenhuma conta' }, m.acc || F.mainAcc())}</select></label>`}</div>
<div data-s="t"><label>Vai para<select name="to">${opts({ ...accs(), ...(m.bk && { nada: 'Fora do planner' }) }, m.to || A.find(a => a.id !== (m.acc || F.mainAcc()))?.id)}</select></label></div>
<div class="two"><label>O que foi (opcional)<input data-l="gasto" name="t" maxlength="80" autocomplete="off" value="${esc(m.t)}" placeholder="Ex.: padaria"></label><label><span id="dl">Data</span><input type="date" name="date" value="${m.date}"></label></div>
<p class="mute" id="invinfo" role="status" data-s="card"></p>
<div data-s="se"><label class="row chk" style="margin:0"><input type="checkbox" name="open" ${m.paid === false ? 'checked' : ''}><span id="openl"></span></label></div>
<label>Anotação (opcional)<textarea data-l="gasto-nota" name="note" rows="2" maxlength="1000" placeholder="Ex.: presente da mãe, dividi com a amiga">${esc(m.note)}</textarea></label>
<label data-s="rem">Aviso<select name="remind">${opts(F.REMIND, m.remind ?? 1440)}</select></label>
<details data-s="card" ${m.inv || m.back || (m.bk && m.card) ? 'open' : ''}><summary>Mais opções</summary><div class="edit" style="padding:10px 0 0"><label data-s="card">Entra na fatura<select name="inv"></select></label><label class="row chk" data-s="card" style="margin:0"><input type="checkbox" name="back" ${m.back ? 'checked' : ''}>É um estorno: o valor volta para mim</label></div></details>
${id || k === 't' ? '' : '<button type="button" class="quiet" id="fix" data-s="se" style="justify-self:start">Acontece todo mês? Cadastrar uma vez só</button>'}
${m.bk ? `<p class="mute">Veio do banco como “${esc(m.raw || m.t)}”. O que você mudar aqui fica valendo.</p>${m.card || (k === 't' && m.acc !== 'nada' && m.to !== 'nada') ? '' : `<button type="button" class="quiet" id="own" style="justify-self:start">${k === 't' ? (m.to === 'nada' ? 'Isto é um gasto de verdade' : 'Isto é uma entrada de verdade') : 'Não é gasto nem entrada: é dinheiro meu mudando de lugar'}</button>`}` : ''}
${foot(id ? '<button type="button" id="del">Excluir</button>' : '')}</form>`, () => {
    if ($('own')) $('own').onclick = () => { close(); k === 't' ? realMoney(id) : ownMoney(id); };
    const f = form(), way = () => f.way?.value || '', isCard = () => k === 's' && way()[0] === 'c', cd = () => F.card(way().slice(2)); let touched = !!id;
    const look = () => {
      const n = +f.n.value || 1, card = isCard(), se = (k === 's' && !card) || k === 'e';
      f.querySelectorAll('[data-s]').forEach(e => { e.hidden = !{ s: k === 's' && !(e.dataset.solo !== undefined), e: k === 'e', g: k === 'g', t: k === 't', card, many: card && n > 1, acc: k === 't' || k === 'e', gacc: k === 'g' && !!S.length, se, rem: se && k === 's' && f.open.checked }[e.dataset.s]; });
      f.querySelectorAll('[data-kind]').forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === k)); $('openl').textContent = k === 'e' ? 'Ainda não recebi' : 'Ainda não paguei'; $('dl').textContent = se && f.open.checked ? (k === 'e' ? 'Vai entrar em' : 'Vence em') : 'Data'; f.querySelector('.main').hidden = k === 'g' && !S.length;
      if (card && f.date.value) { const c = cd(), auto = F.invOf(c, f.date.value), was = f.inv.dataset.set ? f.inv.value : m.inv || ''; f.inv.dataset.set = 1; f.inv.innerHTML = opts({ '': `Automática: ${F.monthName(auto)}`, ...Object.fromEntries(F.range(F.addM(auto, -1), F.addM(auto, 2)).concat(was && (was < F.addM(auto, -1) || was > F.addM(auto, 2)) ? [was] : []).map(x => [x, 'Vence em ' + F.monthName(x)])) }, was); const one = f.inv.value || auto, v = F.cents(f.v.value), tot = f.vt.value === 'cada' && n > 1 ? v * n : v; $('invinfo').textContent = (n > 1 ? `${n} parcelas${v > 0 ? ` de ${F.money(F.split(tot, n, 1))}` : ''}. A primeira entra` : 'Entra') + ` na fatura que vence em ${br(F.dueDate(c, one))}.`; }
    };
    f.addEventListener('input', e => { if (e.target.name === 'open') touched = true; if (e.target.name === 'date' && !touched) f.open.checked = f.date.value > today(); look(); }); look();
    f.querySelector('.kinds')?.addEventListener('click', e => { const x = e.target.dataset.kind; if (x) { k = x; look(); f.v.focus(); } });
    if ($('mksave')) $('mksave').onclick = () => saveForm(); if ($('fix')) $('fix').onclick = () => { const v = F.cents(f.v.value); billForm(null, { k, v: v > 0 ? v : 0, t: f.t.value.trim(), cat: f['cat_' + k]?.value }); };
    f.onsubmit = e => {
      e.preventDefault(); let v = value(f); if (v == null) return; const d = f.date.value, note = f.note.value.trim(); if (!d) return bad('Escolha a data.', f.date); if (['g', 't'].includes(k) && d > today()) return bad('Escolha hoje ou um dia que já passou.', f.date);
      const o = { k, v, date: d, t: f.t.value.trim(), note }, card = isCard(), n = Math.round(+f.n.value) || 1;
      if (k === 's' || k === 'e') { o.cat = f['cat_' + k].value || (k === 's' ? 'outros' : 'recebimentos'); Object.assign(o, { card: '', n: 1, inv: '', back: false, remind: '', acc: k === 'e' ? f.acc.value : way()[0] === 'a' ? way().slice(2) : F.mainAcc() }); }
      if (card) {
        if (n < 1 || n > 120) return bad('Use de 1 a 120 parcelas.', f.n); const c = cd(); if (n > 1 && f.vt.value === 'cada') o.v = v = v * n; if (v < n) return bad('O valor é pequeno demais para tantas parcelas.', f.v); Object.assign(o, { card: c.id, n, inv: f.inv.value, back: f.back.checked, acc: '', paid: true, pd: '' });
        const lastInv = F.addM(o.inv || F.invOf(c, d), n - 1); if (lastInv < c.since) return bad(`O planner acompanha este cartão a partir da fatura de ${F.monthName(c.since)}. Esta compra ficaria antes disso.`, f.date);
      } else if (k === 's' || k === 'e') { o.paid = !f.open.checked; if (o.paid && d > today()) return bad(`A data ainda não chegou. Marque “${$('openl').textContent}” ou mude a data.`, f.date); o.pd = o.paid ? (id && m.paid !== false && m.pd && m.date === d ? m.pd : d) : ''; if (!o.paid) o.remind = f.remind.value; }
      if (k === 'g') { if (!S.length) return; Object.assign(o, { save: f.save.value, out: !!f.out.value, acc: f.gacc.value }); const s = F.save(o.save); if (!id && o.out && v > F.worth(s, today())) return bad(`Há ${F.money(F.worth(s))} guardados aqui. Retire no máximo isso.`, f.v); }
      if (k === 't') { Object.assign(o, { acc: f.acc.value, to: f.to.value }); if (o.acc === o.to) return bad('Escolha duas contas diferentes.', f.to); }
      if (!id && k === 's') try { localStorage.setItem(LAST, way()); } catch {}
      if (!id && (k === 's' || k === 'e')) { const twin = F.moves().find(x => x.bk && x.k === k && x.v === v && (x.card || '') === (o.card || '') && Math.abs(days(x.date) - days(d)) <= 1 && !!x.back === !!o.back); if (twin && f.dataset.twin !== twin.id) { f.dataset.twin = twin.id; return bad(`Este valor já veio do banco: “${twin.t}”, em ${br(twin.date)}. Se for outro lançamento, toque em Salvar de novo.`); } }
      if (m.bk) { Object.assign(o, { mine: true, sure: true }); if (o.cat && o.cat !== m.cat) learn(id, { cat: o.cat }); }
      const to = id || uid(), was = id && { ...store.get('moves/' + id) }; store.edit('moves/' + to, { ...o, ...(id ? {} : { at: Date.now(), gone: false }) }); close();
      const inv = card && (o.inv || F.invOf(cd2(o.card), d)), month = card ? inv : d.slice(0, 7), text = { s: `Gasto de ${F.money(v)} salvo.`, e: `Entrada de ${F.money(v)} salva.`, g: `${F.money(v)} ${o.out ? 'retirados' : 'guardados'}.`, t: 'Transferência salva.' }[k];
      toast(text + (card ? ` Fatura de ${F.monthName(inv)}.` : '') + (k === 's' ? limitNote(o.cat, month) : ''), () => id ? store.edit('moves/' + id, was) : store.edit('moves/' + to, { gone: true })); fromList?.();
    };
    if ($('del')) $('del').onclick = () => { store.edit('moves/' + id, { gone: true }); close(); toast('Lançamento excluído.', () => store.edit('moves/' + id, { gone: false })); };
  });
}
const cd2 = id => F.card(id);

/* conta fixa, entrada fixa, assinatura ou parcelamento */
const paidMonths = b => Object.keys(b).filter(k => k.startsWith('m_') && b[k]?.paid).map(k => k.slice(2)).sort().reverse();
export function billForm(id, preset = {}) {
  const b = id ? store.get('bills/' + id) : { k: 's', every: 1, remind: 1440, ...preset }; if (!b) return; const inc = b.k === 'e', me = id && F.bill(id), now = F.now(), hist = id ? paidMonths(b) : [], started = id && (hist.length || b.from < now), cards = inc ? [] : F.openCards();
  const pay = { ...Object.fromEntries(F.accounts().map(a => ['a:' + a.id, esc(a.name)])), ...Object.fromEntries(cards.map(c => ['c:' + c.id, 'Cartão ' + esc(c.name)])) }, way = b.card ? 'c:' + b.card : 'a:' + (b.acc || F.mainAcc()); if (!(way in pay)) pay[way] = b.card ? esc(F.card(b.card)?.name || 'Cartão') : esc(F.account(b.acc).name);
  const end = b.n ? 'n' : b.to ? 'to' : '', to = b.to || F.addM(now, 11);
  show(`<form class="edit" novalidate>${head(id ? 'Editar ' + (inc ? 'entrada fixa' : 'conta') : inc ? 'Nova entrada fixa' : 'Nova conta fixa')}
<label>Nome<input data-l="conta" name="t" maxlength="60" autocomplete="off" value="${esc(b.t)}" placeholder="Ex.: ${inc ? 'salário' : 'internet'}" ${id ? '' : 'autofocus'}></label>
<div class="two"><label>Valor${field('v', b.v)}</label><label>${inc ? 'Entra no dia' : 'Vence no dia'}<input name="day" type="number" inputmode="numeric" min="1" max="31" value="${b.day || ''}" placeholder="1 a 31"></label></div>
<label class="row chk" style="margin:0"><input type="checkbox" name="vari" ${b.vari ? 'checked' : ''}>O valor muda todo mês. Use este só como previsão</label>
${inc ? '' : `<label class="row chk" data-s="acc" style="margin:0"><input type="checkbox" name="move" ${b.exact ? '' : 'checked'}>Em fim de semana ou feriado, vence no próximo dia útil</label>`}
<label>Categoria<select name="cat">${opts(Object.fromEntries(F.cats(b.k).concat(b.cat && F.cat(b.cat).gone ? [F.cat(b.cat)] : []).map(c => [c.id, esc(c.name)])), b.cat || (inc ? 'salario' : 'casa'))}</select></label>
<div class="two"><label>Até quando<select name="end">${opts({ '': 'Não tem fim', n: 'Tem número de parcelas', to: 'Acaba em um mês certo' }, end)}</select></label><label data-s="to">Último mês<input type="month" name="to" value="${to}"></label><label ${Object.keys(pay).length < 2 ? 'hidden' : ''}>${inc ? 'Entra em' : 'Pago com'}<select name="way">${opts(pay, way)}</select></label></div>
<div class="two" data-s="n"><label>Próxima parcela é a número<input name="n0" type="number" inputmode="numeric" min="1" max="600" value="${b.n0 || 1}" ${started ? 'disabled' : ''}></label><label>Total de parcelas<input name="n" type="number" inputmode="numeric" min="1" max="600" value="${b.n || ''}"></label></div>
<label data-s="eff">A mudança vale a partir de<select name="eff">${opts({ [now]: 'este mês', [F.addM(now, 1)]: 'o mês que vem' }, hist.includes(now) ? F.addM(now, 1) : now)}</select></label>
<details ${id && (b.auto || b.note || +b.every !== 1) ? 'open' : ''}><summary>Mais opções</summary><div class="edit" style="padding:10px 0 0"><div class="two"><label>Primeiro mês<input type="month" name="from" value="${b.from || ''}" ${started ? 'disabled' : ''}></label><label>Repete<select name="every" ${started ? 'disabled' : ''}>${opts(F.EVERY, b.every || 1)}</select></label></div>
<label class="row chk" data-s="acc" style="margin:0"><input type="checkbox" name="auto" ${b.auto ? 'checked' : ''}>${inc ? 'Marcar sozinho como recebido no dia' : 'Débito automático: marcar sozinha como paga no dia'}</label>${inc ? '' : `<label data-s="acc">Aviso<select name="remind">${opts(F.REMIND, b.remind)}</select></label>`}<label>Observação<textarea data-l="conta-nota" name="note" rows="2" maxlength="1000">${esc(b.note)}</textarea></label></div></details>
${hist.length ? `<details><summary>${inc ? 'Histórico de recebimentos' : 'Histórico de pagamentos'}</summary>${hist.map(m => `<div class="item"><span class="open"><span>${F.monthName(m)}</span><small>${inc ? 'recebido' : 'paga'} em ${br(b['m_' + m].paid)}</small></span><b class="val">${M(b['m_' + m].v)}</b></div>`).join('')}</details>` : ''}
${foot(id ? '<button type="button" id="del">Excluir</button>' : '')}</form>`, () => {
    const f = form(), r = me && F.ruleOf(me, F.addM(now, 1)); let free = !!b.from;
    const look = () => { const card = f.way.value[0] === 'c', chg = started && (F.cents(f.v.value) !== b.v || +f.day.value !== b.day || (card ? f.way.value.slice(2) : '') !== (b.card || '')); f.querySelectorAll('[data-s]').forEach(e => { e.hidden = !{ to: f.end.value === 'to', n: f.end.value === 'n', eff: chg, acc: !card }[e.dataset.s]; }); if (!free) { const d = +f.day.value; const due = d >= 1 && d <= 31 ? F.dayIn(now, d) : ''; f.from.value = due && (!card && f.move?.checked ? F.bankDue(due) : due) >= today() ? now : F.addM(now, 1); } };
    f.addEventListener('input', e => { if (e.target.name === 'from') free = true; look(); }); look();
    f.onsubmit = e => {
      e.preventDefault(); const t = f.t.value.trim(); if (!t) return bad('Dê um nome.', f.t); const v = value(f); if (v == null) return; const day = Math.round(+f.day.value); if (!(day >= 1 && day <= 31)) return bad('Escreva o dia, de 1 a 31.', f.day);
      const card = f.way.value[0] === 'c' ? f.way.value.slice(2) : '', from = started ? b.from : f.from.value; if (!F.isM(from)) return bad('Escolha o primeiro mês.', f.from);
      const o = { k: b.k, t, v, day, cat: f.cat.value, vari: f.vari.checked, card, acc: card ? '' : f.way.value.slice(2), from, every: started ? b.every || 1 : +f.every.value, note: f.note.value.trim(), remind: inc ? '' : f.remind.value, ...(!inc && { exact: !f.move.checked }), n: 0, n0: 1, to: '' };
      if (f.end.value === 'n') { o.n = Math.round(+f.n.value); o.n0 = started ? b.n0 || 1 : Math.round(+f.n0.value); if (!(o.n >= 1 && o.n <= 600)) return bad('Escreva o total de parcelas.', f.n); if (!(o.n0 >= 1 && o.n0 <= o.n)) return bad('A próxima parcela precisa ser menor ou igual ao total.', f.n0); }
      if (f.end.value === 'to') { o.to = f.to.value; if (!F.isM(o.to) || o.to < from) return bad('O último mês precisa ser depois do primeiro.', f.to); }
      o.auto = !card && f.auto.checked ? b.auto || (from > now ? from : now) : '';
      if (started) { const E = f.eff.value; if (E > from && (v !== b.v || day !== b.day || card !== (b.card || ''))) { const was = (b.was || []).filter(w => w.to < E), p = F.addM(E, -1); if (!was.some(w => w.to === p)) { const w = F.ruleOf(b, p); was.push({ to: p, v: w.v, day: w.day, card: w.card || '' }); } o.was = was; } else if (E <= from) o.was = []; }
      if (b.auto && !o.auto) for (const m of F.range(b.auto, now)) { const l = F.occ({ id, ...b }, m); if (l?.paid && !b['m_' + m]?.paid) o['m_' + m] = { ...b['m_' + m], paid: l.paid, v: l.v, acc: l.acc }; } // o que já foi pago sozinho continua pago
      store.edit('bills/' + (id || uid()), { ...o, ...(id ? {} : { at: Date.now(), gone: false }) }); close(); toast(id ? 'Salvo.' : `“${t}” cadastrada. Começa em ${F.monthName(from)}.`);
    };
    if ($('del')) $('del').onclick = () => {
      const path = 'bills/' + id, wipe = () => { store.edit(path, { gone: true }); close(); toast('Excluída.', () => store.edit(path, { gone: false })); }; if (!started) return wipe();
      const stop = hist.includes(now) ? now : F.addM(now, -1), old = { to: b.to || '', n: b.n || 0, n0: b.n0 || 1 };
      show(`<div class="edit">${head('Excluir “' + esc(b.t) + '”')}<div class="pick"><button type="button" id="stop" autofocus><span>Encerrar<small>Não aparece mais daqui para a frente. O que já foi pago continua no histórico.</small></span></button><button type="button" id="wipe"><span>Excluir tudo<small>Some também dos meses passados, e o saldo e os relatórios mudam.</small></span></button></div></div>`, () => { $('stop').onclick = () => { store.edit(path, { to: stop }); close(); toast('Encerrada. O histórico foi mantido.', () => store.edit(path, old)); }; $('wipe').onclick = wipe; });
    };
  });
}
/* uma conta em um mês: valor, vencimento e pagamento */
export function occForm(id, m, paying) {
  const b = F.bill(id), l = b && F.occ(b, m); if (!l) return; const inc = b.k === 'e', path = 'bills/' + id, key = 'm_' + m, x = b[key] || {};
  show(`<form class="edit" novalidate>${head(esc(b.t))}<p class="mute">${[F.monthName(m), l.of ? `parcela ${l.n} de ${l.of}` : '', l.card ? 'no cartão ' + esc(F.card(l.card)?.name || '') : l.paid ? (inc ? 'recebido' : 'paga') + ' em ' + br(l.paid) : ''].filter(Boolean).join(' · ')}</p>
<div class="two"><label>Valor deste mês${field('v', l.v, '0,00', paying ? 'autofocus' : '')}</label><label>${l.card ? 'Cobrança em' : inc ? 'Entra em' : 'Vence em'}<input type="date" name="due" value="${l.date}" min="${m}-01" max="${l.date > F.dayIn(m, 31) ? l.date : F.dayIn(m, 31)}"></label></div>
${l.date !== l.plain ? `<p class="mute">Dia ${br(l.plain)} não é dia útil, então vence no dia útil seguinte.</p>` : ''}
${l.card ? '' : `<div class="two"><label>${inc ? 'Recebi em' : 'Paguei em'}<input type="date" name="d" value="${l.paid || today()}" max="${today()}"></label>${accPick('acc', 'Conta', l.acc)}</div>`}
<div class="row"><button type="button" class="quiet" id="ball">${inc ? 'Editar a entrada fixa' : 'Editar a conta fixa'}</button><button type="button" class="quiet" id="skip">Não ${inc ? 'tem' : 'cobrar'} neste mês</button></div>
<p id="fmsg" role="alert"></p><div class="row between foot"><button type="button" id="keep">${l.card || l.paid ? 'Salvar' : 'Só salvar o valor'}</button>${l.card ? '' : l.paid ? `<button type="button" id="undo">${inc ? 'Ainda não recebi' : 'Ainda não paguei'}</button>` : `<button class="main">${inc ? 'Recebi' : 'Paguei'}</button>`}</div></form>`, () => {
    const f = form(), save = pay => { const v = value(f); if (v == null) return; const due = f.due.value; if (due !== l.date && due.slice(0, 7) !== m) return bad(`Escolha um dia de ${F.monthName(m)}.`, f.due); if (pay && (!f.d.value || f.d.value > today())) return bad('Escolha o dia do pagamento, até hoje.', f.d);
      const sure = pay || x.v != null || v !== l.v; store.edit(path, { [key]: { ...x, ...(sure && { v }), ...(due !== l.date || x.due ? { due } : {}), ...(pay ? { paid: f.d.value, acc: f.acc.value, no: false } : {}) } }); close(); toast(pay ? told(l, true) : 'Salvo só neste mês.', () => store.edit(path, { [key]: b[key] ?? null })); };
    f.onsubmit = e => { e.preventDefault(); save(!l.card); }; $('keep').onclick = () => save(!!l.paid && !l.card); if ($('undo')) $('undo').onclick = () => { const back = F.pay(l, { off: true }); close(); toast(told(l, false), back); };
    $('ball').onclick = () => billForm(id); $('skip').onclick = () => { store.edit(path, { [key]: { ...x, skip: true, paid: '' } }); close(); toast(`“${b.t}” não conta em ${F.monthName(m)}.`, () => store.edit(path, { [key]: b[key] ?? null })); };
  });
}

/* cartões e faturas */
const sinceFor = c => { let m = F.addM(F.now(), -1); while (F.dueDate(c, m) < today()) m = F.addM(m, 1); return m; };
export function cardForm(id, done) {
  const c = id ? store.get('cards/' + id) : { remind: 1440 }; if (!c) return; const color = id ? F.tint({ id, ...c }) : Object.keys(F.TINTS)[F.cards().length % 8];
  show(`<form class="edit" novalidate>${head(id ? 'Editar cartão' : 'Novo cartão')}
<label>Nome do cartão<input data-l="cartao" name="name" maxlength="40" autocomplete="off" value="${esc(c.name)}" placeholder="Ex.: Nubank" ${id ? '' : 'autofocus'}></label>
<div class="two"><label>Fecha no dia<input name="close" type="number" inputmode="numeric" min="1" max="31" value="${c.close || ''}" placeholder="1 a 31"></label><label>Vence no dia<input name="due" type="number" inputmode="numeric" min="1" max="31" value="${c.due || ''}" placeholder="1 a 31"></label></div>
<p class="mute">Os dois dias aparecem na fatura e no aplicativo do cartão. Compra feita no dia do fechamento já vai para a fatura seguinte. Se o vencimento cair em fim de semana ou feriado, o planner passa para o próximo dia útil.</p>
<label>Limite do cartão (opcional)${field('limit', c.limit || '')}</label><fieldset class="tints"><legend>Cor do cartão</legend>${Object.entries(F.TINTS).map(([k, [n, x]]) => `<label><input type="radio" name="color" value="${k}" ${k === color ? 'checked' : ''} aria-label="${n}"><span style="background:${x}"></span></label>`).join('')}</fieldset><div id="first"></div>
<details><summary>Mais opções</summary><div class="edit" style="padding:10px 0 0">${accPick('acc', 'A fatura é paga com', c.acc)}<label>Aviso do vencimento<select name="remind">${opts(F.REMIND, c.remind)}</select></label><label class="row chk" style="margin:0"><input type="checkbox" name="auto" ${c.auto ? 'checked' : ''}>Débito automático: marcar a fatura como paga no dia</label></div></details>
${foot(id ? `<button type="button" id="del">${c.off ? 'Voltar a usar' : 'Excluir'}</button>` : '')}</form>`, () => {
    const f = form(), days = () => { const a = Math.round(+f.close.value), b = Math.round(+f.due.value); return a >= 1 && a <= 31 && b >= 1 && b <= 31 ? { close: a, due: b } : null; }; let shown = '';
    const look = () => { if (id) return; const d = days(), key = JSON.stringify(d); if (key === shown) return; shown = key; if (!d) { $('first').innerHTML = ''; return; } const s = sinceFor(d); $('first').innerHTML = F.range(s, F.invOf(d, today()) < s ? s : F.invOf(d, today())).map(m => `<label style="display:block;margin-top:8px">Quanto já tem na fatura que vence em ${br(F.dueDate(d, m))}?${field('i_' + m, '')}</label>`).join('') + '<p class="mute" style="margin-top:6px">Pode deixar em branco. Se tiver compras parceladas, lance cada uma depois, com a data da compra.</p>'; };
    f.addEventListener('input', look); look();
    f.onsubmit = e => {
      e.preventDefault(); const name = f.name.value.trim(), d = days(); if (!name) return bad('Dê um nome ao cartão.', f.name); if (!d) return bad('Escreva os dois dias, de 1 a 31.', f.close.value ? f.due : f.close); if (d.close === d.due) return bad('O fechamento e o vencimento não podem ser no mesmo dia.', f.due);
      const lim = f.limit.value.trim() ? F.cents(f.limit.value) : 0; if (!(lim >= 0)) return bad('Não entendi o limite.', f.limit); const o = { name, color: f.color.value, ...d, limit: lim, acc: f.acc.value, remind: f.remind.value, auto: f.auto.checked ? c.auto || F.now() : '' }, to = id || uid(), firsts = [];
      if (!id) { o.since = sinceFor(d); for (const i of f.querySelectorAll('[name^=i_]')) if (i.value.trim()) { const v = F.cents(i.value); if (!(v >= 0)) return bad('Não entendi este valor.', i); if (v) firsts.push([i.name.slice(2), v]); } }
      else {
        const paid = F.range(c.since, F.now()).filter(m => F.invoice({ ...c, id }, m)?.paid && F.invoice({ ...c, id }, m).lines.length).at(-1); if (paid && (d.close !== c.close || d.due !== c.due)) o.was = [...(c.was || []).filter(w => w.to < paid), { to: paid, close: c.close, due: c.due }];
        if (c.auto && !o.auto) for (const m of F.range(c.auto, F.now())) { const i = F.invoice({ ...c, id }, m); if (i?.paid && i.pv && !c['f_' + m]) o['f_' + m] = { d: i.paid, v: i.pv, acc: i.acc, rest: 0 }; }
      }
      store.edit('cards/' + to, { ...o, ...(id ? {} : { at: Date.now(), gone: false }) }); for (const [m, v] of firsts) store.edit('moves/' + uid(), { k: 's', t: 'Compras que já estavam na fatura', v, date: today(), cat: 'outros', card: to, inv: m, n: 1, paid: true, note: '', at: Date.now(), gone: false });
      close(); toast(id ? 'Cartão salvo.' : `Cartão ${name} cadastrado.`); done?.();
    };
    if ($('del')) $('del').onclick = () => { const path = 'cards/' + id, usedNow = F.moves().some(m => m.card === id) || F.bills().some(b => b.card === id) || Object.keys(c).some(k => /^[tf]_/.test(k) && c[k]); close(); if (c.off) { store.edit(path, { off: false }); return toast('O cartão voltou para a lista.'); } if (usedNow) { store.edit(path, { off: true }); toast('Cartão guardado em “Que não uso mais”. As compras continuam no histórico.', () => store.edit(path, { off: false })); } else { store.edit(path, { gone: true }); if (location.hash.startsWith('#financas/cartao/' + id)) location.hash = 'financas/cartoes'; toast('Cartão excluído.', () => store.edit(path, { gone: false })); } };
  });
}
export function payForm(id, m) {
  const c = F.card(id), i = c && F.invoice(c, m); if (!i) return; const v0 = i.paid ? i.pv : i.total;
  show(`<form class="edit" novalidate>${head('Pagar fatura ' + esc(c.name))}<p class="mute">Vence em ${br(i.date)} · total ${M(i.total)}${i.state === 'aberta' ? ' · ainda pode receber compras' : ''}</p>
<div class="two"><label>Quanto paguei${field('v', v0)}</label><label>Dia do pagamento<input type="date" name="d" value="${i.paid || today()}" max="${today()}"></label></div>${accPick('acc', 'Paguei com', i.acc)}
<label id="dif" hidden><span id="dift"></span><select name="how"></select></label>${foot(i.paid ? '<button type="button" id="undo">Ainda não paguei</button>' : '', i.paid ? 'Salvar' : 'Paguei')}</form>`, () => {
    const f = form(), look = () => { const v = F.cents(f.v.value), g = v - i.total; $('dif').hidden = !(v > 0) || !g; if (v > 0 && g) { $('dift').textContent = `A diferença é de ${F.money(Math.abs(g))}. O que aconteceu?`; const s = String(g > 0), keep = f.how.dataset.s === s ? f.how.value : i.rest ? 'rest' : ''; f.how.dataset.s = s; f.how.innerHTML = opts(g < 0 ? { rest: 'Paguei só uma parte, o resto vai para a próxima fatura', said: 'O total certo era o que paguei' } : { said: 'Faltou anotar compras ou juros nesta fatura', rest: 'Paguei a mais, vira crédito na próxima' }, keep); } };
    f.addEventListener('input', look); look();
    f.onsubmit = e => { e.preventDefault(); const v = value(f); if (v == null) return; if (!f.d.value || f.d.value > today()) return bad('Escolha o dia do pagamento, até hoje.', f.d); const g = i.total - v, was = { ['t_' + m]: c['t_' + m] ?? null, ['f_' + m]: c['f_' + m] ?? null }, said = g && f.how.value === 'said'; store.edit('cards/' + id, { ...(said && { ['t_' + m]: v }), ['f_' + m]: { d: f.d.value, v, acc: f.acc.value, rest: said ? 0 : g } }); close(); toast(`Fatura ${c.name} paga.`, () => store.edit('cards/' + id, was)); };
    if ($('undo')) $('undo').onclick = () => { const back = F.pay(i, { off: true }); close(); toast('Marcada como não paga.', back); };
  });
}
export function totalForm(id, m) { // só o total, para quem não quer anotar compra por compra
  const c = F.card(id), i = c && F.invoice(c, m); if (!i) return; const open = i.state === 'aberta' || i.state === 'vazia' && today() < i.close;
  show(`<form class="edit" novalidate>${head('Informar o total')}<p>${open ? 'Olhe no aplicativo do cartão quanto a fatura soma até agora. A diferença entra como compras sem detalhe, e o que você lançar depois continua somando.' : 'Escreva o total que veio na fatura. O que não foi lançado entra como compras sem detalhe.'}</p><label>Total da fatura${field('v', i.total, '0,00', 'autofocus')}</label>${foot(i.said != null ? '<button type="button" id="del">Usar a soma das compras</button>' : '')}</form>`, () => {
    form().onsubmit = e => { e.preventDefault(); const v = value(form(), 'v', undefined, true); if (v == null) return; const g = v - i.total; if (open && i.said == null) { if (g) { const to = uid(); store.edit('moves/' + to, { k: 's', t: g > 0 ? 'Compras sem detalhe' : 'Acerto da fatura', v: Math.abs(g), back: g < 0, date: today(), inv: m, card: id, n: 1, cat: 'outros', paid: true, note: '', at: Date.now(), gone: false }); toast('Fatura acertada.', () => store.edit('moves/' + to, { gone: true })); } } else { store.edit('cards/' + id, { ['t_' + m]: v }); toast('Total salvo.', () => store.edit('cards/' + id, { ['t_' + m]: i.said ?? null })); } close(); };
    if ($('del')) $('del').onclick = () => { store.edit('cards/' + id, { ['t_' + m]: null }); close(); };
  });
}

/* reserva, metas de economia, objetivos de compra e investimentos */
export function saveForm(id, preset = {}) {
  const s = id ? store.get('saves/' + id) : { kind: 'meta', ...preset }; if (!s) return; const fixed = F.fixed(), linked = id && store.list('goals').some(g => !g.gone && g.save === id);
  show(`<form class="edit" novalidate>${head(id ? 'Editar' : 'Novo lugar para guardar')}
<label>Tipo<select name="kind">${opts(F.KINDS, s.kind)}</select></label><label>Nome<input data-l="guardado" name="t" maxlength="60" autocomplete="off" value="${esc(s.t)}" placeholder="Ex.: viagem, celular novo"></label>
<label data-s="invest">Onde está investido<select name="type">${opts(Object.fromEntries(F.TYPES.map(t => [t, t])), s.type)}</select></label>
<div class="two"><label>Quero chegar a (opcional)${field('goal', s.goal || '')}</label><label>Até quando (opcional)<input type="date" name="due" value="${s.due || ''}"></label></div>
<label>Quanto quero guardar por mês (opcional)${field('month', s.month || '')}</label>
<div data-s="reserva">${fixed ? `<p class="mute">Suas contas fixas somam ${M(fixed)} por mês. Uma reserva para 3 meses seria ${M(fixed * 3)}.</p><button type="button" class="quiet" id="three">Usar 3 meses de contas</button>` : '<p class="mute">Uma referência comum é guardar de 3 a 6 meses das suas contas fixas.</p>'}</div>
${id ? '' : `<label>Quanto já tem guardado aqui${field('start', '')}</label>`}${linked ? '' : '<label class="row chk" style="margin:0"><input type="checkbox" name="link">Mostrar também na área Metas</label>'}<label>Observação<textarea data-l="guardado-nota" name="note" rows="2" maxlength="1000">${esc(s.note)}</textarea></label>
${foot(id ? `<button type="button" id="del">${s.off ? 'Reabrir' : 'Encerrar'}</button>` : '')}</form>`, () => {
    const f = form(), look = () => { f.querySelectorAll('[data-s]').forEach(e => { e.hidden = e.dataset.s !== f.kind.value; }); if (!id && (!f.t.value || Object.values(F.KINDS).includes(f.t.value))) f.t.value = f.kind.value === 'reserva' ? F.KINDS.reserva : ''; }; f.kind.onchange = look; look(); if ($('three')) $('three').onclick = () => { f.goal.value = F.input(fixed * 3); };
    f.onsubmit = e => {
      e.preventDefault(); const t = f.t.value.trim(); if (!t) return bad('Dê um nome.', f.t); const num = n => f[n].value.trim() ? F.cents(f[n].value) : 0, goal = num('goal'); const month = num('month'); if (!(goal >= 0)) return bad('Não entendi este valor.', f.goal); if (!(month >= 0)) return bad('Não entendi este valor.', f.month); const o = { t, month, kind: f.kind.value, type: f.kind.value === 'invest' ? f.type.value : '', goal, due: f.due.value, note: f.note.value.trim() }, to = id || uid();
      if (!id) { o.start = num('start'); if (!(o.start >= 0)) return bad('Não entendi este valor.', f.start); Object.assign(o, { from: today(), at: Date.now(), gone: false }); } if (f.link?.checked && !goal) return bad('Para aparecer em Metas, escreva quanto quer juntar.', f.goal);
      store.edit('saves/' + to, o); if (f.link?.checked) store.edit('goals/' + uid(), { t, type: 'meta', cat: 'Financeiro', mode: 'poupar', save: to, status: 'andamento', due: o.due, pri: 0, desc: '', steps: [], at: Date.now(), gone: false }); close(); toast(id ? 'Salvo.' : 'Pronto. Toque em Guardar quando colocar dinheiro.');
    };
    if ($('del')) $('del').onclick = () => { const used = F.deposits(id).length || s.start || Object.keys(s).some(k => k.startsWith('p_') && s[k]), path = 'saves/' + id; if (s.off) { store.edit(path, { off: false }); close(); return; } if (used && F.worth(F.save(id)) > 0) return bad('Ainda há dinheiro aqui. Retire antes, em Guardar, ou atualize o valor para zero.'); store.edit(path, used ? { off: true } : { gone: true }); close(); toast('Encerrado.', () => store.edit(path, { off: false, gone: false })); };
  });
}
export function valueForm(id) {
  const s = F.save(id); if (!s) return; const v = F.worth(s), key = 'p_' + today();
  show(`<form class="edit" novalidate>${head('Atualizar valor')}<p>Veja no banco ou na corretora quanto “${esc(s.t)}” vale hoje. A diferença conta como rendimento, e não como dinheiro guardado por você.</p><label>Vale hoje${field('v', v, '0,00', 'autofocus')}</label>${foot('')}</form>`, () => { form().onsubmit = e => { e.preventDefault(); const n = value(form(), 'v', undefined, true); if (n == null) return; store.edit('saves/' + id, { [key]: { v: n, at: Date.now() } }); close(); toast('Valor atualizado.', () => store.edit('saves/' + id, { [key]: s[key] ?? null })); }; });
}

/* contas e saldo */
export function accountForm(id, done) {
  const a = id ? F.accounts(true).find(x => x.id === id) : null; if (id && !a) return; const many = F.accounts().length > 1;
  show(`<form class="edit" novalidate>${head(id ? 'Minha conta' : 'Nova conta')}<label>Nome<input data-l="conta-banco" name="name" maxlength="40" autocomplete="off" value="${esc(a?.name)}" placeholder="Ex.: poupança, carteira" ${id ? '' : 'autofocus'}></label><label>Quanto tem nela hoje${field('v', a?.start != null ? F.balance(a) : '', '0,00', id ? 'autofocus' : '')}</label><p class="mute">O saldo muda sozinho com o que você marcar como pago ou recebido. Se um dia não bater com o banco, corrija aqui.</p>
${id && many ? `<label class="row chk" style="margin:0"><input type="checkbox" name="main" ${F.mainAcc() === id ? 'checked disabled' : ''}>Usar esta conta como padrão</label>` : ''}${foot(id && many && F.mainAcc() !== id ? `<button type="button" id="del">${a.off ? 'Voltar a usar' : 'Não uso mais'}</button>` : '')}</form>`, () => {
    const f = form(); f.onsubmit = e => { e.preventDefault(); const name = f.name.value.trim(); if (!name) return bad('Dê um nome.', f.name); const v = F.cents(f.v.value || (id && a.start == null ? '' : '0')); if (f.v.value.trim() && Number.isNaN(v)) return bad('Não entendi este valor.', f.v); const to = id || uid(); store.edit('accounts/' + to, { name, gone: false, ...(a?.at ? {} : { at: Date.now() }) }); if (!Number.isNaN(v) && (!a || a.start == null || v !== F.balance(a))) F.setBalance(to, v); if (f.main?.checked && !f.main.disabled) for (const x of F.accounts(true)) store.edit('accounts/' + x.id, { name: x.name, main: x.id === to }); close(); toast('Conta salva.'); done?.(); };
    if ($('del')) $('del').onclick = () => { if (!a.off && F.balance(a)) return bad('Ainda há saldo nesta conta. Transfira para outra ou acerte para zero antes.'); store.edit('accounts/' + id, { off: !a.off }); close(); };
  });
}

/* categorias */
export function catForm(id, k = 's') {
  const c = id ? F.cat(id) : { k, icon: 'h_estrela' }, fixed = ['outros', 'recebimentos'].includes(id), icons = [...new Set([c.icon, ...Object.keys(F.ICONS)])].filter(i => i in ICO);
  show(`<form class="edit" novalidate>${head(id ? 'Editar categoria' : 'Nova categoria')}<label>Nome<input data-l="categoria-gasto" name="name" maxlength="30" autocomplete="off" value="${esc(c.name)}" ${id ? '' : 'autofocus'}></label><fieldset class="pics"><legend>Figura</legend>${icons.map(i => `<label><input type="radio" name="icon" value="${i}" ${i === c.icon ? 'checked' : ''} aria-label="${F.ICONS[i] || c.name}"><span>${icon(i)}</span></label>`).join('')}</fieldset>${foot(id && !fixed ? '<button type="button" id="del">Excluir</button>' : '')}</form>`, () => {
    const f = form(); f.onsubmit = e => { e.preventDefault(); const name = f.name.value.trim(); if (!name) return bad('Dê um nome.', f.name); if (F.cats(c.k).some(x => x.id !== id && x.name.toLowerCase() === name.toLowerCase())) return bad('Já existe uma categoria com este nome.', f.name); store.edit('fcats/' + (id || uid()), { name, icon: f.icon.value || 'f_outros', k: c.k, gone: false, ...(id ? {} : { at: Date.now() }) }); close(); toast('Categoria salva.'); };
    if ($('del')) $('del').onclick = () => { store.edit('fcats/' + id, { name: c.name, icon: c.icon, k: c.k, gone: true }); close(); toast('Categoria excluída. Os lançamentos antigos continuam com o nome dela.', () => store.edit('fcats/' + id, { gone: false })); };
  });
}

/* bloco do Início */
export function finHome() {
  if (F.empty()) return `<p class="none">Anote o que entra, as contas e os gastos em um lugar só. Leva poucos minutos para começar.</p><a class="btn main" href="#financas">Começar</a>`;
  const m = F.month(F.now()), b = F.budget(F.now()), late = F.late(), next = F.coming(7).filter(l => !l.auto), l = [...late, ...next.filter(x => !late.some(y => F.ref(y) === F.ref(x)))], warn = F.alerts(F.now()), lim = b.total || m.inc, over = m.exp > lim;
  return `<div class="ftiles"><div><span>${F.known() ? 'Saldo hoje' : 'Entradas do mês'}</span><b>${M(F.known() ? F.total() : m.inc)}</b></div><div><span>Despesas do mês</span><b>${M(m.exp)}</b></div><div><span>Sobra do mês</span><b>${M(m.left)}</b></div></div>${lim ? `${meter(F.pct(m.exp, lim), `${F.pct(m.exp, lim)}% usado`)}<p class="mute" style="margin-top:6px">${over ? `As despesas passaram ${b.total ? 'do limite' : 'das entradas'} em ${M(m.exp - lim)}.` : `${F.pct(m.exp, lim)}% ${b.total ? 'do limite do mês' : 'do que entra no mês'}.`}</p>` : ''}${warn.filter(w => w.id).slice(0, 2).map(warnRow).join('')}
${l.length ? `<div style="margin-top:8px">${l.slice(0, 4).map(x => finRow(x, { home: true })).join('')}${l.length > 4 ? `<p class="mute" style="margin-top:8px">E mais ${l.length - 4}.</p>` : ''}</div>` : '<p class="mute none">Nenhuma conta vence nos próximos 7 dias.</p>'}<button type="button" data-fin-new="s" data-k="fnew" style="margin-top:12px">Anotar gasto</button>`;
}
export const warnRow = w => `<p class="fwarn">${icon('i_alerta')}<span>${esc(w.name)}: ${w.level === 'over' ? `passou ${M(w.v - w.lim)} do limite` : `${F.pct(w.v, w.lim)}% do limite, restam ${M(w.lim - w.v)}`}</span></p>`;

document.addEventListener('click', e => {
  const b = e.target.closest('[data-fin-ck],[data-fin],[data-fin-new],[data-fin-hide]'); if (!b || $('dlg').contains(b)) return; const s = b.dataset;
  if (s.finCk) check(s.finCk); else if (s.fin) openLine(s.fin); else if (s.finHide !== undefined) { F.setHidden(!F.hidden()); store.touch(); }
  else ({ bill: () => billForm(null, { k: 's' }), inc: () => billForm(null, { k: 'e' }), card: () => cardForm(), save: () => saveForm(null, s.kind === 'invest' ? { kind: 'invest', t: 'Meus investimentos' } : {}) })[s.finNew]?.() ?? (['s', 'e', 'g', 't'].includes(s.finNew) && moveForm(null, { k: s.finNew, ...(s.save && { save: s.save }), ...(s.card && { card: s.card }) }));
});
