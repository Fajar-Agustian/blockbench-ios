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
