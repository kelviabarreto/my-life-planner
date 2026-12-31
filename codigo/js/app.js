/* Ponto de entrada: abre os dados, monta a navegação e troca de área.
   Para criar uma área nova: um arquivo em js/areas com mount(el) e refresh(paths), route(resto) se tiver páginas internas, uma linha em AREAS e o nome em registry.js. As abas que juntam duas áreas também ficam em registry.js. */
import { $, icon, MONTHS, today, guard } from './util.js';
import * as store from './store.js';
import * as banco from './banco.js';
import { APK, APK_LINK, CLIENTES } from './config.js';
import * as entrada from './entrada.js';
import * as acesso from './acesso.js';
import * as instalar from './instalar.js';
import { native } from './platform.js';
import { NAMES, tabs, tabOf, areasOf, tabName, tabIcon, opens, used } from './registry.js';
import * as theme from './theme.js';
import * as letras from './letras.js';
import * as icone from './icone.js';
import * as inicio from './areas/inicio.js';
import * as calendario from './areas/calendario.js';
import * as habitos from './areas/habitos.js';
import * as tarefas from './areas/tarefas.js';
import * as metas from './areas/metas.js';
import * as financas from './areas/financas.js';
import * as estudos from './areas/estudos.js';
import * as diario from './areas/diario.js';
import * as academia from './areas/academia.js';
import * as bem from './areas/bem.js';
import * as cronometro from './cronometro.js';
import * as descanso from './descanso.js';
import * as listas from './areas/listas.js';
import * as quadros from './areas/quadros.js';
import * as fotos from './fotos.js';
import * as caneta from './areas/caneta.js';
import * as personalizar from './areas/personalizar.js';
import * as ajustes from './areas/ajustes.js';
import { mural } from './mural.js';
import { calm } from './ui.js';
import { addMenu, searchBox, close } from './formularios.js';
import * as tranca from './tranca.js';
import * as lembretes from './lembretes.js';
import * as trato from './trato.js';
import './relogio.js';

const AREAS = { inicio, habitos, calendario, tarefas, metas, financas, estudos, diario, academia, bem, listas, quadros, caneta, personalizar, ajustes };
const TEXT = { open: 'Abrindo…', saving: 'Salvando…', saved: 'Tudo salvo', retry: 'Sem conexão. Tentando salvar…', off: 'Sem conexão', read: 'Só leitura' };
let area = null, ready = false, deco = null, dpage = '';

