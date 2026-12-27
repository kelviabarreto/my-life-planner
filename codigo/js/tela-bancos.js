// Finanças, Bancos: ligar pela Pluggy, escolher onde cada conta entra, conferir categorias e desligar.
import { $, esc, icon, toast, today, plus } from './util.js';
import * as store from './store.js';
import * as F from './financas.js';
import * as B from './bancos.js';
import { doubts, learn } from './bancos-regras.js';
import { html, empty, br } from './ui.js';
import { show, close, head, opts } from './formularios.js';

const PASS = 'https://passport.pluggy.ai', link = (t = 'Pluggy Passport') => `<a href="${PASS}" target="_blank" rel="noopener">${t}</a>`, M = v => esc(F.money(v));
const when = t => { if (!t) return 'ainda não'; const d = new Date(t), p = n => String(n).padStart(2, '0'), k = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; return `${k === today() ? 'hoje' : k === plus(today(), -1) ? 'ontem' : br(k)}, ${p(d.getHours())}h${p(d.getMinutes())}`; };
const FROM = { 1: 'Do começo deste mês', 3: 'Dos últimos 3 meses', 6: 'Dos últimos 6 meses', 12: 'Dos últimos 12 meses' }, start = n => F.addM(F.now(), 1 - n) + '-01';
let mode = '', days = {}, err = '';

/* aviso curto no Resumo e no Saldo */
export function bankNote() {
  if (!B.on()) return `<p class="mute bnote"><a href="#financas/bancos">Conectar meus bancos</a> para os gastos entrarem sozinhos.</p>`;
  const bad = B.banks().filter(b => b.st !== 'ok'), wait = B.pendingAccs().length, n = doubts().length, at = store.get('config/bancos')?.at, run = B.running();
  if (bad.length || wait) return `<p class="fwarn">${icon('i_alerta')}<span>${bad.length ? `${esc(bad.map(b => B.bankName(b.id)).join(', '))}: precisa de atenção.` : 'Falta escolher onde entram as contas do banco.'} <a href="#financas/bancos">Ver bancos</a></span></p>`;
  return `<p class="mute bnote">${run ? esc(run) : `Bancos lidos ${when(at)}`} · <a href="#financas/bancos">${n ? `${n} ${n === 1 ? 'gasto' : 'gastos'} para conferir` : 'Ver bancos'}</a></p>`;
}
export function openBanks() { mode = ''; err = ''; }

export function draw(el) {
  const k = !B.on() || mode === 'ligar' ? 'ligar' : B.pendingAccs().length ? 'escolher' + B.pendingAccs().map(a => a.id).join() : 'lista';
  if (el.dataset.mode !== k) { el.dataset.mode = k; delete el.dataset.h; el.innerHTML = ''; if (k === 'ligar') connect(el); else if (k !== 'lista') choose(el); }
  if (k === 'lista') list(el);
}

