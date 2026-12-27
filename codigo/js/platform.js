// Diferenças entre o navegador e o aplicativo Android.
export const native = !!window.Capacitor?.isNativePlatform?.();
const b64 = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(b); });
/* Entrega um arquivo: baixa no computador, abre "compartilhar" no Android. */
export async function saveFile(filename, data) {
  const blob = data instanceof Blob ? data : new Blob([data]);
  if (native) {
    const { Filesystem, Share } = window.Capacitor.Plugins;
    const { uri } = await Filesystem.writeFile({ path: filename, data: await b64(blob), directory: 'CACHE' });
    try { await Share.share({ title: filename, files: [uri] }); } catch { throw { code: 'declined' }; }
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
/* Cor dos ícones do Android sobre a página: DARK são ícones claros, LIGHT são ícones escuros. */
export function bars(top, bottom) {
  const b = native && window.Capacitor.Plugins?.SystemBars; if (!b) return;
  b.setStyle({ style: top, bar: 'StatusBar' }).catch(() => {}); b.setStyle({ style: bottom, bar: 'NavigationBar' }).catch(() => {});
}
