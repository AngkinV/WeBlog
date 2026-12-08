/* 每个页面都会加载：导航栏、主题切换、“写的人”的信息、右下角的悬浮按钮，以及几个公用的小函数 */
(function () {
  'use strict';

  var BLOG = window.BLOG;
  var THEME_KEY = 'npjx-theme';
  var root = document.documentElement;

  /* ---------- 路径 ----------
     index.html 在根目录，其他页面都在 pages/ 里，脚本却由两边共用。
     所以按“当前页面在哪”算前缀，别在代码里写死某一侧的写法。
       url('posts.html')  → 根目录：pages/posts.html；pages/ 里：posts.html
       asset('img/a.svg') → 根目录：img/a.svg；        pages/ 里：../img/a.svg */
  var IN_PAGES = /\/pages\//.test(location.pathname);
  function url(page) { return (IN_PAGES ? '' : 'pages/') + page; }
  function asset(path) { return (IN_PAGES ? '../' : '') + path; }
  function home(hash) { return (IN_PAGES ? '../' : '') + 'index.html' + (hash || ''); }   /* 首页在根目录，两边写法一样 */

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  /* ---------- 文章相关 ---------- */
  function sorted() {
    var order = BLOG.posts.slice();                       /* 同一天的几篇：后写的排前面 */
    return order.slice().sort(function (a, b) { return b.date.localeCompare(a.date) || order.indexOf(b) - order.indexOf(a); });
  }
  function commit(post) {
    var box = el('span', 'commit');
    box.append(el('span', 'type type--' + post.type, post.type));
    if (post.scope) box.append(el('span', 'scope', '(' + post.scope + ')'));
    return box;
  }
  function card(post) {
    var a = el('a', 'card');
    a.href = url('post.html?id=' + encodeURIComponent(post.id));
    var body = el('span', 'card__body');
    body.append(el('span', 'card__title', post.title), el('span', 'card__sum', post.summary));
    a.append(el('span', 'card__date', post.date), body, commit(post));
    return a;
  }

  /* 图标工具保留 SVG，只有真实状态标签改变；旧纯文字按钮也兼容。 */
  function setToolLabel(button, text) {
    if (!button) return;
    var label = button.querySelector('[data-tool-label]');
    if (label) label.textContent = text; else button.textContent = text;
    button.title = text;
  }
  document.querySelectorAll('[data-site-name]').forEach(function (node) { node.textContent = BLOG.name || '能跑就行'; });
  document.querySelectorAll('[data-year]').forEach(function (node) { node.textContent = new Date().getFullYear(); });
  if (BLOG.name) document.title = document.title.replace('能跑就行', BLOG.name);

  /* ---------- 主题：自动 / 白天 / 深夜 ---------- */
  var THEMES = ['auto', 'light', 'dark'];
  var THEME_NAMES = { auto: '自动', light: '白天', dark: '深夜' };
  var themeBtn = document.getElementById('theme-btn');

  function themePref() {
    var pref = null;
    try { pref = localStorage.getItem(THEME_KEY); } catch (e) {}
    return THEMES.indexOf(pref) >= 0 ? pref : 'dark';
  }
  function applyTheme() {
    var pref = themePref();
    var hour = new Date().getHours();
    root.dataset.theme = pref === 'auto' ? ((hour >= 22 || hour < 6) ? 'dark' : 'light') : pref;
    if (themeBtn) {
      setToolLabel(themeBtn, '主题：' + THEME_NAMES[pref]);
      themeBtn.dataset.preference = pref;
      var next = THEMES[(THEMES.indexOf(pref) + 1) % THEMES.length];
      themeBtn.setAttribute('aria-label', '当前主题：' + THEME_NAMES[pref] + '；点击切换为' + THEME_NAMES[next]);
    }
  }
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = THEMES[(THEMES.indexOf(themePref()) + 1) % THEMES.length];
      try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
      applyTheme();
    });
  }
  applyTheme();
  setInterval(applyTheme, 60000);

  /* ---------- 窄屏菜单 ---------- */
  var toggle = document.getElementById('nav-toggle');
  var menu = document.getElementById('nav-menu');
  function setMenu(open) {
    menu.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? '关闭主导航' : '打开主导航');
  }
  if (toggle && menu) {
    toggle.addEventListener('click', function () { setMenu(!menu.classList.contains('open')); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); toggle.focus(); }
    });
    menu.addEventListener('click', function (e) {
      if (e.target instanceof Element && e.target.closest('a')) setMenu(false);
    });
    document.addEventListener('click', function (e) {
      if (!menu.contains(e.target) && !toggle.contains(e.target)) setMenu(false);
    });
    var desktopNav = window.matchMedia('(min-width: 768px)');
    function resetMenu() { if (desktopNav.matches) setMenu(false); }
    desktopNav.addEventListener('change', resetMenu);
  }

  /* ---------- 写的人（data.js 里的 author）。页面上写 data-author="name" 这样的标记，这里把内容填进去 ---------- */
  var author = BLOG.author || {};
  document.querySelectorAll('[data-author]').forEach(function (node) {
    var what = node.dataset.author;
    if (what === 'name') node.textContent = author.name || '（名字）';
    if (what === 'bio') {
      if (author.bio) node.textContent = author.bio;
      else node.append(el('span', 'placeholder', '（这里放一句自我介绍：点右下角的圆按钮 → 个人资料里填）'));
    }
    if (what === 'avatar') {
      if (author.avatar) {
        var img = el('img');
        img.src = asset(author.avatar);
        img.alt = '';
        node.append(img);
      } else {
        node.textContent = (author.name || '?').slice(0, 1).toUpperCase();
      }
    }
    if (what === 'links') {                              /* 放在已有的按钮前面 */
      var first = node.firstChild;
      (author.links || []).forEach(function (link) {
        if (!link.href) return;
        var a = el('a', 'btn btn--ghost', link.label);
        a.href = link.href;
        if (/^https?:/.test(link.href)) { a.target = '_blank'; a.rel = 'noopener'; }
        node.insertBefore(a, first);
      });
    }
    if (what === 'tags') {                               /* 写过的话题：从文章的 scope 里数出来，写得多的排前面 */
      var seen = {};
      BLOG.posts.forEach(function (p) { seen[p.scope] = (seen[p.scope] || 0) + 1; });
      Object.keys(seen).sort(function (a, b) { return seen[b] - seen[a] || a.localeCompare(b); }).slice(0, 8)
        .forEach(function (scope) { node.append(el('li', '', scope)); });
    }
  });

  /* ---------- 页面上的篇数（data-count="fix" / "all"） ---------- */
  document.querySelectorAll('[data-count]').forEach(function (node) {
    var type = node.dataset.count;
    node.textContent = BLOG.posts.filter(function (p) { return type === 'all' || p.type === type; }).length;
  });

  /* ---------- 正文：把文章的 body 画成段落、小标题、代码、列表。文章页和写作台的预览都用它 ---------- */
  function renderBody(blocks, box) {
    blocks.forEach(function (block) {
      if (typeof block === 'string') {
        box.append(el('p', '', block));
      } else if (block.h) {
        box.append(el('h2', '', block.h));
      } else if (block.code) {
        var pre = el('pre');
        pre.tabIndex = 0;                                  /* 代码太长时可以用键盘左右滚动 */
        pre.append(el('code', '', block.code));
        box.append(pre);
      } else if (block.list) {
        var ul = el('ul');
        block.list.forEach(function (item) { ul.append(el('li', '', item)); });
        box.append(ul);
      }
    });
  }

  /* ---------- 表单用的三个小函数（写作台、留言板） ---------- */
  /* 检查：传进来一组 [输入框, 错误提示]，提示为空表示这一项没问题。有错就标红、把字写在输入框下面，并跳到第一个出错的地方 */
  function check(pairs) {
    var first = null;
    pairs.forEach(function (pair) {
      var input = pair[0], message = pair[1], err = document.getElementById(input.id + '-err');
      if (err) err.textContent = message;
      if (message) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
      if (message && !first) first = input;
      if (!input.dataset.watched) {                        /* 开始改这一项时，先把上次的错误提示收起来 */
        input.dataset.watched = '1';
        input.addEventListener('input', function () {
          input.removeAttribute('aria-invalid');
          if (err) err.textContent = '';
        });
      }
    });
    if (first) first.focus();
    return !first;
  }
  /* 提示条：成功是绿的，bad 为 true 时是红的；link 是提示后面跟的一个链接 */
  function say(node, message, bad, link) {
    node.textContent = message;
    node.hidden = !message;
    node.classList.toggle('notice--bad', !!bad);
    if (message && link) {
      var a = el('a', '', link.text);
      a.href = link.href;
      node.append(' ', a);
    }
  }
  /* 要点两次才生效的按钮（删除、清空）：点第一下只是换成“确定？”，3 秒内不点第二下就变回去 */
  function twice(btn, question, action) {
    var label = btn.textContent, armed = false, timer = 0;
    function reset() { armed = false; btn.textContent = label; btn.classList.remove('is-armed'); }
    btn.addEventListener('click', function () {
      clearTimeout(timer);
      if (armed) { reset(); action(); return; }
      armed = true;
      btn.textContent = question;
      btn.classList.add('is-armed');
      timer = setTimeout(reset, 3000);
    });
  }

  /* ---------- 页脚：返回顶部与真实 RSS 导出 ---------- */
  document.querySelectorAll('[data-back-top]').forEach(function (link) {
    link.addEventListener('click', function (event) {
      event.preventDefault();
      var motion = window.NPJXMotion;
      window.scrollTo({ top: 0, behavior: motion && motion.allowed() ? 'smooth' : 'auto' });
    });
  });
  function xml(value) {
    var entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (char) { return entities[char]; });
  }
  function rssSource() {
    var local = new URL(home(), location.href), configured = null;
    try { if (BLOG.url) configured = new URL(BLOG.url); } catch (error) {}
    if (configured && !/^https?:$/.test(configured.protocol)) configured = null;
    if (configured && !/\/$|\.html?$/.test(configured.pathname)) configured.pathname += '/';
    return { base: configured || local, public: !!configured };
  }
  function buildRSS() {
    var source = rssSource(), base = source.base;
    var items = sorted().map(function (post) {
      var address = new URL('pages/post.html?id=' + encodeURIComponent(post.id), base).href;
      var pubDate = '';
      if (/^\d{4}-\d{2}-\d{2}$/.test(post.date)) {
        var date = new Date(post.date + 'T00:00:00Z');
        if (!isNaN(date.getTime())) pubDate = '<pubDate>' + date.toUTCString() + '</pubDate>';
      }
      return '<item><title>' + xml(post.title) + '</title><link>' + xml(address) + '</link><guid isPermaLink="true">' + xml(address) + '</guid><description>' + xml(post.summary) + '</description><category>' + xml(post.type) + '</category>' + pubDate + '</item>';
    });
    return '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>' + xml(BLOG.name) + '</title><link>' + xml(base.href) + '</link><description>' + xml(BLOG.desc) + '</description><language>zh-CN</language>' + items.join('') + '</channel></rss>';
  }
  document.querySelectorAll('[data-rss]').forEach(function (button) {
    button.title = BLOG.url ? '导出当前文章的 RSS 文件' : '导出 RSS 文件；未配置公开网址，文件中的本地地址只能在本机或当前预览中使用';
    button.addEventListener('click', function () {
      var status = document.getElementById('rss-status');
      try {
        var blob = new Blob([buildRSS()], { type: 'application/rss+xml;charset=utf-8' });
        var blobURL = URL.createObjectURL(blob), download = el('a');
        download.href = blobURL; download.download = 'articles.xml'; download.hidden = true;
        document.body.append(download); download.click(); download.remove();
        setTimeout(function () { URL.revokeObjectURL(blobURL); }, 1000);
        if (status) { status.className = 'foot__status'; status.textContent = rssSource().public ? 'RSS 文件已导出，包含当前站内文章。' : 'RSS 文件已导出。未配置公开网址，其中的本地地址不是公网订阅源。'; }
      } catch (error) {
        if (status) { status.className = 'foot__status'; status.textContent = '当前浏览器无法导出 RSS，请从写作台备份文章。'; }
      }
    });
  });
  window.NPJXRSS = { build: buildRSS };

  /* ---------- 右下角的悬浮按钮：点开是写作台和留言板的入口 ---------- */
  var FAB = [
    ['写文章', 'write.html#post', 'post'], ['个人资料', 'write.html#profile', 'profile'], ['加友链', 'write.html#links', 'links'],
    ['换开场', 'write.html#opening', 'opening'], ['备份和导出', 'write.html#backup', 'backup'], ['留言板', 'guestbook.html', 'guestbook']
  ];
  var fab = el('div', 'fab'), fabBtn = el('button', 'fab__btn'), fabMenu = el('nav', 'fab__menu');
  fabBtn.type = 'button';
  fabBtn.setAttribute('aria-label', '写点什么');
  fabBtn.setAttribute('aria-controls', 'fab-menu');
  fabBtn.innerHTML = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M10 4v12M4 10h12"/></svg>';
  fabMenu.id = 'fab-menu';
  fabMenu.setAttribute('aria-label', '写作台和留言板');
  FAB.forEach(function (item) {
    var a = el('a');
    a.href = url(item[1]);
    a.append(el('span', '', item[0]), el('span', 'fab__cmd', item[2]));
    fabMenu.append(a);
  });
  function setFab(open) {
    fab.classList.toggle('open', open);
    fabBtn.setAttribute('aria-expanded', String(open));
  }
  fabBtn.addEventListener('click', function () { setFab(!fab.classList.contains('open')); });
  fabMenu.addEventListener('click', function () { setFab(false); });
  document.addEventListener('click', function (e) { if (!fab.contains(e.target)) setFab(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && fab.classList.contains('open')) { setFab(false); fabBtn.focus(); }
  });
  fab.append(fabBtn, fabMenu);
  setFab(false);
  document.body.append(fab);

  window.NPJX = { el: el, sorted: sorted, commit: commit, card: card, renderBody: renderBody, check: check, say: say, twice: twice, url: url, asset: asset, home: home, setToolLabel: setToolLabel };
  root.dataset.siteReady = 'true';
})();
