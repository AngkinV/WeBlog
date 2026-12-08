/* 首页图片轮播：独立于文章数据；共享动效门控优先，手动浏览始终可用。 */
(function () {
  'use strict';
  var gallery = document.querySelector('.home-gallery');
  if (!gallery || gallery.dataset.galleryReady) return;
  var root = document.documentElement, motion = window.NPJXMotion;
  var reduced = motion && motion.reduced || (window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false });
  var viewport = gallery.querySelector('.home-gallery__viewport');
  var track = gallery.querySelector('.home-gallery__track');
  var slides = Array.from(track.querySelectorAll('.home-gallery__slide'));
  var dots = Array.from(gallery.querySelectorAll('[data-gallery-dot]'));
  var toggle = gallery.querySelector('[data-gallery-toggle]');
  var toggleLabel = gallery.querySelector('[data-gallery-toggle-label]');
  var playback = gallery.querySelector('[data-gallery-playback]');
  var counter = gallery.querySelector('[data-gallery-count]');
  var status = document.getElementById('home-gallery-status');
  var index = 0, timer = 0, userPaused = false, hovered = false, focused = false, pageActive = true, pointer = null;

  /* 左栏介绍这个站本身，不描述配图：四张各切一个角度（是什么 / 写什么 / 为什么写 / 怎么读）。
     文案写在页面 HTML 里作为静态内容，这里只补「去对应页面」的链接，保证无 JS 也能读到完整文字。 */
  (function fillSiteIntro() {
    var NPJX = window.NPJX;
    if (!NPJX) return;
    var links = [
      { href: NPJX.url('posts.html'), label: '浏览全部文章' },
      { href: NPJX.url('posts.html?type=reading'), label: '看看「阅读」这一栏' },
      { href: NPJX.url('about.html'), label: '关于这个站' },
      { href: NPJX.url('posts.html'), label: '从文章列表开始' }
    ];
    slides.forEach(function (slide, at) {
      var caption = slide.querySelector('.home-gallery__caption');
      var item = links[at];
      if (!caption || !item || caption.querySelector('.home-gallery__more')) return;
      var more = document.createElement('a');
      more.className = 'home-text-link home-gallery__more';
      more.href = item.href;
      var arrow = document.createElement('span');
      arrow.setAttribute('aria-hidden', 'true');
      arrow.textContent = '→';
      more.append(item.label + ' ', arrow);
      caption.append(more);
    });
    var kicker = gallery.querySelector('[data-gallery-kicker]');
    if (kicker) kicker.textContent = 'ABOUT THIS SITE / ' + String(slides.length).padStart(2, '0') + ' NOTES';
  })();

  function motionAllowed() {
    return !reduced.matches && root.dataset.motion !== 'reduced' && root.dataset.motion !== 'paused' &&
      (!motion || typeof motion.allowed !== 'function' || motion.allowed() !== false);
  }
  function canPlay() {
    return motionAllowed() && !userPaused && !hovered && !focused && !document.hidden && pageActive && !pointer;
  }
  function syncPlayback() {
    window.clearTimeout(timer); timer = 0;
    var permitted = motionAllowed(), paused = userPaused || !permitted;
    var playing = canPlay();
    var label = !permitted ? (reduced.matches || root.dataset.motion === 'reduced' ? '系统已减少动态，轮播仅支持手动切换' : '页面动态已暂停，轮播仅支持手动切换') : userPaused ? '恢复自动播放' : '暂停自动播放';
    toggle.disabled = !permitted;
    toggle.setAttribute('aria-pressed', String(paused));
    toggle.setAttribute('aria-label', label); toggle.title = label;
    toggle.classList.toggle('is-paused', paused);
    toggleLabel.textContent = !permitted ? '手动' : userPaused ? '播放' : '暂停';
    playback.textContent = document.hidden || !pageActive ? '后台 · 暂停' : !permitted ? (reduced.matches || root.dataset.motion === 'reduced' ? '减少动态 · 手动' : '动态已关 · 手动') : userPaused ? '已暂停' : focused ? '焦点停留 · 暂停' : hovered ? '悬停 · 暂停' : pointer ? '滑动 · 暂停' : '6 秒 · 自动';
    gallery.dataset.galleryMotion = permitted ? 'full' : 'paused';
    gallery.dataset.galleryPlaying = String(playing);
    if (playing) timer = window.setTimeout(function () {
      timer = 0;
      if (canPlay()) show(index + 1); else syncPlayback();
    }, 6000);
  }
  function show(next) {
    index = (next + slides.length) % slides.length;
    track.style.transform = 'translateX(-' + (index * 100) + '%)';
    slides.forEach(function (slide, at) {
      slide.setAttribute('aria-hidden', String(at !== index));
      slide.inert = at !== index;
    });
    dots.forEach(function (dot, at) {
      if (at === index) dot.setAttribute('aria-current', 'true'); else dot.removeAttribute('aria-current');
    });
    counter.textContent = String(index + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0');
    status.textContent = '第 ' + (index + 1) + ' 条记录，共 ' + slides.length + ' 条：' + slides[index].querySelector('h3').textContent + '。';
    syncPlayback();
  }
  gallery.querySelector('[data-gallery-prev]').addEventListener('click', function () { show(index - 1); });
  gallery.querySelector('[data-gallery-next]').addEventListener('click', function () { show(index + 1); });
  dots.forEach(function (dot, at) { dot.addEventListener('click', function () { show(at); }); });
  toggle.addEventListener('click', function () {
    if (!motionAllowed()) return;
    userPaused = !userPaused; syncPlayback();
  });
  gallery.addEventListener('keydown', function (event) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    var next;
    if (event.key === 'ArrowLeft') next = index - 1;
    else if (event.key === 'ArrowRight') next = index + 1;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = slides.length - 1;
    else return;
    event.preventDefault(); show(next);
  });
  gallery.addEventListener('pointerenter', function (event) {
    if (event.pointerType === 'touch') return;
    hovered = true; syncPlayback();
  });
  gallery.addEventListener('pointerleave', function (event) {
    if (event.pointerType === 'touch') return;
    hovered = false; syncPlayback();
  });
  gallery.addEventListener('focusin', function () { focused = true; syncPlayback(); });
  gallery.addEventListener('focusout', function (event) {
    focused = gallery.contains(event.relatedTarget); syncPlayback();
  });

  /* pan-y 留给浏览器纵向滚动；取消/丢失捕获时不把滚动误判为横滑。 */
  viewport.addEventListener('pointerdown', function (event) {
    if (!event.isPrimary || event.button !== 0 || pointer) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    try { viewport.setPointerCapture(event.pointerId); } catch (err) { /* 不支持捕获时仍能处理框内横滑 */ }
    syncPlayback();
  });
  function finishPointer(event) {
    if (!pointer || event.pointerId !== pointer.id) return;
    var start = pointer; pointer = null;
    if (viewport.hasPointerCapture && viewport.hasPointerCapture(event.pointerId)) viewport.releasePointerCapture(event.pointerId);
    var dx = event.clientX - start.x, dy = event.clientY - start.y;
    if (event.type === 'pointerup' && Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) show(index + (dx < 0 ? 1 : -1));
    else syncPlayback();
  }
  viewport.addEventListener('pointerup', finishPointer);
  viewport.addEventListener('pointercancel', finishPointer);
  viewport.addEventListener('lostpointercapture', finishPointer);

  document.addEventListener('visibilitychange', syncPlayback);
  window.addEventListener('pagehide', function () { pageActive = false; pointer = null; syncPlayback(); });
  window.addEventListener('pageshow', function () {
    pageActive = true; focused = gallery.contains(document.activeElement); syncPlayback();
  });
  if (motion && motion.onChange) motion.onChange(syncPlayback);
  if (reduced.addEventListener) reduced.addEventListener('change', syncPlayback);
  else if (reduced.addListener) reduced.addListener(syncPlayback);
  if (window.MutationObserver) new MutationObserver(syncPlayback).observe(root, { attributes: true, attributeFilter: ['data-motion'] });

  gallery.dataset.galleryReady = 'true';
  gallery.querySelectorAll('[data-gallery-control]').forEach(function (node) { node.hidden = false; });
  focused = gallery.contains(document.activeElement);
  hovered = !!(window.matchMedia && window.matchMedia('(hover: hover)').matches && gallery.matches(':hover'));
  show(0);
})();

