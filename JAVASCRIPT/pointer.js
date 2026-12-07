// Lightweight custom pointer: a dot, a ring that trails behind it (eased by a CSS
// transition, no animation loop), a larger ring over links and a ripple on click.
// Three elements in total; nothing runs while the mouse is still. Mouse devices only.
(function () {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const html = document.documentElement;
  const make = cls => { const el = document.createElement('div'); el.className = cls; document.body.appendChild(el); return el; };
  const dot = make('cur-dot'), ring = make('cur-ring'), rip = make('cur-ripple');
  html.classList.add('has-pointer', 'cur-out'); // hidden until the mouse first moves

  let x = 0, y = 0, overLink = false, pressed = false, queued = false;
  function place() {
    queued = false;
    const t = 'translate(' + x + 'px,' + y + 'px)';
    dot.style.transform = t;
    ring.style.transform = t + ' scale(' + (pressed ? 0.65 : overLink ? 1.7 : 1) + ')';
  }
  const update = () => { if (!queued) { queued = true; requestAnimationFrame(place); } };

  document.addEventListener('mousemove', e => {
    x = e.clientX; y = e.clientY;
    html.classList.remove('cur-out');
    update();
  }, { passive: true });

  document.addEventListener('mouseover', e => {
    const now = !!e.target.closest('a, button');
    if (now !== overLink) { overLink = now; update(); }
  });
  document.addEventListener('mouseleave', () => html.classList.add('cur-out'));
  document.addEventListener('mousedown', () => { pressed = true; update(); });
  document.addEventListener('mouseup', () => { pressed = false; update(); });

  // Reuse one ripple element: move it and restart its CSS animation
  document.addEventListener('click', e => {
    rip.style.left = e.clientX + 'px';
    rip.style.top = e.clientY + 'px';
    rip.classList.remove('go');
    void rip.offsetWidth;
    rip.classList.add('go');
  });
})();
