/* Cronômetro de estudos: vale em todas as áreas e continua contando com o planner fechado, porque guarda a hora em que começou.
   O estado fica neste aparelho. O tempo estudado vai para sessions (ver estudos.js) quando termina.
   S = {id, mode: livre|tempo|pomodoro, sub, topic, phase: foco|pausa|espera, first: início da fase, since: contando desde (0 = parado), acc: ms já contados, len: ms da fase (0 = sem fim), n: focos completos}
   A sessão automática tem um nome fixo (id-n), então duas janelas abertas não registram em dobro. */
import { $, esc, iso, toast, uid } from './util.js';
import * as E from './estudos.js';
import * as lembretes from './lembretes.js';
import { show, close, head, opts } from './formularios.js';
const KEY = 'mlp-estudo', MIN = 60000;
let S = null, sound = null, onTick = () => {};
const load = () => { try { S = JSON.parse(localStorage.getItem(KEY)); } catch { S = null; } };
load(); addEventListener('storage', e => { if (e.key === KEY) { load(); draw(); } });
export const state = () => S;
export const setTick = fn => { onTick = fn; };
const put = s => { S = s; try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch {} alerts(); draw(); };
export const elapsed = (now = Date.now()) => !S ? 0 : S.acc + (S.since ? Math.max(0, now - S.since) : 0);
export const shown = () => { const e = elapsed(), n = Math.max(0, S.len ? Math.ceil((S.len - e) / 1000) : Math.floor(e / 1000)), h = n / 3600 | 0, p = x => String(x).padStart(2, '0'); return (h ? h + ':' + p(n % 3600 / 60 | 0) : String(n / 60 | 0)) + ':' + p(n % 60); };

export function start(mode, sub, topic = '') {
  audio(); const c = E.cfg(), now = Date.now();
  put({ id: 'c' + uid(), mode, sub, topic, phase: 'foco', first: now, since: now, acc: 0, len: mode === 'livre' ? 0 : (mode === 'tempo' ? c.count : c.focus) * MIN, n: 0 });
}
export function pause() { if (S?.since) put({ ...S, acc: elapsed(), since: 0 }); }
export function resume() { if (!S || S.since) return; audio(); const now = Date.now(); put(S.phase === 'espera' ? { ...S, phase: 'foco', first: now, since: now, acc: 0, len: E.cfg().focus * MIN } : { ...S, since: now }); }
export function skipRest() { if (S?.phase === 'pausa') { S = { ...S, phase: 'espera' }; resume(); } }
export function update(p) { if (S) put({ ...S, ...p }); }

function complete(end) { // a contagem regressiva chegou ao fim em "end"
  const c = E.cfg(), late = Date.now() - end > MIN;
  if (S.phase === 'pausa') { put({ ...S, phase: 'espera', since: 0, acc: 0, len: c.focus * MIN }); if (!late) ring('A pausa acabou. Vamos para mais um foco?'); return; }
  const n = S.n + 1, s = S, habit = E.addSession({ sub: s.sub, topic: s.topic, date: iso(new Date(s.first)), at: s.first, sec: Math.round(s.len / 1000), mode: s.mode }, `${s.id}-${n}`), text = `${E.len(Math.round(s.len / MIN))} de ${E.nameOf(s.sub)} ${late ? 'foram registrados' : 'feitos'}.${habit ? ` Hábito marcado: ${habit}.` : ''}`;
  if (s.mode === 'pomodoro') put({ ...s, n, phase: 'pausa', first: end, since: end, acc: 0, len: (n % c.every ? c.rest : c.long) * MIN }); else put(null);
  late ? toast(text) : ring(text + (s.mode === 'pomodoro' ? ' Hora da pausa.' : ''));
}
function tick() {
  for (let i = 0; i < 3 && S?.since && S.len && elapsed() >= S.len; i++) complete(Date.now() - (elapsed() - S.len));
  draw();
}
/* Só começa a conferir depois que os dados abriram. */
export function begin() { tick(); setInterval(tick, 1000); addEventListener('hashchange', draw); document.addEventListener('visibilitychange', () => !document.hidden && tick()); }

/* avisos */
export function audio() { try { sound ||= new (window.AudioContext || window.webkitAudioContext)(); if (sound.state === 'suspended') sound.resume(); } catch {} }
function ring(text) {
  toast(text); if (!E.cfg().sound) return; beep();
  if (document.hidden) lembretes.notifyWeb('Estudos', text);
}
export function beep() {
  navigator.vibrate?.([200, 120, 200]);
  if (sound?.state === 'running') [0, .28, .56].forEach((t, i) => { const o = sound.createOscillator(), g = sound.createGain(), at = sound.currentTime + t; o.frequency.value = [660, 780, 990][i]; g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(.25, at + .02); g.gain.exponentialRampToValueAtTime(.0001, at + .26); o.connect(g).connect(sound.destination); o.start(at); o.stop(at + .28); });
}
function alerts() { // no aplicativo Android, deixa marcado o aviso do fim, para tocar com o planner fechado
  const list = []; if (S?.since && S.len) {
    const end = S.since + S.len - S.acc, c = E.cfg(); list.push({ at: end, title: S.phase === 'pausa' ? 'A pausa acabou' : 'Tempo completo', body: S.phase === 'pausa' ? 'Vamos para mais um foco?' : `${E.nameOf(S.sub)}: ${S.mode === 'pomodoro' ? 'hora da pausa.' : 'muito bem!'}` });
    if (S.mode === 'pomodoro' && S.phase === 'foco') list.push({ at: end + ((S.n + 1) % c.every ? c.rest : c.long) * MIN, title: 'A pausa acabou', body: 'Vamos para mais um foco?' });
  }
  lembretes.studyAlerts(list);
}

