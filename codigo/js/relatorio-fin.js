/* Relatórios das finanças: as mesmas tabelas servem para a tela, a planilha (CSV) e o PDF.
   período = 'AAAA-MM' (um mês) ou 'AAAA' (um ano). Bloco = {h: título, cols: [nomes], rows: [[texto ou centavos ou {p: porcentagem}]]}. */
import * as F from './financas.js';
import { cap, MONTHS } from './util.js';
import { saveFile } from './platform.js';
export const months = p => p.length === 7 ? [p] : F.range(p + '-01', p + '-12' < F.now() ? p + '-12' : F.now()).filter(m => m.slice(0, 4) === p);
export const label = p => p.length === 7 ? `${cap(MONTHS[+p.slice(5) - 1])} de ${p.slice(0, 4)}` : p;
export const before = p => p.length === 7 ? F.addM(p, -1) : String(+p - 1);
export function agg(p) {
  const o = { inc: 0, exp: 0, saved: 0, left: 0, cat: {}, incat: {} };
  for (const m of months(p)) { const x = F.month(m); for (const k of ['inc', 'exp', 'saved', 'left']) o[k] += x[k]; for (const [c, v] of Object.entries(F.byCat(m))) o.cat[c] = (o.cat[c] || 0) + v; for (const l of x.inn) o.incat[F.cat(l.cat).id] = (o.incat[F.cat(l.cat).id] || 0) + l.v; }
  return o;
}
const names = (a, b = {}) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => a[k] || b[k]).sort((x, y) => (a[y] || 0) - (a[x] || 0));
const totals = (a, b, na, nb) => ({ h: 'Resumo', cols: ['', na, nb, 'Diferença'], rows: [['Entradas', a.inc, b.inc, a.inc - b.inc], ['Despesas', a.exp, b.exp, a.exp - b.exp], ['Guardado', a.saved, b.saved, a.saved - b.saved], ['Sobra', a.left, b.left, a.left - b.left]] });
const catTable = (a, b, na, nb) => ({ h: 'Despesas por categoria', cols: ['Categoria', na, 'Parte', nb, 'Diferença'], rows: names(a.cat, b.cat).map(k => [F.cat(k).name, a.cat[k] || 0, { p: F.pct(a.cat[k] || 0, a.exp) }, b.cat[k] || 0, (a.cat[k] || 0) - (b.cat[k] || 0)]) });
const incTable = (a, b, na, nb) => ({ h: 'Entradas por categoria', cols: ['Categoria', na, nb, 'Diferença'], rows: names(a.incat, b.incat).map(k => [F.cat(k).name, a.incat[k] || 0, b.incat[k] || 0, (a.incat[k] || 0) - (b.incat[k] || 0)]) });
const end = m => { const d = F.dayIn(m, 31), t = F.dayIn(F.now(), 31); return d < t ? d : undefined; };
export const growth = ms => ms.map(m => ({ m, stored: F.stored(end(m)), acc: F.total(end(m)) }));
const br = d => d.split('-').reverse().join('/');
export function report(p) {
  const a = agg(p), q = before(p), b = agg(q), out = [totals(a, b, label(p), label(q)), catTable(a, b, label(p), label(q)), incTable(a, b, label(p), label(q))];
  if (p.length === 4) { const ms = months(p); out.push({ h: 'Mês a mês', cols: ['Mês', 'Entradas', 'Despesas', 'Guardado', 'Sobra'], rows: ms.map(m => { const x = F.month(m); return [cap(MONTHS[+m.slice(5) - 1]), x.inc, x.exp, x.saved, x.left]; }) }, { h: 'Economias no fim de cada mês', cols: ['Mês', 'Guardado', 'Em contas', 'Patrimônio'], rows: growth(ms).map(g => [cap(MONTHS[+g.m.slice(5) - 1]), g.stored, g.acc, g.stored + g.acc]) }); }
  else out.push({ h: 'Lançamentos do mês', long: true, cols: ['Data', 'Descrição', 'Categoria', 'Valor'], rows: [...F.month(p).inn.map(l => [l.date, l.t, F.cat(l.cat).name, l.v]), ...F.parts(p).map(l => [l.date, l.t + (l.of ? ` (${l.n} de ${l.of})` : '') + (l.card ? `, ${F.card(l.card)?.name || 'cartão'}` : ''), F.cat(l.cat).name, -l.v])].sort((x, y) => x[0].localeCompare(y[0])).map(r => [br(r[0]), ...r.slice(1)]) });
  return { title: `Finanças: ${label(p)}`, file: 'financas-' + p, blocks: out.filter(x => x.rows.length) };
}
export function compare(p, q) { const a = agg(p), b = agg(q); return { title: `Finanças: ${label(p)} e ${label(q)}`, file: `financas-${p}-e-${q}`, blocks: [totals(a, b, label(p), label(q)), catTable(a, b, label(p), label(q)), incTable(a, b, label(p), label(q))].filter(x => x.rows.length) }; }

