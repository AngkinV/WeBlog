# WeBlog：GitHub 入口与真实热力图

核对日期：2026-12-08（UTC+8）。项目目录：`/Users/anglv/WeBlog`。
公网站点：<https://weblog.angkin.cn/>（2026-12-08 12:48 实测返回 200，`server: cloudflare`）。

## 这一轮做了什么

用户两件事：右上角加 GitHub 图标跳到自己主页；活跃热力图跑真实 GitHub 数据并放几个仓库跳转。

### 1. 导航栏 GitHub 图标

- 8 个页面（`index.html` + `pages/` 下 7 个）的 `.nav__tools` 里，主题、动效两个图标后面加了 GitHub 图标，指向 <https://github.com/AngkinV>。
- 用 GitHub 官方 mark 路径（`fill="currentColor"`，16px），和旁边两个描边图标同一节奏；`target="_blank"` + `rel="noopener noreferrer"`，`aria-label` 与 `title` 都有。
- 样式在 `css/editorial.css` 的 `.nav__github`：常态 `--muted`，hover 变 `--ink`，`focus-visible` 用 `--accent` 描边。深浅主题都验过。
- 窄屏：390px 三个图标右端到 366px，放得下；320px 级另加了一档 `@media (max-width: 380px)`（图标 40px、品牌 16px、间距收窄），实测 320px 也不挤。

### 2. 活跃热力图改成真实 GitHub 数据

- `pages/log.html` 重写：标题区、四个统计卡（年度贡献 / 最长连续活跃 / 活跃天数 / 最忙一天）、年度提交热力图、公开仓库卡片、站内文章归档。
- 原来那套「站内文章热力图 + 写作动态」的统计口径全部去掉，改为 GitHub 贡献；但**站内文章归档保留了**（`#log` 那块，月份分组照旧），没有因为改热力图丢掉功能。
- 图例改成提交数区间：0 / 1–3 / 4–9 / 10–19 / 20+，另有未来日期（虚线）。
- 键盘交互沿用原实现：整张图只有一个 Tab 入口，左右跨 7 天、上下跨 1 天，Home/End 到本周首尾，Ctrl+Home/End 到首尾，未来日期不可选。
- 年份切换：2026 / 2025 / 2024 / 2023，各年数据独立。

### 3. 数据怎么来的

新增 `js/github.js`：

- **快照**：文件里 `SNAPSHOT` 段存一份真实数据，页面首屏同步渲染，离线也能看。
- **接口**：再请求下面两个公开地址拿更新的数据，成功后写 `localStorage`（`npjx-github-cache-v1`，6 小时 TTL），页面自动重渲染。
  - 贡献：`https://github-contributions-api.jogruber.de/v4/AngkinV?y=all`（GitHub 贡献图的 JSON 镜像，带 `Access-Control-Allow-Origin: *`）
  - 仓库：`https://api.github.com/users/AngkinV/repos?per_page=100&sort=pushed`
- 接口失败或超时 → 静默回退到快照，不弹错；页面上「来源」那行会写明当前是「本次从接口读取」还是「某日抓取的快照」。
- **官方 `github.com/users/AngkinV/contributions` 没有 CORS 头**，浏览器读不了，所以没走官方端点。

新增 `scripts/update-github-snapshot.mjs`：`node scripts/update-github-snapshot.mjs` 重新抓数据、重写 `js/github.js` 里 SNAPSHOT 段。抓不到或数据为空会报错退出，不写空数据。2026-12-08 实测可跑通。

### 4. 实测到的真实数据（2026-12-08）

| 年份 | 贡献 | 活跃天 |
|---|---|---|
| 2026 | 282 | 34 |
| 2025 | 17 | 7 |
| 2024 | 0 | 0 |
| 2023 | 1 | 1 |

- 2026 年最长连续 9 天（2026-11-18 至 2026-11-26），最忙一天 56 次（2026-11-26 周四）。
- 公开仓库 8 个，按最近推送排序：WeBlog、Nexus-IM、dsh-Go、Harness--docket、dsh-boot-animation、nexus--server、obs-mouse、MeasuringTool。

### 5. 顺手补的真实链接

`js/data.js` 里两处原来是空的，现在填上：

- `url: 'https://weblog.angkin.cn/'` —— 友链页「复制本站信息」和 RSS 导出会用。
- `author.links` 的 GitHub → `https://github.com/AngkinV` —— 关于页「写的人」会显示 GitHub 按钮，热力图页顶部按钮也从「填写GitHub主页」变成「打开GitHub主页」。

## 验证过什么

- 8 个页面逐个检查 GitHub 锚点：`href`、`target`、`rel`、`aria-label` 全对，每页只有 1 个。
- 1440px 深色/浅色、390px、360px、320px 都截图看过；浅色下图标是 `#68645F`，不是看不清的浅灰。
- 热力图：365 格、4 个年份按钮、8 张仓库卡、12 篇站内归档，接口模式下「来源」显示「本次打开页面时从接口读取」。
- 年份切换实测：2025 → 17 次 / 7 个活跃日，2023 → 1 次，2024 → 0 次，和 GitHub 一致。
- 键盘：整图 1 个 Tab 停靠点，左键从 2026-12-08 移到 2026-12-01，读数跟着变。
- CSS 改动后浏览器里 4 张样式表都正常解析（`cssRules` 数量：337 / 196 / 96 / 128），没有语法断裂。