function nav() {
  // No computador aparecem todas; no tablet e no celular, quatro e o botão Mais. No celular, o Adicionar (#plus) é o último da barra, depois do Mais.
  const all = tabs(), now = tabOf(area), link = t => `<a href="#${opens(t)}" ${t === now ? 'aria-current="page"' : ''}>${icon(tabIcon(t))}<span>${tabName(t)}</span></a>`;
  const html = all.slice(0, 4).map(link).join('') + `<button type="button" id="more" class="${all.indexOf(now) > 3 ? 'cur' : ''}" aria-expanded="false" aria-controls="extra">${icon('mais')}<span>Mais</span></button><div id="extra">${all.slice(4).map(link).join('')}</div>` + `<button type="button" id="plus" aria-label="Adicionar">${icon('plus')}</button>`;
  if ($('nav').dataset.h !== html) { $('nav').dataset.h = html; $('nav').innerHTML = html; }
}
/* Aba com duas áreas: dois botões no topo trocam a tela. Some dentro de uma lista, meta ou quadro aberto, que já tem o "Voltar" (css). */
function pair() {
  const l = areasOf(tabOf(area)), d = $('duo'), k = l.join(); d.hidden = l.length < 2; if (d.hidden) return;
  if (d.dataset.k !== k) { d.dataset.k = k; d.setAttribute('aria-label', 'Telas de ' + tabName(tabOf(area))); d.innerHTML = l.map(a => `<a href="#${a}">${icon(a)}<span>${NAMES[a]}</span></a>`).join(''); }
  [...d.children].forEach((e, i) => l[i] === area ? e.setAttribute('aria-current', 'page') : e.removeAttribute('aria-current'));
}
/* Decorar nas áreas que não têm uma camada própria (Início, Calendário, folhas da caneta e quadros têm a sua). Uma decoração por área; cada lista, meta, matéria e dia do diário tem a sua (page() da área). Blocos com data-anc também seguram peças. Uma parte que cresceu marca com data-base o pedaço antigo, para as peças não saírem do lugar. */
function adorn() {
  const v = $('view'), h = v.querySelector('[data-decorar]')?.parentNode, id = decodeURIComponent(location.hash.slice(1)).split('/')[1], p = !h ? '' : area === 'listas' && v.querySelector('#lname') ? 'listas/' + id : AREAS[area].page?.() || area;
  if (p === dpage) { deco?.edit(false); return deco?.sync(); } deco?.destroy(); deco = null; dpage = p; if (!p) return;
  deco = mural($('main'), { page: p, bar: b => $('view').before(b), ink: () => theme.current().colors.title, anchors: () => { const w = $('view'); return [['topo', w.querySelector('[data-decorar]')?.parentNode], ['corpo', w.querySelector('#out:not(button),#hout,#li,#ls,#bl'), { end: true }], ...[...w.querySelectorAll('[data-anc]')].map(e => [e.dataset.anc, e]), ...(['personalizar', 'ajustes'].includes(area) ? [...w.querySelectorAll('section')].map((s, i) => ['s' + i, s.querySelector(':scope>[data-base]') || s]) : [])]; } });
}
document.addEventListener('click', e => { if (e.target.closest('[data-decorar]')) deco?.edit(true); });
/* Cada área abre por si: se uma falhar, aparece este aviso no lugar dela e o resto do planner continua funcionando. */
let broken = false;
function safe(fn) {
  try { fn(); broken = false; return true; } catch (e) {
    reportError(e); broken = true; const v = $('view'); if (!v) return false; v.innerHTML = '<div class="hcard hnext"><h2>Esta parte não abriu</h2><p>As outras áreas continuam funcionando e nada do que você escreveu foi perdido.</p><div class="row"><button type="button" class="main" id="vagain">Tentar de novo</button></div></div>';
    $('vagain').onclick = () => location.reload(); return false;
  }
}
function show() {
  if (!ready) return;
  const [h, ...rest] = decodeURIComponent(location.hash.slice(1)).split('/'), a = h in AREAS ? h : opens(tabs()[0]), moved = a !== area; menu(false); close(); if (!tranca.FREE.includes(a)) tranca.lock(true);
  if (moved) {
    guard(() => AREAS[area]?.leave?.()); area = a;
    const v = document.createElement('div'); v.id = 'view'; $('view').replaceWith(v);
    used(a); pair(); if (!safe(() => AREAS[a].mount(v))) area = null;
  }
  if (area && !safe(() => AREAS[a].route?.(h === a ? rest.join('/') : ''))) area = null; area ??= a; guard(adorn); if (moved || a !== 'tarefas') scrollTo(0, 0); if (CLIENTES) instalar.at(a);
  $('tabs').style.visibility = a === 'inicio' || a === 'calendario' ? '' : 'hidden'; nav();
  if (a === 'calendario') document.querySelectorAll('#tabs button').forEach((b, i) => b.setAttribute('aria-pressed', i === calendario.month())); else if (a === 'inicio') inicio.refresh();
}
$('tabs').innerHTML = MONTHS.map((m, i) => `<button type="button" data-m="${i}" aria-label="${m}">${m.slice(0, 3)}</button>`).join('');
$('tabs').onclick = e => { const m = e.target.dataset.m; if (m) (area === 'calendario' ? calendario : inicio).goMonth(+m); };
const menu = on => { $('nav').classList.toggle('open', on); $('more')?.setAttribute('aria-expanded', on); };
document.addEventListener('click', e => menu(!!e.target.closest('#more') && !$('nav').classList.contains('open')));
/* Adicionar e Buscar: valem em todas as áreas. Ctrl+K abre a busca. */
$('add').innerHTML = icon('plus') + '<span>Adicionar</span>'; $('find').innerHTML = icon('busca') + '<span>Buscar</span>'; $('add').setAttribute('aria-label', 'Adicionar'); $('find').setAttribute('aria-label', 'Buscar');
const picked = () => (area === 'calendario' ? calendario : area === 'inicio' ? inicio : null)?.selected() || today();
$('add').onclick = () => ready && addMenu(picked()); $('nav').addEventListener('click', e => { if (ready && e.target.closest('#plus')) addMenu(picked()); }); $('find').onclick = () => ready && searchBox();
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && ready) { e.preventDefault(); searchBox(); } });

/* entrada */
const enter = on => { $('login').hidden = !on; $('app').hidden = on; theme.bars(); };
function askLogin(msg = '') {
  enter(true); $('lmsg').textContent = msg;
  $('lform').onsubmit = async e => {
    e.preventDefault(); const mail = $('lmail').value.trim(), pass = $('lpass').value, b = $('lgo');
    if (!mail || !pass) return $('lmsg').textContent = 'Preencha o e-mail e a senha.';
    b.disabled = true; $('lmsg').textContent = 'Entrando…';
    try { const u = await banco.login(mail, pass, $('lkeep').checked); $('lpass').value = ''; $('lmsg').textContent = ''; await start(u); }
    catch (x) { if (CLIENTES && x.code === 'email_not_confirmed') { await entrada.confirm(mail, pass); $('lpass').value = ''; } else $('lmsg').textContent = x.code === 'invalid_credentials' ? 'E-mail ou senha não conferem.' : x.code === 'email_not_confirmed' ? 'Este login ainda não foi confirmado no painel do Supabase.' : x.status === 429 ? 'Muitas tentativas. Espere alguns minutos.' : 'Não consegui entrar. Confira a internet e tente de novo.'; }
    b.disabled = false;
  };
}
$('leye').onclick = () => { const p = $('lpass'), on = p.type === 'password'; p.type = on ? 'text' : 'password'; $('leye').textContent = on ? 'Esconder' : 'Mostrar'; };