export function csv(r) { // ponto e vírgula, vírgula nos centavos e marca de acentos: abre certo no Excel em português
  const cell = x => typeof x === 'number' ? (x / 100).toFixed(2).replace('.', ',') : x?.p !== undefined ? x.p + '%' : `"${(/^[=+\-@\t]/.test(x) ? "'" : '') + String(x).replaceAll('"', '""')}"`;
  return saveFile(r.file + '.csv', new Blob(['\ufeff' + [r.title, '', ...r.blocks.flatMap(b => [cell(b.h), b.cols.map(cell).join(';'), ...b.rows.map(x => x.map(cell).join(';')), ''])].join('\r\n')], { type: 'text/csv;charset=utf-8' }));
}
export async function pdf(r) {
  if (!window.jspdf) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'js/lib/jspdf.umd.min.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
  const d = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), L = 15, R = 195; let y = 20; const clean = s => String(s).replace(/\u00a0/g, ' ').replace(/[^\x20-\xff]/g, '?'), text = x => typeof x === 'number' ? F.plainMoney(x) : x?.p !== undefined ? x.p + '%' : x;
  const fit = (s, w) => { s = clean(s); if (d.getTextWidth(s) <= w) return s; while (s && d.getTextWidth(s + '...') > w) s = s.slice(0, -1); return s + '...'; };
  d.setFont('helvetica', 'bold'); d.setFontSize(18); d.setTextColor(74, 10, 34); d.text(clean(r.title), L, y); y += 6; d.setFont('helvetica', 'normal'); d.setFontSize(9); d.setTextColor(110); d.text('My Life Planner. Compras no cartão entram no mês em que a fatura vence.', L, y); y += 10;
  for (const b of r.blocks) {
    const n = b.cols.length, w = b.long ? [22, 78, 45, 35] : [n === 5 && b.cols[2] === 'Parte' ? 52 : 180 - (n - 1) * (n > 4 ? 34 : 40), ...b.cols.slice(1).map(c => c === 'Parte' ? 20 : n === 5 && b.cols[2] === 'Parte' ? 36 : n > 4 ? 34 : 40)];
    const row = (x, bold) => { let at = L; d.setFont('helvetica', bold ? 'bold' : 'normal'); x.forEach((c, i) => { const right = b.long ? i === 3 : i > 0; d.text(fit(text(c), w[i] - 2), right ? at + w[i] : at, y, right ? { align: 'right' } : undefined); at += w[i]; }); d.setDrawColor(225); d.line(L, y + 2, R, y + 2); y += 6.5; };
    if (y > 255) { d.addPage(); y = 20; } d.setFont('helvetica', 'bold'); d.setFontSize(12); d.setTextColor(74, 10, 34); d.text(clean(b.h), L, y); y += 7; d.setFontSize(9); d.setTextColor(40); row(b.cols, true); for (const x of b.rows) { if (y > 282) { d.addPage(); y = 20; row(b.cols, true); } row(x); } y += 7;
  }
  return saveFile(r.file + '.pdf', d.output('blob'));
}
