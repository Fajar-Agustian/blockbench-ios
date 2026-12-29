// WebView tidak bisa mengunduh blob: simpan ke cache lalu buka lembar Bagikan.
(() => {
  const P = window.Capacitor?.Plugins;
  if (!window.Capacitor?.isNativePlatform?.()) return;
  const kirim = async (a) => {
    try {
      const blob = await (await fetch(a.href)).blob();
      const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
      const { uri } = await P.Filesystem.writeFile({ path: a.download || 'model', data, directory: 'CACHE' });
      await P.Share.share({ title: a.download, files: [uri] });
    } catch (e) { if (!/cancel/i.test(e.message)) console.error('Gagal menyimpan', e); }
  };
  const cocok = (a) => a.hasAttribute('download') && /^(blob|data):/.test(a.href);
  const klik = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () { cocok(this) ? kirim(this) : klik.call(this); };
  const picu = HTMLAnchorElement.prototype.dispatchEvent;
  HTMLAnchorElement.prototype.dispatchEvent = function (e) { if (e.type === 'click' && cocok(this)) { kirim(this); return true; } return picu.call(this, e); };
})();
