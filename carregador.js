/* Carregador do My Life Planner. É a única parte fixa no site e no APK.
   Busca no Supabase a versão mais nova das telas, confere se chegou inteira, guarda no aparelho e abre.
   Sem internet, abre a última guardada. Se uma versão nova não abrir, volta sozinho para a anterior. */
(async () => {
  const BANCO = 'https://dsppddgaraonlnbechju.supabase.co', CHAVE = 'sb_publishable_fo1arG7pTexoi289sawfsw_liFo0Aeg';
  const APK = 1;       // aumentar só quando a parte Android mudar
  const EMBUTIDA = 1;  // versão que vem junto, em telas.json
  const ls = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { return null; } };
  const bad = () => { try { return JSON.parse(ls('mlp-ruins')) || []; } catch { return []; } };

  let dbp = null;
  const db = () => dbp ??= new Promise((ok, no) => { const r = indexedDB.open('mlp-telas', 1); r.onupgradeneeded = () => r.result.createObjectStore('v'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const read = async k => { const q = (await db()).transaction('v').objectStore('v').get(k); return new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); };
  const write = async list => { const t = (await db()).transaction('v', 'readwrite'); for (const [k, v] of list) t.objectStore('v').put(v, k); return new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); }); };

  const ask = async q => { const r = await fetch(BANCO + '/rest/v1/telas?' + q, { headers: { apikey: CHAVE }, cache: 'no-store' }); if (!r.ok) throw new Error('telas ' + r.status); return (await r.json())[0]; };
  const sha = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('');

  let now = await read('atual').catch(() => null), old = await read('antes').catch(() => null), running = null, found = 0, last = 0;
  const waiting = [];
  const good = () => { const b = bad(); return [now, old].filter(v => v && !b.includes(v.versao)).sort((x, y) => y.versao - x.versao); };
  async function check() { // procura versão nova e guarda; devolve o número dela
    last = Date.now(); const best = Math.max(EMBUTIDA, now?.versao || 0, running?.versao || 0);
    const top = await ask('select=versao,soma&order=versao.desc&limit=1');
    if (!top || top.versao <= best || bad().includes(top.versao)) return 0;
    const { conteudo } = await ask('select=conteudo&versao=eq.' + top.versao);
    if (await sha(conteudo) !== top.soma) throw new Error('download incompleto');
    const next = { versao: top.versao, conteudo }; const keep = good()[0] || null; // nunca troca uma versão boa por uma que não abriu
    await write([['atual', next], ['antes', keep]]).catch(() => {}); old = keep; now = next; return next.versao;
  }
  async function choose() {
    const v = good()[0]; if (v?.versao >= EMBUTIDA) return v;
    return { versao: EMBUTIDA, conteudo: await (await fetch('telas.json')).text() };
  }
  const message = t => { document.body.innerHTML = '<p style="font:500 18px/1.5 system-ui;max-width:420px;margin:20vh auto;padding:0 20px;color:#35101f"></p>'; document.body.firstChild.textContent = t; };

  // Versão que travou ao abrir duas vezes seguidas não é usada de novo.
  const tried = (ls('mlp-tentando') || '').split(':');
  if (+tried[1] >= 2) reject(+tried[0]);
  function reject(v) { if (v !== EMBUTIDA) ls('mlp-ruins', JSON.stringify([...new Set([...bad(), v])].slice(-20))); ls('mlp-tentando', null); }

  // Espera um pouco pela versão nova; com internet lenta, abre a que já tem e avisa depois.
  const first = check().catch(() => 0);
  await Promise.race([first, new Promise(r => setTimeout(r, 2500))]);

  let ready = false;
  try { running = await choose(); } catch { return message('Não consegui abrir o planner. Confira a internet e abra de novo.'); }
  const fail = () => { if (ready) return; ready = true; reject(running.versao); running.versao === EMBUTIDA ? message('O planner não conseguiu abrir. Feche e abra de novo.') : location.reload(); };
  addEventListener('error', e => { if (e instanceof ErrorEvent) fail(); });
  setTimeout(fail, 20000);
  ls('mlp-tentando', running.versao + ':' + ((+tried[0] === running.versao ? +tried[1] : 0) + 1));

  window.telas = {
    versao: running.versao, apk: APK,
    pronto() { ready = true; ls('mlp-tentando', null); },
    quandoNova(fn) { waiting.push(fn); if (found) fn(found); },
  };
  const tell = v => { if (v && v !== running.versao) { found = v; waiting.forEach(fn => fn(v)); } };
  first.then(tell);
  const again = () => { if (!document.hidden && Date.now() - last > 600000) check().then(tell, () => {}); };
  document.addEventListener('visibilitychange', again); setInterval(again, 900000);

  try {
    const t = JSON.parse(running.conteudo);
    const st = document.createElement('style'); st.textContent = t.css; document.head.append(st); document.body.innerHTML = t.html;
    for (const code of t.libs) { const s = document.createElement('script'); s.textContent = code; document.body.append(s); }
    const s = document.createElement('script'); s.type = 'module'; s.textContent = t.js; document.body.append(s);
  } catch { fail(); }

  if (!window.Capacitor?.isNativePlatform?.() && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
