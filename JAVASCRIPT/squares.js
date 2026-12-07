// Page background of square tiles that pop up in 3D and sink back down, at random
// and near the pointer. Also moves the glass panel's sheen to follow the pointer.
//
// Kept light: the flat grid is drawn once into an offscreen canvas and copied each
// frame; only the squares that are actually raised get computed and drawn; frames
// run at about 30 per second and stop entirely while the tab is hidden.
(function () {
  const canvas = document.getElementById('squares');
  const content = document.querySelector('.wrap');
  if (!canvas || !content) return;
  const ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const CELL = 34, SIZE = 28;           // grid spacing, square size
  const HEIGHT = 12;                     // how far a square rises at full lift
  const POP = 1100;                      // ms for one rise-and-fall
  const REACH = 130;                     // pointer radius that lifts squares
  const FRAME = 1000 / 30;               // ~30 fps
  const BASE = 0.06;                     // flat square opacity

  let cols = 0, rows = 0, cells = [], w = 0, h = 0, dpr = 1;
  let mx = -1e4, my = -1e4;
  const live = new Set();                // squares currently raised or settling
  const layer = document.createElement('canvas');
  const lctx = layer.getContext('2d');

  function build() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    canvas.width = layer.width = Math.round(w * dpr);
    canvas.height = layer.height = Math.round(h * dpr);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = Math.ceil(w / CELL); rows = Math.ceil(h / CELL);
    cells = [];
    live.clear();
    lctx.fillStyle = 'rgba(255,255,255,' + BASE + ')';
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * CELL + CELL / 2, y = r * CELL + CELL / 2;
        cells.push({ x, y, start: -1e9, hover: 0, lift: 0 });
        lctx.fillRect(x - SIZE / 2, y - SIZE / 2, SIZE, SIZE);
      }
    }
  }

  // Rise quickly, hold briefly, settle back down
  function popCurve(p) {
    if (p <= 0 || p >= 1) return 0;
    if (p < 0.25) return 1 - Math.pow(1 - p / 0.25, 3);
    if (p < 0.4) return 1;
    const q = (p - 0.4) / 0.6;
    return 1 - q * q * (3 - 2 * q);
  }

  function quad(a, b, c, d, alpha) {
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]);
    ctx.fill();
  }

  // A lifted square: its top moves up-left and the right and bottom sides show,
  // so it reads as a block rising off the page.
  function block(c) {
    const s = SIZE, lift = c.lift;
    const bx = c.x - s / 2, by = c.y - s / 2;
    const tx = bx - lift * HEIGHT * 0.6, ty = by - lift * HEIGHT;
    const top = BASE + lift * 0.8;
    quad([bx + s, by], [bx + s, by + s], [tx + s, ty + s], [tx + s, ty], top * 0.45);
    quad([bx, by + s], [bx + s, by + s], [tx + s, ty + s], [tx, ty + s], top * 0.25);
    ctx.globalAlpha = top;
    ctx.fillRect(tx, ty, s, s);
  }

  function update(now) {
    // Squares within reach of the pointer join the live set
    if (mx > -1e3) {
      const c0 = Math.max(0, Math.floor((mx - REACH) / CELL)), c1 = Math.min(cols - 1, Math.floor((mx + REACH) / CELL));
      const r0 = Math.max(0, Math.floor((my - REACH) / CELL)), r1 = Math.min(rows - 1, Math.floor((my + REACH) / CELL));
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) live.add(cells[r * cols + c]);
    }
    const raised = [];
    live.forEach(c => {
      const near = Math.max(0, 1 - Math.hypot(c.x - mx, c.y - my) / REACH);
      c.hover += (near - c.hover) * 0.22;   // larger step to match the lower frame rate
      if (c.hover < 0.005) c.hover = 0;
      c.lift = Math.max(popCurve((now - c.start) / POP), c.hover);
      if (c.lift > 0.02) raised.push(c);
      else if (!c.hover && now - c.start > POP) live.delete(c);
    });
    return raised;
  }

  function draw(now) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(layer, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const raised = update(now);
    if (!raised.length) return;
    // Remove the flat tiles under raised squares, then draw lowest first
    raised.forEach(c => ctx.clearRect(c.x - SIZE / 2, c.y - SIZE / 2, SIZE, SIZE));
    ctx.fillStyle = '#fff';
    raised.sort((a, b) => a.lift - b.lift).forEach(block);
    ctx.globalAlpha = 1;
  }

  let lastFrame = 0, lastPop = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (now - lastFrame < FRAME) return;
    lastFrame = now;
    if (now - lastPop > 90 && cells.length) { // pop a few random squares
      lastPop = now;
      for (let i = 0; i < 4; i++) {
        const c = cells[Math.floor(Math.random() * cells.length)];
        if (now - c.start > POP) { c.start = now; live.add(c); }
      }
    }
    draw(now);
  }

  let sheenQueued = false;
  addEventListener('mousemove', e => {
    mx = e.clientX; my = e.clientY;
    if (sheenQueued) return;
    sheenQueued = true;
    requestAnimationFrame(() => {
      sheenQueued = false;
      const r = content.getBoundingClientRect();
      content.style.setProperty('--gx', (mx - r.left) + 'px');
      content.style.setProperty('--gy', (my - r.top) + 'px');
    });
  }, { passive: true });
  document.addEventListener('mouseleave', () => { mx = my = -1e4; });
  let t;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { build(); draw(performance.now()); }, 150); });
  build();
  if (still) draw(0); else requestAnimationFrame(frame);
})();
