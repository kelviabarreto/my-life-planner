/* Senha do Diário: opcional, de 4 números, só para esta parte. Fica em config/diario: {pin: {h, s, n} | null, tip: aviso dispensado}, igual em todos os aparelhos.
   É uma tranca de tela, para quem pega o aparelho da pessoa. Os textos não são criptografados por ela: não prometer mais que isso.
   Com a senha ligada, o que é do Diário só aparece depois dela: o Diário, a gratidão e o humor na página do dia, o humor na evolução, a busca e o backup.
   Tranca sozinho ao sair dessas telas, depois de 5 minutos sem mexer, com o planner 1 minuto em segundo plano e ao abrir o planner de novo. */
import * as store from './store.js';
export const DOC = 'config/diario', SIZE = 4, FREE = ['diario', 'bem', 'calendario']; // nessas áreas, a senha dada uma vez continua valendo
const IDLE = 300000, AWAY = 60000, ERR = 'mlp-diario-erros', TRIES = 5;
const cfg = () => store.get(DOC) || {};
let open = false, seen = 0, left = 0;
export const on = () => !!cfg().pin;
export const locked = () => on() && !open;
export const tip = () => !on() && !cfg().tip;
export const noTip = () => store.edit(DOC, { tip: true });
export function unlock() { open = true; seen = Date.now(); store.touch(); }
export function lock(quiet) { if (!open) return; open = false; if (on() && !quiet) { store.touch(); onLock(); } }
let onLock = () => {}; export const whenLocked = fn => { onLock = fn; };

const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function hash(pin, s, n) { const e = new TextEncoder(), k = await crypto.subtle.importKey('raw', e.encode(pin), 'PBKDF2', false, ['deriveBits']); return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: e.encode(s), iterations: n }, k, 256)); }
export const valid = p => new RegExp(`^\\d{${SIZE}}$`).test(p);
export async function set(pin) { const s = hex(crypto.getRandomValues(new Uint8Array(16))), n = 150000; store.edit(DOC, { pin: { h: await hash(pin, s, n), s, n }, tip: true }); forgive(); }
export const off = () => { store.edit(DOC, { pin: null, tip: true }); forgive(); };

/* Depois de 5 erros seguidos, espera 30 segundos, e o dobro a cada novo erro, até 15 minutos. */
const errs = () => { try { return JSON.parse(localStorage.getItem(ERR)) || { n: 0, until: 0 }; } catch { return { n: 0, until: 0 }; } };
const forgive = () => { try { localStorage.removeItem(ERR); } catch {} };
export const wait = () => Math.max(0, Math.ceil((errs().until - Date.now()) / 1000));
export async function check(pin) {
  const p = cfg().pin; if (!p) return true; if (wait()) return false;
  if (await hash(pin, p.s, p.n) === p.h) { forgive(); return true; }
  const n = errs().n + 1; try { localStorage.setItem(ERR, JSON.stringify({ n, until: n >= TRIES ? Date.now() + Math.min(900, 30 * 2 ** (n - TRIES)) * 1000 : 0 })); } catch {}
  return false;
}

const stale = () => open && (Date.now() - seen > IDLE || (document.hidden && left && Date.now() - left > AWAY));
const used = () => { if (stale()) lock(); else seen = Date.now(); };
for (const t of ['pointerdown', 'keydown', 'input', 'wheel', 'touchmove']) addEventListener(t, used, { capture: true, passive: true });
setInterval(() => stale() && lock(), 5000);
document.addEventListener('visibilitychange', () => { if (document.hidden) left = Date.now(); else { if (open && left && Date.now() - left > AWAY || stale()) lock(); left = 0; } });
