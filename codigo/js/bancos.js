/* Conexão com os bancos: conversa com as funções bancos_* do Supabase (03-bancos.sql), que leem a Pluggy. As regras estão em js/bancos-regras.js. */
import * as store from './store.js';
import * as F from './financas.js';
import { bank as call } from './banco.js';
import { plan, undo, entries, day, toCents } from './bancos-regras.js';
import { today, plus, uid } from './util.js';

export const SAY = {
  falta: 'Falta o primeiro passo no Supabase: colar e rodar o texto do arquivo 03-bancos.sql.', chave: 'A Pluggy não aceitou as chaves. Copie de novo o Client ID e o Client Secret. Se o Secret se perdeu, gere outro em Acesso via API.', item: 'A Pluggy não encontrou este código. Confira se ele foi copiado inteiro e se a conexão aparece como “Disponível na API”.',
  limite: 'A Pluggy pediu para esperar um pouco. Tente de novo em alguns minutos.', fora: 'A Pluggy não respondeu agora. O planner tenta de novo sozinho mais tarde.', internet: 'Sem internet. O planner tenta de novo quando ela voltar.', login: 'Seu login venceu. Saia e entre de novo em Ajustes, na tela Conta.', sem: 'As chaves não estão mais guardadas. Ligue os bancos de novo.',
};
export const say = e => SAY[e?.code] || 'Não consegui terminar agora. Nada foi perdido, tente de novo.';
export const banks = () => store.list('banks').filter(b => !b.gone && b.name).sort((a, b) => (a.at0 || 0) - (b.at0 || 0));
export const accs = id => store.list('baccs').filter(a => !a.gone && a.bank && (!id || a.bank === id)).sort((a, b) => a.kind.localeCompare(b.kind) * -1 || a.name.localeCompare(b.name));
/* A Pluggy chama todos os bancos dela de "MeuPluggy". Nesse caso vale o nome que ela deu à conta ou ao cartão no planner ou, antes de escolher, o que o banco informou. */
export function bankName(id) {
  const n = store.get('banks/' + id)?.name || ''; if (n && !/pluggy/i.test(n)) return n;
  const l = accs(id), mine = l.map(a => a.link && store.get(a.link)).filter(x => x && !x.gone && x.name).map(x => x.name), all = [...new Set(mine.length ? mine : l.map(a => a.name).filter(x => x && !/pluggy/i.test(x)))];
  return all.length > 2 ? `${all.slice(0, 2).join(', ')} e mais ${all.length - 2}` : all.join(' e ') || 'Banco';
}
export const pendingAccs = () => banks().flatMap(b => accs(b.id)).filter(a => a.link === undefined || a.link === null);
export const on = () => banks().length > 0;
let busy = null, progress = '', cooldown = 0; export const running = () => busy ? progress || 'Lendo os bancos…' : '';
const tell = s => { progress = s; store.touch(); };

export const saveKeys = (id, secret) => call('guardar', { p_id: id, p_segredo: secret });
export const status = () => call('ver');
/* códigos das conexões: aceita qualquer texto colado e acha os códigos dentro dele */
export const codes = (s, not = []) => [...new Set((s.toLowerCase().match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g) || []))].filter(c => !not.includes(c));

const AUTH = 'O banco pediu para autorizar de novo. Abra o Pluggy Passport, reconecte este banco e confira se ele continua marcado em “Conexões na API”.', OLD = 'Este banco não manda novidades há mais de 3 dias. Abra o Pluggy Passport e veja se ele pede alguma coisa.', LATE = 'O banco não respondeu na última atualização. Costuma voltar sozinho.';
function health(r) { const old = r.upd && Date.now() - Date.parse(r.upd) > 3 * 864e5; if (r.st === 'LOGIN_ERROR' || (r.fim && Date.parse(r.fim) < Date.now())) return ['autorizar', AUTH]; if (old) return ['erro', OLD]; if (/^WAITING/.test(r.st || '')) return ['autorizar', AUTH]; if (r.st === 'OUTDATED') return ['erro', LATE]; return ['ok', '']; }
const change = (path, p) => { const x = store.get(path) || {}; if (Object.entries(p).some(([k, v]) => JSON.stringify(x[k]) !== JSON.stringify(v))) store.edit(path, p); };