const NOTE = { setup: CLIENTES ? 'O planner está em manutenção. O que você escrever fica guardado neste aparelho e é salvo assim que ele voltar.' : 'Falta configurar o banco: rode o arquivo 01-configurar.sql no Supabase. O que você escrever fica guardado neste aparelho até lá.', login: 'Seu login venceu. Saia e entre de novo em Ajustes, na tela Conta. Nada do que você escreveu se perde.', unavailable: '' };
// trancou sozinho: a busca e a janela Letra e cor podem estar mostrando um trecho do Diário
tranca.whenLocked(() => { if ($('q')) close(); if ($('ltr')?.open) $('ltr').close(); });
let late = []; const redraw = () => { const l = late; late = []; if (broken) return; guard(() => AREAS[area].refresh?.(l)); guard(() => deco?.sync()); };
async function start(u) {
  if (CLIENTES) await acesso.gate(u); enter(false); theme.paintLast(); let notice = '';
  banco.setFault(e => { const t = e ? NOTE[e.code] ?? '' : ''; if (ready && t !== notice) { notice = t; $('notice').hidden = !t; $('notice').textContent = t; } if (!ready && e) { $('notice').hidden = false; $('notice').textContent = t || 'Sem internet. Na primeira vez neste aparelho, o planner precisa dela para buscar seus dados. Vou continuar tentando.'; } });
  await store.open(u.id, s => { $('status').textContent = TEXT[s]; }); fotos.begin(u.id);
  await Promise.all([store.follow('config', 'config'), store.follow('themes', 'themes'), inicio.follow(), ...['weeks', 'months', 'years', 'events', 'tasks', 'lists', 'items', 'pages', 'habits', 'marks', 'decor', 'boards', 'folders', 'goals', 'subjects', 'topics', 'sessions', 'health', 'cares', 'workouts', 'gyms', 'moves', 'bills', 'cards', 'accounts', 'saves', 'budgets', 'fcats', 'banks', 'baccs', 'btx', 'brules'].map(c => store.follow(c, c))]);
  $('notice').hidden = true; ready = true; theme.paint(); letras.paint(); icone.apply(); show(); news(); if (CLIENTES) acesso.begin(); [lembretes, cronometro, descanso].forEach(x => guard(x.begin)); trato.ask();
  store.onChange(paths => {
    if (paths.some(p => /^(config|themes)\//.test(p))) { theme.paint(); letras.paint(); icone.apply(); nav(); }
    late.push(...paths); calm(redraw);
  });
}
/* Telas novas chegam sozinhas (ver carregador.js). Só uma mudança na parte Android pede outro APK. */
let fresh = false, left = 0;
async function reload() { if (await store.flush() || !store.pending()) location.reload(); }
window.telas?.quandoNova(() => { fresh = true; news(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) left = Date.now();
  else if (fresh && ready && Date.now() - left > 300000 && !$('dlg').open && area !== 'personalizar') reload(); // depois de um tempo fora
});
function news() {
  if (!ready) return; const apk = native && APK > (window.telas?.apk || 0) && APK_LINK;
  $('news').hidden = !fresh && !apk;
  $('newst').textContent = fresh ? 'O planner tem novidades.' : 'O aplicativo precisa ser instalado de novo para usar as novidades.';
  $('newsgo').hidden = !fresh; $('newsgo').onclick = reload; $('newsapk').hidden = fresh || !apk; if (apk) $('newsapk').href = APK_LINK;
}
addEventListener('hashchange', show);
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => ready && theme.paint());
new MutationObserver(() => ready && theme.paint()).observe(document.documentElement, { attributeFilter: ['data-theme'] });
let day = today(); setInterval(() => { if (day !== today()) { const old = day; day = today(); inicio.newDay(old); AREAS[area]?.refresh?.([]); } }, 15000);
banco.sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && ready) location.reload(); });
const who = await banco.user();
if (CLIENTES) { entrada.begin(start); instalar.begin(); }
who ? start(who) : askLogin();
window.telas?.pronto();
