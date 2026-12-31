/* Diário: #diario/<data> para escrever e #diario/memorias/<AAAA-MM> para rever.
   Usa o mesmo registro do dia (days/<data>). Humor (mood) e gratidão (thanks) só são escritos aqui; os sentimentos (feel) ficam salvos no feminino e aparecem conforme trato.js.
   Campos próprios: mood, thanks, diary, best, think, feel: [sentimentos], photos: [arquivos]. */
import { $, esc, icon, cap, toast, today, plus, date, iso, DAYS, MONTHS } from '../util.js';
import * as store from '../store.js';
import * as fotos from '../fotos.js';
import { lastDay } from '../dados.js';
import { show, head } from '../formularios.js';
import { heading, html, empty, seg, bind, moods, face, MOODS, br, dateBar, dayTitle, monthTitle } from '../ui.js';
import * as T from '../tranca.js';
import { gate, create } from '../form-tranca.js';
import { pics } from '../form-meta.js';
import * as TR from '../trato.js';
const S = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
let root = null, at = today(), mem = '', draws = [], shut = false;
const rec = d => store.get('days/' + d) || {}, save = p => store.edit('days/' + at, { date: at, ...p });
const has = r => !!(r.diary?.trim() || r.best?.trim() || r.think?.trim() || r.thanks?.trim() || r.mood || r.feel?.length || r.photos?.length);
export const page = () => mem ? 'diario' : 'diario/' + at;
export function mount(el) { root = el; }
export function leave() { root = null; draws = []; }
export function route(rest) {
  if (!root) return; const [a, b] = rest.split('/'); mem = a === 'memorias' ? (/^\d{4}-(0[1-9]|1[0-2])$/.test(b || '') ? b : today().slice(0, 7)) : ''; if (!mem) at = /^\d{4}-\d\d-\d\d$/.test(a) && iso(date(a)) === a && a <= today() ? a : today();
  draws = []; const n = root.cloneNode(false); root.replaceWith(n); root = n; build(); refresh();
}
const area = (f, t, ph, cls = '') => `<section data-anc="${f}"><h2><label for="d-${f}">${t}</label></h2><textarea data-l="diario-${f}" id="d-${f}" class="paper ${cls}" maxlength="20000" data-doc="days/${at}" data-f="${f}" data-date="${at}" placeholder="${ph}"></textarea></section>`;
function build() {
  shut = T.locked(); if (shut) return gate(root);
  const note = `<div class="warn row between" id="dtip" hidden><p>Quer mais privacidade? Você pode colocar uma senha de 4 números só no Diário.</p><div class="row"><button type="button" class="main" id="dtgo">Criar senha</button><button type="button" id="dtno">Agora não</button></div></div>`;
  const nav = (t, p, n, home, off) => dateBar(t, { prev: `href="#diario/${p}"`, next: off ? '' : `href="#diario/${n}"`, now: off ? '' : `href="#diario${home}"` });
  const tabs = seg('dt2', 'Parte do diário', { escrever: 'Escrever', memorias: 'Memórias' }, mem ? 'memorias' : 'escrever', 'fill');
  if (mem) { const m = date(mem + '-01'), go = k => 'memorias/' + iso(new Date(m.getFullYear(), m.getMonth() + k, 1, 12)).slice(0, 7); root.innerHTML = `${heading('Diário')}${note}${tabs}${nav(monthTitle(mem + '-01'), go(-1), go(1), '/memorias', mem >= today().slice(0, 7))}<div id="out" style="margin-top:14px"></div>`; }
  else {
    root.innerHTML = `${heading('Diário')}${note}${tabs}${nav(dayTitle(at), plus(at, -1), plus(at, 1), '/' + today(), at >= today())}
<div class="cols" style="margin-top:18px"><div>${area('diary', 'Querido diário', 'Escreva do seu jeito. Uma linha já vale.', 'tall')}${area('best', 'Melhores momentos', 'O que você quer guardar de hoje?')}${area('think', 'Reflexões', 'O que você percebeu ou aprendeu?')}</div>
<div><section data-anc="humor"><h2>Como me senti</h2>${moods()}</section><section data-anc="sentir"><h2>Sentimentos</h2><div class="seg feel" id="feel" role="group" aria-label="Sentimentos"></div></section>${area('thanks', 'Gratidão', 'Pelo que você agradece hoje?')}
<section data-anc="fotos"><div class="row between"><h2>Fotos</h2><label class="btn upl">Colocar fotos<input type="file" accept="image/*" multiple id="dfile" class="sr"></label></div><div class="dphotos" id="dph"></div></section></div></div>`;
    draws.push(bind(root)); $('mood').onclick = e => { const v = +e.target.closest('[data-v]')?.dataset.v; if (v) save({ mood: rec(at).mood === v ? 0 : v }); };
    $('feel').onclick = e => { const v = e.target.closest('button')?.dataset.f, l = rec(at).feel || []; if (v) save({ feel: l.includes(v) ? l.filter(x => x !== v) : [...l, v] }); };
    $('dfile').onchange = async e => { const l = [...e.target.files].filter(f => f.type.startsWith('image/')).slice(0, 20), d = at; e.target.value = ''; let bad = 0; for (const f of l) { try { const p = await fotos.add(f); store.edit('days/' + d, { date: d, photos: [...(rec(d).photos || []), p.name] }); } catch { bad++; } } if (bad) toast(`${bad} ${bad === 1 ? 'foto não pôde ser aberta' : 'fotos não puderam ser abertas'}.`); };
    $('dph').onclick = e => { const b = e.target.closest('[data-rm],[data-big]'); if (!b) return; const d = at, was = rec(d).photos || []; if (b.dataset.big) return big(b.dataset.big); store.edit('days/' + d, { photos: was.filter(x => x !== b.dataset.rm) }); toast('Foto retirada do diário.', () => store.edit('days/' + d, { photos: was })); };
  }
  $('dtgo').onclick = () => create({ stay: true }); $('dtno').onclick = () => { T.noTip(); toast('Quando quiser, a senha do Diário está em Ajustes, na tela Conta.'); };
  $('dt2').onclick = e => { const v = e.target.dataset.v; if (v) location.hash = v === 'memorias' ? 'diario/memorias/' + (mem || at.slice(0, 7)) : 'diario/' + at; };
}
function big(n) { show(`<div class="edit">${head('Foto')}<span class="gpic big full"><img alt="Foto do diário" data-pic="${esc(n)}"><em>Foto a caminho…</em></span></div>`, () => pics($('dlg'))); }
const ok = r => (r.photos || []).filter(n => fotos.OK.test(n));
export function refresh() {
  if (!root?.isConnected) return; if (shut !== T.locked()) { dispatchEvent(new Event('hashchange')); return; } if (shut) return; $('dtip').hidden = !T.tip(); if (mem) return memories(); if (!$('mood')) return; draws.forEach(f => f()); const r = rec(at);
  $('mood').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === r.mood)); html($('feel'), [...new Set([...TR.FEEL, ...(r.feel || [])])].map(f => `<button type="button" data-f="${esc(f)}" data-k="f${esc(f)}" aria-pressed="${!!r.feel?.includes(f)}">${esc(TR.feel(f))}</button>`).join(''));
  html($('dph'), ok(r).map(n => `<div><button type="button" class="gpic" data-big="${esc(n)}" data-k="b${esc(n)}" aria-label="Ver a foto maior"><img alt="" data-pic="${esc(n)}"><em>Foto a caminho…</em></button><button type="button" class="sq" data-rm="${esc(n)}" aria-label="Retirar foto">${icon('x')}</button></div>`).join('')); pics(root);
}
function memories() {
  if (!$('out')) return; const last = lastDay(mem), off = (date(mem + '-01').getDay() + 6) % 7, ds = Array.from({ length: last }, (_, i) => `${mem}-${String(i + 1).padStart(2, '0')}`), l = ds.filter(d => has(rec(d))).reverse();
  html($('out'), `<div class="cols" style="margin-top:0"><div><section data-anc="mes"><h2>Humor do mês</h2><div class="mgrid">${S.map(x => `<span>${x[0].toUpperCase()}</span>`).join('')}${'<i></i>'.repeat(off)}${ds.map(d => { const m = rec(d).mood; return d > today() ? `<span class="fut">${+d.slice(8)}</span>` : `<a href="#diario/${d}" data-k="${d}" class="${m ? 'm' + m : ''}" aria-label="${+d.slice(8)}${m ? ', ' + MOODS[m - 1][0] : ''}">${m ? face(m - 1) : +d.slice(8)}</a>`; }).join('')}</div></section></div>
<div><section data-anc="dias"><h2>O que você escreveu</h2>${l.map(d => { const r = rec(d), k = ['diary', 'best', 'think', 'thanks'].find(x => r[x]?.trim()), t = r[k] || '', p = ok(r)[0]; return `<a class="memo" href="#diario/${d}" data-k="m${d}">${p ? `<span class="gpic"><img alt="" data-pic="${esc(p)}"></span>` : ''}<span><b>${cap(DAYS[date(d).getDay()])}, ${+d.slice(8)}</b><small>${esc([r.mood && MOODS[r.mood - 1][0], ...(r.feel || []).map(TR.feel)].filter(Boolean).join(', '))}</small>${t ? `<span data-l="diario-${k}">${esc(t.length > 160 ? t.slice(0, 160).trim() + '…' : t)}</span>` : ''}</span></a>`; }).join('') || empty('Nada escrito neste mês.')}</section></div></div>`); pics($('out'));
}
