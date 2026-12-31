/* Lembretes de compromissos, tarefas, hábitos e contas a pagar.
   No APK com avisos (versão 2 em diante) o Android avisa mesmo com o planner fechado. Nos outros casos, o aviso aparece com o planner aberto. */
import { $, today, plus, toast, guard } from './util.js';
import * as store from './store.js';
import * as D from './dados.js';
import * as H from './habitos.js';
import * as F from './financas.js';
import * as E from './estudos.js';
import { native } from './platform.js';
import { CLIENTES } from './config.js';
import * as W from './avisos-web.js';
export const web = CLIENTES && !native ? W : null; // avisos com o planner fechado pela web
const cap = window.Capacitor, plugin = native && cap.isPluginAvailable?.('LocalNotifications') ? cap.Plugins.LocalNotifications : null;
const SEEN = 'mlp-avisados', PAGE = Date.now();
let allowed = false, timer = 0;
export function upcoming(from, span) { // avisos entre agora e daqui a "span" dias
  const out = [], a = plus(today(), -1);
  const add = (r, d, path) => { if (r.remind === '' || r.remind == null) return; const [y, m, x] = d.split('-').map(Number), [h, n] = (r.time || '08:00').split(':').map(Number), at = new Date(y, m - 1, x, h, n).getTime() - r.remind * 60000; if (at >= from) out.push({ at, key: path + '|' + d + '|' + at, title: r.t, body: d.slice(8) + '/' + d.slice(5, 7) + (r.time ? ' às ' + r.time : '') }); };
  for (let i = 0, d = a; i <= span + 2; i++, d = plus(d, 1)) { // cada área por si: um erro em uma não cala os avisos das outras
    guard(() => D.eventsOn(d).forEach(e => (e.repeat || d === e.date) && add(e, d, 'e' + e.id))); guard(() => D.tasksOn(d).forEach(t => !D.isDone(t, d) && add(t, d, 't' + t.id)));
    guard(() => F.toRemind(d).forEach(b => add(b, d, 'f' + b.id)));
    guard(() => E.toRemind(d).forEach(s => add(s, d, 's' + s.id)));
    guard(() => H.toRemind(d).forEach(h => { const n = out.length; add(h, d, 'h' + h.id); if (out.length > n && h.mini) out[n].body += `. Se o dia estiver difícil: ${h.mini}`; })); }
  return out.filter(x => x.at < from + span * 864e5).sort((x, y) => x.at - y.at);
}
const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) || 1; };
const idOf = n => hash(n.key + '|' + n.title + '|' + n.body);
let exact = false, busy = null, again = null, last = '';
const pack = n => ({ id: idOf(n), title: n.title, body: n.body, channelId: 'lembretes', isExactNotification: exact, schedule: { at: new Date(n.at), allowWhileIdle: true } });
/* Android: deixa agendados só os avisos certos. "tudo" refaz também os que já estavam lá, porque a economia de bateria pode tê-los apagado.
   Um aviso atrasado de até uma hora não é cancelado: o Android ainda pode estar para entregá-lo.
   isExactNotification só vai ligado com a permissão dada; sem isso o plugin abriria a tela de configurações sozinho. */
async function schedule(all) {
  if (!plugin || !allowed) return; if (busy) { again = again || all ? true : false; return busy; }
  busy = (async () => {
    clearTimeout(timer); exact = (await plugin.checkExactNotificationSetting().catch(() => ({}))).exact_alarm === 'granted';
    const now = Date.now(), want = upcoming(now - 36e5, 30).slice(0, 200), keep = new Set(want.map(idOf)), old = new Set((await plugin.getPending()).notifications.map(n => n.id));
    const drop = [...old].filter(id => !keep.has(id) && id !== TEST && !STUDY.includes(id) && id !== REST); if (drop.length) await plugin.cancel({ notifications: drop.map(id => ({ id })) });
    const add = want.filter(n => n.at > now && (all || !old.has(idOf(n)))); if (add.length) await plugin.schedule({ notifications: add.map(pack) });
    last = '';
  })().catch(e => { last = e?.message || 'erro'; }).finally(() => { busy = null; if (again !== null) { const x = again; again = null; schedule(x); } });
  return busy;
}
const later = () => { if (plugin && allowed) { clearTimeout(timer); timer = setTimeout(schedule, 400); } };
const channel = () => plugin.createChannel({ id: 'lembretes', name: 'Lembretes', description: 'Compromissos, tarefas e hábitos', importance: 4, visibility: 1, vibration: true }).catch(() => {});

