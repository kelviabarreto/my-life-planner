/* Fotos dela. A foto é reduzida neste aparelho e enviada para a pasta privada da conta (ver banco.js).
   No banco fica só o nome do arquivo. Enquanto não chega à conta, a foto espera em <conta>|q/<nome> e o envio é repetido.
   A cópia para abrir rápido e sem internet fica em <conta>|f/<nome>. Arquivos enviados nunca são apagados: assim "Desfazer" e o backup sempre funcionam. */
import * as banco from './banco.js';
import * as idb from './idb.js';
import { uid as fresh } from './util.js';
const MAX = 1600, queue = new Map(), urls = new Map(), subs = new Set();
let me = '', timer = 0, busy = false, wait = 4000, trouble = '';
export const pending = () => queue.size;
export const problem = () => trouble;
export const onChange = fn => { subs.add(fn); return () => subs.delete(fn); };
const tell = () => subs.forEach(fn => fn());

export async function begin(id) {
  me = id; for (const [n, b] of await idb.all(me + '|q/').catch(() => [])) queue.set(n, b);
  addEventListener('online', () => { wait = 4000; flush(); }); flush();
}
const shrink = async (file, type) => {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, MAX / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; if (type === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); } g.drawImage(img, 0, 0, c.width, c.height); img.close?.();
  const blob = await new Promise(r => c.toBlob(r, type, .82)); return { blob, w: c.width, h: c.height };
};
export async function add(file) { // devolve {name, w, h}
  let r = await shrink(file, 'image/webp'); if (r.blob?.type !== 'image/webp') r = await shrink(file, 'image/jpeg'); if (!r.blob) throw new Error('foto');
  const name = fresh() + (r.blob.type === 'image/webp' ? '.webp' : '.jpg'); await hold(name, r.blob); return { name, w: r.w, h: r.h };
}
async function hold(name, blob) { queue.set(name, blob); await idb.put([[me + '|q/' + name, blob]]).catch(() => {}); tell(); flush(); }
export async function flush() {
  clearTimeout(timer); if (busy || !queue.size) return !queue.size; busy = true;
  try {
    for (const [name, blob] of [...queue]) {
      await banco.sendPhoto(name, blob); if (banco.keepsCopy()) await idb.put([[me + '|f/' + name, blob]]).catch(() => {});
      if (!urls.has(name)) urls.set(name, Promise.resolve(URL.createObjectURL(blob))); queue.delete(name); await idb.del(me + '|q/' + name).catch(() => {}); trouble = ''; wait = 4000; tell();
    }
  } catch (e) {
    const s = String(e?.statusCode || e?.status || ''), m = String(e?.message || '');
    trouble = /quota|exceeded|storage limit/i.test(m) ? 'O espaço das fotos na conta acabou.' : /bucket not found/i.test(m) ? 'A pasta de fotos não existe na conta.' : /^4/.test(s) && s !== '401' ? 'A conta recusou a foto: ' + m : navigator.onLine ? 'Não consegui enviar agora.' : 'Sem internet.';
    tell(); wait = Math.min(wait * 2, 300000); timer = setTimeout(flush, wait);
  }
  busy = false; if (queue.size && !trouble) flush(); return !queue.size;
}
export async function blob(name) {
  if (queue.has(name)) return queue.get(name);
  const kept = await idb.get(me + '|f/' + name).catch(() => null); if (kept) return kept;
  const b = await banco.getPhoto(name); if (banco.keepsCopy()) await idb.put([[me + '|f/' + name, b]]).catch(() => {}); return b;
}
// Endereço para mostrar a foto. Se ela ainda não chegou à conta, dá erro e quem chamou tenta de novo depois.
export function url(name) { if (!urls.has(name)) { const p = blob(name).then(b => URL.createObjectURL(b)); urls.set(name, p); p.catch(() => urls.delete(name)); } return urls.get(name); }

/* backup */
const read = b => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = () => no(f.error); f.readAsDataURL(b); });
export const OK = /^[a-z0-9]{8,24}\.(webp|jpg)$/;
export async function pack(names, progress) { const out = {}, lost = []; let i = 0; for (const n of names) { progress(++i, names.length); try { out[n] = await read(await blob(n)); } catch { lost.push(n); } } return { out, lost: lost.length }; }
export async function unpack(all, progress) { // devolve as fotos do backup para a conta
  const names = Object.keys(all).filter(n => OK.test(n) && /^data:image\/(webp|jpeg);base64,/.test(all[n])); let i = 0;
  for (const n of names) { progress(++i, names.length); const [h, d] = all[n].split(','), s = atob(d), a = new Uint8Array(s.length); for (let k = 0; k < s.length; k++) a[k] = s.charCodeAt(k); await hold(n, new Blob([a], { type: h.slice(5, h.indexOf(';')) })); }
  return names.length;
}
