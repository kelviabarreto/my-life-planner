/* Criar conta e recuperar senha, só na edição de clientes (CLIENTES em config.js).
   Os dois usam um código por e-mail, e não um link: funciona igual no site e no aplicativo, e o leitor de e-mails não gasta o link antes da pessoa.
   A senha nunca é guardada. Só o e-mail e o passo ficam na aba, para quem sai para olhar o e-mail e o celular recarrega a página. */
import { $ } from './util.js';
import * as banco from './banco.js';

const STEP = 'mlp-entrada', WAIT = 60;
let done = () => {}, form = null, step = '', mail = '', pass = '', verified = null, timer = 0;

const SAY = {
  weak_password: 'Senha fraca. Use pelo menos 8 caracteres, com letras e números.',
  otp_expired: 'Código errado ou vencido. Confira os números ou peça outro.',
  signup_disabled: 'Os cadastros estão fechados no momento.', email_provider_disabled: 'Os cadastros estão fechados no momento.',
  email_address_invalid: 'Este e-mail não é válido. Confira se está escrito certo.', validation_failed: 'Este e-mail não é válido. Confira se está escrito certo.',
  email_address_not_authorized: 'Não consegui enviar o e-mail agora. Tente de novo mais tarde.',
  over_email_send_rate_limit: 'Muitos e-mails pedidos agora. Espere alguns minutos e peça outro código.',
};
const say = x => SAY[x?.code] || (x?.status === 429 ? 'Muitas tentativas. Espere alguns minutos.' : x?.status >= 500 ? 'Não consegui terminar agora. Tente de novo em alguns minutos.' : 'Não consegui terminar agora. Confira a internet e tente de novo.');
const okMail = m => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m);
const save = () => { try { step === 'codigo' || step === 'nova' ? sessionStorage.setItem(STEP, JSON.stringify({ step, mail })) : sessionStorage.removeItem(STEP); } catch {} };

const field = (id, label, extra) => `<label>${label}<input id="${id}" ${extra}></label>`;
const secret = label => `<label>${label}<span class="pass"><input id="cpass" type="password" autocomplete="new-password"><button type="button" class="quiet" id="ceye">Mostrar</button></span></label><p class="mute">Pelo menos 8 caracteres.</p>`;
const code = () => `${field('ccode', 'Código do e-mail', 'inputmode="numeric" autocomplete="one-time-code" maxlength="14"')}`;
const VIEW = {
  criar: () => ['Criar conta', 'Seus dados ficam só na sua conta, e você usa a mesma em todos os aparelhos.', field('cmail', 'E-mail', 'type="email" autocomplete="username" autocapitalize="none"') + secret('Crie uma senha'), 'Criar conta'],
  codigo: () => ['Confirme seu e-mail', 'sent', code(), 'Confirmar e entrar'],
  esqueci: () => ['Recuperar senha', 'Escreva o e-mail da sua conta. Vou enviar um código para você criar outra senha.', field('cmail', 'E-mail', 'type="email" autocomplete="username" autocapitalize="none"'), 'Enviar código'],
  nova: () => ['Criar outra senha', 'sent', code() + secret('Nova senha'), 'Trocar senha e entrar'],
};
const say2 = t => { if ($('cmsg')) $('cmsg').textContent = t; };

