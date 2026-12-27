/* Começar Finanças do zero. Só a própria pessoa faz, pelo botão: mostra o que sai, baixa um backup, pede confirmação e então apaga.
   Apaga a área Finanças inteira, em todos os aparelhos, e a ligação com os bancos. Não mexe em nada fora dela, a não ser nas metas que acompanhavam o dinheiro guardado: elas continuam, sem o valor. */
import { $, esc, toast, today } from './util.js';
import * as store from './store.js';
import * as F from './financas.js';
import * as B from './bancos.js';
import { saveFile } from './platform.js';
import { show, close, head } from './formularios.js';
import { PASS } from './tela-bancos.js';

const COLS = ['moves', 'bills', 'cards', 'accounts', 'saves', 'budgets', 'fcats', 'btx', 'brules', 'baccs', 'banks'];
/* Nestas coleções um registro vazio já não aparece. O marcador gone esconderia para sempre as categorias prontas e a conta padrão, que têm nome fixo. */
const BLANK = p => /^(budgets|fcats|btx)\//.test(p) || p === 'accounts/conta';
const live = c => store.list(c).filter(x => !x.gone && Object.keys(x).length > 1);
const linked = () => store.list('goals').filter(g => !g.gone && g.mode === 'poupar' && g.save);

function summary() {
  const n = (c, one, many, f = () => true) => { const k = live(c).filter(f).length; return k ? `${k.toLocaleString('pt-BR')} ${k === 1 ? one : many}` : ''; };
  return [n('moves', 'lançamento', 'lançamentos'), n('bills', 'conta ou entrada fixa', 'contas e entradas fixas'), n('cards', 'cartão, com as faturas', 'cartões, com as faturas'), n('accounts', 'conta, com o saldo', 'contas, com o saldo', a => a.start != null), n('saves', 'lugar com dinheiro guardado ou investido', 'lugares com dinheiro guardado ou investido'), live('budgets').length ? 'os limites do orçamento' : '', n('fcats', 'categoria criada ou mudada por você', 'categorias criadas ou mudadas por você'), B.on() ? 'a ligação com os bancos e a chave dela' : ''].filter(Boolean);
}

/* Só Finanças, para que restaurar não desfaça o que mudou nas outras áreas. A ligação com os bancos fica de fora: a chave não volta. */
async function backup() {
  const all = await store.readAll([...COLS.filter(c => c !== 'banks' && c !== 'baccs'), 'goals', 'config']), ids = new Set(linked().map(g => 'goals/' + g.id));
  const docs = Object.fromEntries(Object.entries(all).filter(([p]) => p.startsWith('goals/') ? ids.has(p) : p.startsWith('config/') ? p === 'config/fin' : true));
  const name = `financas-antes-de-zerar-${today()}.json`; await saveFile(name, JSON.stringify({ app: 'my-life-planner', version: 1, date: today(), part: 'financas', docs })); return name;
}

/* Pode parar no meio e ser repetido: o que já saiu é pulado. */
async function wipe(say) {
  say('Desligando os bancos…'); await B.dropKey(); // sem a chave, nenhum aparelho traz mais nada; se falhar, nada foi apagado
  if (!await store.flush() && store.pending()) throw { code: 'internet' };
  const docs = []; for (const c of ['banks', 'baccs', ...COLS.filter(c => c !== 'banks' && c !== 'baccs')]) for (const { id, ...v } of store.list(c)) { const p = `${c}/${id}`, to = BLANK(p) ? {} : { gone: true }; if (JSON.stringify(v) !== JSON.stringify(to)) docs.push([p, to]); }
  say('Apagando…'); for (let n = 0; n < docs.length; n += 200) { await again(() => store.bulk(docs.slice(n, n + 200))); say(`Apagando ${Math.min(n + 200, docs.length)} de ${docs.length}…`); }
  for (const g of linked()) store.edit('goals/' + g.id, { save: '' });
  await again(() => store.bulk([['config/bancos', {}], ['config/fin', { wiz: true, step: 0, done: false, zero: Date.now() }]])); await store.flush();
  try { localStorage.removeItem('mlp-pagou-com'); } catch {}
}
async function again(fn) { for (let t = 0; ; t++) { try { return await fn(); } catch (e) { if (t > 2) throw e; await new Promise(r => setTimeout(r, 800 * 2 ** t)); } } }