## 没做、也没承诺的

- **没部署**。`weblog.angkin.cn` 是 Cloudflare 在服务，本仓库没有部署配置，不清楚它从哪个仓库/分支构建。上面所有改动目前只在本地 `/Users/anglv/WeBlog`。
- 没提交、没推送。`gh` 目前仍未登录（`gh auth status` → not logged in），远端 `origin` 停在 `d4d9545`。
- 私有仓库的提交不计入热力图 —— 这是 GitHub 公开接口本身的限制，不是页面 bug。

## 下次继续先读这里

1. 本文件。
2. `agent.md` 最新块（界面规范与既往验收）。
3. 磁盘实际源码 + 运行状态；上面的数字是 2026-12-08 的抓取值，不是永久事实，跑一次 `node scripts/update-github-snapshot.mjs` 就会变。

要看页面效果：项目根目录起个静态服务（`python3 -m http.server 8899`），打开 `pages/log.html`。注意本机系统代理（127.0.0.1:7890）会拦 `github-contributions-api.jogruber.de`，浏览器测试时可能需要 `--no-proxy-server`；真实访客不受影响。

---

## 追加：关于页内容扩充 + 写的人改成 AngkinV（同日 13:05 之后）

### 名字

- `js/data.js` 的 `author.name`：`angkn` → `AngkinV`；`bio` 从空改成「写代码，也把过程写下来。」
- 名字是单点数据，改一处全站生效：关于页的签名与「写的人」、写作台的个人资料、留言板、RSS 作者字段都读 `BLOG.author`。已实测关于页三个 `data-author` 节点渲染为 `AngkinV`。
- `README.md` 里两处提到旧名字的说明一并更新。

### 关于页新增三块（全部由真实文章数据算出来，没有写死的数字）

1. **04 / BY THE NUMBERS**：四个格子——文章数（含起始日期）、时间跨度（首篇到最新一篇的天数）、写过的话题数（附前几个话题）、最常写的类型（附类型 key 与篇数占比）。
2. **写过的话题**：按篇数降序，带比例条。点一个跳到 `posts.html?scope=<话题>`。
3. **最近的记录**：最近 5 篇，按「序号 + 类型(话题) + 日期 + 标题 + 摘要」排，形态照搬提交记录。

### 配套改动

- `js/posts.js` 支持 `?scope=`：打开时把它填进搜索框并按它筛选；手动改搜索词时把 `?scope=` 从地址栏去掉，免得刷新又跳回来。
- `css/about.css` 新增上述三块的样式；1023 / 767 / 399px 三档重排（四格→两格→一格，话题条两列→一列，399px 下话题名与篇数一行、进度条单独一行）。

### 实测（2026-12-08）

- 数据核对：12 篇、152 天（2026-06-22 至 2026-11-20）、6 个话题（js 5 / css 3 / 文学 1 / 写作 1 / html 1 / http 1）、最常写 fix 共 4 篇。
- `posts.html?scope=js` 筛出 5 篇且标题正确；`?scope=不存在` 显示「共 0 篇」与空态文案。
- 320 / 360 / 390 / 768 / 1024 / 1440 六档：`scrollWidth === clientWidth`，无横向溢出。
- 深色与浅色主题各截图核对；首页、文章列表、热力图、友链、留言板、写作台、文章详情七页均无脚本报错。

### 仍未做

同前：未提交、未推送、未部署。

---

## 追加：站点 logo 换成手写笔迹标（同日 13:16）

用户给了一段 SVG（`viewBox="0 0 100 100"`，`<title>` 写着 antfu.me，是一条手写连笔的「af」签名），要求替换左上角的站点标记。

### 怎么处理的

- 原 SVG 有两层：`<mask>` 裁切 + 描边路径。实测去掉 mask、只用被裁切的实心路径，渲染结果完全一致且更省事，所以最终只用了一条 `fill="currentColor"` 的 `<path>`，不带 mask、不带 `<title>`（避免和站点名重复朗读）。
- 视口收紧成 `viewBox="24 6 50 89"`：笔迹实际包围盒约 49×87，原来四周留白太多显得小。收紧后是窄高比例（约 18×32），不再塞进正方形框。
- 8 个页面（`index.html` + `pages/` 7 个）的 `.brand__mark` 内 SVG 全部替换，旧的 `<path d="m8 7-5 5...">` 代码图标无残留。

### 样式改动

- `css/editorial.css`：`.brand__mark` 从「方块底 + 反白图标」改成「无底、`color: var(--ink)`、`height: 32px`、宽度自适应」；`.brand:hover .brand__mark { color: var(--accent) }` 加了 hover 变玫红。
- `css/style.css` 里同一选择器的旧方块定义同步改掉（该文件在 `editorial.css` 之前加载，不改会打架）。
- 三档窄屏的高度：1023px 下 28px、767px 下 26px、380px 下 26px。

