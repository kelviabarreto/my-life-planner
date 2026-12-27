// Gráficos simples em HTML e SVG. Cada marca tem data-tip: o valor aparece ao passar o mouse, tocar ou chegar com o teclado.
import { esc } from './util.js';
/* Colunas lado a lado, na mesma escala. labels: [{short, name}], series: [{name, v: [..]}] (no máximo duas), fmt: valor em texto */
export function columns(labels, series, fmt, title) {
  const top = Math.max(1, ...series.flatMap(s => s.v));
  return `${series.length > 1 ? `<div class="gleg">${series.map((s, i) => `<span><i class="g${i}"></i>${esc(s.name)}</span>`).join('')}</div>` : ''}<div class="gcols" role="group" aria-label="${esc(title)}">${labels.map((l, i) => { const tip = `${l.name}: ` + series.map(s => `${s.name.toLowerCase()} ${fmt(s.v[i])}`).join(', '); return `<button type="button" data-tip="${esc(tip)}" aria-label="${esc(tip)}" ${l.go ? `data-go="${esc(l.go)}"` : ''}><u>${series.map((s, k) => `<i class="g${k}" style="height:${Math.max(0, s.v[i]) / top * 100}%"></i>`).join('')}</u><small>${esc(l.short)}</small></button>`; }).join('')}</div>`;
}
/* Linha de uma medida só. pts: [{name, short, v}] */
export function line(pts, fmt, title) {
  const W = 600, H = 150, hi = Math.max(1, ...pts.map(p => p.v)), lo = Math.min(0, ...pts.map(p => p.v)), n = Math.max(1, pts.length - 1), x = i => i / n * 100, y = v => 100 - (v - lo) / (hi - lo) * 100, d = pts.map((p, i) => `${(x(i) / 100 * W).toFixed(1)} ${(y(p.v) / 100 * H).toFixed(1)}`).join('L');
  return `<div class="gline2" role="group" aria-label="${esc(title)}"><div class="gplot"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path class="ga" d="M0 ${H}L${d}L${W} ${H}z"/><path class="gl" d="M${d}"/></svg>${pts.map((p, i) => `<button type="button" style="left:${x(i)}%;top:${y(p.v)}%" data-tip="${esc(`${p.name}: ${fmt(p.v)}`)}" aria-label="${esc(`${p.name}: ${fmt(p.v)}`)}"></button>`).join('')}</div><div class="gx">${pts.map((p, i) => `<small>${pts.length < 8 || i % 2 === (pts.length - 1) % 2 ? esc(p.short) : ''}</small>`).join('')}</div></div>`;
}
const tip = document.createElement('div'); tip.id = 'gtip'; tip.hidden = true; tip.setAttribute('role', 'status'); document.body.append(tip);
const open = e => { const b = e.target.closest?.('[data-tip]'); if (!b) { tip.hidden = true; return; } tip.textContent = b.dataset.tip; tip.hidden = false; const r = b.getBoundingClientRect(), w = tip.offsetWidth; tip.style.left = Math.min(innerWidth - w - 8, Math.max(8, r.left + r.width / 2 - w / 2)) + 'px'; tip.style.top = Math.max(8, r.top - tip.offsetHeight - 6) + 'px'; };
for (const t of ['pointerover', 'focusin', 'click']) document.addEventListener(t, open); addEventListener('scroll', () => { tip.hidden = true; }, { passive: true }); addEventListener('hashchange', () => { tip.hidden = true; });
