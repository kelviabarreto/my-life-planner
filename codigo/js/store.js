import * as banco from './banco.js';
import * as idb from './idb.js';
/* Única parte do aplicativo que conversa com o banco de dados.
   - cache: o que as telas mostram (dados do servidor + mudanças ainda não salvas)
   - dirty: mudanças que ainda não foram confirmadas; ficam também neste aparelho até salvar
   Cada registro é um documento "colecao/id". edit() mistura campos do primeiro nível. */
const cache = new Map(), server = new Map(), dirty = new Map(), busy = new Set(), subs = new Map(), listeners = new Set();
let KEY = 'mlp-pendente';
let db = null, dead = false, timer = 0, wait = 800, onStatus = () => {};

export const get = path => cache.get(path);
export const list = col => [...cache].filter(([p]) => p.startsWith(col + '/')).map(([p, v]) => ({ id: p.slice(col.length + 1), ...v }));
export const onChange = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = paths => listeners.forEach(fn => { try { fn(paths); } catch (e) { reportError(e); } }); // uma área com erro não impede as outras de saber da mudança
export const touch = () => emit([]); // redesenha a tela sem mudar dados

function status() { onStatus(refuse ? 'read' : dead ? 'off' : !db ? 'open' : dirty.size || busy.size ? (wait > 800 ? 'retry' : 'saving') : 'saved'); }
// O que falta salvar fica no aparelho. Se não couber na memória rápida, vai para o IndexedDB.
let big = false;
function keep() {
  const all = [...busyData, ...[...dirty].map(([p, v]) => [p, { ...busyData.get(p), ...v }])];
  try { all.length ? localStorage.setItem(KEY, JSON.stringify([...new Map(all)])) : localStorage.removeItem(KEY); if (big) { big = false; idb.del(KEY).catch(() => {}); } }
  catch { big = true; idb.put([[KEY, [...new Map(all)]]]).then(() => localStorage.removeItem(KEY), () => {}); }
}
function remix(path) {
  const s = server.get(path), d = dirty.get(path);
  if (s || d) cache.set(path, { ...s, ...busyData.get(path), ...d }); else cache.delete(path);
}
const busyData = new Map();

/* Só leitura (js/acesso.js): nada novo é gravado. O que já esperava para salvar continua guardado neste aparelho e vai quando o acesso voltar. */
let refuse = null; export const readonly = fn => { refuse = fn; }; export const frozen = () => !!refuse;
export function edit(path, patch) {
  if (refuse) { refuse(); return emit([path]); }
  dirty.set(path, { ...dirty.get(path), ...patch });
  remix(path); keep(); status(); emit([path]); plan(600);
}
function plan(ms) { clearTimeout(timer); timer = setTimeout(flush, ms); }

export async function flush() {
  if (!db || dead || refuse) return !dirty.size;
  clearTimeout(timer);
  const all = [...dirty].filter(([p]) => !busy.has(p));
  await Promise.all(all.map(([p, patch]) => write(p, patch)));
  return !dirty.size;
}
async function write(path, patch) {
  dirty.delete(path); busy.add(path); busyData.set(path, patch); status();
  try {
    await db.doc(path).update(patch);
    server.set(path, { ...server.get(path), ...patch }); wait = 800;
  } catch (e) {
    dirty.set(path, { ...patch, ...dirty.get(path) }); // devolve para a fila e tenta de novo
    wait = Math.min(wait * 2, 30000);
  }
  busy.delete(path); busyData.delete(path); remix(path); keep(); status();
  if (dirty.size && !dead) plan(wait);
}

/* Acompanha uma coleção (ou parte dela). Chamar de novo com o mesmo nome e outro filtro troca a assinatura. */
export function follow(name, col, filter = q => q, id = '') {
  if (!db) return;
  const old = subs.get(name); if (old?.id === id && old) return; old?.stop();
  const sub = { id, seen: new Set(), stop: () => {} }; subs.set(name, sub);
  return new Promise(ready => {
    sub.stop = filter(db.collection(col)).onSnapshot(snap => {
      const now = new Set(), changed = [];
      for (const d of snap.docs) { const p = col + '/' + d.id; now.add(p); if (server.get(p) !== d.data()) { server.set(p, d.data()); remix(p); changed.push(p); } }
      if (!snap.metadata.fromCache) for (const p of sub.seen) if (!now.has(p)) { server.delete(p); remix(p); changed.push(p); }
      sub.seen = now;
      if (changed.length) emit(changed);
      if (!snap.metadata.fromCache) ready(true);
    });
  });
}

export async function open(uid, statusFn) {
  onStatus = statusFn; KEY = 'mlp-pendente:' + uid; db = banco.connect(uid);
  let old = []; try { old = JSON.parse(localStorage.getItem(KEY)) || await idb.get(KEY) || []; } catch {}
  for (const [p, v] of old) { dirty.set(p, { ...v, ...dirty.get(p) }); remix(p); }
  if (dirty.size) plan(500);
  status();
}
export const pending = () => dirty.size + busy.size;

/* Backup */
export const COLLECTIONS = ['config', 'themes', 'days', 'weeks', 'months', 'years', 'events', 'tasks', 'lists', 'items', 'pages', 'ink', 'habits', 'marks', 'decor', 'boards', 'folders', 'goals', 'subjects', 'topics', 'sessions', 'health', 'cares', 'workouts', 'gyms', 'moves', 'bills', 'cards', 'accounts', 'saves', 'budgets', 'fcats', 'banks', 'baccs', 'btx', 'brules'];
export async function readAll(cols = COLLECTIONS) {
  if (!db || !(await flush()) && !refuse) throw new Error('Ainda há mudanças sem salvar. Confira a internet e tente de novo.');
  const docs = {};
  for (const c of cols) {
    const s = await db.collection(c).get();
    for (const d of s.docs) docs[c + '/' + d.id] = d.data();
    if (refuse) for (const [p, v] of dirty) if (p.startsWith(c + '/')) docs[p] = { ...docs[p], ...v };
  }
  return docs;
}
export async function writeAll(docs, progress) {
  if (refuse) throw new Error('Seu acesso terminou. Para restaurar um backup, renove o acesso.');
  if (!db || dead) throw new Error('Sem conexão.');
  if (!(await flush())) throw new Error('Ainda há mudanças sem salvar.');
  const all = Object.entries(docs); let n = 0;
  while (n < all.length) {
    const part = all.slice(n, n + 20);
    for (let t = 0; ; t++) { try { await db.restore(part); break; } catch (e) { if (t > 3) throw e; await new Promise(r => setTimeout(r, 1000 * 2 ** t)); } }
    n += part.length; progress(n, all.length);
  }
  await banco.refresh();
}
/* Muitos registros de uma vez (o que vem do banco). Substitui o registro inteiro; pode repetir sem duplicar. */
export async function bulk(docs) {
  if (!db || dead) throw new Error('Sem conexão.'); const all = [...new Map(docs)]; // um registro repetido na mesma remessa é recusado pelo banco
  for (let n = 0; n < all.length; n += 50) { const part = all.slice(n, n + 50); await db.restore(part); for (const [p, v] of part) { server.set(p, v); remix(p); } }
  if (all.length) { emit(all.map(([p]) => p)); await banco.refresh(); }
}
addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
addEventListener('pagehide', () => flush());
addEventListener('online', () => plan(0));
