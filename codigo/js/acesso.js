/* Acesso ligado à compra, só na edição de clientes (CLIENTES em config.js). Quem protege de verdade é o banco (clientes-venda.sql); aqui a pessoa só entende o que está acontecendo.
   meu_acesso() responde: 'sim'; 'nunca' (criou a conta e ainda não comprou); 'fim' (já usou e o acesso acabou: lê e baixa tudo, mas não grava).
   Sem internet, ou se o banco não responder, vale a última resposta deste aparelho. Sem nenhuma, deixa entrar: o banco continua recusando o que não pode. */
import { $, toast } from './util.js';
import * as banco from './banco.js';
import * as store from './store.js';
import { SITE, CONTATO } from './config.js';

const KEY = 'mlp-acesso:', OK = ['sim', 'nunca', 'fim'];
let timer = 0, now = 'sim', told = 0;
const last = id => { try { const v = localStorage.getItem(KEY + id); return OK.includes(v) ? v : ''; } catch { return ''; } };
async function ask(id) { // '' quando não deu para saber
  const r = await Promise.race([banco.access().catch(() => ''), new Promise(ok => setTimeout(ok, 7000, ''))]); if (!OK.includes(r)) return '';
  try { localStorage.setItem(KEY + id, r); } catch {} return r;
}
const mailto = m => `mailto:${CONTATO}?subject=${encodeURIComponent('Comprei com outro e-mail')}&body=${encodeURIComponent(`Oi! A minha conta no planner usa o e-mail ${m}.\n\nComprei com este e-mail: \n`)}`;

/* Espera até a pessoa poder entrar. Quem já tinha acesso entra na hora, e a conferência acontece por trás. */
export async function gate(u) {
  const old = last(u.id); now = old === 'sim' ? 'sim' : await ask(u.id) || old || 'sim'; if (now === 'nunca') await wall(u);
  if (now === 'fim') store.readonly(refuse);
  const again = async () => { const r = await ask(u.id); if (r && r !== now && (await store.flush() || !store.pending() || r !== 'sim')) location.reload(); };
  if (old === 'sim') again(); document.addEventListener('visibilitychange', () => { if (!document.hidden) again(); });
}
function wall(u) {
  return new Promise(go => {
    $('login').hidden = false; $('app').hidden = true; $('lform').hidden = true; if ($('cform')) $('cform').hidden = true;
    $('lform').insertAdjacentHTML('afterend', `<form id="aform"><h1>Falta só a compra</h1><p>Sua conta está pronta. Ainda não encontrei uma compra com o e-mail <b id="amail" style="overflow-wrap:anywhere"></b>.</p>
<a class="btn main" id="abuy" target="_blank" rel="noopener">Quero o meu planner</a><button type="button" id="ahave">Já comprei, conferir agora</button><p id="amsg" role="status"></p>
<div class="row"><a class="btn quiet" id="aother">Comprei com outro e-mail</a><button type="button" class="quiet" id="aout">Sair desta conta</button></div></form>`);
    $('amail').textContent = u.email || ''; $('abuy').href = SITE; $('aother').href = mailto(u.email || '');
    const look = async said => {
      if (said) { $('ahave').disabled = true; $('amsg').textContent = 'Conferindo…'; }
      const r = await ask(u.id); if (!$('aform')) return; $('ahave').disabled = false;
      if (r === 'sim' || r === 'fim') { clearInterval(timer); document.removeEventListener('visibilitychange', back); now = r; $('aform').remove(); $('lform').hidden = false; $('login').hidden = true; $('app').hidden = false; if (r === 'sim') toast('Compra encontrada. Boas-vindas ao seu planner!'); return go(); }
      if (said) $('amsg').textContent = r ? 'Ainda não apareceu. O acesso abre quando a Hotmart confirma o pagamento. Veja se o e-mail da compra é o mesmo desta conta.' : 'Não consegui conferir agora. Veja a internet e tente de novo.';
    };
    const back = () => { if (!document.hidden) look(); };
    $('ahave').onclick = () => look(true); $('aout').onclick = async () => { await banco.logout(); location.reload(); };
    document.addEventListener('visibilitychange', back); timer = setInterval(() => { if (!document.hidden) look(); }, 30000); $('ahave').focus({ preventScroll: true });
  });
}
/* Só leitura */
function refuse() { if (!navigator.userActivation?.isActive || Date.now() - told < 4000) return; told = Date.now(); toast('Seu acesso terminou. Dá para ver e baixar tudo, mas não para mudar.'); }
export function begin() {
  if (now !== 'fim' || $('afim')) return;
  $('notice').insertAdjacentHTML('afterend', '<div id="afim" class="warn" style="margin:0 0 20px"><p><b>Seu acesso terminou.</b> O que você escreveu continua guardado. Você pode ver e baixar tudo, e volta a escrever quando renovar.</p><div class="row" style="margin-top:12px"><a class="btn main" id="afgo" target="_blank" rel="noopener">Renovar o acesso</a><a class="btn" href="#ajustes">Baixar uma cópia</a></div></div>');
  $('afgo').href = SITE;
}
