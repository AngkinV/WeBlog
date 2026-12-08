/* 留言板：填表、检查格式、存进这个浏览器（store.js），再画出来 */
(function () {
  'use strict';

  var BLOG = window.BLOG, NPJX = window.NPJX, STORE = window.STORE, el = NPJX.el;
  var form = document.getElementById('gb-form');
  var name = document.getElementById('gb-name'), site = document.getElementById('gb-site'), text = document.getElementById('gb-text');
  var left = document.getElementById('gb-left'), notice = document.getElementById('gb-notice');
  var box = document.getElementById('gb-list'), count = document.getElementById('gb-count');
  var MAX = 500;

  function when(time) {                                 /* 2026-11-15 19:40 这样的写法 */
    var d = new Date(time);
    if (isNaN(d)) return '';
    function two(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()) + ' ' + two(d.getHours()) + ':' + two(d.getMinutes());
  }

  function render() {
    var all = (BLOG.messages || []).slice().sort(function (a, b) { return (b.time || '').localeCompare(a.time || ''); });
    count.textContent = all.length ? '共 ' + all.length + ' 条' : '';
    box.textContent = '';
    if (!all.length) { box.append(el('li', 'gb__empty', '还没有留言，来写第一条。')); return; }
    all.forEach(function (m) {
      var li = el('li', 'msg'), head = el('div', 'msg__head');
      var mark = el('span', 'msg__mark', m.name.slice(0, 1).toUpperCase());
      mark.setAttribute('aria-hidden', 'true');
      var who;
      if (m.site) {
        who = el('a', 'msg__name', m.name);
        who.href = m.site;
        who.target = '_blank';
        who.rel = 'noopener nofollow';
      } else {
        who = el('span', 'msg__name', m.name);
      }
      var time = el('time', 'msg__time', when(m.time));
      if (m.time) time.dateTime = m.time;
      var del = el('button', 'copy', '删除');
      del.type = 'button';
      del.setAttribute('aria-label', '删除 ' + m.name + ' 的留言');
      NPJX.twice(del, '确定删除？', function () { remove(m.id); });
      head.append(mark, who, time, del);
      li.append(head, el('p', 'msg__text', m.text));    /* 留言一律当成纯文字显示，写了 HTML 也不会生效 */
      box.append(li);
    });
  }

  function remove(id) {
    var data = STORE.read();
    data.messages = data.messages.filter(function (m) { return m.id !== id; });
    if (data.removed.messages.indexOf(id) < 0) data.removed.messages.push(id);
    if (!STORE.write(data)) { NPJX.say(notice, '没删掉：浏览器不让保存。', true); return; }
    STORE.apply();
    render();
  }

  function counter() { left.textContent = text.value.length + ' / ' + MAX; }
  text.addEventListener('input', counter);

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    NPJX.say(notice, '');
    var who = name.value.trim(), url = site.value.trim(), body = text.value.trim();
    var ok = NPJX.check([
      [name, !who ? '写个昵称，让我知道怎么称呼你。' : who.length > 20 ? '昵称最多 20 个字。' : ''],
      [site, url && !STORE.webUrl(url) ? '网址要以 http:// 或 https:// 开头。不想留可以空着。' : ''],
      [text, !body ? '留言还是空的。' : body.length > MAX ? '留言最多 ' + MAX + ' 个字，现在是 ' + body.length + ' 个。' : '']
    ]);
    if (!ok) return;
    var data = STORE.read();
    data.messages.push({ id: STORE.uid('m'), name: who, site: url, text: body, time: new Date().toISOString() });
    if (!STORE.write(data)) { NPJX.say(notice, '没留上：浏览器不让保存，或者已经存满了。', true); return; }
    STORE.apply();
    render();
    text.value = '';
    counter();
    NPJX.say(notice, '留言已经贴上了。');
  });

  counter();
  render();
})();
