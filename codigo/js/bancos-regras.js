/* Regras do que vem do banco: decidir o que cada movimento é, sem duplicar o que já foi lançado à mão. Não mexe na tela nem na internet.
   banks/<item>   {name, st: ok|erro|autorizar, msg, upd: quando o banco atualizou, at: última leitura, gone}
   baccs/<conta>  {bank, kind: conta|cartao, name, last4, link: accounts/<id> ou cards/<id>, '' = não trazer, ausente = ainda não escolhido, was: ligação antiga (reconexão), from, mk: criou a conta ou o cartão, seen, bal, hand: o saldo é o dela, a leitura não troca}
   btx/<conta>.<AAAA-MM> {x_<id do movimento>: {d, v: + entrou, - saiu, t, nk, n, p: id no banco, k/of: parcela, b: mês da fatura, r: mês para onde foi porque a fatura da data fechou sem ela, pd: dia em que a parcela foi lançada, op, eu, miss,
                   as: new criou o lançamento mv | join juntou com mv, feito à mão | inst parcela de mv | pair outro lado da transferência mv | bill conta fixa mv no mês m | pay pagou a fatura do cartão mv no mês m | wait pagamento visto no cartão | gone sumiu do banco,
                   o: como era antes (para desfazer), lz: [lançamento sem detalhe, valor descontado]}}
   brules/<id>    {k: descrição, cat, own: é dinheiro próprio}: o que ela corrigiu, para lembrar
   Lançamentos criados aqui têm id b_<id>, bk: true, nk, sure: falso quando a categoria é palpite fraco, mine: ela já mexeu (a leitura não altera mais). */
import * as store from './store.js';
import * as F from './financas.js';
import { today, plus, date } from './util.js';
import { plain } from './dados.js';

/* leitura do que a Pluggy manda */
export const toCents = n => typeof n === 'number' && Number.isFinite(n) ? Math.round(n * 100) : null;
export const day = s => { if (!s) return ''; if (/^\d{4}-\d\d-\d\d(T00:00:00(\.0+)?Z?)?$/.test(s)) return s.slice(0, 10); const t = Date.parse(s); return Number.isNaN(t) ? '' : new Date(t - 108e5).toISOString().slice(0, 10); }; // horário de Brasília; data sem hora fica como veio
const far = (a, b) => Math.abs(Math.round((date(a) - date(b)) / 864e5));
const STOP = /\b(parc|parcela|parcelas|de|da|do|das|dos|e|no|na|em|com|para|por|via|br|bra|ltda|sa|me)\b/g, EMPTY = /\b(pix|enviado|enviada|recebido|recebida|transferencia|transf|transferido|compra|debito|credito|cartao|pagamento|pagto|pgto|pag|qr|code|qrcode|qrs|ted|doc|boleto|efetuado|efetuada|realizado|realizada|conta|pelo|elo|visa|mastercard|int|mob|des|rem|deb|autom|automatico|outra|if|cta|corrente|valor|titulo)\b/g;
const words = s => plain(s).replace(/[^a-z]+/g, ' ').replace(STOP, ' ').replace(/\s+/g, ' ').trim();
const generic = s => words(s).replace(EMPTY, ' ').replace(/\b\w{1,2}\b/g, ' ').trim().length < 3;
export const keyOf = (t, n) => generic(t) ? (n ? words(t + ' ' + n) : '') : words(t); // '' = genérica demais para aprender
const hash = s => { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { a = a * 33 ^ s.charCodeAt(i); b = b * 31 ^ s.charCodeAt(i); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
const nice = s => s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s*.\-/])([a-zà-ú])/g, (_, a, b) => a + b.toUpperCase()) : s;
export const titleOf = x => { const t = (x.t || '').replace(/\s+/g, ' ').trim(); if (!x.n || !generic(t)) return nice(t || x.n || '').slice(0, 80); return `${/pix/i.test(t + x.op) ? 'Pix' : 'Transferência'} ${x.v < 0 ? 'para' : 'de'} ${nice(x.n)}`.slice(0, 80); };

