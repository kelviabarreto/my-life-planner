/* Treino por foto ou print. Quem lê a imagem é a parte Android (FotoPlugin, APK 4), no próprio aparelho; a foto não é enviada nem guardada.
   Ela devolve palavras soltas com a posição. Aqui as palavras viram linhas, as linhas viram "Leg press 4x12 80kg descanso 90s" e quem interpreta é parse() em academia.js.
   Entende tabela com títulos (Exercício, Séries, Repetições...), lista de uma linha por exercício e cartões com o nome em cima e os números embaixo. */
import { reading } from './academia.js';
const bare = t => t.normalize('NFD').replace(/\p{M}/gu, '');
const plugin = () => window.Capacitor?.Plugins?.Foto;
export const available = () => !!plugin() && (window.Capacitor.isPluginAvailable?.('Foto') ?? true);

const MAX = 2400; // lado maior: letra miúda continua legível e a imagem passa rápido para o Android
export async function read(file, names = []) { // devolve {lines, out}: linhas prontas para parse() e o que não parece exercício
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, MAX / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.max(32, Math.round(img.width * k)); c.height = Math.max(32, Math.round(img.height * k)); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, Math.round(img.width * k), Math.round(img.height * k)); img.close?.();
  const { words } = await plugin().read({ data: c.toDataURL('image/jpeg', .92).split(',')[1] }); return arrange(rows(words || []), names);
}

const mid = a => a.length ? [...a].sort((p, q) => p - q)[a.length >> 1] : 0;
export function rows(words) { // [[{t, x, X, y, h}]] de cima para baixo, endireitando a foto torta
  const l = words.filter(w => w.t?.trim() && w.p?.length === 8), long = l.filter(w => w.t.length > 2), a = mid((long.length ? long : l).map(w => Math.atan2(w.p[3] - w.p[1], w.p[2] - w.p[0]))), C = Math.cos(a), S = Math.sin(a);
  const all = l.map(w => { const X = [], Y = []; for (let i = 0; i < 8; i += 2) { X.push(w.p[i] * C + w.p[i + 1] * S); Y.push(w.p[i + 1] * C - w.p[i] * S); } return { t: w.t.trim(), x: Math.min(...X), X: Math.max(...X), y: (Math.min(...Y) + Math.max(...Y)) / 2, h: Math.max(4, Math.max(...Y) - Math.min(...Y)) }; }).sort((p, q) => p.x - q.x), out = [];
  for (const w of all) { // cada palavra entra na linha cuja última palavra está na mesma altura
    let best = null, d = 1e9; for (const r of out) { const e = r.at(-1), v = Math.abs(e.y - w.y); if (v < .5 * (e.h + w.h) / 2 && w.x > e.x + (e.X - e.x) * .4 && v < d) { d = v; best = r; } } best ? best.push(w) : out.push([w]);
  }
  return out.sort((p, q) => mid(p.map(w => w.y)) - mid(q.map(w => w.y)));
}

const KIND = [['sets', /^(series?|sets?)$/i], ['reps', /^(repetic\w*|reps?)$/i], ['kg', /^(cargas?|pesos?|\(?kg\)?)$/i], ['rest', /^(descansos?|desc|intervalos?|int|pausa)$/i], ['name', /^(exercicios?|nome|movimento)$/i], ['obs', /^(obs|observac\w*|notas?)$/i]]; // sem acento: a leitura erra os acentos
const kind = t => KIND.find(([, r]) => r.test(bare(t).replace(/[.:,;|]+$/g, '')))?.[0];
const clean = s => s.replace(/repeti[çcg][\p{L}]{1,2}es/giu, 'repetições').replace(/(?<!\p{L})s[eéèêë]rie(s?)(?!\p{L})/giu, 'série$1')
  .replace(/(\d)\s*[xX×*]\s*([\dlI|][\dlIoO|SB]*)(?!\p{L})/gu, (_, a, b) => a + 'x' + b.replace(/[lI|]/g, '1').replace(/[oO]/g, '0').replace(/S/g, '5').replace(/B/g, '8')) // letras que a leitura troca por números
  .replace(/(^|\s)B(?=\s*kg(?!\p{L}))/gu, '$18').replace(/(^|\s)\p{L}[x×]([\dlI|][\dlIoO|SB]*)(?!\p{L})/gu, (_, a, b) => a + b.replace(/[lI|]/g, '1').replace(/[oO]/g, '0').replace(/S/g, '5').replace(/B/g, '8') + ' repetições') // séries ilegíveis: a tela avisa
  .replace(/(?<=\p{Ll})\p{Lu}(?=\p{Ll})/gu, c => c.toLowerCase()).replace(/[|•·]/g, ' ').replace(/\s+/g, ' ').trim();