/* lê a situação e as contas de um banco; contas novas esperam ela escolher onde entram */
export async function readBank(id) {
  const r = await call('contas', { p_item: id }), [st, msg] = health(r), old = store.get('banks/' + id);
  change('banks/' + id, { name: r.nome || old?.name || 'Banco', st, msg, upd: r.upd || '', gone: false, at0: old?.at0 || Date.now() });
  for (const c of r.contas) { if (c.moeda && c.moeda !== 'BRL') continue; const card = c.tipo === 'CREDIT', x = store.get('baccs/' + c.id); change('baccs/' + c.id, { bank: id, kind: card ? 'cartao' : 'conta', name: c.nome || r.nome || 'Conta', last4: c.fim || '', bal: toCents(c.saldo), gone: false, ...(card && { limit: toCents(c.limite) || 0, due: +day(c.vence).slice(8) || x?.due || 0, close: +day(c.fecha).slice(8) || x?.close || 0 }) }); }
  return r;
}
/* dia de fechamento mais comum nas faturas; o de vencimento desconta os feriados (F.dueDay) */
const usual = l => { const n = {}; for (const d of l.filter(Boolean)) n[d] = (n[d] || 0) + 1; return +Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] || 0; };
export async function cardDays(a) { try { const l = await call('faturas', { p_conta: a.id }); return { due: F.dueDay(l.map(f => day(f.vence))) || a.due || 0, close: usual(l.map(f => +day(f.fecha).slice(8))) || a.close || 0 }; } catch { return { due: a.due || 0, close: a.close || 0 }; } }

/* onde cada conta do banco entra no planner. o: {to: 'novo' | id | '', from, name, close, due} */
const blank = () => { const a = F.accounts(true).find(x => x.id === 'conta'), use = x => (x || 'conta') === 'conta'; return !!a && a.start == null && !store.get('accounts/conta')?.at && !F.moves().some(m => !m.card && (use(m.acc) || m.to === 'conta')) && !F.bills().some(b => !b.card && use(b.acc)); };
export function place(id, o) {
  const a = store.get('baccs/' + id), card = a.kind === 'cartao', col = card ? 'cards/' : 'accounts/'; let to = o.to, mk = false; if (!to) return store.edit('baccs/' + id, { link: '' });
  for (const x of store.list('baccs')) if (x.id !== id && x.link === col + to) store.edit('baccs/' + x.id, { link: '', was: x.link }); // reconexão: a ligação antiga passa para a nova
  if (to === 'novo') {
    to = uid(); mk = true;
    if (card) { const c = { close: o.close, due: o.due }, since = F.invOf(c, o.from); store.edit('cards/' + to, { name: o.name, ...c, limit: a.limit || 0, acc: F.mainAcc(), remind: 1440, auto: '', since, at: Date.now(), gone: false, bk: true }); }
    else { const first = blank(); store.edit('accounts/' + to, { name: o.name, at: Date.now(), gone: false, bk: true, ...(first && { main: true }) }); if (first) store.edit('accounts/conta', { name: 'Minha conta', off: true, bk: true }); }
  } else if (card && a.limit && !F.card(to)?.limit) store.edit('cards/' + to, { limit: a.limit });
  store.edit('baccs/' + id, { link: col + to, from: o.from, mk: mk || !!a.mk, seen: '' });
}

/* leitura completa: situação, movimentos, faturas, regras, gravação e saldo */
export function sync(only) { return busy ||= run(only).finally(() => { busy = null; progress = ''; store.touch(); }); }
async function run(only) {
  const got = [], out = { news: 0, joined: 0, lost: 0, fails: [] }, list = banks().filter(b => !only || only.includes(b.id)), stamp = new Date().toISOString(), full = []; tell('');
  if (!(await store.flush()) && store.pending()) throw Object.assign(new Error(), { code: 'internet' });
  for (const b of list) {
    tell(`Lendo ${bankName(b.id)}…`);
    try {
      const r = await readBank(b.id); if (r.fim && Date.parse(r.fim) < Date.now()) { out.fails.push(bankName(b.id)); continue; }
      for (const a of accs(b.id)) {
        if (!a.link) continue; const card = a.kind === 'cartao', old = card ? 40 : 0, from = plus(a.from || today(), -old), near = plus(today(), -45), since = a.seen && from < near ? near : from, l = new Map();
        const pages = async args => { for (let more = null, n = 0; n < 60; n++) { const p = await call('extrato', more ? { p_conta: a.id, p_mais: more } : { p_conta: a.id, ...args }); for (const x of p.l) l.set(x.id, x); if (!(more = p.mais)) return; } throw Object.assign(new Error(), { code: 'fora' }); };
        await pages({ p_desde: since }); if (a.seen) await pages({ p_criado: new Date(Date.parse(a.seen) - 5 * 864e5).toISOString() });
        const bills = card ? await call('faturas', { p_conta: a.id }) : []; got.push({ acc: a.id, list: [...l.values()], bills, since: r.contas.length ? since : '' });
      }
      full.push(b.id);
    } catch (e) { if (['chave', 'sem', 'login', 'falta', 'internet'].includes(e.code)) throw e; out.fails.push(bankName(b.id)); store.edit('banks/' + b.id, { st: 'erro', msg: say(e) }); }
  }
  tell('Organizando os lançamentos…');
  if (got.length) {
    const p = plan(got), moves = [...p.docs].filter(([k]) => !k.startsWith('btx/')), known = [...p.docs].filter(([k]) => k.startsWith('btx/')); Object.assign(out, { news: p.news, joined: p.joined, lost: p.lost });
    await store.bulk(moves); for (const [k, v] of p.edits) store.edit(k, v); await store.bulk(known); // nesta ordem, uma queda no meio não duplica nada
    for (const g of got) { const a = store.get('baccs/' + g.acc), [col, id] = a.link.split('/'); store.edit('baccs/' + g.acc, { seen: stamp }); if (col === 'accounts' && a.bal != null && !a.hand) { const x = F.accounts(true).find(y => y.id === id); if (x && (x.start == null || F.balance(x) !== a.bal)) F.setBalance(id, a.bal); } }
  }
  for (const id of full) store.edit('banks/' + id, { at: Date.now() }); if (!only && full.length) store.edit('config/bancos', { at: Date.now() }); return out;
}