/* ligar: chaves e códigos, tudo em um formulário só */
function connect(el) {
  const more = B.on();
  el.innerHTML = `<form class="hcard bform" novalidate autocomplete="off"><h2>${more ? 'Adicionar banco' : 'Conectar meus bancos'}</h2>
<p>${more ? `Conecte o banco no ${link()}, marque-o em “Conexões na API” e copie o código dele.` : `Os gastos, entradas e faturas passam a chegar sozinhos, uma vez por dia. É só leitura: o planner não consegue pagar nem transferir. A ligação é feita pela Pluggy, empresa autorizada pelo Banco Central, no ${link()}.`}</p>
${more ? '<details><summary>Trocar as chaves</summary><div class="edit" style="padding:10px 0 0">' : ''}<label>Client ID<input name="cid" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="200"></label><label>Client Secret<input name="sec" type="password" autocomplete="new-password" autocapitalize="off" spellcheck="false" maxlength="400"></label>${more ? '</div></details>' : ''}
<label>Códigos dos bancos (itemId)<textarea name="items" rows="5" autocapitalize="off" spellcheck="false" placeholder="Cole aqui, um embaixo do outro"></textarea></label><p class="mute" id="bcount" role="status"></p>
<p class="mute">As chaves vão direto para o cofre criptografado do seu Supabase. Elas não ficam neste aparelho e não aparecem de novo.</p>
<p id="bmsg" role="alert"></p><div class="row between">${more ? '<button type="button" class="quiet" id="bback">Voltar</button>' : '<span></span>'}<button class="main">Conectar</button></div></form>`;
  const f = el.querySelector('form'), no = (t, e) => { $('bmsg').textContent = t; e?.focus(); }, found = () => B.codes(f.items.value, [f.cid.value.trim().toLowerCase()]); if ($('bback')) $('bback').onclick = () => { mode = ''; draw(el); };
  f.items.oninput = () => { const n = found().length; $('bcount').textContent = n ? `${n} ${n === 1 ? 'código encontrado' : 'códigos encontrados'}.` : ''; };
  f.onsubmit = async e => {
    e.preventDefault(); const id = f.cid.value.trim(), sec = f.sec.value.trim(), l = found(); if ((!more || id || sec) && !(id && sec)) return no('Cole o Client ID e o Client Secret.', id ? f.sec : f.cid); if (!l.length) return no('Cole o código de pelo menos um banco. Ele tem este formato: 1a2b3c4d-0000-0000-0000-000000000000.', f.items);
    const b = f.querySelector('.main'); b.disabled = true; mode = 'ligar'; no('Conferindo as chaves…');
    try {
      if (id) { await B.saveKeys(id, sec); f.sec.value = ''; } const bad = []; let n = 0; for (const c of l) { no(`Conferindo o banco ${++n} de ${l.length}…`); try { await B.readBank(c); } catch (x) { if (x.code !== 'item' && x.code !== 'fora') throw x; bad.push([c, x]); } }
      if (bad.length === l.length) { if (id) f.sec.value = sec; throw bad[0][1]; } F.setCfg({ done: true }); mode = ''; if (bad.length) toast(`${bad.length === 1 ? 'Um código não funcionou' : `${bad.length} códigos não funcionaram`}: ${bad.map(x => x[0].slice(0, 8)).join(', ')}. Os outros foram ligados.`); if ($('fl2')) draw($('fl2')); scrollTo(0, 0);
    } catch (x) { if (f.isConnected) { b.disabled = false; no(B.say(x)); } }
  };
}

