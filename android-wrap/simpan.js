// WebView tidak bisa mengunduh blob: simpan ke cache lalu buka lembar Bagikan.
(() => {
  const P = window.Capacitor?.Plugins;
  if (!window.Capacitor?.isNativePlatform?.()) return;
  const kirim = async (a) => {
    try {
      const blob = await (await fetch(a.href)).blob();
      const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
      const nama = (a.download || 'model').replace(/[\\/:*?"<>|]/g, '_');
      let tersimpan = false;
      try {
        await P.Filesystem.requestPermissions();
        await P.Filesystem.writeFile({ path: 'Blockbench/' + nama, data, directory: 'DOCUMENTS', recursive: true });
        tersimpan = true;
        window.Blockbench?.showQuickMessage('Tersimpan di Documents/Blockbench/' + nama, 3000);
      } catch (e) { console.warn(e); }
      const { uri } = await P.Filesystem.writeFile({ path: nama, data, directory: 'CACHE' });
      if (!tersimpan || confirm('Tersimpan di Documents/Blockbench. Bagikan juga?')) await P.Share.share({ title: nama, files: [uri] });
    } catch (e) { if (!/cancel/i.test(e.message)) alert('Gagal menyimpan: ' + e.message); }
  };
  const cocok = (a) => a.hasAttribute('download') && /^(blob|data):/.test(a.href);
  const klik = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () { cocok(this) ? kirim(this) : klik.call(this); };
  const picu = HTMLAnchorElement.prototype.dispatchEvent;
  HTMLAnchorElement.prototype.dispatchEvent = function (e) { if (e.type === 'click' && cocok(this)) { kirim(this); return true; } return picu.call(this, e); };
})();
