// Telas da senha do Diário: pedir, criar, trocar, desligar e "esqueci". As regras ficam em tranca.js.
import { $, icon, toast } from './util.js';
import * as T from './tranca.js';
import * as banco from './banco.js';
import { show, close, head } from './formularios.js';
const pin = (id, label, extra = '') => `<label>${label}<input id="${id}" class="pin" type="text" inputmode="numeric" autocomplete="off" maxlength="${T.SIZE}" ${extra}></label>`;
const digits = e => { const v = e.value.replace(/\D/g, '').slice(0, T.SIZE); if (v !== e.value) e.value = v; return v; };
const secs = s => s >= 60 ? `${Math.ceil(s / 60)} min` : `${s} s`;

/* Pedir a senha. body() vai dentro de um <form>; wire() liga os botões e chama done() quando a senha confere. */
const body = go => `${pin('tpin', 'Senha de 4 números')}<p class="tmsg" role="alert"></p><div class="row"><button class="main">${go}</button><button type="button" class="quiet" id="tforgot">Esqueci a senha</button></div>`;
function wire(form, done) {
  const e = form.querySelector('#tpin'), m = form.querySelector('.tmsg'); let busy = false;
  const blocked = () => { const s = T.wait(); if (s) m.textContent = `Muitas tentativas. Espere ${secs(s)} e tente de novo.`; return s; }; blocked();
  const go = async () => {
    if (busy) return; const v = digits(e); if (blocked()) { e.value = ''; return; } if (!T.valid(v)) { m.textContent = 'Escreva os 4 números.'; return e.focus(); }
    busy = true; const ok = await T.check(v); busy = false; if (!form.isConnected) return; if (ok) return done();
    e.value = ''; e.focus(); if (!blocked()) m.textContent = 'Senha errada. Tente de novo.';
  };
  e.oninput = () => { m.textContent = ''; if (digits(e).length === T.SIZE) go(); }; form.onsubmit = x => { x.preventDefault(); go(); };
  form.querySelector('#tforgot').onclick = () => forgot(done); e.focus({ preventScroll: true });
}
/* No lugar do Diário, enquanto ele está trancado. */
export function gate(root) { root.innerHTML = `<h1>Diário</h1><form class="gate" id="tgate" novalidate>${icon('cadeado')}<h2>Seu Diário está com senha</h2>${body('Abrir o Diário')}</form>`; wire($('tgate'), T.unlock); }
export function ask(text, done, go = 'Continuar') { show(`<form class="edit" novalidate>${head('Senha do Diário')}<p>${text}</p>${body(go)}</form>`, () => { const f = $('dlg').querySelector('form'); setTimeout(() => f.isConnected && f.querySelector('#tpin').focus()); wire(f, done); }); }
export const reveal = () => ask('A gratidão e o humor fazem parte do seu Diário.', () => { close(); T.unlock(); }, 'Mostrar');
/* O que aparece no lugar da gratidão e do humor fora do Diário. */
export const shut = t => `<p class="mute" style="margin:8px 0 12px">${t}</p><button type="button" data-tranca>${icon('cadeado')} Mostrar com a senha</button>`;
document.addEventListener('click', e => { if (e.target.closest('[data-tranca]')) reveal(); });

/* Criar ou trocar. stay: continua aberto, para quem criou de dentro do Diário. */
export function create({ stay = false, change = false } = {}) {
  show(`<form class="edit" novalidate>${head(change ? 'Nova senha do Diário' : 'Senha do Diário')}<p>Escolha 4 números. Eles valem só para o Diário, em todos os seus aparelhos.</p><div class="two">${pin('tp1', change ? 'Nova senha' : 'Senha', 'autofocus')}${pin('tp2', 'Repita a senha')}</div>
<p class="mute">Se esquecer, você cria outra com a senha da sua conta, sem perder nada. Ela protege de quem pega o seu aparelho, mas não é um cofre com criptografia.</p><p class="tmsg" role="alert"></p><div class="row between foot"><button type="button" data-close>Cancelar</button><button class="main">${change ? 'Trocar senha' : 'Criar senha'}</button></div></form>`, () => {
    const f = $('dlg').querySelector('form'), a = $('tp1'), b = $('tp2'), m = f.querySelector('.tmsg'); let busy = false;
    a.oninput = () => { m.textContent = ''; if (digits(a).length === T.SIZE) b.focus(); }; b.oninput = () => { m.textContent = ''; digits(b); };
    f.onsubmit = async e => {
      e.preventDefault(); if (busy) return; if (!T.valid(a.value)) { m.textContent = 'A senha precisa ter 4 números.'; return a.focus(); } if (a.value !== b.value) { m.textContent = 'As duas senhas estão diferentes.'; b.value = ''; return b.focus(); }
      busy = true; await T.set(a.value); if (f.isConnected) close(); stay ? T.unlock() : T.lock();
      toast(change ? 'Senha do Diário trocada.' : 'Pronto. O Diário agora tem senha.');
    };
  });
}
export const change = () => ask('Escreva a senha atual para criar outra.', () => create({ change: true }));
export const remove = () => ask('Escreva a senha para o Diário voltar a abrir sem ela.', () => { T.off(); close(); toast('O Diário está sem senha.'); }, 'Desligar a senha');
/* Esqueceu: a senha da conta libera criar outra. Precisa de internet. */
function forgot(done) {
  const stay = done === T.unlock;
  show(`<form class="edit" novalidate>${head('Esqueci a senha do Diário')}<p>Escreva a senha da sua conta, a mesma que você usa para entrar no planner. Depois é só criar outra para o Diário. Nada do que você escreveu se perde.</p><label>Senha da conta<input id="tacc" type="password" autocomplete="current-password" autofocus></label><p class="tmsg" role="alert"></p><div class="row between foot"><button type="button" data-close>Cancelar</button><button class="main" id="tgo">Continuar</button></div></form>`, () => {
    const f = $('dlg').querySelector('form'), m = f.querySelector('.tmsg'), b = $('tgo');
    f.onsubmit = async e => {
      e.preventDefault(); const v = $('tacc').value; if (b.disabled) return; if (!v) { m.textContent = 'Escreva a senha da conta.'; return; } b.disabled = true; m.textContent = 'Conferindo…';
      try { await banco.checkPassword(v); if (f.isConnected) create({ stay, change: true }); }
      catch (x) { b.disabled = false; m.textContent = x?.code === 'invalid_credentials' ? 'A senha da conta não confere.' : x?.status === 429 ? 'Muitas tentativas. Espere alguns minutos.' : 'Não consegui conferir agora. Confira a internet e tente de novo.'; }
    };
  });
}