/* escolher onde cada conta entra */
function choose(el) {
  const l = B.pendingAccs(), taken = new Set(store.list('baccs').filter(a => a.link).map(a => a.link)), raw = id => store.get('banks/' + id)?.name || '', bank = a => /pluggy/i.test(raw(a.bank)) ? a.name : raw(a.bank);
  const pick = a => { const card = a.kind === 'cartao', col = card ? 'cards/' : 'accounts/', all = card ? F.openCards() : F.accounts(), free = all.filter(x => !taken.has(col + x.id) && !(x.id === 'conta' && x.start == null && !x.at)), again = all.filter(x => taken.has(col + x.id)), w = bank(a).toLowerCase().split(' ')[0], hit = free.find(x => x.name.toLowerCase().includes(w)); return `<select name="to_${a.id}" aria-label="Onde entra">${opts({ novo: card ? 'Criar este cartão no planner' : 'Criar esta conta no planner', ...Object.fromEntries(free.map(x => [x.id, 'É a mesma que já uso: ' + esc(x.name)])), ...Object.fromEntries(again.map(x => [x.id, 'Substitui a ligação de: ' + esc(x.name)])), '': 'Não trazer' }, hit?.id || 'novo')}</select>`; };
  el.innerHTML = `<form class="hcard bform" novalidate><h2>Onde cada conta entra</h2><p>Se a conta ou o cartão já está no planner, escolha “É a mesma que já uso”. Assim nada fica repetido.</p>
${l.map(a => { const card = a.kind === 'cartao'; return `<fieldset class="bacc" data-id="${a.id}" data-card="${card ? 1 : ''}"><legend>${icon(card ? 'f_cartao' : 'financas')} ${esc(bank(a))} · ${card ? 'cartão' : 'conta'}${a.last4 ? ` final ${esc(a.last4)}` : ''}</legend><p class="mute">${esc(a.name)}</p>${pick(a)}<div class="bnew"><label>Nome no planner<input data-l="conta-banco" name="n_${a.id}" maxlength="40" value="${esc(card ? bank(a) + (l.filter(x => x.bank === a.bank && x.kind === 'cartao').length > 1 && a.last4 ? ' ' + a.last4 : '') : bank(a) + (/poup/i.test(a.name) ? ' poupança' : ''))}"></label>${card ? `<div class="two"><label>Fecha no dia<input name="c_${a.id}" type="number" inputmode="numeric" min="1" max="31"></label><label>Vence no dia<input name="d_${a.id}" type="number" inputmode="numeric" min="1" max="31"></label></div>` : ''}</div></fieldset>`; }).join('')}
<label>Trazer os movimentos<select name="from">${opts(FROM, 3)}</select></label><p class="mute">Em um cartão que você já usa aqui, entram as compras a partir da primeira fatura que o planner acompanha.</p><p id="bmsg" role="alert"></p><div class="row between"><button type="button" class="quiet" id="bcancel">Desligar os bancos</button><button class="main">Trazer meus dados</button></div></form>`;
  const f = el.querySelector('form'), no = (t, e) => { $('bmsg').textContent = t; e?.focus(); }, look = () => f.querySelectorAll('.bacc').forEach(x => { x.querySelector('.bnew').hidden = f['to_' + x.dataset.id].value !== 'novo'; }); f.onchange = look; look(); $('bcancel').onclick = () => leaveForm(B.banks().map(b => b.id));
  for (const a of l) if (a.kind === 'cartao') { const put = d => { if (!f.isConnected) return; for (const [k, v] of [['c_', d.close], ['d_', d.due]]) if (v && !f[k + a.id].value) f[k + a.id].value = v; }; days[a.id] ? put(days[a.id]) : B.cardDays(a).then(d => put(days[a.id] = d)); }
  f.onsubmit = async e => {
    e.preventDefault(); const from = start(+f.from.value), o = [], used = new Set();
    for (const a of l) { const to = f['to_' + a.id].value, x = { to, from, name: f['n_' + a.id].value.trim() }; if (to && to !== 'novo') { if (used.has(a.kind + to)) return no('Duas contas do banco estão indo para o mesmo lugar. Escolha lugares diferentes.', f['to_' + a.id]); used.add(a.kind + to); } if (to === 'novo') { if (!x.name) return no('Dê um nome.', f['n_' + a.id]); if (a.kind === 'cartao') { x.close = Math.round(+f['c_' + a.id].value); x.due = Math.round(+f['d_' + a.id].value); const ok = n => n >= 1 && n <= 31; if (!ok(x.close) || !ok(x.due) || x.close === x.due) return no(`Escreva os dias em que a fatura do ${x.name} fecha e vence. Eles aparecem no aplicativo do cartão.`, ok(x.close) ? f['d_' + a.id] : f['c_' + a.id]); } } o.push([a.id, x]); }
    o.sort((a, b) => (l.find(x => x.id === a[0]).kind === 'cartao') - (l.find(x => x.id === b[0]).kind === 'cartao')); for (const [id, x] of o) B.place(id, x); if ($('fl2')) draw($('fl2')); scrollTo(0, 0); go();
  };
}
async function go() {
  err = ''; try { const r = await B.sync(); toast([r.news ? `${r.news} ${r.news === 1 ? 'lançamento novo' : 'lançamentos novos'}` : 'Nada novo', r.joined ? `${r.joined} ${r.joined === 1 ? 'reconhecido' : 'reconhecidos'} do que você já tinha anotado` : '', r.lost ? `${r.lost} sem valor em reais ficaram de fora` : '', r.fails.length ? `sem resposta: ${r.fails.join(', ')}` : ''].filter(Boolean).join('. ') + '.'); } catch (x) { err = B.say(x); } store.touch();
}

