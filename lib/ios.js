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
// Tab bar bawah: tekan lalu geser, gelembung kaca mengikuti jari.
(() => {
  let s = null, telan = false;
  const item = (bar) => [...bar.children].filter((e) => e.offsetWidth && e !== s?.lens);
  const dekat = (x) => item(s.bar).reduce((a, b) => {
    const j = (e) => Math.abs(e.getBoundingClientRect().left + e.offsetWidth / 2 - x);
    return j(b) < j(a) ? b : a;
  });
  const taruh = (x, regang = 0) => {
    const r = s.bar.getBoundingClientRect(), w = s.lens.offsetWidth;
    const kiri = Math.min(Math.max(x - w / 2, r.left - 6), r.right - w + 6);
    s.lens.style.transform = `translate(${kiri}px,${r.top - 6}px) scale(${1 + regang},${1 - regang / 2})`;
    const h = dekat(x);
    item(s.bar).forEach((e) => e.classList.toggle('ios_hover', e === h));
  };
  document.addEventListener('pointerdown', (e) => {
    const bar = e.target.closest?.('#panel_selector_bar');
    if (!bar || s) return;
    const lens = document.createElement('div');
    lens.id = 'ios_lens';
    document.body.append(lens);
    s = { bar, lens, x0: e.clientX, x: e.clientX, geser: false, id: e.pointerId };
    taruh(e.clientX);
  }, true);
  document.addEventListener('pointermove', (e) => {
    if (!s || e.pointerId !== s.id) return;
    if (Math.abs(e.clientX - s.x0) > 8) s.geser = true;
    taruh(e.clientX, Math.min(Math.abs(e.clientX - s.x) / 80, .25));
    s.x = e.clientX;
  }, true);
  const lepas = (e) => {
    if (!s || e.pointerId !== s.id) return;
    const { bar, lens, geser } = s, h = dekat(e.clientX), r = h.getBoundingClientRect();
    taruh(r.left + r.width / 2);
    item(bar).forEach((x) => x.classList.remove('ios_hover'));
    s = null;
    lens.classList.add('pergi');
    setTimeout(() => lens.remove(), 300);
    if (geser && e.type === 'pointerup') {
      h.click();
      telan = true;
      setTimeout(() => (telan = false), 80);
    }
  };
  document.addEventListener('pointerup', lepas, true);
  document.addEventListener('pointercancel', lepas, true);
  // buang klik asli setelah menggeser, supaya tab awal tidak ikut terpilih
  document.addEventListener('click', (e) => { if (telan && e.isTrusted) { e.stopPropagation(); e.preventDefault(); } }, true);
})();
