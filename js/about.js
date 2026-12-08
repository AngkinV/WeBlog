/* 关于页的真实文章档案与折叠入口。公共主题/导航/FAB不在这里重复实现。 */
(function () {
  'use strict';

  const BLOG = window.BLOG;
  const NPJX = window.NPJX;
  const posts = NPJX.sorted();
  document.title = '关于 · ' + BLOG.name;
  document.querySelectorAll('.about-main [data-site-name]').forEach(function (node) {
    node.textContent = BLOG.name;
  });
  document.querySelector('[data-about-description]').textContent = BLOG.desc;
  document.querySelector('[data-about-period]').textContent = posts.length
    ? posts[posts.length - 1].date + ' 至 ' + posts[0].date
    : '还没有文章';

  const latestLink = document.getElementById('about-latest');
  const latestMeta = document.querySelector('[data-about-latest-meta]');
  const latestTitle = document.querySelector('[data-about-latest-title]');
  if (posts.length) {
    const latest = posts[0];
    latestLink.href = NPJX.url('post.html?id=' + encodeURIComponent(latest.id));
    latestLink.setAttribute('aria-label', '阅读最新文章：' + latest.title);
    latestLink.title = latest.title;
    latestMeta.textContent = latest.type + (latest.scope ? '(' + latest.scope + ')' : '') + ' · ' + latest.date;
    latestTitle.textContent = latest.title;
  } else {
    latestMeta.textContent = '还没有文章';
    latestTitle.textContent = '打开文章列表';
  }
  document.getElementById('about-contact-empty').hidden = BLOG.author.links.some(function (link) {
    return Boolean(link.href);
  });

  /* ---------- 这个站现在的样子：全部来自 BLOG 里真实载入的文章 ---------- */
  function setFigure(key, value) {
    const box = document.querySelector('[data-figure="' + key + '"]');
    if (box) box.textContent = value;
  }
  function setNote(key, text) {
    const box = document.querySelector('[data-figure-note="' + key + '"]');
    if (box) box.textContent = text;
  }

  const dated = posts.filter(function (post) { return /^\d{4}-\d{2}-\d{2}$/.test(post.date || ''); });
  const scopes = {};
  posts.forEach(function (post) {
    const scope = (post.scope || '').trim();
    if (scope) scopes[scope] = (scopes[scope] || 0) + 1;
  });
  const scopeNames = Object.keys(scopes).sort(function (a, b) { return scopes[b] - scopes[a] || a.localeCompare(b); });

  const typeCounts = {};
  posts.forEach(function (post) { typeCounts[post.type] = (typeCounts[post.type] || 0) + 1; });
  const primaryType = Object.keys(typeCounts).sort(function (a, b) {
    return typeCounts[b] - typeCounts[a] || a.localeCompare(b);
  })[0];

  setFigure('posts', posts.length);
  setNote('posts', posts.length ? '从 ' + posts[posts.length - 1].date + ' 开始写' : '还没有文章');

  if (dated.length) {
    const first = new Date(dated[dated.length - 1].date + 'T00:00:00Z');
    const last = new Date(dated[0].date + 'T00:00:00Z');
    const span = Math.round((last - first) / 86400000) + 1;
    setFigure('span', span);
    setNote('span', dated[dated.length - 1].date + ' 至 ' + dated[0].date);
  } else {
    setFigure('span', '—');
    setNote('span', '还没有可用的日期');
  }

  setFigure('scopes', scopeNames.length);
  setNote('scopes', scopeNames.length ? scopeNames.slice(0, 4).join('、') + (scopeNames.length > 4 ? ' 等' : '') : '还没写过话题');

  if (primaryType && BLOG.types[primaryType]) {
    setFigure('primary', BLOG.types[primaryType].label);
    setNote('primary', primaryType + ' · ' + typeCounts[primaryType] + ' 篇 / ' + posts.length + ' 篇');
  } else {
    setFigure('primary', '—');
    setNote('primary', '还没有可统计的类型');
  }

  /* ---------- 写过的话题 ---------- */
  const topicList = document.getElementById('about-topic-list');
  topicList.replaceChildren();
  if (scopeNames.length) {
    scopeNames.forEach(function (scope) {
      const item = NPJX.el('li', 'about-topic');
      const link = NPJX.el('a', 'about-topic__link');
      link.href = NPJX.url('posts.html?scope=' + encodeURIComponent(scope));
      const bar = NPJX.el('span', 'about-topic__bar');
      const fill = NPJX.el('span', 'about-topic__fill');
      fill.style.width = Math.round(scopes[scope] / scopes[scopeNames[0]] * 100) + '%';
      bar.append(fill);
      link.append(
        NPJX.el('span', 'about-topic__name', scope),
        bar,
        NPJX.el('span', 'about-topic__count', scopes[scope] + ' 篇')
      );
      item.append(link);
      topicList.append(item);
    });
  } else {
    const item = NPJX.el('li', 'about-topic');
    item.append(NPJX.el('p', 'about-section-note', '还没有文章带话题。'));
    topicList.append(item);
  }

  /* ---------- 最近的记录 ---------- */
  const recentList = document.getElementById('about-recent-list');
  recentList.replaceChildren();
  posts.slice(0, 5).forEach(function (post, index) {
    const item = NPJX.el('li', 'about-recent-item');
    const link = NPJX.el('a', 'about-recent-link');
    link.href = NPJX.url('post.html?id=' + encodeURIComponent(post.id));

    const head = NPJX.el('div', 'about-recent-head');
    const time = NPJX.el('time', '', post.date || '未填写日期');
    time.dateTime = post.date || '';
    head.append(NPJX.el('span', 'about-recent-index', String(index + 1).padStart(2, '0')), NPJX.commit(post), time);

    link.append(head, NPJX.el('span', 'about-recent-title', post.title));
    if (post.summary) link.append(NPJX.el('span', 'about-recent-summary', post.summary));
    item.append(link);
    recentList.append(item);
  });
  if (!posts.length) {
    const item = NPJX.el('li', 'about-recent-item');
    item.append(NPJX.el('p', 'about-section-note', '还没有文章。'));
    recentList.append(item);
  }

  /* 旧 #types / #contact 地址继续可用。先展开真实 details，再滚动及移动焦点。 */
  const fragments = {
    '#types': 'types',
    '#contact': 'contact',
    '#about-types-panel': 'types',
    '#about-contact-panel': 'contact',
    '#about-profile-title': 'about-profile-title',
    '#next-title': 'next-title'
  };
  function revealFragment() {
    const id = fragments[location.hash];
    if (!id) return;
    const target = document.getElementById(id);
    target.closest('details').open = true;
    requestAnimationFrame(function () {
      target.scrollIntoView({ block: 'start', behavior: window.NPJXMotion.allowed() ? 'smooth' : 'instant' });
      if (target.tagName !== 'SUMMARY') target.tabIndex = -1;
      target.focus({ preventScroll: true });
    });
  }
  document.addEventListener('click', function (event) {
    const link = event.target.closest('a[href="#contact"], a[href="#types"]');
    if (!link) return;
    const hash = link.getAttribute('href');
    document.getElementById(fragments[hash]).closest('details').open = true;
    if (location.hash === hash) {
      event.preventDefault();
      revealFragment();
    }
  });
  window.addEventListener('hashchange', revealFragment);
  revealFragment();
})();
