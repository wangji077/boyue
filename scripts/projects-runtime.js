/* 语言取值：window.LANG === 'en' 时取 *_en 字段，否则取中文 */
function L(obj, key) {
  if (window.LANG === 'en') {
    var en = obj[key + '_en'];
    if (en !== undefined && en !== '') return en;
  }
  return obj[key];
}

/* 详情/列表页跳转后缀：英文页互链用 -en 文件 */
function pageSuffix() {
  return window.LANG === 'en' ? '-en' : '';
}

/* ---------------------- 渲染：作品卡片 ---------------------- */
function renderCards(containerId, cat) {
  var box = document.getElementById(containerId);
  if (!box) return;

  var list = PROJECTS.filter(function (p) { return !cat || p.cat === cat; });
  box.innerHTML = list.map(function (p, i) {
    return '' +
      '<a class="card reveal" data-delay="' + (i % 2) + '" href="project' + pageSuffix() + '.html?id=' + p.id + '">' +
        '<div class="card-media">' +
          '<img src="' + p.cover + '" alt="' + L(p, 'name') + '" loading="lazy" width="1600" height="900">' +
        '</div>' +
        '<div class="card-body">' +
          '<h3>' + L(p, 'name') + '</h3>' +
          '<span class="card-meta">' + L(p, 'loc') + '</span>' +
        '</div>' +
      '</a>';
  }).join("");
  if (window.observeReveals) window.observeReveals();
}

