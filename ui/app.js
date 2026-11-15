/* TutStudio 编辑器前端逻辑 */
(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  var api = null;
  var TT = window.TutI18N;

  // ───────────────────────── 基础工具 ─────────────────────────
  function uid() {
    return 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function today() {
    var d = new Date();
    var p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function debounce(fn, wait) {
    var t = null;
    return function () {
      var args = arguments, self = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(self, args); }, wait);
    };
  }
  function textOf(html) {
    var d = document.createElement('div');
    d.innerHTML = html || '';
    return (d.textContent || '').replace(/\s+/g, ' ').trim();
  }

  // ───────────────────────── 与 Python 通信 ─────────────────────────
  // pywebview 先注入空的 api 对象、随后才往上挂方法，所以调用前要等方法就绪。
  function callApi(name) {
    var args = Array.prototype.slice.call(arguments, 1);
    return new Promise(function (resolve, reject) {
      var tries = 0;
      (function tick() {
        var a = window.pywebview && window.pywebview.api;
        if (a && typeof a[name] === 'function') {
          try { Promise.resolve(a[name].apply(a, args)).then(resolve, reject); } catch (e) { reject(e); }
          return;
        }
        if (++tries > 80) { reject(new Error(TT.t('err.backend', { name: name }))); return; }
        setTimeout(tick, 100);
      })();
    });
  }

  // ───────────────────────── 错误上报 ─────────────────────────
  function reportFatal(msg) {
    window.__bootErr = String(msg);
    var bar = $('#fatalBar');
    if (bar) {
      bar.hidden = false;
      bar.textContent = TT.t('err.title') + msg;
    }
    if (api && api.log_error) {
      try { api.log_error(String(msg)); } catch (e) {}
    }
  }
  window.onerror = function (msg, src, line, col) {
    reportFatal(msg + ' @' + (src || '').split('/').pop() + ':' + line + ':' + col);
  };
  window.addEventListener('unhandledrejection', function (e) {
    reportFatal('Promise: ' + (e.reason && e.reason.message ? e.reason.message : e.reason));
  });

  // ───────────────────────── 状态 ─────────────────────────
  var state = {
    doc: null,
    selected: null,
    dirty: false,
    path: null,
    mode: 'edit'
  };

  function blankNode(type) {
    return { id: uid(), type: type || 'step', title: '', html: '', images: [], tip: { kind: '', text: '' } };
  }
  function newDoc() {
    return {
      v: 1, title: '', subtitle: '', author: '', version: '1.0',
      date: today(), cover: '', nodes: [blankNode('step')]
    };
  }
  function normalize(raw) {
    var d = Object.assign(
      { v: 1, title: '', subtitle: '', author: '', version: '', date: today(), cover: '', nodes: [] },
      raw || {}
    );
    if (!Array.isArray(d.nodes)) d.nodes = [];
    d.nodes = d.nodes.map(function (n) {
      if (typeof n === 'string') n = { title: n, html: '' };
      var o = Object.assign({ id: uid(), type: 'step', title: '', html: '', images: [], tip: { kind: '', text: '' } }, n || {});
      if (o.type !== 'section') o.type = 'step';
      if (!o.id) o.id = uid();
      if (!Array.isArray(o.images)) o.images = [];
      if (!o.tip || typeof o.tip !== 'object') o.tip = { kind: '', text: '' };
      return o;
    });
    return d;
  }
  function currentNode() {
    if (!state.doc || !state.doc.nodes.length) return null;
    for (var i = 0; i < state.doc.nodes.length; i++) {
      if (state.doc.nodes[i].id === state.selected) return state.doc.nodes[i];
    }
    // 选中项失效时自动落回第一个，避免出现"无选中"的中间态
    state.selected = state.doc.nodes[0].id;
    return state.doc.nodes[0];
  }
  function nodeIndex(id) {
    for (var i = 0; i < state.doc.nodes.length; i++) if (state.doc.nodes[i].id === id) return i;
    return -1;
  }

  // ───────────────────────── 脏标记 / 自动保存 ─────────────────────────
  var autosaveTimer = null;
  function markDirty() {
    if (!state.dirty) {
      state.dirty = true;
      $('#dirtyDot').hidden = false;
    }
    updateStatus();
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(function () {
      if (api && state.doc) {
        try { api.autosave(JSON.stringify(state.doc)); } catch (e) {}
      }
    }, 2500);
  }
  function markClean() {
    state.dirty = false;
    $('#dirtyDot').hidden = true;
    updateStatus();
  }

  // ───────────────────────── 渲染：大纲列表 ─────────────────────────
  var refreshListSoon = debounce(function () { renderList(); updateStats(); }, 220);

  function renderList() {
    var list = $('#nodeList');
    if (!state.doc) { list.innerHTML = ''; return; }
    var stepNo = 0, secNo = 0, html = [];
    state.doc.nodes.forEach(function (n) {
      var num, cls = 'node-item';
      if (n.type === 'section') { secNo++; num = '§' + secNo; cls += ' sec'; }
      else { stepNo++; num = String(stepNo).padStart(2, '0'); }
      if (n.id === state.selected) cls += ' on';
      var label = (n.title || '').trim() || (n.type === 'section' ? TT.t('node.untitledSection') : TT.t('node.untitled'));
      var sub = n.type === 'section' ? TT.t('node.sectionSub') : (textOf(n.html).slice(0, 28) || TT.t('node.noBody'));
      html.push(
        '<div class="' + cls + '" data-id="' + n.id + '" draggable="true">' +
        '<span class="node-handle">⠿</span>' +
        '<span class="node-num">' + num + '</span>' +
        '<div class="node-text"><div class="node-label">' + esc(label) + '</div>' +
        '<div class="node-sub">' + esc(sub) + '</div></div>' +
        '<button class="node-del" data-del="' + n.id + '" title="' + esc(TT.t('node.delete.tip')) + '">×</button>' +
        '</div>'
      );
    });
    list.innerHTML = html.join('');
    updateStats();
  }

  function updateStats() {
    if (!state.doc) return;
    var steps = 0, words = 0;
    state.doc.nodes.forEach(function (n) {
      if (n.type === 'step') steps++;
      words += textOf(n.html).replace(/\s/g, '').length + (n.title || '').trim().length;
    });
    $('#nodeCount').textContent = state.doc.nodes.length;
    $('#statText').textContent = TT.t('side.unit', { n: steps, w: words });
  }

  // ───────────────────────── 渲染：编辑画布 ─────────────────────────
  function syncEditorToDoc() {
    var n = currentNode();
    if (!n) return;
    n.title = $('#nodeTitle').value;
    if (n.type === 'step') n.html = $('#richBody').innerHTML;
  }

  function updateBadge() {
    var n = currentNode(), badge = $('#stepBadge');
    if (!n) { badge.hidden = true; return; }
    badge.hidden = false;
    var count = 0, label = '';
    if (n.type === 'section') {
      state.doc.nodes.forEach(function (x) {
        if (x.type === 'section') { count++; if (x.id === n.id) label = '§' + count; }
      });
      badge.classList.add('sec-badge');
    } else {
      state.doc.nodes.forEach(function (x) {
        if (x.type === 'step') { count++; if (x.id === n.id) label = String(count).padStart(2, '0'); }
      });
      badge.classList.remove('sec-badge');
    }
    badge.textContent = label;
  }

  function loadNodeIntoEditor() {
    var n = currentNode();
    var canvas = $('#canvas'), empty = $('#emptyState');
    if (!n) {
      canvas.hidden = true;
      empty.hidden = false;
      return;
    }
    canvas.hidden = false;
    empty.hidden = true;
    $('#nodeTitle').value = n.title || '';
    var rich = $('#richBody');
    if (n.type === 'section') {
      rich.hidden = true;
      $('#sectionHint').hidden = false;
      $('#nodeTitle').placeholder = TT.t('canvas.title.ph.section');
      $('#toolbar').style.opacity = '.45';
      $('#toolbar').style.pointerEvents = 'none';
    } else {
      rich.hidden = false;
      $('#sectionHint').hidden = true;
      $('#nodeTitle').placeholder = TT.t('canvas.title.ph');
      $('#toolbar').style.opacity = '1';
      $('#toolbar').style.pointerEvents = 'auto';
      var html = n.html || '';
      if (rich.innerHTML !== html) rich.innerHTML = html;
    }
    updateBadge();
  }

  function selectNode(id) {
    if (state.selected === id) return;
    syncEditorToDoc();
    state.selected = id;
    loadNodeIntoEditor();
    renderList();
    renderInspector();
    updateStatus();
  }

  // ───────────────────────── 渲染：检查器 ─────────────────────────
  function renderInspector() {
    var d = state.doc;
    $('#fTitle').value = d.title || '';
    $('#fSubtitle').value = d.subtitle || '';
    $('#fAuthor').value = d.author || '';
    $('#fVersion').value = d.version || '';
    $('#fDate').value = d.date || '';
    renderCover();

    var n = currentNode();
    var disabled = !n;
    ['#segType', '#fTipKind', '#fTipText', '#btnMoveUp', '#btnMoveDown', '#btnDuplicate', '#btnDeleteNode'].forEach(function (sel) {
      var el = $(sel);
      if (el) el.style.opacity = disabled ? '.45' : '1';
    });
    if (!n) return;
    $$('#segType button').forEach(function (b) {
      b.classList.toggle('on', b.dataset.type === n.type);
    });
    $('#fTipKind').value = (n.tip && n.tip.kind) || '';
    $('#fTipText').value = (n.tip && n.tip.text) || '';
  }

  function renderCover() {
    var box = $('#coverPreview');
    if (state.doc.cover) {
      box.innerHTML = '<img src="' + esc(state.doc.cover) + '" alt="">';
    } else {
      box.innerHTML = '<em>' + esc(TT.t('insp.cover.none')) + '</em>';
    }
  }

  function updateStatus() {
    var pathEl = $('#filePath'), saveEl = $('#saveState');
    if (pathEl) pathEl.textContent = state.path || TT.t('status.unsavedNew');
    if (pathEl) pathEl.title = state.path || '';
    if (saveEl) saveEl.textContent = state.dirty ? TT.t('status.dirty')
      : (state.path ? TT.t('status.saved') : TT.t('status.unsaved'));
    var t = state.doc && state.doc.title ? state.doc.title : TT.t('app.title.placeholder');
    document.title = t + ' — ' + TT.t('app.sub');
  }

  var syncWindowTitle = debounce(function () {
    if (api && api.set_title) api.set_title((state.doc && state.doc.title) || '', TT.get());
  }, 400);

  // ───────────────────────── Toast ─────────────────────────
  function toast(msg, kind, action) {
    var box = $('#toasts');
    var el = document.createElement('div');
    el.className = 'toast' + (kind ? ' ' + kind : '');
    el.innerHTML = '<span class="tmsg">' + esc(msg) + '</span>';
    if (action && api) {
      var btn = document.createElement('button');
      btn.textContent = action.label;
      btn.onclick = function () {
        if (action.kind === 'open') api.open_path(action.path);
        if (action.kind === 'reveal') api.reveal_path(action.path);
        el.remove();
      };
      el.appendChild(btn);
    }
    box.appendChild(el);
    setTimeout(function () {
      el.style.transition = 'opacity .25s';
      el.style.opacity = '0';
      setTimeout(function () { el.remove(); }, 260);
    }, action ? 8000 : 3200);
  }

  // ───────────────────────── 模态框 ─────────────────────────
  function showModal(opt) {
    return new Promise(function (resolve) {
      var mask = $('#modalMask');
      $('#modalTitle').textContent = opt.title || TT.t('dlg.notice');
      $('#modalBody').innerHTML = opt.html || '';
      var acts = $('#modalActions');
      acts.innerHTML = '';
      var buttons = opt.buttons || [{ label: TT.t('dlg.ok'), value: true, kind: 'solid' }];
      buttons.forEach(function (b) {
        var btn = document.createElement('button');
        btn.className = 'btn' + (b.kind ? ' ' + b.kind : '');
        btn.textContent = b.label;
        btn.onclick = function () { done(b.value); };
        acts.appendChild(btn);
      });
      mask.hidden = false;

      function onKey(e) {
        if (e.key === 'Escape') { done(undefined); }
        if (e.key === 'Enter' && opt.enterSubmit) {
          var input = $('#mInput');
          if (input) { done(input.value); }
        }
      }
      function done(v) {
        mask.hidden = true;
        document.removeEventListener('keydown', onKey, true);
        resolve(v);
      }
      document.addEventListener('keydown', onKey, true);
      if (opt.mount) opt.mount();
    });
  }

  function askText(title, placeholder, defaultValue) {
    return showModal({
      title: title,
      html: '<input id="mInput" type="text" placeholder="' + esc(placeholder || '') + '" value="' +
        esc(defaultValue || '') + '" style="width:100%;padding:8px 11px;border:1px solid #e3e8ee;border-radius:8px;font-size:12.5px;outline:none">',
      enterSubmit: true,
      buttons: [
        { label: TT.t('dlg.cancel'), value: undefined },
        { label: TT.t('dlg.okBtn'), value: '__ok', kind: 'solid' }
      ],
      mount: function () {
        var input = $('#mInput');
        if (input) { input.focus(); input.select(); }
      }
    }).then(function (v) {
      if (v !== '__ok') return null;
      var input = $('#mInput');
      return input ? input.value.trim() : null;
    });
  }

  // ───────────────────────── 内容块操作 ─────────────────────────
  function addNode(type) {
    syncEditorToDoc();
    var node = blankNode(type);
    var idx = nodeIndex(state.selected);
    if (idx < 0) state.doc.nodes.push(node);
    else state.doc.nodes.splice(idx + 1, 0, node);
    state.selected = node.id;
    markDirty();
    loadNodeIntoEditor();
    renderList();
    renderInspector();
    updateStatus();
    setTimeout(function () {
      $('#nodeTitle').focus();
      $('#canvasScroll').scrollTo({ top: 0, behavior: 'smooth' });
    }, 30);
  }

  function deleteNode(id) {
    var idx = nodeIndex(id);
    if (idx < 0) return;
    var n = state.doc.nodes[idx];
    var label = (n.title || '').trim() ||
      (n.type === 'section' ? TT.t('dlg.del.name.section') : TT.t('dlg.del.name.step'));
    showModal({
      title: TT.t('dlg.del.title'),
      html: TT.t('dlg.del.body', { name: esc(label) }),
      buttons: [
        { label: TT.t('dlg.cancel'), value: false },
        { label: TT.t('insp.del'), value: true, kind: 'dang' }
      ]
    }).then(function (ok) {
      if (!ok) return;
      state.doc.nodes.splice(idx, 1);
      if (state.selected === id) {
        var next = state.doc.nodes[Math.min(idx, state.doc.nodes.length - 1)];
        state.selected = next ? next.id : null;
      }
      markDirty();
      loadNodeIntoEditor();
      renderList();
      renderInspector();
      updateStatus();
      toast(TT.t('toast.deleted'));
    });
  }

  function moveNode(id, delta) {
    var idx = nodeIndex(id);
    var to = idx + delta;
    if (idx < 0 || to < 0 || to >= state.doc.nodes.length) return;
    syncEditorToDoc();
    var arr = state.doc.nodes;
    var tmp = arr[idx];
    arr[idx] = arr[to];
    arr[to] = tmp;
    markDirty();
    renderList();
    updateBadge();
  }

  function duplicateNode(id) {
    var idx = nodeIndex(id);
    if (idx < 0) return;
    syncEditorToDoc();
    var copy = JSON.parse(JSON.stringify(state.doc.nodes[idx]));
    copy.id = uid();
    state.doc.nodes.splice(idx + 1, 0, copy);
    state.selected = copy.id;
    markDirty();
    loadNodeIntoEditor();
    renderList();
    renderInspector();
    updateStatus();
    toast(TT.t('toast.duplicated'));
  }

  // ───────────────────────── 富文本 ─────────────────────────
  function syncRich() {
    var n = currentNode();
    if (!n || n.type !== 'step') return;
    n.html = $('#richBody').innerHTML;
    markDirty();
    refreshListSoon();
  }

  function execCmd(cmd, arg) {
    $('#richBody').focus();
    try { document.execCommand(cmd, false, arg || null); } catch (e) { reportFatal('execCommand failed: ' + cmd); }
    syncRich();
    updateToolState();
  }

  function updateToolState() {
    try {
      $$('#toolbar .tb[data-cmd]').forEach(function (b) {
        var on = false;
        try { on = document.queryCommandState(b.dataset.cmd); } catch (e) {}
        b.classList.toggle('on', !!on);
      });
    } catch (e) {}
  }

  function insertImageFile(file) {
    return compressImage(file).then(function (dataUrl) {
      if (!dataUrl) return false;
      var rich = $('#richBody');
      rich.focus();
      var fig = '<figure class="shot-img"><img src="' + dataUrl + '" alt="">' +
        '<figcaption data-placeholder="' + esc(TT.t('canvas.caption.ph')) + '"></figcaption>' +
        '</figure><p><br></p>';
      document.execCommand('insertHTML', false, fig);
      syncRich();
      return true;
    });
  }

  function insertImages(files) {
    var list = Array.prototype.slice.call(files || []).filter(function (f) {
      return f && f.type && f.type.indexOf('image') === 0;
    });
    if (!list.length) return;
    var chain = Promise.resolve();
    list.forEach(function (f) {
      chain = chain.then(function () { return insertImageFile(f); });
    });
    chain.then(function () {
      updateStats();
      toast(TT.t('toast.images', { n: list.length }));
    });
  }

  function compressImage(file, maxW, quality) {
    maxW = maxW || 1240;
    quality = quality || 0.86;
    return new Promise(function (resolve) {
      var img = new Image();
      var url = URL.createObjectURL(file);
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight;
        if (!w || !h) { URL.revokeObjectURL(url); return resolve(null); }
        if (w > maxW) { h = Math.round(h * maxW / w); w = maxW; }
        var cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        var ctx = cv.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        var out = cv.toDataURL('image/jpeg', quality);
        resolve(out);
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
  }

  // ───────────────────────── 预览 / 保存 / 导出 ─────────────────────────
  function docPayload() {
    syncEditorToDoc();
    return JSON.stringify(state.doc);
  }

  function doSave(saveAs) {
    if (!api) { toast(TT.t('toast.desktopOnly', { feature: TT.t('btn.save') }), 'err');
      return Promise.resolve(false); }
    return callApi('save_project', docPayload(), !!saveAs).then(function (res) {
      if (!res) { toast(TT.t('toast.saveFail'), 'err'); return false; }
      if (res.cancel) return false;
      if (!res.ok) { toast(res.msg || TT.t('toast.saveFail'), 'err'); return false; }
      state.path = res.path;
      markClean();
      updateStatus();
      toast(saveAs ? TT.t('toast.saveAsOk') : TT.t('toast.saveOk'), 'ok', {
        label: TT.t('action.reveal'), kind: 'reveal', path: res.path
      });
      return true;
    }).catch(function (e) {
      reportFatal('保存异常: ' + (e && e.message ? e.message : e));
      toast(TT.t('toast.saveErr'), 'err');
      return false;
    });
  }

  function doExport() {
    if (!api) { toast(TT.t('toast.desktopOnly', { feature: TT.t('btn.export') }), 'err');
      return Promise.resolve(false); }
    return callApi('export_html', docPayload(), TT.get()).then(function (res) {
      if (!res || res.cancel) return false;
      if (!res.ok) { toast(res.msg || TT.t('toast.exportFail'), 'err'); return false; }
      toast(TT.t('toast.exportOk', { path: res.path }), 'ok', {
        label: TT.t('action.open'), kind: 'open', path: res.path
      });
      return true;
    }).catch(function (e) {
      reportFatal('导出异常: ' + (e && e.message ? e.message : e));
      return false;
    });
  }

  function doOpen() {
    if (!api) { toast(TT.t('toast.desktopOnly', { feature: TT.t('btn.open') }), 'err');
      return Promise.resolve(); }
    return callApi('open_project').then(function (res) {
      if (!res || res.cancel) return;
      if (!res.ok) { toast(res.msg || TT.t('toast.openFail'), 'err'); return; }
      state.doc = normalize(res.doc);
      state.path = res.path;
      state.selected = state.doc.nodes.length ? state.doc.nodes[0].id : null;
      state.dirty = false;
      $('#dirtyDot').hidden = true;
      loadNodeIntoEditor();
      renderAll();
      updateStatus();
      toast(TT.t('toast.openOk', { path: res.path }), 'ok');
    }).catch(function (e) { reportFatal('打开异常: ' + e); });
  }

  function guardUnsaved(then) {
    if (!state.dirty) { then(); return; }
    showModal({
      title: TT.t('dlg.unsaved.title'),
      html: TT.t('dlg.unsaved.body'),
      buttons: [
        { label: TT.t('dlg.cancel'), value: 'cancel' },
        { label: TT.t('dlg.unsaved.drop'), value: 'drop', kind: 'dang' },
        { label: TT.t('dlg.unsaved.save'), value: 'save', kind: 'solid' }
      ]
    }).then(function (v) {
      if (v === 'cancel' || v === undefined) return;
      if (v === 'save') { doSave().then(function (ok) { if (ok) then(); }); return; }
      then();
    });
  }

  function doNew() {
    guardUnsaved(function () {
      state.doc = newDoc();
      state.selected = state.doc.nodes[0].id;
      state.path = null;
      state.dirty = false;
      $('#dirtyDot').hidden = true;
      loadNodeIntoEditor();
      renderAll();
      updateStatus();
      if (api && api.clear_draft) api.clear_draft();
      toast(TT.t('toast.newOk'));
    });
  }

  // ───────────────────────── 预览模式 ─────────────────────────
  function openPreview() {
    if (!api) { toast(TT.t('toast.desktopOnly', { feature: TT.t('btn.preview') }), 'err'); return; }
    var frame = $('#previewFrame');
    callApi('build_preview', docPayload(), TT.get()).then(function (html) {
      frame.srcdoc = html;
      $('#previewLayer').hidden = false;
      state.mode = 'preview';
    }).catch(function (e) { reportFatal('预览异常: ' + e); });
  }
  function closePreview() {
    $('#previewLayer').hidden = true;
    state.mode = 'edit';
    $('#previewFrame').srcdoc = '';
  }

  // ───────────────────────── 事件绑定 ─────────────────────────
  function bindEvents() {
    // 顶栏
    $('#btnLang').onclick = function () {
      TT.set(TT.get() === 'zh' ? 'en' : 'zh');
    };
    $('#btnSave').onclick = function () { doSave(false); };
    $('#btnSaveAs').onclick = function () { doSave(true); };
    $('#btnExport').onclick = doExport;
    $('#btnOpen').onclick = doOpen;
    $('#btnNew').onclick = doNew;
    $('#btnModeEdit').onclick = function () {
      closePreview();
      $('#btnModeEdit').classList.add('on');
      $('#btnModePreview').classList.remove('on');
    };
    $('#btnModePreview').onclick = function () {
      $('#btnModePreview').classList.add('on');
      $('#btnModeEdit').classList.remove('on');
      openPreview();
    };
    $('#btnPreviewClose').onclick = function () {
      closePreview();
      $('#btnModeEdit').classList.add('on');
      $('#btnModePreview').classList.remove('on');
    };
    $('#btnPreviewRefresh').onclick = function () {
      if (!api) return;
      var frame = $('#previewFrame');
      callApi('build_preview', docPayload(), TT.get())
        .then(function (html) { frame.srcdoc = html; });
    };

    var titleInput = $('#docTitleInput');
    titleInput.addEventListener('input', function () {
      state.doc.title = titleInput.value;
      $('#fTitle').value = titleInput.value;
      markDirty();
      syncWindowTitle();
      updateStatus();
    });

    // 大纲列表
    var list = $('#nodeList');
    list.addEventListener('click', function (e) {
      var del = e.target.closest('[data-del]');
      if (del) { e.stopPropagation(); deleteNode(del.getAttribute('data-del')); return; }
      var item = e.target.closest('.node-item');
      if (item) selectNode(item.dataset.id);
    });

    var dragId = null;
    list.addEventListener('dragstart', function (e) {
      var item = e.target.closest('.node-item');
      if (!item) return;
      dragId = item.dataset.id;
      item.classList.add('dragging');
      try { e.dataTransfer.setData('text/plain', dragId); } catch (err) {}
      e.dataTransfer.effectAllowed = 'move';
    });
    list.addEventListener('dragend', function () {
      $$('.node-item').forEach(function (el) {
        el.classList.remove('dragging', 'drop-top', 'drop-bottom');
      });
      dragId = null;
    });
    list.addEventListener('dragover', function (e) {
      if (!dragId) return;
      e.preventDefault();
      var item = e.target.closest('.node-item');
      $$('.node-item').forEach(function (el) { el.classList.remove('drop-top', 'drop-bottom'); });
      if (!item) return;
      var r = item.getBoundingClientRect();
      if (e.clientY < r.top + r.height / 2) item.classList.add('drop-top');
      else item.classList.add('drop-bottom');
    });
    list.addEventListener('drop', function (e) {
      if (!dragId) return;
      e.preventDefault();
      var item = e.target.closest('.node-item');
      if (!item) return;
      var from = nodeIndex(dragId);
      if (from < 0) return;
      syncEditorToDoc();
      var nodes = state.doc.nodes;
      var moved = nodes.splice(from, 1)[0];
      var insertAt = nodeIndex(item.dataset.id);
      if (insertAt < 0) insertAt = nodes.length;
      var r = item.getBoundingClientRect();
      if (e.clientY >= r.top + r.height / 2) insertAt += 1;
      nodes.splice(insertAt, 0, moved);
      markDirty();
      renderList();
      updateBadge();
    });

    // 添加按钮
    $('#btnAddStep').onclick = function () { addNode('step'); };
    $('#btnAddSection').onclick = function () { addNode('section'); };
    $('#btnEmptyAdd').onclick = function () { addNode('step'); };

    // 编辑区
    $('#nodeTitle').addEventListener('input', function () {
      var n = currentNode();
      if (!n) return;
      n.title = $('#nodeTitle').value;
      markDirty();
      refreshListSoon();
    });
    $('#nodeTitle').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); $('#richBody').focus(); }
    });

    var rich = $('#richBody');
    rich.addEventListener('input', syncRich);
    rich.addEventListener('keyup', updateToolState);
    rich.addEventListener('mouseup', updateToolState);
    rich.addEventListener('paste', function (e) {
      var data = e.clipboardData;
      if (!data) return;
      var items = data.items || [];
      for (var i = 0; i < items.length; i++) {
        if (items[i].type && items[i].type.indexOf('image') === 0) {
          e.preventDefault();
          var f = items[i].getAsFile();
          if (f) insertImages([f]);
          return;
        }
      }
    });
    rich.addEventListener('dragover', function (e) {
      if (e.dataTransfer && e.dataTransfer.types && e.dataTransfer.types.indexOf('Files') >= 0) {
        e.preventDefault();
      }
    });
    rich.addEventListener('drop', function (e) {
      var files = e.dataTransfer && e.dataTransfer.files;
      if (files && files.length) {
        var imgs = Array.prototype.slice.call(files).filter(function (f) { return f.type.indexOf('image') === 0; });
        if (imgs.length) { e.preventDefault(); insertImages(imgs); }
      }
    });

    // 工具条
    var toolbar = $('#toolbar');
    toolbar.addEventListener('mousedown', function (e) {
      if (e.target.closest('.tb')) e.preventDefault();
    });
    toolbar.addEventListener('click', function (e) {
      var btn = e.target.closest('.tb');
      if (!btn || btn.closest('#toolbar').style.pointerEvents === 'none') return;
      if (btn.dataset.cmd) { execCmd(btn.dataset.cmd); return; }
      if (btn.dataset.block) { execCmd('formatBlock', btn.dataset.block); return; }
    });
    $('#btnCodeBlock').onclick = function () {
      var rich = $('#richBody');
      rich.focus();
      document.execCommand('insertHTML', false,
        '<pre><code>' + esc(TT.t('canvas.code.ph')) + '\n</code></pre><p><br></p>');
      syncRich();
    };
    $('#btnLink').onclick = function () {
      askText(TT.t('dlg.link.title'), TT.t('dlg.link.ph'), 'https://').then(function (url) {
        if (!url) return;
        var sel = window.getSelection();
        if (sel && sel.isCollapsed) {
          document.execCommand('insertHTML', false, '<a href="' + esc(url) + '">' + esc(url) + '</a>');
        } else {
          document.execCommand('createLink', false, url);
        }
        syncRich();
      });
    };
    $('#btnImage').onclick = function () { $('#imgPicker').click(); };
    $('#imgPicker').onchange = function (e) {
      insertImages(e.target.files);
      e.target.value = '';
    };
    $('#btnHr').onclick = function () {
      $('#richBody').focus();
      document.execCommand('insertHorizontalRule', false, null);
      syncRich();
    };

    // 检查器：文档信息
    $('#fTitle').addEventListener('input', function () {
      state.doc.title = $('#fTitle').value;
      markDirty(); syncWindowTitle(); updateStatus();
    });
    $('#fSubtitle').addEventListener('input', function () { state.doc.subtitle = $('#fSubtitle').value; markDirty(); });
    $('#fAuthor').addEventListener('input', function () { state.doc.author = $('#fAuthor').value; markDirty(); });
    $('#fVersion').addEventListener('input', function () { state.doc.version = $('#fVersion').value; markDirty(); });
    $('#fDate').addEventListener('input', function () { state.doc.date = $('#fDate').value; markDirty(); });
    $('#btnCover').onclick = function () { $('#coverPicker').click(); };
    $('#coverPicker').onchange = function (e) {
      var f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      compressImage(f, 1600, 0.88).then(function (url) {
        if (!url) { toast(TT.t('toast.imgUnreadable'), 'err'); return; }
        state.doc.cover = url;
        renderCover();
        markDirty();
        toast(TT.t('toast.coverSet'));
      });
    };
    $('#btnCoverClear').onclick = function () {
      state.doc.cover = '';
      renderCover();
      markDirty();
    };

    // 检查器：当前内容块
    $$('#segType button').forEach(function (b) {
      b.onclick = function () {
        var n = currentNode();
        if (!n) return;
        n.type = b.dataset.type;
        markDirty();
        loadNodeIntoEditor();
        renderList();
        renderInspector();
      };
    });
    $('#fTipKind').onchange = function () {
      var n = currentNode();
      if (!n) return;
      if (!n.tip) n.tip = { kind: '', text: '' };
      n.tip.kind = $('#fTipKind').value;
      markDirty();
    };
    $('#fTipText').addEventListener('input', function () {
      var n = currentNode();
      if (!n) return;
      if (!n.tip) n.tip = { kind: '', text: '' };
      n.tip.text = $('#fTipText').value;
      if (!n.tip.kind) { n.tip.kind = 'tip'; $('#fTipKind').value = 'tip'; }
      markDirty();
    });
    $('#btnMoveUp').onclick = function () { if (currentNode()) moveNode(currentNode().id, -1); };
    $('#btnMoveDown').onclick = function () { if (currentNode()) moveNode(currentNode().id, 1); };
    $('#btnDuplicate').onclick = function () { if (currentNode()) duplicateNode(currentNode().id); };
    $('#btnDeleteNode').onclick = function () { if (currentNode()) deleteNode(currentNode().id); };

    // 快捷键
    document.addEventListener('keydown', function (e) {
      var mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      var k = e.key.toLowerCase();
      if (k === 's') { e.preventDefault(); doSave(e.shiftKey); }
      else if (k === 'e') { e.preventDefault(); doExport(); }
      else if (k === 'o') { e.preventDefault(); doOpen(); }
      else if (k === 'n') { e.preventDefault(); doNew(); }
    });

    // 关闭窗口
    window.__onCloseRequest = function () {
      if (!state.dirty) { if (api) api.force_close(); return; }
      showModal({
        title: TT.t('dlg.quit.title'),
        html: TT.t('dlg.quit.body'),
        buttons: [
          { label: TT.t('dlg.cancel'), value: 'cancel' },
          { label: TT.t('dlg.quit.drop'), value: 'drop', kind: 'dang' },
          { label: TT.t('dlg.quit.save'), value: 'save', kind: 'solid' }
        ]
      }).then(function (v) {
        if (v === 'save') {
          doSave(false).then(function (ok) { if (ok && api) api.force_close(); });
        } else if (v === 'drop') {
          if (api) api.force_close();
        }
      });
    };
  }

  function refreshLangUI() {
    TT.apply();
    var btn = $('#btnLang');
    if (btn) btn.textContent = TT.get() === 'zh' ? 'EN' : '中文';
    if (state.doc) {
      loadNodeIntoEditor();
      renderAll();
      updateStatus();
    }
  }

  window.__onLangChanged = function (lang) {
    refreshLangUI();
    syncWindowTitle();
    if (api && api.set_lang) { try { api.set_lang(lang); } catch (e) {} }
  };

  function renderAll() {
    renderList();
    renderInspector();
    updateStatus();
    updateStats();
  }

  // ───────────────────────── 启动 ─────────────────────────
  function init(apiObj) {
    api = apiObj || null;
    TT.set(TT.detect(), true);
    var langBtn = $('#btnLang');
    if (langBtn) langBtn.textContent = TT.get() === 'zh' ? 'EN' : '中文';
    state.doc = newDoc();
    state.selected = state.doc.nodes[0].id;
    bindEvents();
    loadNodeIntoEditor();
    renderAll();

    if (!api) {
      toast(TT.t('err.browser'), 'err');
      return;
    }

    callApi('bootstrap').then(function (b) {
      if (b && b.lang && b.lang !== TT.get()) {
        TT.set(b.lang, true);
        refreshLangUI();
      }
      var draft = b && b.draft;
      if (draft && draft.doc && Array.isArray(draft.doc.nodes) && draft.doc.nodes.length) {
        state.doc = normalize(draft.doc);
        state.path = draft.path || null;
        state.selected = state.doc.nodes[0].id;
        state.dirty = true;
        $('#dirtyDot').hidden = false;
        loadNodeIntoEditor();
        renderAll();
        updateStatus();
        toast(TT.t('toast.draftRestored', { time: draft.savedAt || '' }));
      }
      if (api.set_title) api.set_title((state.doc.title || ''), TT.get());
    }).catch(function (e) {
      reportFatal('初始化失败: ' + (e && e.message ? e.message : e));
    });
  }

  // 等待 pywebview 注入 api
  var started = false;
  function start(apiObj) {
    if (started) return;
    started = true;
    init(apiObj || (window.pywebview && window.pywebview.api) || null);
  }
  window.addEventListener('pywebviewready', function () {
    start(window.pywebview && window.pywebview.api);
  });

  var tries = 0;
  var poll = setInterval(function () {
    var a = window.pywebview && window.pywebview.api;
    if (a && Object.keys(a).length > 0) {
      clearInterval(poll);
      start(a);
    } else if (++tries > 200) {
      // 10 秒仍未注入，说明不在桌面环境里（纯浏览器调试），以无接口模式启动
      clearInterval(poll);
      start(null);
    }
  }, 50);
})();
