(function () {
  'use strict';

  const NPJX = window.NPJX;
  const DAY = 86400000;
  const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

  function utcDay(year, month, day) {
    // setUTCFullYear 不会把 1–99 年改成 1901–1999 年，日差也不受夏令时影响。
    const date = new Date(0);
    date.setUTCFullYear(year, month - 1, day);
    return date.getTime();
  }

  function compute(posts, types, now = new Date()) {
    const todayYear = now.getFullYear();
    const todayTimestamp = utcDay(todayYear, now.getMonth() + 1, now.getDate());
    const entries = posts.map(function (post) {
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(post.date);
      if (!match || match[0] !== post.date) return { post, timestamp: null, year: null, monthKey: null };

      const year = Number(match[1]);
      const month = Number(match[2]);
      const day = Number(match[3]);
      const parsed = new Date(utcDay(year, month, day));
      const valid = year > 0 && parsed.getUTCFullYear() === year &&
        parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
      return {
        post,
        timestamp: valid ? parsed.getTime() : null,
        year: valid ? year : null,
        monthKey: year > 0 && month >= 1 && month <= 12 ? post.date.slice(0, 7) : null
      };
    });
    const dated = entries.filter(function (entry) { return entry.timestamp !== null; });
    const byDay = new Map();
    dated.filter(function (entry) { return entry.timestamp <= todayTimestamp; }).forEach(function (entry) {
      if (!byDay.has(entry.timestamp)) byDay.set(entry.timestamp, []);
      byDay.get(entry.timestamp).push(entry.post);
    });

    return {
      entries,
      dated,
      types,
      typeOrder: Object.keys(types),
      byDay,
      todayYear,
      todayTimestamp,
      today: new Date(todayTimestamp).toISOString().slice(0, 10),
      years: Array.from(new Set([todayYear, todayYear - 1, todayYear - 2].concat(
        dated.map(function (entry) { return entry.year; })
      ))).sort(function (a, b) { return b - a; }),
      invalidCount: entries.length - dated.length,
      futureCount: dated.filter(function (entry) { return entry.timestamp > todayTimestamp; }).length
    };
  }

  function forYear(model, year) {
    const start = utcDay(year, 1, 1);
    const end = utcDay(year + 1, 1, 1);
    const offset = new Date(start).getUTCDay();
    const days = Array.from({ length: (end - start) / DAY }, function (_, index) {
      const timestamp = start + index * DAY;
      const stamp = new Date(timestamp);
      const date = stamp.toISOString().slice(0, 10);
      const posts = model.byDay.get(timestamp) || [];
      const count = posts.length;
      const future = timestamp > model.todayTimestamp;
      return {
        index,
        date,
        timestamp,
        month: stamp.getUTCMonth() + 1,
        day: stamp.getUTCDate(),
        weekday: stamp.getUTCDay(),
        column: Math.floor((offset + index) / 7),
        posts,
        count,
        future,
        level: count === 0 ? 0 : count <= 2 ? 1 : count <= 4 ? 2 : count <= 6 ? 3 : 4,
        label: date + '（周' + WEEKDAYS[stamp.getUTCDay()] + '） · ' + count + ' 篇站内文章' +
          (future ? '，未来日期暂不可选' : '')
      };
    });
    const posts = model.dated.filter(function (entry) {
      return entry.year === year && entry.timestamp <= model.todayTimestamp;
    }).map(function (entry) { return entry.post; });
    const counts = model.typeOrder.map(function (type) {
      return { type, count: posts.filter(function (post) { return post.type === type; }).length };
    });
    const primary = posts.length ? counts.reduce(function (best, current) {
      return current.count > best.count ? current : best;
    }) : null;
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
    const cutoff = new Date(Math.min(model.todayTimestamp, end - DAY));
    const comparisonEnd = utcDay(
      year - 1,
      cutoff.getUTCMonth() + 1,
      Math.min(cutoff.getUTCDate(), new Date(utcDay(year - 1, cutoff.getUTCMonth() + 2, 0)).getUTCDate())
    );
    const previousTotal = year > model.todayYear ? 0 : model.dated.filter(function (entry) {
      return entry.year === year - 1 && entry.timestamp <= comparisonEnd;
    }).length;

    return {
      year,
      days,
      weeks: Math.ceil((offset + days.length) / 7),
      posts,
      scopes: Array.from(new Set(posts.map(function (post) { return post.scope.trim(); }).filter(Boolean))),
      counts,
      primary,
      streak,
      previousTotal,
      change: previousTotal ? (posts.length - previousTotal) / previousTotal * 100 : null,
      futureCount: model.dated.filter(function (entry) {
        return entry.year === year && entry.timestamp > model.todayTimestamp;
      }).length,
      lastSelectableIndex: Math.max(-1, Math.min(days.length - 1, Math.floor((model.todayTimestamp - start) / DAY)))
    };
  }

  function githubProfile(links) {
    for (const link of (Array.isArray(links) ? links : [])) {
      if (!link || typeof link !== 'object' || typeof link.href !== 'string') continue;
      const match = /^https:\/\/github\.com\/([a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?)\/?$/i.exec(link.href);
      if (!match || match[0] !== link.href || match[1].includes('--')) continue;
      const url = new URL(link.href);
      if (url.protocol !== 'https:' || url.hostname !== 'github.com' || url.port ||
        url.username || url.password || url.search || url.hash ||
        (url.pathname !== '/' + match[1] && url.pathname !== '/' + match[1] + '/')) continue;
      return url.origin + '/' + match[1];
    }
    return '';
  }

  const state = { model: null, view: null, year: null, selectedIndex: -1, focusIndex: -1, buttons: [] };

  function emptyState(message) {
    const box = NPJX.el('div', 'activity-empty');
    const actions = NPJX.el('div', 'activity-actions');
    const write = NPJX.el('a', 'btn btn--ghost', '写一篇文章');
    write.href = NPJX.url('write.html#post');
    const all = NPJX.el('a', 'btn btn--ghost', '全部文章');
    all.href = NPJX.url('posts.html');
    actions.append(write, all);
    box.append(NPJX.el('p', '', message), actions);
    return box;
  }

  function postCard(post) {
    const card = NPJX.el('article', 'activity-post');
    const copy = NPJX.el('div', 'activity-post__copy');
    const meta = NPJX.el('div', 'activity-post__meta');
    const time = NPJX.el('time', '', post.date);
    time.dateTime = post.date;
    meta.append(NPJX.commit(post), time);
    const title = NPJX.el('h3', 'activity-post__title');
    const href = NPJX.url('post.html?id=' + encodeURIComponent(post.id));
    const link = NPJX.el('a', '', post.title);
    link.href = href;
    title.append(link);
    copy.append(meta, title, NPJX.el('p', 'activity-post__summary', post.summary));
    const open = NPJX.el('a', 'btn btn--ghost activity-post__open', '阅读文章');
    open.href = href;
    open.setAttribute('aria-label', '阅读文章：' + post.title);
    card.append(copy, open);
    return card;
  }

  function renderDay(day) {
    document.getElementById('cell-readout').textContent = day.label;
    const selected = document.getElementById('activity-selected-date');
    const time = NPJX.el('time', '', day.date);
    time.dateTime = day.date;
    selected.replaceChildren(time, '（周' + WEEKDAYS[day.weekday] + '） · ' + day.count + ' 篇');
    const posts = document.getElementById('activity-day-posts');
    posts.replaceChildren();
    if (!day.posts.length) { posts.append(emptyState('这一天还没有站内文章。')); return; }
    day.posts.forEach(function (post) { posts.append(postCard(post)); });
  }

  function renderYear(year) {
    state.year = year;
    state.view = forYear(state.model, year);
    const view = state.view;
    document.querySelectorAll('#activity-years button').forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.dataset.year === String(year)));
    });
    document.getElementById('activity-meta-count').textContent = year + ' 年 · ' + view.posts.length + ' 篇站内文章';
    document.getElementById('stat-total').textContent = view.posts.length + ' 篇';
    document.getElementById('stat-total-note').textContent = year > state.model.todayYear ? '年份尚未开始，无可比记录' :
      view.previousTotal === 0 ? (year - 1) + ' 年' + (year === state.model.todayYear ? '同期' : '全年') + '无可比记录' :
        '较 ' + (year - 1) + ' 年' + (year === state.model.todayYear ? '同期 ' : '全年 ') +
        (view.change > 0 ? '+' : '') + view.change.toFixed(1).replace(/\.0$/, '') + '%';
    document.getElementById('stat-streak').textContent = view.streak.longest + ' 天';
    document.getElementById('stat-streak-note').textContent = view.streak.longest ?
      view.streak.from + ' 至 ' + view.streak.to : '所选年尚无活跃日，不跨年累计';
    document.getElementById('stat-topics').textContent = view.scopes.length + ' 个';
    document.getElementById('stat-topics-note').textContent = view.scopes.length ?
      '按话题去重：' + view.scopes.slice(0, 5).join('、') + (view.scopes.length > 5 ? ' 等' : '') : '所选年尚无文章话题';
    document.getElementById('stat-type').textContent = view.primary ? view.primary.type : '—';
    document.getElementById('stat-type-note').textContent = view.primary ?
      state.model.types[view.primary.type].label + ' · ' + view.primary.count + ' 篇 / ' + view.posts.length + ' 篇，占 ' +
      (view.primary.count / view.posts.length * 100).toFixed(1).replace(/\.0$/, '') + '%' +
      (view.counts.filter(function (type) { return type.count === view.primary.count; }).length > 1 ? '；并列按本站类型顺序' : '') :
      '所选年尚无可统计的文章类型';
    document.getElementById('heatmap-summary').textContent = year + ' 年写作活跃 · ' + view.posts.length +
      ' 篇文章 · ' + view.streak.activeDays + ' 个活跃日 · 全年 ' + view.days.length + ' 天';
    document.getElementById('activity-range').textContent = year > state.model.todayYear ?
      year + ' 年尚未开始；本地今日 ' + state.model.today + '，未来日期不可选。' :
      '统计范围 ' + view.days[0].date + ' 至 ' + view.days[view.lastSelectableIndex].date + '；本地今日 ' + state.model.today + '。';
    const exclusions = [];
    if (state.model.futureCount) exclusions.push('共 ' + state.model.futureCount + ' 篇未来日期文章未计入活跃（所选年 ' + view.futureCount + ' 篇）');
    if (state.model.invalidCount) exclusions.push('共 ' + state.model.invalidCount + ' 篇日期未识别的文章未计入统计');
    const excluded = document.getElementById('activity-excluded');
    excluded.textContent = exclusions.length ? exclusions.join('；') + '。这些文章均保留在完整归档。' : '';
    excluded.hidden = !exclusions.length;

    const months = document.getElementById('activity-months');
    const grid = document.getElementById('heatmap-grid');
    months.replaceChildren();
    grid.replaceChildren();
    months.style.gridTemplateColumns = 'repeat(' + view.weeks + ', minmax(0, 1fr))';
    grid.style.gridTemplateColumns = months.style.gridTemplateColumns;
    grid.setAttribute('aria-label', year + ' 年站内文章热力图，全年 ' + view.days.length + ' 天，周日为每周起点');
    view.days.filter(function (day) { return day.day === 1; }).forEach(function (day) {
      const month = NPJX.el('span', '', day.month + '月');
      month.style.gridColumn = String(day.column + 1);
      months.append(month);
    });
    state.selectedIndex = view.posts.length ? view.days.findIndex(function (day) {
      return day.date === view.posts[0].date;
    }) : view.lastSelectableIndex;
    state.focusIndex = state.selectedIndex;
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
      button.setAttribute('aria-pressed', String(day.index === state.selectedIndex));
      button.addEventListener('mouseenter', function () {
        document.getElementById('cell-readout').textContent = day.label;
      });
      button.addEventListener('focus', function () {
        state.buttons[state.focusIndex].tabIndex = -1;
        state.focusIndex = day.index;
        button.tabIndex = 0;
        document.getElementById('cell-readout').textContent = day.label;
      });
      button.addEventListener('click', function () {
        state.buttons[state.selectedIndex].setAttribute('aria-pressed', 'false');
        state.selectedIndex = day.index;
        button.setAttribute('aria-pressed', 'true');
        button.focus();
        renderDay(day);
      });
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
    if (state.selectedIndex >= 0) renderDay(view.days[state.selectedIndex]);
    if (state.selectedIndex < 0) {
      document.getElementById('activity-selected-date').textContent = '未来日期不可选';
      document.getElementById('cell-readout').textContent = '这一年尚未开始，暂无可选日期。未来日期的文章仍在完整归档中。';
      document.getElementById('activity-day-posts').replaceChildren(emptyState('这一年尚未开始，写作统计暂为 0。可在完整归档阅读已经保存的文章。'));
    }

    document.getElementById('activity-writing-scope').textContent = year + ' 年截至统计日期的文章，按日期从新到旧，同日后写先。';
    document.getElementById('activity-recent-title').textContent = year + ' 年近期文章';
    document.getElementById('activity-stream-year').textContent = year + ' 年';
    const recent = document.getElementById('activity-recent-posts');
    const events = document.getElementById('activity-events');
    recent.replaceChildren();
    events.replaceChildren();
    view.posts.slice(0, 3).forEach(function (post) { recent.append(postCard(post)); });
    view.posts.slice(0, 5).forEach(function (post) {
      const item = NPJX.el('li', 'activity-event');
      const link = NPJX.el('a', 'activity-event__link');
      link.href = NPJX.url('post.html?id=' + encodeURIComponent(post.id));
      const meta = NPJX.el('div', 'activity-event__meta');
      const time = NPJX.el('time', '', post.date);
      time.dateTime = post.date;
      meta.append(time, NPJX.commit(post));
      link.append(meta, NPJX.el('span', 'activity-event__title', post.title));
      item.append(link);
      events.append(item);
    });
    if (view.posts.length) return;
    recent.append(emptyState('所选年截至统计日期还没有文章。完整归档保留其他年份及未来日期的文章。'));
    const emptyEvent = NPJX.el('li');
    emptyEvent.append(emptyState('所选年还没有可显示的写作动态。动态只来自实际文章的日期与类型。'));
    events.append(emptyEvent);
  }

  function renderArchive() {
    const box = document.getElementById('log');
    document.getElementById('activity-archive-count').textContent = state.model.entries.length;
    box.replaceChildren();
    if (!state.model.entries.length) { box.append(emptyState('本站还没有文章，从写作台开始第一篇。')); return; }
    const groups = new Map();
    state.model.entries.forEach(function (entry) {
      if (!groups.has(entry.monthKey)) groups.set(entry.monthKey, []);
      groups.get(entry.monthKey).push(entry);
    });
    const months = Array.from(groups.keys()).filter(function (key) { return key !== null; })
      .sort(function (a, b) { return b.localeCompare(a); });
    if (groups.has(null)) months.push(null);
    const archive = document.createDocumentFragment();
    months.forEach(function (key) {
      const title = key === null ? '日期未识别' : key.slice(0, 4) + ' 年 ' + Number(key.slice(5)) + ' 月';
      const list = NPJX.el('ul');
      groups.get(key).forEach(function (entry) {
        const item = NPJX.el('li');
        const link = NPJX.el('a');
        link.href = NPJX.url('post.html?id=' + encodeURIComponent(entry.post.id));
        const time = NPJX.el('time', entry.timestamp === null ? 'activity-time--invalid' : '',
          entry.timestamp === null ? entry.post.date || '未填写日期' : entry.post.date.slice(5));
        time.dateTime = entry.post.date;
        time.title = entry.timestamp === null ? '日期未识别，未计入统计；原始文章仍可阅读。' :
          entry.timestamp > state.model.todayTimestamp ? '未来日期，未计入活跃统计。' : entry.post.date;
        link.append(time, NPJX.commit(entry.post), NPJX.el('span', 't', entry.post.title));
        item.append(link);
        list.append(item);
      });
      archive.append(NPJX.el('h2', '', title), list);
    });
    box.append(archive);
  }

  function refresh() {
    state.model = compute(NPJX.sorted(), window.BLOG.types, new Date());
    const year = state.model.years.includes(state.year) ? state.year : state.model.todayYear;
    const github = githubProfile((window.BLOG.author || {}).links);
    const profile = document.getElementById('activity-github');
    profile.href = github || NPJX.url('write.html#profile');
    profile.textContent = github ? '打开GitHub主页' : '填写GitHub主页';
    profile.removeAttribute('target');
    profile.removeAttribute('rel');
    if (github) {
      profile.target = '_blank';
      profile.rel = 'noopener noreferrer';
    }
    document.getElementById('activity-github-note').textContent = github ?
      'GitHub 主页仅作为资料外链，不参与本站统计，也不会同步贡献。' :
      '未绑定 GitHub。填写只设置主页链接，不会同步 GitHub 贡献。';
    const years = document.getElementById('activity-years');
    years.replaceChildren();
    state.model.years.forEach(function (value) {
      const button = NPJX.el('button', 'chip', String(value));
      button.type = 'button';
      button.dataset.year = String(value);
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', function () { renderYear(value); });
      years.append(button);
    });
    renderArchive();
    renderYear(year);
  }

  window.NPJXActivity = { compute, forYear, githubProfile, refresh };
  refresh();
})();