/* 用户 2026-12-07 参考：满幅 7:5 首屏、四行文章索引、50:50 关于。
 * 只消费 BLOG → STORE → NPJX 的真实文章；不把模板日期/阅读时间当数据。 */
(function () {
  'use strict';
  var BLOG = window.BLOG, NPJX = window.NPJX;
  var posts = NPJX.sorted(), el = NPJX.el, count = posts.length;
  function setText(id, text) { var node = document.getElementById(id); if (node) node.textContent = text; }
  var newest = count ? posts[0].date : '';
  /* 2026-12-08：文章都集中在一个月内之后，「2026-09 / 11-20」读起来别扭，改成完整起止日期。 */
  var oldest = count ? posts[count - 1].date : '';
  setText('status-range', count ? oldest + ' — ' + newest : '暂无文章');
  setText('about-range', count + ' ARTICLES LOGGED');

  /* 等宽重复组只用于视觉循环；副本不重复读屏。暂停时保留完整一组。 */
  var ticker = document.getElementById('ticker-content');
  ticker.textContent = '';
  var branch = el('span', '', 'HEAD → MAIN');
  branch.setAttribute('aria-hidden', 'true'); branch.title = '设计标签，非实际 Git 仓库状态';
  ticker.append(branch);
  [count + ' 篇文章', 'WRITE CODE · LOG THE PROCESS', '先让它跑起来，再回来修'].forEach(function (text) {
    var star = el('span', 'home-ticker__star', '✦'); star.setAttribute('aria-hidden', 'true');
    ticker.append(star, el('span', '', text));
  });
  var endStar = el('span', 'home-ticker__star', '✦'); endStar.setAttribute('aria-hidden', 'true'); ticker.append(endStar);
  var duplicate = ticker.cloneNode(true);
  duplicate.removeAttribute('id'); duplicate.setAttribute('aria-hidden', 'true'); duplicate.inert = true;
  ticker.parentElement.append(duplicate);

  /* 预计时长：中文字符 400/分钟，其余单词 200/分钟，包含代码与标题。
   * 提示明确为估计，不使用参考稿里的固定 8/6/5/10 分钟。 */
  function readingMinutes(post) {
    var text = (post.body || []).map(function (block) {
      if (typeof block === 'string') return block;
      if (!block) return '';
      return block.h || block.code || (block.list || []).join(' ');
    }).join(' ');
    var chinese = (text.match(/[\u3400-\u9FFF]/g) || []).length;
    var words = (text.replace(/[\u3400-\u9FFF]/g, ' ').match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) || []).length;
    return Math.max(1, Math.ceil(chinese / 400 + words / 200));
  }
  var list = document.getElementById('selected-list');
  posts.slice(0, 4).forEach(function (post, index) {
    var row = el('article', 'home-post-row'); row.dataset.postId = post.id;
    var link = el('a', 'home-post-row__link'); link.href = NPJX.url('post.html?id=' + encodeURIComponent(post.id));
    var titleId = 'selected-post-' + (index + 1); link.setAttribute('aria-labelledby', titleId);
    var number = el('span', 'home-post-row__number', String(index + 1).padStart(2, '0')); number.setAttribute('aria-hidden', 'true');
    var meta = el('div', 'home-post-row__meta');
    var tag = el('span', 'home-post-row__tag' + (index === 0 ? ' home-post-row__tag--featured' : ''), post.type);
    tag.title = (BLOG.types[post.type] || {}).label || post.type;
    var date = el('time', '', post.date); date.dateTime = post.date;
    meta.append(tag, date);
    var indexBox = el('div', 'home-post-row__index'); indexBox.append(number, meta);
    var body = el('div', 'home-post-row__body');
    var heading = el('h3', '', post.title); heading.id = titleId;
    body.append(heading, el('p', '', post.summary || '打开文章，阅读完整记录。'));
    var reading = el('div', 'home-post-row__reading');
    var minutes = el('span', '', '预计 ' + readingMinutes(post) + ' 分钟');
    minutes.title = '按正文中文字符和单词数量估算，包含代码；实际阅读时间因人而异';
    var arrow = el('span', 'home-post-row__arrow', '↗'); arrow.setAttribute('aria-hidden', 'true');
    reading.append(minutes, arrow); link.append(indexBox, body, reading); row.append(link); list.append(row);
  });
  var fallback = document.getElementById('selected-fallback'); fallback.hidden = count > 0;
  if (!count) {
    fallback.textContent = '还没有文章。';
    var start = el('a', '', '去写作台写第一篇'); start.href = NPJX.url('write.html#post'); fallback.append(' ', start);
  }
  var artwork = document.getElementById('home-art-image');
  if (artwork) artwork.addEventListener('error', function () {
    artwork.src = NPJX.asset('img/jpeg.png');
    artwork.alt = '程序员、玫瑰与代码节点构成的档案插画';
  }, { once: true });
  window.NPJXHome = { readingMinutes: readingMinutes };
  document.body.dataset.homeReady = 'true';
})();
