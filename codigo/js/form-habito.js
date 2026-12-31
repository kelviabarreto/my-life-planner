// Hábitos: janela de cadastro, janela de sugestões e as linhas de marcar usadas em Início, Calendário e Hábitos.
import { CLIENTES } from './config.js';
import { $, esc, icon, uid, DAYS, today, monday, plus, toast } from './util.js';
import * as store from './store.js';
import * as D from './dados.js';
import * as H from './habitos.js';
import { show, close, head, opts } from './formularios.js';

export const tick = (h, d, cls = '') => { const m = H.markOf(h, d), far = d > today(); return `<button type="button" class="ck ${cls}" style="--c:${H.colorOf(h)}" aria-pressed="${!!m}" ${far ? 'aria-disabled="true"' : ''} data-habit-ck="${esc(h.id)}" data-d="${d}" data-k="h${esc(h.id)}${d}" aria-label="${esc(h.t)}, ${+d.slice(8)}/${d.slice(5, 7)}${m === 2 ? ', feito na versão mínima' : ''}">${icon('check')}</button>`; };
export function habitRow(h, d) {
  const m = H.markOf(h, d), mini = h.mini && (m === 2 || (!m && H.easy(d))), f = H.freq(h, d), w = H.week(h, d);
  const meta = [h.time, mini ? 'versão mínima' : h.dur ? H.len(h.dur) : '', f.mode === 'vezes' ? `${w.done} de ${w.goal} nesta semana${H.enough(h, d) ? ', meta cumprida' : ''}` : '', h.note].filter(Boolean).map(esc).join(' · ');
  return `<div class="item ${m ? 'done' : ''}">${tick(h, d)}<button type="button" class="open" data-habit="${esc(h.id)}" data-k="ho${esc(h.id)}"><span data-l="${mini ? 'habito-mini' : 'habito'}">${esc(mini ? h.mini : h.t)}</span><small>${meta}</small></button><span class="hic" style="--c:${H.colorOf(h)}">${icon(h.icon in H.ICONS ? h.icon : 'h_estrela')}</span></div>`;
}
export function habitBlock(d) { // lista curta do dia, só com o que é de marcar
  const l = H.dayHabits(d); if (l.length) return l.map(h => habitRow(h, d)).join('');
  if (!H.habits().length) return `<p class="none">${CLIENTES ? 'Escolha alguns hábitos para começar, ou crie os seus.' : 'Monte sua rotina em um toque, com o que já combinamos.'}</p><button type="button" class="main" data-habit-start>Ver sugestões</button>`;
  return `<p class="mute none">Nenhum hábito para este dia.</p>`;
}
export function habitSummary(d) {
  if (!H.habits().length) return ''; const c = H.dayCount(d); let done = 0, goal = 0; for (const h of H.habits()) { const w = H.week(h, monday(d)); done += w.hit; goal += w.goal; }
  return [c.goal ? `${c.done} de ${c.goal} no dia` : '', goal ? `${done} de ${goal} na semana` : ''].filter(Boolean).join(' · ');
}