/* categoria sugerida: correção dela, código do ramo da loja, categoria da Pluggy, palavras da descrição */
const WORD = [
  ['assinaturas', /netflix|spotify|prime ?video|amazon ?prime|disney|hbo|\bmax\b|globoplay|deezer|youtube|google ?(one|play)|apple\.?com|icloud|microsoft|openai|chatgpt|canva|kindle ?unl|paramount|crunchyroll/],
  ['alimentacao', /ifood|\bifd|rappi|restaurante|lanch|pizza|burger|mc ?donald|subway|padaria|panific|\bpao\b|supermerc|mercad(o|inho)\b(?! (pago|livre))|mercantil|atacad|assai|carrefour|pao de acucar|hortifruti|acougue|sorvet|acai|cafe|confeitaria|bebida|\bbar\b|churrasc|doceria|cometa|sao luiz/],
  ['transporte', /\buber\b(?! ?eats)|\b99 ?(app|pop|taxi|tecnologia)\b|taxi|posto\b|combust|gasolina|estaciona|pedagio|metro\b|metrofor|onibus|passagem|bilhete|sindionibus|ipva|detran|oficina|auto ?pecas|sem parar|shell|ipiranga|\bbr mania/],
  ['saude', /farmac|drogar|droga|pague ?menos|hospital|clinica|laborat|dentist|odonto|medic|unimed|hapvida|psicolog|otica|academia|smart ?fit|fisioter/],
  ['educacao', /escola|colegio|faculdade|universidade|curso|livraria|papelaria|udemy|alura|hotmart|mensalidade|estacio|ingles|saraiva/],
  ['casa', /\benel\b|coelce|energia|eletric|cagece|sabesp|saneamento|\bagua\b|\bgas\b|ultragaz|liquigas|internet|telefon|\bvivo\b|\bclaro\b|\btim\b|\boi\b|brisanet|net ?serv|telecom|fibra/],
  ['moradia', /aluguel|condominio|imobiliar|iptu|financiamento imob|habitacao/],
  ['lazer', /cinema|cinepolis|ingresso|sympla|teatro|show|parque|hotel|pousada|airbnb|booking|latam|\bgol\b|azul linhas|steam|playstation|xbox|decolar|viagem|loteria/],
  ['compras', /amazon|mercado ?livre|mercadolivre|shopee|shein|aliexpress|magalu|magazine|americanas|renner|riachuelo|\bcea\b|c&a|casas bahia|havan|leroy|loja|boticario|natura|calcad|roupa|modas?\b|kabum|centauro|petz|cobasi|\bpet\b/],
];
const MCC = [[5411, 5499, 'alimentacao'], [5811, 5814, 'alimentacao'], [5912, 5912, 'saude'], [8011, 8099, 'saude'], [7997, 7997, 'saude'], [4111, 4131, 'transporte'], [5541, 5542, 'transporte'], [7523, 7549, 'transporte'], [4784, 4789, 'transporte'], [5571, 5599, 'transporte'], [4899, 4900, 'casa'], [4812, 4816, 'casa'], [8211, 8299, 'educacao'], [5942, 5943, 'educacao'], [5815, 5818, 'assinaturas'], [5968, 5968, 'assinaturas'], [3000, 3999, 'lazer'], [4511, 4511, 'lazer'], [4722, 4722, 'lazer'], [7011, 7011, 'lazer'], [7829, 7996, 'lazer'], [7998, 7999, 'lazer'], [6513, 6513, 'moradia'], [5200, 5399, 'compras'], [5611, 5735, 'compras'], [5732, 5734, 'compras'], [5940, 5999, 'compras']];
const THEIRS = [[/grocer|eating|food/i, 'alimentacao'], [/pharm|health|dent|hospital|gym|wellness|optom/i, 'saude'], [/taxi|transport|gas station|parking|toll|vehicle|bicycle/i, 'transporte'], [/school|universit|educat|course|bookstore/i, 'educacao'], [/electric|water|utilit|internet|mobile|telecom|^tv$/i, 'casa'], [/rent|housing|houseware|urban land/i, 'moradia'], [/stream|digital serv/i, 'assinaturas'], [/leisure|cinema|ticket|travel|airport|accommod|gaming|lotter/i, 'lazer'], [/shopping|clothing|electronics|pet|kids|sports goods/i, 'compras']];
const rule = nk => { const r = nk && store.get('brules/' + hash(nk)); return r && !r.gone ? r : null; };
const alive = (id, k) => F.cats(k).some(c => c.id === id);
export function guess(x) { // {cat, sure}
  const k = x.v < 0 ? 's' : 'e', r = rule(x.nk), s = plain(`${x.t} ${x.n || ''}`); if (r?.cat && alive(r.cat, k)) return { cat: r.cat, sure: true };
  if (k === 'e') return /FOLHA_PAGAMENTO|PORTABILIDADE_SALARIO/.test(x.op) || /salario|folha de pag|proventos/.test(s) ? { cat: 'salario', sure: true } : { cat: 'recebimentos', sure: /RENDIMENTO/.test(x.op) || /rendimento/.test(s) };
  const m = MCC.find(([a, b]) => x.mcc >= a && x.mcc <= b)?.[2], w = WORD.find(([, re]) => re.test(s))?.[0], p = THEIRS.find(([re]) => re.test(x.cat || ''))?.[1], c = [w, m, p].find(c => c && alive(c, 's')); return { cat: c || 'outros', sure: !!c };
}
/* ela corrigiu: guarda a regra e ajeita os iguais que ninguém mexeu. Devolve quantos outros mudaram. */
export function learn(id, p) {
  const m = store.get('moves/' + id), nk = m?.nk; if (!nk) return 0; store.edit('brules/' + hash(nk), { k: nk, cat: '', own: false, gone: false, at: Date.now(), ...p }); let n = 0;
  if (p.cat) for (const x of F.moves()) if (x.bk && !x.mine && x.id !== id && x.nk === nk && x.k === m.k && (x.cat !== p.cat || x.sure === false)) { store.edit('moves/' + x.id, { cat: p.cat, sure: true }); n++; } return n;
}
export const doubts = () => F.moves().filter(m => m.bk && m.sure === false && !m.mine && m.k === 's' && !m.back).sort((a, b) => b.date.localeCompare(a.date));

