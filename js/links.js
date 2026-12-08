/* 友链页：友链列表 + 本站信息（给别人复制用）。内容都在 data.js 的 links、name、desc、url 里 */
(function () {
  'use strict';

  var BLOG = window.BLOG, NPJX = window.NPJX, el = NPJX.el;

  /* ---------- 友链：一组一个小标题 ---------- */
  var box = document.getElementById('links');
  (BLOG.links || []).forEach(function (group) {
    box.append(el('h2', '', group.title));
    if (group.note) box.append(el('p', 'links__note', group.note));
    if (!group.items || !group.items.length) {
      box.append(el('p', 'links__empty', '这里还空着。'));
      return;
    }
    var list = el('ul', 'friends');
    group.items.forEach(function (site) {
      var host = site.url;
      try { host = new URL(site.url).host.replace(/^www\./, ''); } catch (e) {}
      var li = el('li'), a = el('a', 'friend');
      a.href = site.url;
      a.target = '_blank';
      a.rel = 'noopener';
      var mark = el('span', 'friend__mark', site.name.slice(0, 1).toUpperCase());
      mark.setAttribute('aria-hidden', 'true');
      a.append(mark, el('span', 'friend__name', site.name), el('span', 'friend__desc', site.desc || ''), el('span', 'friend__host', host));
      li.append(a);
      list.append(li);
    });
    box.append(list);
  });

  /* ---------- 本站信息：每一行带一个“复制”按钮 ---------- */
  function copy(text) {
    function oldWay() {                                     /* 借一个看不见的输入框来复制 */
      return new Promise(function (resolve, reject) {
        var area = el('textarea', 'sr-only');
        area.value = text;
        document.body.append(area);
        area.select();
        var ok = false;
        try { ok = document.execCommand('copy'); } catch (e) {}
        area.remove();
        if (ok) resolve(); else reject();
      });
    }
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).catch(oldWay);
    return oldWay();                                        /* 浏览器不给用新办法时，再试老办法 */
  }
  var info = document.getElementById('site-info');
  [['名称', BLOG.name], ['描述', BLOG.desc], ['地址', BLOG.url]].forEach(function (row) {
    var line = el('div'), value = el('dd');
    line.append(el('dt', '', row[0]), value);
    if (row[1]) {
      value.textContent = row[1];
      var btn = el('button', 'copy', '复制');
      btn.type = 'button';
      btn.setAttribute('aria-label', '复制' + row[0]);
      btn.addEventListener('click', function () {
        copy(row[1]).then(function () { btn.textContent = '已复制'; }, function () { btn.textContent = '没复制上'; });
        setTimeout(function () { btn.textContent = '复制'; }, 1500);
      });
      line.append(btn);
    } else {
      value.append(el('span', 'placeholder', '（网站上线后，在 js/data.js 的 url 里填上网址）'));
    }
    info.append(line);
  });
})();
