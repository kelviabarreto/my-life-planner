/* Bancos: até a versão 34, o planner lia os bancos pela Pluggy (Open Finance). Desde a 35 tudo é preenchido à mão e nada mais é lido.
   Aqui ficou só o necessário para quem ainda está com os bancos ligados: desligar, apagando a chave guardada no Supabase (função bancos_sair, de 03-bancos.sql).
   A leitura antiga está na fonte da versão 34. As regras de reconhecimento de lançamentos continuam em js/bancos-regras.js. */
import * as store from './store.js';
import { bank as call } from './banco.js';

const SAY = { internet: 'Sem internet. Nada mudou. Tente de novo quando ela voltar.', login: 'Seu login venceu. Saia e entre de novo em Ajustes, na tela Conta.' };
export const say = e => SAY[e?.code] || 'Não consegui terminar agora. Confira a internet e tente de novo.';
export const on = () => store.list('banks').some(b => !b.gone && b.name);

/* apaga a chave da Pluggy guardada no Supabase; quem nunca criou as funções dos bancos também não tem chave */
export async function dropKey() { try { await call('sair', {}); } catch (e) { if (e.code !== 'falta') throw e; } }
/* desliga e mantém os lançamentos que já vieram */
export async function leave() {
  await dropKey(); if (!await store.flush() && store.pending()) throw { code: 'internet' };
  await store.bulk([...store.list('baccs').filter(a => !a.gone).map(({ id, ...a }) => ['baccs/' + id, { ...a, link: '', was: a.link || a.was || '', gone: true }]), ...store.list('banks').filter(b => !b.gone).map(b => ['banks/' + b.id, { gone: true }])]);
}
