// Инструменты висят на крючках как маятники: качаются от курсора, снимаются мышью,
// мимо крючка — падают на полку. Углы в градусах, расстояния в пикселях.
const STIFF = 60, DAMP = 2, GRAVITY = 2600, SNAP = 80;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function initBoard(board, dict) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const ledge = document.getElementById('ledge');
  const count = document.getElementById('count');
  const reset = document.getElementById('reset');
  const tools = [...board.querySelectorAll('.tool')].map(el => ({
    el, x: 0, y: 0, vx: 0, vy: 0, a: 0, w: 0, mode: 'hang',
  }));
  let frame = 0, last = 0;

  function renderCount() {
    const d = dict();
    const hung = tools.filter(t => t.mode === 'hang').length;
    count.textContent = `${d.count} ${hung} ${d.of} ${tools.length}`;
    reset.hidden = hung === tools.length;
  }

  // положение крючка и пола относительно доски; transform сюда не попадает
  function place(t) {
    const hang = t.el.parentElement.getBoundingClientRect();
    const b = board.getBoundingClientRect();
    return {
      hookX: hang.left + hang.width / 2 - b.left,
      width: b.width,
      floor: ledge.getBoundingClientRect().top - hang.top - hang.height * 0.07 - hang.width * 0.36,
    };
  }

  // true, пока инструмент движется
  function step(t, dt) {
    if (t.mode === 'rest') return false;
    if (t.mode === 'fall') {
      const { hookX, width, floor } = place(t);
      const side = hookX + t.x > width / 2 ? 90 : -90;
      t.vy += GRAVITY * dt;
      t.y += t.vy * dt;
      t.x = clamp(t.x + t.vx * dt, 24 - hookX, width - 24 - hookX);
      t.a += (side - t.a) * Math.min(1, dt * 9);
      if (t.y >= floor) {
        t.y = floor;
        t.vy *= -0.32;
        t.vx *= 0.5;
        if (Math.abs(t.vy) < 90) t.vy = 0;
        if (!t.vy && Math.abs(side - t.a) < 0.5) {
          t.a = side;
          t.mode = 'rest';
        }
      }
      return true;
    }
    let target = 0;
    if (t.mode === 'drag') {
      target = clamp(t.vx * 0.04, -50, 50);
      t.vx *= Math.exp(-dt * 10);
    } else {
      const k = Math.exp(-dt * 16);
      t.x *= k;
      t.y *= k;
    }
    t.w += ((target - t.a) * STIFF - t.w * DAMP) * dt;
    t.a += t.w * dt;
    if (t.mode === 'drag') return true;
    if (Math.abs(t.a) + Math.abs(t.w) + Math.abs(t.x) + Math.abs(t.y) > 0.2) return true;
    t.x = t.y = t.a = t.w = 0;
    return false;
  }

  function draw(t) {
    t.el.style.transform = `translate(${t.x}px, ${t.y}px) rotate(${t.a}deg)`;
  }

  function tick(now) {
    const dt = Math.min(0.032, (now - last) / 1000);
    last = now;
    let moving = false;
    for (const t of tools) {
      moving = step(t, dt) || moving;
      draw(t);
    }
    frame = moving ? requestAnimationFrame(tick) : 0;
  }

  function wake() {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function hang(t) {
    t.mode = 'hang';
    t.vx = t.vy = 0;
    t.a = ((t.a + 180) % 360) - 180;
    if (calm.matches) t.x = t.y = t.a = t.w = 0;
    t.el.classList.remove('off');
  }

  for (const t of tools) {
    let grab = null;

    t.el.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch') {
        // пальцем страницу листают, поэтому касание только раскачивает
        if (t.mode === 'hang' && !calm.matches) t.w += 160;
        wake();
        return;
      }
      if (e.button !== 0) return;
      e.preventDefault();
      t.el.setPointerCapture(e.pointerId);
      grab = { x: e.pageX - t.x, y: e.pageY - t.y, px: e.pageX, at: e.timeStamp };
      t.mode = 'drag';
      t.vx = 0;
      t.el.classList.add('off');
      renderCount();
      wake();
    });

    t.el.addEventListener('pointermove', e => {
      if (grab) {
        const dt = Math.max(8, e.timeStamp - grab.at) / 1000;
        t.vx = calm.matches ? 0 : 0.6 * t.vx + 0.4 * (e.pageX - grab.px) / dt;
        t.x = e.pageX - grab.x;
        t.y = e.pageY - grab.y;
        grab.px = e.pageX;
        grab.at = e.timeStamp;
      } else if (t.mode === 'hang' && e.pointerType === 'mouse' && !calm.matches) {
        t.w = clamp(t.w - e.movementX * 4, -220, 220);
        wake();
      }
    });

    const release = () => {
      if (!grab) return;
      grab = null;
      if (Math.hypot(t.x, t.y) < SNAP) {
        hang(t);
      } else {
        t.mode = 'fall';
        t.vx = clamp(t.vx, -900, 900);
        t.vy = 0;
      }
      renderCount();
    };
    t.el.addEventListener('pointerup', release);
    t.el.addEventListener('pointercancel', release);
  }

  reset.addEventListener('click', () => {
    tools.forEach(hang);
    renderCount();
    wake();
  });

  // после изменения размеров полка переезжает — лежащие инструменты падают на новую высоту
  addEventListener('resize', () => {
    for (const t of tools) if (t.mode === 'rest') t.mode = 'fall';
    wake();
  });

  if (!calm.matches) {
    tools.forEach((t, i) => { t.w = i % 2 ? 60 : -75; });
    wake();
  }
  return renderCount;
}
