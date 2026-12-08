/* 文章列表页：按中文栏目筛选 + 搜索 */
(function () {
  'use strict';

  var BLOG = window.BLOG, NPJX = window.NPJX, el = NPJX.el;
  var posts = NPJX.sorted();
  var filters = document.getElementById('filters');
  var search = document.getElementById('q');
  var grid = document.getElementById('grid');
  var empty = document.getElementById('empty');
  var count = document.getElementById('count');

  var params = new URLSearchParams(location.search);
  var wanted = params.get('type');
  /* ?scope= 是“写过的话题”里点过来的，直接当搜索词用 */
  var wantedScope = (params.get('scope') || '').trim();
  var state = { type: BLOG.types[wanted] ? wanted : 'all', q: wantedScope.toLowerCase() };
  if (wantedScope) search.value = wantedScope;

  var chips = ['all'].concat(Object.keys(BLOG.types)).map(function (type) {
    var chip = el('button', 'chip', type === 'all' ? '全部' : BLOG.types[type].label);
    chip.type = 'button';
    chip.dataset.type = type;
    chip.setAttribute('aria-controls', 'grid');
    if (type !== 'all') chip.title = BLOG.types[type].desc;
    chip.addEventListener('click', function () {
      state.type = type;
      history.replaceState(null, '', type === 'all' ? 'posts.html' : 'posts.html?type=' + type);
      render();
    });
    filters.insertBefore(chip, search.parentNode);
    return chip;
  });

  /* 复用共享卡片结构，但不把英文类型 key 当作标签展示。 */
  function postLabel(post) {
    var label = el('span', 'commit post-label');
    var type = BLOG.types[post.type];
    label.append(el('span', 'type type--' + post.type, type ? type.label : '杂项'));
    if (post.scope) {
      var separator = el('span', 'post-label__separator', '·');
      separator.setAttribute('aria-hidden', 'true');
      label.append(separator, el('span', 'scope', post.scope));
    }
    return label;
  }

  function matches(post) {
    if (state.type !== 'all' && post.type !== state.type) return false;
    if (!state.q) return true;
    var type = BLOG.types[post.type];
    var text = [post.title, post.summary, post.scope, type ? type.label : '杂项'].join(' ').toLowerCase();
    return text.indexOf(state.q) >= 0;
  }
  function render() {
    var list = posts.filter(matches);
    chips.forEach(function (chip) { chip.setAttribute('aria-pressed', String(chip.dataset.type === state.type)); });
    grid.textContent = '';
    list.forEach(function (post) {
      var card = NPJX.card(post);
      card.querySelector('.commit').replaceWith(postLabel(post));
      grid.append(card);
    });
    grid.hidden = list.length === 0;
    empty.hidden = list.length > 0;
    count.textContent = '共 ' + list.length + ' 篇';
  }

  search.addEventListener('input', function () {
    state.q = search.value.trim().toLowerCase();
    /* 手改了搜索词，地址栏里的 ?scope= 就不再对应，去掉它免得刷新又跳回来 */
    if (new URLSearchParams(location.search).has('scope')) {
      history.replaceState(null, '', state.type === 'all' ? 'posts.html' : 'posts.html?type=' + state.type);
    }
    render();
  });
  render();
})();