/* movimentos já conhecidos */
export const linkOf = b => b?.link || b?.was || '';
export function entries() { const o = []; for (const d of store.list('btx')) { const acc = d.id.split('.')[0], link = linkOf(store.get('baccs/' + acc)); for (const k in d) if (k.startsWith('x_') && d[k]) o.push({ ...d[k], id: k.slice(2), acc, link, path: 'btx/' + d.id }); } return o; }
const DATA = ['d', 'v', 't', 'nk', 'n', 'p', 'k', 'of', 'b', 'r', 'pd', 'op', 'eu', 'miss', 'as', 'mv', 'm', 'o', 'lz'];
const pack = e => Object.fromEntries(DATA.filter(k => e[k] != null && e[k] !== '' && e[k] !== false).map(k => [k, e[k]]));
export const LUMP = ['Compras que já estavam na fatura', 'Compras sem detalhe'];
const OWN = /\baplicacao\b|\baplic\b|\bresgate\b|\bcaixinha|\bcofrinho|\brdb\b|invest(imento)?\s?(facil|automatico)|poupanca|mesma titularidade|entre contas/, FAT = /\bfatura\b|\bfat\b.*cart|(pagamento|pagto|pgto|pag|deb\w*) (de |do |da )?(cartao|cart)\b|cartao de credito|\bpag\w* cart/, MOVE = /PIX|TED|DOC|TRANSFER/;