/* Testar aviso: um na hora e outro em um minuto, para conferir com o planner fechado. */
const TEST = 990001;
export async function test() {
  if (plugin) {
    if (await state() !== 'on' && await allow() !== 'on') return 'Os avisos estão bloqueados para o planner. Libere em Configurações do Android, Aplicativos, My Life Planner, Notificações.';
    try {
      await channel(); await schedule(true);
      await plugin.schedule({ notifications: [{ id: TEST + 1, title: 'Aviso de teste', body: 'Este é o aviso na hora.', channelId: 'lembretes', isExactNotification: false }] });
      await plugin.schedule({ notifications: [{ id: TEST, title: 'Aviso de teste', body: 'Funcionou com o planner fechado.', channelId: 'lembretes', isExactNotification: exact, schedule: { at: new Date(Date.now() + 60000), allowWhileIdle: true } }] });
      return `Enviei um aviso agora. O segundo está marcado para daqui a 1 minuto: feche o planner e espere.${exact ? '' : ' Sem a permissão de horário exato, ele pode demorar mais.'}`;
    } catch (e) { return 'O Android recusou o aviso: ' + (e?.message || 'motivo desconhecido') + '. Mande esta mensagem para o Claude.'; }
  }
  if (web?.offers() && await web.turnOn() !== 'push' && web.problem()) return web.problem(); // tocar em Testar já liga os avisos
  if (await web?.state() === 'push') return web.test();
  if (native) return 'Este aplicativo é o antigo e não envia avisos. Instale a versão nova.';
  if (window.Notification?.permission === 'default') await Notification.requestPermission();
  if (window.Notification?.permission === 'granted') try { new Notification('Aviso de teste', { body: 'Os avisos deste computador estão funcionando.', icon: 'icone-192.png' }); return 'Enviei um aviso agora.'; } catch {}
  return 'Este navegador não mostra avisos fora da janela. Os lembretes aparecem dentro do planner.';
}
/* Fim do cronômetro de estudos: até dois avisos (fim do foco e fim da pausa), com números próprios que schedule() não apaga. */
const STUDY = [990011, 990012]; let queue = Promise.resolve();
export function studyAlerts(list) {
  if (!plugin) return; queue = queue.then(async () => {
    await plugin.cancel({ notifications: STUDY.map(id => ({ id })) }); const l = list.filter(n => n.at > Date.now()); if (!l.length || await state() !== 'on') return;
    await channel(); const ok = (await plugin.checkExactNotificationSetting().catch(() => ({}))).exact_alarm === 'granted';
    await plugin.schedule({ notifications: l.map((n, i) => ({ id: STUDY[i], title: n.title, body: n.body, channelId: 'lembretes', isExactNotification: ok, schedule: { at: new Date(n.at), allowWhileIdle: true } })) });
  }).catch(() => {});
}
/* Fim do descanso na Academia: um aviso só, sempre com o mesmo número. */
const REST = 990013;
export function restAlert(n) {
  if (!plugin) return; queue = queue.then(async () => {
    await plugin.cancel({ notifications: [{ id: REST }] }); if (!n || n.at <= Date.now() || await state() !== 'on') return;
    await channel(); const ok = (await plugin.checkExactNotificationSetting().catch(() => ({}))).exact_alarm === 'granted';
    await plugin.schedule({ notifications: [{ id: REST, title: n.title, body: n.body, channelId: 'lembretes', isExactNotification: ok, schedule: { at: new Date(n.at), allowWhileIdle: true } }] });
  }).catch(() => {});
}
export function notifyWeb(title, body) { if (!native && window.Notification?.permission === 'granted') try { new Notification(title, { body, icon: 'icone-192.png' }); } catch {} }
export async function exactState() { return plugin?.checkExactNotificationSetting ? (await plugin.checkExactNotificationSetting().catch(() => ({}))).exact_alarm : ''; }
export async function askExact() { await plugin.changeExactNotificationSetting().catch(() => {}); await schedule(true); return exactState(); }
export const nextOnes = () => upcoming(Date.now(), 30).slice(0, 3);
export const problem = () => web ? web.problem() : last;

async function look() { // com o planner aberto
  if ((plugin && allowed) || $('dlg').open) return; let seen = []; try { seen = JSON.parse(localStorage.getItem(SEEN)) || []; } catch {}
  const due = upcoming(Math.max(PAGE, Date.now() - 36e5) - 60000, 1).filter(n => n.at <= Date.now() && !seen.includes(n.key)); if (!due.length) return;
  const n = due[0]; localStorage.setItem(SEEN, JSON.stringify([...seen, n.key].slice(-100))); toast(`Lembrete: ${n.title} (${n.body})`);
  if (!native && window.Notification?.permission === 'granted' && await web?.state() !== 'push') try { new Notification(n.title, { body: n.body, icon: 'icone-192.png' }); } catch {}
}
export async function state() { const w = await web?.state(); if (w) return w; if (plugin) return (await plugin.checkPermissions().catch(() => ({}))).display === 'granted' ? 'on' : 'ask'; if (native) return 'old'; return !window.Notification ? 'open' : Notification.permission === 'granted' ? 'web' : Notification.permission === 'denied' ? 'open' : 'askweb'; }
export async function allow() { if (web?.offers()) return web.turnOn(); if (plugin) { allowed = (await plugin.requestPermissions().catch(() => ({}))).display === 'granted'; if (allowed) { await channel(); await schedule(true); } } else await window.Notification?.requestPermission(); return state(); }
export async function begin() {
  store.onChange(p => p.some(x => /^(events|tasks|habits|marks|moves|bills|cards|subjects)\//.test(x)) && (web ? web.changed() : later())); web?.begin(() => upcoming(Date.now() + 1000, 30)); setInterval(look, 20000); if (!plugin) return;
  // Ao sair do planner agenda na hora; ao voltar confere tudo, inclusive o que veio de outro aparelho.
  document.addEventListener('visibilitychange', async () => { if (document.hidden) return schedule(); allowed = await state() === 'on'; schedule(true); });
  allowed = await state() === 'on'; if (allowed) { await channel(); schedule(true); }
}
