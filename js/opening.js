/* 开场动画：打开首页时先盖住页面，播一段“睁眼”，再从瞳孔穿进去露出页面。
 * 默认是一只用 0、1、英文字母和符号拼出来的眼睛；也可以换成一段视频：
 *   在网页上换：右下角的圆按钮 → 换开场，直接上传。只在上传的那个浏览器里生效。
 *   在代码里换：改下面两行。所有人打开都生效。两边都有时，用网页上传的那个。
 * 放在 <head> 里（theme.js 后面），这样动画开始之前页面不会先闪出来。
 * 什么时候播：这个标签页第一次打开首页，或者在首页按了刷新。从站内别的页面点回首页不重播。
 * 系统开了“减少动态效果”时不播。点一下、按任意键、或者点“跳过”可以直接进页面。 */
(function () {
  'use strict';

  /* ================= 想换开场，只改这两行 ================= */
  var VIDEO = '';            /* 留空 = 默认的字符眼睛。换成视频就写文件位置，比如 'video/intro.mp4' */
  var VIDEO_FIT = 'cover';   /* cover = 铺满整个屏幕，边上可能被裁掉；contain = 完整显示，边上可能留空 */
  /* ======================================================== */

  var root = document.documentElement;
  var SEEN_KEY = 'npjx-opening';
  var seen = false, reload = false;
  try { seen = sessionStorage.getItem(SEEN_KEY) === '1'; } catch (e) {}
  try { reload = performance.getEntriesByType('navigation')[0].type === 'reload'; } catch (e) {}
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (seen && !reload) return;
  try { sessionStorage.setItem(SEEN_KEY, '1'); } catch (e) {}

  root.classList.add('opening-pending');   /* css 里靠它先用背景色把页面盖住 */
  var box = null, skipBtn = null, video = null, raf = 0, over = false, leaving = false, onResize = null;

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function easeOut(v) { return 1 - Math.pow(1 - v, 3); }
  function easeInOut(v) { return v * v * (3 - 2 * v); }

  /* ---------- 结束：fade 为 true 时淡出（跳过、视频播完），否则直接拿掉（眼睛已经自己让开了） ---------- */
  function finish(fade) {
    if (over) return;
    over = true;
    cancelAnimationFrame(raf);
    document.removeEventListener('keydown', onKey, true);
    if (onResize) window.removeEventListener('resize', onResize);
    root.classList.remove('opening-pending');
    if (video) video.pause();
    if (!box) return;
    if (!fade) { box.remove(); return; }
    box.classList.add('is-leaving');
    setTimeout(function () { box.remove(); }, 320);
  }
  function onKey(e) {
    if (e.metaKey || e.ctrlKey || e.altKey || /^(Shift|Control|Alt|Meta)$/.test(e.key)) return;
    e.preventDefault();                    /* 不然按空格跳过的同时页面会往下滚一屏 */
    finish(true);
  }
  function block(e) { e.preventDefault(); }

  /* ---------- 默认开场：字符眼睛 ---------- */
  var T_LINE = 350;    /* 闭着的眼缝从中间向两边画出来 */
  var T_OPEN = 1300;   /* 睁眼：先睁开一条缝，又合上一点，再完全睁开 */
  var T_HOLD = 450;    /* 睁开后停一下，瞳孔缩小一点，像在适应光线 */
  var T_DIVE = 750;    /* 朝瞳孔冲进去，瞳孔变成一个越来越大的洞，露出后面的页面 */
  var BITS = '01';
  var CODE = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ{}[]()<>/\\|=+-*&%$#@;:?!';

  function lidOpen(u) {                    /* 眼睛睁开的程度，0 = 闭上，1 = 完全睁开 */
    if (u < .2) return .18 * easeOut(u / .2);
    if (u < .36) return .18 - .12 * easeInOut((u - .2) / .16);
    return .06 + .94 * easeOut((u - .36) / .64);
  }

  function playEye() {
    var canvas = document.createElement('canvas');
    canvas.className = 'opening__canvas';
    canvas.setAttribute('aria-hidden', 'true');
    box.prepend(canvas);
    var ctx = canvas.getContext('2d');

    /* 颜色全部取自 style.css 开头的变量，所以白天和深夜两套主题会自动跟着变 */
    var style = getComputedStyle(root), dark = root.dataset.theme === 'dark';
    function pick(name, fallback) { return style.getPropertyValue(name).trim() || fallback; }
    var BG = pick('--bg', dark ? '#0A0A0A' : '#FFFFFF');
    var INK = pick('--ink', dark ? '#EDEDED' : '#0A0A0A');
    var INK2 = pick('--ink-2', dark ? '#C4C4C4' : '#3D3D3D');
    var MUTED = pick('--muted', dark ? '#A0A0A0' : '#666666');
    var FAINT = pick('--line-2', dark ? '#3D3D3D' : '#C9C9C9');
    var MONO = pick('--mono', 'monospace');

    /* 整个屏幕切成一格一格，每格放一个字符；眼睛的中心正好落在一个格子的中心 */
    var W, H, A, font, cw, ch, c0, r0, cols, rows, zoom, rnd, glyph;
    function layout() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      A = Math.min(W * .42, H * .62, 400);                       /* 眼睛半宽 */
      var fs = Math.max(9, Math.min(13, A / 30));
      font = fs.toFixed(1) + 'px ' + MONO;
      ctx.font = '500 ' + font;
      cw = ctx.measureText('0').width || fs * .6;
      ch = Math.round(fs * 1.2);
      c0 = Math.ceil(W / 2 / cw); r0 = Math.ceil(H / 2 / ch);
      cols = c0 * 2 + 1; rows = r0 * 2 + 1;
      zoom = (Math.sqrt(W * W + H * H) / 2 + 40) / (A * .4 * .4); /* 冲进去时要放大多少倍，瞳孔才盖得住整个屏幕 */
      rnd = new Float32Array(cols * rows);
      glyph = new Uint8Array(cols * rows);
      for (var i = 0; i < rnd.length; i++) { rnd[i] = Math.random(); glyph[i] = Math.random() * 256; }
    }

    function draw(t, dt) {
      var line = easeOut(clamp(t / T_LINE));
      var open = lidOpen(clamp((t - T_LINE) / T_OPEN));
      var hold = easeInOut(clamp((t - T_LINE - T_OPEN) / T_HOLD));
      var dive = clamp((t - T_LINE - T_OPEN - T_HOLD) / T_DIVE);

      var a = A * Math.pow(zoom, dive * dive);       /* 眼睛半宽；冲进去的时候越放越大 */
      var bu = a * .5 * open, bl = a * .38 * open;   /* 上、下眼睑离中线多远 */
      var tu = ch * 2.4, tl = ch * 1.3;              /* 上、下眼睑的粗细 */
      var ao = a + cw * 3;
      var ri = a * .4, rp = ri * (.56 - .16 * hold); /* 虹膜、瞳孔的半径 */
      var hx = -ri * .3, hy = -ri * .32, hr = ri * .14;   /* 瞳孔左上角的高光，留空 */
      var shown = ao * line;

      /* 让一部分格子换个字符，画面才有“在跑”的感觉 */
      for (var k = Math.ceil(rnd.length * dt / 1000 * 1.4); k > 0; k--) glyph[(Math.random() * glyph.length) | 0] = Math.random() * 256;

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '500 ' + font;

      var bold = [], i = 0, lastFill = null, lastAlpha = 1;
      for (var r = 0; r < rows; r++) {
        var y = (r - r0) * ch;
        for (var c = 0; c < cols; c++, i++) {
          var x = (c - c0) * cw, p = rnd[i], g = glyph[i];
          var set = BITS, fill = FAINT, alpha = line, heavy = false, on = p < .1;   /* 默认：眼睛外面稀疏的 0 和 1 */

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
            if (!inInner) {                               /* 眼睑：字母和符号，最深的颜色 */
              on = p < .96 && Math.abs(x) <= shown; set = CODE; fill = INK; heavy = true; alpha = 1;
            } else {
              var d = Math.sqrt(x * x + y * y);
              alpha = 1;
              if (Math.sqrt((x - hx) * (x - hx) + (y - hy) * (y - hy)) < hr) on = false;
              else if (d < rp) { on = true; fill = INK; heavy = true; }                  /* 瞳孔：实心的 0 和 1 */
              else if (d < ri) {                                                           /* 虹膜：字母和符号 */
                set = CODE;
                if (d > ri * .88) { on = true; fill = INK; heavy = true; }
                else { on = p < .9; fill = p < .5 ? INK2 : MUTED; }
              } else { on = p < .22; fill = FAINT; }                                       /* 眼白：留得很空，虹膜才显得出来 */
            }
          }
          if (!on) continue;
          var char = set[g % set.length];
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

      if (dive > 0) {                                  /* 把瞳孔挖空，后面的页面就露出来了 */
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.arc(W / 2, H / 2, rp * clamp(dive / .18), 0, Math.PI * 2);
        ctx.fill();
        if (skipBtn) skipBtn.hidden = true;
      }
      return dive >= 1;
    }

    var t = 0, last = performance.now();
    function frame(now) {
      var dt = Math.min(now - last, 50);               /* 切到别的标签页再回来时，从停下的地方接着播 */
      last = now;
      t += dt;
      var ended;
      try { ended = draw(t, dt); } catch (e) { finish(false); return; }
      if (ended) finish(false); else raf = requestAnimationFrame(frame);
    }
    onResize = function () { layout(); draw(t, 0); };
    window.addEventListener('resize', onResize);
    layout();
    draw(0, 0);
    raf = requestAnimationFrame(frame);
  }

  /* ---------- 换成视频：视频多长就播多长，播完再过渡进页面；文件找不到或者放不了，就退回字符眼睛 ---------- */
  var T_REVEAL = 600;  /* 视频播完后的过渡有多长，毫秒 */

  /* 视频的收尾：画面停在最后一帧，从屏幕中心开一个越来越大的圆洞露出页面，和字符眼睛冲进瞳孔是同一种收法 */
  function reveal() {
    if (over || leaving) return;
    leaving = true;
    skipBtn.hidden = true;
    var full = Math.sqrt(window.innerWidth * window.innerWidth + window.innerHeight * window.innerHeight) / 2 + 2;
    var begin = performance.now();
    function step(now) {
      var u = clamp((now - begin) / T_REVEAL), r = full * u * u;
      var hole = 'radial-gradient(circle at 50% 50%, transparent ' + r.toFixed(1) + 'px, #000 ' + (r + 1).toFixed(1) + 'px)';
      box.style.webkitMaskImage = hole;
      box.style.maskImage = hole;
      if (u >= 1) finish(false); else raf = requestAnimationFrame(step);
    }
    raf = requestAnimationFrame(step);
  }

  function playVideo() {
    var started = false, wait = 0;
    function giveUp() {
      if (over || !video) return;
      clearTimeout(wait);
      video.remove();
      video = null;
      playEye();
      box.classList.remove('opening--video');
    }
    box.classList.add('opening--video');
    video = document.createElement('video');
    video.className = 'opening__video';
    video.muted = true;                                /* 浏览器只允许静音的视频自动播放 */
    video.playsInline = true;
    video.preload = 'auto';
    video.style.objectFit = VIDEO_FIT === 'contain' ? 'contain' : 'cover';
    video.addEventListener('playing', function () {      /* 真正开始播了才淡入，不会先闪一块黑 */
      started = true;
      clearTimeout(wait);
      video.classList.add('is-on');
    });
    video.addEventListener('ended', reveal);             /* 不写死时间：等视频自己播完 */
    video.addEventListener('error', giveUp);
    wait = setTimeout(function () { if (!started) giveUp(); }, 4000);
    video.src = VIDEO;
    box.prepend(video);
    var playing = video.play();
    if (playing && playing.catch) playing.catch(giveUp);
  }

  /* ---------- 网页上传的视频（写作台 → 换开场）：文件存在浏览器自带的数据库里，这里把它取出来 ---------- */
  function uploadFit() {                               /* 有上传的视频时，localStorage 里会记着 cover 或 contain */
    try { return localStorage.getItem('npjx-opening-video'); } catch (e) { return null; }
  }
  function loadUpload(done) {                          /* 取到了就把视频的地址交给 done，取不到交一个空字符串 */
    var settled = false, timer = setTimeout(function () { end(''); }, 1500);
    function end(url) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      done(url);
    }
    try {
      var open = indexedDB.open('npjx', 1);
      open.onupgradeneeded = function () { open.result.createObjectStore('files'); };
      open.onerror = function () { end(''); };
      open.onsuccess = function () {
        try {
          var get = open.result.transaction('files').objectStore('files').get('opening-video');
          get.onerror = function () { end(''); };
          get.onsuccess = function () {
            open.result.close();
            end(get.result ? URL.createObjectURL(get.result) : '');
          };
        } catch (e) { end(''); }
      };
    } catch (e) { end(''); }
  }

  function start() {
    try {
      box = document.createElement('div');
      box.className = 'opening';
      skipBtn = document.createElement('button');
      skipBtn.type = 'button';
      skipBtn.className = 'opening__skip';
      skipBtn.textContent = '跳过';
      box.append(skipBtn);
      box.addEventListener('click', function () { finish(true); });
      box.addEventListener('wheel', block, { passive: false });       /* 开场期间不让后面的页面滚动 */
      box.addEventListener('touchmove', block, { passive: false });
      document.addEventListener('keydown', onKey, true);
      document.body.append(box);
      var fit = uploadFit();
      if (fit) {
        box.classList.add('opening--video');           /* 取文件要一点时间，这期间先用背景色盖住页面 */
        loadUpload(function (url) {
          if (over) return;                            /* 还没取到就被跳过了 */
          if (url) { VIDEO = url; VIDEO_FIT = fit; }
          if (VIDEO) playVideo(); else { playEye(); box.classList.remove('opening--video'); }
        });
      } else if (VIDEO) playVideo(); else playEye();
      root.classList.remove('opening-pending');
    } catch (e) {
      finish(false);                                   /* 开场出了任何问题都不能把页面挡住 */
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