/* contas(got): got = [{acc: conta em baccs, list: movimentos da Pluggy, bills, since: início da leitura completa}]. Devolve {docs: registros inteiros, edits: mudanças, news, lost}. */
export function plan(got) {
  const docs = new Map(), edits = new Map(), touched = new Set(), T = today(), all = entries(), byId = new Map(all.map(e => [e.id, e])), seen = new Set(), dead = new Set(), stat = { news: 0, joined: 0, lost: 0 };
  const look = p => docs.get(p) || (edits.has(p) ? { ...store.get(p), ...edits.get(p) } : store.get(p)), edit = (p, x) => docs.has(p) ? docs.set(p, { ...docs.get(p), ...x }) : edits.set(p, { ...edits.get(p), ...x });
  const mark = e => touched.add(e), live = m => m && !m.gone, acc = id => id.slice(id.indexOf('/') + 1), isCard = e => e.link.startsWith('cards/');
  const usedOcc = new Set(all.filter(e => e.as === 'bill').map(e => e.mv + e.m));
  const usedMoves = new Set(all.filter(e => ['join', 'inst', 'new'].includes(e.as)).map(e => e.mv)), hand = F.moves().filter(m => !m.bk), linked = new Set(store.list('baccs').filter(b => b.link).map(b => b.link)), fresh = [];
  const drop = e => { if (e.as === 'new' && live(look('moves/' + e.mv)) && !look('moves/' + e.mv).mine) edit('moves/' + e.mv, { gone: true }); };

  const billM = (c, f) => { const d = day(f.vence); return c && d ? F.dueMonth(c, d) : d.slice(0, 7); }; // mês da fatura

  /* 0. como o banco monta a fatura, aprendido com as compras que ele já disse em qual fatura estão e com as que ela mudou de fatura.
     late: quantos dias, a partir do fechamento, ainda entram na mesma fatura. way: que data vem nas parcelas seguintes (compra, lancamento ou mes), '' = ainda não sei */
  const habits = new Map();
  function habit(c) {
    const link = 'cards/' + c.id; if (habits.has(link)) return habits.get(link); const said = [], parts = [];
    const add = (x, b) => { if (x.v < 0 && F.isM(b)) (x.of ? x.k > 1 && !x.pd ? parts : [] : said).push([x.d, b, x.k]); };
    for (const e of all) if (e.link === link && e.as !== 'gone') { const m = e.as === 'new' && !e.of && look('moves/' + e.mv); add(e, m && live(m) && m.mine && m.inv ? m.inv : e.b); }
    for (const g of got) if (store.get('baccs/' + g.acc).link === link) { const bill = new Map((g.bills || []).map(x => [x.id, billM(c, x)])); for (const r of g.list) if (bill.has(r.bill) && !byId.get(r.id)?.b && day(r.d)) add({ d: day(r.d), v: r.ty === 'CREDIT' || (!r.ty && r.v < 0) ? 1 : -1, of: r.of > 1 ? r.of : 0, k: r.k || 1, pd: day(r.pd) }, bill.get(r.bill)); }
    const best = (l, hits) => l.map((o, i) => [o, hits(o), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2])[0], late = best([0, 1, 2, 3, 4, 5], n => said.filter(([d, b]) => F.invOf(c, plus(d, -n)) === b).length)[0];
    const [way, ok] = best(['lancamento', 'mes', 'compra'], w => parts.filter(([d, b, k]) => (w === 'mes' ? d.slice(0, 7) : F.addM(F.invOf(c, plus(d, -late)), w === 'compra' ? k - 1 : 0)) === b).length);
    const h = { late, way: ok ? way : '' }; habits.set(link, h); return h;
  }

  /* 1. o que é novo, o que mudou e o que voltou com outro número */
  const open = new Set(); for (const g of got) for (const r of g.list) { seen.add(r.id); if (r.st === 'PENDING') open.add(r.id); }
  for (const g of got) {
    const b = store.get('baccs/' + g.acc), link = b.link, card = link.startsWith('cards/') ? F.card(acc(link)) : null, bill = new Map((g.bills || []).map(x => [x.id, billM(card, x)]));
    for (const r of g.list) {
      const cents = toCents(r.v), d = day(r.d); if (!cents || !d) { if (cents !== 0) stat.lost++; continue; }
      const x = { id: r.id, acc: g.acc, link, d, v: Math.abs(cents) * (r.ty === 'CREDIT' || (!r.ty && (card ? cents < 0 : cents > 0)) ? 1 : -1), t: r.t || '', n: r.n || '', p: r.pid || '', op: r.op || '', eu: !!r.eu, k: r.of > 1 ? r.k || 1 : 0, of: r.of > 1 ? r.of : 0, b: bill.get(r.bill) || '', mcc: +r.mcc || 0, cat: r.cat || '', pd: day(r.pd) }; x.nk = keyOf(x.t, x.n);
      if (!card && (r.st === 'PENDING' || d > T || d < b.from)) continue;
      let e = byId.get(r.id);
      if (!e) { // o banco às vezes apaga e devolve o mesmo movimento com outro número, e uma reconexão troca todos
        const same = o => o.link === link && !seen.has(o.id) && !dead.has(o.id) && o.as !== 'gone' && (o.acc !== g.acc || !g.since || o.d >= g.since || (x.p && o.p === x.p)) && Math.sign(o.v) === Math.sign(x.v) && o.of == x.of && (o.k || 0) === x.k;
        const old = (x.p && all.find(o => o.p === x.p && same(o))) || all.filter(o => same(o) && (o.v === x.v) && far(o.d, x.d) <= 3 && (o.nk === x.nk || o.t === x.t)).sort((a, c) => far(a.d, x.d) - far(c.d, x.d))[0];
        if (old) { dead.add(old.id); e = { ...old, id: x.id, acc: g.acc, path: `btx/${g.acc}.${old.d.slice(0, 7)}`, oldId: old.id, oldPath: old.path }; all.splice(all.indexOf(old), 1, e); byId.set(x.id, e); mark(e); }
      }
      if (e) {
        if (e.miss) { e.miss = ''; mark(e); } if (x.pd && e.of && !e.pd) { e.pd = x.pd; mark(e); } const m = e.mv && look('moves/' + e.mv);
        if (e.as === 'gone') { all.splice(all.indexOf(e), 1); fresh.push({ ...x, path: e.path, again: true }); continue; }
        if ((e.v !== x.v || e.d !== x.d) && !e.of) { if (e.as === 'new' && live(m) && !m.mine) edit('moves/' + e.mv, { v: Math.abs(x.v), date: x.d, ...(m.pd && { pd: x.d }) }); e.v = x.v; e.d = x.d; mark(e); }
        if (x.b && x.b !== e.b) { e.b = x.b; mark(e); if (['new', 'inst'].includes(e.as) && live(m) && m.card && !m.mine) edit('moves/' + e.mv, { inv: F.addM(x.b, e.of ? 1 - e.k : 0) }); }
        continue;
      }
      if (card) { const last = x.b || inv(card, x.d); if (!x.of && last < card.since) continue; if (x.of && F.addM(first(card, x), x.of - 1) < card.since) continue; }
      fresh.push(x);
    }
    if (g.since) for (const e of all) if (e.acc === g.acc && e.d > plus(g.since, 1) && !seen.has(e.id) && e.as !== 'gone') { // sumiu do banco: espera 5 dias, porque ele costuma voltar
      if (!e.miss) { e.miss = T; mark(e); } else if (far(e.miss, T) >= 5) { undo(e, look, edit); e.as = 'gone'; e.mv = ''; mark(e); }
    }
  }
  function stuck(c, x) { const m = inv(c, x.d); return x.k > 1 && open.has(x.id) && plus(F.dueDate(c, m), 5) < T; } // o banco diz que ainda não foi cobrada, mas a fatura dessa data já venceu: a data é a da compra
  function inv(c, d) { return F.invOf(c, plus(d, -habit(c).late)); } // fatura de uma compra, do jeito que este banco fecha
  function first(c, x) { // fatura da primeira parcela
    if (x.b) return F.addM(x.b, 1 - x.k); if (x.pd) return inv(c, x.pd); const m = inv(c, x.d), way = habit(c).way; if (x.k > 1 && way) return way === 'compra' ? m : F.addM(way === 'mes' ? x.d.slice(0, 7) : m, 1 - x.k);
    return x.k > 1 && ((far(x.d, T) > 40 && x.d < T) || stuck(c, x)) ? m : F.addM(m, 1 - x.k);
  }
  fresh.sort((a, b) => a.d.localeCompare(b.d) || a.id.localeCompare(b.id)); const done = (x, as, o = {}) => { Object.assign(x, { as, path: x.path || `btx/${x.acc}.${x.d.slice(0, 7)}`, ...o }); if (!all.includes(x)) all.push(x); byId.set(x.id, x); mark(x); };

  /* compras que já estavam no planner, sem fatura dita pelo banco e sem mudança dela: ficam na fatura certa pelo que se aprendeu */
  for (const g of got) {
    const link = store.get('baccs/' + g.acc).link, c = link.startsWith('cards/') && F.card(acc(link)); if (!c) continue; const mine = all.filter(e => e.link === link && ['new', 'inst'].includes(e.as) && e.mv);
    for (const e of mine) {
      if (e.b || e.lz || (e.of && mine.some(o => o.mv === e.mv && o !== e && (o.b || o.lz || o.k < e.k)))) continue; const m = look('moves/' + e.mv); if (!live(m) || m.mine || m.card !== c.id) continue;
      if (e.k > 1 && !e.pd && !e.r && !habit(c).way && !stuck(c, e)) continue; const now = m.inv || F.invOf(c, m.date), to = e.r ? F.addM(e.r, e.of ? 1 - e.k : 0) : e.of ? first(c, e) : inv(c, e.d); if (now !== to && F.addM(to, (e.of || 1) - 1) >= c.since) edit('moves/' + e.mv, { inv: to });
    }
  }

  /* 2. totais e vencimentos das faturas informados pelo banco */
  const paidTill = new Map();
  for (const g of got) if (g.bills?.length) {
    const link = store.get('baccs/' + g.acc).link, c = F.card(acc(link)); if (!c) continue; const ms = [];
    for (const f of g.bills) { const m = billM(c, f), v = toCents(f.total); if (!F.isM(m) || m < c.since) continue; ms.push(m); if (F.keepsDue(day(f.vence)) && look(link)['d_' + m] !== day(f.vence)) edit(link, { ['d_' + m]: day(f.vence) }); if (v == null || v < 0) continue; const cur = look(link), tb = cur.tb || {}; if ((cur['t_' + m] == null || cur['t_' + m] === tb[m]) && cur['t_' + m] !== v) edit(link, { ['t_' + m]: v, tb: { ...tb, [m]: v } }); }
    if (ms.length) paidTill.set(link, ms.sort());
  }
  const total = (c, m) => look('cards/' + c.id)['t_' + m] ?? F.invoice(c, m)?.total ?? 0;
  function payInv(c, x, from, noRest) { // x: {d, v}. Escolhe a fatura: a última fechada, ou uma vizinha com o valor exato
    let m = F.addM(F.invOf(c, x.d), -1); const near = [m, F.addM(m, -1), F.addM(m, 1)].filter(y => y >= c.since), hit = near.find(y => total(c, y) === -x.v && !(look('cards/' + c.id)['f_' + y]?.bk && look('cards/' + c.id)['f_' + y].acc !== 'nada')); if (hit) m = hit; if (m < c.since) return ''; const f = look('cards/' + c.id)['f_' + m];
    if (f?.d && !f.bk) return m; const more = f?.bk && f.acc !== 'nada' ? f.v : 0, v = more - x.v, t = look('cards/' + c.id)['t_' + m]; edit('cards/' + c.id, { ['f_' + m]: { d: x.d, v, acc: from, rest: noRest || t == null || Math.abs(t - v) < 2 ? 0 : t - v, bk: true } }); return m;
  }

  /* 3. compras e pagamentos vistos no cartão */
  const soft = e => e.as === 'new' && far(e.d, T) <= 60 && live(look('moves/' + e.mv)) && !look('moves/' + e.mv).mine; // lançamento do banco que ainda pode mudar de tipo
  const waiting = () => all.filter(e => e.as === 'wait'), alone = () => all.filter(e => e.as === 'pay' && isCard(e) && look('cards/' + e.mv)?.['f_' + e.m]?.acc === 'nada'); // pagamento sem a conta de onde saiu
  for (const x of fresh) if (isCard(x)) {
    const c = F.card(acc(x.link)); if (!c) continue; if (made(x)) continue;
    if (x.v > 0 && !/ESTORNO|CASHBACK/.test(x.op) && !/estorno|cashback|reembols|devoluc/.test(plain(x.t)) && (/^PAGAMENTO/.test(x.op) || /pagamento|pagto|pgto/.test(plain(x.t)))) {
      const deb = all.find(e => !isCard(e) && soft(e) && e.v === -x.v && far(e.d, x.d) <= 3 && look('moves/' + e.mv).k === 's'); // o pagamento já tinha entrado como gasto comum
      if (deb) { drop(deb); const m = payInv(c, { d: deb.d, v: deb.v }, acc(deb.link)); Object.assign(deb, { as: 'pay', mv: c.id, m }); mark(deb); done(x, 'pair', { mv: c.id, m }); } else done(x, 'wait'); continue;
    }
    const v = Math.abs(x.v), back = x.v > 0, lump = m => { const l = hand.map(h => ({ ...h, ...look('moves/' + h.id), id: h.id })).find(h => h.card === c.id && LUMP.includes(h.t) && !h.back && h.v > 0 && (h.inv || F.invOf(c, h.date)) === m && x.d <= h.date); if (!l || back) return; const cut = Math.min(l.v, v); edit('moves/' + l.id, { v: l.v - cut, v0: l.v0 || l.v }); return [l.id, cut]; };
    const mine = hand.filter(h => h.k === 's' && h.card === c.id && !!h.back === back && !usedMoves.has(h.id) && !LUMP.includes(h.t) && (x.of ? (h.n || 1) === x.of && Math.abs(F.split(h.v, h.n, x.k - 1) - v) <= x.of && (x.k > 1 || far(h.date, x.pd || x.d) <= 5) : (h.n || 1) === 1 && h.v === v && far(h.date, x.d) <= 4)).sort((a, b) => far(a.date, x.d) - far(b.date, x.d))[0];
    if (x.of) {
      const f0 = first(c, x), kin = all.filter(e => e.link === x.link && e.of === x.of && e.mv && ['new', 'join', 'inst'].includes(e.as) && Math.abs(e.v - x.v) <= Math.max(5, v * .01) && (e.nk === x.nk || e.t === x.t)), mv = [...new Set(kin.map(e => e.mv))].find(id => !all.some(e => e.mv === id && e.k === x.k) && (!x.b || !kin.some(e => e.mv === id && e.b && F.addM(e.b, 1 - e.k) !== f0)));
      if (mv) { const m = look('moves/' + mv); if (x.b && live(m) && m.bk && !m.mine) edit('moves/' + mv, { inv: f0 }); done(x, 'inst', { mv, lz: lump(F.addM(f0, x.k - 1)) }); continue; }
    }
    if (mine) { usedMoves.add(mine.id); stat.joined++; done(x, 'join', { mv: mine.id }); continue; }
    if (bills(x, c.id)) continue;
    const f0 = x.of ? first(c, x) : ''; create(x, { k: 's', v: x.of ? v * x.of : v, card: c.id, n: x.of || 1, inv: x.of ? f0 : x.b || (habit(c).late ? inv(c, x.d) : ''), back, acc: '', pd: '', date: x.of && x.pd ? x.pd : x.d }); x.lz = lump(x.of ? F.addM(f0, x.k - 1) : x.b || inv(c, x.d));
  }

  /* 3b. compra que a loja confirmou tarde: a fatura da data dela já fechou e venceu, o banco disse o que havia nela e esta compra ficou de fora. Vai para a seguinte */
  for (const g of got) {
    const link = store.get('baccs/' + g.acc).link, c = link.startsWith('cards/') && F.card(acc(link)); if (!c) continue;
    const mids = new Set([...F.moves().map(m => m.id), ...[...docs.keys()].filter(k => k.startsWith('moves/')).map(acc)]), where = m => m.inv || F.invOf(c, m.date);
    for (const f of [...(g.bills || [])].sort((a, b) => day(a.vence).localeCompare(day(b.vence)))) {
      const due = day(f.vence) && F.bankDue(day(f.vence)), M = billM(c, f), said = toCents(f.total); if (!F.isM(M) || M < c.since || due >= T || said == null || said <= 0) continue;
      const part = m => { const i = F.range(where(m), M).length - 1; return where(m) <= M && i < (m.n || 1) ? F.split(m.v, m.n || 1, i) * (m.back ? -1 : 1) : 0; };
      let over = -said + (F.invoice(c, M)?.lines || []).reduce((s, l) => s + (l.src === 'rest' || (l.src === 'bill' && l.paid) ? l.v : 0), 0); for (const id of mids) { const m = look('moves/' + id); if (live(m) && m.k === 's' && m.card === c.id) over += part(m); }
      const mine = all.filter(e => e.link === link && ['new', 'inst'].includes(e.as) && e.mv), told = g.list.some(r => r.bill === f.id);
      const out = mine.filter(e => { const m = look('moves/' + e.mv); return e.v < 0 && !e.b && !e.lz && live(m) && !m.mine && m.card === c.id && F.addM(where(m), e.of ? e.k - 1 : 0) === M && !mine.some(o => o !== e && o.mv === e.mv && (o.b || o.lz || o.k < e.k)); }).sort((a, b) => b.d.localeCompare(a.d));
      const exact = out.filter(e => -e.v === over), go = exact.length === 1 ? exact : told ? out : [];
      for (const e of go) { const late = open.has(e.id); if (!late && -e.v > over) continue; over += e.v; e.r = F.addM(M, 1); mark(e); edit('moves/' + e.mv, { inv: F.addM(e.r, e.of ? 1 - e.k : 0) }); }
    }
  }

  /* 4. contas: transferência própria, fatura, o que já foi lançado, conta fixa e, por último, lançamento novo */
  const bank = fresh.filter(x => !isCard(x));
  for (const x of bank) {
    if (x.as || made(x)) continue; const s = plain(x.t), out = x.v < 0, me = acc(x.link), r = rule(x.nk), moves = MOVE.test(x.op) || /\bpix\b|\bted\b|\bdoc\b|transf/.test(s);
    const other = [...bank.filter(y => !y.as && y !== x), ...all.filter(e => !isCard(e) && soft(e) && e !== x && !(look('moves/' + e.mv).k === 't' && look('moves/' + e.mv).acc !== 'nada' && look('moves/' + e.mv).to !== 'nada'))].filter(y => y.link !== x.link && y.link && y.v === -x.v && far(y.d, x.d) <= 2 && (x.eu || y.eu || (x.n && y.n && plain(x.n) === plain(y.n)) || (moves && !x.n && !y.n && far(y.d, x.d) <= 1 && (MOVE.test(y.op) || /pix|ted|doc|transf/.test(plain(y.t)))))).sort((a, b) => far(a.d, x.d) - far(b.d, x.d))[0];
    if (other) { // os dois lados da mesma transferência viram um lançamento só
      const from = out ? x : other, to = out ? other : x, h = byHand(from, ['t'], z => z.acc === acc(from.link) && z.to === acc(to.link)); if (other.as === 'new') drop(other);
      if (h) { usedMoves.add(h.id); done(from, 'join', { mv: h.id }); done(to, 'pair', { mv: h.id }); stat.joined++; } else { from.as = ''; create(from, { k: 't', v: -from.v, acc: acc(from.link), to: acc(to.link), t: '', cat: '' }, true); done(to, 'pair', { mv: from.mv }); } continue;
    }
    const h = byHand(x, ['t', 'g']); if (h) { usedMoves.add(h.id); stat.joined++; done(x, 'join', { mv: h.id }); continue; }
    if (out) {
      const w = [...waiting(), ...alone()].find(e => e.v === -x.v && far(e.d, x.d) <= 3), says = FAT.test(s), cs = store.list('baccs').filter(b => b.link?.startsWith('cards/')).map(b => ({ b, c: F.card(acc(b.link)) })).filter(y => y.c); let c = w && F.card(acc(w.link));
      if (!c && says) c = (cs.find(y => { const m = F.addM(F.invOf(y.c, x.d), -1); return [m, F.addM(m, -1)].some(z => z >= y.c.since && total(y.c, z) === -x.v); }) || (l => l.length === 1 ? l[0] : null)(cs.filter(y => y.b.bank === store.get('baccs/' + x.acc)?.bank)))?.c || F.openCards().find(k => { const m = F.addM(F.invOf(k, x.d), -1); return m >= k.since && total(k, m) === -x.v; });
      if (c) { const m = payInv(c, x, me); if (w) { Object.assign(w, { as: 'pair', mv: c.id, m }); mark(w); } done(x, 'pay', { mv: c.id, m }); continue; }
    }
    if (x.eu || r?.own || /APLIC_FINANCEIRA/.test(x.op) && !/RENDIMENTO/.test(x.op) || (OWN.test(s) && !/rendimento/.test(s))) { create(x, { k: 't', v: Math.abs(x.v), acc: out ? me : 'nada', to: out ? 'nada' : me, cat: '' }, true); continue; }
    const m = byHand(x, [out ? 's' : 'e']); if (m) { const o = {}; const p = {}; if (m.paid === false) { Object.assign(o, { paid: false, pd: m.pd || '' }); Object.assign(p, { paid: true, pd: x.d }); } if ((m.acc || 'conta') !== me) { o.acc = m.acc || ''; p.acc = me; } if (Object.keys(p).length) edit('moves/' + m.id, p); usedMoves.add(m.id); stat.joined++; done(x, 'join', { mv: m.id, o: Object.keys(o).length ? o : null }); continue; }
    if (bills(x, '')) continue;
    create(x, { k: out ? 's' : 'e', v: Math.abs(x.v), acc: me, paid: true, pd: x.d });
  }
  function byHand(x, kinds, ok = () => true) {
    const me = acc(x.link), out = x.v < 0, v = Math.abs(x.v), free = a => a === me || !linked.has('accounts/' + a);
    return hand.filter(m => kinds.includes(m.k) && !m.card && !usedMoves.has(m.id) && m.v === v && far(m.date, x.d) <= (m.paid === false ? 7 : 4) && ok(m) && (m.k === 's' ? out && free(m.acc || 'conta') : m.k === 'e' ? !out && free(m.acc || 'conta') : m.k === 'g' ? !!m.out !== out && (m.acc || 'conta') === me : (out ? m.acc : m.to) === me)).sort((a, b) => ((a.acc || 'conta') === me ? 0 : 9) - ((b.acc || 'conta') === me ? 0 : 9) || far(a.date, x.d) - far(b.date, x.d))[0];
  }
  function bills(x, card) { // conta fixa ou salário que o planner já esperava
    const v = Math.abs(x.v), k = x.v < 0 ? 's' : 'e', txt = ' ' + plain(`${x.t} ${x.n}`) + ' ', g = guess(x), best = []; if (card && x.v > 0) return false;
    for (const b of F.bills()) if (b.k === k) for (const m of [-1, 0, 1].map(i => F.addM(x.d.slice(0, 7), i))) {
      const o = F.occ(b, m), was = look('bills/' + b.id)['m_' + m] || {}; if (!o || o.card !== card || was.bk || usedOcc.has(b.id + m)) continue; const days = o.paid && !o.auto ? far(o.paid, x.d) : Math.min(far(o.date, x.d), far(o.plain, x.d)); if (days > 9) continue;
      const exact = o.v === v, name = words(b.t).split(' ').some(w => w.length > 3 && txt.includes(w)), near = Math.abs(o.v - v) <= o.v * .35, kind = g.sure && g.cat === b.cat && !['outros', 'compras', 'alimentacao'].includes(b.cat);
      const s = (exact && (days <= 3 || (days <= 6 && (name || kind))) ? 4 : 0) + (name && near ? 4 : 0) + (kind && near && (b.vari || exact) ? 3 : 0) - days / 20; if (s > 2.5) best.push({ b, m, o, was, s });
    }
    best.sort((a, b) => b.s - a.s); const [a, z] = best; if (!a || (z && z.s === a.s && z.b.id !== a.b.id)) return false; stat.joined++; usedOcc.add(a.b.id + a.m); const hold = a.was.paid && !a.was.bk;
    if (!hold) edit('bills/' + a.b.id, { ['m_' + a.m]: { ...a.was, v, bk: x.id, no: false, ...(card ? (x.d.slice(0, 7) === a.m ? { due: x.d } : {}) : { paid: x.d, acc: acc(x.link) }) } }); done(x, 'bill', { mv: a.b.id, m: a.m, o: hold ? null : { was: Object.keys(a.was).length ? a.was : null } }); return true;
  }
  function made(x) { // a leitura anterior parou no meio: o lançamento já existe
    if (x.again) return false;
    const m = store.get('moves/b_' + x.id); if (m) { done(x, 'new', { mv: 'b_' + x.id }); return true; } const b = F.bills().find(b => Object.keys(b).some(k => k.startsWith('m_') && b[k]?.bk === x.id)); if (b) { done(x, 'bill', { mv: b.id, m: Object.keys(b).find(k => b[k]?.bk === x.id).slice(2) }); return true; } return false;
  }
  function create(x, o, quiet) {
    const id = 'b_' + x.id, g = guess(x), old = look('moves/' + id), base = { t: titleOf(x), cat: g.cat, note: '', date: x.d, at: date(x.d).getTime() + stat.news, gone: false, bk: true, nk: x.nk, raw: x.t, ...(quiet || g.sure ? { sure: true } : { sure: false }), ...o };
    if (old) edit('moves/' + id, base); else { docs.set('moves/' + id, base); stat.news++; } done(x, 'new', { mv: id });
  }

  /* 5. fatura antiga que o banco já substituiu por outra: foi paga por fora */
  for (const [link, ms] of paidTill) { const c = F.card(acc(link)); for (const w of waiting().filter(e => e.link === link && far(e.d, T) > 3)) { const m = payInv(c, { d: w.d, v: -w.v }, 'nada'); Object.assign(w, { as: 'pay', mv: c.id, m }); mark(w); } for (const m of ms.slice(0, -1)) if (!look(link)['f_' + m]?.d && F.dueDate(look(link), m) < T) { const v = total(c, m); if (v > 0) edit(link, { ['f_' + m]: { d: F.dueDate(look(link), m), v, acc: 'nada', rest: 0, bk: true } }); } }

  /* 6. grava a lista de movimentos, um registro por conta e mês */
  for (const e of touched) { const put = (p, k, v) => docs.set(p, { ...(docs.get(p) || store.get(p)), [k]: v }); if (e.oldId) put(e.oldPath, 'x_' + e.oldId, null); put(e.path, 'x_' + e.id, pack(e)); }
  return { docs, edits, ...stat };
}

/* desfazer um movimento: tira o lançamento criado e devolve o que era dela */
export function undo(e, look = store.get, edit = store.edit) {
  const m = e.mv && look('moves/' + e.mv); if (e.lz) { const l = look('moves/' + e.lz[0]); if (l) edit('moves/' + e.lz[0], { v: Math.min(l.v0 || Infinity, l.v + e.lz[1]) }); }
  if (e.as === 'new' && m && !m.gone) edit('moves/' + e.mv, { gone: true }); if (e.as === 'join' && e.o && m) edit('moves/' + e.mv, e.o);
  if (e.as === 'bill' && e.o && look('bills/' + e.mv)) edit('bills/' + e.mv, { ['m_' + e.m]: e.o.was || null });
  if (e.as === 'pay' && look('cards/' + e.mv)?.['f_' + e.m]?.bk) edit('cards/' + e.mv, { ['f_' + e.m]: null });
}
