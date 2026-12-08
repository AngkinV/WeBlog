/* 首页眼睛、光标、轮播和装饰的共同启停条件；opening.js 保持原实现。
 * 系统减少动态效果优先；用户“动态”开关、页面隐藏、pagehide 同样停止。
 * onChange 返回取消订阅函数，watch 处理装饰离屏暂停。 */
(function () {
  'use strict';
  var root = document.documentElement;
  var reduced = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var pageActive = true, paused = false, listeners = [], watched = [];
  try { paused = localStorage.getItem('npjx-motion') === 'paused'; } catch (err) { /* 私密浏览也可使用开关 */ }

  function allowed(local) {
    return local !== false && !reduced.matches && !paused && pageActive && !document.hidden;
  }
  var button = document.getElementById('motion-btn');
  function apply() {
    root.dataset.motion = reduced.matches ? 'reduced' : allowed() ? 'full' : 'paused';
    if (button) {
      var label = reduced.matches ? '动态：减少' : paused ? '动态：关' : '动态：开';
      if (window.NPJX && window.NPJX.setToolLabel) window.NPJX.setToolLabel(button, label);
      else { var text = button.querySelector('[data-tool-label]'); if (text) text.textContent = label; else button.textContent = label; button.title = label; }
      button.disabled = reduced.matches;
      button.setAttribute('aria-pressed', String(paused || reduced.matches));
      button.setAttribute('aria-label', reduced.matches ? '系统已启用减少动态效果' : paused ? '开启页面动态效果' : '关闭页面动态效果');
    }
    watched.forEach(function (item) {
      item.node.dataset.motionLocal = allowed(item.inView) ? 'full' : 'paused';
    });
  }
  function emit() {
    apply();
    listeners.slice().forEach(function (fn) {
      try { fn(allowed(), reduced.matches); }
      catch (err) { console.error('动效状态更新失败', err); }
    });
  }
  function onChange(fn) {
    if (typeof fn !== 'function') return function () {};
    listeners.push(fn);
    return function () { var at = listeners.indexOf(fn); if (at >= 0) listeners.splice(at, 1); };
  }
  var observer = window.IntersectionObserver ? new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      var item = watched.find(function (record) { return record.node === entry.target; });
      if (item) item.inView = entry.isIntersecting;
    });
    apply();
  }) : null;
  function watch(node) {
    var item = { node: node, inView: !observer };
    watched.push(item);
    if (observer) observer.observe(node);
    apply();
    return function () {
      if (observer) observer.unobserve(node);
      var at = watched.indexOf(item);
      if (at >= 0) watched.splice(at, 1);
      delete node.dataset.motionLocal;
    };
  }
  function setPaused(value) {
    paused = !!value;
    try { localStorage.setItem('npjx-motion', paused ? 'paused' : 'full'); } catch (err) { /* 仍保留当前页面状态 */ }
    emit();
  }
  if (button) button.addEventListener('click', function () { setPaused(!paused); });
  if (reduced.addEventListener) reduced.addEventListener('change', emit);
  else if (reduced.addListener) reduced.addListener(emit);
  document.addEventListener('visibilitychange', emit);
  window.addEventListener('pagehide', function () { pageActive = false; emit(); });
  window.addEventListener('pageshow', function () { pageActive = true; emit(); });
  window.addEventListener('storage', function (event) {
    if (event.key === 'npjx-motion') { paused = event.newValue === 'paused'; emit(); }
  });
  var theme = root.dataset.theme;
  new MutationObserver(function () {
    if (theme !== root.dataset.theme) { theme = root.dataset.theme; emit(); }
  }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  window.NPJXMotion = { reduced: reduced, allowed: allowed, onChange: onChange, watch: watch, setPaused: setPaused };
  document.querySelectorAll('[data-motion-watch]').forEach(watch);
  apply();
})();
