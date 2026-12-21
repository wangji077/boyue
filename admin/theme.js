/* 博粤美装 · 后台界面装饰脚本
 * 只做：设置默认视图、补充少量视觉属性（图标字、封面图、分类信息）。
 * 不改动 CMS 的 React 节点结构，避免影响编辑、发布等功能。
 */
(function () {
  var docEl = document.documentElement;
  docEl.classList.add('byu-admin');

  /* 标记当前视口，方便样式与脚本按 PC / 手机分别微调 */
  function syncView() {
    docEl.setAttribute('data-byu-view', window.innerWidth <= 899 ? 'mobile' : 'desktop');
  }
  syncView();
  window.addEventListener('resize', syncView, { passive: true });

  /* 首次进入默认使用「网格卡片」视图，能直接看到作品封面；用户手动切换后会记住自己的选择 */
  try {
    var viewKey = 'decap-cms.entries.viewStyle';
    if (!window.localStorage.getItem(viewKey)) {
      window.localStorage.setItem(viewKey, 'VIEW_STYLE_GRID');
    }
  } catch (err) {}

  var CAT_LABEL = {
    villa: '别墅大宅',
    apartment: '住宅空间',
    commercial: '商业空间',
    hotel: '酒店民宿'
  };

  var SIDEBAR_DOT = {
    projects: '作',
    materials: '优',
    home: '家',
    doors: '甄'
  };

  var projectCache = {};
  var pendingFetch = {};

  function loadProject(slug) {
    if (projectCache[slug]) return Promise.resolve(projectCache[slug]);
    if (pendingFetch[slug]) return pendingFetch[slug];
    var url = 'assets/data/projects/' + encodeURIComponent(slug) + '.json';
    if (window.location.pathname.indexOf('/admin') >= 0) url = '../' + url;
    pendingFetch[slug] = fetch(url, { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        projectCache[slug] = data || {};
        delete pendingFetch[slug];
        return projectCache[slug];
      })
      .catch(function () {
        projectCache[slug] = {};
        delete pendingFetch[slug];
        return {};
      });
    return pendingFetch[slug];
  }

  function collectionOf(href) {
    var m = String(href || '').match(/#\/collections\/([^/?#]+)/);
    return m ? m[1] : '';
  }

  function entrySlug(href) {
    var m = String(href || '').match(/#\/collections\/[^/]+\/(?:entries|entry)\/([^/?#]+)/);
    if (!m) return '';
    try { return decodeURIComponent(m[1]); } catch (err) { return m[1]; }
  }

  var lastActiveHref = '';

  function decorateSidebar() {
    var links = document.querySelectorAll('a[class*="SidebarNavLink"]');
    links.forEach(function (a) {
      if (a.getAttribute('data-byu-dot')) return;
      var name = collectionOf(a.getAttribute('href'));
      a.setAttribute('data-byu-dot', SIDEBAR_DOT[name] || '·');
    });

    /* 手机上栏目条横向滚动，切换栏目后把当前栏目移到可视区域 */
    if (window.innerWidth <= 899) {
      var active = document.querySelector('a[class*="SidebarNavLink"].sidebar-active');
      var href = active ? active.getAttribute('href') : '';
      if (active && href && href !== lastActiveHref) {
        lastActiveHref = href;
        var list = active.parentElement;
        if (list && list.scrollWidth > list.clientWidth) {
          var target = active.offsetLeft - (list.clientWidth - active.offsetWidth) / 2;
          list.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
        }
      }
    }
  }

  function decorateCards() {
    var links = document.querySelectorAll('a[class*="GridCardLink"], a[class*="ListCardLink"]');
    links.forEach(function (a) {
      var href = a.getAttribute('href');
      var col = collectionOf(href);
      var slug = entrySlug(href);
      if (!slug) return;

      if (col === 'projects') {
        if (a.getAttribute('data-byu-cover')) return;
        a.setAttribute('data-byu-cover', 'pending');
        loadProject(slug).then(function (data) {
          if (!a.isConnected) return;
          var cover = data && data.cover ? String(data.cover).replace(/^\/+/, '') : '';
          if (cover) {
            /* CSS 自定义属性里的相对地址会按样式表位置解析，这里统一转成完整地址 */
            var coverUrl = /^https?:\/\//i.test(cover)
              ? cover
              : window.location.origin + '/' + cover;
            a.style.setProperty('--byu-cover', 'url("' + coverUrl + '")');
          }
          var meta = [];
          var catText = CAT_LABEL[data && data.cat] || '';
          var locText = data && data.loc ? String(data.loc) : '';
          if (locText) meta.push(locText);
          else if (catText) meta.push(catText);
          var body = a.querySelector('[class*="CardBody"]');
          if (body) body.setAttribute('data-byu-meta', meta.join(' · '));
          a.setAttribute('data-byu-cover', cover ? '1' : '0');
          a.setAttribute('data-byu-has-cover', cover ? '1' : '0');
        });
        return;
      }

      /* 文件集合（博粤优选 / 博粤家 / 博粤甄选）：卡片本身没有封面，补充标识 */
      if (!a.hasAttribute('data-byu-file')) {
        a.setAttribute('data-byu-file', '1');
        var body2 = a.querySelector('[class*="CardBody"]');
        if (body2) body2.setAttribute('data-byu-meta', '');
      }
    });
  }

  var scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    window.requestAnimationFrame(function () {
      scheduled = false;
      try {
        decorateSidebar();
        decorateCards();
      } catch (err) {}
    });
  }

  function start() {
    schedule();
    if (!('MutationObserver' in window)) return;
    var mo = new MutationObserver(schedule);
    mo.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