const near1 = (a, b) => { // uma letra trocada, a mais ou a menos; no fim da palavra não vale (sentado e sentada)
  if (Math.abs(a.length - b.length) > 1 || a.at(-1) !== b.at(-1)) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; let j = 0; while (j < Math.min(a.length, b.length) - i && a.at(-1 - j) === b.at(-1 - j)) j++; return Math.max(a.length, b.length) - i - j <= 1;
};
export function spell(text, names) { // corrige acento e uma letra errada pelas palavras dos exercícios conhecidos
  const all = new Map(names.flatMap(n => n.match(/\p{L}{5,}/gu) || []).map(w => [bare(w).toLowerCase(), w.toLowerCase()])); if (!all.size) return text;
  return text.replace(/\p{L}{5,}/gu, w => { const k = bare(w).toLowerCase(), l = all.has(k) ? [k] : k.length > 5 ? [...all.keys()].filter(x => near1(k, x)) : []; if (l.length !== 1) return w; const g = all.get(l[0]); return w === w.toUpperCase() ? g.toUpperCase() : w[0] === w[0].toUpperCase() ? g[0].toUpperCase() + g.slice(1) : g; });
}
const UNITS = /s[ée]ries?|sets?|repeti\p{L}*|reps?|cargas?|pesos?|kgs?|quilos?|descansos?|desc|intervalos?|int|pausa|min\p{L}*|seg\p{L}*|at[ée]|falha|m[áa]x\p{L}*/giu;
const detail = s => /\d/.test(s) && !/\p{L}{2}/u.test(s.replace(UNITS, ' ')); // só números e unidades: completa o exercício de cima
const words = s => /\p{L}{3}/u.test(s), has = s => { const r = reading(s); return r.found || r.ex.kg !== ''; };