/* ligado: situação, conferência e desligar */
function list(el) {
  if (el.contains(document.activeElement) && document.activeElement.tagName === 'SELECT') return; const run = B.running(), D = doubts(), S = { ok: '', erro: 'Atenção', autorizar: 'Precisa autorizar' };
  const one = b => `<div class="hcard"><div class="row between"><span class="gt">${esc(B.bankName(b.id))}</span><button type="button" class="quiet" data-b="off|${esc(b.id)}">Desligar</button></div>${b.st === 'ok' ? '' : `<p class="fwarn">${icon('i_alerta')}<span><b>${S[b.st]}.</b> ${esc(b.msg)} ${b.st === 'autorizar' || /Passport/.test(b.msg) ? link('Abrir o Passport') : ''}</span></p>`}<p class="mute">O banco atualizou ${when(b.upd)}</p>${B.accs(b.id).map(a => {
    const t = a.link && store.get(a.link), conta = a.kind === 'conta', acc = conta && a.link ? F.accounts(true).find(x => 'accounts/' + x.id === a.link) : null, v = acc && (a.hand ? F.balance(acc) : a.bal);
    const note = !acc || a.bal == null ? '' : a.hand ? `No planner vale o saldo que você escreveu. O banco informou ${M(a.bal)}.` : a.bal < 0 ? 'O banco informou saldo negativo. Costuma ser limite da conta em uso. Se não for, corrija o saldo.' : '';
    return `<div class="item fin"><span class="hic" style="--c:var(--accent)">${icon(conta ? 'financas' : 'f_cartao')}</span><button type="button" class="open" ${acc ? `data-a="acc|${esc(acc.id)}"` : `data-b="acc|${esc(a.id)}"`} data-k="ba${esc(a.id)}"><span>${esc(t ? t.name : a.name)}</span><small>${conta ? 'conta' : 'cartão'}${a.last4 ? ' final ' + esc(a.last4) : ''}${a.link ? '' : ' · não está sendo trazida'}</small></button><b class="val">${v != null && acc ? M(v) : ''}</b></div>${acc ? `<div class="bfix">${note ? `<p class="mute">${note}</p>` : ''}<button type="button" data-a="acc|${esc(acc.id)}" data-k="bf${esc(a.id)}" aria-label="Corrigir saldo de ${esc(t.name)}">Corrigir saldo</button> <button type="button" data-b="det|${esc(a.id)}" data-k="bd${esc(a.id)}" aria-label="Detalhes do banco, ${esc(t.name)}">Detalhes do banco</button></div>` : ''}`;
  }).join('')}</div>`;
  html(el, `<div class="row between" style="margin-top:10px"><p style="flex:1 1 240px" role="status">${run ? esc(run) : `Lido ${when(store.get('config/bancos')?.at)}. O planner lê de novo sozinho quando você abre.`}</p><div class="row"><button type="button" data-b="more">Adicionar banco</button><button type="button" class="main" data-b="now" ${run ? 'disabled' : ''}>Atualizar agora</button></div></div>${err ? `<p class="fwarn">${icon('i_alerta')}<span>${esc(err)}</span></p>` : ''}
${D.length ? `<section style="margin-top:28px"><h2>Conferir categoria</h2><p class="mute">Não tive certeza nestes. Escolha uma vez e o planner lembra nas próximas.</p>${D.slice(0, 12).map(m => `<div class="item fin bq"><button type="button" class="open" data-fin="move:${esc(m.id)}:" data-k="q${esc(m.id)}"><span>${esc(m.t)}</span><small>${+m.date.slice(8)}/${m.date.slice(5, 7)} · ${M(m.v)}</small></button><select data-q="${esc(m.id)}" aria-label="Categoria de ${esc(m.t)}">${opts({ '': m.cat === 'outros' ? 'Escolher' : esc(F.cat(m.cat).name) + '?', ...Object.fromEntries(F.cats('s').map(c => [c.id, esc(c.name)])), '*': 'Não é gasto, é dinheiro meu' }, '')}</select></div>`).join('')}${D.length > 12 ? `<p class="mute" style="margin-top:10px">E mais ${D.length - 12}.</p>` : ''}</section>` : ''}
<section><h2>Bancos ligados</h2><div class="hgrid">${B.banks().map(one).join('')}</div></section><details style="margin-top:24px"><summary>Desligar tudo ou apagar o que veio dos bancos</summary><p style="margin:10px 0">Você escolhe se os lançamentos ficam ou são apagados.</p><button type="button" data-b="off">Desligar todos</button></details>`);
  el.onclick = e => { const b = e.target.closest('[data-b]'); if (!b) return; const [a, x] = b.dataset.b.split('|'); if (a === 'now') go(); if (a === 'more') { mode = 'ligar'; draw(el); } if (a === 'det') detail(x); if (a === 'off') leaveForm(x ? [x] : B.banks().map(y => y.id)); if (a === 'acc') { const c = store.get('baccs/' + x); if (!c.link) { store.edit('baccs/' + x, { link: null }); } else location.hash = c.kind === 'cartao' ? 'financas/' + c.link.replace('cards/', 'cartao/') : 'financas/saldo'; } };
  el.onchange = e => { const id = e.target.dataset.q, v = e.target.value; if (!id || !v) return; e.target.blur(); v === '*' ? ownMoney(id) : (n => toast(n ? `Pronto. Outros ${n} iguais também mudaram.` : 'Pronto. Vou lembrar disso.'))(setCat(id, v)); };
}
/* o que o banco disse sobre o saldo e o motivo provável. Só mostra, não guarda nem muda nada */
async function detail(id) {
  const a = store.get('baccs/' + id), b = store.get('banks/' + a.bank), name = store.get(a.link)?.name || a.name; show(`<div class="edit">${head('Detalhes do banco')}<div id="bdet"><p role="status">Perguntando ao banco…</p></div></div>`); const box = $('bdet'); let r; // a janela pode ter sido fechada enquanto o banco responde
  try { r = await B.details(id); } catch (e) { if (box.isConnected) box.innerHTML = `<p role="alert">${e?.code === 'falta' ? 'Falta um passo no Supabase: colar e rodar o texto do arquivo 04-detalhes-do-banco.sql.' : esc(B.say(e))}</p>`; return; }
  if (!box.isConnected) return; const x = B.explain(r, b?.upd, name);
  box.innerHTML = `<p class="mute">${esc(name)} · o banco atualizou ${when(b?.upd)}</p><h3 style="margin-top:14px">Motivo provável</h3><p id="bwhy">${esc(x.why)}</p><p id="btodo" style="margin-top:8px">${esc(x.todo)}</p>
<div style="margin-top:14px">${x.rows.map(([n, v]) => `<div class="item fin"><span class="open">${n}</span><b class="val">${v == null ? '<span class="mute">não informado</span>' : M(v)}</b></div>`).join('')}</div>
<label style="margin-top:18px">Resumo sem valores, para enviar na conversa<textarea id="btext" rows="5" readonly>${esc(x.text)}</textarea></label><div class="row" style="margin-top:10px"><button type="button" class="main" id="bcopy">Copiar resumo</button></div><p class="mute" style="margin-top:10px">${a.hand ? 'O saldo que você escreveu no planner continua valendo. ' : ''}Estes valores aparecem só aqui e não ficam guardados.</p>`;
  $('bcopy').onclick = async () => { const t = $('btext'); t.select(); let ok = false; try { await navigator.clipboard.writeText(t.value); ok = true; } catch { ok = document.execCommand('copy'); } $('bcopy').textContent = ok ? 'Copiado' : 'Segure o texto para copiar'; };
}
export function setCat(id, cat) { store.edit('moves/' + id, { cat, sure: true, mine: true }); return learn(id, { cat }); }
/* dinheiro dela mudando de lugar: vira transferência, fora dos gastos e das entradas */
export function ownMoney(id) {
  const m = store.get('moves/' + id), old = { k: m.k, acc: m.acc || '', to: m.to || '', cat: m.cat || '', mine: !!m.mine, sure: m.sure ?? true }; if (m.card) return toast('Uma compra no cartão sempre conta como gasto.');
  store.edit('moves/' + id, { k: 't', acc: m.k === 'e' ? 'nada' : m.acc, to: m.k === 'e' ? m.acc : 'nada', cat: '', mine: true, sure: true }); learn(id, { own: true, cat: '' }); toast('Não conta mais como gasto nem entrada.', () => { store.edit('moves/' + id, old); learn(id, { own: false, gone: true }); });
}
export function realMoney(id) { const m = store.get('moves/' + id), out = m.to === 'nada'; if (m.k !== 't' || (m.acc !== 'nada' && !out)) return; store.edit('moves/' + id, { k: out ? 's' : 'e', acc: out ? m.acc : m.to, to: '', cat: out ? 'outros' : 'recebimentos', paid: true, pd: m.date, mine: true, sure: true }); learn(id, { own: false, gone: true }); toast(out ? 'Agora conta como gasto. Toque nele para escolher a categoria.' : 'Agora conta como entrada.'); }

