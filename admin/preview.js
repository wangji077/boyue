(function () {
  if (!window.CMS || !window.createClass || !window.h) return;

  var h = window.h;
  var createClass = window.createClass;
  var SITE_BASE = new URL('../', window.location.href).href;

  var CATEGORY_LABELS = {
    villa: '别墅大宅',
    apartment: '住宅空间',
    commercial: '商业空间',
    hotel: '酒店民宿'
  };

  function toJS(value) {
    if (!value) return value;
    return typeof value.toJS === 'function' ? value.toJS() : value;
  }

  function entryData(props) {
    return toJS(props.entry.getIn(['data'])) || {};
  }

  function assetUrl(props, value) {
    if (!value) return '';
    try {
      var asset = props.getAsset(value);
      if (asset) return asset.toString();
    } catch (err) {}
    return value;
  }

  function siteUrl(path) {
    return new URL(String(path || '').replace(/^\/+/, ''), SITE_BASE).href;
  }

  function padPage(n) {
    var num = parseInt(n, 10);
    if (isNaN(num)) return '';
    return num > 99 ? String(num) : ('0' + num).slice(-2);
  }

  function isDirectRef(raw) {
    return /^(https?:)?\/\//i.test(raw) || /^\/?assets\//i.test(raw) || /\.(jpe?g|png|webp|gif|avif)(\?.*)?$/i.test(raw);
  }

  function resolveImage(props, value) {
    if (!value) return '';
    var raw = String(value).trim();
    if (!raw) return '';
    if (/^(https?:|data:|blob:)/i.test(raw)) return raw;
    var resolved = props ? assetUrl(props, raw) : raw;
    if (/^(https?:|data:|blob:)/i.test(resolved)) return resolved;
    var clean = String(resolved || raw).replace(/^\.?\/+/, '');
    if (clean.indexOf('assets/') !== 0) clean = 'assets/img/uploads/' + clean;
    return siteUrl(clean);
  }

  function pageThumb(ref, fallbackDir, props) {
    var raw = String(ref || '').trim();
    if (!raw) return '';
    if (isDirectRef(raw)) {
      return resolveImage(props, raw);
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
    if (!padded) return '';
    return siteUrl('assets/img/catalog/' + folder + '/cat-' + padded + 't.webp');
  }

  function handleImgError(e) {
    var img = e.currentTarget;
    if (!img || !img.src) return;
    if (/\.webp(\?.*)?$/i.test(img.src)) {
      img.src = img.src.replace(/\.webp(\?.*)?$/i, '.jpg$1');
    }
  }

  function parseLines(text) {
    return String(text || '')
      .split(/[\n,，]+/)
      .map(function (s) { return s.trim(); })
      .filter(Boolean);
  }

  function coverNode(src, className) {
    if (!src) {
      return h('div', { className: 'by-empty ' + (className || '') }, '暂未选择图片');
    }
    return h('img', {
      className: className || '',
      src: src,
      alt: '',
      onError: handleImgError
    });
  }

  var ProjectPreview = createClass({
    render: function () {
      var props = this.props;
      var data = entryData(props);
      var cover = resolveImage(props, data.cover);
      var gallery = Array.isArray(data.gallery) ? data.gallery : [];
      var category = CATEGORY_LABELS[data.cat] || '';
      var meta = [category, data.loc].filter(Boolean).join(' · ');

      return h('div', { className: 'by-preview' },
        h('div', { className: 'by-preview-label' }, '手机效果预览'),
        h('div', { className: 'by-phone' },
          h('div', { className: 'by-phone-top' },
            h('span', { className: 'by-time' }, '9:41'),
            h('span', { className: 'by-notch' }),
            h('span', { className: 'by-signal' }, '5G')
          ),
          h('div', { className: 'by-phone-head' },
            h('span', { className: 'by-avatar' }, '博'),
            h('div', { className: 'by-account' },
              h('strong', {}, '博粤美装智造'),
              h('span', {}, '全案作品')
            ),
            h('span', { className: 'by-follow' }, '关注')
          ),
          h('div', { className: 'by-cover' },
            coverNode(cover, 'by-cover-img')
          ),
          h('div', { className: 'by-content' },
            meta ? h('div', { className: 'by-meta' }, meta) : null,
            h('h1', { className: 'by-title' }, data.name || '未填写作品名称'),
            data.name_en ? h('p', { className: 'by-subtitle' }, data.name_en) : null,
            h('p', { className: 'by-desc' }, data.intro || '还没有填写中文简介'),
            data.intro_en ? h('p', { className: 'by-desc by-desc--en' }, data.intro_en) : null,
            data.vr ? h('div', { className: 'by-vr' }, '720° VR 全景') : null
          ),
          gallery.length ? h('div', { className: 'by-gallery' },
            gallery.map(function (item, index) {
              return h('div', { className: 'by-gallery-item', key: index },
                coverNode(resolveImage(props, item && item.src), 'by-gallery-img')
              );
            })
          ) : h('div', { className: 'by-empty by-empty--block' }, '还没有作品图片'),
          h('div', { className: 'by-phone-foot' },
            h('span', {}, '说点什么...'),
            h('span', {}, '收藏'),
            h('span', {}, '赞')
          )
        )
      );
    }
  });

  function catalogPreview(label) {
    return createClass({
      render: function () {
        var data = entryData(this.props);
        var groups = Array.isArray(data.groups) ? data.groups : [];
        var fallbackDir = data.dir || '';

        return h('div', { className: 'by-preview' },
          h('div', { className: 'by-preview-label' }, label + ' · 页面效果预览'),
          h('div', { className: 'by-browser' },
            h('div', { className: 'by-browser-bar' },
              h('span', { className: 'by-dots' },
                h('i', {}), h('i', {}), h('i', {})
              ),
              h('span', { className: 'by-url' }, 'boyum.vip')
            ),
            h('div', { className: 'by-browser-body' },
              h('div', { className: 'by-page-hero' },
                h('span', { className: 'by-page-kicker' }, 'BOYUE'),
                h('h1', {}, data.zh || '未填写页面标题'),
                data.en ? h('p', {}, data.en) : null,
                data.note_zh ? h('p', { className: 'by-page-note' }, data.note_zh) : null
              ),
              groups.length ? h('div', { className: 'by-sections' },
                groups.map(function (group, index) {
                  var pages = parseLines(group && group.pages_text);
                  var uploads = (Array.isArray(group && group.new_images) ? group.new_images : [])
                    .map(function (item) {
                      if (!item) return '';
                      return typeof item === 'string' ? item : (item.image || '');
                    })
                    .filter(Boolean);
                  var all = pages.concat(uploads);
                  return h('section', { className: 'by-section', key: index },
                    h('div', { className: 'by-section-head' },
                      h('h2', {}, (group && group.zh) || '未命名分类'),
                      h('span', {}, all.length + ' 张')
                    ),
                    all.length ? h('div', { className: 'by-catalog-grid' },
                      all.map(function (ref, i) {
                        var src = pageThumb(ref, fallbackDir, this.props);
                        return h('div', { className: 'by-catalog-item', key: i, title: String(typeof ref === 'string' ? ref : '') },
                          src ? h('img', { src: src, alt: '', loading: 'lazy', onError: handleImgError }) : h('div', { className: 'by-empty' }, String(ref))
                        );
                      }, this)
                    ) : h('div', { className: 'by-empty by-empty--block' }, '这个分类还没有图片')
                  );
                }, this)
              ) : h('div', { className: 'by-empty by-empty--block' }, '还没有分类')
            )
          )
        );
      }
    });
  }

  /* 首页轮播预览：手机竖图 + 电脑横图两排，按后台顺序显示 */
  var HeroPreview = createClass({
    render: function () {
      var props = this.props;
      var data = entryData(props);
      var slides = Array.isArray(data.slides) ? data.slides : [];

      /* 一列海报：kind = mobile（竖图 3:4）| pc（横图 16:9） */
      function grid(kind) {
        return h('div', { className: 'by-catalog-grid' + (kind === 'pc' ? ' by-hero-grid--pc' : '') },
          slides.map(function (s, i) {
            var path = kind === 'pc'
              ? ((s && s.image_pc) || (s && s.image_mobile) || '')
              : ((s && s.image_mobile) || '');
            var src = resolveImage(props, path);
            var title = (s && s.alt_zh) || '';
            var label = (kind === 'pc' ? '电脑 ' : '手机 ') + (i + 1) + (title ? ' · ' + title : '');
            return h('div', {
              className: 'by-catalog-item' + (kind === 'pc' ? ' by-hero-item--pc' : ''),
              key: i,
              title: label
            },
              src ? h('img', { src: src, alt: '', loading: 'lazy', onError: handleImgError })
                  : h('div', { className: 'by-empty' }, '未上传图片')
            );
          })
        );
      }

      return h('div', { className: 'by-preview' },
        h('div', { className: 'by-preview-label' }, '首页轮播 · 页面效果预览'),
        h('div', { className: 'by-browser' },
          h('div', { className: 'by-browser-bar' },
            h('span', { className: 'by-dots' }, h('i', {}), h('i', {}), h('i', {})),
            h('span', { className: 'by-url' }, 'boyum.vip')
          ),
          h('div', { className: 'by-browser-body' },
            h('div', { className: 'by-page-hero' },
              h('span', { className: 'by-page-kicker' }, 'BOYUE'),
              h('h1', {}, '首页轮播'),
              h('p', { className: 'by-page-note' },
                '每 ' + (data.interval || 2) + ' 秒切换；手机竖屏用竖图，电脑横屏用横图（未传横图时自动用竖图）')
            ),
            slides.length
              ? h('div', { className: 'by-sections' },
                  h('section', { className: 'by-section' },
                    h('div', { className: 'by-section-head' },
                      h('h2', {}, '手机竖图'),
                      h('span', {}, slides.length + ' 张 · 竖版 3:4')
                    ),
                    grid('mobile')
                  ),
                  h('section', { className: 'by-section' },
                    h('div', { className: 'by-section-head' },
                      h('h2', {}, '电脑横图'),
                      h('span', {}, slides.length + ' 张 · 横版 16:9')
                    ),
                    grid('pc')
                  )
                )
              : h('div', { className: 'by-empty by-empty--block' }, '还没有轮播图片，点右侧“+”添加')
          )
        )
      );
    }
  });

  CMS.registerPreviewStyle('preview.css?v=1797833912');
  CMS.registerPreviewTemplate('hero', HeroPreview);
  CMS.registerPreviewTemplate('projects', ProjectPreview);
  CMS.registerPreviewTemplate('materials', catalogPreview('博粤优选'));
  CMS.registerPreviewTemplate('cabinet', catalogPreview('博粤家 · 全屋定制柜'));
  CMS.registerPreviewTemplate('fabric', catalogPreview('博粤家 · 布艺窗帘'));
  CMS.registerPreviewTemplate('lighting', catalogPreview('博粤家 · 灯具饰品'));
  CMS.registerPreviewTemplate('doors', catalogPreview('博粤甄选'));
})();