/* Terminar: confere o tempo antes de guardar */
export function finish() {
  if (!S) return; const s = S;
  if (s.phase !== 'foco') { put(null); return toast(s.n ? `Estudo encerrado, com ${s.n} ${s.n === 1 ? 'foco completo' : 'focos completos'}.` : 'Estudo encerrado.'); }
  pause(); const ms = elapsed(); if (ms < MIN) { put(null); return toast('Menos de 1 minuto. Não registrei este tempo.', () => put({ ...s, acc: ms, since: 0 })); }
  sessionForm(null, { sub: s.sub, topic: s.topic, date: iso(new Date(s.first)), at: s.first, sec: Math.round(ms / 1000), mode: s.mode }, () => put(null), () => { put(null); toast('Tempo descartado.', () => put({ ...s, acc: ms, since: 0 })); });
}
/* Janela de um tempo estudado: serve para terminar o cronômetro, registrar à mão e corrigir. */
export function sessionForm(id, preset, saved, drop) {
  const x = id ? E.sessions().find(s => s.id === id) : preset; if (!x) return; const min = x.sec ? Math.max(1, Math.round(x.sec / 60)) : '', subs = E.subjects(), names = Object.fromEntries([...(x.sub && !subs.some(s => s.id === x.sub) ? [[x.sub, esc(E.nameOf(x.sub))]] : []), ...subs.map(s => [s.id, esc(s.name)])]);
  show(`<form class="edit" novalidate>${head(id ? 'Editar tempo de estudo' : drop ? 'Terminar estudo' : 'Registrar tempo de estudo')}${min > 240 && drop ? `<p class="warn" style="margin:0">O cronômetro ficou ligado por ${E.len(min)}. Ajuste para o tempo que você estudou de verdade.</p>` : ''}
<label>Matéria<select name="sub">${opts(names, x.sub)}</select></label><label>Conteúdo (opcional)<select name="topic"></select></label><label class="row chk" id="tdl" style="margin:0"><input type="checkbox" name="td">Concluí este conteúdo</label>
<div class="two"><label>Minutos estudados<input type="number" name="min" min="1" max="1440" inputmode="numeric" value="${min}" ${drop ? '' : 'autofocus'}></label><label>Data<input type="date" name="date" value="${x.date}"></label></div>
<label>O que você estudou (opcional)<input data-l="estudo-nota" name="note" maxlength="300" autocomplete="off" value="${esc(x.note)}"></label><p id="fmsg" role="alert"></p><div class="row between foot"><div>${id ? '<button type="button" id="del">Excluir</button>' : drop ? '<button type="button" id="del">Descartar</button>' : ''}</div><button class="main">Salvar</button></div></form>`, () => {
    const f = $('dlg').querySelector('form'), look = () => { $('tdl').hidden = !f.topic.value || !!E.topics(f.sub.value).find(t => t.id === f.topic.value)?.done; }, fill = v => { f.topic.innerHTML = opts({ '': 'Nenhum', ...Object.fromEntries(E.topics(f.sub.value).filter(t => !t.done || t.id === v).map(t => [t.id, esc(t.t)])) }, v); look(); };
    fill(x.topic); f.sub.onchange = () => fill(''); f.topic.onchange = look;
    f.onsubmit = e => {
      e.preventDefault(); const n = Math.round(+f.min.value), no = (m, el) => { $('fmsg').textContent = m; el.focus(); }; if (!f.sub.value) return no('Cadastre uma matéria primeiro.', f.sub); if (!(n > 0 && n <= 1440)) return no('Informe os minutos, de 1 a 1440.', f.min); if (!f.date.value) return no('Escolha a data.', f.date); if (f.date.value > iso(new Date())) return no('Esta data ainda não chegou.', f.date);
      const td = f.td.checked && !$('tdl').hidden && f.topic.value, o = { sub: f.sub.value, topic: f.topic.value, date: f.date.value, note: f.note.value.trim(), at: x.at || Date.now(), mode: x.mode || 'mao', sec: n === min ? x.sec : n * 60 };
      close(); saved?.(); const h = E.addSession(o, id || uid()); if (td) E.toggleTopic(td); toast(`${E.len(n)} de ${E.nameOf(o.sub)} ${id ? 'salvos' : 'registrados'}.${h ? ` Hábito marcado: ${h}.` : ''}`);
    };
    if ($('del')) $('del').onclick = () => { close(); if (!id) return drop(); E.remove(id); toast('Tempo excluído.', () => E.remove(id, false)); };
  });
}

/* etiqueta flutuante nas outras áreas */
function draw() {
  const p = $('run'), off = !S || /^#estudos(\/hoje)?$/.test(location.hash); p.hidden = off;
  if (!off) p.textContent = S.phase === 'espera' ? 'Pausa encerrada' : `${S.phase === 'pausa' ? 'Pausa' : E.nameOf(S.sub)} ${shown()}${S.since ? '' : ', parado'}`;
  onTick();
}
