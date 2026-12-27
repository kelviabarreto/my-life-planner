/* Regras das finanças. Não mexe na tela. Todo valor é um número inteiro de centavos (1050 = R$ 10,50), para não haver erro de arredondamento.
   moves/<id>    um lançamento: {k: s gasto | e entrada | g guardado | t transferência, t, v, date, cat, note, at, gone}
                   s e e: paid (falso = ainda não pagou ou recebeu), pd: dia do pagamento, acc: conta, remind
                   s no cartão: card, n: parcelas, inv: fatura escolhida à mão (AAAA-MM), back: estorno
                   g: save: onde guardou, out: verdadeiro quando retirou, acc: conta ('nada' = não mexe no saldo)   t: acc de onde sai, to para onde vai
   bills/<id>    conta fixa, salário, assinatura ou parcelamento: {k: s|e, t, v, day, from, to, every: meses, cat, acc, card, vari: valor muda todo mês, auto: mês em que
                   começou o débito automático, n: total de parcelas, n0: número da primeira, remind, note, exact: vence sempre no dia escrito, mesmo sem banco, was: [{to, v, day, card}]: como era até um mês,
                   m_<AAAA-MM>: {paid: dia, v, acc, due, skip, no}: o que aconteceu naquele mês}
   cards/<id>    {name, color: uma de TINTS, close, due, limit, acc, since: primeira fatura acompanhada, auto, remind, was: [{to, close, due}], off,
                   t_<mês>: total informado da fatura, f_<mês>: {d, v, acc, rest: o que ficou para a próxima, no}, d_<mês>: vencimento informado pelo banco}
   accounts/<id> {name, start: saldo inicial, from, main, off}     budgets/<mês> {total, c_<categoria>}: vale desse mês em diante
   saves/<id>    {t, kind: reserva|meta|compra|invest, type, goal, month: quanto quer guardar por mês, due, start, from, off, p_<data>: {v, at}: valor conferido naquele dia}
   fcats/<id>    {name, k, icon, gone, at}     config/fin {done: já passou pelo começo, wiz, step: passo do começo, zero: quando recomeçou do zero (js/zerar.js)}
   Tudo é preenchido à mão. O que veio dos bancos até a versão 34 (bk, nk, sure, mine, raw, tb) está explicado em js/bancos-regras.js.
   Regra principal: a compra no cartão entra no mês em que a fatura vence, dentro da fatura, e por isso nunca é somada duas vezes.
   O vencimento da fatura e da conta fixa em dia sem banco passa para o próximo dia útil (exact desliga em uma conta; entradas não mudam). Elas continuam no mês delas, mesmo quando esse dia cai no mês seguinte. */
import * as store from './store.js';
import { today, plus, MONTHS } from './util.js';
import { lastDay, plain, nextBankDay } from './dados.js';

export const CATS = {
  s: { alimentacao: ['Alimentação', 'h_prato'], moradia: ['Moradia', 'h_casa'], transporte: ['Transporte', 'i_carro'], saude: ['Saúde', 'i_remedio'], educacao: ['Educação', 'estudos'], lazer: ['Lazer', 'i_musica'], compras: ['Compras', 'i_mercado'], assinaturas: ['Assinaturas', 'f_repete'], casa: ['Contas domésticas', 'f_raio'], outros: ['Outros gastos', 'f_outros'] },
  e: { salario: ['Salário', 'h_moeda'], extra: ['Renda extra', 'h_estrela'], vendas: ['Vendas', 'i_presente'], recebimentos: ['Outros recebimentos', 'f_outros'] },
};
export const ICONS = { h_estrela: 'Estrela', i_flor: 'Flor', h_coracao: 'Coração', i_presente: 'Presente', i_aviao: 'Avião', h_livro: 'Livro', h_peso: 'Exercício', i_fone: 'Telefone', i_camera: 'Câmera', h_moeda: 'Moeda', i_mercado: 'Carrinho', h_casa: 'Casa' };
export const EVERY = { 1: 'Todo mês', 2: 'A cada 2 meses', 3: 'A cada 3 meses', 6: 'A cada 6 meses', 12: 'Uma vez por ano' };
export const KINDS = { reserva: 'Reserva de emergência', meta: 'Meta de economia', compra: 'Objetivo de compra', invest: 'Investimento' };
export const TYPES = ['Poupança', 'Tesouro Direto', 'CDB, LCI ou LCA', 'Fundo', 'Ações', 'Previdência', 'Outro'];
export const REMIND = { '': 'Sem aviso', 0: 'No dia', 1440: '1 dia antes', 4320: '3 dias antes' };

