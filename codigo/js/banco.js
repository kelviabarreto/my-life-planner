/* Banco de dados no Supabase, com a interface que js/store.js usa (doc/collection/onSnapshot).
   Tudo fica na tabela "registros": uma linha por documento, só do dono (ver 01-configurar.sql).
   O aparelho guarda uma cópia. Primeiro mostra a cópia, depois busca só o que mudou.
   As folhas escritas à mão (ink) são pesadas, por isso só vêm quando a folha é aberta. */
import { URL_BANCO, CHAVE } from './config.js';
import * as idb from './idb.js';

const REMEMBER = 'mlp-lembrar';
const remember = () => localStorage.getItem(REMEMBER) !== 'nao';
const box = { getItem: k => sessionStorage.getItem(k) ?? localStorage.getItem(k), setItem: (k, v) => { (remember() ? localStorage : sessionStorage).setItem(k, v); (remember() ? sessionStorage : localStorage).removeItem(k); }, removeItem: k => { localStorage.removeItem(k); sessionStorage.removeItem(k); } };
export const sb = window.supabase.createClient(URL_BANCO, CHAVE, { auth: { storage: box, storageKey: 'mlp-login', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });

/* conta */
// Lê o login guardado, sem precisar de internet. Se ele foi cancelado, o Supabase avisa com SIGNED_OUT.
export async function user() { try { return JSON.parse(box.getItem('mlp-login'))?.user ?? null; } catch { return null; } }
export async function login(email, password, keep) {
  localStorage.setItem(REMEMBER, keep ? 'sim' : 'nao');
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw error; return data.user;
}
/* confere a senha da conta de quem já entrou (esqueceu a senha do Diário) */
export async function checkPassword(password) { const u = await user(), { error } = await sb.auth.signInWithPassword({ email: u?.email || '', password }); if (error) throw error; }
export async function changePassword(password) { const { error } = await sb.auth.updateUser({ password }); if (error) throw error; }
/* cadastro e recuperação de senha: só a edição de clientes usa (js/entrada.js) */
const keepLogin = () => localStorage.setItem(REMEMBER, document.getElementById('lkeep').checked ? 'sim' : 'nao');
// Devolve a pessoa se já entrou, 'existe' se o e-mail já tem conta, ou null quando falta o código.
export async function signUp(email, password) {
  keepLogin(); const { data, error } = await sb.auth.signUp({ email, password });
  if (error) { if (/^(user_already_exists|email_exists)$/.test(error.code)) return 'existe'; throw error; }
  return data.session ? data.user : data.user?.identities?.length === 0 ? 'existe' : null;
}
export async function resendCode(email) { const { error } = await sb.auth.resend({ type: 'signup', email }); if (error) throw error; }
export async function askReset(email) { const { error } = await sb.auth.resetPasswordForEmail(email); if (error) throw error; }
export async function checkCode(email, token, type) { keepLogin(); const { data, error } = await sb.auth.verifyOtp({ email, token, type }); if (error) throw error; return data.user; }
export async function access() { const { data, error } = await sb.rpc('meu_acesso'); if (error) throw error; return data; } // js/acesso.js
export async function logoutOthers() { await sb.rpc('avisos_desligar', { p_endereco: null }).then(() => {}, () => {}); await sb.auth.signOut({ scope: 'others' }).catch(() => {}); } // os avisos também param nos outros aparelhos
export async function logout() { const u = await user(); if (u) await idb.clear(u.id + '|').catch(() => {}); await sb.auth.signOut({ scope: 'local' }); }

const fault = (e, status) => ({ code: /PGRST20[25]|42P01|42883/.test(e?.code) ? 'setup' : status === 401 || /PGRST30/.test(e?.code) ? 'login' : 'unavailable', message: e?.message || '' });

/* cópia no aparelho */
let uid = '', keepCopy = true, timer = 0;
const docs = new Map(), watchers = new Set(), scopes = new Map();
const pre = () => uid + '|';
const copy = p => pre() + (p.startsWith('ink/') ? 'i/' : 'd/') + p;
const scopeOf = (c, w) => c === 'ink' ? 'ink/' + (w.find(x => x[0] === 'page')?.[2] ?? '') : '*';
const PAGE = 500;

async function pull(key) { // busca o que mudou desde a última vez
  const s = scopes.get(key); if (!s) return; if (s.busy) { s.again = true; return s.busy; }
  s.busy = (async () => {
    const since = s.since ? new Date(Date.parse(s.since) - 60000).toISOString() : null; let last = '', high = s.since;
    for (;;) {
      let q = sb.from('registros').select('caminho,dados,atualizado').order('caminho').limit(PAGE);
      q = key === '*' ? q.not('caminho', 'like', 'ink/%') : q.like('caminho', key + (key === 'ink/' ? '%' : '\\_%'));
      if (since) q = q.gte('atualizado', since); if (last) q = q.gt('caminho', last);
      const { data, error, status } = await q; if (error) throw fault(error, status);
      const news = data.filter(r => docs.get(r.caminho)?.t !== r.atualizado);
      for (const r of news) docs.set(r.caminho, { d: r.dados, t: r.atualizado });
      for (const r of data) if (!high || Date.parse(r.atualizado) > Date.parse(high)) high = r.atualizado;
      if (news.length) { tell(news.map(r => r.caminho)); if (keepCopy) await idb.put(news.map(r => [copy(r.caminho), { d: r.dados, t: r.atualizado }])).catch(() => {}); }
      if (data.length < PAGE) break; last = data[data.length - 1].caminho;
    }
    s.since = high; const first = !s.ok; s.ok = true;
    if (keepCopy) await idb.put([[pre() + 's/' + key, high || new Date(0).toISOString()]]).catch(() => {});
    if (first) tell(null, key);
  })();
  try { await s.busy; } finally { s.busy = null; if (s.again) { s.again = false; soon(); } }
}
function scope(key) { // quem chega depois espera a mesma leitura da cópia
  let s = scopes.get(key); if (!s) { s = { since: null, ok: false }; scopes.set(key, s); s.load = load(key, s); } return s.load;
}
async function load(key, s) {
  const t = keepCopy ? await idb.get(pre() + 's/' + key).catch(() => null) : null;
  if (t) { for (const [p, v] of await idb.all(key === '*' ? pre() + 'd/' : copy(key)).catch(() => [])) { const full = key === '*' ? p : key + p; if (!docs.has(full)) docs.set(full, v); } s.since = t; s.ok = true; }
}
const tell = (paths, key) => { for (const w of watchers) if (paths ? paths.some(p => p.startsWith(w.c + '/')) : w.key === key) w.run(); };
export let onFault = () => {}; export const setFault = fn => { onFault = fn; };
export async function refresh() { for (const k of [...scopes.keys()]) { try { await pull(k); onFault(null); } catch (e) { onFault(e); return; } } }
const soon = () => { clearTimeout(timer); timer = setTimeout(refresh, 250); };

const OPS = { '==': (a, b) => a === b, '>=': (a, b) => a >= b, '<=': (a, b) => a <= b };
function collection(c, w = []) {
  const key = scopeOf(c, w), pick = () => { const s = [...docs].filter(([p, v]) => p.startsWith(c + '/') && w.every(([f, o, x]) => OPS[o](v.d[f], x))).sort((a, b) => a[0] < b[0] ? -1 : 1).map(([p, v]) => ({ id: p.slice(c.length + 1), data: () => v.d })); return { docs: s, size: s.length, metadata: { fromCache: !scopes.get(key)?.ok } }; };
  return {
    where: (...x) => collection(c, [...w, x]),
    get: async () => { await scope(key); await pull(key); return pick(); },
    onSnapshot(fn, err) {
      const me = { c, key, run: () => queueMicrotask(() => watchers.has(me) && fn(pick())) }; watchers.add(me);
      scope(key).then(() => { me.run(); return pull(key); }).then(() => onFault(null), e => onFault(e));
      return () => { watchers.delete(me); if (key !== '*' && ![...watchers].some(x => x.key === key)) scopes.delete(key); };
    },
  };
}
async function send(path, patch) {
  const { data, error, status } = await sb.rpc('salvar', { p_caminho: path, p_dados: patch }); if (error) { const f = fault(error, status); onFault(f); throw f; }
  const v = { d: { ...docs.get(path)?.d, ...patch }, t: null }; docs.set(path, v); if (keepCopy) await idb.put([[copy(path), v]]).catch(() => {}); soon(); return data;
}
const doc = path => ({ update: p => send(path, p) });
async function restore(rows) { // backup: substitui o registro inteiro
  const { error, status } = await sb.from('registros').upsert(rows.map(([caminho, dados]) => ({ dono: uid, caminho, dados })), { onConflict: 'dono,caminho' }); if (error) throw fault(error, status);
}
/* bancos: funções de 03-bancos.sql. As chaves passam direto para o cofre do Supabase e nunca são guardadas no aparelho. */
export async function bank(fn, args) {
  const { data, error, status } = await sb.rpc('bancos_' + fn, args); if (!error) return data;
  throw Object.assign(new Error('banco'), { code: /PGRST202|42883/.test(error.code) ? 'falta' : /^bancos:(\w+)/.exec(error.message)?.[1] || (status === 401 || /PGRST30/.test(error.code) ? 'login' : status ? 'fora' : 'internet') });
}
/* fotos: pasta privada "imagens", cada pessoa na sua subpasta */
const pics = () => sb.storage.from('imagens');
export async function sendPhoto(name, blob) { const { error } = await pics().upload(uid + '/' + name, blob, { contentType: blob.type, upsert: true }); if (error) throw error; }
export async function getPhoto(name) { const { data, error } = await pics().download(uid + '/' + name); if (error) throw error; return data; }
export const keepsCopy = () => keepCopy;
export function connect(id) {
  uid = id; keepCopy = remember();
  sb.channel('registros').on('postgres_changes', { event: '*', schema: 'public', table: 'registros', filter: 'dono=eq.' + id }, soon).subscribe();
  addEventListener('online', soon); document.addEventListener('visibilitychange', () => { if (!document.hidden) soon(); });
  setInterval(() => { if (!document.hidden && navigator.onLine) refresh(); }, 45000);
  return { doc, collection, restore };
}