/* por que o saldo do banco está assim. r: resposta de bancos_saldo; upd: quando o banco atualizou. Nada disso é guardado.
   {code, rows: [nome, centavos ou null], why, todo, text: resumo sem valores, para ela me mandar} */
export const details = id => call('saldo', { p_conta: id });
export function explain(r, upd, name) {
  const c = k => toCents(r[k]), S = c('saldo'), used = c('usado') || 0, adv = c('adiantado') || 0, lim = c('limite') || 0, N = r.agora ? toCents(r.agora.saldo) : null, old = !!upd && Date.now() - Date.parse(upd) > 2 * 864e5, M = v => F.money(v);
  const never = r.erro === '400', live = never ? 'O seu tipo de acesso à Pluggy não parece permitir consultar o saldo na hora, então não há como comparar.' : 'Não consegui consultar o banco agora para comparar.'; // 400: conector MeuPluggy, a consulta na hora só existe nos conectores Open Finance
  const bank = 'Veja no extrato do aplicativo se há algum valor em aberto e pergunte ao atendimento do banco: “O Open Finance informa saldo negativo nesta conta. Existe algum valor em aberto?”', help = ' Se estiver tudo certo no banco, escreva para a Pluggy em meu-suporte@pluggy.ai e conte que o saldo não bate com o aplicativo.';
  const equal = S < 0 && lim > 0 && S === -lim; let code, why, todo;
  if (used > 0 || adv > 0) { const v = used || adv, what = used ? 'limite da conta (cheque especial) em uso' : 'adiantamento em uso, um empréstimo automático para cobrir a conta'; code = 'limite'; why = `O banco informou ${M(v)} de ${what}.${S === -v ? ' Por isso o saldo aparece negativo: a conta está em zero e a Pluggy mostra o valor usado com sinal de menos.' : ''}${used && adv ? ' Uma parte pode ser adiantamento, um empréstimo automático para cobrir a conta.' : ''}`; todo = 'Pode ser uma dívida de verdade, com juros. No aplicativo não apareceu nada? Pergunte ao atendimento do banco: “O Open Finance informa limite da conta ou adiantamento em uso. Existe algum valor em aberto?”'; }
  else if (S == null) { code = 'sem saldo'; why = 'O banco não informou o saldo desta conta.'; todo = 'Escreva para a Pluggy em meu-suporte@pluggy.ai e conte que esta conta vem sem saldo.'; }
  else if (S < 0 && N != null && N >= 0) { code = 'desatualizado'; why = `O saldo negativo é antigo. Consultado agora, o banco informou ${M(N)}.`; todo = 'Não precisa fazer nada. O valor deve se acertar nas próximas atualizações.'; }
  else if (equal) { code = 'igual ao limite'; why = 'O valor negativo é igual ao limite contratado, mas o banco informa que o limite não está em uso. O saldo pode estar chegando com o limite descontado por engano. É uma pista, não uma certeza.'; todo = bank + help; }
  else if (S < 0 && N != null) { code = 'negativo no banco'; why = 'O próprio banco respondeu agora com saldo negativo, sem dizer que há limite em uso.'; todo = bank; }
  else if (S < 0) { code = old ? 'talvez desatualizado' : 'sem explicação'; why = (old ? 'A última atualização do banco tem mais de 2 dias, então o valor pode ser antigo. ' : 'O saldo já chegou negativo, e o banco informa que não há limite em uso. ') + (lim ? 'O valor também é diferente do limite contratado, então não parece ser o limite descontado. ' : '') + live; todo = bank + help; }
  else { code = 'normal'; why = `O banco informou um saldo normal, sem limite em uso.${c('aplicado') > 0 ? ' O dinheiro aplicado automaticamente já está dentro do saldo.' : ''}`; todo = 'Se ainda não bater com o aplicativo, espere a próxima atualização, que chega cerca de uma vez por dia.'; }
  const rows = [['Saldo que a Pluggy mostra', S], ...(r.agora ? [['Saldo consultado agora no banco', N]] : []), ['Limite da conta em uso', c('usado')], ['Adiantamento em uso', c('adiantado')], ['Limite contratado', c('limite')], ['Aplicado automaticamente', c('aplicado')], ['Saldo com valores bloqueados', c('contabil')], ...(r.agora?.bloqueado != null ? [['Valor bloqueado', toCents(r.agora.bloqueado)]] : [])];
  const sign = v => v == null ? 'não informado' : v < 0 ? 'negativo' : v ? 'tem valor' : 'zero';
  const text = `Detalhes da conta ${name}. Motivo: ${code}. ${rows.map(([n, v]) => `${n}: ${sign(v)}`).join('; ')}. ${used && S === -used ? 'O limite em uso é igual ao saldo negativo. ' : ''}${S < 0 && lim ? `O negativo é ${equal ? 'igual ao' : -S < lim ? 'menor que o' : 'maior que o'} limite contratado. ` : ''}${r.agora ? '' : `Consulta na hora: ${never ? 'não disponível' : 'não respondeu'} (${r.erro || 'sem código'}). `}Atualização: ${!upd ? 'sem data' : old ? 'há mais de 2 dias' : 'recente'}.`;
  return { code, rows, why, todo, text };
}