function heading(row) { // colunas da tabela, se a linha for o título dela
  if (row.some(w => /\d/.test(w.t))) return null; const cols = []; let joined = false;
  for (const w of row) { const k = kind(w.t); if (k) { const last = cols.at(-1); if (joined && last?.k === 'sets' && k === 'reps') { last.k = 'plan'; last.X = w.X; } else if (last?.k === k) last.X = w.X; else cols.push({ k, x: w.x, X: w.X }); joined = false; } else if (/^([x×e/]|de)$/i.test(w.t)) joined = true; else if (/^series?[x×/]rep/i.test(bare(w.t))) cols.push({ k: 'plan', x: w.x, X: w.X }); else if (w.t.length > 3) return null; }
  return new Set(cols.map(c => c.k)).size >= 2 ? cols : null;
}
function split(row, cols) { // distribui as palavras nas colunas; null quando a linha não segue a tabela
  const num = cols.filter(c => c.k !== 'name'), first = num[0], named = cols[0].k === 'name' || cols.every(c => c.k !== 'name'), o = {};
  for (const w of row) {
    const c = (w.x + w.X) / 2, near = named && c < first.x - w.h * .6 ? { k: 'name' } : cols.filter(q => !named || q.k !== 'name').reduce((a, b) => Math.abs((b.x + b.X) / 2 - c) < Math.abs((a.x + a.X) / 2 - c) ? b : a);
    (o[near.k] ??= []).push(w.t);
  }
  for (const k in o) { o[k] = o[k].join(' '); if (k !== 'name' && k !== 'obs' && /\p{L}{3}/u.test(o[k].replace(UNITS, ' '))) return null; } return o;
}
function plan(o) { // {sets, reps, kg, rest} de uma linha da tabela, em texto
  const n = s => /\d/.test(s || ''), p = []; let r = clean(o.plan || ''); const s = clean(o.sets || ''), t = clean(o.reps || '');
  if (!r) r = /\dx/.test(s) ? s : /\dx/.test(t) ? t : n(s) && t ? `${s.match(/\d+/)[0]}x${t.replace(/\s*(repeti\p{L}*|reps?\.?)/iu, '')}` : n(s) ? `${s.match(/\d+/)[0]} séries` : n(t) ? `${t.match(/\d+(\s*(a|-|\/)\s*\d+)*/)[0]} repetições` : '';
  if (r) p.push(r); if (n(o.kg)) p.push(/kg|quilo/i.test(o.kg) ? o.kg : o.kg.replace(/(\d)(?!.*\d)/, '$1kg')); if (n(o.rest)) p.push('descanso ' + o.rest.replace(/descanso/i, '').trim()); if (o.obs) p.push('obs: ' + o.obs); return p.join(' ');
}
const SET = /^(?:s[ée]rie\s*)?(\d{1,2})[ºª.:)]?\s+(\d+(?:[.,]\d+)?)\s*kg\s*x?\s*(\d+)(?:\s*rep\p{L}*)?$/iu; // "1  20 kg x 12", uma série por linha
function join(list) { // junta as linhas de números de um exercício
  const l = list.filter(Boolean), m = l.map(s => s.match(SET)); if (l.length < 2 || m.some(x => !x)) return l.join(' ');
  const r = m.map(x => x[3]), kg = Math.max(...m.map(x => +x[2].replace(',', '.'))); return `${m.length}x${new Set(r).size > 1 ? r.join('/') : r[0]} ${String(kg).replace('.', ',')}kg`;
}
export function arrange(list, names = []) {
  const lines = [], out = []; let cols = null, name = '', nums = [];
  const flush = () => { if (name) nums.length ? lines.push(`${name} ${join(nums)}`) : out.push(name); name = ''; nums = []; };
  for (const row of list) {
    if (row.every(w => kind(w.t)) && !heading(row)) continue; // pedaço de título da tabela
    const h = heading(row); if (h) { cols = h; continue; }
    const o = cols && split(row, cols), p = o && plan(o); if (o && (p || o.name)) {
      const n = clean(o.name || '').replace(/^\d{1,2}\s*[.)ºª-]?\s+(?=\p{L})/u, ''); if (words(n) && !detail(n)) { flush(); name = n; if (p) nums.push(p); else if (has(n)) { name = ''; lines.push(n); } } else if (p && name) nums.push(p); else if (detail(n) && name) nums.push(n); continue;
    }
    const cells = []; let end = null; for (const w of row) { if (end && w.x - end.X < 1.1 * w.h) cells[cells.length - 1] += ' ' + w.t; else cells.push(w.t); end = w; }
    let s = clean(cells.join(' ')).replace(/^\d{1,2}\s+(?=\p{L}{3})(?!s[ée]rie|rep|min|seg|kg)/iu, ''); const i = cells.findIndex((c, k) => k && /^\d{1,2}$/.test(c) && /^\d{1,3}(\s*(a|-|\/)\s*\d+)*$/.test(cells[k + 1] || ''));
    if (i > 0 && words(s) && !reading(s).found && +cells[i] <= 10) s = clean([...cells.slice(0, i), cells[i] + 'x' + cells[i + 1], ...cells.slice(i + 2)].join(' ')); // tabela sem títulos: séries e repetições
    if (detail(s)) { if (name && /[x]|s[ée]rie|rep|kg|desc|int|min|seg|falha/i.test(s)) nums.push(s); continue; } if (!words(s)) continue;
    flush(); name = s; if (has(s)) nums = ['']; // o descanso ou a carga podem vir na linha de baixo
  }
  flush(); const neat = s => spell(s.replace(/^\s*(?:\d{1,2}\s*[).ºª-]|[-*–])\s*/, '').replace(/\s+/g, ' ').trim(), names); return { lines: lines.map(neat), out: [...new Set(out.map(neat))] };
}
