/* Avisos com o planner fechado na web, só na edição de clientes. O aparelho calcula os próximos lembretes (upcoming, em lembretes.js) e entrega a lista ao banco;
   um relógio do Supabase manda cada um na hora (clientes/avisos). A lista vale para a conta: qualquer aparelho aberto atualiza, e todos os que permitiram recebem.
   O Diário e o bem-estar nunca entram: só compromissos, tarefas, hábitos e contas que têm lembrete. */
import { $, toast } from './util.js';
import * as banco from './banco.js';
import { apple, installed, samsung, samsungGuide, draw as raise } from './instalar.js';
const ON = 'mlp-avisos', HIDE = 'mlp-avisos-discreto', NO = 'mlp-avisos-nao';
const ls = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { return null; } };
const can = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
let info = null, asked = 0, sent = '', timer = 0, make = () => [], extra = null, fault = '', live = false;
const rpc = async (fn, args) => { const { data, error } = await banco.sb.rpc('avisos_' + fn, args); if (error) throw error; return data; };
async function check(force) { if (info && !force && Date.now() - asked < 300000) return info; try { info = await rpc('estado'); asked = Date.now(); } catch (e) { if (/PGRST202|42883/.test(e?.code)) info = { chave: '', aparelhos: 0 }; } return info; }
const bytes = s => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
const text = b => btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const within = (p, ms, step) => Promise.race([p, new Promise((_, no) => setTimeout(no, ms, new Error(step)))]); // há navegador que nunca responde
const worker = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(no, 10000, new Error('sem service worker')))]);

/* push: ligado; askpush: dá para ligar; apple: iPhone sem instalar; negado: bloqueado no navegador; '': este aparelho ou o banco não oferece */
export async function state() {
  if (!can()) return apple && !installed() ? 'apple' : ''; if (Notification.permission === 'denied') return 'negado';
  if (ls(ON) && Notification.permission === 'granted') return 'push'; const i = await check(); return i?.chave ? 'askpush' : '';
}
export const offers = () => can() && Notification.permission !== 'denied' && !ls(ON) && (!info || !!info.chave); // sem espera: o iPhone só aceita o pedido logo depois do toque
async function subscribe() {
  const i = await check(), w = await worker(), key = bytes(i?.chave || ''); if (key.length !== 65) throw new Error('chave'); let s = await within(w.pushManager.getSubscription(), 6000, 'consulta').catch(() => null);
  if (s && s.options?.applicationServerKey && text(s.options.applicationServerKey) !== i.chave) { await s.unsubscribe(); s = null; }
  s ??= await within(w.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }), 25000, 'sem resposta do navegador').catch(e => { throw Object.assign(e, { step: 'navegador' }); });
  await rpc('ligar', { p_endereco: s.endpoint, p_p256dh: text(s.getKey('p256dh')), p_auth: text(s.getKey('auth')), p_discreto: !!ls(HIDE) });
}
const chrome = samsung ? ' Se continuar, use o planner pelo Chrome.' : '';
function why(e) { // diz o que travou, para a pessoa (e quem ajuda) saber o que fazer
  if (!e && samsung && installed()) return 'O navegador da Samsung não deixou o planner pedir a permissão. Instale o planner pelo Chrome para receber os avisos.';
  if (!e) return Notification.permission === 'denied' ? 'O navegador está bloqueando os avisos deste site. Libere nas configurações do navegador ou do aparelho, em Notificações, e tente de novo.' + chrome
    : 'A permissão não foi dada. Se o pedido não apareceu, veja nas configurações do navegador se os sites podem pedir para enviar notificações.' + chrome;
  const code = [e.step || 'planner', (typeof e.code === 'string' && e.code) || (e.name !== 'Error' && e.name), e.message].filter(Boolean).join(': ').slice(0, 160);
  return (e.step ? 'Este navegador não conseguiu ligar os avisos.' + (chrome || ' Confira a internet e tente de novo.') : 'Não consegui ligar os avisos agora. Confira a internet e tente de novo.') + ` (Detalhe: ${code})`;
}
export async function turnOn() { // precisa vir de um toque: a permissão é pedida antes de qualquer espera
  fault = ''; // no navegador da Samsung, o pedido pode nunca responder
  const ask = Notification.requestPermission(), given = await (samsung ? within(ask, 20000, 'sem resposta').catch(() => '') : ask);
  if (given !== 'granted') { fault = why(); if (samsung) samsungGuide(); return state(); }
  try { await subscribe(); ls(ON, '1'); await check(true); sent = ''; await sync(); } catch (e) { fault = why(e); if (samsung) samsungGuide(); }
  card(); return state();
}
export async function turnOff() {
  ls(ON, null); sent = ''; let s = null; try { s = await (await worker()).pushManager.getSubscription(); } catch {}
  if (s) { await rpc('desligar', { p_endereco: s.endpoint }).catch(() => {}); await s.unsubscribe().catch(() => {}); } await check(true); card();
}
export const hidden = () => !!ls(HIDE);
export async function hide(on) { ls(HIDE, on ? '1' : null); try { await subscribe(); fault = ''; } catch { ls(HIDE, on ? null : '1'); fault = 'Não consegui mudar agora. Confira a internet e tente de novo.'; } return hidden(); }
export const problem = () => fault;

