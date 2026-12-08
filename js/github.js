/*
 * 真实的 GitHub 数据：贡献热力图 + 仓库列表。
 *
 * 数据来源有两条路，页面里先读本地快照，再用接口刷新：
 *   1. 快照（下面 SNAPSHOT 里那一段）——构建时抓下来的真实数据，离线也能显示。
 *   2. 接口——浏览器直接请求下面两个公开地址，拿到更新的一份就替换掉快照。
 *
 * 想手动更新快照：在项目根目录执行
 *   node scripts/update-github-snapshot.mjs
 * 它会重写本文件里 SNAPSHOT 那一段。别手改数字，改了就和 GitHub 对不上。
 *
 * 注意：这里只读公开数据，不需要任何令牌。贡献数只统计公开仓库的提交。
 */
(function () {
  'use strict';

  var USER = 'AngkinV';

  /* ---- 快照开始（由 scripts/update-github-snapshot.mjs 重写，勿手改） ---- */
  var SNAPSHOT = {"user":"AngkinV","capturedAt":"2026-12-08","totals":{"2023":1,"2024":0,"2025":17,"2026":282},"years":{"2023":{"days":365,"counts":{"2023-09-28":1}},"2024":{"days":366,"counts":{}},"2025":{"days":365,"counts":{"2025-08-21":2,"2025-12-06":2,"2025-12-07":3,"2025-12-09":2,"2025-12-13":3,"2025-12-21":4,"2025-12-30":1}},"2026":{"days":365,"counts":{"2026-01-02":6,"2026-01-03":6,"2026-01-11":1,"2026-01-15":3,"2026-01-31":4,"2026-02-06":5,"2026-02-07":1,"2026-05-05":2,"2026-05-10":13,"2026-05-24":5,"2026-05-29":1,"2026-05-30":2,"2026-09-28":1,"2026-09-30":8,"2026-10-01":5,"2026-10-03":4,"2026-10-21":1,"2026-11-08":1,"2026-11-15":7,"2026-11-16":4,"2026-11-18":8,"2026-11-19":10,"2026-11-20":6,"2026-11-21":14,"2026-11-22":19,"2026-11-23":10,"2026-11-24":34,"2026-11-25":15,"2026-11-26":56,"2026-11-28":12,"2026-11-29":6,"2026-12-05":6,"2026-12-06":3,"2026-12-08":3}}},"repos":[{"name":"WeBlog","url":"https://github.com/AngkinV/WeBlog","desc":"","lang":"JavaScript","stars":0,"fork":false,"pushed":"2026-12-08"},{"name":"Nexus-IM","url":"https://github.com/AngkinV/Nexus-IM","desc":"通讯","lang":"Java","stars":1,"fork":false,"pushed":"2026-12-05"},{"name":"dsh-Go","url":"https://github.com/AngkinV/dsh-Go","desc":"dsh-go — DeepSeek Harness 装进口袋：手机本机运行，也能遥控你的电脑。","lang":null,"stars":0,"fork":true,"pushed":"2026-11-08"},{"name":"Harness--docket","url":"https://github.com/AngkinV/Harness--docket","desc":"Harness- docket  让人物陪伴工作，让会话拥有自己的开场。","lang":"JavaScript","stars":2,"fork":false,"pushed":"2026-10-01"},{"name":"dsh-boot-animation","url":"https://github.com/AngkinV/dsh-boot-animation","desc":"打开新对话、或打开你钉住的会话时，视频铺满整个窗口播放一段片头开机动画。支持换成自己的视频，每个会话只播一次或每次打开都播","lang":null,"stars":0,"fork":true,"pushed":"2026-09-26"},{"name":"nexus--server","url":"https://github.com/AngkinV/nexus--server","desc":"","lang":"Java","stars":0,"fork":false,"pushed":"2026-02-06"},{"name":"obs-mouse","url":"https://github.com/AngkinV/obs-mouse","desc":"","lang":"Lua","stars":0,"fork":false,"pushed":"2026-01-31"},{"name":"MeasuringTool","url":"https://github.com/AngkinV/MeasuringTool","desc":"","lang":null,"stars":0,"fork":false,"pushed":"2025-08-21"}]};
  /* ---- 快照结束 ---- */

  /* 贡献数据的公开镜像：把 GitHub 的贡献图整理成 JSON，带 CORS，浏览器能直接读。
     官方 github.com/users/<name>/contributions 也能拿到同样的数字，但不允许跨域读取。 */
  var CONTRIB_URL = 'https://github-contributions-api.jogruber.de/v4/' + USER + '?y=all';
  var REPOS_URL = 'https://api.github.com/users/' + USER + '/repos?per_page=100&sort=pushed';
  var CACHE_KEY = 'npjx-github-cache-v1';
  var CACHE_TTL = 6 * 60 * 60 * 1000;   /* 6 小时内不重复请求，免得被限流 */

  function clone(value) { return JSON.parse(JSON.stringify(value)); }

  /* 快照 → 统一结构：{ years: [2026, 2025, ...], counts: {'2026-11-26': 56, ...}, totals: {...} } */
  function fromSnapshot(snapshot) {
    var counts = {};
    Object.keys(snapshot.years || {}).forEach(function (year) {
      var days = snapshot.years[year].counts || {};
      Object.keys(days).forEach(function (date) { counts[date] = days[date]; });
    });
    return {
      user: snapshot.user,
      counts: counts,
      totals: clone(snapshot.totals || {}),
      repos: clone(snapshot.repos || []),
      capturedAt: snapshot.capturedAt || '',
      source: 'snapshot'
    };
  }

  /* 接口返回 → 同一种结构，方便页面无差别使用 */
  function fromApi(contrib, repos, capturedAt) {
    var counts = {};
    var totals = {};
    (contrib.contributions || []).forEach(function (day) {
      if (!day || typeof day.date !== 'string' || typeof day.count !== 'number') return;
      if (day.count > 0) counts[day.date] = day.count;
      var year = day.date.slice(0, 4);
      totals[year] = (totals[year] || 0) + day.count;
    });
    /* 接口的 total 是官方口径，有就直接用 */
    if (contrib.total && typeof contrib.total === 'object') {
      Object.keys(contrib.total).forEach(function (year) { totals[year] = contrib.total[year]; });
    }
    return {
      user: USER,
      counts: counts,
      totals: totals,
      repos: (repos || []).filter(function (repo) {
        return repo && typeof repo.name === 'string' && typeof repo.html_url === 'string';
      }).map(function (repo) {
        return {
          name: repo.name,
          url: repo.html_url,
          desc: repo.description || '',
          lang: repo.language || null,
          stars: repo.stargazers_count || 0,
          fork: Boolean(repo.fork),
          pushed: (repo.pushed_at || '').slice(0, 10)
        };
      }),
      capturedAt: capturedAt,
      source: 'api'
    };
  }

  function readCache() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var saved = JSON.parse(raw);
      if (!saved || typeof saved.at !== 'number' || !saved.data) return null;
      if (Date.now() - saved.at > CACHE_TTL) return null;
      return saved.data;
    } catch (error) { return null; }
  }

  function writeCache(data) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), data: data })); } catch (error) {}
  }

  function fetchJson(url) {
    return fetch(url, { headers: { Accept: 'application/json' } }).then(function (response) {
      if (!response.ok) throw new Error(url + ' → HTTP ' + response.status);
      return response.json();
    });
  }

  /* 先给快照（同步、一定能用），再在后台换成接口的更新数据 */
  function load() {
    var fallback = fromSnapshot(SNAPSHOT);
    var cached = readCache();
    if (cached) return Promise.resolve(cached);
    if (typeof fetch !== 'function') return Promise.resolve(fallback);

    return Promise.all([fetchJson(CONTRIB_URL), fetchJson(REPOS_URL)]).then(function (result) {
      var data = fromApi(result[0], result[1], new Date().toISOString().slice(0, 10));
      if (!Object.keys(data.counts).length) return fallback;
      writeCache(data);
      return data;
    }).catch(function () {
      /* 接口挂了就用快照，不弹错，页面上会标明数据时间 */
      return fallback;
    });
  }

  window.NPJXGitHub = {
    user: USER,
    snapshot: function () { return fromSnapshot(SNAPSHOT); },
    load: load
  };
})();
