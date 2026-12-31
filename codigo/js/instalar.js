/* Instalar o planner como aplicativo web (PWA), só na edição de clientes (CLIENTES em config.js).
   Onde o navegador deixa (Chrome e Edge), o botão abre a instalação de verdade: o convite é guardado no index.html do site, em window.mlpInstalar.
   Nos outros, mostra o passo a passo do aparelho. No iPhone nenhum site consegue abrir a instalação sozinho. */
import { $, esc, toast } from './util.js';
import { show, head } from './formularios.js';
const NO = 'mlp-instalar-nao', UA = navigator.userAgent, mac = /Macintosh/.test(UA);
export const apple = /iPhone|iPad|iPod/.test(UA) || mac && navigator.maxTouchPoints > 1; // o iPad se apresenta como Mac
const kind = () => apple ? 'iphone' : /Android/.test(UA) ? 'android' : 'pc';
const inside = () => /Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|Bytedance|; wv\)/i.test(UA); // navegador de dentro de outro aplicativo não instala
export const installed = () => navigator.standalone === true || ['standalone', 'minimal-ui', 'fullscreen', 'window-controls-overlay'].some(m => matchMedia(`(display-mode:${m})`).matches);
/* Navegador da Samsung: instala, mas o aplicativo que ele cria não consegue pedir a permissão de avisos (visto na versão 31, em 2026-12-30: a permissão fica sempre "default").
   Por isso o convite leva ao Chrome, com um toque. Sem Chrome no aparelho, abre a página dele na loja. */
export const samsung = /SamsungBrowser/.test(UA) || !!navigator.userAgentData?.brands?.some(b => /Samsung/i.test(b.brand));
const chrome = () => `intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent('https://play.google.com/store/apps/details?id=com.android.chrome')};end`;
/* Quem instala pelo menu do navegador não passa pelo nosso botão: por isso a explicação também abre sozinha, no site e no planner já instalado,
   até a pessoa escolher continuar. O navegador e o aplicativo dividem a mesma memória, então cada um tem a sua marca. */
const SEEN = () => 'mlp-samsung-' + (installed() ? 'app' : 'site');
function samsungAuto(tries = 20) {
  let skip = false; try { skip = localStorage.getItem(SEEN()) || localStorage.getItem('mlp-avisos'); } catch {}
  if (!samsung || skip) return; if ($('dlg').open) return tries && setTimeout(samsungAuto, 3000, tries - 1);
  samsungGuide(null, true);
}
export function samsungGuide(ask, auto) {
  const on = installed();
  show(`<div class="edit" id="sinst">${head(on ? 'Receber avisos no celular' : 'Instale pelo Chrome')}<p>${on ? 'Este planner foi instalado pelo navegador da Samsung, que não deixa o aplicativo pedir a permissão de avisos.' : 'Você está no navegador da Samsung. O planner instalado por ele funciona, mas não recebe os lembretes com o planner fechado.'} Pelo Chrome, os avisos funcionam.</p>
<ol class="steps">${(on ? ['Toque em <b>Abrir no Chrome</b> e entre na sua conta. Tudo o que você escreveu está lá.', 'Toque em <b>Instalar no aparelho</b> e abra pelo ícone novo.', 'Em <b>Ajustes</b>, na tela <b>Conta</b>, toque em <b>Permitir avisos</b>.', 'Remova o ícone antigo da tela.'] : ['Toque em <b>Abrir no Chrome</b>.', 'Lá, toque em <b>Instalar no aparelho</b> e entre na sua conta.', 'Em <b>Ajustes</b>, na tela <b>Conta</b>, toque em <b>Permitir avisos</b>.']).map(t => `<li>${t}</li>`).join('')}</ol>
<div class="row"><a class="btn main" id="sgo" href="${esc(chrome())}">Abrir no Chrome</a>${ask ? '<button type="button" id="shere">Instalar sem avisos</button>' : `<button type="button" id="sno" data-close>${auto ? 'Continuar por aqui, sem avisos' : 'Agora não'}</button>`}</div></div>`, () => { if (auto) $('sno').addEventListener('click', () => { try { localStorage.setItem(SEEN(), '1'); } catch {} }); if (ask) $('shere').onclick = () => { if (window.mlpInstalar) $('dlg').close(); ask(); }; });
}
let done = false, place = '', later = false;

