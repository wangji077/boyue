/* 博粤美装 · 首页轮播数据
 * 本文件由 scripts/build-data.js 从 assets/data/hero.json 自动生成。
 * 请勿直接修改；请在网站后台 /admin/ 中编辑。
 */
window.HERO = {
  "interval": 2,
  "slides": [
    {
      "link": "materials.html",
      "alt_zh": "博粤优选 · 硬装选材",
      "alt_en": "BOYUE Select · Hard Finishes Materials",
      "image_mobile": "assets/img/hero-c1.jpg",
      "image_pc": "assets/img/hero-pc1.jpg"
    },
    {
      "link": "soft.html",
      "alt_zh": "博粤家 · 软装",
      "alt_en": "BOYUE Home · Soft Furnishings",
      "image_mobile": "assets/img/hero-c2.jpg",
      "image_pc": "assets/img/hero-pc2.jpg"
    },
    {
      "link": "doors.html",
      "alt_zh": "博粤甄选 · 门窗电器",
      "alt_en": "BOYUE Select · Windows, Doors & Appliances",
      "image_mobile": "assets/img/hero-c3.jpg",
      "image_pc": "assets/img/hero-pc3.jpg"
    }
  ]
};

/* 首页轮播渲染运行时
 * 依赖：hero-data.js 提供的 window.HERO
 * 说明：本段脚本在 main.js 之前同步执行，先把 .slide 节点注入 DOM，
 *       main.js 里的轮播初始化才能拿到节点。
 * 链接规则：后台只需填中文链接（如 materials.html），英文页自动换成 materials-en.html。
 */
(function () {
  var slides = window.HERO && Array.isArray(window.HERO.slides) ? window.HERO.slides : [];
  var media = document.querySelector('.hero-media');
  var dotsBox = document.querySelector('.hero-dots');
  if (!media || !slides.length) return;

  var en = window.LANG === 'en';
  var suffix = en ? '-en' : '';

  /* 中文链接 → 英文链接：materials.html → materials-en.html；外链保持不变 */
  function localHref(link, isEn) {
    var raw = String(link || '').trim();
    if (!raw) return '#';
    if (!isEn || /^(https?:)?\/\//i.test(raw) || raw.charAt(0) === '#') return raw;
    /* 已经是 -en 的不重复加 */
    if (/-en\.html$/i.test(raw)) return raw;
    return raw.replace(/\.html$/i, '-en.html');
  }

  var mediaHtml = '';
  var dotsHtml = '';
  slides.forEach(function (s, i) {
    var link = localHref(s.link, en);
    var alt = (en && s.alt_en) ? s.alt_en : (s.alt_zh || s.alt_en || '');
    var mobile = String(s.image_mobile || '').trim();
    var pc = String(s.image_pc || '').trim() || mobile;
    var first = i === 0;
    /* 首图立即加载并高优先级，其余懒加载 */
    var priority = first ? ' fetchpriority="high"' : ' loading="lazy"';

    mediaHtml +=
      '<div class="slide' + (first ? ' is-on' : '') + '">' +
        '<a class="slide-link" href="' + link + '" aria-label="' + alt + '">' +
          '<img class="poster-bg" src="' + mobile + '" alt="" aria-hidden="true">' +
          '<img class="poster-main" src="' + mobile + '" alt="' + alt + '" width="941" height="1672"' + priority + '>' +
          '<img class="poster-pc" src="' + pc + '" alt="' + alt + '" width="1672" height="941"' + priority + '>' +
        '</a>' +
      '</div>';
    dotsHtml += '<button aria-label="' + (en ? 'Slide ' : '第 ') + (i + 1) + (en ? '' : ' 张') + '"' +
      (first ? ' class="is-on"' : '') + '></button>';
  });

  media.innerHTML = mediaHtml;
  if (dotsBox) dotsBox.innerHTML = dotsHtml;
})();