export function habitForm(id, preset = {}, saved) { // saved(id): quem abriu quer saber qual hábito foi criado
  const h = id ? store.get('habits/' + id) : { check: true, mode: 'dias', days: [1, 2, 3, 4, 5], times: 0, from: today(), icon: 'h_estrela', color: '', ...preset }; if (!h) return;
  const more = h.to || h.chFrom || h.monthGoal, off = id && H.isPaused(h), loose = h.mode === 'vezes'; // hábito antigo, sem dia certo: continua valendo até a pessoa escolher os dias
  show(`<form class="edit" novalidate>${head(id ? 'Editar' : 'Novo hábito')}
<label>Nome<input data-l="habito" name="t" maxlength="80" autocomplete="off" value="${esc(h.t)}" placeholder="Ex.: beber água" ${id ? '' : 'autofocus'}></label>
<label>Tipo<select name="check">${opts({ sim: 'Hábito, para marcar quando fizer', nao: 'Horário fixo da rotina, sem marcar' }, h.check === false ? 'nao' : 'sim')}</select></label>
<fieldset class="wd"><legend>Em quais dias</legend>${loose ? `<p class="mute">Hoje este hábito vale ${H.freqText(h).toLowerCase()}, em qualquer dia. Escolha os dias para mudar, ou deixe em branco para continuar assim.</p>` : ''}${[1, 2, 3, 4, 5, 6, 0].map(i => `<label><input type="checkbox" name="days" value="${i}" ${!loose && (h.days || []).includes(i) ? 'checked' : ''}><span aria-label="${DAYS[i]}">${DAYS[i].slice(0, 3)}</span></label>`).join('')}</fieldset>
<div class="two"><label>Horário (opcional)<input type="time" name="time" value="${h.time || ''}"></label><label>Duração em minutos<input type="number" name="dur" min="0" max="1440" inputmode="numeric" value="${h.dur || ''}"></label></div>
<label>Lembrete<select name="remind">${opts(D.REMIND, h.remind)}</select></label>
<label data-s="hab">Versão mínima, para dias difíceis<input data-l="habito-mini" name="mini" maxlength="100" autocomplete="off" value="${esc(h.mini)}" placeholder="Ex.: ler 1 página"></label>
<label>Observação<input data-l="habito-nota" name="note" maxlength="160" autocomplete="off" value="${esc(h.note)}"></label>
<fieldset class="pics" data-s="hab"><legend>Figura</legend>${Object.entries(H.ICONS).map(([k, n]) => `<label><input type="radio" name="icon" value="${k}" ${(h.icon || 'h_estrela') === k ? 'checked' : ''} aria-label="${n}"><span>${icon(k)}</span></label>`).join('')}</fieldset>
<fieldset class="pics" data-s="hab"><legend>Cor</legend>${Object.entries(H.COLORS).map(([k, n]) => `<label><input type="radio" name="color" value="${k}" ${(h.color || '') === k ? 'checked' : ''} aria-label="${n}"><span><i style="background:${k || 'var(--accent)'}"></i></span></label>`).join('')}</fieldset>
<details ${more ? 'open' : ''}><summary>Mais opções</summary><div class="two"><label>Começa em<input type="date" name="from" value="${h.from || ''}"></label><label>Termina em (opcional)<input type="date" name="to" value="${h.to || ''}"></label>
<label data-s="hab">Meta do mês, em vezes<input type="number" name="monthGoal" min="0" max="31" inputmode="numeric" value="${h.monthGoal || ''}"></label></div>
<label class="row chk"><input type="checkbox" name="ch" ${h.chFrom ? 'checked' : ''}>O horário vai mudar em uma data (opcional)</label><div class="two" data-s="ch"><label>Muda a partir de<input type="date" name="chFrom" value="${h.chFrom || ''}"></label><label>Novo horário<input type="time" name="chTime" value="${h.chTime || ''}"></label><label>Nova duração em minutos<input type="number" name="chDur" min="0" max="1440" inputmode="numeric" value="${h.chDur || ''}"></label></div></details>
<p id="fmsg" role="alert"></p><div class="row between foot"><div class="row">${id ? `<button type="button" id="hpause">${off ? 'Retomar' : 'Pausar'}</button><button type="button" id="del">Excluir</button>` : ''}</div><button class="main">Salvar</button></div></form>`, () => {
    const f = $('dlg').querySelector('form'), look = () => { const hab = f.check.value === 'sim'; f.querySelectorAll('[data-s]').forEach(e => { e.hidden = { hab: !hab, ch: !f.ch.checked }[e.dataset.s]; }); };
    f.addEventListener('change', look); look();
    f.onsubmit = e => {
      e.preventDefault(); const o = Object.fromEntries(new FormData(f)), msg = (m, el) => { $('fmsg').textContent = m; if (el?.closest('details')) el.closest('details').open = true; el?.focus(); };
      o.t = o.t.trim(); o.mini = o.mini.trim(); o.note = o.note.trim(); o.check = o.check === 'sim'; if (!f.ch.checked) o.chFrom = o.chTime = o.chDur = ''; delete o.ch; o.days = [...f.querySelectorAll('[name=days]:checked')].map(x => +x.value); o.mode = loose && o.check && !o.days.length ? 'vezes' : 'dias'; o.times = o.mode === 'vezes' ? h.times : 0; for (const k of ['times', 'dur', 'chDur', 'monthGoal']) o[k] = Math.max(0, +o[k] || 0);
      if (!o.t) return msg('Escreva um nome.', f.t); if (o.mode === 'dias' && !o.days.length) return msg('Escolha pelo menos um dia.');
      if (o.remind !== '' && !o.time) return msg('Para ter lembrete, escolha um horário.', f.time); if (o.from && o.to && o.to < o.from) return msg('A data de término está antes do começo.', f.to);
      if (f.ch.checked && !o.chFrom) return msg('Informe a data da mudança ou desmarque a opção.', f.chFrom); if (o.chFrom && !o.chTime && !o.chDur) return msg('Informe o novo horário ou a nova duração.', f.chTime);
      const extra = id ? H.keepPast(h, o) : { at: Date.now(), pauses: [], was: [] };
      const to = id || uid(); store.edit('habits/' + to, { ...o, ...extra }); close(); saved?.(to); toast(id ? 'Salvo.' : o.from > today() ? 'Adicionado. Ele aparece a partir da data de começo.' : 'Adicionado.');
    };
    if (id) {
      $('hpause').onclick = () => { H.pause(id, !off); close(); toast(off ? 'Retomado a partir de hoje.' : 'Pausado. O histórico e a sequência ficam guardados.'); };
      $('del').onclick = () => { store.edit('habits/' + id, { gone: true }); close(); toast(`“${h.t}” excluído.`, () => store.edit('habits/' + id, { gone: false })); };
    }
  });
}

