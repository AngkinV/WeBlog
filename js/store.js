/* 在网页上写的内容（写作台、留言板提交的）存在这个浏览器里，这个文件负责把它们和 data.js 里原有的内容合到一起。
 * 每个页面都加载，放在 data.js 后面、site.js 前面：等其他脚本开始画页面时，window.BLOG 里已经是合并好的内容了。
 *
 * 存在哪：localStorage 的 npjx-content。只在这台电脑的这个浏览器里看得到，换一个浏览器就没有了。
 * 想让所有人都看到：写作台 → 备份 → 下载 data.js，用它替换项目里的 js/data.js。 */
(function () {
  'use strict';

  var KEY = 'npjx-content';
  var BLOG = window.BLOG;
  var builtin = JSON.parse(JSON.stringify(BLOG));     /* data.js 里原有的内容，留一份不动的 */

  /* ---------- 检查：浏览器里的内容可能被改坏，或者是从备份文件导入的，不能直接信 ---------- */
  function list(v) { return Array.isArray(v) ? v : []; }
  function text(v, max) { return typeof v === 'string' ? v.slice(0, max) : ''; }
  function id(v) { v = text(v, 60); return /^[\w-]+$/.test(v) ? v : ''; }
  function webUrl(v) { v = text(v, 500).trim(); return /^https?:\/\/[^\s]+$/i.test(v) ? v : ''; }             /* 只认 http 和 https 开头的网址 */
  function linkUrl(v) { v = text(v, 500).trim(); return /^(https?:\/\/|mailto:)[^\s]+$/i.test(v) ? v : ''; }
  function image(v) {                                 /* 图片：要么是上传后转成的一长串字符，要么是站内的文件位置 */
    v = text(v, 4000000).trim();
    return /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v) || /^[\w./-]+$/.test(v) ? v : '';
  }
  function date(v) { v = text(v, 10); return /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v)) ? v : ''; }

  function block(b) {                                 /* 正文里的一块：段落、小标题、代码、列表 */
    if (typeof b === 'string') return b.trim() ? text(b, 20000) : null;
    if (!b || typeof b !== 'object') return null;
    if (typeof b.h === 'string' && b.h.trim()) return { h: text(b.h, 200) };
    if (typeof b.code === 'string' && b.code.trim()) return { code: text(b.code, 50000) };
    if (Array.isArray(b.list)) {
      var items = b.list.map(function (item) { return text(item, 2000); }).filter(function (item) { return item.trim(); });
      return items.length ? { list: items } : null;
    }
    return null;
  }
  function post(p) {
    if (!p || typeof p !== 'object') return null;
    var out = {
      id: id(p.id), type: builtin.types[p.type] ? p.type : '', scope: text(p.scope, 20).trim(), date: date(p.date),
      title: text(p.title, 80).trim(), summary: text(p.summary, 200).trim(), body: list(p.body).map(block).filter(Boolean)
    };
    if (!out.id || !out.type || !out.scope || !out.date || !out.title || !out.body.length) return null;
    if (image(p.cover)) out.cover = image(p.cover);
    return out;
  }
  function friend(f) {
    if (!f || typeof f !== 'object') return null;
    var out = { id: id(f.id), name: text(f.name, 40).trim(), url: webUrl(f.url), desc: text(f.desc, 100).trim() };
    return out.id && out.name && out.url ? out : null;
  }
  function message(m) {
    if (!m || typeof m !== 'object') return null;
    var out = { id: id(m.id), name: text(m.name, 20).trim(), site: webUrl(m.site), text: text(m.text, 500).trim(), time: text(m.time, 30) };
    if (isNaN(Date.parse(out.time))) out.time = '';
    return out.id && out.name && out.text ? out : null;
  }
  function author(a) {
    if (!a || typeof a !== 'object') return null;
    return {
      name: text(a.name, 40).trim(), bio: text(a.bio, 120).trim(), avatar: image(a.avatar),
      links: list(a.links).map(function (link) {
        return link && typeof link === 'object' ? { label: text(link.label, 20).trim(), href: linkUrl(link.href) } : null;
      }).filter(function (link) { return link && link.label; }).slice(0, 6)
    };
  }
  function ids(v) { return list(v).map(id).filter(Boolean); }
  function clean(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    var removed = raw.removed && typeof raw.removed === 'object' ? raw.removed : {};
    return {
      posts: list(raw.posts).map(post).filter(Boolean),
      friends: list(raw.friends).map(friend).filter(Boolean),
      messages: list(raw.messages).map(message).filter(Boolean),
      author: author(raw.author),
      url: webUrl(raw.url),
      removed: { posts: ids(removed.posts), friends: ids(removed.friends), messages: ids(removed.messages) }   /* data.js 里原有、但在网页上删掉了的 */
    };
  }

  /* ---------- 读、写 ---------- */
  function read() {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    return clean(raw);
  }
  function write(data) {                              /* 存不进去（浏览器不让存，或者满了）时返回 false */
    try { localStorage.setItem(KEY, JSON.stringify(clean(data))); return true; } catch (e) { return false; }
  }
  function clear() {
    try { localStorage.removeItem(KEY); return true; } catch (e) { return false; }
  }

  /* ---------- 合并：原有的内容，去掉被删的，再加上、换上浏览器里的 ---------- */
  function overlay(base, extra, hidden) {             /* id 相同的，用浏览器里的那一份 */
    var out = base.filter(function (item) { return !item.id || hidden.indexOf(item.id) < 0; });
    extra.forEach(function (item) {
      var at = -1;
      out.forEach(function (old, i) { if (old.id === item.id) at = i; });
      if (at >= 0) out[at] = item; else out.push(item);
    });
    return out;
  }
  function apply() {
    var data = read(), base = JSON.parse(JSON.stringify(builtin));
    BLOG.posts = overlay(list(base.posts), data.posts, data.removed.posts);
    BLOG.messages = overlay(list(base.messages), data.messages, data.removed.messages);
    BLOG.links = list(base.links);
    if (!BLOG.links.length) BLOG.links.push({ title: '朋友们', note: '', items: [] });
    BLOG.links[0].items = overlay(list(BLOG.links[0].items), data.friends, data.removed.friends);   /* 网页上加的友链都进第一组 */
    BLOG.author = base.author || {};
    if (data.author) {
      BLOG.author = data.author;
      if (!BLOG.author.name) BLOG.author.name = (base.author || {}).name || '';
    }
    BLOG.url = data.url || base.url || '';
    return data;
  }

  /* ---------- 导出成一份新的 data.js ---------- */
  function exportText() {
    var all = { name: BLOG.name, desc: BLOG.desc, url: BLOG.url, author: BLOG.author, links: BLOG.links, messages: BLOG.messages, types: BLOG.types, posts: BLOG.posts };
    return '/*\n' +
      ' * 博客的全部内容都在这个文件里。这一份是从“写作台 → 备份”导出的，导出时间：' + new Date().toLocaleString('zh-CN') + '。\n' +
      ' *\n' +
      ' * 平时不用手改这个文件：在网页上的写作台里写，写完再导出一份来替换它。\n' +
      ' * 要手改的话：author 是写的人，links 是友链，messages 是留言，posts 是文章。\n' +
      ' *   文章的 type 是 fix / feat / docs / refactor / chore 之一；填了 cover 的文章会出现在首页轮播图里；\n' +
      ' *   body 是正文：一个字符串是一个段落，{ "h": "小标题" }，{ "code": "代码" }，{ "list": ["条目"] }。\n' +
      ' */\n' +
      'window.BLOG = ' + JSON.stringify(all, null, 2) + ';\n';
  }

  function uid(prefix) { return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }

  apply();
  window.STORE = { read: read, write: write, clear: clear, apply: apply, builtin: builtin, exportText: exportText, uid: uid, webUrl: webUrl };
})();
