#!/usr/bin/env node
/*
 * 把 GitHub 上的真实数据抓下来，重写 js/github.js 里的 SNAPSHOT 那一段。
 *
 *   node scripts/update-github-snapshot.mjs
 *
 * 用的是两个公开地址，不需要令牌：
 *   - 贡献数据：github-contributions-api.jogruber.de（GitHub 贡献图的 JSON 镜像，带 CORS）
 *   - 仓库列表：api.github.com 的公开用户接口
 *
 * 抓不到就保留原快照并报错退出，不会把空数据写进去。
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const USER = 'AngkinV';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TARGET = path.join(ROOT, 'js', 'github.js');
const BEGIN = '/* ---- 快照开始（由 scripts/update-github-snapshot.mjs 重写，勿手改） ---- */';
const END = '/* ---- 快照结束 ---- */';

async function getJson(url) {
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`${url} → HTTP ${response.status}`);
  return response.json();
}

const [contrib, repos] = await Promise.all([
  getJson(`https://github-contributions-api.jogruber.de/v4/${USER}?y=all`),
  getJson(`https://api.github.com/users/${USER}/repos?per_page=100&sort=pushed`)
]);

const byYear = new Map();
for (const day of contrib.contributions || []) {
  if (!day || typeof day.date !== 'string' || typeof day.count !== 'number') continue;
  const year = day.date.slice(0, 4);
  if (!byYear.has(year)) byYear.set(year, { days: 0, counts: {} });
  const bucket = byYear.get(year);
  bucket.days += 1;
  if (day.count > 0) bucket.counts[day.date] = day.count;
}

const snapshot = {
  user: USER,
  capturedAt: new Date().toISOString().slice(0, 10),
  totals: contrib.total || {},
  years: Object.fromEntries([...byYear.entries()].sort((a, b) => b[0].localeCompare(a[0]))),
  repos: repos.map((repo) => ({
    name: repo.name,
    url: repo.html_url,
    desc: repo.description || '',
    lang: repo.language || null,
    stars: repo.stargazers_count || 0,
    fork: Boolean(repo.fork),
    pushed: (repo.pushed_at || '').slice(0, 10)
  }))
};

const totalContributions = Object.values(snapshot.totals).reduce((sum, n) => sum + n, 0);
if (!totalContributions) throw new Error('贡献数据为空，保留原快照');
if (!snapshot.repos.length) throw new Error('仓库列表为空，保留原快照');

const source = await fs.readFile(TARGET, 'utf8');
const from = source.indexOf(BEGIN);
const to = source.indexOf(END);
if (from < 0 || to < 0) throw new Error('js/github.js 里找不到快照标记，没写入');

const block = `${BEGIN}\n  var SNAPSHOT = ${JSON.stringify(snapshot)};\n  `;
const next = source.slice(0, from) + block + source.slice(to);
await fs.writeFile(TARGET, next);

console.log(`已更新 ${path.relative(ROOT, TARGET)}`);
console.log(`抓取日期 ${snapshot.capturedAt}，贡献合计 ${totalContributions}，仓库 ${snapshot.repos.length} 个`);
for (const year of Object.keys(snapshot.totals).sort((a, b) => b.localeCompare(a))) {
  console.log(`  ${year}: ${snapshot.totals[year]} 次`);
}
