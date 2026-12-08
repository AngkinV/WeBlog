/* 标题反色圆与封面网格，复用现有效果；减少动态、全局暂停或隐藏时立即撤销 RAF。 */
(function () {
  'use strict';
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  var motion = window.NPJXMotion;
  var reduced = motion ? motion.reduced : window.matchMedia('(prefers-reduced-motion: reduce)');
  var FOLLOW = 50, FADE = 90, dot = null, raf = 0, last = 0;
  var toX = 0, toY = 0, x = 0, y = 0, want = 0, shown = 0;
  var intro = document.querySelector('.intro'), inside = false, gx = 0, gy = 0, gRaf = 0;
  function enabled() { return fine.matches && (motion ? motion.allowed() : !reduced.matches && !document.hidden); }
  function paint() {
    if (!dot) return;
    dot.style.opacity = String(shown);
    dot.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + (.5 + shown * .5) + ')';
  }
  function clear() {
    if (raf) cancelAnimationFrame(raf);
    if (gRaf) cancelAnimationFrame(gRaf);
    raf = gRaf = 0; want = shown = 0; inside = false;
    paint();
    if (intro) intro.classList.remove('is-lit');
  }
  function frame(now) {
    raf = 0;
    if (!enabled()) { clear(); return; }
    var dt = Math.min(now - last, 50); last = now;
    var move = 1 - Math.exp(-dt / FOLLOW), fade = 1 - Math.exp(-dt / FADE);
    x += (toX - x) * move; y += (toY - y) * move; shown += (want - shown) * fade;
    var done = Math.abs(toX - x) + Math.abs(toY - y) < .1 && Math.abs(want - shown) < .002;
    if (done) { x = toX; y = toY; shown = want; }
    paint();
    if (!done) raf = requestAnimationFrame(frame);
  }
  function kick() {
    if (!enabled()) { clear(); return; }
    if (raf) return;
    last = performance.now(); raf = requestAnimationFrame(frame);
  }
  function hide() {
    if (!enabled()) { clear(); return; }
    if (!dot || (!want && !shown)) return;
    want = 0; kick();
  }
  document.addEventListener('pointermove', function (e) {
    var onText = e.pointerType !== 'touch' && enabled() && e.target instanceof Element && e.target.closest('[data-cursor="blend"]');
    if (!onText) { hide(); return; }
    if (!dot) {
      dot = document.createElement('div'); dot.className = 'cursor-dot'; dot.setAttribute('aria-hidden', 'true'); document.body.append(dot);
    }
    toX = e.clientX; toY = e.clientY;
    if (shown < .002) { x = toX; y = toY; }
    want = 1; kick();
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', clear);
  window.addEventListener('scroll', clear, { passive: true });
  window.addEventListener('pagehide', clear);
  document.addEventListener('focusin', clear);
  function changed() { if (!enabled()) clear(); }
  if (motion) motion.onChange(changed);
  else {
    document.addEventListener('visibilitychange', changed);
    if (reduced.addEventListener) reduced.addEventListener('change', changed);
    else if (reduced.addListener) reduced.addListener(changed);
  }
  if (fine.addEventListener) fine.addEventListener('change', changed);
  else if (fine.addListener) fine.addListener(changed);
  if (intro) {
    intro.addEventListener('pointermove', function (e) {
      inside = e.pointerType !== 'touch' && enabled();
      if (!inside) { clear(); return; }
      gx = e.clientX; gy = e.clientY;
      if (gRaf) return;
      gRaf = requestAnimationFrame(function () {
        gRaf = 0;
        if (!inside || !enabled()) return;
        var box = intro.getBoundingClientRect();
        intro.style.setProperty('--mx', (gx - box.left) + 'px'); intro.style.setProperty('--my', (gy - box.top) + 'px');
        intro.classList.add('is-lit');
      });
    }, { passive: true });
    intro.addEventListener('pointerleave', function () { inside = false; if (gRaf) cancelAnimationFrame(gRaf); gRaf = 0; intro.classList.remove('is-lit'); });
  }
})();
