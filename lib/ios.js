// Toolbar kanan bisa digeser lewat pegangan di atasnya. Ketuk dua kali pegangan untuk reset.
(() => {
  const KEY = 'ios_toolbar_pos';
  let pos = { x: 0, y: 0 }, drag = null, last = 0;
  try { pos = JSON.parse(localStorage.getItem(KEY)) || pos; } catch (e) {}
  const set = () => { document.documentElement.style.setProperty('--tbx', pos.x + 'px'); document.documentElement.style.setProperty('--tby', pos.y + 'px'); };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(pos)); } catch (e) {} };
  set();
  document.addEventListener('pointerdown', (e) => {
    const el = e.target;
    if (!el.matches?.('.toolbar_wrapper.tools') || e.clientY - el.getBoundingClientRect().top > 26) return;
    e.preventDefault(); e.stopPropagation();
    if (Date.now() - last < 300) { pos = { x: 0, y: 0 }; set(); save(); return; }
    last = Date.now();
    const r = el.getBoundingClientRect();
    const b = (document.getElementById('preview') || document.body).getBoundingClientRect();
    drag = { b, px: e.clientX, py: e.clientY, x: pos.x, y: pos.y, r };
    el.setPointerCapture(e.pointerId);
  }, true);
  document.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const c = (v, a, b) => Math.min(Math.max(v, a), b), r = drag.r;
    pos = { x: drag.x + c(e.clientX - drag.px, drag.b.left - r.left, drag.b.right - r.right), y: drag.y + c(e.clientY - drag.py, drag.b.top - r.top, drag.b.bottom - r.bottom) };
    set();
  }, true);
  const end = () => { if (drag) { drag = null; save(); } };
  document.addEventListener('pointerup', end, true);
  document.addEventListener('pointercancel', end, true);
})();
// Tab bar bawah: kaca terangkat dari tab aktif, meluncur ke jari, lalu turun jadi pil.
(() => {
  let g = null, telan = false;
  const items = (bar) => [...bar.children].filter((e) => e.offsetWidth);
  const mid = (e) => { const r = e.getBoundingClientRect(); return r.left + r.width / 2; };
  const near = (bar, x) => items(bar).reduce((a, b) => (Math.abs(mid(b) - x) < Math.abs(mid(a) - x) ? b : a));
  const frame = () => {
    if (!g) return;
    const r = g.bar.getBoundingClientRect();
    const tx = Math.min(Math.max(g.tx, r.left + g.w / 2), r.right - g.w / 2);
    g.v = (g.v + (tx - g.x) * .12) * .7; g.x += g.v;
    const diam = !g.tahan && Math.abs(tx - g.x) < 3 && Math.abs(g.v) < 1;
    g.l += ((diam ? 0 : 1) - g.l) * .22;
    const s = Math.min(Math.abs(g.v) / 40, .3);
    const w = g.w * (1 + .2 * g.l + s), h = g.h + (r.height + 16 - g.h) * g.l - s * 14;
    Object.assign(g.el.style, { width: w + 'px', height: h + 'px', transform: `translate(${g.x - w / 2}px,${r.top + r.height / 2 - h / 2}px)` });
    g.el.style.setProperty('--l', g.l);
    const dekat = near(g.bar, g.x);
    items(g.bar).forEach((e) => e.classList.toggle('ios_hover', e === dekat && g.l > .3));
    if (diam && g.l < .03) return selesai();
    g.raf = requestAnimationFrame(frame);
  };
  const selesai = () => {
    cancelAnimationFrame(g.raf); g.el.remove(); g.bar.classList.remove('ios_drag');
    items(g.bar).forEach((e) => e.classList.remove('ios_hover')); g = null;
  };
  document.addEventListener('pointerdown', (e) => {
    const bar = e.target.closest?.('#panel_selector_bar');
    if (!bar) return;
    if (g) selesai();
    const asal = items(bar).find((x) => x.classList.contains('selected')) || near(bar, e.clientX);
    const r = asal.getBoundingClientRect(), el = document.createElement('div');
    el.id = 'ios_lens'; document.body.append(el); bar.classList.add('ios_drag');
    g = { bar, el, id: e.pointerId, x0: e.clientX, x: mid(asal), tx: mid(asal), v: 0, l: 0, w: r.width, h: r.height, tahan: true, geser: false };
    g.tx = e.clientX;
    frame();
  }, true);
  document.addEventListener('pointermove', (e) => {
    if (!g?.tahan || e.pointerId !== g.id) return;
    if (Math.abs(e.clientX - g.x0) > 8) g.geser = true;
    g.tx = e.clientX;
  }, true);
  const lepas = (e) => {
    if (!g?.tahan || e.pointerId !== g.id) return;
    const t = near(g.bar, e.type === 'pointerup' ? e.clientX : g.x0);
    g.tahan = false; g.tx = mid(t);
    if (g.geser && e.type === 'pointerup') { t.click(); telan = true; setTimeout(() => (telan = false), 80); }
  };
  document.addEventListener('pointerup', lepas, true);
  document.addEventListener('pointercancel', lepas, true);
  document.addEventListener('click', (e) => { if (telan && e.isTrusted) { e.stopPropagation(); e.preventDefault(); } }, true);
})();
// Tampilan: tema + splash art dari galeri. Semua tersimpan di perangkat.
(() => {
  const KEY = 'ios_look';
  let c = { tema: 'ios', warna: '#8b5cf6', terang: false, gelap: 20, opasitas: 100, zoom: 100, x: 50, y: 50 };
  try { Object.assign(c, JSON.parse(localStorage.getItem(KEY))); } catch (e) {}
  let foto = null;
  const simpan = () => { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {} };
  const db = () => new Promise((ok, no) => { const q = indexedDB.open('ios_look', 1); q.onupgradeneeded = () => q.result.createObjectStore('f'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
  const io = async (mode, fn) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('f', mode), q = fn(t.objectStore('f')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); };

  const VARS = ['back', 'dark', 'frame', 'ui', 'elevated', 'button', 'selected', 'border', 'accent', 'accent_text', 'text', 'light', 'subtle_text', 'checkerboard', 'grid'];
  const palet = (a, terang) => {
    const m = (p, dasar) => `color-mix(in srgb,${a} ${p}%,${dasar})`;
    const n = parseInt(a.slice(1), 16), lum = .299 * (n >> 16) + .587 * ((n >> 8) & 255) + .114 * (n & 255);
    const dasar = terang ? ['#f2f2f7', '#fff', '#fff', '#e9e9ee', '#dcdce1', '#c9c9ce'] : ['#000', '#1c1c1e', '#2c2c2e', '#3a3a3c', '#48484a', '#38383a'];
    const [back, ui, elevated, button, selected, border] = dasar.map((d, i) => m([8, 10, 12, 18, 30, 22][i], d));
    return [back, back, back, ui, elevated, button, selected, border, a, lum > 160 ? '#000' : '#fff', terang ? '#1c1c1e' : '#ebebf0', terang ? '#000' : '#fff', terang ? '#6c6c70' : '#98989f', ui, border];
  };
  const tema = () => {
    const b = document.body;
    const p = { light: () => palet('#007aff', true), strawberry: () => palet('#e8356d', true), custom: () => palet(c.warna, c.terang) }[c.tema];
    VARS.forEach((v, i) => (p ? b.style.setProperty('--color-' + v, p()[i]) : b.style.removeProperty('--color-' + v)));
  };

  const gaya = (el) => {
    el.querySelector('i.f').style.cssText = `background-image:url(${foto});background-position:${c.x}% ${c.y}%;transform-origin:${c.x}% ${c.y}%;transform:scale(${c.zoom / 100});opacity:${c.opasitas / 100}`;
    el.querySelector('i.g').style.opacity = c.gelap / 100;
  };
  const pasang = () => {
    const wadah = document.querySelector('#start_screen content');
    if (!wadah) return;
    let k = document.getElementById('ios_splash');
    if (!k) {
      k = document.createElement('div'); k.id = 'ios_splash';
      k.innerHTML = '<div class="ios_art"><i class="f"></i><i class="g"></i></div><div class="ios_aksi"><button>Info jar.a</button><button>Atur tampilan</button></div>';
      const [info, atur] = k.querySelectorAll('button');
      info.onclick = () => window.infoJar(); atur.onclick = buka;
      wadah.prepend(k);
    }
    k.classList.toggle('kosong', !foto);
    document.body.classList.toggle('ios_has_splash', !!foto);
    if (foto) gaya(k);
  };

  function buka() {
    if (document.getElementById('ios_look')) return;
    const d = document.createElement('div'); d.id = 'ios_look';
    const slider = (k, nama, min, max) => `<label class="baris"><span>${nama}</span><input type="range" data-k="${k}" min="${min}" max="${max}" value="${c[k]}"></label>`;
    d.innerHTML = `<div class="sheet"><div class="atas"><h2>Tampilan</h2><button data-x>Selesai</button></div>
      <h3>Tema</h3><div class="segmen">${[['light', 'Terang'], ['ios', 'iOS'], ['strawberry', 'Strawberry'], ['custom', 'Custom']].map(([v, n]) => `<button data-t="${v}">${n}</button>`).join('')}</div>
      <div class="custom grup"><div class="swatch">${['#0a84ff', '#8b5cf6', '#ec4899', '#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6'].map((w) => `<button data-w="${w}" style="background:${w}" aria-label="${w}"></button>`).join('')}<input type="color" value="${c.warna}" aria-label="Warna lain"></div>
      <label class="baris"><span>Latar terang</span><input type="checkbox" ${c.terang ? 'checked' : ''}></label></div>
      <h3>Ikon di layar utama</h3><div class="grup">${[['IkonDefault', 'default', 'Default'], ['IkonDark', 'dark', 'Dark']].map(([v, f, n]) => `<button class="baris" data-i="${v}"><img src="assets/ikon_${f}.png" alt=""><span>${n}</span><i class="material-icons">check</i></button>`).join('')}</div>
      <h3>Splash art</h3><div class="grup"><div class="ios_art"><i class="f"></i><i class="g"></i></div>
      ${slider('zoom', 'Perbesar', 100, 300)}${slider('gelap', 'Kegelapan', 0, 90)}${slider('opasitas', 'Opacity', 10, 100)}
      <label class="baris aksi"><span>Pilih foto</span><input type="file" accept="image/*" hidden></label><button class="baris hapus" data-h>Hapus foto</button></div>
      <p>Geser foto di pratinjau untuk mengatur posisinya.</p></div>`;
    document.body.append(d);
    const art = d.querySelector('.ios_art');
    const segar = () => {
      tema(); pasang(); if (foto) gaya(d); art.classList.toggle('kosong', !foto);
      d.querySelectorAll('[data-t]').forEach((b) => b.classList.toggle('on', b.dataset.t === c.tema));
      d.querySelector('.custom').hidden = c.tema !== 'custom';
    };
    const native = window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins.Perangkat : null;
    const tandai = (n) => d.querySelectorAll('[data-i]').forEach((b) => b.classList.toggle('dipilih', b.dataset.i === n));
    native?.ikon().then((r) => tandai(r.nama)).catch((e) => console.warn(e));
    d.onclick = async (e) => {
      const t = e.target;
      const ik = t.closest('[data-i]');
      if (ik) {
        if (!native) return alert('Ganti ikon hanya bisa di APK.');
        try { await native.gantiIkon({ nama: ik.dataset.i }); tandai(ik.dataset.i); }
        catch (err) { alert('Gagal ganti ikon: ' + err.message); }
        return;
      }
      if (t === d || t.hasAttribute('data-x')) return d.remove();
      if (t.dataset.t) c.tema = t.dataset.t;
      else if (t.dataset.w) c.warna = t.dataset.w;
      else if (t.hasAttribute('data-h')) {
        await io('readwrite', (s) => s.delete('splash')); foto = null;
        art.querySelector('i.f').style.cssText = ''; art.querySelector('i.g').style.opacity = 0;
      } else return;
      simpan(); segar();
    };
    d.oninput = (e) => {
      const t = e.target;
      if (t.dataset.k) c[t.dataset.k] = +t.value;
      else if (t.type === 'color') c.warna = t.value;
      else if (t.type === 'checkbox') c.terang = t.checked;
      else return;
      simpan(); segar();
    };
    d.querySelector('input[type=file]').onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const img = await createImageBitmap(file), s = Math.min(1, 1600 / Math.max(img.width, img.height));
        const cv = document.createElement('canvas'); cv.width = img.width * s; cv.height = img.height * s;
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        const data = cv.toDataURL('image/jpeg', .88);
        await io('readwrite', (o) => o.put(data, 'splash'));
        navigator.storage?.persist?.();
        foto = data; Object.assign(c, { x: 50, y: 50, zoom: 100 }); d.querySelector('[data-k=zoom]').value = 100;
        simpan(); segar();
      } catch (err) { alert('Foto gagal disimpan: ' + err.message); }
    };
    let p = null;
    art.onpointerdown = (e) => { p = [e.clientX, e.clientY]; art.setPointerCapture(e.pointerId); };
    art.onpointermove = (e) => {
      if (!p || !foto) return;
      const z = c.zoom / 100, batas = (v) => Math.min(100, Math.max(0, v));
      c.x = batas(c.x - ((e.clientX - p[0]) / art.offsetWidth) * 120 / z);
      c.y = batas(c.y - ((e.clientY - p[1]) / art.offsetHeight) * 120 / z);
      p = [e.clientX, e.clientY]; segar();
    };
    art.onpointerup = art.onpointercancel = () => { p = null; simpan(); };
    segar();
  }

  const mulai = async () => {
    tema();
    try { foto = (await io('readonly', (s) => s.get('splash'))) || null; } catch (e) { console.warn(e); }
    pasang();
    new MutationObserver(() => { if (!document.getElementById('ios_splash')) pasang(); }).observe(document.body, { childList: true, subtree: true });
    try {
      const t = BarItems.theme_window;
      t.click = buka; t.name = 'Tampilan & splash art...';
      MenuBar.addAction(new Action('ios_info', { name: 'Info jar.a', icon: 'person', click: () => window.infoJar() }), 'help');
    } catch (e) { console.warn(e); }
  };
  document.readyState === 'complete' ? mulai() : addEventListener('load', mulai);
})();
// Halaman info pembuat versi ini.
(() => {
  // Ikon tanpa link tampil tapi belum bisa ditekan; isi link-nya untuk mengaktifkan.
  const MEDIA = [['Instagram', 'fa-brands fa-instagram', ''], ['TikTok', 'fa-brands fa-tiktok', 'https://www.tiktok.com/@jar.a_'], ['Discord', 'fa-brands fa-discord', ''], ['X', 'fa-brands fa-x-twitter', '']];
  const baris = (id, ikon, nama, ket = '') => `<button class="baris" data-b="${id}"><i class="material-icons">${ikon}</i><span>${nama}</span><small>${ket}</small><i class="material-icons maju">chevron_right</i></button>`;
  window.infoJar = () => {
    if (document.getElementById('ios_info')) return;
    const repo = window.APP?.repo;
    const d = document.createElement('div'); d.id = 'ios_info';
    const sosmed = MEDIA.map(([n, i, u]) => `<button class="baris" ${u ? `data-u="${u}"` : 'disabled'}><i class="${i}"></i><span>${n}</span>${u ? '<i class="material-icons maju">chevron_right</i>' : '<small>Belum ada</small>'}</button>`).join('');
    d.innerHTML = `<div class="isi"><button data-b="tutup" class="kembali"><i class="material-icons">chevron_left</i>Kembali</button><h2>Info</h2>
      <div class="grup"><div class="baris profil"><img src="assets/jar.jpg" alt="Foto jar.a"><span><b>jar.a</b><small>Pembuat versi iOS ini</small></span></div></div>
      <h3>Media sosial</h3><div class="grup">${sosmed}</div>
      <h3>Pembaruan</h3><div class="grup">${baris('cek', 'cloud_download', 'Cari versi baru', window.APP ? 'Build ' + window.APP.build : '')}
      <label class="baris"><i class="material-icons">notifications</i><span>Beri tahu saat ada pembaruan</span><input type="checkbox" ${localStorage.getItem('ios_notif') === '0' ? '' : 'checked'}></label></div>
      <h3>Lainnya</h3><div class="grup">${repo ? baris('lapor', 'error', 'Laporkan masalah') + baris('repo', 'public', 'Halaman proyek') : ''}${baris('lisensi', 'layers', 'Lisensi', 'GPL-3.0')}${baris('asli', 'info', 'Tentang Blockbench asli')}</div>
      <p>Berbasis Blockbench karya JannisX11 dan kontributor.</p></div>`;
    d.querySelector('input').onchange = (e) => localStorage.setItem('ios_notif', e.target.checked ? '1' : '0');
    d.onclick = (e) => {
      const t = e.target.closest('button');
      if (!t) return;
      const buka = (u) => Blockbench.openLink(u), b = t.dataset.b;
      if (t.dataset.u) buka(t.dataset.u);
      else if (b === 'tutup') d.remove();
      else if (b === 'cek') window.cekUpdate ? window.cekUpdate(true) : alert('Cek versi baru hanya tersedia di APK.');
      else if (b === 'lapor') buka(`https://github.com/${repo}/issues/new`);
      else if (b === 'repo') buka(`https://github.com/${repo}`);
      else if (b === 'lisensi') buka('https://www.gnu.org/licenses/gpl-3.0.html');
      else if (b === 'asli') { d.remove(); BarItems.about_window.click(); }
    };
    document.body.append(d);
  };
})();