const NAME = { android: 'Android', iphone: 'iPhone e iPad', pc: 'Computador' };
const HOW = {
  android: ['Abra este endereço no <b>Chrome</b>.', 'Toque nos <b>três pontinhos</b>, no alto da tela.', 'Toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>. O nome muda conforme o aparelho.', 'Confirme em <b>Instalar</b>. O ícone do planner aparece junto dos outros aplicativos.'],
  iphone: ['Abra este endereço no <b>Safari</b>.', 'Toque em <b>Compartilhar</b>, o quadrado com uma seta para cima. Se ele não aparecer, toque antes nos <b>três pontinhos</b>.', 'Desça a lista e toque em <b>Adicionar à Tela de Início</b>. Se ela não aparecer, toque antes em <b>Ver mais</b>.', 'Se aparecer a opção de abrir como app web, deixe ligada. Toque em <b>Adicionar</b>.', 'Abra pelo ícone novo e entre com o mesmo e-mail e a mesma senha.'],
  pc: ['Abra este endereço no <b>Chrome</b> ou no <b>Edge</b>.', 'Clique no <b>ícone de instalar</b>, no fim da barra de endereço.', 'Se ele não aparecer, abra o menu dos três pontinhos. No Chrome, vá em <b>Transmitir, salvar e compartilhar</b>. No Edge, vá em <b>Aplicativos</b>. Depois escolha a opção de instalar.', 'Confirme em <b>Instalar</b>. O planner abre em uma janela só dele.'],
};
const url = () => location.origin + location.pathname;
function guide(k = kind()) {
  const out = inside();
  show(`<div class="edit" id="inst">${head('Instalar o planner')}${out ? '<p class="warn" style="margin-top:0">Você está no navegador de outro aplicativo, que não consegue instalar. Copie o endereço e abra no navegador do seu aparelho.</p>' : ''}
<div class="seg" role="group" aria-label="Aparelho">${Object.entries(NAME).map(([a, n]) => `<button type="button" data-v="${a}" aria-pressed="${a === k}">${n}</button>`).join('')}</div>
<ol class="steps">${HOW[k].map(t => `<li>${t}</li>`).join('')}</ol>
<div class="row"><button type="button" id="icopy">Copiar o endereço</button><span class="mute" style="overflow-wrap:anywhere">${esc(url())}</span></div>
<p class="mute">O planner instalado usa a mesma conta, e as novidades chegam sozinhas quando você abre com internet.</p></div>`, () => {
    $('inst').querySelector('.seg').onclick = e => e.target.dataset.v && guide(e.target.dataset.v);
    $('icopy').onclick = async () => { try { await navigator.clipboard.writeText(url()); $('icopy').textContent = 'Endereço copiado'; } catch { $('icopy').textContent = 'Copie o endereço ao lado'; } };
  });
}
export async function install() { if (samsung) return samsungGuide(go); return go(); }
async function go() {
  const ask = window.mlpInstalar; if (!ask) return guide(); window.mlpInstalar = null; // cada convite do navegador só vale uma vez
  try { await ask.prompt(); const { outcome } = await ask.userChoice; if (outcome === 'accepted') { done = true; draw(); } } catch { guide(); }
}

/* Convite no Início, até a pessoa instalar ou tocar em Agora não. */
const refused = () => { try { return !!localStorage.getItem(NO); } catch { return false; } };
function draw() {
  if ($('icard')) $('icard').hidden = place !== 'inicio' || done || later || refused() || installed();
  if ($('acard')) $('acard').hidden = place !== 'inicio' || !$('acard').dataset.on || !$('icard').hidden; // avisos-web.js
  if ($('linst')) $('linst').hidden = done || installed();
  if ($('ist')) { const on = done || installed(); $('ist').textContent = on ? 'O planner já está instalado neste aparelho. As novidades chegam sozinhas quando você abre com internet.' : 'Coloque o planner junto dos seus aplicativos e abra direto pelo ícone, sem loja e sem procurar o endereço.'; $('igo').textContent = on ? 'Instalar em outro aparelho' : 'Instalar'; $('igo').onclick = () => on ? guide() : install(); }
}
export function at(area) { place = area; draw(); }
export const section = '<section id="isec"><h2>Instalar no aparelho</h2><p id="ist" style="margin:6px 0 14px;max-width:62ch"></p><button type="button" class="main" id="igo"></button></section>';
export function begin() {
  $('lalt').insertAdjacentHTML('afterend', '<button type="button" id="linst">Instalar no aparelho</button>'); $('linst').onclick = install;
  $('notice').insertAdjacentHTML('afterend', '<div id="icard" class="warn" hidden><p><b>Deixe o planner junto dos seus aplicativos.</b> Instale neste aparelho e abra direto pelo ícone.</p><div class="row"><button type="button" class="main" id="icgo">Instalar</button><button type="button" id="icno">Agora não</button></div></div>');
  $('icgo').onclick = install; $('icno').onclick = () => { try { localStorage.setItem(NO, '1'); } catch {} later = true; draw(); toast('Quando quiser, instale em Ajustes, na tela Conta.'); };
  addEventListener('appinstalled', () => { done = true; draw(); toast('Pronto. O planner está instalado.'); }); draw(); setTimeout(samsungAuto, 600);
}
export { draw };
