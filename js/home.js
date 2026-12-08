/* 用户 2026-12-07 参考：满幅 7:5 首屏、四行文章索引、50:50 关于。
 * 只消费 BLOG → STORE → NPJX 的真实文章；不把模板日期/阅读时间当数据。 */
(function () {
  'use strict';
  var BLOG = window.BLOG, NPJX = window.NPJX;
  var posts = NPJX.sorted(), el = NPJX.el, count = posts.length;
  function setText(id, text) { var node = document.getElementById(id); if (node) node.textContent = text; }
  var newest = count ? posts[0].date : '';
  var oldest = count ? posts[count - 1].date.slice(0, 7) : '';
  setText('status-range', count ? oldest + ' / ' + newest.slice(5) : '暂无文章');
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
