/* 文章详情：真实合并内容、正文目录、可选封面、复制与前后篇。
 * 只消费 site.js / motion.js；不改 BLOG、存储、共享导航或全局主题。 */
(function () {
  'use strict';

  var BLOG = window.BLOG;
  var NPJX = window.NPJX;
  var box = document.getElementById('article');
  var el = NPJX.el;
  var posts = NPJX.sorted();
  var id = new URLSearchParams(location.search).get('id');
  var at = posts.findIndex(function (item) { return item.id === id; });
  var siteName = BLOG.name;
  var top = el('div', 'post-topbar');
  var topLinks = el('div', 'post-topbar__links');
  top.id = 'article-top';
  topLinks.append(link('← 返回首页', NPJX.home(), 'tool'), link('全部文章', NPJX.url('posts.html'), 'tool'));
  top.append(topLinks);
  box.replaceChildren(top);

  function link(label, href, cls) {
    var node = el('a', cls, label);
    node.href = href;
    return node;
  }

  if (at < 0) {
    document.title = '没找到这篇文章 · ' + siteName;
    var empty = el('section', 'post-empty');
    var emptyTitle = el('h1', 'post-empty__title', '没找到这篇文章');
    emptyTitle.id = 'post-title';
    empty.id = 'article-body';
    empty.append(emptyTitle, el('p', '', '地址可能写错了，或者这篇文章已经被删掉了。'));
    var emptyActions = el('div', 'post-hero__actions');
    emptyActions.append(link('查看全部文章', NPJX.url('posts.html'), 'btn'));
    empty.append(emptyActions);
    box.setAttribute('aria-labelledby', 'post-title');
    box.append(empty);
    return;
  }

  var post = posts[at];
  var older = posts[at + 1];
  var newer = posts[at - 1];
  var typeLabel = BLOG.types[post.type].label;
  document.title = post.title + ' · ' + siteName;
  var description = document.querySelector('meta[name="description"]');
  description.content = post.summary;

  var meta = el('p', 'post-topbar__meta');
  var published = el('time', '', post.date);
  published.dateTime = post.date;
  meta.append(published, ' · ', typeLabel, ' · ', post.scope);
  top.append(meta);

  var hero = el('header', 'post-hero');
  var eyebrow = el('p', 'post-eyebrow');
  eyebrow.append(NPJX.commit(post));
  var title = el('h1', 'post-hero__title');
  var titleText = el('span', '', post.title);
  titleText.dataset.cursor = 'blend';
  title.id = 'post-title';
  title.append(titleText);
  hero.append(eyebrow, title);
  if (post.summary) hero.append(el('p', 'post-summary', post.summary));
  var heroActions = el('div', 'post-hero__actions');
  var readLink = link('开始阅读 →', '#article-body', 'btn');
  heroActions.append(readLink);
  hero.append(heroActions);
  box.setAttribute('aria-labelledby', 'post-title');
  box.append(hero);

  /* 封面仅来自当前文章；data URI 不经过会添加 ../ 的 asset()。 */
  var cover = post.cover;
  if (cover) {
    var isSvg = /^data:image\/svg\+xml/i.test(cover) || /\.svg(?:[?#]|$)/i.test(cover);
    var figure = el('figure', 'post-cover' + (isSvg ? ' post-cover--contain' : ''));
    var image = el('img');
    image.alt = post.title + '的封面';
    image.decoding = 'async';
    image.width = 2100;
    image.height = 900;
    var coverNotice = el('p', 'post-cover-notice');
    coverNotice.setAttribute('role', 'status');
    coverNotice.setAttribute('aria-live', 'polite');
    image.addEventListener('error', function () {
      figure.remove();
      coverNotice.textContent = '封面暂不可用，文章仍可正常阅读。';
      requestLayout();
    }, { once: true });
    figure.append(image);
    box.append(figure, coverNotice);
    image.src = /^data:image\//i.test(cover) ? cover : NPJX.asset(cover);
  }

  var layout = el('div', 'post-layout');
  var mobileToc = el('div', 'post-mobile-toc');
  var prose = el('div', 'prose post-prose');
  prose.id = 'article-body';
  prose.tabIndex = -1;
  NPJX.renderBody(post.body, prose);
  var sidebar = el('aside', 'post-sidebar');
  sidebar.setAttribute('aria-label', '文章信息与阅读工具');

  var info = el('section', 'post-panel post-info');
  info.append(el('h2', 'post-panel__heading', '文章信息'));
  var facts = el('dl');
  function fact(label, value) {
    var row = el('div', 'post-info__row');
    row.append(el('dt', '', label), el('dd', '', value));
    facts.append(row);
  }
  fact('文章 ID', post.id);
  fact('日期', post.date);
  fact('类型', typeLabel + ' / ' + post.type);
  fact('话题', post.scope);
  info.append(facts);

  var headings = Array.prototype.slice.call(prose.querySelectorAll('h2'));
  var toc = null;
  var tocLinks = [];
  if (headings.length) {
    toc = el('details', 'post-panel post-toc');
    var summary = el('summary', 'post-toc__summary', '本页目录 · ' + headings.length + ' 节');
    var tocNav = el('nav');
    tocNav.setAttribute('aria-label', '文章目录');
    var tocList = el('ul', 'post-toc__list');
    headings.forEach(function (heading, index) {
      heading.id = 'article-section-' + (index + 1);
      heading.tabIndex = -1;
      var item = el('li');
      var anchor = link(heading.textContent, '#' + heading.id, 'post-toc__link');
      tocLinks.push(anchor);
      bindFragmentLink(anchor, heading);
      item.append(anchor);
      tocList.append(item);
    });
    tocNav.append(tocList);
    toc.append(summary, tocNav);
  }

  var actions = el('section', 'post-panel post-actions');
  actions.append(el('p', 'post-actions__intro', '继续阅读，或留下一份文章地址。'));
  var actionButtons = el('div', 'post-action-buttons');
  var copyButton = el('button', 'tool', '复制链接');
  copyButton.type = 'button';
  var following = newer || older;
  var continueLink = link(following ? (newer ? '更新的一篇 →' : '← 更早的一篇') : '全部文章',
    following ? NPJX.url('post.html?id=' + encodeURIComponent(following.id)) : NPJX.url('posts.html'), 'btn');
  actionButtons.append(copyButton, continueLink);
  var copyStatus = el('p', 'post-copy-status');
  copyStatus.setAttribute('role', 'status');
  copyStatus.setAttribute('aria-live', 'polite');
  copyStatus.setAttribute('aria-atomic', 'true');
  var manualCopy = el('div', 'post-copy-fallback');
  manualCopy.hidden = true;
  var addressLabel = el('label', 'post-copy-fallback__label', '手动复制文章地址');
  var addressInput = el('input');
  addressInput.type = 'text';
  addressInput.id = 'post-share-address';
  addressInput.readOnly = true;
  addressLabel.htmlFor = addressInput.id;
  var address = new URL(location.href);
  address.hash = '';
  var shareAddress = address.href;
  addressInput.value = shareAddress;
  addressInput.addEventListener('focus', function () { addressInput.select(); });
  manualCopy.append(addressLabel, addressInput);
  actions.append(actionButtons, copyStatus, manualCopy);
  if (location.protocol === 'file:') {
    actions.append(el('p', 'post-address-note', '这是本机文件地址，不是其他人可直接打开的公开链接。'));
  } else if (/^(localhost|127\.0\.0\.1|\[::1\])$/i.test(location.hostname)) {
    actions.append(el('p', 'post-address-note', '当前地址是本机预览地址；分享给他人前需要部署站点。'));
  }
  sidebar.append(info, actions);
  layout.append(mobileToc, prose, sidebar);
  box.append(layout);

  if (older || newer) {
    var pager = el('nav', 'post-pagination' + ((!older || !newer) ? ' post-pagination--single' : ''));
    pager.setAttribute('aria-label', '更早与更新的文章');
    function pagerLink(target, label, cls) {
      var node = link('', NPJX.url('post.html?id=' + encodeURIComponent(target.id)), 'post-pagination__link ' + cls);
      node.append(el('span', 'post-pagination__meta', label), el('span', 'post-pagination__title', target.title));
      var details = el('span', 'post-pagination__meta');
      var date = el('time', '', target.date);
      date.dateTime = target.date;
      details.append(NPJX.commit(target), ' · ', date);
      node.append(details);
      return node;
    }
    if (older) pager.append(pagerLink(older, '← 更早的一篇', 'post-pagination__link--older'));
    if (newer) pager.append(pagerLink(newer, '更新的一篇 →', 'post-pagination__link--newer'));
    box.append(pager);
  }
  var bottom = el('div', 'post-bottom');
  var topLink = link('回到顶部 ↑', '#article-top', 'tool');
  bottom.append(link('← 全部文章', NPJX.url('posts.html'), 'tool'), topLink);
  box.append(bottom);

  var desktop = window.matchMedia('(min-width: 1024px)');
  var tocMode = null;
  var navHeader = document.querySelector('header.nav');
  var anchorOffset = 96;
  var tracking = false;
  var activeFrame = 0;
  var layoutFrame = 0;
  var fragmentFrame = 0;
  var copyResetTimer = 0;
  var resizeObserver = new window.ResizeObserver(requestLayout);

  function isDesktop() { return desktop.matches; }
  function moveToc() {
    var wide = isDesktop();
    if (tocMode === wide) return;
    tocMode = wide;
    sidebar.classList.remove('is-sticky');
    if (!toc) return;
    if (wide) sidebar.insertBefore(toc, actions);
    else mobileToc.append(toc);
    toc.open = wide;
  }
  function updateLayout() {
    moveToc();
    var navHeight = navHeader.getBoundingClientRect().height;
    var nextOffset = Math.max(96, Math.ceil(navHeight) + 24);
    if (nextOffset !== anchorOffset) {
      anchorOffset = nextOffset;
      box.style.setProperty('--post-anchor-offset', anchorOffset + 'px');
    }
    var room = window.innerHeight - anchorOffset - 24;
    sidebar.classList.toggle('is-sticky', isDesktop() && room > 0 && sidebar.scrollHeight <= room);
    requestActive();
  }
  function requestLayout() {
    if (!tracking || layoutFrame) return;
    layoutFrame = window.requestAnimationFrame(function () {
      layoutFrame = 0;
      if (tracking) updateLayout();
    });
  }
  function setCurrent(index) {
    tocLinks.forEach(function (anchor, atIndex) {
      if (atIndex === index) anchor.setAttribute('aria-current', 'location');
      else anchor.removeAttribute('aria-current');
    });
  }
  function syncCurrent() {
    if (!headings.length) return;
    var current = 0;
    headings.forEach(function (heading, index) {
      if (heading.getBoundingClientRect().top <= anchorOffset + 16) current = index;
    });
    var scrollY = window.scrollY;
    var pageHeight = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
    if (scrollY + window.innerHeight >= pageHeight - 2) current = headings.length - 1;
    setCurrent(current);
  }
  function requestActive() {
    if (!tracking || activeFrame) return;
    activeFrame = window.requestAnimationFrame(function () {
      activeFrame = 0;
      if (tracking) syncCurrent();
    });
  }
  function scrollToNode(node, focus, animate) {
    var y = window.scrollY + node.getBoundingClientRect().top - anchorOffset;
    if (focus) {
      node.focus({ preventScroll: true });
    }
    window.scrollTo({ top: Math.max(0, y), left: window.scrollX,
      behavior: animate && window.NPJXMotion.allowed() ? 'smooth' : 'instant' });
    requestActive();
  }
  function bindFragmentLink(anchor, target) {
    anchor.addEventListener('click', function (event) {
      if (event.defaultPrevented || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (location.hash !== '#' + target.id) {
        var next = new URL(location.href);
        next.hash = target.id;
        history.pushState(history.state, '', next.href);
      }
      scrollToNode(target, true, true);
    });
  }
  function fragmentTarget() {
    var target = document.querySelector(':target');
    return target && box.contains(target) ? target : null;
  }
  function followFragment() {
    if (!tracking) return;
    if (fragmentFrame) window.cancelAnimationFrame(fragmentFrame);
    fragmentFrame = window.requestAnimationFrame(function () {
      fragmentFrame = 0;
      if (!tracking) return;
      var target = fragmentTarget();
      if (target) scrollToNode(target, false, false);
      else requestActive();
    });
  }
  function onResize() { moveToc(); requestLayout(); }
  function onMediaChange() { if (tracking) { moveToc(); requestLayout(); } }

  function showManualCopy(message) {
    copyButton.textContent = '复制链接';
    copyButton.disabled = false;
    copyStatus.textContent = message;
    manualCopy.hidden = false;
    if (document.visibilityState !== 'hidden') {
      addressInput.focus();
      addressInput.select();
    }
    requestLayout();
  }
  copyButton.addEventListener('click', function () {
    if (copyButton.disabled) return;
    if (copyResetTimer) { clearTimeout(copyResetTimer); copyResetTimer = 0; }
    copyStatus.textContent = '';
    manualCopy.hidden = true;
    var clipboard;
    var operation;
    try {
      clipboard = navigator.clipboard;
      if (!clipboard) {
        showManualCopy('当前浏览器无法自动复制，请手动复制下面的地址。');
        return;
      }
      copyButton.disabled = true;
      copyButton.textContent = '正在复制…';
      operation = clipboard.writeText(shareAddress);
    } catch (err) {
      showManualCopy('未能访问剪贴板，请手动复制下面的地址。');
      return;
    }
    operation.then(function () {
      copyButton.disabled = false;
      copyButton.textContent = '已复制';
      copyStatus.textContent = '链接已复制到剪贴板。';
      requestLayout();
      if (tracking) {
        copyResetTimer = window.setTimeout(function () {
          copyResetTimer = 0;
          copyButton.textContent = '复制链接';
        }, 1800);
      }
    }, function () {
      showManualCopy('复制未成功，可能未获剪贴板权限；请手动复制下面的地址。');
    });
  });

  bindFragmentLink(readLink, prose);
  top.tabIndex = -1;
  bindFragmentLink(topLink, top);

  /* pagehide 取消工作，pageshow 恢复，不能让 BFCache 返回后的目录失效。 */
  function startTracking() {
    if (tracking) { requestLayout(); return; }
    tracking = true;
    window.addEventListener('scroll', requestActive, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('popstate', followFragment);
    window.addEventListener('hashchange', followFragment);
    desktop.addEventListener('change', onMediaChange);
    resizeObserver.observe(navHeader);
    resizeObserver.observe(sidebar);
    updateLayout();
    requestActive();
  }
  function stopTracking() {
    tracking = false;
    window.removeEventListener('scroll', requestActive);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('popstate', followFragment);
    window.removeEventListener('hashchange', followFragment);
    desktop.removeEventListener('change', onMediaChange);
    resizeObserver.disconnect();
    [activeFrame, layoutFrame, fragmentFrame].forEach(function (frame) { if (frame) window.cancelAnimationFrame(frame); });
    activeFrame = layoutFrame = fragmentFrame = 0;
    if (copyResetTimer) { clearTimeout(copyResetTimer); copyResetTimer = 0; }
    if (!copyButton.disabled) copyButton.textContent = '复制链接';
  }
  window.addEventListener('pagehide', stopTracking);
  window.addEventListener('pageshow', function () { startTracking(); });
  startTracking();
  followFragment();
  document.fonts.ready.then(requestLayout);
})();