/* saldo: do banco (padrão) ou o que ela escreveu, que a leitura não troca */
export const linkOfAcc = id => accs().find(a => a.kind === 'conta' && a.link === 'accounts/' + id) || null;
export function balanceFrom(id, byBank) { const a = linkOfAcc(id); if (!a || !a.hand === byBank) return; store.edit('baccs/' + a.id, { hand: !byBank }); if (byBank && a.bal != null) F.setBalance(id, a.bal); }

/* desligar. wipe: apaga também o que veio do banco, em todos os aparelhos */
export async function leave(ids, wipe) {
  const everything = banks().every(b => ids.includes(b.id)); if (everything) await call('sair', {}); else for (const id of ids) await call('sair', { p_item: id });
  const list = store.list('baccs').filter(a => ids.includes(a.bank)), mine = new Set(list.map(a => a.id)), gone = [];
  if (wipe) {
    const E = entries().filter(e => mine.has(e.acc)); const P = new Map(), look = k => P.has(k) ? { ...store.get(k), ...P.get(k) } : store.get(k); for (const e of E) undo(e, look, (k, v) => P.set(k, { ...P.get(k), ...v })); for (const [k, v] of P) if (!k.startsWith('moves/b_')) store.edit(k, v);
    for (const e of E) if (e.mv?.startsWith('b_') && store.get('moves/' + e.mv)) gone.push(['moves/' + e.mv, { gone: true }]);
    for (const a of list) { const c = a.link?.startsWith('cards/') && store.get(a.link); if (c) { const p = { tb: null }; for (const k in c) if (/^d_/.test(k) || (/^t_/.test(k) && c.tb?.[k.slice(2)] === c[k]) || (/^f_/.test(k) && c[k]?.bk)) p[k] = null; store.edit(a.link, p); } }
    for (const d of store.list('btx')) if (mine.has(d.id.split('.')[0])) gone.push(['btx/' + d.id, {}]);
  }
  await store.flush(); for (const a of list) gone.push(['baccs/' + a.id, wipe ? { gone: true } : { ...store.get('baccs/' + a.id), link: '', was: a.link || a.was || '', gone: true }]); for (const id of ids) gone.push(['banks/' + id, { gone: true }]);
  if (wipe && everything) for (const r of store.list('brules')) gone.push(['brules/' + r.id, { gone: true }]);
  await store.bulk(gone);
  if (wipe) for (const a of list) { // conta ou cartão criado pela conexão e sem nada dela sai também
    const [col, id] = (a.link || '/').split('/'); if (!a.mk || !id) continue; const used = F.moves().some(m => m.card === id || m.acc === id || m.to === id) || F.bills().some(b => b.card === id || b.acc === id); if (used) continue; store.edit(a.link, { gone: true });
    if (col === 'accounts' && store.get('accounts/conta')?.bk && !store.list('accounts').some(x => !x.gone && x.id !== 'conta')) store.edit('accounts/conta', { off: false, bk: false });
  }
}

/* sozinho: ao abrir e ao voltar para o planner, no máximo a cada 4 horas */
export function begin() {
  const go = () => { if (document.hidden || !navigator.onLine || busy || Date.now() < cooldown || !banks().length || !accs().some(a => a.link) || Date.now() - (store.get('config/bancos')?.at || 0) < 4 * 36e5) return; cooldown = Date.now() + 18e5; sync().catch(() => {}); };
  setTimeout(go, 4000); document.addEventListener('visibilitychange', go); setInterval(go, 6e5);
}