function open(s, msg = '') {
  clearInterval(timer); step = s; save(); verified = null;
  $('lform').hidden = !!s; form.hidden = !s; if (!s) { form.innerHTML = ''; $('lmail').value = mail; $('lmsg').textContent = msg; return $(mail ? 'lpass' : 'lmail').focus(); }
  const [title, text, body, go] = VIEW[s](), sent = text === 'sent';
  form.innerHTML = `<h1>${title}</h1><p class="mute" id="ctext"></p>${body}<button class="main" id="cgo">${go}</button><p id="cmsg" role="alert"></p>${sent ? '<button type="button" id="cagain"></button>' : ''}<button type="button" class="quiet" id="cback">Voltar para a entrada</button>`;
  $('ctext').textContent = !sent ? text : s === 'codigo' ? `Enviei um código para ${mail}. Se não aparecer em alguns minutos, olhe também a caixa de spam.` : `Se existir uma conta com ${mail}, o código chega em alguns minutos. Olhe também a caixa de spam.`;
  if ($('cmail')) $('cmail').value = mail; say2(msg);
  $('cback').onclick = () => { pass = ''; open(''); };
  if ($('ceye')) $('ceye').onclick = () => { const p = $('cpass'), on = p.type === 'password'; p.type = on ? 'text' : 'password'; $('ceye').textContent = on ? 'Esconder' : 'Mostrar'; };
  if (sent) { $('cagain').onclick = again; count(); }
  form.querySelector('input').focus();
}
function count() { // o Supabase aceita um e-mail por minuto para cada pessoa
  let n = WAIT; const b = $('cagain'), draw = () => { b.disabled = n > 0; b.textContent = n > 0 ? `Enviar outro código em ${n} s` : 'Enviar outro código'; };
  clearInterval(timer); draw(); timer = setInterval(() => { n--; draw(); if (n <= 0) clearInterval(timer); }, 1000);
}
async function again() {
  $('cagain').disabled = true; say2('Enviando…');
  try { await (step === 'codigo' ? banco.resendCode(mail) : banco.askReset(mail)); say2('Pronto. Use o código do e-mail mais novo.'); count(); }
  catch (x) { say2(say(x)); $('cagain').disabled = false; }
}
/* senha certa, mas o e-mail ainda não foi confirmado: manda outro código e vai para a tela dele */
export async function confirm(m, p) {
  mail = m; pass = p; let msg = 'Falta confirmar seu e-mail. Enviei um código novo.';
  try { await banco.resendCode(m); } catch (x) { msg = x.code === 'over_email_send_rate_limit' ? 'Falta confirmar seu e-mail. Use o código que já enviei.' : say(x); }
  open('codigo', msg);
}
const DO = {
  async criar() {
    mail = $('cmail').value.trim(); pass = $('cpass').value;
    if (!okMail(mail)) return say2('Escreva um e-mail válido.'); if (pass.length < 8) return say2('A senha precisa de pelo menos 8 caracteres.');
    say2('Criando…'); const r = await banco.signUp(mail, pass);
    if (r === 'existe') { pass = ''; return open('', 'Este e-mail já tem conta. Entre com a sua senha ou toque em Esqueci a senha.'); }
    r ? finish(r) : open('codigo');
  },
  async codigo() {
    const c = $('ccode').value.replace(/\D/g, ''); if (c.length < 6) return say2('Escreva o código que chegou no e-mail.');
    say2('Conferindo…'); const u = await banco.checkCode(mail, c, 'email');
    // Quem se cadastrou duas vezes antes de confirmar continua com a primeira senha no Supabase. Vale a última que a pessoa escreveu.
    if (pass) await banco.changePassword(pass).catch(() => {});
    finish(u);
  },
  async esqueci() {
    mail = $('cmail').value.trim(); if (!okMail(mail)) return say2('Escreva um e-mail válido.');
    say2('Enviando…'); await banco.askReset(mail); open('nova');
  },
  async nova() {
    const c = $('ccode').value.replace(/\D/g, ''), p = $('cpass').value;
    if (!verified && c.length < 6) return say2('Escreva o código que chegou no e-mail.'); if (p.length < 8) return say2('A senha precisa de pelo menos 8 caracteres.');
    say2('Trocando…');
    // O código só vale uma vez: se a senha for recusada, a pessoa tenta outra sem pedir código novo.
    if (!verified) { verified = await banco.checkCode(mail, c, 'recovery'); $('ccode').closest('label').hidden = true; $('cagain').hidden = true; }
    try { await banco.changePassword(p); } catch (x) { if (x.code !== 'same_password') throw x; }
    await banco.logoutOthers(); finish(verified);
  },
};
function finish(u) { clearInterval(timer); pass = ''; step = ''; save(); form.hidden = true; form.innerHTML = ''; $('lform').hidden = false; done(u); }

export function begin(start) {
  done = start;
  $('lmsg').insertAdjacentHTML('afterend', '<div class="row" id="lalt"><button type="button" id="lnew">Criar conta</button><button type="button" class="quiet" id="lforgot">Esqueci a senha</button></div>');
  $('lform').insertAdjacentHTML('afterend', '<form id="cform" novalidate hidden></form>'); form = $('cform');
  $('lnew').onclick = () => { mail = $('lmail').value.trim(); open('criar'); }; $('lforgot').onclick = () => { mail = $('lmail').value.trim(); open('esqueci'); };
  form.onsubmit = async e => {
    e.preventDefault(); const b = $('cgo'); if (b.disabled) return; b.disabled = true;
    try { await DO[step](); } catch (x) { say2(say(x)); }
    b.disabled = false;
  };
  try { const s = JSON.parse(sessionStorage.getItem(STEP)); if (s && VIEW[s.step] && okMail(s.mail)) { mail = s.mail; open(s.step); } } catch {}
}