/* cores dos cartões desenhados: escuras, para o texto branco ser lido em qualquer tema */
export const TINTS = { vinho: ['Vinho', '#6d1a36'], roxo: ['Roxo', '#5b2a86'], azul: ['Azul', '#1d4378'], verde: ['Verde', '#1c5a47'], laranja: ['Laranja', '#a3440d'], rosa: ['Rosa', '#a63567'], dourado: ['Dourado', '#735410'], grafite: ['Grafite', '#34323b'] };
export const tint = c => TINTS[c.color] ? c.color : Object.keys(TINTS)[Math.max(0, cards().findIndex(x => x.id === c.id)) % 8];

/* dinheiro */
const MAX = 1e11;
export function cents(s) { // lê 12, 12,5, 1.234,56 e R$ 1.500 sem usar conta com vírgula; NaN quando não dá para entender
  s = String(s ?? '').replace(/R\$|\s/g, ''); if (!/^-?[\d.,]+$/.test(s)) return NaN; const neg = s[0] === '-'; if (neg) s = s.slice(1);
  const c = s.lastIndexOf(','), p = s.lastIndexOf('.'), i = c > p ? c : p > c && c >= 0 ? p : p >= 0 && !/^\d{1,3}(\.\d{3})+$/.test(s) ? p : -1;
  const a = i < 0 ? s : s.slice(0, i), b = i < 0 ? '' : s.slice(i + 1); if (b.length > 2 || !/\d/.test(a + b) || /[.,]/.test(b) || (/[.,]/.test(a) && !/^\d{1,3}([.,]\d{3})+$/.test(a))) return NaN;
  const n = +(a.replace(/[.,]/g, '') || 0) * 100 + +(b.padEnd(2, '0')); return n > MAX ? NaN : neg ? -n : n;
}
const nf = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const plainMoney = v => (v < 0 ? '-' : '') + 'R$\u00a0' + nf.format(Math.abs(v) / 100);
export const input = v => v || v === 0 ? nf.format(v / 100) : '';
const HIDE = 'mlp-esconder'; let hide = false; try { hide = localStorage.getItem(HIDE) === '1'; } catch {}
export const hidden = () => hide;
export function setHidden(on) { hide = on; try { on ? localStorage.setItem(HIDE, '1') : localStorage.removeItem(HIDE); } catch {} memo = {}; }
export const money = v => hide ? 'R$\u00a0••••' : plainMoney(v); // tudo o que aparece na tela passa por aqui
export const split = (v, n, i) => { const b = Math.trunc(v / n); return i ? b : v - b * (n - 1); }; // os centavos que sobram ficam na primeira parcela
export const pct = (a, b) => b > 0 ? Math.round(a / b * 100) : 0;

