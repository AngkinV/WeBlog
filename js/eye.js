/* 首页封面右边那只眼睛：和开场动画里的是同一只（同样的字符、同样的形状），留在页面上，瞳孔跟着鼠标转，偶尔眨一下。
 * 它和 opening.js 是两份独立的代码，互不依赖：改这里不会动到开场动画。
 * 系统开了“减少动态效果”时只画一张不动的；滚出屏幕或切到别的标签页时停下来不耗电。 */
(function () {
  'use strict';

  var host = document.getElementById('eye');
  if (!host) return;
  var canvas = document.createElement('canvas');
  var ctx = canvas.getContext && canvas.getContext('2d');
  if (!ctx) return;
  host.append(canvas);

  var root = document.documentElement;
  var motion = window.NPJXMotion;                        /* 统一动效门；没有它时退回自己查一次 */
  var reduced = motion ? motion.reduced : window.matchMedia('(prefers-reduced-motion: reduce)');
  var BITS = '01';
  var CODE = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ{}[]()<>/\\|=+-*&%$#@;:?!';
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  /* 颜色取自 style.css 开头的变量，切换白天 / 深夜时重新读一次 */
  var INK, INK2, MUTED, FAINT, MONO;
  function readColors() {
    var style = getComputedStyle(host), dark = root.dataset.theme === 'dark';
    function pick(name, fallback) { return style.getPropertyValue(name).trim() || fallback; }
    INK = pick('--ink', dark ? '#EDEDED' : '#0A0A0A');
    INK2 = pick('--ink-2', dark ? '#C4C4C4' : '#3D3D3D');
    MUTED = pick('--muted', dark ? '#A0A0A0' : '#666666');
    FAINT = pick('--line-2', dark ? '#3D3D3D' : '#C9C9C9');
    MONO = pick('--mono', 'monospace');
  }

  /* 画布切成一格一格，每格一个字符；眼睛的中心落在一个格子的中心 */
  var W = 0, H = 0, A, font, cw, ch, c0, r0, cols, rows, rnd, glyph;
  function layout() {
    W = host.clientWidth; H = host.clientHeight;
    if (!W || !H) return false;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    A = Math.min(W * .46, H * .78);                              /* 眼睛半宽 */
    var fs = Math.max(8, Math.min(13, A / 22));
    font = fs.toFixed(1) + 'px ' + MONO;
    ctx.font = '500 ' + font;
    cw = ctx.measureText('0').width || fs * .6;
    ch = Math.round(fs * 1.2);
    c0 = Math.ceil(W / 2 / cw); r0 = Math.ceil(H / 2 / ch);
    cols = c0 * 2 + 1; rows = r0 * 2 + 1;
    rnd = new Float32Array(cols * rows);
    glyph = new Uint8Array(cols * rows);
    for (var i = 0; i < rnd.length; i++) { rnd[i] = Math.random(); glyph[i] = Math.random() * 256; }
    return true;
  }

  var lookX = 0, lookY = 0, toX = 0, toY = 0;   /* 眼睛现在看的方向、想看的方向，-1 到 1 */
  var closed = 0;                               /* 眼睑合上的程度，眨眼时从 0 到 1 再回 0 */

  function draw() {
    if (!W) return;
    var open = 1 - closed, a = A;
    var bu = a * .5 * open, bl = a * .38 * open;          /* 上、下眼睑离中线多远 */
    var tu = Math.min(ch * 2.4, a * .18), tl = Math.min(ch * 1.3, a * .1);                     /* 上、下眼睑的粗细 */
    var ao = a + cw * 3;
    var ri = a * .4, rp = ri * .42;                       /* 虹膜、瞳孔的半径 */
    var ix = lookX * a * .3, iy = lookY * a * .13;        /* 虹膜的中心：跟着视线偏一点 */
    var hx = ix - ri * .3, hy = iy - ri * .32, hr = ri * .14;   /* 瞳孔左上角的高光，留空 */

    ctx.clearRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '500 ' + font;

    var bold = [], i = 0, lastFill = null, lastAlpha = -1;
    for (var r = 0; r < rows; r++) {
      var y = (r - r0) * ch;
      for (var c = 0; c < cols; c++, i++) {
        var x = (c - c0) * cw, p = rnd[i];
        /* 眼睛外面：稀疏的 0 和 1，越靠边越少，这样看不出画布的方框 */
        var nx = x / (W / 2), ny = y / (H / 2), fall = clamp(1.25 - Math.sqrt(nx * nx + ny * ny));
        var set = BITS, fill = FAINT, alpha = clamp(fall * 1.4), heavy = false, on = p < .13 * fall;

        var to = x / ao, inOuter = false, inInner = false;
        if (to > -1 && to < 1) {
          var fo = 1 - to * to;
          inOuter = y > -(bu + tu) * Math.pow(fo, .8) && y < (bl + tl) * fo;
        }
        if (inOuter) {
          var ti = x / a;
          if (ti > -1 && ti < 1) {
            var fi = 1 - ti * ti;
            inInner = y > -bu * Math.pow(fi, .8) && y < bl * fi;
          }
          alpha = 1;
          if (!inInner) {                                 /* 眼睑：字母和符号，最深的颜色 */
            on = p < .96; set = CODE; fill = INK; heavy = true;
          } else {
            var dx = x - ix, dy = y - iy, d = Math.sqrt(dx * dx + dy * dy);
            if (Math.sqrt((x - hx) * (x - hx) + (y - hy) * (y - hy)) < hr) on = false;
            else if (d < rp) { on = true; fill = INK; heavy = true; }                     /* 瞳孔：实心的 0 和 1 */
            else if (d < ri) {                                                             /* 虹膜：字母和符号 */
              set = CODE;
              if (d > ri * .88) { on = true; fill = INK; heavy = true; }
              else { on = p < .9; fill = p < .5 ? INK2 : MUTED; }
            } else { on = p < .22; fill = FAINT; }                                         /* 眼白：留得很空 */
          }
        }
        if (!on) continue;
        var char = set[glyph[i] % set.length];
        if (heavy) { bold.push(char, x, y); continue; }
        if (fill !== lastFill) { ctx.fillStyle = lastFill = fill; }
        if (alpha !== lastAlpha) { ctx.globalAlpha = lastAlpha = alpha; }
        ctx.fillText(char, W / 2 + x, H / 2 + y);
      }
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = INK;
    ctx.font = '700 ' + font;
    for (var b = 0; b < bold.length; b += 3) ctx.fillText(bold[b], W / 2 + bold[b + 1], H / 2 + bold[b + 2]);
  }

  /* ---------- 动起来：视线、眨眼、字符闪动 ---------- */
  var BLINK = 240;                              /* 眨一次眼多久，毫秒 */
  var raf = 0, last = 0, visible = !window.IntersectionObserver, blinkAt = 0, blinkFrom = -1;

  function running() {
    return visible && (motion ? motion.allowed() : !document.hidden && !reduced.matches);
  }
  function frame(now) {
    raf = 0;
    if (!running()) return;
    if (now - last < 32) { raf = requestAnimationFrame(frame); return; }
    var dt = Math.min(now - last, 60);
    last = now;
    var k = 1 - Math.exp(-dt / 110);
    lookX += (toX - lookX) * k;
    lookY += (toY - lookY) * k;
    if (blinkFrom < 0 && now >= blinkAt) blinkFrom = now;
    if (blinkFrom >= 0) {
      var u = (now - blinkFrom) / BLINK;
      if (u >= 1) { closed = 0; blinkFrom = -1; blinkAt = now + 2800 + Math.random() * 4200; }
      else closed = Math.sin(Math.PI * u);
    }
    for (var n = Math.ceil(rnd.length * dt / 1000 * .5); n > 0; n--) glyph[(Math.random() * glyph.length) | 0] = Math.random() * 256;
    draw();
    raf = requestAnimationFrame(frame);
  }
  function wake() {
    if (raf || !running() || !W) return;
    last = performance.now();
    if (!blinkAt) blinkAt = last + 2200;
    raf = requestAnimationFrame(frame);
  }
  function still() {                             /* 不动的时候（减少动态、刚改了大小或主题）也要保证画面是对的 */
    if (!reduced.matches) return;
    lookX = lookY = toX = toY = closed = 0;
    draw();
  }

  document.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch' || !W || !running()) return;
    var box = canvas.getBoundingClientRect();
    var dx = e.clientX - (box.left + box.width / 2), dy = e.clientY - (box.top + box.height / 2);
    toX = dx / (Math.abs(dx) + 260);             /* 鼠标离得越远，眼珠转得越多，但不会转出眼眶 */
    toY = dy / (Math.abs(dy) + 200);
  }, { passive: true });
  host.addEventListener('pointerdown', function () {   /* 点它一下，它眨一下 */
    if (blinkFrom < 0 && running()) blinkAt = 0;
  });
  function sync() {
    if (!running()) {
      if (raf) cancelAnimationFrame(raf);
      raf = 0; closed = 0; blinkFrom = -1; blinkAt = performance.now() + 2200;
      still(); draw();
    } else wake();
    host.dataset.eyeState = running() ? 'playing' : !visible ? 'offscreen' : 'static';
  }
  if (motion) motion.onChange(sync);
  else {
    document.addEventListener('visibilitychange', sync);
    if (reduced.addEventListener) reduced.addEventListener('change', sync);
    else if (reduced.addListener) reduced.addListener(sync);
  }
  var eyeObserver = window.IntersectionObserver ? new IntersectionObserver(function (entries) {
    var entry = entries[entries.length - 1];
    visible = entry.isIntersecting && entry.intersectionRatio > 0; sync();
  }) : null;
  if (eyeObserver) eyeObserver.observe(host);
  window.addEventListener('pagehide', function () {
    if (raf) cancelAnimationFrame(raf); raf = 0;
    if (eyeObserver) eyeObserver.disconnect();
    host.dataset.eyeState = 'static';
  });
  window.addEventListener('pageshow', function () { if (eyeObserver) eyeObserver.observe(host); sync(); });
  var theme = root.dataset.theme;
  new MutationObserver(function () {
    if (root.dataset.theme === theme) return;      /* site.js 每分钟会把主题重写一遍，值没变就不用管 */
    theme = root.dataset.theme;
    readColors();
    draw();
  }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  if (window.ResizeObserver) new ResizeObserver(function () { if (layout()) { draw(); wake(); } }).observe(host);
  else window.addEventListener('resize', function () { if (layout()) { draw(); wake(); } });

  readColors();
  if (layout()) {
    draw(); sync();
    var fallback = host.querySelector('.eye-static'); if (fallback) fallback.hidden = true;
  }
})();
