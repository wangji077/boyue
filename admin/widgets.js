/* 博粤美装 · 后台自定义控件
 * batch_gallery：全案作品的「作品图片」字段。
 * 支持一次选中多张本机图片，逐张上传后自动加入列表，并可逐张填写中英文说明、调整顺序、删除。
 * 上传走 Decap 自带的媒体上传通道（onPersistMedia），因此图片仍然落在 media_folder（assets/img/uploads）里，
 * 数据格式与原来的 list 字段完全一致：[{ src, cap, cap_en }]。
 */
(function () {
  if (!window.CMS || !window.createClass || !window.h) return;

  var h = window.h;
  var createClass = window.createClass;
  var seq = 0;

  function toJS(value) {
    if (!value) return value;
    return typeof value.toJS === 'function' ? value.toJS() : value;
  }

  function newKey() {
    seq += 1;
    return 'g' + seq + '-' + Math.floor(Math.random() * 1e6);
  }

  /* 兼容老数据：数组里可能是对象，也可能只有一条字符串路径 */
  function normalize(value) {
    var arr = toJS(value);
    if (!Array.isArray(arr)) return [];
    return arr.map(function (item) {
      if (!item) return { _k: newKey(), src: '', cap: '', cap_en: '' };
      if (typeof item === 'string') return { _k: newKey(), src: item, cap: '', cap_en: '' };
      return {
        _k: newKey(),
        src: item.src || '',
        cap: item.cap || '',
        cap_en: item.cap_en || ''
      };
    });
  }

  /* 只比较真正要写进文件的内容，忽略内部用的 _k */
  function sig(items) {
    return JSON.stringify(items.map(function (item) {
      return [item.src || '', item.cap || '', item.cap_en || ''];
    }));
  }

  /* 从上传返回值里取仓库内的图片路径。
   * 新建条目走草稿分支：{ type: 'ADD_DRAFT_ENTRY_MEDIA_FILE', payload: { path, ... } }
   * 已保存条目走持久化分支：{ type: 'MEDIA_PERSIST_SUCCESS', payload: { file: { path, ... } } } */
  function extractPath(res) {
    if (!res) return '';
    var payload = res.payload || res;
    if (payload && typeof payload.path === 'string' && payload.path) return payload.path;
    if (payload && payload.file && typeof payload.file.path === 'string') return payload.file.path;
    if (res.file && typeof res.file.path === 'string') return res.file.path;
    return '';
  }

  function thumbUrl(props, src) {
    if (!src) return '';
    if (/^(https?:|data:|blob:)/i.test(src)) return src;
    try {
      if (props.getAsset) {
        var asset = props.getAsset(src);
        var url = asset && (typeof asset === 'string' ? asset : (asset.url || (typeof asset.toString === 'function' ? asset.toString() : '')));
        if (url && !/^\[object/i.test(url)) return url;
      }
    } catch (err) {}
    var clean = String(src).replace(/^\/+/, '');
    try {
      return new URL('../' + clean, window.location.href).href;
    } catch (err) {
      return '../' + clean;
    }
  }

  var BatchGallery = createClass({
    getInitialState: function () {
      var items = normalize(this.props.value);
      this._lastEmitted = sig(items);
      return {
        items: items,
        busy: false,
        total: 0,
        done: 0,
        current: '',
        errors: []
      };
    },

    componentWillReceiveProps: function (nextProps) {
      /* 上传过程中列表由本控件自己维护，不跟随外部值抖动 */
      if (this.state.busy) return;
      var incoming = normalize(nextProps.value);
      var key = sig(incoming);
      if (key === this._lastEmitted) return;
      if (key === sig(this.state.items)) return;
      this._lastEmitted = key;
      this.setState({ items: incoming });
    },

    /* 把普通数组还原成 Decap 需要的 Immutable List<Map>：
     * 后台没有暴露 Immutable 全局对象，这里直接借用 props 里自带的 List / Map 构造器。 */
    buildValue: function (items) {
      var props = this.props;
      var fields = props.collection && props.collection.get && props.collection.get('fields');
      var ListCtor = null;
      var MapCtor = null;
      try {
        if (props.value && typeof props.value.push === 'function' && typeof props.value.toArray === 'function') {
          ListCtor = props.value.constructor;
        }
        if (!ListCtor && fields && typeof fields.push === 'function' && typeof fields.toArray === 'function') {
          ListCtor = fields.constructor;
        }
        if (props.field && typeof props.field.set === 'function' && typeof props.field.get === 'function') {
          MapCtor = props.field.constructor;
        }
        if (!MapCtor && props.entry && typeof props.entry.set === 'function') {
          MapCtor = props.entry.constructor;
        }
      } catch (err) {}

      if (!ListCtor || !MapCtor) return null;
      try {
        return ListCtor(items.map(function (item) {
          return MapCtor({ src: item.src || '', cap: item.cap || '', cap_en: item.cap_en || '' });
        }));
      } catch (err) {
        return null;
      }
    },

    emit: function (items) {
      var list = items || this.state.items;
      this._lastEmitted = sig(list);
      var value = null;
      try {
        value = this.buildValue(list);
      } catch (err) {
        value = null;
      }
      if (!value) {
        console.error('[batch_gallery] 无法写入作品图片列表');
        return;
      }
      this.props.onChange(value);
    },

    setItem: function (index, patch) {
      var items = this.state.items.slice();
      if (!items[index]) return;
      items[index] = Object.assign({}, items[index], patch);
      this.setState({ items: items });
      this.emit(items);
    },

    removeItem: function (index) {
      var items = this.state.items.slice();
      items.splice(index, 1);
      this.setState({ items: items });
      this.emit(items);
    },

    moveItem: function (index, delta) {
      var items = this.state.items.slice();
      var target = index + delta;
      if (target < 0 || target >= items.length) return;
      var tmp = items[target];
      items[target] = items[index];
      items[index] = tmp;
      this.setState({ items: items });
      this.emit(items);
    },

    handlePick: function (e) {
      var input = e.currentTarget;
      var picked = Array.prototype.slice.call(input.files || []);
      /* 清空 value，下一次选同一张图也能触发 change */
      input.value = '';
      this.upload(picked);
    },

    upload: function (picked) {
      var self = this;
      var props = this.props;

      if (!picked || !picked.length) return;
      if (this.state.busy) return;

      if (typeof props.onPersistMedia !== 'function') {
        this.setState({ errors: ['当前后台版本不支持批量上传，请刷新页面后重试。'] });
        return;
      }

      var files = picked.filter(function (file) {
        return !file.type || /^image\//i.test(file.type);
      });
      if (!files.length) {
        this.setState({ errors: ['请选择图片文件（JPG / PNG / WebP）'] });
        return;
      }
      var skipped = picked.length - files.length;

      this.setState({
        busy: true,
        total: files.length,
        done: 0,
        current: files[0].name,
        errors: skipped ? ['已跳过 ' + skipped + ' 个非图片文件'] : []
      });

      var items = this.state.items.slice();
      var errors = skipped ? ['已跳过 ' + skipped + ' 个非图片文件'] : [];
      var index = 0;

      function next() {
        if (index >= files.length) {
          self.setState({ busy: false, current: '', done: files.length });
          self.emit(items);
          return;
        }
        var file = files[index];
        self.setState({ current: file.name });

        Promise.resolve()
          .then(function () {
            return props.onPersistMedia(file, { privateUpload: false, field: props.field });
          })
          .then(function (res) {
            var path = extractPath(res);
            if (!path) throw new Error('没有拿到图片地址');
            items = items.concat([{ _k: newKey(), src: path, cap: '', cap_en: '' }]);
            index += 1;
            self.setState({ items: items, done: index });
            self.emit(items);
            next();
          })
          .catch(function (err) {
            var msg = err && err.message ? err.message : String(err);
            errors = errors.concat([file.name + ' 上传失败：' + msg]);
            index += 1;
            self.setState({ done: index, errors: errors.slice() });
            next();
          });
      }

      next();
    },

    renderStatus: function () {
      var s = this.state;
      if (!s.busy) return null;
      var pct = Math.round((s.done / Math.max(1, s.total)) * 100);
      return h('div', { className: 'by-batch-progress' },
        h('span', { className: 'by-batch-progress-text' },
          '正在上传 ' + Math.min(s.done + 1, s.total) + ' / ' + s.total + (s.current ? ' · ' + s.current : '')
        ),
        h('span', { className: 'by-batch-progress-track' },
          h('span', { className: 'by-batch-progress-fill', style: { width: pct + '%' } })
        )
      );
    },

    renderItem: function (item, index, total) {
      var props = this.props;
      var busy = this.state.busy;
      var src = thumbUrl(props, item.src);
      return h('div', { className: 'by-batch-item', key: item._k },
        h('div', { className: 'by-batch-thumb' },
          src
            ? h('img', { src: src, alt: '', loading: 'lazy' })
            : h('span', { className: 'by-batch-thumb-empty' }, '无图')
        ),
        h('div', { className: 'by-batch-fields' },
          h('input', {
            className: 'by-batch-input',
            type: 'text',
            placeholder: '图片说明（中文，可留空）',
            value: item.cap || '',
            disabled: busy,
            onChange: function (e) { this.setItem(index, { cap: e.currentTarget.value }); }.bind(this)
          }),
          h('input', {
            className: 'by-batch-input',
            type: 'text',
            placeholder: '图片说明（英文，可留空）',
            value: item.cap_en || '',
            disabled: busy,
            onChange: function (e) { this.setItem(index, { cap_en: e.currentTarget.value }); }.bind(this)
          })
        ),
        h('div', { className: 'by-batch-tools' },
          h('button', {
            type: 'button',
            className: 'by-batch-tool',
            title: '上移',
            'aria-label': '上移',
            disabled: busy || index === 0,
            onClick: function () { this.moveItem(index, -1); }.bind(this)
          }, '↑'),
          h('button', {
            type: 'button',
            className: 'by-batch-tool',
            title: '下移',
            'aria-label': '下移',
            disabled: busy || index === total - 1,
            onClick: function () { this.moveItem(index, 1); }.bind(this)
          }, '↓'),
          h('button', {
            type: 'button',
            className: 'by-batch-tool by-batch-tool--danger',
            title: '删除这张图片',
            disabled: busy,
            onClick: function () { this.removeItem(index); }.bind(this)
          }, '删除')
        )
      );
    },

    render: function () {
      var self = this;
      var s = this.state;
      var items = s.items;
      var errors = s.errors || [];

      return h('div', { className: 'by-batch' },
        h('div', { className: 'by-batch-bar' },
          h('label', { className: 'by-batch-pick' + (s.busy ? ' is-busy' : '') },
            h('input', {
              type: 'file',
              className: 'by-batch-file',
              accept: 'image/*',
              multiple: true,
              disabled: s.busy,
              onChange: this.handlePick
            }),
            s.busy ? '上传中…' : '＋ 批量选择图片'
          ),
          h('span', { className: 'by-batch-count' },
            items.length ? ('共 ' + items.length + ' 张') : '还没有图片'
          )
        ),
        this.renderStatus(),
        h('div', { className: 'by-batch-tip' },
          '可以一次选中多张照片（建议 JPG / PNG），系统会按顺序逐张上传并自动加进下面的列表；上传完成后记得点右上角「发布」保存。'
        ),
        errors.length
          ? h('div', { className: 'by-batch-errors' },
              errors.map(function (msg, i) {
                return h('div', { className: 'by-batch-error', key: i }, msg);
              })
            )
          : null,
        items.length
          ? h('div', { className: 'by-batch-list' },
              items.map(function (item, index) {
                return self.renderItem(item, index, items.length);
              })
            )
          : h('div', { className: 'by-batch-empty' }, '还没有作品图片')
      );
    }
  });

  CMS.registerWidget('batch_gallery', BatchGallery, function () {
    return h('div', null, '作品图片');
  });

  /* ---------------------------------------------------------------
   * batch_image_list：博粤优选 / 博粤家 / 博粤甄选 分类里的「上传新图片」。
   * 输出结构与原来一致：[{ image: 'assets/img/uploads/xxx.jpg' }]，
   * build-data.js / 前台预览无需改动。
   * --------------------------------------------------------------- */
  function normalizeImages(value) {
    var arr = toJS(value);
    if (!Array.isArray(arr)) return [];
    return arr.map(function (item) {
      if (!item) return null;
      if (typeof item === 'string') return item ? { _k: newKey(), image: item } : null;
      var image = item.image || '';
      return image ? { _k: newKey(), image: image } : null;
    }).filter(Boolean);
  }

  function sigImages(items) {
    return JSON.stringify(items.map(function (item) { return item.image || ''; }));
  }

  var BatchImageList = createClass({
    getInitialState: function () {
      var items = normalizeImages(this.props.value);
      this._lastEmitted = sigImages(items);
      return { items: items, busy: false, total: 0, done: 0, current: '', errors: [] };
    },

    componentDidMount: function () {
      /* 旧版 list 控件留下的空图片项（{ image: '' }）会在草稿里占位置，
         打开编辑页时自动写回清理后的列表，避免显示「无图 / 未上传图片」空行。 */
      var raw = toJS(this.props.value);
      if (Array.isArray(raw) && raw.length !== this.state.items.length) {
        this.emit(this.state.items);
      }
    },

    componentWillReceiveProps: function (nextProps) {
      if (this.state.busy) return;
      var incoming = normalizeImages(nextProps.value);
      var key = sigImages(incoming);
      if (key === this._lastEmitted || key === sigImages(this.state.items)) return;
      this._lastEmitted = key;
      this.setState({ items: incoming });
    },

    buildValue: function (items) {
      var props = this.props;
      var fields = props.collection && props.collection.get && props.collection.get('fields');
      var ListCtor = null;
      var MapCtor = null;
      try {
        if (props.value && typeof props.value.push === 'function' && typeof props.value.toArray === 'function') {
          ListCtor = props.value.constructor;
        }
        if (!ListCtor && fields && typeof fields.push === 'function' && typeof fields.toArray === 'function') {
          ListCtor = fields.constructor;
        }
        if (props.field && typeof props.field.set === 'function' && typeof props.field.get === 'function') {
          MapCtor = props.field.constructor;
        }
        if (!MapCtor && props.entry && typeof props.entry.set === 'function') {
          MapCtor = props.entry.constructor;
        }
      } catch (err) {}
      if (!ListCtor || !MapCtor) return null;
      try {
        return ListCtor(items.map(function (item) { return MapCtor({ image: item.image || '' }); }));
      } catch (err) {
        return null;
      }
    },

    emit: function (items) {
      var list = items || this.state.items;
      this._lastEmitted = sigImages(list);
      var value = null;
      try { value = this.buildValue(list); } catch (err) { value = null; }
      if (!value) {
        console.error('[batch_image_list] 无法写入上传图片列表');
        return;
      }
      this.props.onChange(value);
    },

    removeItem: function (index) {
      var items = this.state.items.slice();
      items.splice(index, 1);
      this.setState({ items: items });
      this.emit(items);
    },

    moveItem: function (index, delta) {
      var items = this.state.items.slice();
      var target = index + delta;
      if (target < 0 || target >= items.length) return;
      var tmp = items[target];
      items[target] = items[index];
      items[index] = tmp;
      this.setState({ items: items });
      this.emit(items);
    },

    handlePick: function (e) {
      var input = e.currentTarget;
      var picked = Array.prototype.slice.call(input.files || []);
      input.value = '';
      this.upload(picked);
    },

    upload: function (picked) {
      var self = this;
      var props = this.props;
      if (!picked || !picked.length || this.state.busy) return;

      if (typeof props.onPersistMedia !== 'function') {
        this.setState({ errors: ['当前后台版本不支持批量上传，请刷新页面后重试。'] });
        return;
      }

      var files = picked.filter(function (file) { return !file.type || /^image\//i.test(file.type); });
      if (!files.length) {
        this.setState({ errors: ['请选择图片文件（JPG / PNG / WebP）'] });
        return;
      }
      var skipped = picked.length - files.length;
      var errors = skipped ? ['已跳过 ' + skipped + ' 个非图片文件'] : [];
      this.setState({
        busy: true, total: files.length, done: 0,
        current: files[0].name, errors: errors.slice()
      });

      var items = this.state.items.slice();
      var index = 0;

      function next() {
        if (index >= files.length) {
          self.setState({ busy: false, current: '', done: files.length });
          self.emit(items);
          return;
        }
        var file = files[index];
        self.setState({ current: file.name });
        Promise.resolve()
          .then(function () {
            return props.onPersistMedia(file, { privateUpload: false, field: props.field });
          })
          .then(function (res) {
            var path = extractPath(res);
            if (!path) throw new Error('没有拿到图片地址');
            items = items.concat([{ _k: newKey(), image: path }]);
            index += 1;
            self.setState({ items: items, done: index });
            self.emit(items);
            next();
          })
          .catch(function (err) {
            var msg = err && err.message ? err.message : String(err);
            errors = errors.concat([file.name + ' 上传失败：' + msg]);
            index += 1;
            self.setState({ done: index, errors: errors.slice() });
            next();
          });
      }
      next();
    },

    renderStatus: function () {
      var s = this.state;
      if (!s.busy) return null;
      var pct = Math.round((s.done / Math.max(1, s.total)) * 100);
      return h('div', { className: 'by-batch-progress' },
        h('span', { className: 'by-batch-progress-text' },
          '正在上传 ' + Math.min(s.done + 1, s.total) + ' / ' + s.total + (s.current ? ' · ' + s.current : '')
        ),
        h('span', { className: 'by-batch-progress-track' },
          h('span', { className: 'by-batch-progress-fill', style: { width: pct + '%' } })
        )
      );
    },

    renderItem: function (item, index, total) {
      var src = thumbUrl(this.props, item.image);
      var busy = this.state.busy;
      return h('div', { className: 'by-batch-item', key: item._k },
        h('div', { className: 'by-batch-thumb' },
          src ? h('img', { src: src, alt: '', loading: 'lazy' }) : h('span', { className: 'by-batch-thumb-empty' }, '无图')
        ),
        h('div', { className: 'by-batch-fields' },
          h('span', { className: 'by-batch-image-path', title: item.image }, item.image || '未上传图片')
        ),
        h('div', { className: 'by-batch-tools' },
          h('button', {
            type: 'button', className: 'by-batch-tool', title: '上移', 'aria-label': '上移',
            disabled: busy || index === 0,
            onClick: function () { this.moveItem(index, -1); }.bind(this)
          }, '↑'),
          h('button', {
            type: 'button', className: 'by-batch-tool', title: '下移', 'aria-label': '下移',
            disabled: busy || index === total - 1,
            onClick: function () { this.moveItem(index, 1); }.bind(this)
          }, '↓'),
          h('button', {
            type: 'button', className: 'by-batch-tool by-batch-tool--danger', title: '删除这张图片',
            disabled: busy,
            onClick: function () { this.removeItem(index); }.bind(this)
          }, '删除')
        )
      );
    },

    render: function () {
      var self = this;
      var s = this.state;
      var errors = s.errors || [];
      return h('div', { className: 'by-batch' },
        h('div', { className: 'by-batch-bar' },
          h('label', { className: 'by-batch-pick' + (s.busy ? ' is-busy' : '') },
            h('input', {
              type: 'file', className: 'by-batch-file', accept: 'image/*',
              multiple: true, disabled: s.busy, onChange: this.handlePick
            }),
            s.busy ? '上传中…' : '＋ 批量选择图片'
          ),
          h('span', { className: 'by-batch-count' },
            s.items.length ? ('共 ' + s.items.length + ' 张') : '还没有新图片'
          )
        ),
        this.renderStatus(),
        h('div', { className: 'by-batch-tip' },
          '可以一次选中多张照片（建议 JPG / PNG），系统会按顺序逐张上传并自动加进下面的列表；上传完成后记得点右上角「发布」保存。'
        ),
        errors.length
          ? h('div', { className: 'by-batch-errors' },
              errors.map(function (msg, i) { return h('div', { className: 'by-batch-error', key: i }, msg); })
            )
          : null,
        s.items.length
          ? h('div', { className: 'by-batch-list' },
              s.items.map(function (item, index) { return self.renderItem(item, index, s.items.length); })
            )
          : h('div', { className: 'by-batch-empty' }, '还没有上传新图片')
      );
    }
  });

  CMS.registerWidget('batch_image_list', BatchImageList, function () {
    return h('div', null, '上传的新图片');
  });
})();