export function startForm() {
  const l = H.toSuggest(), group = (n, p, a, on) => a.length ? `<fieldset class="sug"><legend>${n}</legend>${p ? `<p class="mute">${p}</p>` : ''}${a.map(([id, h]) => `<label class="row"><input type="checkbox" name="s" value="${id}" ${on ? 'checked' : ''}><span>${esc(h.t)}<small>${[h.time, H.freqText(h)].filter(Boolean).join(' · ')}</small></span></label>`).join('')}</fieldset>` : '';
  show(`<form class="edit">${head('Montar minha rotina')}<p>Tudo começa ${CLIENTES || today() >= '2027-01-04' ? 'hoje' : 'em 4 de janeiro'}. ${CLIENTES ? 'Marque só o que combina com você. ' : ''}Os horários são só exemplos: depois é tocar em cada item para colocar os seus.</p>
${group('Hábitos', '', l.filter(([, h]) => h.check !== false && !h.extra), !CLIENTES)}${group('Horários fixos', 'Só aparecem no seu dia, sem precisar marcar.', l.filter(([, h]) => h.check === false), !CLIENTES)}${group('Outros hábitos', 'Começar com poucos ajuda a manter. Dá para incluir estes depois.', l.filter(([, h]) => h.extra), false)}
<label class="row"><input type="checkbox" name="rem">Receber um lembrete na hora de cada hábito</label><p id="fmsg" role="alert"></p><div class="row between foot"><button type="button" data-close>Agora não</button><button class="main">Adicionar</button></div></form>`, () => {
    $('dlg').querySelector('form').onsubmit = e => { e.preventDefault(); const f = e.target, ids = [...f.querySelectorAll('[name=s]:checked')].map(x => x.value); if (!ids.length) return $('fmsg').textContent = 'Marque pelo menos um.'; H.addSuggested(ids, f.rem.checked); close(); toast('Rotina adicionada.'); };
  });
}
export function mark(id, d) { if (!H.toggle(id, d)) toast('Esse dia ainda não chegou.'); }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-habit-ck],[data-habit],[data-habit-new],[data-habit-start]'); if (!b || $('dlg').contains(b)) return; const s = b.dataset;
  if (s.habitCk) mark(s.habitCk, s.d); else if (s.habit) habitForm(s.habit); else if ('habitStart' in s) startForm(); else habitForm();
});
