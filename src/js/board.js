// Инструменты висят на крючках как маятники: слегка качаются от курсора,
// их можно снять мышью, отпущенный возвращается на место. Углы в градусах, расстояния в пикселях.
const STIFF = 60, DAMP = 5;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function initBoard() {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const tools = [...document.querySelectorAll('.tool')].map(el => ({ el, x: 0, y: 0, vx: 0, a: 0, w: 0, grab: null }));
  let frame = 0, last = 0;

  // true, пока инструмент движется
  function step(t, dt) {
    if (calm.matches) {
      t.vx = t.a = t.w = 0;
      if (t.grab) return true;
      t.x = t.y = 0;
      t.el.classList.remove('off');
      return false;
    }
    t.vx *= Math.exp(-dt * 10);
    const target = t.grab ? clamp(t.vx * 0.02, -25, 25) : 0;
    t.w += ((target - t.a) * STIFF - t.w * DAMP) * dt;
    t.a += t.w * dt;
    if (t.grab) return true;
    const k = Math.exp(-dt * 12);
    t.x *= k;
    t.y *= k;
    if (Math.abs(t.a) + Math.abs(t.w) + Math.abs(t.x) + Math.abs(t.y) > 0.2) return true;
    t.x = t.y = t.a = t.w = 0;
    t.el.classList.remove('off');
    return false;
  }

  function tick(now) {
    const dt = Math.min(0.032, (now - last) / 1000);
    last = now;
    let moving = false;
    for (const t of tools) {
      moving = step(t, dt) || moving;
      t.el.style.transform = `translate(${t.x}px, ${t.y}px) rotate(${t.a}deg)`;
    }
    frame = moving ? requestAnimationFrame(tick) : 0;
  }

  function wake() {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  for (const t of tools) {
    t.el.addEventListener('pointerdown', e => {
      // пальцем страницу листают, поэтому снимать можно только мышью или пером
      if (e.pointerType === 'touch' || e.button !== 0) return;
      e.preventDefault();
      t.el.setPointerCapture(e.pointerId);
      t.grab = { x: e.pageX - t.x, y: e.pageY - t.y, px: e.pageX, at: e.timeStamp };
      t.el.classList.add('off');
      wake();
    });

    t.el.addEventListener('pointermove', e => {
      if (t.grab) {
        const dt = Math.max(8, e.timeStamp - t.grab.at) / 1000;
        t.vx = 0.6 * t.vx + 0.4 * (e.pageX - t.grab.px) / dt;
        t.x = e.pageX - t.grab.x;
        t.y = e.pageY - t.grab.y;
        t.grab.px = e.pageX;
        t.grab.at = e.timeStamp;
      } else if (e.pointerType === 'mouse') {
        t.w = clamp(t.w - e.movementX * 1.5, -45, 45);
        wake();
      }
    });

    const release = () => { t.grab = null; };
    t.el.addEventListener('pointerup', release);
    t.el.addEventListener('pointercancel', release);
  }
}