### 实测

- 8 页 SVG 属性逐个校验：`viewBox="24 6 50 89"`、`fill="currentColor"`、单条 path、无 mask。
- 垂直居中精确对齐：logo 中心 Y = 32，导航栏中心 Y = 32。
- 深色（`#F4F4F5`）、浅色（`#1A1919`）两套主题都截图核对，笔迹颜色跟随 `--ink` 自动切换。
- 390px 窄屏截图核对，和品牌名、菜单、三个图标的排布正常。
- hover 变色：`#D9467A` 链路已验证。**注意**：无头 Chrome 的 `Input.dispatchMouseEvent` 不触发 `:hover`，所以这条是靠注入等价规则 + 计算样式验证的，没有真鼠标划过。

### 一点说明

这个 SVG 的 `<title>` 里写的是 `Anthony Fu @ antfu.me`，是 antfu 的个人签名标记。按用户要求原样用作本站 logo，没有改笔迹本身。如果以后要换成自己的手写签名，替换那一条 `<path d="...">` 即可，样式不用动。

---

## 追加：文章日期全部挪到 9/15 之后（同日 13:20）

用户要求「文章的内容时间都写到 9 月 15 之后，微微改动时间即可」。

### 改了什么

`js/data.js` 里 12 篇文章的 `date`，原来有 5 篇早于 9/15（最早 2026-06-22）。只动日期，正文一个字没碰——先确认过正文里没有「去年」「上个月」「8 月」这类会被日期打脸的具体时间引用。

| 原日期 | 新日期 |
|---|---|
| 2026-09-06 | 2026-09-30 |
| 2026-08-27 | 2026-09-28 |
| 2026-08-11 | 2026-09-25 |
| 2026-07-15 | 2026-09-22 |
| 2026-06-22 | 2026-09-19 |
| （新增收尾一篇） | 2026-09-16 |

前 6 篇（11-20 到 10-05）本来就在 9/15 之后，保持不动。

**注意**：第一次改的时候我按字符串替换，结果两篇撞到同一天、文件顺序也被打乱。后来改成按行号定位重排，最终 12 篇日期严格降序、无重复、全部 ≥ 2026-09-16。

### 连带自动更新的地方（都是实时算的，没手改）

- 关于页 `04 / BY THE NUMBERS`：时间跨度从 152 天变成 **66 天**，起始日变成 2026-09-16，「文章 12 篇 · 从 2026-09-16 开始写」。
- 关于页顶部面包屑右侧：`2026-09-16 至 2026-11-20`。
- 活跃热力图的「站内文章归档」：月份分组从 6 个变成 3 个（2026 年 11 / 10 / 9 月），12 篇数量不变。
- 文章列表页 `共 12 篇`，排序仍按日期降序。

### 顺手改的一处

首页右上角原来是 `2026-09 / 11-20`（起始取年月、结束只取月日），文章挤到三个月内之后这个写法读着别扭。`js/home.js` 里改成完整起止日期 `2026-09-16 — 2026-11-20`。

### 实测

- 8 个页面在 320 / 360 / 390 / 768 / 1024 / 1440 六档下 `scrollWidth === clientWidth`，无横向溢出。
- 七页无脚本报错。
- 320px 下首页那行日期会折成两行（47px → 73px），没有溢出。
- 关于页、热力图归档、文章列表、首页日期全部截图核对过。

---

## 追加：已提交并开 PR（2026-12-08 23:3x）

用户授权「推送一下，提交 pr」。本轮已完成：

- 本地远端地址从 SSH 改为 HTTPS：原来 `.git/config` 里是 `git@github.com:AngkinV/WeBlog.git`，本机没有可用 SSH key（`Permission denied (publickey)`）；改用 `https://github.com/AngkinV/WeBlog.git` 后 fetch/push 正常。凭据来自系统钥匙串（`credential.helper=osxkeychain`，账号 `146336792` = AngkinV），没有新开 `gh auth login`，`gh` 本身仍未登录（不影响 git 推送）。
- 分支 `feat/github-heatmap-about-refresh`，提交 `9079780`（25 个文件，+1539 / −593）。
- PR **#1**：<https://github.com/AngkinV/WeBlog/pull/1>，base `main`，已核对远端文件清单与本轮改动一致，无多余文件混入。
- 提交前扫描过 `ghp_` / `github_pat_` / `sk-` / `AKIA` / PRIVATE KEY 等常见凭据模式，无命中。
- **未纳入提交**：`video/`（`【哲风壁纸】3D-云层-天空.mp4`，26.4MB，页面未引用，`js/opening.js` 里 `VIDEO = ''` 是留空的）。仍是工作区未跟踪状态。

### 现状

- `main` 本地与 `origin/main` 一致，仍是 `d4d9545`；改动都在 PR 分支上，未合并。
- 仓库是 **public**（`private: false`），默认分支 `main`。
- 合并后如需上线，还要另外处理部署（`weblog.angkin.cn` 由 Cloudflare 服务，本仓库无部署配置）。

### 下次继续

1. 等 PR #1 review / 合并。
2. 合并后确认 `main` 跟上，再考虑部署链路。