export function zeroForm() {
  const l = summary(), g = linked().length, bank = B.on();
  show(`<div class="edit" id="zf">${head('Começar do zero')}<p><b>Vai ser apagado, em todos os seus aparelhos:</b></p><ul class="zlist">${l.map(x => `<li>${x}</li>`).join('') || '<li>as escolhas feitas em Finanças</li>'}</ul>
<p><b>Continua como está:</b> hábitos, tarefas, calendário, listas, diário e todo o resto do planner. As decorações, cores e letras de Finanças também.</p>${g ? `<p>${g === 1 ? `A meta “${esc(linked()[0].t)}” continua em Metas, mas perde o valor guardado` : `${g} metas continuam em Metas, mas perdem o valor guardado`}. Depois é só escolher de novo onde o dinheiro fica.</p>` : ''}
<p>Antes, o planner baixa um arquivo com tudo o que está em Finanças hoje. Se você se arrepender, dá para trazer de volta em Ajustes, na tela Conta.</p><p id="fmsg" role="alert"></p><div class="row between foot"><button type="button" data-close>Cancelar</button><button type="button" class="main" id="zgo">Baixar o backup</button></div></div>`, () => {
    const b = $('zgo'), m = $('fmsg'), box = $('zf'), hold = e => e.preventDefault();
    b.onclick = async () => {
      b.disabled = true; m.textContent = 'Preparando o backup…'; let name;
      try { name = await backup(); } catch (e) { b.disabled = false; m.textContent = `${e?.code === 'declined' ? 'O backup não foi salvo.' : 'Não consegui baixar o backup agora. Confira a internet.'} Nada foi apagado.`; return; }
      if (!box.isConnected) return; box.querySelector('h2').textContent = 'Última confirmação';
      [...box.children].slice(1).forEach(e => e.remove());
      box.insertAdjacentHTML('beforeend', `<p>O backup se chama <b class="zname">${esc(name)}</b>. Confira se ele está nos seus downloads ou no lugar onde você salvou.</p><label class="row chk"><input type="checkbox" id="zok"><span>Já guardei o backup</span></label><p id="fmsg" role="alert"></p><div class="row between foot"><button type="button" data-close id="zno">Cancelar</button><button type="button" class="main" id="zdo" disabled>Apagar tudo de Finanças</button></div>`);
      const go = $('zdo'), msg = $('fmsg'), ok = $('zok'); ok.focus(); ok.onchange = () => { go.disabled = !ok.checked; };
      go.onclick = async () => {
        const dlg = $('dlg'), lock = on => { go.disabled = ok.disabled = $('zno').disabled = on; box.querySelector('.sq').disabled = on; dlg[on ? 'addEventListener' : 'removeEventListener']('cancel', hold); }; lock(true); let begun = false;
        try { await wipe(s => { msg.textContent = s; begun = s !== 'Desligando os bancos…'; }); } catch (e) { lock(false); msg.textContent = `${B.say(e)}${begun ? ' Uma parte já foi apagada. Toque de novo para terminar.' : ' Nada foi apagado.'}`; return; }
        lock(false); scrollTo(0, 0); if (bank) return passport(); // troca o conteúdo sem fechar: o evento de fechar apagaria a janela nova
        close(); toast('Pronto. Finanças está vazia e esperando por você.');
      };
    };
  });
}
/* só ela pode cancelar a autorização dada ao banco */
function passport() {
  show(`<div class="edit">${head('Finanças está vazia')}<p>Os bancos foram desligados e a chave deles foi apagada do planner.</p><p><b>Falta uma coisa que só você pode fazer:</b> cancelar a autorização que deu à Pluggy. Enquanto ela existir, a Pluggy ainda pode receber os seus dados, mesmo sem o planner.</p><p>No aplicativo de cada banco, procure por <b>Open Finance</b> e cancele o compartilhamento com a Pluggy. Você também pode olhar as suas conexões no <a href="${PASS}" target="_blank" rel="noopener">Pluggy Passport</a>.</p><div class="row between foot"><span></span><button type="button" class="main" data-close autofocus>Entendi, preencher agora</button></div></div>`);
}
