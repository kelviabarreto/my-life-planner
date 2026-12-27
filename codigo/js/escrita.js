/* Escrita à mão em texto digitado. Quem lê é a parte Android (EscritaPlugin, APK 3), no próprio aparelho e sem mandar a escrita para fora.
   Ela lê uma linha por vez, então aqui os traços são separados em linhas e as palavras postas em ordem da esquerda para a direita. */
const plugin = () => window.Capacitor?.Plugins?.Escrita;
export const available = () => !!plugin() && (window.Capacitor.isPluginAvailable?.('Escrita') ?? true);
export const ready = async () => (await plugin().status()).ready;
export const download = () => plugin().download();

const box = s => { let x = 1e9, y = 1e9, X = -1e9, Y = -1e9; for (const p of s.pts) { x = Math.min(x, p[0]); y = Math.min(y, p[1]); X = Math.max(X, p[0]); Y = Math.max(Y, p[1]); } return { s, x, y, X, Y, h: Y - y, c: (y + Y) / 2 }; };
const mid = a => a.length ? [...a].sort((p, q) => p - q)[a.length >> 1] : 0;
export function lines(strokes) { // [{strokes, x, y, X, Y}] de cima para baixo
  const all = strokes.filter(s => s.k === 'c' && s.pts.length).map(box); if (!all.length) return [];
  const size = Math.max(...all.map(b => Math.max(b.h, b.X - b.x))), tall = all.filter(b => b.h > size * .02 && b.h > 6), H = Math.max(10, mid(tall.map(b => b.h)));
  const big = all.filter(b => b.h > H * .45).sort((a, b) => a.c - b.c), rows = [];
  for (const b of big.length ? big : [...all].sort((a, b) => a.c - b.c)) { const r = rows.at(-1); if (r && b.c - r.c < H * .8) { r.l.push(b); r.c = r.l.reduce((t, q) => t + q.c, 0) / r.l.length; } else rows.push({ l: [b], c: b.c }); }
  if (big.length) for (const b of all.filter(b => b.h <= H * .45)) { // pingos, acentos e vírgulas: ficam com a linha da letra mais próxima
    let best = null, d = 1e9; for (const r of rows) for (const q of r.l.slice()) { if (q.h <= H * .45) continue; const dx = Math.max(q.x - b.X, 0, b.x - q.X), dy = Math.max(q.y - b.Y, 0, b.y - q.Y), v = Math.hypot(dx, dy * 1.3); if (v < d) { d = v; best = r; } } best.l.push(b);
  }
  return rows.map(r => { // palavras da esquerda para a direita; dentro da palavra, a ordem em que foi escrita
    const words = []; for (const b of [...r.l].sort((p, q) => p.x - q.x)) { const w = words.at(-1); if (w && b.x - w.X < H * .5) { w.l.push(b); w.X = Math.max(w.X, b.X); } else words.push({ l: [b], X: b.X }); }
    const order = new Map(strokes.map((s, i) => [s, i])), l = words.flatMap(w => w.l.sort((p, q) => order.get(p.s) - order.get(q.s)));
    return { strokes: l.map(b => b.s), x: Math.min(...l.map(b => b.x)), y: Math.min(...l.map(b => b.y)), X: Math.max(...l.map(b => b.X)), Y: Math.max(...l.map(b => b.Y)) };
  });
}
export async function read(strokes, progress = () => {}) {
  const rows = lines(strokes), out = [];
  for (const r of rows) {
    progress(out.length + 1, rows.length); const R = v => Math.round(v * 10) / 10;
    const { text } = await plugin().read({ strokes: r.strokes.map(s => s.pts.flatMap(p => [R(p[0] - r.x), R(p[1] - r.y)])), w: Math.max(1, R(r.X - r.x)), h: Math.max(1, R(r.Y - r.y)), before: out.join(' ').slice(-20) }); out.push((text || '').trim());
  }
  return out.filter(Boolean).join('\n');
}
