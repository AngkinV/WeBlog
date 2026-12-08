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