/* meses, sempre AAAA-MM */
export const now = () => today().slice(0, 7);
export const addM = (m, n) => { const t = +m.slice(0, 4) * 12 + +m.slice(5, 7) - 1 + n; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`; };
export const diffM = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + +b.slice(5, 7) - +a.slice(5, 7);
export const dayIn = (m, d) => `${m}-${String(Math.min(d, lastDay(m))).padStart(2, '0')}`;
export const monthName = (m, short) => { const n = MONTHS[+m.slice(5, 7) - 1]; return short ? n.slice(0, 3) : n + (m.slice(0, 4) === now().slice(0, 4) ? '' : ' de ' + m.slice(0, 4)); };
export const isM = m => /^\d{4}-(0[1-9]|1[0-2])$/.test(m || '');
export const range = (a, b) => { const o = []; for (let m = a; m <= b; m = addM(m, 1)) o.push(m); return o; };

/* leitura com memória curta */
let memo = {};
store.onChange(() => { memo = {}; });
const kept = (k, fn) => k in memo ? memo[k] : memo[k] = fn();
const day = () => kept('hoje', today) === today() ? 1 : (memo = {}); // vira o dia com o planner aberto
const byAt = (a, b) => (a.at || 0) - (b.at || 0);
const all = c => kept('all' + c, () => store.list(c).filter(x => !x.gone).sort(byAt));
export const cfg = () => store.get('config/fin') || {};
export const setCfg = p => store.edit('config/fin', p);
export const moves = () => kept('moves', () => all('moves').filter(m => m.v > 0 && m.date));
export const bills = () => kept('bills', () => all('bills').filter(b => b.from && b.t));
export const cards = () => all('cards').filter(c => c.name);
export const openCards = () => cards().filter(c => !c.off);
export const saves = () => all('saves').filter(s => s.t);
export const card = id => cards().find(c => c.id === id);
export const bill = id => bills().find(b => b.id === id);
export const save = id => saves().find(s => s.id === id);
export const empty = () => !moves().length && !bills().length && !cards().length && !saves().length && !all('accounts').some(a => a.name);

/* categorias: as prontas podem ser renomeadas; uma excluída continua dando nome ao que já foi lançado */
export function cats(k = 's', old = false) {
  return kept('cats' + k + old, () => { const own = new Map(store.list('fcats').map(c => [c.id, c])), base = Object.entries(CATS[k]).map(([id, [name, icon]]) => ({ id, name, icon, k, ...own.get(id) }));
    const l = [...base, ...[...own.values()].filter(c => c.k === k && !(c.id in CATS[k])).sort(byAt)].filter(c => c.name && (old || !c.gone)), last = l.findIndex(c => c.id === (k === 's' ? 'outros' : 'recebimentos')); if (last >= 0) l.push(...l.splice(last, 1)); return l; });
}
export const cat = id => cats('s', true).find(c => c.id === id) || cats('e', true).find(c => c.id === id) || { id: 'outros', name: 'Outros gastos', icon: 'f_outros' };

/* contas (onde o dinheiro está) */
export const accounts = (old = false) => kept('acc' + old, () => { const l = all('accounts').filter(a => a.name); const base = l.some(a => a.id === 'conta') ? l : [{ id: 'conta', name: 'Minha conta' }, ...l]; return base.filter(a => old || !a.off); });
export const mainAcc = () => (accounts().find(a => a.main) || accounts().find(a => a.id === 'conta') || accounts()[0] || { id: 'conta' }).id;
export const account = id => accounts(true).find(a => a.id === id) || accounts(true).find(a => a.id === 'conta'); // os formulários sempre gravam a conta
export const placeName = id => id === 'nada' ? 'fora do planner' : account(id).name;
const accId = id => id === 'nada' ? 'nada' : account(id)?.id || 'conta';

/* contas fixas: o que acontece em um mês */
export const ruleOf = (b, m) => (b.was || []).filter(w => m <= w.to).sort((x, y) => x.to.localeCompare(y.to))[0] || b;
export const lastOf = b => b.n ? addM(b.from, (b.n - (b.n0 || 1)) * (b.every || 1)) : b.to || '';
export function occ(b, m) {
  const end = lastOf(b), gap = diffM(b.from, m); if (gap < 0 || (end && m > end) || (b.to && m > b.to) || gap % (b.every || 1)) return null;
  const x = b['m_' + m] || {}, w = ruleOf(b, m); if (x.skip) return null;
  const c = (w === b ? b.card : w.card) || '', by = !c && b.auto && m >= b.auto && !x.no, plain = x.due || dayIn(m, w.day);
  const old = x.paid ? x.paid <= DUE_FROM : by && plain <= DUE_FROM, d = b.k === 's' && !c && !b.exact && !x.due && !old ? realDue(plain) : plain, auto = by && d <= today(); // old: já estava paga quando a regra do dia útil chegou, fica como era
  return { src: 'bill', id: b.id, m, k: b.k, t: b.t, v: x.v ?? w.v, cat: b.cat, date: d, plain, paid: x.paid || (auto ? d : ''), auto: !!b.auto, acc: accId(x.acc || b.acc), card: c, vari: !!b.vari && x.v == null, n: b.n ? (b.n0 || 1) + gap / (b.every || 1) : 0, of: b.n || 0, remind: b.remind };
}

/* cartões: a fatura leva o nome do mês em que vence */
const cycle = (c, m) => (c.was || []).filter(w => m <= w.to).sort((x, y) => x.to.localeCompare(y.to))[0] || c;
export const closing = (c, m) => { const w = cycle(c, m); return dayIn(+w.close < +w.due ? m : addM(m, -1), w.close); };
const DUE_FROM = '2026-12-27'; // o que venceu antes desta regra existir fica com a data que já tinha
const realDue = (d, or = d) => { const x = nextBankDay(d); return x < DUE_FROM ? or : x; };
export const plainDue = (c, m) => dayIn(m, cycle(c, m).due); // o dia do cadastro, sem olhar feriado
export const dueDate = (c, m) => realDue(c['d_' + m] || plainDue(c, m), plainDue(c, m));
export const bankDue = d => realDue(d);
export const keepsDue = d => nextBankDay(d) >= DUE_FROM;
export function dueDay(list) { // dia de vencimento por trás das datas das faturas, descontando os feriados: 25/11 e 28/12/2026 são dia 25
  const l = list.filter(Boolean), hits = n => l.filter(d => { const m = d.slice(0, 7), a = dayIn(m, n); return d === a || d === nextBankDay(a) || d === nextBankDay(dayIn(addM(m, -1), n)); }).length, same = n => l.filter(d => +d.slice(8) === n).length;
  return l.length ? [...Array(31)].map((_, i) => i + 1).sort((a, b) => hits(b) - hits(a) || same(b) - same(a) || a - b)[0] : 0;
}
export function dueMonth(c, d) { // de que mês é a fatura que o banco diz vencer em d: um vencimento no fim do mês pode ter passado para o começo do seguinte
  const m = d.slice(0, 7), p = addM(m, -1), was = plainDue(c, p); return d >= DUE_FROM && nextBankDay(was).slice(0, 7) === m && d <= plus(was, 5) ? p : m;
}
export function invOf(c, d) { let m = d.slice(0, 7); for (let i = 0; i < 4; i++, m = addM(m, 1)) if (d < closing(c, m)) return m; return m; } // no dia do fechamento já vai para a próxima
export const openInv = c => { const m = invOf(c, today()); return m < c.since ? c.since : m; };
const cardMoves = id => kept('cm' + id, () => { const c = card(id); return moves().filter(m => m.k === 's' && m.card === id).map(m => ({ ...m, first: m.inv || invOf(c, m.date), n: m.n || 1 })); });
const cardBills = id => kept('cb' + id, () => bills().filter(b => b.k === 's' && (b.card === id || (b.was || []).some(w => w.card === id))));
export function invoice(c, m) {
  day(); return kept('inv' + c.id + m, () => {
    if (m < c.since) return null; const lines = [], total = () => lines.reduce((s, l) => s + l.v, 0);
    const prev = c['f_' + addM(m, -1)]; if (prev?.d && prev.rest) lines.push({ src: 'rest', t: prev.rest > 0 ? 'Restante da fatura anterior' : 'Crédito da fatura anterior', v: prev.rest, cat: 'outros', date: closing(c, addM(m, -1)) });
    for (const x of cardMoves(c.id)) { const i = diffM(x.first, m); if (i >= 0 && i < x.n) lines.push({ src: 'move', id: x.id, card: c.id, k: 's', t: x.t || cat(x.cat).name, v: split(x.v, x.n, i) * (x.back ? -1 : 1), cat: x.cat, date: x.date, n: x.n > 1 ? i + 1 : 0, of: x.n > 1 ? x.n : 0, back: x.back, bk: x.bk, note: x.note }); }
    for (const b of cardBills(c.id)) for (const bm of [addM(m, -2), addM(m, -1), m]) { const o = occ(b, bm); if (o && o.card === c.id && invOf(c, o.date) === m) lines.push(o); }
    lines.sort((a, b) => a.date.localeCompare(b.date)); const sum = total(), said = c['t_' + m];
    if (said != null && said !== sum) lines.push({ src: 'diff', t: said > sum ? 'Compras sem detalhe' : 'Diferença para o total informado', v: said - sum, cat: 'outros', date: closing(c, m) });
    const all = total(), f = c['f_' + m] || {}, due = dueDate(c, m), close = closing(c, m), auto = !f.d && c.auto && m >= c.auto && due <= today() && !f.no && all > 0, rest = f.d ? f.rest || 0 : 0;
    const paid = f.d || (auto || (all <= 0 && lines.length && due <= today()) ? due : ''), t = today();
    return { src: 'inv', id: c.id, m, k: 's', t: 'Fatura ' + c.name, card: c.id, lines: rest ? [...lines, { src: 'left', t: rest > 0 ? 'Ficou para a próxima fatura' : 'Pago a mais, vira crédito', v: -rest, cat: 'outros', date: f.d }] : lines, total: all, sum, said, v: all - rest, pv: f.d ? f.v : auto ? all : 0, rest, date: due, moved: due !== plainDue(c, m) ? (due === nextBankDay(plainDue(c, m)) ? 'util' : 'banco') : '', close, paid, auto: !!c.auto, acc: accId(f.acc || c.acc), remind: c.remind,
      state: paid ? 'paga' : !lines.length ? 'vazia' : t < close ? 'aberta' : t <= due ? 'fechada' : 'atrasada' };
  });
}
export const invoices = m => cards().map(c => invoice(c, m)).filter(i => i?.lines.length);
export function used(c) { // quanto do limite está ocupado: tudo o que já foi comprado e ainda não foi pago, com as parcelas futuras
  day(); return kept('used' + c.id, () => {
    const end = [now(), ...cardMoves(c.id).map(x => addM(x.first, x.n - 1)), ...Object.keys(c).filter(k => /^t_/.test(k)).map(k => k.slice(2))].sort().at(-1); let s = 0;
    for (const m of range(c.since, addM(end, 1))) { const i = invoice(c, m); if (i && !i.paid) s += i.lines.reduce((t, l) => t + (l.src === 'bill' && l.date > today() ? 0 : l.v), 0); } return Math.max(0, s);
  });
}

/* o mês inteiro */
const own = m => kept('own' + m, () => moves().filter(x => x.date.slice(0, 7) === m && !x.card && (x.k === 's' || x.k === 'e')).map(x => ({ src: 'move', id: x.id, m, k: x.k, t: x.t || cat(x.cat).name, v: x.v, cat: x.cat, date: x.date, paid: x.paid === false ? '' : x.pd || x.date, acc: accId(x.acc), remind: x.remind, note: x.note, bk: x.bk })));
const sum = (l, f = x => x.v) => l.reduce((s, x) => s + f(x), 0);
export function month(m) {
  day(); return kept('m' + m, () => {
    const lines = [...own(m), ...bills().map(b => occ(b, m)).filter(o => o && !o.card), ...invoices(m)].sort((a, b) => a.date.localeCompare(b.date) || (a.t || '').localeCompare(b.t || '')), out = lines.filter(l => l.k === 's'), inn = lines.filter(l => l.k === 'e');
    const saved = sum(moves().filter(x => x.k === 'g' && x.date.slice(0, 7) === m), x => x.out ? -x.v : x.v), inc = sum(inn), exp = sum(out);
    return { m, lines, out, inn, inc, exp, saved, left: inc - exp - saved, got: sum(inn.filter(l => l.paid)), paid: sum(out.filter(l => l.paid)), open: sum(out.filter(l => !l.paid)) };
  });
}
export const parts = m => kept('p' + m, () => month(m).out.flatMap(l => l.src === 'inv' ? l.lines.map(x => ({ ...x, card: l.id, m })) : [l])); // cada gasto do mês, com as compras de dentro das faturas
export const byCat = m => kept('c' + m, () => { const o = {}; for (const p of parts(m)) { const id = cat(p.cat).id; o[id] = (o[id] || 0) + p.v; } return o; });
const start = () => kept('start', () => [...moves().map(m => m.date.slice(0, 7)), ...bills().map(b => b.from), ...cards().map(c => c.since), ...accounts(true).filter(a => a.from).map(a => a.from.slice(0, 7)), ...saves().map(s => (s.from || '').slice(0, 7))].filter(isM).sort()[0] || now());
export const first = () => { const s = start(), min = addM(now(), -240); return s < min ? min : s; };
export const late = () => { day(); return kept('late', () => range(first(), now()).flatMap(m => month(m).out.filter(l => !l.paid && l.date < today() && l.v > 0))); };
export const waiting = () => { day(); return kept('wait', () => range(first(), now()).flatMap(m => month(m).inn.filter(l => !l.paid && l.date < today()))); };
export const coming = n => { const a = today(), b = plus(a, n); return [...new Set([addM(a.slice(0, 7), -1), a.slice(0, 7), b.slice(0, 7)])].flatMap(m => month(m).out).filter(l => !l.paid && l.v > 0 && l.date >= a && l.date <= b); };
export const carried = m => month(addM(m, -1)).out.filter(l => l.src !== 'move' && l.date.slice(0, 7) === m); // faturas e contas do mês anterior que o dia útil empurrou para este
export const dueOn = d => [...carried(d.slice(0, 7)), ...month(d.slice(0, 7)).out].filter(l => l.date === d && l.v > 0 && (l.src !== 'move' || !l.paid));
export function agenda(m) { // as contas de um mês, para marcar o que já foi pago. No mês atual entram também as atrasadas e o que o dia útil empurrou para cá
  const x = month(m), cur = m === now(), old = cur ? late() : [], is = l => old.some(o => ref(o) === ref(l)), extra = cur ? carried(m).filter(l => !l.paid && l.v > 0 && l.date >= today()) : [];
  const open = [...extra, ...x.out].filter(l => !l.paid && l.v > 0 && !is(l)), paid = x.out.filter(l => l.paid && l.src !== 'move' && l.v > 0), soon = x.inn.filter(l => !l.paid);
  return { late: old, open, paid, wait: cur ? [...new Map([...waiting(), ...soon].map(l => [ref(l), l])).values()] : soon, got: x.inn.filter(l => l.paid && l.src === 'bill'), rest: sum([...old, ...open]) };
}
export const toRemind = d => dueOn(d).filter(l => !l.paid && !l.auto && l.remind !== '' && l.remind != null).map(l => ({ id: l.src + l.id, t: (l.src === 'inv' ? l.t : 'Conta: ' + l.t), remind: +l.remind })); // sem o valor, porque o aviso aparece na tela bloqueada

/* marcar como pago ou recebido. Devolve como desfazer. */
export const ref = l => [l.src, l.id, l.m || ''].join(':');
export function find(r) { const [src, id, m] = r.split(':'); if (src === 'inv') { const c = card(id); return c && invoice(c, m); } if (src === 'bill') { const b = bill(id); return b && occ(b, m); } const x = moves().find(y => y.id === id); return x && (x.card ? { ...x, src } : own(x.date.slice(0, 7)).find(l => l.id === id)); }
export function pay(l, o = {}) { // o: {d, v, acc, rest} ou {off: true}
  const [path, key] = l.src === 'move' ? ['moves/' + l.id] : l.src === 'bill' ? ['bills/' + l.id, 'm_' + l.m] : ['cards/' + l.id, 'f_' + l.m], was = store.get(path);
  if (!key) { const old = { paid: was.paid ?? true, pd: was.pd || '', acc: was.acc || '' }; store.edit(path, o.off ? { paid: false, pd: '' } : { paid: true, pd: o.d || today(), acc: o.acc || l.acc, ...(o.v && { v: o.v }) }); return () => store.edit(path, { ...old, v: was.v }); }
  const old = was[key] ?? null, x = old || {};
  store.edit(path, { [key]: l.src === 'bill' ? (o.off ? { ...x, paid: '', no: true } : { ...x, no: false, paid: o.d || today(), v: o.v ?? l.v, acc: o.acc || l.acc }) : o.off ? { no: true } : { d: o.d || today(), v: o.v ?? l.v, acc: o.acc || l.acc, rest: o.rest || 0 } });
  return () => store.edit(path, { [key]: old });
}

/* saldo: só o que já entrou ou saiu de verdade */
const flow = () => { day(); return kept('flow', () => {
  const o = [], put = (d, acc, v) => { if (acc !== 'nada') o.push({ d, acc, v }); };
  for (const x of moves()) { if (x.k === 't') { put(x.date, accId(x.acc), -x.v); put(x.date, accId(x.to), x.v); } else if (x.k === 'g') put(x.date, accId(x.acc), x.out ? x.v : -x.v); else if (!x.card && x.paid !== false) put(x.pd || x.date, accId(x.acc), x.k === 'e' ? x.v : -x.v); }
  const months = (r, tag, f) => new Set([...Object.keys(r).filter(k => k.startsWith(tag) && r[k]?.[f]).map(k => k.slice(2)), ...(r.auto && r.auto <= now() ? range(r.auto, now()) : [])]);
  for (const b of bills()) for (const m of months(b, 'm_', 'paid')) { const l = occ(b, m); if (l?.paid && !l.card) put(l.paid, l.acc, l.k === 'e' ? l.v : -l.v); }
  for (const c of cards()) for (const m of months(c, 'f_', 'd')) { const i = invoice(c, m); if (i?.paid && i.pv) put(i.paid, i.acc, -i.pv); }
  return o; }); };
const run = (a, d) => sum(flow().filter(f => f.acc === a.id && f.d <= d && f.d >= (a.from || '')));
export const known = () => accounts().some(a => a.start != null);
export const balance = (a, d = today()) => a.start == null || d < (a.from || '') ? 0 : a.start + run(a, d);
export const total = (d = today()) => sum(accounts(true), a => balance(a, d));
export function setBalance(id, v) { // "meu saldo agora é este": acerta o saldo inicial, sem criar um gasto que não existiu
  const a = accounts(true).find(x => x.id === id) || { id }, from = a.from || today(); store.edit('accounts/' + id, { name: a.name || 'Minha conta', from, start: v - run({ ...a, from }, today()), at: a.at || Date.now(), gone: false });
}

/* dinheiro guardado e investimentos */
const puts = id => kept('puts' + id, () => moves().filter(m => m.k === 'g' && m.save === id));
export function worth(s, d = today()) { // último valor conferido e o que foi guardado depois dele
  const p = Object.keys(s).filter(k => k.startsWith('p_') && s[k] && k.slice(2) <= d).sort().at(-1), pd = p?.slice(2), base = p ? s[p].v : (s.from || '') <= d ? s.start || 0 : 0;
  return base + sum(puts(s.id).filter(m => m.date <= d && (!p || m.date > pd || (m.date === pd && (m.at || 0) > s[p].at))), m => m.out ? -m.v : m.v);
}
export const putIn = s => (s.start || 0) + sum(puts(s.id), m => m.out ? -m.v : m.v); // quanto ela colocou, sem o rendimento
export const deposits = id => [...puts(id)].sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);
export const stored = (d = today()) => sum(saves().filter(s => !s.off), s => worth(s, d));
export const wealth = d => total(d) + stored(d);
export function perMonth(s) { const g = s.goal - worth(s); if (!(s.goal > 0) || g <= 0 || !s.due || s.due < today()) return 0; return Math.ceil(g / Math.max(1, diffM(now(), s.due.slice(0, 7)))); }
export const putOn = (s, m) => sum(puts(s.id).filter(x => x.date.slice(0, 7) === m), x => x.out ? -x.v : x.v); // quanto guardou neste mês
export function monthGoal(s) { // quanto guardar neste mês: o que ela escolheu ou, com meta e prazo, o que falta dividido pelos meses. O que já guardou no mês não muda a conta
  if (s.month > 0) return s.month; const m = now(), g = s.goal - (worth(s) - putOn(s, m)); return s.goal > 0 && g > 0 && s.due && s.due >= today() ? Math.ceil(g / Math.max(1, diffM(m, s.due.slice(0, 7)))) : 0;
}
export function arrives(s) { // em que mês chega na meta guardando o valor escolhido, sem contar rendimento
  const g = s.goal - worth(s); if (!(s.goal > 0) || g <= 0 || !(s.month > 0)) return ''; const n = Math.ceil(Math.max(0, g - Math.max(0, s.month - putOn(s, now()))) / s.month); return n > 600 ? '' : addM(now(), n);
}
export const toSave = () => sum(saves().filter(s => !s.off), s => Math.max(0, monthGoal(s) - putOn(s, now()))); // o que ainda falta guardar neste mês
export const fixed = () => { const m = addM(now(), 1); return sum(bills().filter(b => b.k === 's' && !b.n), b => { if ((b.to && b.to < m) || b.from > addM(m, 12)) return 0; return Math.round(ruleOf(b, m).v / (b.every || 1)); }); }; // custo fixo médio por mês

/* orçamento: o limite vale do mês em que foi escrito em diante */
export const limit = (m, k = 'total') => kept('l' + m + k, () => { for (const b of [...store.list('budgets')].sort((a, c) => c.id.localeCompare(a.id))) if (b.id <= m && b[k] != null) return b[k]; return 0; });
export const setLimit = (m, k, v) => store.edit('budgets/' + m, { [k]: v });
export function budget(m) {
  const c = byCat(m), rows = cats('s', true).map(x => ({ ...x, lim: limit(m, 'c_' + x.id), v: c[x.id] || 0 })).filter(x => !x.gone || x.lim || x.v), exp = month(m).exp;
  return { rows, total: limit(m), sum: sum(rows, r => r.lim), exp };
}
export const level = (v, lim) => !lim ? '' : v > lim ? 'over' : v >= lim * .8 ? 'near' : 'ok';
export const alerts = m => { const b = budget(m); return [...(b.total ? [{ id: '', name: 'Limite do mês', v: b.exp, lim: b.total }] : []), ...b.rows.filter(r => r.lim)].map(r => ({ ...r, level: level(r.v, r.lim) })).filter(r => r.level === 'over' || r.level === 'near'); };
export const committed = m => { const l = parts(m).filter(p => p.src !== 'move' || p.of > 1 || !p.paid); return { fixed: sum(l.filter(p => p.src === 'bill' && !p.of)), inst: sum(l.filter(p => p.of > 1)), other: sum(l.filter(p => !(p.src === 'bill' && !p.of) && !(p.of > 1))), all: sum(l) }; };

/* busca */
export function search(q) {
  const w = plain(q).split(/\s+/).filter(Boolean); if (!w.length) return []; const hit = (...s) => { const x = plain(s.join(' ')); return w.every(k => x.includes(k)); }, val = v => hide ? '' : nf.format(v / 100), out = [];
  for (const b of bills()) if (hit(b.t, cat(b.cat).name, b.note, val(b.v))) out.push({ type: 'fin', id: 'conta:' + b.id, t: b.t, kind: b.k === 'e' ? 'Entrada fixa' : b.n ? 'Parcelamento' : 'Conta fixa' });
  for (const c of cards()) if (hit(c.name, 'cartao')) out.push({ type: 'go', id: 'financas/cartao/' + c.id, t: c.name, kind: 'Cartão' });
  for (const s of saves()) if (!s.off && hit(s.t, KINDS[s.kind], s.type, s.note)) out.push({ type: 'fin', id: 'guardado:' + s.id, t: s.t, kind: KINDS[s.kind] });
  for (const m of [...moves()].reverse()) { if (out.length > 40) break; const n = m.k === 's' || m.k === 'e' ? cat(m.cat).name : m.k === 'g' ? 'Dinheiro guardado' : 'Transferência', t = m.t || (m.k === 'g' ? save(m.save)?.t : '') || n; if (hit(t, n, m.note, val(m.v))) out.push({ type: 'fin', id: 'move:' + m.id, t, d: m.date, kind: { s: 'Gasto', e: 'Entrada' }[m.k] || n }); }
  return out;
}
