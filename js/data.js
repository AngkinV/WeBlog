/*
 * 博客的全部内容都在这个文件里。
 *
 * 改名字、自我介绍、头像、联系方式：改下面的 author。
 * 加一个友链：在 links 里对应的那一组加一项。
 * 这些现在都可以在网页上的“写作台”里填（右下角的圆按钮），不一定要改这个文件。
 * 加一篇文章：在 posts 里加一项。
 *   id       文章地址用的名字，不能重复（post.html?id=xxx）
 *   type     fix / feat / docs / refactor / chore 之一，见下面的 types
 *   scope    话题，比如 css、js、git，会显示成 fix(css)
 *   cover    可选。填了图片路径，这篇就会出现在首页轮播图里
 *   body     正文。字符串是一个段落；{ h: '小标题' }；{ code: `代码` }；{ list: ['条目', ...] }
 */
window.BLOG = {
  name: '能跑就行',
  desc: '一个技术博客，记写代码时踩的坑、新学的东西，还有后来改掉的主意。',
  url: '',            // 网站上线后的网址，友链页上给别人复制用。还没上线就留空

  /* 写的人。显示在首页“关于我”和关于页 */
  author: {
    name: 'angkn',
    bio: '',          // 一句自我介绍。留空会显示一行提醒
    avatar: '',       // 头像图片的位置，比如 'img/avatar.jpg'。留空就用名字的第一个字母
    links: [          // 联系方式按钮。href 留空的那一项不显示
      { label: 'GitHub', href: '' },     // 比如 'https://github.com/你的用户名'
      { label: '邮件', href: '' }        // 比如 'mailto:你的邮箱'
    ]
  },

  /* 友链页。一组一个小标题；每个站：name 名字、url 网址、desc 一句话 */
  links: [
    { title: '朋友们', note: '互相加了友链的站。', items: [] },
    {
      title: '参考过的站', note: '做这个站时照着学过的，只学了结构和配色，没有复制代码。',
      items: [
        { name: '望境 Vantalens', url: 'https://vantalens.com/', desc: '首页的整屏封面和带编号的版块，是照着它的结构做的。' },
        { name: '灵思', url: 'https://blog.ailingsi.top/', desc: '首页的名片卡和这个友链页的做法来自它。' },
        { name: 'Paper Universe', url: 'https://clashrose.cn/', desc: '整个站是一个手绘太阳系。学到的是：一个站有一个概念就够了。' },
        { name: 'Vercel 博客', url: 'https://vercel.com/blog', desc: '黑白灰、细线和小圆角来自它。' },
        { name: 'Anthony Fu', url: 'https://antfu.me/', desc: '分类标签的那组颜色参考了它的样式表。' }
      ]
    }
  ],

  /* 留言板上的留言。在网页上留的言存在浏览器里；从写作台导出 data.js 以后，它们会出现在这里 */
  messages: [],

  types: {
    fix:      { label: '踩坑', desc: '出了问题，以及怎么修好的' },
    feat:     { label: '新学', desc: '新学会的东西，第一次用上的技术' },
    docs:     { label: '笔记', desc: '读文档、读书时记下来的' },
    refactor: { label: '改观', desc: '想法变了，推翻以前的自己' },
    chore:    { label: '杂项', desc: '工具、习惯和其他零碎' }
  },
  posts: [
    {
      id: 'carousel-notes', type: 'feat', scope: 'js', date: '2026-11-12', cover: 'img/cover-1.svg',
      title: '给这个站写轮播图时想明白的四件事',
      summary: '自动播放要能停，动画用 transform，圆点得是按钮，还要照顾不想看动画的人。',
      body: [
        '首页那个轮播图是我自己写的，没用现成的库。写之前以为半小时的事，写完发现要考虑的比“让图动起来”多得多。',
        { h: '一、自动播放必须能停' },
        '图自己在动的时候，人是没法好好读上面的字的。所以鼠标移上去、键盘焦点进来、页面切到后台，这三种情况都要停下计时器，离开后再继续。另外单独放了一个暂停按钮。',
        { code: `root.addEventListener('mouseenter', () => { hover = true; stop(); });
root.addEventListener('mouseleave', () => { hover = false; play(); });
document.addEventListener('visibilitychange', play);` },
        { h: '二、用 transform 移动，不要改 left' },
        '改 left 会让浏览器重新计算布局；改 transform 不影响布局，动画更顺。所有幻灯片排成一行，切换时只改这一行的 translateX。',
        { code: `track.style.transform = 'translateX(' + (-index * 100) + '%)';` },
        { h: '三、圆点是按钮，不是 div' },
        '用 button 才能被 Tab 键选中、被回车触发。每个按钮再加一个 aria-label，读屏软件才知道它是“第 2 张”，而不是一个没有名字的东西。',
        { h: '四、有人不想看动画' },
        '系统里开了“减弱动态效果”的用户，进来时轮播默认不自动播放，切换也没有滑动过渡。',
        { code: `const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;` }
      ]
    },
    {
      id: 'float-precision', type: 'fix', scope: 'js', date: '2026-11-08', cover: 'img/cover-3.svg',
      title: '0.1 + 0.2 不等于 0.3，小计差了一分钱',
      summary: '问题不在 JavaScript，在浮点数本身。金额的正确做法是用“分”做整数运算。',
      body: [
        '做购物车小计的时候，页面上冒出来一个 0.30000000000000004。',
        '原因不在 JavaScript，而在它用的 IEEE 754 双精度浮点数。0.1 和 0.2 都没法用有限位的二进制精确表示，存进去的时候就已经是近似值了，相加之后误差刚好露了出来。',
        { code: `0.1 + 0.2 === 0.3        // false
0.1 + 0.2                // 0.30000000000000004
(0.1 + 0.2).toFixed(2)   // '0.30'，注意结果是字符串` },
        { h: '最后怎么改的' },
        '金额一律用“分”做整数运算，只在显示的那一步除以 100。toFixed 只适合放在最后用来展示，中间过程用它，误差会一步步攒起来。',
        { code: `const total = items.reduce((sum, it) => sum + it.priceInCents * it.count, 0);
const text = (total / 100).toFixed(2);` },
        '另外，比较两个小数是否相等时，不要直接用 ===，改成判断它们的差是不是小于一个很小的容差。'
      ]
    },
    {
      id: 'flex-min-width', type: 'fix', scope: 'css', date: '2026-10-30',
      title: 'flex 子项把容器撑破了：min-width: auto 的坑',
      summary: '省略号不生效、卡片被长链接撑出屏幕，根源是 flex 子项默认不肯缩到比内容还窄。',
      body: [
        '卡片里有一行很长的链接，我给它写了 text-overflow: ellipsis，结果省略号没出现，整张卡片反而被撑出了屏幕。',
        'flex 子项的 min-width 默认值是 auto，不是 0。意思是它不会缩到比自己内容的最小宽度还窄。长链接、长单词这种断不了行的内容，就会把它撑开。',
        { code: `.card__body {
  flex: 1;
  min-width: 0;   /* 关键是这一行 */
}
.card__title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}` },
        'grid 里也有同样的问题，把 1fr 写成 minmax(0, 1fr) 就行。这个站的首页两栏布局用的就是这个写法。'
      ]
    },
    {
      id: 'theme-switch', type: 'feat', scope: 'css', date: '2026-10-21', cover: 'img/cover-2.svg',
      title: '深色模式：跟随时间，也允许手动改',
      summary: '晚上十点后自动变深色，手动选过就记住你的选择，而且刷新时不能闪一下白屏。',
      body: [
        '这个站的主题有三档：自动、白天、深夜。自动的意思是晚上 22 点到早上 6 点用深色，其余时间用浅色。',
        { h: '颜色全部走 CSS 变量' },
        '浅色写在 :root 上，深色写在 [data-theme="dark"] 上。切换主题只需要改 html 标签上的一个属性，不用动任何组件的样式。',
        { code: `:root { --bg: #FFFFFF; --ink: #0A0A0A; }
:root[data-theme="dark"] { --bg: #0A0A0A; --ink: #EDEDED; }` },
        { h: '刷新时别闪' },
        '如果等页面底部的脚本跑完再设置主题，深色用户每次刷新都会先看到一下白屏。所以判断主题的那几行要放在 head 里、样式表之前，赶在第一次绘制之前执行。',
        { code: `var pref = localStorage.getItem('npjx-theme') || 'auto';
var hour = new Date().getHours();
document.documentElement.dataset.theme =
  pref === 'auto' ? ((hour >= 22 || hour < 6) ? 'dark' : 'light') : pref;` },
        '手动选择存在 localStorage 里，只存“自动、白天、深夜”这一个词。'
      ]
    },
    {
      id: 'event-loop', type: 'docs', scope: 'js', date: '2026-10-05',
      title: '重读事件循环：为什么 Promise 比 setTimeout 先执行',
      summary: '延时写的是 0，回调还是排在 Promise 后面。区别在于它们进的不是同一个队列。',
      body: [
        '先看一段代码，猜输出顺序：',
        { code: `console.log(1);
setTimeout(() => console.log(2), 0);
Promise.resolve().then(() => console.log(3));
console.log(4);
// 输出：1 4 3 2` },
        '1 和 4 是同步代码，最先执行，这个没有疑问。关键在 2 和 3 谁先。',
        'setTimeout 的回调是一个任务（常被叫作宏任务），Promise 的 then 回调是微任务。规则是：当前这段脚本执行完之后，先把微任务队列清空，然后才去取下一个任务。',
        '所以哪怕 setTimeout 的延时写的是 0，它也得排在所有已经入队的微任务后面。',
        { h: '记住这一条就够了' },
        { list: ['同步代码最先执行', '然后清空微任务：Promise 的 then、await 之后的代码', '最后才轮到下一个任务：setTimeout、事件回调'] }
      ]
    },
    {
      id: 'img-gap', type: 'fix', scope: 'css', date: '2026-09-18',
      title: '图片底下多出来的那几像素',
      summary: '图片和容器底边之间有条缝，怎么调 margin 都去不掉，因为它根本不是 margin。',
      body: [
        '给图片外面套了一个带背景色的 div，图片底下露出一条几像素的背景色。margin 和 padding 全都清零了，缝还在。',
        'img 默认是行内元素，和文字一样对齐在基线上。基线下面要给 g、y 这类字母的“尾巴”留位置，那条缝就是留出来的这块空间。',
        { h: '两种改法' },
        { code: `img { display: block; }             /* 让它不再是行内元素 */
img { vertical-align: middle; }     /* 或者不再对齐基线 */` },
        '我现在的习惯是在全局样式里直接写上第一种，以后就不会再遇到了。'
      ]
    },
    {
      id: 'less-class', type: 'refactor', scope: 'js', date: '2026-09-06',
      title: '我不再什么都写成 class 了',
      summary: '以前觉得用了 class 才算“正规”。现在只在真有状态、真要创建很多个的时候才用。',
      body: [
        '刚学面向对象那阵子，我看什么都像一个类。一个只用一次的工具函数，也要包成 class，再 new 一下才肯用。',
        '后来回头改这些代码，发现大多数 class 里只有一个方法，没有任何需要保存的状态。它们其实就是函数，只是多穿了一层衣服。',
        { code: `// 以前
class DateFormatter {
  format(date) { /* ... */ }
}
new DateFormatter().format(date);

// 现在
function formatDate(date) { /* ... */ }
formatDate(date);` },
        { h: '现在的标准' },
        '满足这两条我才写 class：它有需要一直保存、会变化的状态；而且我确实要创建不止一个。只满足一条，一般用普通对象或函数就够了。',
        '这不是说 class 不好，只是不该把它当成默认选项。'
      ]
    },
    {
      id: 'http-cache', type: 'docs', scope: 'http', date: '2026-08-27',
      title: 'HTTP 缓存笔记：强缓存和协商缓存',
      summary: '一个是“不用问，直接用”，一个是“问一下，没变就接着用”。',
      body: [
        '浏览器缓存分两步，先看能不能直接用，不行再去问服务器。',
        { h: '强缓存：不用问' },
        '响应头里的 Cache-Control: max-age=秒数 告诉浏览器，这段时间内直接用本地的，不发请求。',
        { h: '协商缓存：问一下' },
        '过期之后，浏览器带着上次拿到的 ETag 去问服务器（请求头是 If-None-Match）。内容没变，服务器回 304，不传内容，浏览器接着用本地的；变了就回 200 和新内容。',
        { h: '两个容易搞反的值' },
        { list: ['no-cache 不是“不缓存”，而是可以存，但每次用之前都要先问服务器', 'no-store 才是真的不存'] },
        { h: '常见的搭配' },
        'HTML 用 no-cache，保证每次都能拿到最新的入口；文件名里带哈希的 JS、CSS 和图片设一个很长的 max-age。文件一变，文件名跟着变，自然会重新下载。',
        { code: `# HTML
Cache-Control: no-cache

# app.3f9a1c.js
Cache-Control: max-age=31536000, immutable` }
      ]
    },
    {
      id: 'localstorage-object', type: 'fix', scope: 'js', date: '2026-08-11',
      title: 'localStorage 里存进去的是 [object Object]',
      summary: '它只能存字符串。存对象之前要先转成 JSON，读的时候还要防着数据是坏的。',
      body: [
        '想把用户设置存起来，直接把对象丢进了 localStorage，读出来变成了一串 [object Object]。',
        'localStorage 只能存字符串。存别的类型时，它会先把值转成字符串，对象转出来就是这个结果。',
        { code: `localStorage.setItem('settings', { theme: 'dark' });
localStorage.getItem('settings');   // '[object Object]'` },
        { h: '存和读都过一遍 JSON' },
        { code: `function save(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}
function load(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch (e) {
    return fallback;
  }
}` },
        '读的时候有两个细节：键不存在时 getItem 返回的是 null；存的内容不是合法 JSON 时 JSON.parse 会直接抛错。所以要判断 null，还要包一层 try。'
      ]
    },
    {
      id: 'commit-style', type: 'chore', scope: 'git', date: '2026-07-15', cover: 'img/cover-4.svg',
      title: '给提交信息定个规矩，顺便定了这个博客的分类',
      summary: 'fix、feat、docs、refactor、chore。写代码这么分，写博客也这么分。',
      body: [
        '我以前的提交记录是这样的：“改了一下”“又改了一下”“这次真的好了”。三个月后回头看，完全不知道每一次改了什么。',
        '后来开始用“约定式提交”的格式，每条信息前面带一个类型：',
        { code: `fix(css): 修复卡片被长链接撑破的问题
feat(home): 首页加上轮播图
docs: 补充安装说明` },
        '格式是 类型(范围): 一句话说明。类型说明这次改动属于哪一种，范围说明改的是哪一块。',
        { h: '然后发现博客也能这么分' },
        '写了一阵博客，发现文章天然就是这几类，于是这个站干脆不用“前端、后端”这样的标签，直接按提交类型分：',
        { list: ['fix：踩坑，出了问题以及怎么修好的', 'feat：新学会的东西', 'docs：读文档、读书的笔记', 'refactor：想法变了，推翻以前的自己', 'chore：工具、习惯和其他零碎'] },
        '好处是每篇文章一眼就能看出“这是来解决问题的，还是来讲道理的”。'
      ]
    },
    {
      id: 'semantic-html', type: 'refactor', scope: 'html', date: '2026-06-22',
      title: '把一堆 div 换成语义标签之后',
      summary: '页面看起来一模一样，但键盘能用了，读屏软件也知道哪里是导航、哪里是正文了。',
      body: [
        '我早期的页面从头到尾都是 div，全靠 class 名字区分谁是谁。能跑，但只有我自己看得懂。',
        '后来把它们换成了 header、nav、main、article、footer。页面外观一个像素都没变，变的是浏览器和辅助工具对页面的理解。',
        { h: '最实在的一个例子：按钮' },
        '用 div 加点击事件做出来的“按钮”，Tab 键选不中，按回车也没反应。换成 button，这些全都自带，一行额外的代码都不用写。',
        { code: `<!-- 以前 -->
<div class="btn" onclick="submit()">提交</div>

<!-- 现在 -->
<button type="button" class="btn">提交</button>` },
        { h: '我给自己定的顺序' },
        '先问有没有现成的标签表达这个意思，有就用它；实在没有，再用 div。'
      ]
    }
  ]
};
