/* 文章列表页：按类型筛选 + 搜索 */
(function () {
  'use strict';

  var BLOG = window.BLOG, NPJX = window.NPJX, el = NPJX.el;
  var posts = NPJX.sorted();
  var filters = document.getElementById('filters');
  var search = document.getElementById('q');
  var grid = document.getElementById('grid');
  var empty = document.getElementById('empty');
  var count = document.getElementById('count');

  var wanted = new URLSearchParams(location.search).get('type');
  var state = { type: BLOG.types[wanted] ? wanted : 'all', q: '' };

  var chips = ['all'].concat(Object.keys(BLOG.types)).map(function (type) {
    var chip = el('button', 'chip', type === 'all' ? '全部' : type + ' · ' + BLOG.types[type].label);
    chip.type = 'button';
    chip.dataset.type = type;
    chip.addEventListener('click', function () {
      state.type = type;
      history.replaceState(null, '', type === 'all' ? 'posts.html' : 'posts.html?type=' + type);
      render();
    });
    filters.insertBefore(chip, search.parentNode);
    return chip;
  });

  function matches(post) {
    if (state.type !== 'all' && post.type !== state.type) return false;
    if (!state.q) return true;
    var text = [post.title, post.summary, post.type, post.scope, BLOG.types[post.type].label].join(' ').toLowerCase();
    return text.indexOf(state.q) >= 0;
  }
  function render() {
    var list = posts.filter(matches);
    chips.forEach(function (chip) { chip.setAttribute('aria-pressed', String(chip.dataset.type === state.type)); });
    grid.textContent = '';
    list.forEach(function (post) { grid.append(NPJX.card(post)); });
    grid.hidden = list.length === 0;
    empty.hidden = list.length > 0;
    count.textContent = '共 ' + list.length + ' 篇';
  }

  search.addEventListener('input', function () {
    state.q = search.value.trim().toLowerCase();
    render();
  });
  render();
})();