export async function sync() {
  clearTimeout(timer); if (!live || !navigator.onLine) return; const i = await check(); if (!i?.aparelhos) return;
  if (extra && extra.at < Date.now()) extra = null;
  const list = [...(extra ? [extra] : []), ...make()].slice(0, 200).map(n => ({ q: n.at, c: n.key.slice(0, 200), t: n.title, b: n.body })), h = JSON.stringify(list); if (h === sent) return;
  try { await rpc('agendar', { p_lista: list }); sent = h; } catch { timer = setTimeout(sync, 60000); }
}
export const later = () => { clearTimeout(timer); timer = setTimeout(sync, 1500); };
export async function test() {
  extra = { at: Date.now() + 45000, key: 'teste|' + Date.now(), title: 'Aviso de teste', body: 'Funcionou com o planner fechado.' }; sent = ''; await sync();
  return sent ? 'Marquei um aviso de teste. Feche o planner e espere: ele chega em até 2 minutos.' : 'Não consegui marcar o aviso. Confira a internet e tente de novo.';
}

/* Convite no Início, só para quem tem lembrete marcado e ainda não escolheu. O de instalar vem primeiro. */
async function card() {
  const e = $('acard'); if (!e) return; const want = live && !ls(NO) && !ls(ON) && make().length > 0 && await state() === 'askpush'; e.dataset.on = want ? '1' : ''; raise();
}
export async function begin(list) {
  make = list; live = true;
  $('icard').insertAdjacentHTML('afterend', '<div id="acard" class="warn" hidden><p><b>Você tem lembretes marcados.</b> Permita os avisos para recebê-los mesmo com o planner fechado.</p><div class="row"><button type="button" class="main" id="acgo">Permitir avisos</button><button type="button" id="acno">Agora não</button></div></div>');
  $('acgo').onclick = async () => { const s = await turnOn(); toast(s === 'push' ? 'Pronto. Os lembretes chegam mesmo com o planner fechado.' : Notification.permission === 'granted' ? 'Não consegui ligar os avisos. Em Ajustes, na tela Conta, toque em Testar aviso para ver o motivo.' : 'Os avisos ficaram desligados. Você pode mudar em Ajustes, na tela Conta.'); if (s !== 'push' && Notification.permission !== 'granted') { ls(NO, '1'); card(); } };
  $('acno').onclick = () => { ls(NO, '1'); card(); toast('Quando quiser, ligue em Ajustes, na tela Conta.'); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) sync(); else { check(); later(); } }); addEventListener('online', later);
  if (ls(ON)) { if (can() && Notification.permission === 'granted') subscribe().then(() => check(true)).then(sync, () => later()); else ls(ON, null); } else later(); // o navegador pode ter trocado o endereço do aparelho
  card();
}
export const changed = () => { later(); card(); };
