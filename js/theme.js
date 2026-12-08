/* 在首次绘制前确定主题：新参考默认深色，已保存的三档偏好原样保留。 */
(function () {
  var pref = 'dark';
  try { pref = localStorage.getItem('npjx-theme') || 'dark'; } catch (e) {}
  if (pref !== 'light' && pref !== 'dark' && pref !== 'auto') pref = 'dark';
  var hour = new Date().getHours();
  document.documentElement.dataset.theme = pref === 'auto' ? ((hour >= 22 || hour < 6) ? 'dark' : 'light') : pref;
})();
