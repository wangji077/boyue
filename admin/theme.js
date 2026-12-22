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

  /* 文件集合（官网三个单页栏目）对应的数据文件；后台列表页会把每个文件里的分类展开成卡片 */
  var FILE_COLLECTIONS = {
    materials: [
      { file: 'materials.json', label: '硬装选材' }
    ],
    home: [
      { file: 'cabinet.json', label: '全屋定制柜' },
      { file: 'fabric.json', label: '布艺窗帘' },
      { file: 'lighting.json', label: '灯具饰品' }
    ],
    doors: [
      { file: 'doors.json', label: '门窗与浴室隔断' }
    ]
  };

  var catalogCache = {};
  var catalogPending = {};
  var TARGET_KEY = 'byuTargetGroup';
  var NEW_GROUP_KEY = 'byuNewGroup';

  /* 从编辑页返回列表页时清掉分类数据缓存，保证刚新建 / 改过的分类立即出现在卡片里 */
  window.addEventListener('hashchange', function () {
    var col = listCollection();
    if (col && FILE_COLLECTIONS[col]) {
      catalogCache = {};
      catalogPending = {};
    }
  });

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

  function dataUrl(rel) {
    return siteAbs(rel);
  }

  function siteAbs(rel) {
    return window.location.origin + '/' + String(rel || '').replace(/^\.?\/+/, '');
  }

  function loadCatalog(file) {
    if (catalogCache[file]) return Promise.resolve(catalogCache[file]);
    if (catalogPending[file]) return catalogPending[file];
    catalogPending[file] = fetch(dataUrl('assets/data/' + file), { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        catalogCache[file] = data || {};
        delete catalogPending[file];
        return catalogCache[file];
      })
      .catch(function () {
        catalogCache[file] = {};
        delete catalogPending[file];
        return {};
      });
    return catalogPending[file];
  }

  function isDirectRef(raw) {
    return /^(https?:)?\/\//i.test(raw) || /^\/?assets\//i.test(raw) || /\.(jpe?g|png|webp|gif|avif)(\?.*)?$/i.test(raw);
  }

  function padPage(n) {
    var num = parseInt(n, 10);
    if (isNaN(num)) return '';
    return num > 99 ? String(num) : ('0' + num).slice(-2);
  }

  /* 分类封面：与 preview.js 的 pageThumb 规则一致 */
  function pageThumbUrl(ref, fallbackDir) {
    var raw = String(ref || '').trim();
    if (!raw) return '';
    if (isDirectRef(raw)) {
      if (/^(https?:|data:|blob:)/i.test(raw)) return raw;
      return siteAbs(raw);
    }
    var folder = fallbackDir || '';
    var num = raw;
    var match = raw.match(/^(.*)\/(\d+)$/);
    if (match) {
      folder = match[1];
      num = match[2];
    } else if (!/^\d+$/.test(raw)) {
      return '';
    }
    var padded = padPage(num);
    if (!padded || !folder) return '';
    return siteAbs('assets/img/catalog/' + folder + '/cat-' + padded + 't.webp');
  }

  function groupThumb(group, album) {
    var uploads = Array.isArray(group && group.new_images) ? group.new_images : [];
    for (var i = 0; i < uploads.length; i++) {
      var img = uploads[i] && (uploads[i].image || (typeof uploads[i] === 'string' ? uploads[i] : ''));
      if (img) return pageThumbUrl(img, album && album.dir);
    }
    var lines = String((group && group.pages_text) || '')
      .split(/[\n,，]+/)
      .map(function (s) { return s.trim(); })
      .filter(Boolean);
    for (var j = 0; j < lines.length; j++) {
      var url = pageThumbUrl(lines[j], album && album.dir);
      if (url) return url;
    }
    return '';
  }

  function countPages(group) {
    var lines = String((group && group.pages_text) || '')
      .split(/[\n,，]+/)
      .map(function (s) { return s.trim(); })
      .filter(Boolean);
    var uploads = Array.isArray(group && group.new_images) ? group.new_images : [];
    return lines.length + uploads.length;
  }

  function listCollection() {
    var m = String(window.location.hash || '').match(/^#\/collections\/([^/?#]+)\/?(\?|$)/);
    return m ? m[1] : '';
  }

  function editTarget() {
    var m = String(window.location.hash || '').match(/^#\/collections\/([^/?#]+)\/entries\/([^/?#]+)/);
    return m ? { col: m[1], file: m[2] } : null;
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
      if (a.classList.contains('byu-group-link')) return;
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

  /* 把文件集合里的每个小分类展开成一张卡片（视觉与「全案作品」卡片一致），
   * 点击后直接进入该文件的编辑页并定位到对应分类。 */
  function decorateGroupCards() {
    var col = listCollection();
    var specs = FILE_COLLECTIONS[col];
    if (!specs) return;
    var grid = document.querySelector('ul[class*="CardsGrid"]');
    if (!grid) return;
    var isGrid = !!grid.querySelector('[class*="GridCard"]');
    var isList = !!grid.querySelector('[class*="ListCard"]');
    if (!isGrid && !isList) return;

    var links = Array.prototype.slice.call(grid.querySelectorAll('a[class*="GridCardLink"], a[class*="ListCardLink"]'));
    var editHrefs = {};
    links.forEach(function (a) {
      var h2 = a.querySelector('h2');
      var title = h2 ? String(h2.textContent || '').trim() : '';
      var spec = null;
      for (var s = 0; s < specs.length; s++) {
        if (specs[s].label === title || specs[s].file.replace(/\.json$/, '') === title) {
          spec = specs[s];
          break;
        }
      }
      if (!spec) return;
      var cleanFile = spec.file.replace(/[^a-z0-9_-]/gi, '');
      if (grid.querySelector('[data-byu-group-file="' + cleanFile + '"]')) return;

      var editHref = a.getAttribute('href');
      if (!editHref) return;
      editHrefs[spec.file] = editHref;
      a.setAttribute('data-byu-page-settings', '1');

      loadCatalog(spec.file).then(function (album) {
        if (!grid.isConnected || !editHref) return;
        if (grid.querySelector('[data-byu-group-file="' + cleanFile + '"]')) return;
        var groups = Array.isArray(album && album.groups) ? album.groups : [];
        if (!groups.length) return;

        /* 先清掉同文件旧卡片，避免重渲染后重复追加 */
        Array.prototype.slice.call(grid.querySelectorAll('[data-byu-group-file="' + cleanFile + '"]'))
          .forEach(function (el) { el.remove(); });

        var frag = document.createDocumentFragment();
        groups.forEach(function (group) {
          var zh = group.zh || group.en || group.id || '未命名分类';
          var count = countPages(group);
          var thumb = groupThumb(group, album);
          var meta = (spec.label ? spec.label + ' · ' : '') + count + ' 张';

          var li = document.createElement('li');
          li.className = isGrid ? 'byu-group-card GridCard' : 'byu-group-card ListCard';
          li.setAttribute('data-byu-group-card', '1');
          li.setAttribute('data-byu-group-file', cleanFile);

          var link = document.createElement('a');
          link.className = isGrid ? 'byu-group-link GridCardLink' : 'byu-group-link ListCardLink';
          link.setAttribute('href', editHref);
          if (thumb) {
            link.setAttribute('data-byu-has-cover', '1');
            link.style.setProperty('--byu-cover', 'url("' + thumb + '")');
          }
          link.setAttribute('data-byu-meta', meta);

          var body = document.createElement('div');
          body.className = isGrid ? 'byu-group-body CardBody' : 'byu-group-body ListCardBody';
          body.setAttribute('data-byu-meta', meta);
          var heading = document.createElement('div');
          heading.className = isGrid ? 'byu-group-heading CardHeading' : 'byu-group-heading';
          var h = document.createElement('h2');
          h.textContent = zh;
          if (!isGrid) h.className = 'ListCardTitle';
          heading.appendChild(h);
          body.appendChild(heading);
          if (!isGrid) {
            var metaSpan = document.createElement('span');
            metaSpan.className = 'byu-group-list-meta';
            metaSpan.textContent = meta;
            body.appendChild(metaSpan);
          }
          link.appendChild(body);

          link.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            try {
              sessionStorage.setItem(TARGET_KEY, JSON.stringify({
                col: col,
                file: spec.file,
                zh: group.zh || '',
                id: group.id || ''
              }));
            } catch (err) {}
            window.location.hash = String(editHref).replace(/^.*#/, '#');
          });

          li.appendChild(link);
          frag.appendChild(li);
        });
        grid.appendChild(frag);
      });
    });

    /* 「新建分类」入口：每个文件一个按钮，点后进入该文件的编辑页并自动新增一个分类 */
    var bar = grid.parentNode ? grid.parentNode.querySelector('.byu-new-groups') : null;
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'byu-new-groups';
      if (grid.parentNode) grid.parentNode.insertBefore(bar, grid);
    }
    if (bar && !bar.getAttribute('data-byu-for')) {
      specs.forEach(function (spec) {
        var href = editHrefs[spec.file];
        if (!href) return;
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'byu-new-group-btn';
        btn.textContent = '＋ 新建分类 · ' + spec.label;
        btn.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          try {
            sessionStorage.setItem(NEW_GROUP_KEY, JSON.stringify({ col: col, file: spec.file }));
          } catch (err) {}
          window.location.hash = String(href).replace(/^.*#/, '#');
        });
        bar.appendChild(btn);
      });
      bar.setAttribute('data-byu-for', col);
    }
  }

  /* 从分类卡片进入编辑页后，自动展开并滚动到对应分类，短暂高亮提示 */
  function focusTargetGroup() {
    var target = editTarget();
    if (!target) return;

    /* 从「＋ 新建分类」按钮进来：自动点一次「新增分类列表」，并定位到刚加出来的空分类 */
    var pendingNew = null;
    try { pendingNew = JSON.parse(sessionStorage.getItem(NEW_GROUP_KEY) || 'null'); } catch (err) {}
    if (pendingNew && pendingNew.col === target.col &&
        String(pendingNew.file || '').replace(/\.json$/i, '') === String(target.file || '').replace(/\.json$/i, '')) {
      var addBtns = Array.prototype.slice.call(document.querySelectorAll('button[class*="AddButton"]'));
      var addBtn = null;
      for (var a = 0; a < addBtns.length; a++) {
        if (String(addBtns[a].innerText || '').trim().indexOf('新增分类列表') === 0) { addBtn = addBtns[a]; break; }
      }
      if (addBtn) {
        addBtn.click();
        try { sessionStorage.removeItem(NEW_GROUP_KEY); } catch (err) {}
        setTimeout(function () {
          var fresh = document.querySelectorAll('[class*="ListItem-listControlItem"]');
          var last = fresh[fresh.length - 1];
          if (!last) return;
          last.classList.add('byu-group-focus');
          last.scrollIntoView({ block: 'start', behavior: 'smooth' });
          setTimeout(function () { last.classList.remove('byu-group-focus'); }, 3000);
        }, 500);
      }
      return;
    }

    var raw = null;
    try { raw = JSON.parse(sessionStorage.getItem(TARGET_KEY) || 'null'); } catch (err) {}
    if (!raw || raw.col !== target.col ||
        String(raw.file || '').replace(/\.json$/i, '') !== String(target.file || '').replace(/\.json$/i, '')) return;

    var items = Array.prototype.slice.call(document.querySelectorAll('[class*="ListItem-listControlItem"]'));
    var found = null;
    for (var i = 0; i < items.length; i++) {
      var label = items[i].querySelector('[class*="NestedObjectLabel"]');
      var txt = label ? String(label.textContent || '').trim() : '';
      if (raw.zh && txt === raw.zh) { found = items[i]; break; }
    }
    if (!found) return;

    if (!found.querySelector('input')) {
      var btn = found.querySelector('button[class*="TopBarButton"]');
      if (btn) btn.click();
    }
    found.classList.add('byu-group-focus');
    found.scrollIntoView({ block: 'start', behavior: 'smooth' });
    try { sessionStorage.removeItem(TARGET_KEY); } catch (err) {}
    setTimeout(function () { found.classList.remove('byu-group-focus'); }, 2600);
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
        decorateGroupCards();
        focusTargetGroup();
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
