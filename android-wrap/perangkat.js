// Simpan ke Downloads dan update aplikasi (hanya di APK).
(() => {
  if (!window.Capacitor?.isNativePlatform?.()) return;
  const P = window.Capacitor.Plugins.Perangkat;
  const banner = (judul, ket, tombol, aksi, lama) => {
    document.getElementById('ios_banner')?.remove();
    const d = document.createElement('div');
    d.id = 'ios_banner';
    d.innerHTML = '<div><b></b><small></small></div><button></button>';
    d.querySelector('b').textContent = judul;
    d.querySelector('small').textContent = ket;
    const t = d.querySelector('button');
    t.textContent = tombol;
    t.onclick = () => aksi(t, d);
    document.body.append(d);
    if (lama) setTimeout(() => d.remove(), lama);
  };
  const kirim = async (a) => {
    try {
      const blob = await (await fetch(a.href)).blob();
      const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
      const nama = (a.download || 'model').replace(/[\\/:*?"<>|]/g, '_');
      const mime = nama.endsWith('.png') ? 'image/png' : 'application/octet-stream';
      const { uri } = await P.simpan({ nama, mime, data });
      banner('1 unduhan selesai', nama + ' (' + (blob.size / 1024).toFixed(1) + ' KB)', 'Buka', () => P.buka({ uri, mime }).catch((e) => alert(e.message)), 6000);
    } catch (e) { alert('Gagal menyimpan: ' + e.message); }
  };
  const cocok = (a) => a.hasAttribute('download') && /^(blob|data):/.test(a.href);
  const klik = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () { cocok(this) ? kirim(this) : klik.call(this); };
  const picu = HTMLAnchorElement.prototype.dispatchEvent;
  HTMLAnchorElement.prototype.dispatchEvent = function (e) { if (e.type === 'click' && cocok(this)) { kirim(this); return true; } return picu.call(this, e); };

  window.cekUpdate = async (manual) => {
    if (!manual && localStorage.getItem('ios_notif') === '0') return;
    try {
      const { build, repo } = window.APP;
      const r = await (await fetch(`https://api.github.com/repos/${repo}/releases/latest`)).json();
      const baru = +String(r.tag_name).replace('build-', '');
      const apk = r.assets?.find((x) => x.name.endsWith('.apk'));
      if (!(baru > build) || !apk) { if (manual) alert(r.tag_name ? 'Sudah versi terbaru.' : 'Info rilis tidak ditemukan.'); return; }
      banner('Versi baru tersedia', 'Build ' + baru, 'Pasang', async (t) => {
        t.disabled = true; t.textContent = 'Mengunduh…';
        try { await P.pasang({ url: apk.browser_download_url }); } catch (e) { alert('Gagal update: ' + e.message); }
        t.disabled = false; t.textContent = 'Pasang';
      });
    } catch (e) { console.warn('Cek update gagal', e); if (manual) alert('Cek update gagal: ' + e.message); }
  };
  window.addEventListener('load', () => window.cekUpdate());
})();
