/* 写作台：写文章、改个人资料、加友链、换开场视频、备份。提交的内容存进这个浏览器（见 store.js），不用改代码。 */
(function () {
  'use strict';

  var BLOG = window.BLOG, NPJX = window.NPJX, STORE = window.STORE, el = NPJX.el;
  function $(id) { return document.getElementById(id); }
  function save(data, notice) {                          /* 存进浏览器并重新合并；存不进去就在表单上说明 */
    if (!STORE.write(data)) {
      NPJX.say(notice, '没保存上：浏览器不让保存，或者已经存满了。图片最占地方，可以少放几张封面，或者先去“备份”里导出。', true);
      return false;
    }
    STORE.apply();
    return true;
  }
  function isBuiltin(kind, id) {                         /* 这一项是不是 data.js 里原有的 */
    var base = kind === 'friends' ? ((STORE.builtin.links || [])[0] || {}).items : STORE.builtin[kind];
    return (base || []).some(function (item) { return item.id === id; });
  }
  function drop(data, kind, id) {                        /* 删掉一项：浏览器里的直接删，data.js 里原有的记成“已删” */
    data[kind] = data[kind].filter(function (item) { return item.id !== id; });
    if (isBuiltin(kind, id) && data.removed[kind].indexOf(id) < 0) data.removed[kind].push(id);
  }

  /* ---------- 上面的几个标签：地址里 # 后面是哪个，就显示哪一块 ---------- */
  var TABS = ['post', 'profile', 'links', 'opening', 'backup'];
  function showTab() {
    var want = location.hash.slice(1);
    if (TABS.indexOf(want) < 0) want = 'post';
    TABS.forEach(function (tab) {
      $('panel-' + tab).hidden = tab !== want;
      var link = document.querySelector('.tabs a[href="#' + tab + '"]');
      if (tab === want) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current');
    });
    if (want === 'backup') renderBackup();
  }
  window.addEventListener('hashchange', showTab);

  /* ---------- 图片：选了以后在浏览器里缩小、转成 JPEG，变成一长串字符存起来 ---------- */
  function readImage(file, maxW, maxH, square) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type)) { reject(new Error('这不是图片文件。')); return; }
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        var sw = img.naturalWidth, sh = img.naturalHeight, sx = 0, sy = 0;
        if (!sw || !sh) { reject(new Error('这张图片打不开，换一张试试。')); return; }
        if (square) { var side = Math.min(sw, sh); sx = (sw - side) / 2; sy = (sh - side) / 2; sw = sh = side; }   /* 头像：取中间的正方形 */
        var k = Math.min(1, maxW / sw, maxH / sh);
        var canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(sw * k));
        canvas.height = Math.max(1, Math.round(sh * k));
        var ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';                            /* 透明的地方垫成白色，JPEG 没有透明 */
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', .82));
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('这张图片打不开，换一张试试。')); };
      img.src = url;
    });
  }
  function picker(name, maxW, maxH, square, onChange) {  /* 一个“选图片”的小组件，返回读、写当前图片的两个函数 */
    var input = $(name), img = $(name + '-img'), clear = $(name + '-clear'), err = $(name + '-err'), value = '';
    function set(next) {
      value = next || '';
      img.hidden = clear.hidden = !value;
      if (value) img.src = value; else img.removeAttribute('src');
      if (onChange) onChange();
    }
    input.addEventListener('change', function () {
      var file = input.files[0];
      input.value = '';                                    /* 这样再选同一张图也会有反应 */
      if (!file) return;
      err.textContent = '';
      readImage(file, maxW, maxH, square).then(set, function (e) { err.textContent = e.message; });
    });
    clear.addEventListener('click', function () { set(''); });
    return { get: function () { return value; }, set: set };
  }

  /* ---------- 正文的写法：空一行是新段落，## 小标题，- 列表，三个反引号包住代码 ---------- */
  function parseBody(text) {
    var blocks = [], para = [], items = [], code = null;
    function flush() {
      if (para.length) {
        blocks.push(para.reduce(function (all, line) {     /* 同一段里换了行：中文直接接上，英文单词之间补一个空格 */
          return all + (/[A-Za-z0-9,.;:!?)]$/.test(all) && /^[A-Za-z0-9(]/.test(line) ? ' ' : '') + line;
        }));
      }
      if (items.length) blocks.push({ list: items });
      para = []; items = [];
    }
    text.replace(/\r\n?/g, '\n').split('\n').forEach(function (line) {
      if (code) {
        if (line.trim() === '```') { if (code.join('\n').trim()) blocks.push({ code: code.join('\n') }); code = null; }
        else code.push(line);
        return;
      }
      var t = line.trim();
      if (/^```/.test(t)) { flush(); code = []; }
      else if (/^##\s+\S/.test(t)) { flush(); blocks.push({ h: t.replace(/^##\s+/, '') }); }
      else if (/^[-*]\s+\S/.test(t)) { if (para.length) flush(); items.push(t.replace(/^[-*]\s+/, '')); }
      else if (!t) flush();
      else { if (items.length) flush(); para.push(t); }
    });
    if (code && code.join('\n').trim()) blocks.push({ code: code.join('\n') });   /* 忘了写结尾的三个反引号，也当成代码 */
    flush();
    return blocks;
  }
  function bodyText(blocks) {                            /* 反过来：把已有文章的正文变回上面那种写法，方便修改 */
    return blocks.map(function (b) {
      if (typeof b === 'string') return b;
      if (b.h) return '## ' + b.h;
      if (b.code) return '```\n' + b.code + '\n```';
      return b.list.map(function (item) { return '- ' + item; }).join('\n');
    }).join('\n\n');
  }

  /* ================= 一、文章 ================= */
  var pForm = $('post-form'), pNotice = $('p-notice'), editing = null;
  var pTitle = $('p-title'), pType = $('p-type'), pScope = $('p-scope'), pDate = $('p-date'), pSum = $('p-summary'), pBody = $('p-body');
  var cover = picker('p-cover', 1200, 900, false, preview);

  Object.keys(BLOG.types).forEach(function (type) {
    var option = el('option', '', type + ' · ' + BLOG.types[type].label + '：' + BLOG.types[type].desc);
    option.value = type;
    pType.append(option);
  });
  function today() {
    var d = new Date();
    function two(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
  }
  function draft() {
    var post = {
      id: editing || 'draft', type: pType.value, scope: pScope.value.trim(), date: pDate.value,
      title: pTitle.value.trim(), summary: pSum.value.trim(), body: parseBody(pBody.value)
    };
    if (cover.get()) post.cover = cover.get();
    return post;
  }
  function preview() {
    var box = $('p-preview'), post = draft();
    box.textContent = '';
    if (!post.title && !post.body.length) { box.append(el('p', 'preview__empty', '在左边写，这里会跟着显示成文章的样子。')); return; }
    var tag = el('p');
    tag.append(NPJX.commit({ type: post.type, scope: post.scope || '话题' }));
    var prose = el('div', 'prose');
    NPJX.renderBody(post.body, prose);
    box.append(tag, el('p', 'preview__title', post.title || '（标题）'), el('p', 'preview__meta', (post.date || '日期') + ' · ' + BLOG.types[post.type].label), prose);
  }
  [pTitle, pType, pScope, pDate, pSum, pBody].forEach(function (input) { input.addEventListener('input', preview); });

  function resetPost() {
    editing = null;
    pForm.reset();
    pDate.value = today();
    cover.set('');
    $('p-heading').textContent = '写一篇新的';
    $('p-submit').textContent = '发布';
    $('p-cancel').hidden = true;
    NPJX.check([[pTitle, ''], [pScope, ''], [pDate, ''], [pSum, ''], [pBody, '']]);
    preview();
  }
  function editPost(id) {
    var post = BLOG.posts.filter(function (p) { return p.id === id; })[0];
    if (!post) return;
    resetPost();
    editing = id;
    pTitle.value = post.title; pType.value = post.type; pScope.value = post.scope; pDate.value = post.date;
    pSum.value = post.summary || ''; pBody.value = bodyText(post.body);
    cover.set(post.cover || '');
    $('p-heading').textContent = '修改这一篇';
    $('p-submit').textContent = '保存修改';
    $('p-cancel').hidden = false;
    NPJX.say(pNotice, '');
    preview();
    pForm.scrollIntoView({ block: 'start' });
    pTitle.focus();
  }
  $('p-cancel').addEventListener('click', function () { resetPost(); NPJX.say(pNotice, ''); });

  pForm.addEventListener('submit', function (e) {
    e.preventDefault();
    NPJX.say(pNotice, '');
    var post = draft();
    var ok = NPJX.check([
      [pTitle, !post.title ? '标题还没写。' : ''],
      [pScope, !post.scope ? '写一个话题，比如 css、git。它会显示成 fix(css) 这样。' : /[\s()（）]/.test(post.scope) ? '话题写一个短词，不要带空格和括号。' : ''],
      [pDate, !/^\d{4}-\d{2}-\d{2}$/.test(post.date) ? '选一个日期。' : ''],
      [pSum, !post.summary ? '写一两句摘要，它会显示在文章列表里。' : ''],
      [pBody, !post.body.length ? '正文还是空的。' : '']
    ]);
    if (!ok) return;
    var data = STORE.read(), wasEdit = !!editing;
    post.id = editing || STORE.uid('p');
    data.posts = data.posts.filter(function (p) { return p.id !== post.id; });
    data.posts.push(post);
    if (!save(data, pNotice)) return;
    resetPost();
    renderPosts();
    NPJX.say(pNotice, wasEdit ? '改好了。' : '发布了，首页、文章页和提交记录里都能看到。', false, { text: '去看这一篇 →', href: window.NPJX.url('post.html?id=' + encodeURIComponent(post.id)) });
  });

  function renderPosts() {
    var box = $('p-rows'), posts = NPJX.sorted(), data = STORE.read();
    var local = data.posts.map(function (p) { return p.id; });
    $('p-count').textContent = posts.length + ' 篇';
    box.textContent = '';
    if (!posts.length) box.append(el('li', 'rows__empty', '一篇都没有。'));
    posts.forEach(function (post) {
      var li = el('li', 'row'), title = el('a', 'row__title', post.title), acts = el('span', 'row__acts');
      title.href = window.NPJX.url('post.html?id=' + encodeURIComponent(post.id));
      var meta = el('span', 'row__meta', post.date);
      if (local.indexOf(post.id) >= 0) meta.append(' ', el('span', 'badge', isBuiltin('posts', post.id) ? '改过' : '只在这个浏览器'));
      var edit = el('button', 'copy', '修改'), del = el('button', 'copy', '删除');
      edit.type = del.type = 'button';
      edit.setAttribute('aria-label', '修改《' + post.title + '》');
      del.setAttribute('aria-label', '删除《' + post.title + '》');
      edit.addEventListener('click', function () { editPost(post.id); });
      NPJX.twice(del, '确定删除？', function () {
        var now = STORE.read();
        drop(now, 'posts', post.id);
        if (!save(now, pNotice)) return;
        if (editing === post.id) resetPost();
        renderPosts();
      });
      acts.append(edit, del);
      li.append(NPJX.commit(post), title, meta, acts);
      box.append(li);
    });
    var gone = data.removed.posts.filter(function (id) { return isBuiltin('posts', id); }).length;
    $('p-restore').hidden = !gone;
    $('p-restore-text').textContent = '有 ' + gone + ' 篇原有的文章被删掉了。';
  }
  $('p-restore-btn').addEventListener('click', function () {
    var data = STORE.read();
    data.removed.posts = [];
    if (save(data, pNotice)) renderPosts();
  });

  /* ================= 二、个人资料 ================= */
  var aForm = $('profile-form'), aNotice = $('a-notice');
  var aName = $('a-name'), aBio = $('a-bio'), aGit = $('a-github'), aMail = $('a-mail');
  var avatar = picker('a-avatar', 256, 256, true);
  function fillProfile() {
    var author = BLOG.author || {}, links = author.links || [];
    aName.value = author.name || '';
    aBio.value = author.bio || '';
    avatar.set(author.avatar || '');
    aGit.value = ''; aMail.value = '';
    links.forEach(function (link) {
      if (/^mailto:/i.test(link.href)) aMail.value = link.href.replace(/^mailto:/i, '');
      else if (link.href && !aGit.value) aGit.value = link.href;
    });
  }
  aForm.addEventListener('submit', function (e) {
    e.preventDefault();
    NPJX.say(aNotice, '');
    var name = aName.value.trim(), git = aGit.value.trim(), mail = aMail.value.trim();
    var ok = NPJX.check([
      [aName, !name ? '名字不能空着。' : ''],
      [aGit, git && !STORE.webUrl(git) ? '网址要以 http:// 或 https:// 开头，比如 https://github.com/你的用户名。' : ''],
      [aMail, mail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail) ? '邮箱的格式不对，应该像 name@example.com 这样。' : '']
    ]);
    if (!ok) return;
    var data = STORE.read();
    data.author = { name: name, bio: aBio.value.trim(), avatar: avatar.get(), links: [{ label: 'GitHub', href: git }, { label: '邮件', href: mail ? 'mailto:' + mail : '' }] };
    if (!save(data, aNotice)) return;
    fillProfile();
    NPJX.say(aNotice, '保存了，首页的“关于我”和关于页都换成新的了。', false, { text: '去首页看 →', href: window.NPJX.home('#about') });
  });

  /* ================= 三、友链 ================= */
  var fForm = $('friend-form'), fNotice = $('f-notice'), fName = $('f-name'), fUrl = $('f-url'), fDesc = $('f-desc');
  var uForm = $('url-form'), uInput = $('u-url'), uNotice = $('u-notice');
  function renderFriends() {
    var box = $('f-rows'), items = ((BLOG.links || [])[0] || {}).items || [];
    var mine = items.filter(function (site) { return site.id; });
    box.textContent = '';
    if (!mine.length) box.append(el('li', 'rows__empty', '还没有在这里加过友链。'));
    mine.forEach(function (site) {
      var li = el('li', 'row row--plain'), title = el('a', 'row__title', site.name), acts = el('span', 'row__acts');
      title.href = site.url;
      title.target = '_blank';
      title.rel = 'noopener';
      var del = el('button', 'copy', '删除');
      del.type = 'button';
      del.setAttribute('aria-label', '删除友链 ' + site.name);
      NPJX.twice(del, '确定删除？', function () {
        var now = STORE.read();
        drop(now, 'friends', site.id);
        if (save(now, fNotice)) renderFriends();
      });
      acts.append(del);
      li.append(title, el('span', 'row__meta', site.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')), acts);
      box.append(li);
    });
    uInput.value = BLOG.url || '';
  }
  fForm.addEventListener('submit', function (e) {
    e.preventDefault();
    NPJX.say(fNotice, '');
    var name = fName.value.trim(), url = fUrl.value.trim();
    var ok = NPJX.check([
      [fName, !name ? '站名还没写。' : ''],
      [fUrl, !url ? '网址还没写。' : !STORE.webUrl(url) ? '网址要以 http:// 或 https:// 开头。' : '']
    ]);
    if (!ok) return;
    var data = STORE.read();
    data.friends.push({ id: STORE.uid('f'), name: name, url: url, desc: fDesc.value.trim() });
    if (!save(data, fNotice)) return;
    fForm.reset();
    renderFriends();
    NPJX.say(fNotice, '加上了，在友链页的“朋友们”里。', false, { text: '去友链页看 →', href: window.NPJX.url('links.html') });
  });
  uForm.addEventListener('submit', function (e) {
    e.preventDefault();
    NPJX.say(uNotice, '');
    var url = uInput.value.trim();
    if (!NPJX.check([[uInput, url && !STORE.webUrl(url) ? '网址要以 http:// 或 https:// 开头。还没上线可以空着。' : '']])) return;
    var data = STORE.read();
    data.url = url;
    if (!save(data, uNotice)) return;
    NPJX.say(uNotice, url ? '保存了，友链页的“本站信息”里会显示这个网址。' : '清空了。');
  });

  /* ================= 四、开场视频 =================
   * 视频太大，放不进 localStorage，所以放在浏览器自带的数据库（IndexedDB）里：库名 npjx，里面一格叫 opening-video。
   * 另外在 localStorage 里记一个 npjx-opening-video（值是 cover 或 contain），opening.js 看到它才会去取视频。 */
  var FLAG = 'npjx-opening-video', SLOT = 'opening-video', MAX_VIDEO = 200 * 1024 * 1024;
  var oNotice = $('o-notice'), oFile = $('o-file'), oFit = $('o-fit'), shownUrl = '';
  function db(mode, work) {
    return new Promise(function (resolve, reject) {
      var open;
      try { open = indexedDB.open('npjx', 1); } catch (e) { reject(e); return; }
      open.onupgradeneeded = function () { open.result.createObjectStore('files'); };
      open.onerror = function () { reject(open.error); };
      open.onsuccess = function () {
        var base = open.result;
        try {
          var tx = base.transaction('files', mode), req = work(tx.objectStore('files'));
          tx.oncomplete = function () { base.close(); resolve(req.result); };
          tx.onerror = tx.onabort = function () { base.close(); reject(tx.error); };
        } catch (e) { base.close(); reject(e); }
      };
    });
  }
  function flag() { try { return localStorage.getItem(FLAG); } catch (e) { return null; } }
  function probe(file) {                                 /* 让浏览器试着读出第一帧：读得出来才算能放，顺便拿到时长 */
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), video = document.createElement('video'), timer = 0;
      function end(done, value) {
        clearTimeout(timer);
        video.onloadeddata = video.onerror = null;
        video.removeAttribute('src');
        video.load();
        URL.revokeObjectURL(url);
        done(value);
      }
      video.muted = true;
      video.preload = 'auto';
      video.onloadeddata = function () { if (video.videoWidth) end(resolve, video.duration); else end(reject); };
      video.onerror = function () { end(reject); };
      timer = setTimeout(function () { end(reject); }, 8000);
      video.src = url;
    });
  }
  function size(bytes) { return bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB'; }
  function showOpening(file, seconds) {
    var box = $('o-now'), player = $('o-player');
    if (shownUrl) { URL.revokeObjectURL(shownUrl); shownUrl = ''; }
    $('o-remove').hidden = player.hidden = !file;
    if (!file) {
      player.removeAttribute('src');
      player.load();
      box.textContent = '现在用的是默认的字符眼睛。';
      return;
    }
    shownUrl = URL.createObjectURL(file);
    player.src = shownUrl;
    box.textContent = '现在用的是你上传的视频：' + (file.name || '视频') + ' · ' + size(file.size) + (isFinite(seconds) ? ' · ' + seconds.toFixed(1) + ' 秒' : '');
  }
  function renderOpening() {
    var fit = flag();
    oFit.value = fit === 'contain' ? 'contain' : 'cover';
    if (!fit) { showOpening(null); return; }
    db('readonly', function (files) { return files.get(SLOT); }).then(function (file) {
      if (!file) { try { localStorage.removeItem(FLAG); } catch (e) {} showOpening(null); return; }
      probe(file).then(function (seconds) { showOpening(file, seconds); }, function () { showOpening(file, NaN); });
    }, function () { showOpening(null); });
  }
  oFile.addEventListener('change', function () {
    var file = oFile.files[0];
    oFile.value = '';
    if (!file) return;
    NPJX.say(oNotice, '');
    if (!/^video\//.test(file.type)) { NPJX.say(oNotice, '这不是视频文件。请选 MP4 这样的视频。', true); return; }
    if (file.size > MAX_VIDEO) { NPJX.say(oNotice, '这个视频有 ' + size(file.size) + '，太大了，请换一个 200 MB 以内的。开场视频几秒钟就够。', true); return; }
    NPJX.say(oNotice, '正在检查这个视频……');
    probe(file).then(function (seconds) {
      return db('readwrite', function (files) { return files.put(file, SLOT); }).then(function () {
        try { localStorage.setItem(FLAG, oFit.value); } catch (e) { throw new Error('flag'); }
        showOpening(file, seconds);
        NPJX.say(oNotice, '换好了。视频有 ' + seconds.toFixed(1) + ' 秒，会播到结尾再进首页' + (seconds > 10 ? '；它比较长，看的人可以点一下屏幕跳过。' : '。'));
      }, function () {
        NPJX.say(oNotice, '视频没问题，但是没存进浏览器：可能是浏览器不让存，或者空间不够。', true);
      });
    }, function () {
      NPJX.say(oNotice, '这个视频浏览器放不了。换成 MP4（H.264 编码）再试一次。', true);
    });
  });
  oFit.addEventListener('change', function () {
    if (!flag()) return;                                   /* 没有上传的视频时，这个选项先留着，等上传时一起存 */
    try { localStorage.setItem(FLAG, oFit.value); NPJX.say(oNotice, '改了：视频会' + (oFit.value === 'contain' ? '完整显示。' : '铺满屏幕。')); } catch (e) {}
  });
  $('o-remove').addEventListener('click', function () {
    try { localStorage.removeItem(FLAG); } catch (e) {}
    db('readwrite', function (files) { return files.delete(SLOT); }).then(done, done);
    function done() { showOpening(null); NPJX.say(oNotice, '换回字符眼睛了。'); }
  });
  $('o-watch').addEventListener('click', function () {   /* 把“这个标签页已经看过开场”的记号去掉，回首页就会重播 */
    try { sessionStorage.removeItem('npjx-opening'); } catch (e) {}
  });

  /* ================= 五、备份 ================= */
  var bNotice = $('b-notice');
  function download(name, text, type) {
    var url = URL.createObjectURL(new Blob([text], { type: type })), a = el('a');
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }
  function renderBackup() {
    var data = STORE.read(), used = 0;
    try { used = (localStorage.getItem('npjx-content') || '').length; } catch (e) {}
    var parts = [];
    if (data.posts.length) parts.push(data.posts.length + ' 篇文章');
    if (data.author) parts.push('个人资料');
    if (data.friends.length) parts.push(data.friends.length + ' 个友链');
    if (data.messages.length) parts.push(data.messages.length + ' 条留言');
    if (data.url) parts.push('本站网址');
    var gone = data.removed.posts.length + data.removed.friends.length + data.removed.messages.length;
    if (gone) parts.push(gone + ' 条删除记录');
    $('b-now').textContent = parts.length
      ? '这个浏览器里现在存着：' + parts.join('、') + '，大约 ' + size(used * 2) + '。' + (flag() ? '另外还有一个上传的开场视频，它不在下面的两种文件里。' : '')
      : '这个浏览器里还没有存过内容。' + (flag() ? '只有一个上传的开场视频，它不在下面的两种文件里。' : '');
  }
  $('b-data').addEventListener('click', function () {
    download('data.js', STORE.exportText(), 'text/javascript');
    NPJX.say(bNotice, '下载了 data.js。用它替换项目里的 js/data.js，内容就永久进站里了。');
  });
  $('b-backup').addEventListener('click', function () {
    download('npjx-backup-' + today() + '.json', JSON.stringify(STORE.read(), null, 2), 'application/json');
    NPJX.say(bNotice, '下载了备份文件。换一个浏览器或者换一台电脑时，在这里点“导入备份”选它。');
  });
  $('b-import').addEventListener('change', function () {
    var input = this, file = input.files[0];
    input.value = '';
    if (!file) return;
    var reader = new FileReader();
    reader.onerror = function () { NPJX.say(bNotice, '这个文件读不出来。', true); };
    reader.onload = function () {
      var raw = null;
      try { raw = JSON.parse(reader.result); } catch (e) {}
      if (!raw || typeof raw !== 'object' || Array.isArray(raw) || !('posts' in raw && 'friends' in raw && 'messages' in raw)) {
        NPJX.say(bNotice, '这不是这里导出的备份文件。要选名字像 npjx-backup-日期.json 的那个，不是 data.js。', true);
        return;
      }
      if (!save(raw, bNotice)) return;
      refresh();
      NPJX.say(bNotice, '导入好了，这个浏览器里的内容换成了备份里的。');
    };
    reader.readAsText(file);
  });
  NPJX.twice($('b-clear'), '确定清空？清了找不回来', function () {
    if (!STORE.clear()) { NPJX.say(bNotice, '没清掉：浏览器不让改。', true); return; }
    STORE.apply();
    refresh();
    NPJX.say(bNotice, '清空了，站里现在只有 data.js 里原有的内容。上传的开场视频没有动。');
  });

  function refresh() { resetPost(); renderPosts(); fillProfile(); renderFriends(); renderBackup(); }
  refresh();
  renderOpening();
  showTab();
})();
