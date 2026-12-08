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

  /* 英文 key 只用于数据与样式，读者看到的是中文栏目和话题。 */
  function typeName(item) {
    var type = BLOG.types[item.type];
    return type ? type.label : '杂项';
  }
  function postLabel(item) {
    var label = el('span', 'commit post-label');
    label.append(el('span', 'type type--' + item.type, typeName(item)));
    if (item.scope) {
      var separator = el('span', 'post-label__separator', '·');
      separator.setAttribute('aria-hidden', 'true');
      label.append(separator, el('span', 'scope', item.scope));
    }
    return label;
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
  var typeLabel = typeName(post);
  document.title = post.title + ' · ' + siteName;
  var description = document.querySelector('meta[name="description"]');
  description.content = post.summary;

  var meta = el('p', 'post-topbar__meta');
  var published = el('time', '', post.date);
  published.dateTime = post.date;
  meta.append(published, ' · ', typeLabel, ' · ', post.scope);
  top.append(meta);

  /* 目录与正文是独立的两列；标题、封面和分页都属于正文列。 */
  var layout = el('div', 'post-layout');
  var content = el('div', 'post-content');
  var hero = el('header', 'post-hero');
  var eyebrow = el('p', 'post-eyebrow');
  eyebrow.append(postLabel(post));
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
  if (post.type === 'reading') {
    heroActions.append(link('阅读栏目 →', NPJX.url('posts.html?type=reading'), 'tool'));
  }
  hero.append(heroActions);
  box.setAttribute('aria-labelledby', 'post-title');
  content.append(hero);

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
    content.append(figure, coverNotice);
    image.src = /^data:image\//i.test(cover) ? cover : NPJX.asset(cover);
  }

  var mobileToc = el('details', 'post-mobile-toc');
  var prose = el('div', 'prose post-prose');
  prose.id = 'article-body';
  prose.tabIndex = -1;
  NPJX.renderBody(post.body, prose);
  /* 已有的独立引文段落只改语义与排版，不改写文章内容。 */
  prose.querySelectorAll('p').forEach(function (paragraph) {
    if (/^[“「『]/.test(paragraph.textContent) && /[”」』]\s*——/.test(paragraph.textContent)) {
      var quote = el('blockquote', 'post-quote');
      paragraph.replaceWith(quote);
      quote.append(paragraph);
    }
  });

  var headings = Array.prototype.slice.call(prose.querySelectorAll('h2'));
  var sidebar = el('aside', 'post-sidebar');
  sidebar.setAttribute('aria-label', '文章目录与信息');
  var sidebarHead = el('div', 'post-sidebar__head');
  var sidebarTitle = el('h2', 'post-toc__title', headings.length ? '目录' : '信息');
  var tocToggle = el('button', 'post-toc-toggle');
  tocToggle.type = 'button';
  tocToggle.id = 'post-toc-toggle';
  tocToggle.setAttribute('aria-controls', 'post-sidebar-body');
  var toggleIcon = el('span', 'post-toc-toggle__icon', '←');
  toggleIcon.setAttribute('aria-hidden', 'true');
  var toggleLabel = el('span', 'post-toc-toggle__label', '收起');
  tocToggle.append(toggleIcon, toggleLabel);
  sidebarHead.append(sidebarTitle, tocToggle);
  var sidebarBody = el('div', 'post-sidebar__body');
  sidebarBody.id = 'post-sidebar-body';
  var tools = el('div', 'post-tools');
  var mobileTools = el('div', 'post-mobile-tools');
  var tocCollapsed = false;
  try { tocCollapsed = sessionStorage.getItem('weblog-post-toc-collapsed') === '1'; } catch (error) {}
  tocToggle.addEventListener('click', function () {
    tocCollapsed = !tocCollapsed;
    try { sessionStorage.setItem('weblog-post-toc-collapsed', tocCollapsed ? '1' : '0'); } catch (error) {}
    applyTocState();
    requestLayout();
  });

  var info = el('section', 'post-info');
  info.append(el('h2', 'post-info__heading', '文章信息'));
  var facts = el('dl');
  function fact(label, value) {
    var row = el('div', 'post-info__row');
    row.append(el('dt', '', label), el('dd', '', value));
    facts.append(row);
  }
  fact('编号', post.id);
  fact('日期', post.date);
  fact('栏目', typeLabel);
  if (post.scope) fact('话题', post.scope);
  info.append(facts);

  var tocNav = null;
  var tocLinks = [];
  var tocSummary = el('summary', 'post-toc__summary', '本页目录 · ' + headings.length + ' 节');
  tocSummary.setAttribute('aria-controls', 'post-toc-nav');
  tocSummary.setAttribute('aria-expanded', 'false');
  mobileToc.append(tocSummary);
  mobileToc.hidden = !headings.length;
  if (headings.length) {
    tocNav = el('nav', 'post-toc');
    tocNav.id = 'post-toc-nav';
    tocNav.setAttribute('aria-label', '文章目录');
    var tocList = el('ol', 'post-toc__list');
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
    sidebarBody.append(tocNav);
  } else {
    sidebarBody.append(el('p', 'post-toc__empty', '这篇文章没有分小节，直接读就好。'));
  }
  mobileToc.addEventListener('toggle', function () {
    tocSummary.setAttribute('aria-expanded', String(mobileToc.open));
    requestLayout();
  });

  var actions = el('section', 'post-actions');
  actions.setAttribute('aria-label', '分享文章');
  var copyButton = el('button', 'post-copy-button', '复制链接');
  copyButton.type = 'button';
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
  actions.append(copyButton, copyStatus, manualCopy);
  if (location.protocol === 'file:') {
    actions.append(el('p', 'post-address-note', '这是本机文件地址，不是其他人可直接打开的公开链接。'));
  } else if (/^(localhost|127\.0\.0\.1|\[::1\])$/i.test(location.hostname)) {
    actions.append(el('p', 'post-address-note', '当前是本机预览地址，部署后才能分享给他人。'));
  }
  tools.append(info, actions);
  sidebarBody.append(tools);
  sidebar.append(sidebarHead, sidebarBody);
  content.append(mobileToc, prose, mobileTools);
  layout.append(sidebar, content);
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
      details.append(postLabel(target), ' · ', date);
      node.append(details);
      return node;
    }
    if (older) pager.append(pagerLink(older, '← 更早的一篇', 'post-pagination__link--older'));
    if (newer) pager.append(pagerLink(newer, '更新的一篇 →', 'post-pagination__link--newer'));
    content.append(pager);
  }
  var bottom = el('div', 'post-bottom');
  var topLink = link('回到顶部 ↑', '#article-top', 'tool');
  bottom.append(link('← 全部文章', NPJX.url('posts.html'), 'tool'), topLink);
  content.append(bottom);

  var desktop = window.matchMedia('(min-width: 1024px)');
  var tocMode = null;
  var navHeader = document.querySelector('header.nav');
  var anchorOffset = 96;
  var tracking = false;
  var activeFrame = 0;
  var layoutFrame = 0;
  var fragmentFrame = 0;
  var copyResetTimer = 0;
  var resizeObserver = window.ResizeObserver ? new window.ResizeObserver(requestLayout) : null;

  function isDesktop() { return desktop.matches; }
  function applyTocState() {
    layout.classList.toggle('is-toc-collapsed', isDesktop() && tocCollapsed);
    sidebarBody.hidden = isDesktop() && tocCollapsed;
    tocToggle.setAttribute('aria-expanded', String(!tocCollapsed));
    var name = headings.length ? '目录' : '侧栏';
    tocToggle.setAttribute('aria-label', (tocCollapsed ? '展开' : '收起') + name);
    tocToggle.title = (tocCollapsed ? '展开' : '收起') + name;
    toggleIcon.textContent = tocCollapsed ? '→' : '←';
    toggleLabel.textContent = tocCollapsed ? (headings.length ? '目录' : '信息') : '收起';
  }
  function moveToc() {
    var wide = isDesktop();
    if (tocMode === wide) return;
    tocMode = wide;
    sidebar.classList.remove('is-sticky');
    if (wide) {
      sidebarBody.append(tools);
      if (tocNav) sidebarBody.insertBefore(tocNav, tools);
    } else {
      if (tocNav) mobileToc.append(tocNav);
      mobileTools.append(tools);
      mobileToc.open = false;
      tocSummary.setAttribute('aria-expanded', 'false');
    }
    applyTocState();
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
    sidebar.classList.toggle('is-sticky', isDesktop() && room > 0);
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
      behavior: animate && window.NPJXMotion && window.NPJXMotion.allowed() ? 'smooth' : 'instant' });
    requestActive();
  }
  function bindFragmentLink(anchor, target) {
    anchor.addEventListener('click', function (event) {
      if (event.defaultPrevented || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (!isDesktop() && anchor.classList.contains('post-toc__link')) {
        mobileToc.open = false;
        tocSummary.setAttribute('aria-expanded', 'false');
      }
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
    if (resizeObserver) {
      resizeObserver.observe(navHeader);
      resizeObserver.observe(sidebar);
    }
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
    if (resizeObserver) resizeObserver.disconnect();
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
