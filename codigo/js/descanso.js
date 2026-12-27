/* Descanso entre as séries: barra que vale em todas as áreas. Guarda a hora do fim, então continua certo com o planner fechado.
   Fica só neste aparelho. S = {end: hora do fim, len: segundos, next: o que vem depois, rung: já tocou} */
import { $ } from './util.js';
import { cfg } from './academia.js';
import { audio, beep } from './cronometro.js';
import * as lembretes from './lembretes.js';
const KEY = 'mlp-descanso', GONE = 10 * 60000; let S = null;
const load = () => { try { S = JSON.parse(localStorage.getItem(KEY)); } catch { S = null; } };
const put = (s, alert = true) => { S = s; try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch {} if (alert) lembretes.restAlert(s && !s.rung ? { at: s.end, title: 'Descanso acabou', body: s.next } : null); draw(); };
export function start(sec, next) { audio(); put(sec > 0 ? { end: Date.now() + sec * 1000, len: sec, next, rung: false } : null); }
export const stop = () => { if (S) put(null); };
const add = n => { if (!S) return; const end = Math.max(Date.now(), S.end) + n * 1000; end <= Date.now() ? stop() : put({ ...S, end, len: Math.max(S.len + n, 1), rung: false }); };
const clock = ms => { const n = Math.ceil(ms / 1000); return (n / 60 | 0) + ':' + String(n % 60).padStart(2, '0'); };
function tick() {
  if (!S) return; const now = Date.now(); if (now - S.end > GONE) return put(null);
  if (now >= S.end && !S.rung) { const late = now - S.end > 5000; put({ ...S, rung: true }, false); if (!late && cfg().sound) beep(); if (document.hidden) lembretes.notifyWeb('Descanso acabou', S.next); }
  draw();
}
function draw() {
  const b = $('rest'), on = !!S; b.hidden = !on; document.body.classList.toggle('resting', on); if (!on) return;
  const left = S.end - Date.now(), over = left <= 0; b.classList.toggle('over', over);
  $('rclock').textContent = over ? 'Vamos!' : clock(left); $('rnext').textContent = (over ? `Passou ${clock(-left)}. Agora: ` : 'Depois: ') + S.next; $('rbar').style.width = Math.min(100, Math.max(0, left / S.len / 10)) + '%';
  $('rskip').textContent = over ? 'Fechar' : 'Pular'; b.querySelector('[data-r="-15"]').disabled = over;
}
export function begin() {
  load(); $('rest').onclick = e => { const v = e.target.closest('[data-r]')?.dataset.r; if (v === '0') stop(); else if (v) { audio(); add(+v); } };
  tick(); setInterval(tick, 500); addEventListener('storage', e => { if (e.key === KEY) { load(); draw(); } }); document.addEventListener('visibilitychange', () => !document.hidden && tick());
}