function leaveForm(ids) {
  const all = ids.length === B.banks().length, n = all ? 'os bancos' : esc(B.bankName(ids[0]));
  show(`<div class="edit">${head('Desligar ' + n)}<div class="pick"><button type="button" id="bkeep" autofocus><span>Desligar e manter os lançamentos<small>Nada novo chega. O que já está no planner continua.</small></span></button><button type="button" id="bwipe"><span>Desligar e apagar o que veio ${all ? 'dos bancos' : 'deste banco'}<small>Some dos relatórios e do saldo. O que você anotou à mão fica. Não dá para desfazer.</small></span></button></div><p class="mute">Para a Pluggy também parar de receber os dados, revogue o acesso no ${link()} ou no aplicativo do banco.</p><p id="fmsg" role="alert"></p></div>`, () => {
    const run = wipe => async () => { $('bkeep').disabled = $('bwipe').disabled = true; $('fmsg').textContent = 'Desligando…'; try { await B.leave(ids, wipe); close(); toast(wipe ? 'Desligado e apagado.' : 'Desligado. Os lançamentos continuam.'); } catch (x) { if ($('bkeep')) { $('bkeep').disabled = $('bwipe').disabled = false; $('fmsg').textContent = B.say(x); } } }; $('bkeep').onclick = run(false); $('bwipe').onclick = () => { if ($('bwipe').dataset.sure) return run(true)(); $('bwipe').dataset.sure = 1; $('fmsg').textContent = 'Toque de novo em apagar para confirmar.'; };
  });
}
