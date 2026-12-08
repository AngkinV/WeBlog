/*
 * 活跃热力图：显示 GitHub 账号的真实贡献记录和公开仓库。
 * 数据来自 js/github.js（先本地快照，再用公开接口刷新），这里只负责画。
 */
(function () {
  'use strict';

  const NPJX = window.NPJX;
  const DAY = 86400000;
  const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];
  const MONTHS = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];
  const LANG_COLORS = {
    Java: '#b07219', JavaScript: '#f1e05a', TypeScript: '#3178c6', Vue: '#41b883',
    Python: '#3572A5', HTML: '#e34c26', CSS: '#563d7c', Lua: '#000080', Go: '#00ADD8',
    Shell: '#89e051', Rust: '#dea584', 'C++': '#f34b7d', C: '#555555', Swift: '#F05138'
  };

  function utcDay(year, month, day) {
    // setUTCFullYear 不会把 1–99 年改成 1901–1999 年，日差也不受夏令时影响。
    const date = new Date(0);
    date.setUTCFullYear(year, month - 1, day);
    return date.getTime();
  }

  function todayStamp() {
    const now = new Date();
    return utcDay(now.getFullYear(), now.getMonth() + 1, now.getDate());
  }

  /* 把计数摊到整年的每一天，顺便算出等级、连续天数、最忙一天 */
  function forYear(data, year) {
    const start = utcDay(year, 1, 1);
    const end = utcDay(year + 1, 1, 1);
    const offset = new Date(start).getUTCDay();
    const today = todayStamp();
    const total = (end - start) / DAY;
    const days = Array.from({ length: total }, function (_, index) {
      const timestamp = start + index * DAY;
      const stamp = new Date(timestamp);
      const date = stamp.toISOString().slice(0, 10);
      const count = data.counts[date] || 0;
      const future = timestamp > today;
      return {
        index,
        date,
        timestamp,
        month: stamp.getUTCMonth() + 1,
        day: stamp.getUTCDate(),
        weekday: stamp.getUTCDay(),
        column: Math.floor((offset + index) / 7),
        count,
        future,
        level: count === 0 ? 0 : count <= 3 ? 1 : count <= 9 ? 2 : count <= 19 ? 3 : 4,
        label: date + '（周' + WEEKDAYS[stamp.getUTCDay()] + '） · ' +
          (count ? count + ' 次提交' : '没有提交') + (future ? '，未来日期' : '')
      };
    });

    const streak = days.reduce(function (result, day) {
      if (!day.count) { result.run = 0; return result; }
      result.activeDays += 1;
      if (!result.run) result.start = day.date;
      result.run += 1;
      if (result.run <= result.longest) return result;
      result.longest = result.run;
      result.from = result.start;
      result.to = day.date;
      return result;
    }, { run: 0, longest: 0, start: '', from: '', to: '', activeDays: 0 });

    const peak = days.reduce(function (best, day) {
      return day.count > best.count ? { count: day.count, date: day.date } : best;
    }, { count: 0, date: '' });

    const sum = days.reduce(function (acc, day) { return acc + day.count; }, 0);
    const previous = data.totals[String(year - 1)];

    return {
      year,
      days,
      weeks: Math.ceil((offset + days.length) / 7),
      total: sum,
      activeDays: streak.activeDays,
      streak,
      peak,
      previous: typeof previous === 'number' ? previous : null,
      lastSelectableIndex: Math.max(-1, Math.min(days.length - 1, Math.floor((today - start) / DAY)))
    };
  }

  const state = { data: null, view: null, year: null, focusIndex: -1, buttons: [] };

  function stat(id, text) { document.getElementById(id).textContent = text; }

  function renderYear(year) {
    state.year = year;
    state.view = forYear(state.data, year);
    const view = state.view;

    document.querySelectorAll('#activity-years button').forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.dataset.year === String(year)));
    });

    stat('activity-meta-count', year + ' 年 · ' + view.total + ' 次提交 · ' + view.activeDays + ' 个活跃日');
    stat('stat-total', view.total + ' 次');
    stat('stat-total-note', view.year > new Date().getFullYear() ? '这一年还没到' :
      view.previous === null ? '没有上一年的数据可以比较' :
        (view.previous === 0 ? '上一年没有贡献记录' :
          '较 ' + (year - 1) + ' 年 ' + (view.total - view.previous > 0 ? '+' : '') + (view.total - view.previous) + ' 次'));
    stat('stat-streak', view.streak.longest + ' 天');
    stat('stat-streak-note', view.streak.longest ? view.streak.from + ' 至 ' + view.streak.to : '这一年还没有连续活跃');
    stat('stat-days', view.activeDays + ' 天');
    stat('stat-days-note', '全年 ' + view.days.length + ' 天，占 ' +
      (view.activeDays / view.days.length * 100).toFixed(1).replace(/\.0$/, '') + '%');
    stat('stat-peak', view.peak.count ? view.peak.count + ' 次' : '—');
    stat('stat-peak-note', view.peak.date ? view.peak.date + '（周' + WEEKDAYS[new Date(utcDay(year, Number(view.peak.date.slice(5, 7)), Number(view.peak.date.slice(8, 10)))).getUTCDay()] + '）' : '这一年没有提交');

    stat('heatmap-summary', year + ' 年 · ' + view.total + ' 次提交 · ' + view.activeDays + ' 个活跃日 · 全年 ' + view.days.length + ' 天');
    stat('activity-range', '统计范围 ' + view.days[0].date + ' 至 ' + view.days[view.lastSelectableIndex >= 0 ? view.lastSelectableIndex : 0].date +
      '；数据抓取于 ' + (state.data.capturedAt || '未知') + '。');

    const months = document.getElementById('activity-months');
    const grid = document.getElementById('heatmap-grid');
    months.replaceChildren();
    grid.replaceChildren();
    months.style.gridTemplateColumns = 'repeat(' + view.weeks + ', minmax(0, 1fr))';
    grid.style.gridTemplateColumns = months.style.gridTemplateColumns;
    grid.setAttribute('aria-label', year + ' 年 GitHub 提交热力图，全年 ' + view.days.length + ' 天，周日为每周起点');

    view.days.filter(function (day) { return day.day === 1; }).forEach(function (day) {
      const month = NPJX.el('span', '', MONTHS[day.month - 1]);
      month.style.gridColumn = String(day.column + 1);
      months.append(month);
    });

    state.focusIndex = view.lastSelectableIndex >= 0 ? view.lastSelectableIndex : 0;
    state.buttons = [];
    const cells = document.createDocumentFragment();

    view.days.forEach(function (day) {
      const button = NPJX.el('button', 'activity-day activity-level--' + (day.future ? 'future' : day.level));
      button.type = 'button';
      button.disabled = day.future;
      button.tabIndex = day.index === state.focusIndex ? 0 : -1;
      button.style.gridColumn = String(day.column + 1);
      button.style.gridRow = String(day.weekday + 1);
      button.dataset.date = day.date;
      button.title = day.label;
      button.setAttribute('aria-label', day.label);
      button.addEventListener('mouseenter', function () { stat('cell-readout', day.label); });
      button.addEventListener('focus', function () {
        if (state.buttons[state.focusIndex]) state.buttons[state.focusIndex].tabIndex = -1;
        state.focusIndex = day.index;
        button.tabIndex = 0;
        stat('cell-readout', day.label);
      });
      button.addEventListener('click', function () { stat('cell-readout', day.label); });
      button.addEventListener('keydown', function (event) {
        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
        const next = event.key === 'Home' ?
          (event.ctrlKey || event.metaKey ? 0 : Math.max(0, day.index - day.weekday)) : event.key === 'End' ?
            (event.ctrlKey || event.metaKey ? view.lastSelectableIndex : Math.min(view.lastSelectableIndex, day.index + 6 - day.weekday)) :
            day.index + { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[event.key];
        event.preventDefault();
        if (next < 0 || next > view.lastSelectableIndex) return;
        state.buttons[next].focus();
      });
      state.buttons.push(button);
      cells.append(button);
    });
    grid.append(cells);

    const readout = view.lastSelectableIndex >= 0 ? view.days[view.lastSelectableIndex].label : '这一年还没开始。';
    stat('cell-readout', readout);
  }

  function renderRepos(repos) {
    const grid = document.getElementById('repo-grid');
    grid.replaceChildren();
    const note = document.getElementById('repos-note');
    if (!repos.length) {
      note.textContent = '暂时没读到公开仓库，可以直接去 GitHub 看。';
      return;
    }
    note.textContent = '共 ' + repos.length + ' 个公开仓库，按最近推送排序，点开直接去 GitHub。';

    repos.forEach(function (repo) {
      const card = NPJX.el('a', 'repo-card');
      card.href = repo.url;
      card.target = '_blank';
      card.rel = 'noopener noreferrer';

      const head = NPJX.el('div', 'repo-card__head');
      head.append(NPJX.el('span', 'repo-card__name', repo.name));
      if (repo.fork) head.append(NPJX.el('span', 'repo-card__badge', 'FORK'));
      card.append(head);

      card.append(NPJX.el('p', 'repo-card__desc', repo.desc || '这个仓库还没有写简介。'));

      const meta = NPJX.el('div', 'repo-card__meta');
      if (repo.lang) {
        const lang = NPJX.el('span', 'repo-card__lang');
        const dot = NPJX.el('i');
        dot.style.background = LANG_COLORS[repo.lang] || 'var(--muted)';
        dot.setAttribute('aria-hidden', 'true');
        lang.append(dot, document.createTextNode(repo.lang));
        meta.append(lang);
      }
      if (repo.stars) meta.append(NPJX.el('span', '', '★ ' + repo.stars));
      if (repo.pushed) meta.append(NPJX.el('span', '', '推送 ' + repo.pushed));
      card.append(meta);

      grid.append(card);
    });
  }

  /* 站内文章归档：和 GitHub 数据无关，保持原来的月份分组 */
  function renderArchive() {
    const box = document.getElementById('log');
    if (!box) return;
    const posts = NPJX.sorted();
    const count = document.getElementById('activity-archive-count');
    if (count) count.textContent = posts.length;
    box.replaceChildren();
    if (!posts.length) {
      const empty = NPJX.el('p', 'activity-note', '本站还没有文章。');
      box.append(empty);
      return;
    }
    const groups = new Map();
    posts.forEach(function (post) {
      const match = /^(\d{4})-(\d{2})-\d{2}$/.exec(post.date || '');
      const key = match ? post.date.slice(0, 7) : null;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(post);
    });
    const months = Array.from(groups.keys()).filter(function (key) { return key !== null; })
      .sort(function (a, b) { return b.localeCompare(a); });
    if (groups.has(null)) months.push(null);

    const archive = document.createDocumentFragment();
    months.forEach(function (key) {
      const title = key === null ? '日期未识别' :
        key.slice(0, 4) + ' 年 ' + Number(key.slice(5)) + ' 月';
      const list = NPJX.el('ul');
      groups.get(key).forEach(function (post) {
        const item = NPJX.el('li');
        const link = NPJX.el('a');
        link.href = NPJX.url('post.html?id=' + encodeURIComponent(post.id));
        const time = NPJX.el('time', '', (post.date || '未填写日期').slice(5));
        time.dateTime = post.date || '';
        link.append(time, NPJX.commit(post), NPJX.el('span', 't', post.title));
        item.append(link);
        list.append(item);
      });
      archive.append(NPJX.el('h2', '', title), list);
    });
    box.append(archive);
  }

  function render() {
    const data = state.data;
    const years = Array.from(new Set(
      Object.keys(data.counts).map(function (date) { return Number(date.slice(0, 4)); })
        .concat(Object.keys(data.totals).map(Number))
    )).filter(function (year) { return year > 1990; }).sort(function (a, b) { return b - a; });

    const thisYear = new Date().getFullYear();
    if (!years.includes(thisYear)) years.unshift(thisYear);

    const box = document.getElementById('activity-years');
    box.replaceChildren();
    years.forEach(function (year) {
      const button = NPJX.el('button', 'chip', String(year));
      button.type = 'button';
      button.dataset.year = String(year);
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', function () { renderYear(year); });
      box.append(button);
    });

    document.getElementById('activity-source').textContent = data.source === 'api' ?
      '来源：GitHub 账号 @' + data.user + ' 的公开贡献记录，本次打开页面时从接口读取。只统计公开仓库里的提交，私有仓库和未提交的本地改动不会出现在这里。' :
      '来源：GitHub 账号 @' + data.user + ' 的公开贡献记录，当前显示 ' + (data.capturedAt || '早先') + ' 抓取的快照（接口没读到时会用这份）。';

    renderRepos(data.repos || []);
    renderArchive();
    renderYear(years.includes(thisYear) ? thisYear : years[0]);
  }

  function start() {
    state.data = window.NPJXGitHub.snapshot();
    render();

    window.NPJXGitHub.load().then(function (data) {
      if (data.source !== 'api') return;
      state.data = data;
      render();
    });
  }

  window.NPJXActivity = { forYear, render: start };
  start();
})();