/* ---------------------- 渲染：作品详情（森境式：标题区 + 满版图墙） ---------------------- */
function renderProject() {
  var box = document.getElementById("project-root");
  if (!box) return;

  var id = new URLSearchParams(location.search).get("id") || "p1";
  var idx = Math.max(0, PROJECTS.findIndex(function (p) { return p.id === id; }));
  var p = PROJECTS[idx];
  var prev = PROJECTS[(idx - 1 + PROJECTS.length) % PROJECTS.length];
  var next = PROJECTS[(idx + 1) % PROJECTS.length];
  var suffix = pageSuffix();
  var isEn = window.LANG === 'en';

  document.title = L(p, 'name') + ' | 博粤美装智造 BOYUE';

  // 标题区：主语言名 + 另一语言名 + 地点；右侧两段文案（本语言在前）
  var titleMain = L(p, 'name');
  var titleAlt = isEn ? p.name : (p.name_en || '');
  var meta = L(p, 'loc') + ' · ' + L(p, 'catName');
  var introA = isEn ? p.intro_en : p.intro;
  var introB = isEn ? p.intro : (p.intro_en || '');

  box.innerHTML = '' +
    '<section class="sec--tight">' +
      '<div class="wrap">' +
        '<nav class="crumb" aria-label="breadcrumb" style="margin-bottom:clamp(20px,3vw,40px)">' +
          '<a href="index' + suffix + '.html">' + (isEn ? 'Home' : '首页') + '</a>' +
          '<span aria-hidden="true">/</span>' +
          '<a href="projects' + suffix + '.html">' + (isEn ? 'Works' : '作品') + '</a>' +
          '<span aria-hidden="true">/</span><span>' + L(p, 'catName') + '</span>' +
        '</nav>' +

        '<div class="detail-head reveal is-in">' +
          '<div class="detail-title">' +
            '<span class="eyebrow">' + L(p, 'catName') + '</span>' +
            '<h1>' + titleMain + '</h1>' +
            (titleAlt ? '<p class="detail-en-name">' + titleAlt + '</p>' : '') +
            '<p class="detail-meta">' + meta + '</p>' +
          '</div>' +
          '<div class="detail-intro">' +
            '<p>' + introA + '</p>' +
            (introB && introB !== introA ? '<p>' + introB + '</p>' : '') +
          '</div>' +
        '</div>' +

        '<div class="gallery" id="case-gallery">' +
          p.gallery.map(function (g) {
            return '<figure class="reveal" data-cap="' + (L(g, 'cap') || '').replace(/"/g, '') + '">' +
                     '<img src="' + g.src + '" alt="' + L(p, 'name') + ' ' + L(g, 'cap') + '" loading="lazy" width="1600" height="900">' +
                   '</figure>';
          }).join("") +
        '</div>' +

        (p.vr
          ? '<p style="margin-top:clamp(36px,5vw,56px)"><a class="link-underline" href="' + p.vr + '" target="_blank" rel="noopener">' +
              (isEn ? '720° VR Tour' : '720° VR 全景') +
              ' <span class="arw" aria-hidden="true">↗</span></a></p>'
          : '') +

        '<nav class="pager" style="margin-top:clamp(48px,7vw,88px)" aria-label="pager">' +
          '<a href="project' + suffix + '.html?id=' + prev.id + '"><span class="k">← Previous</span><span>' + L(prev, 'name') + '</span></a>' +
          '<a href="project' + suffix + '.html?id=' + next.id + '" style="text-align:right"><span class="k">Next →</span><span>' + L(next, 'name') + '</span></a>' +
        '</nav>' +
      '</div>' +
    '</section>';

  // 图墙点击放大（灯箱）
  var gal = box.querySelector('#case-gallery');
  if (gal) {
    var galleryData = p.gallery.map(function (g) {
      return { src: g.src, alt: L(p, 'name') + ' ' + (L(g, 'cap') || '') };
    });
    gal.addEventListener('click', function (e) {
      var fig = e.target.closest('figure');
      if (!fig) return;
      var idx = Array.prototype.indexOf.call(gal.children, fig);
      if (idx > -1) lbOpen(galleryData, idx);
    });
  }

  if (window.observeReveals) window.observeReveals();
}

/* ---------------------- 灯箱：案例图墙点击放大 ---------------------- */
var LB = { items: [], i: 0 };

function lbBuild() {
  if (document.getElementById('lightbox')) return;
  var el = document.createElement('div');
  el.id = 'lightbox';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.innerHTML = '' +
    '<div class="lb-stage"><img class="lb-img" src="" alt=""></div>' +
    '<p class="lb-count" aria-live="polite"></p>' +
    '<button class="lb-btn lb-close" type="button" aria-label="Close">&times;</button>' +
    '<button class="lb-btn lb-prev" type="button" aria-label="Previous">&#8592;</button>' +
    '<button class="lb-btn lb-next" type="button" aria-label="Next">&#8594;</button>';
  document.body.appendChild(el);

  el.addEventListener('click', function (e) {
    if (e.target === el || e.target.classList.contains('lb-stage')) lbClose();
  });
  el.querySelector('.lb-close').addEventListener('click', lbClose);
  el.querySelector('.lb-prev').addEventListener('click', function () { lbGo(LB.i - 1); });
  el.querySelector('.lb-next').addEventListener('click', function () { lbGo(LB.i + 1); });

  document.addEventListener('keydown', function (e) {
    if (!el.classList.contains('is-open')) return;
    if (e.key === 'Escape') lbClose();
    else if (e.key === 'ArrowLeft') lbGo(LB.i - 1);
    else if (e.key === 'ArrowRight') lbGo(LB.i + 1);
  });
}

function lbOpen(items, i) {
  lbBuild();
  LB.items = items;
  document.getElementById('lightbox').classList.add('is-open');
  document.body.style.overflow = 'hidden';
  lbGo(i);
}

function lbGo(i) {
  var n = LB.items.length;
  if (!n) return;
  LB.i = ((i % n) + n) % n;
  var g = LB.items[LB.i];
  var img = document.querySelector('.lb-img');
  img.src = g.src;
  img.alt = g.alt || '';
  document.querySelector('.lb-count').textContent = (LB.i + 1) + ' / ' + n;
}

function lbClose() {
  var el = document.getElementById('lightbox');
  if (el) el.classList.remove('is-open');
  document.body.style.overflow = '';
}

/* 首页精选：前 4 个项目 */
function renderHomePicks(containerId) {
  var box = document.getElementById(containerId);
  if (!box) return;
  var list = PROJECTS.slice(0, 4);
  box.innerHTML = list.map(function (p, i) {
    return '' +
      '<a class="card reveal" data-delay="' + (i % 2) + '" href="project' + pageSuffix() + '.html?id=' + p.id + '">' +
        '<div class="card-media">' +
          '<img src="' + p.cover + '" alt="' + L(p, 'name') + '" loading="lazy" width="1600" height="900">' +
        '</div>' +
        '<div class="card-body">' +
          '<h3>' + L(p, 'name') + '</h3>' +
          '<span class="card-meta">' + L(p, 'loc') + '</span>' +
        '</div>' +
      '</a>';
  }).join("");
  if (window.observeReveals) window.observeReveals();
}
