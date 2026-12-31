// Conta: trocar senha e sair. Backup: baixa tudo em um arquivo e restaura a partir dele.
import { $, esc, today, date, MONTHS } from '../util.js';
import * as store from '../store.js';
import { prefs, setPrefs } from '../theme.js';
import * as banco from '../banco.js';
import { saveFile } from '../platform.js';
import * as lembretes from '../lembretes.js';
import { close } from '../formularios.js';
import { heading } from '../ui.js';
import * as T from '../tranca.js';
import * as senha from '../form-tranca.js';
import * as fotos from '../fotos.js';
import * as instalar from '../instalar.js';
import { CLIENTES } from '../config.js';
const APP = 'my-life-planner', OK = new RegExp(`^(${store.COLLECTIONS.join('|')})/[\\w.~:@+-]{1,150}$`);
let root = null, file = null, album = null;
function next() { // próximos lembretes, para conferir se existe algum marcado
  const e = $('remnext'); if (!e) return; const n = lembretes.nextOnes(), p = lembretes.problem();
  e.innerHTML = (n.length ? '<b>Próximos lembretes</b>' + n.map(x => { const d = new Date(x.at); return `<p>${esc(x.title)}: ${d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}, ${d.toTimeString().slice(0, 5)}</p>`; }).join('') : '<p>Nenhum lembrete marcado. Ao criar um compromisso, tarefa ou hábito, escolha uma opção no campo Lembrete.</p>') + (p && $('remmsg')?.textContent !== p ? `<p>${lembretes.web ? '' : 'O Android não aceitou os lembretes: '}${esc(p)}</p>` : '');
}
const br = s => { const d = date(s); return `${d.getDate()} de ${MONTHS[d.getMonth()]} de ${d.getFullYear()}`; };
export function mount(el) {
  root = el; file = null;
  el.innerHTML = `${heading('Conta e backup')}<p class="mute" style="margin-top:8px;max-width:62ch">O planner já salva tudo sozinho na sua conta. O backup é uma cópia extra, em um arquivo seu.</p>
<section><h2>Baixar uma cópia</h2><p id="last" style="margin:6px 0 14px"></p><label class="row" style="margin-bottom:14px;flex-wrap:nowrap"><input type="checkbox" id="withp" checked><span>Incluir as fotos na cópia <span class="mute" id="pcount"></span></span></label><button type="button" class="main" id="save">Baixar backup</button><p id="smsg" role="status" style="margin-top:10px"></p></section>
<section><h2>Restaurar</h2><p style="margin:6px 0 14px;max-width:62ch">Escolha um arquivo de backup. O que estiver nele substitui a versão atual dos mesmos registros. O que foi criado depois continua aqui.</p><label class="btn" style="display:inline-block">Escolher arquivo<input type="file" id="file" accept=".json,application/json" style="display:block;margin-top:6px"></label>
<div id="conf" class="warn" hidden><p id="what"></p><div class="row" style="margin-top:12px"><button type="button" class="main" id="go">Restaurar agora</button><button type="button" id="no">Cancelar</button></div></div><p id="rmsg" role="status" style="margin-top:10px"></p></section>
<section id="psec" hidden><h2>Fotos</h2><p id="pwait" style="margin:6px 0 14px;max-width:62ch"></p><button type="button" id="pgo">Tentar enviar agora</button></section>
<section><h2>Lembretes neste aparelho</h2><p id="rem" style="margin:6px 0 14px;max-width:62ch"></p><div class="row"><button type="button" class="main" id="remgo" hidden>Permitir avisos</button><button type="button" id="remtest">Testar aviso</button><button type="button" id="remex" hidden>Avisar no horário exato</button>${lembretes.web ? '<button type="button" id="remoff" hidden>Desligar neste aparelho</button></div><label class="row" id="remx" style="margin-top:14px;flex-wrap:nowrap" hidden><input type="checkbox" id="remhide"><span>Esconder o assunto nos avisos deste aparelho</span></label><div>' : ''}</div><p id="remmsg" role="status" style="margin-top:12px;max-width:62ch"></p><div id="remnext" style="margin-top:12px"></div></section>
<section><h2>Sua conta</h2><p id="mail" style="margin:6px 0 14px;overflow-wrap:anywhere"></p><form id="pw" class="fields"><label>Nova senha<input type="password" id="pw1" autocomplete="new-password" minlength="8"></label><label>Repita a senha<input type="password" id="pw2" autocomplete="new-password"></label><div style="align-self:end"><button>Trocar senha</button></div></form><p id="pmsg" role="status" style="margin:10px 0 18px"></p><button type="button" id="out">Sair deste aparelho</button><p class="mute" style="margin-top:16px">Versão ${window.telas?.versao || 1} do planner</p></section>
<section id="dsec"><h2>Senha do Diário</h2><p id="dst" style="margin:6px 0 14px;max-width:62ch"></p><div class="row"><button type="button" class="main" id="dnew">Criar senha</button><button type="button" id="dchg">Trocar senha</button><button type="button" id="doff">Desligar senha</button></div></section>${CLIENTES ? instalar.section : ''}`; if (CLIENTES) instalar.draw();
  $('dnew').onclick = () => senha.create(); $('dchg').onclick = senha.change; $('doff').onclick = senha.remove;
  banco.user().then(u => { if ($('mail')) $('mail').textContent = 'Você entrou com ' + (u?.email || '') + '.'; });
  const say = s => { if (!$('rem')) return; $('rem').textContent = { on: 'Ativados. O aparelho avisa mesmo com o planner fechado. O Android pode atrasar o aviso alguns minutos.', ask: 'Para receber avisos com o planner fechado, permita as notificações.', old: 'Neste aplicativo, os lembretes aparecem só com o planner aberto. Para receber avisos com ele fechado, instale a versão nova do aplicativo.', web: CLIENTES ? 'Os lembretes aparecem enquanto o planner estiver aberto.' : 'Ativados. No computador, os avisos aparecem enquanto o planner estiver aberto.', askweb: CLIENTES ? 'Os lembretes aparecem dentro do planner, enquanto ele estiver aberto. No computador, permita para vê-los também fora da janela.' : 'No computador, os avisos aparecem enquanto o planner estiver aberto. Permita para vê-los também fora da janela.', push: 'Ativados. O aviso chega mesmo com o planner fechado, em até 1 ou 2 minutos da hora marcada. O aparelho precisa de internet. Abra o planner pelo menos uma vez por mês para renovar a lista.', askpush: 'Permita os avisos para receber os lembretes mesmo com o planner fechado.', apple: 'No iPhone e no iPad, os avisos funcionam com o planner instalado. Instale no fim desta tela, abra pelo ícone novo e volte aqui para permitir.', negado: 'Os avisos estão bloqueados para este site. Libere nas configurações do navegador ou do aparelho, em Notificações, e abra o planner de novo.', open: 'Os lembretes aparecem dentro do planner, enquanto ele estiver aberto.' }[s]; $('remgo').hidden = !s.startsWith('ask'); if (lembretes.web) { $('remx').hidden = $('remoff').hidden = s !== 'push'; $('remhide').checked = lembretes.web.hidden(); } lembretes.exactState().then(x => { if ($('remex')) $('remex').hidden = s !== 'on' || x !== 'denied'; }); next(); };
  lembretes.state().then(say); $('remgo').onclick = async () => { $('remmsg').textContent = ''; const s = await lembretes.allow(); if (!$('remmsg')) return; if (lembretes.web) $('remmsg').textContent = lembretes.problem() || (s === 'push' ? 'Pronto. Agora toque em Testar aviso.' : ''); say(s); };
  $('remtest').onclick = async () => { $('remmsg').textContent = 'Enviando…'; const t = await lembretes.test(); if ($('remmsg')) { $('remmsg').textContent = t; lembretes.state().then(say); } };
  $('remex').onclick = async () => { const x = await lembretes.askExact(); if ($('remmsg')) { $('remmsg').textContent = x === 'granted' ? 'Pronto. Os avisos vão chegar no horário exato.' : 'A permissão não foi dada. Os avisos continuam, mas podem atrasar.'; lembretes.state().then(say); } };
  if (lembretes.web) { $('remoff').onclick = async () => { await lembretes.web.turnOff(); lembretes.state().then(say); }; $('remhide').onchange = async () => { $('remhide').checked = await lembretes.web.hide($('remhide').checked); next(); }; }
  $('pw').onsubmit = password; $('out').onclick = out;
  $('save').onclick = () => T.on() ? senha.ask('O backup leva o que está escrito no Diário. Escreva a senha para baixar.', () => { close(); save(); }) : save(); $('file').onchange = read; $('go').onclick = restore; $('no').onclick = clear; $('pgo').onclick = () => fotos.flush(); refresh();
}
export function refresh() { if (!root?.isConnected || !$('last')) return; next(); photos(); const p = T.on(); $('dnew').hidden = p; $('dchg').hidden = $('doff').hidden = !p; $('dst').textContent = p ? 'Ligada. O Diário pede a senha ao abrir e depois de 5 minutos sem uso. A gratidão, o humor e a busca também ficam protegidos.' : 'Desligada. Se quiser, coloque uma senha de 4 números só para o Diário.'; const l = prefs().backup; $('last').textContent = l ? 'Último backup: ' + br(l) + '.' : 'Você ainda não fez nenhum backup.'; }
const names = docs => [...new Set(Object.entries(docs).flatMap(([p, v]) => v.gone ? [] : p.startsWith('decor/') && v.k === 'f' ? [v.n] : p.startsWith('goals/') ? [v.img] : p.startsWith('days/') ? v.photos || [] : []).filter(n => n && fotos.OK.test(n)))]; // decorações, metas e diário
function photos() {
  if (!$('psec')) return; const n = fotos.pending(), k = names(Object.fromEntries(['decor', 'goals', 'days'].flatMap(c => store.list(c).map(o => [c + '/' + o.id, o])))).length;
  $('pcount').textContent = k ? `(${k} ${k === 1 ? 'foto' : 'fotos'}, o arquivo fica maior)` : '(nenhuma por enquanto)'; $('psec').hidden = !n;
  $('pwait').textContent = `${n} ${n === 1 ? 'foto está guardada só neste aparelho e ainda não foi enviada' : 'fotos estão guardadas só neste aparelho e ainda não foram enviadas'} para a conta. ${fotos.problem()} O envio continua sozinho.`;
}
fotos.onChange(photos);
function clear() { file = album = null; $('file').value = ''; $('conf').hidden = true; }
async function save() {
  const b = $('save'), m = $('smsg'); b.disabled = true; m.textContent = 'Preparando…';
  try {
    const docs = await store.readAll(); delete docs[T.DOC]; // a senha do Diário não vai no arquivo, e restaurar não mexe nela
    const pics = $('withp').checked ? await fotos.pack(names(docs), (i, t) => { m.textContent = `Juntando a foto ${i} de ${t}…`; }) : null;
    await saveFile(`my-life-planner-${today()}.json`, JSON.stringify({ app: APP, version: 1, date: today(), docs, ...(pics && { photos: pics.out }) }));
    setPrefs({ backup: today() }); m.textContent = 'Backup pronto. Guarde o arquivo em um lugar seguro.' + (pics?.lost ? ` ${pics.lost === 1 ? 'Uma foto não pôde ser baixada e ficou' : pics.lost + ' fotos não puderam ser baixadas e ficaram'} de fora.` : '');
  } catch (e) { m.textContent = e.code === 'declined' ? 'O download foi cancelado.' : e.code ? 'Não consegui baixar agora. Tente de novo em instantes.' : e.message; }
  b.disabled = false;
}
async function read() {
  const f = $('file').files[0], m = $('rmsg'); m.textContent = ''; $('conf').hidden = true; if (!f) return;
  try {
    const j = JSON.parse(await f.text()), docs = Object.entries(j.docs || {});
    if (j.app !== APP || j.version !== 1 || !docs.length || !docs.every(([p, v]) => OK.test(p) && v && typeof v === 'object' && !Array.isArray(v))) throw 0;
    file = j.docs; delete file[T.DOC]; album = j.photos && typeof j.photos === 'object' ? j.photos : null; const n = c => docs.filter(([p]) => p.startsWith(c + '/')).length;
    $('what').textContent = `Backup${/^\d{4}-\d\d-\d\d$/.test(j.date) ? ' de ' + br(j.date) : ''}: ${n('days')} dias, ${n('events')} compromissos, ${n('tasks')} tarefas, ${n('items')} itens de listas, ${n('pages')} folhas, ${n('goals')} metas, ${n('boards')} quadros, ${n('moves')} lançamentos de Finanças e ${album ? Object.keys(album).length : 0} fotos.`; if (j.part === 'financas') $('what').textContent = `Backup só de Finanças${/^\d{4}-\d\d-\d\d$/.test(j.date) ? ' de ' + br(j.date) : ''}: ${n('moves')} lançamentos, ${n('bills')} contas e entradas fixas, ${n('cards')} cartões e ${n('saves')} lugares com dinheiro guardado. A ligação com os bancos não volta.`; $('conf').hidden = false;
  } catch { file = null; m.textContent = 'Este arquivo não é um backup do My Life Planner, ou está incompleto. Nada foi alterado.'; }
}
async function restore() {
  if (!file) return; $('go').disabled = true; const m = $('rmsg');
  try { await store.writeAll(file, (n, t) => { m.textContent = `Restaurando ${n} de ${t}…`; }); if (album) await fotos.unpack(album, (n, t) => { m.textContent = `Devolvendo a foto ${n} de ${t}…`; }); m.textContent = 'Tudo restaurado.'; clear(); }
  catch { m.textContent = 'A restauração parou no meio. Confira a internet e toque em Restaurar de novo: ela recomeça sem duplicar nada.'; }
  $('go').disabled = false;
}
async function password(e) {
  e.preventDefault(); const a = $('pw1').value, m = $('pmsg');
  if (a.length < 8) return m.textContent = 'Use pelo menos 8 caracteres.'; if (a !== $('pw2').value) return m.textContent = 'As duas senhas estão diferentes.';
  m.textContent = 'Trocando…';
  try { await banco.changePassword(a); $('pw').reset(); m.textContent = 'Senha trocada. Anote em um lugar seguro.'; }
  catch (x) { m.textContent = x.code === 'same_password' ? 'A nova senha é igual à atual.' : x.code === 'weak_password' ? 'Senha fraca. Misture letras e números.' : x.code === 'reauthentication_needed' ? 'Saia, entre de novo e tente outra vez.' : 'Não consegui trocar agora. Confira a internet.'; }
}
let sure = false;
async function out() {
  if ((store.pending() && !(await store.flush()) || fotos.pending() && !(await fotos.flush())) && !sure) { sure = true; $('pmsg').textContent = 'Há mudanças ou fotos que ainda não foram salvas na conta. Conecte à internet antes de sair, ou toque em Sair de novo para sair assim mesmo.'; return; }
  if (lembretes.web) await lembretes.web.turnOff().catch(() => {}); await banco.logout(); location.hash = ''; location.reload();
}
