// Finanças: aviso para quem ainda está com os bancos ligados e correção de lançamentos que vieram deles.
import { $, toast } from './util.js';
import * as store from './store.js';
import * as B from './bancos.js';
import { learn } from './bancos-regras.js';
import { show, close, head } from './formularios.js';

export const PASS = 'https://passport.pluggy.ai';
export const bankNote = () => B.on() ? `<div class="hcard hnext fbk"><h2>Agora é você quem preenche</h2><p>O planner não lê mais os seus bancos. Falta só escolher o que fazer com o que já veio deles.</p><div class="row"><button type="button" class="main" data-a="zero">Apagar tudo e começar do zero</button><button type="button" data-a="off">Manter e só desligar</button></div></div>` : '';

export function leaveForm() {
  show(`<div class="edit">${head('Desligar os bancos')}<p>Os lançamentos que já vieram continuam no planner, e você pode corrigir cada um. A chave de acesso aos bancos é apagada.</p><p class="mute">Para a Pluggy também parar de receber os seus dados, cancele o compartilhamento no aplicativo de cada banco, na parte de Open Finance. Você também pode olhar as suas conexões no <a href="${PASS}" target="_blank" rel="noopener">Pluggy Passport</a>. O planner não consegue fazer isso por você.</p><p id="fmsg" role="alert"></p><div class="row between foot"><button type="button" data-close>Cancelar</button><button type="button" class="main" id="bkeep">Desligar</button></div></div>`, () => {
    $('bkeep').onclick = async () => { const b = $('bkeep'), m = $('fmsg'); b.disabled = true; m.textContent = 'Desligando…'; try { await B.leave(); if (b.isConnected) close(); toast('Bancos desligados. Os lançamentos continuam.'); } catch (x) { b.disabled = false; m.textContent = B.say(x); } };
  });
}
/* dinheiro dela mudando de lugar: vira transferência, fora dos gastos e das entradas */
export function ownMoney(id) {
  const m = store.get('moves/' + id), old = { k: m.k, acc: m.acc || '', to: m.to || '', cat: m.cat || '', mine: !!m.mine, sure: m.sure ?? true }; if (m.card) return toast('Uma compra no cartão sempre conta como gasto.');
  store.edit('moves/' + id, { k: 't', acc: m.k === 'e' ? 'nada' : m.acc, to: m.k === 'e' ? m.acc : 'nada', cat: '', mine: true, sure: true }); learn(id, { own: true, cat: '' }); toast('Não conta mais como gasto nem entrada.', () => { store.edit('moves/' + id, old); learn(id, { own: false, gone: true }); });
}
export function realMoney(id) { const m = store.get('moves/' + id), out = m.to === 'nada'; if (m.k !== 't' || (m.acc !== 'nada' && !out)) return; store.edit('moves/' + id, { k: out ? 's' : 'e', acc: out ? m.acc : m.to, to: '', cat: out ? 'outros' : 'recebimentos', paid: true, pd: m.date, mine: true, sure: true }); learn(id, { own: false, gone: true }); toast(out ? 'Agora conta como gasto. Toque nele para escolher a categoria.' : 'Agora conta como entrada.'); }
