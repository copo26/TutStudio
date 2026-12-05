/* ============================================================================
 * TutStudio — 编辑器前端逻辑
 * ----------------------------------------------------------------------------
 * 这份脚本负责界面上的全部交互，后端（Python）只做文件读写与导出。
 * 阅读顺序建议：
 *   1  小工具函数          6  编辑画布渲染
 *   2  与 Python 通信      7  检查器渲染
 *   3  状态与数据模型      8  Toast 与模态框
 *   4  设置（主题/语言/导出）  9  内容块增删改
 *   5  大纲列表渲染       10 富文本与原子块（公式/图表/表格）
 *                         11 保存 / 导出 / 打开
 *                         12 事件绑定
 *                         13 启动
 *
 * 关于"原子块"：公式和统计图在正文里是 contenteditable=false 的元素，
 * 无法直接编辑文字，双击它们会弹出对应对话框重新生成，避免破坏结构。
 * ========================================================================== */

(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var api = null;                 /* pywebview 注入的后端对象，浏览器调试时为 null */
  var TT = window.TutI18N;        /* 界面文案 */

  /* ════════════════════════ 1. 小工具函数 ════════════════════════ */

  /** 生成不重复的节点 id */
  function uid() {
    return 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  /** HTML 转义，所有拼接到 innerHTML 的用户文本都要过这一层 */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /** 今天的日期，形如 2026-12-04 */
  function today() {
    var d = new Date();
    var p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  /** 简单防抖：连续输入时只在停手后执行一次 */
  function debounce(fn, wait) {
    var t = null;
    return function () {
      var args = arguments, self = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(self, args); }, wait);
    };
  }

  /** 从 HTML 里抽纯文字（用于字数统计与列表摘要） */
  function textOf(html) {
    var d = document.createElement('div');
    d.innerHTML = html || '';
    return (d.textContent || '').replace(/\s+/g, ' ').trim();
  }

  /** 罗马数字（只用到小范围，超了就退回阿拉伯数字） */
  function roman(n) {
    if (n <= 3) return new Array(n + 1).join('I');
    return String(n);
  }

  /* ════════════════════════ 2. 与 Python 通信 ════════════════════════ */

  /*
   * pywebview 先注入一个空的 window.pywebview.api，过一会儿才挂上真正的方法，
   * 所以调用前必须轮询等待方法出现，否则会拿到 undefined。
   * 最多等 8 秒（80 × 100ms），超时就当作后端不可用。
   */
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

  /* 出现脚本异常时，在顶部红条里显示，同时写进后端日志 */
  function reportFatal(msg) {
    window.__bootErr = String(msg);
    var bar = $('#fatalBar');
    if (bar) {
      bar.hidden = false;
      bar.textContent = TT.t('err.title') + msg;
    }
    if (api && api.log_error) {
      try { api.log_error(String(msg)); } catch (e) { /* 忽略 */ }
    }
  }
  window.onerror = function (msg, src, line, col) {
    reportFatal(msg + ' @' + (src || '').split('/').pop() + ':' + line + ':' + col);
  };
  window.addEventListener('unhandledrejection', function (e) {
    reportFatal('Promise: ' + (e.reason && e.reason.message ? e.reason.message : e.reason));
  });

  /* ════════════════════════ 3. 状态与数据模型 ════════════════════════ */

  /*
   * 文档结构（v3）：
   *   { v, title, subtitle, author, version, date, cover, nodes:[node] }
   * node: { id, type, title, html, images[], tip:{kind,text}, summary }
   *
   * type 从外到内只有三种：
   *   outline  大纲   —— 最外层，只有标题
   *   part     部分   —— 大纲里面的一层，只有标题
   *   step     步骤   —— 正文主体，带序号
   *
   * 小结不是独立类型：它就是 step 把 summary 置为 true。
   * 所以"把步骤改成小结"只是一次属性切换（见检查器里的 seg 按钮）。
   */
  var NODE_TYPES = ['outline', 'part', 'step'];

  /* 类型 → 列表里的 class 后缀（样式见 styles.css 的 .node-item.*） */
  var TYPE_CLASS = { outline: 'outline', part: 'part', step: '' };

  /* 类型 → 标题输入框的占位文案 key */
  var TITLE_PH = {
    outline: 'canvas.title.ph.outline',
    part: 'canvas.title.ph.part',
    step: 'canvas.title.ph'
  };

  /* 类型 → 列表里"未命名"文案 key */
  var UNTITLED = {
    outline: 'node.untitledOutline',
    part: 'node.untitledPart',
    step: 'node.untitled'
  };

  /** 列表里显示的名字：没写标题时用类型的默认文案（小结单独一句） */
  function displayTitle(n) {
    var t = (n.title || '').trim();
    if (t) return t;
    if (n.summary) return TT.t('node.untitledSummary');
    return TT.t(UNTITLED[n.type] || 'node.untitled');
  }

  /* 只有标题的层级 → 列表副标题的固定说明 */
  var SUB_TEXT = { outline: 'node.outlineSub', part: 'node.partSub' };

  var state = {
    doc: null,        /* 当前文档 */
    selected: null,   /* 选中的节点 id */
    dirty: false,     /* 有没有未保存的改动 */
    path: null,       /* 当前 .tutproj 路径，null 表示还没存过 */
    mode: 'edit',     /* edit / preview */
    version: ''       /* 软件自己的版本号，后端 bootstrap 给的 */
  };

  /** 该类型是否有正文（只有步骤有，小结也是步骤） */
  function hasBody(type) {
    return type === 'step';
  }

  /** 新建一个空节点 */
  function blankNode(type) {
    return {
      id: uid(),
      type: type || 'step',
      title: '',
      html: '',
      images: [],
      tip: { kind: '', text: '' },
      summary: false
    };
  }

  /** 全新文档：默认带一个大纲和一个部分，直接可以往里写步骤 */
  function newDoc() {
    return sanitize({
      v: 3,
      title: '', subtitle: '', author: '', version: '1.0',
      date: today(), cover: '',
      nodes: []
    });
  }

  /* ────────────── 结构约束 ──────────────
   * 只有一种合法形状：大纲 > 部分 > 步骤（小结也是步骤）。
   * 任何改动之后都过一遍 sanitize()，不够层级就补一个空白的，
   * 免得出现"步骤挂在大纲下面""部分跑到最外面"这种半坏不坏的状态。
   */

  /** 该节点所在位置的父节点下标；没有返回 -1 */
  function parentIndexOf(nodes, idx, type) {
    for (var i = idx; i >= 0; i--) {
      var t = nodes[i].type;
      if (t === type) return i;
      if (t === 'outline') return -1;   /* 越过大纲还没遇到，说明这一层没有父 */
    }
    return -1;
  }

  /** 节点连同它的从属内容：[start, end) */
  function blockRange(nodes, idx) {
    if (idx < 0) return [0, 0];
    var d = depthOf(nodes[idx]);
    var end = idx + 1;
    while (end < nodes.length && depthOf(nodes[end]) > d) end++;
    return [idx, end];
  }

  /** 把结构修成 大纲 > 部分 > 步骤，缺哪层补哪层（就地插空白的） */
  function sanitize(doc) {
    var src = (doc && doc.nodes) || [];
    var out = [];
    var curOutline = null, curPart = null;

    src.forEach(function (n) {
      if (!n) return;
      if (n.type === 'outline') {
        curOutline = n; curPart = null;
        out.push(n);
        return;
      }
      if (n.type === 'part') {
        if (!curOutline) { curOutline = blankNode('outline'); out.push(curOutline); }
        curPart = n;
        out.push(n);
        return;
      }
      /* 其余一律当步骤 */
      if (!curOutline) { curOutline = blankNode('outline'); out.push(curOutline); }
      if (!curPart) { curPart = blankNode('part'); out.push(curPart); }
      out.push(n);
    });

    if (!out.length || !curOutline) out.push(blankNode('outline'));
    /* 至少留一个部分，点「＋ 步骤」才有地方落 */
    var hasPart = out.some(function (n) { return n.type === 'part'; });
    if (!hasPart) {
      var lastOutline = parentIndexOf(out, out.length - 1, 'outline');
      out.splice(lastOutline + 1, 0, blankNode('part'));
    }
    doc.nodes = out;
    return doc;
  }

  /**
   * 把外部读进来的文档补齐成当前模型。
   * 老版本也能打开：
   *   v1 有 step / section
   *   v2 有 part / section / step / summary
   * 迁移规则：section → outline，summary → 小结步骤（step + summary:true）。
   */
  function normalize(raw) {
    var d = Object.assign(
      { v: 3, title: '', subtitle: '', author: '', version: '', date: today(), cover: '', nodes: [] },
      raw || {}
    );
    if (!Array.isArray(d.nodes)) d.nodes = [];
    d.v = 3;
    d.nodes = d.nodes.map(function (n) {
      if (typeof n === 'string') n = { title: n, html: '' };
      var o = Object.assign(
        { id: uid(), type: 'step', title: '', html: '', images: [], tip: { kind: '', text: '' }, summary: false },
        n || {}
      );
      if (o.type === 'section') o.type = 'outline';
      if (o.type === 'summary') { o.type = 'step'; o.summary = true; }
      if (NODE_TYPES.indexOf(o.type) < 0) o.type = 'step';
      /* 只有步骤能是小结 */
      o.summary = !!o.summary && o.type === 'step';
      if (!o.id) o.id = uid();
      if (typeof o.html !== 'string') o.html = '';
      if (!Array.isArray(o.images)) o.images = [];
      if (!o.tip || typeof o.tip !== 'object') o.tip = { kind: '', text: '' };
      return o;
    });
    /* 老工程可能有"步骤直接挂在大纲下面"的写法，这里补齐层级 */
    return sanitize(d);
  }

  /** 取当前选中节点；选中项失效时自动落到第一个 */
  function currentNode() {
    if (!state.doc || !state.doc.nodes.length) return null;
    for (var i = 0; i < state.doc.nodes.length; i++) {
      if (state.doc.nodes[i].id === state.selected) return state.doc.nodes[i];
    }
    state.selected = state.doc.nodes[0].id;
    return state.doc.nodes[0];
  }

  function nodeIndex(id) {
    if (!state.doc) return -1;
    for (var i = 0; i < state.doc.nodes.length; i++) if (state.doc.nodes[i].id === id) return i;
    return -1;
  }

  /**
   * 给所有节点算编号，返回 { id: {label, n} }。口径与导出的 HTML 一致：
   *   大纲 I / II …（罗马数字）
   *   部分 1.1 / 1.2 …（"大纲序号.大纲里的第几个"；没有大纲时退化为 01）
   *   步骤 01 / 02 …（全篇连续）
   *   小结 Σ（不占步骤号）
   */
  function numbering(doc) {
    var out = {};
    var oi = 0, pi = 0, pInOutline = 0, st = 0;
    (doc.nodes || []).forEach(function (n) {
      if (n.type === 'outline') {
        oi++;
        pInOutline = 0;
        out[n.id] = { label: roman(oi), n: oi };
      } else if (n.type === 'part') {
        pi++;
        pInOutline++;
        out[n.id] = { label: oi ? (oi + '.' + pInOutline) : String(pi).padStart(2, '0'), n: pi };
      } else if (n.summary) {
        out[n.id] = { label: 'Σ', n: 0 };
      } else {
        st++;
        out[n.id] = { label: String(st).padStart(2, '0'), n: st };
      }
    });
    return out;
  }

  /* ════════════════════════ 4. 设置（主题 / 语言 / 导出选项） ════════════════════════ */

  /*
   * 设置统一放在一个对象里：
   *   theme  'light' | 'dark' | 'auto'
   *   export 导出 HTML 的默认选项
   * 每次改动都写回后端 config.json，下次启动由 bootstrap 带回来。
   */
  var settings = {
    theme: 'light',
    update: { check: true },   /* 启动时自动查更新 */
    export: {
      watermark: true,       /* 是否显示 TutStudio 水印 */
      toc: true,             /* 是否生成侧边目录 */
      level: 'auto',         /* 标题层：'auto' 只有一个时隐藏 / 'show' 始终显示 */
      bg: { type: 'none', color: '#eef2f6', image: '' }
    }
  };

  /** 把外部传进来的设置补齐（防止旧配置文件缺字段） */
  function normalizeSettings(raw) {
    var s = Object.assign({}, settings, raw || {});
    if (['light', 'dark', 'auto'].indexOf(s.theme) < 0) s.theme = 'light';
    var e = Object.assign({}, settings.export, s.export || {});
    if (!e.bg || typeof e.bg !== 'object') e.bg = { type: 'none', color: '#eef2f6', image: '' };
    if (['none', 'color', 'image'].indexOf(e.bg.type) < 0) e.bg.type = 'none';
    if (['auto', 'show'].indexOf(e.level) < 0) e.level = 'auto';
    e.watermark = !!e.watermark;
    e.toc = !!e.toc;
    /* 旧配置里的三态字段不再使用，清掉免得一直跟着走 */
    delete e.partLevel;
    delete e.sectionLevel;
    s.export = e;
    var u = Object.assign({ check: true }, s.update || {});
    u.check = !!u.check;
    s.update = u;
    return s;
  }

  /* 系统主题变化监听（auto 模式用） */
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  /** 当前"实际"生效的主题：auto 时跟随系统 */
  function effectiveTheme() {
    if (settings.theme === 'auto') return (mq && mq.matches) ? 'dark' : 'light';
    return settings.theme === 'dark' ? 'dark' : 'light';
  }

  /** 把主题刷到 <html data-theme> 上，并更新设置面板里的选中态 */
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', effectiveTheme());
    $$('#themeCards .theme-card').forEach(function (c) {
      c.classList.toggle('on', c.getAttribute('data-theme-value') === settings.theme);
    });
  }

  /** 保存设置到后端（防抖，避免拖颜色选择器时狂写文件） */
  var saveSettingsSoon = debounce(function () {
    if (!api) return;
    try { api.set_settings(JSON.stringify(settings)); } catch (e) { /* 忽略 */ }
  }, 500);

  /** 改主题：立刻生效 + 记住 */
  function setTheme(mode) {
    settings.theme = ['light', 'dark', 'auto'].indexOf(mode) >= 0 ? mode : 'light';
    applyTheme();
    saveSettingsSoon();
  }

  if (mq) {
    var onSysTheme = function () { if (settings.theme === 'auto') applyTheme(); };
    if (mq.addEventListener) mq.addEventListener('change', onSysTheme);
    else if (mq.addListener) mq.addListener(onSysTheme);
  }

  /* ════════════════════════ 4.5 自动更新 ════════════════════════ */

  /*
   * 流程：启动 4 秒后查一次清单（不打断写作）→ 有新版就后台下载 →
   * 下好弹窗问「现在重启 / 稍后再更新」；选稍后，关闭程序时后端自动换上。
   * 所有失败都只写在设置面板那一行，不弹错误框。
   */
  var upd = { busy: false, timer: null, asked: false, state: null };

  function updateText(st) {
    st = st || {};
    var v = st.latest || '';
    switch (st.state) {
      case 'checking': return TT.t('setting.update.checking');
      case 'downloading': return TT.t('setting.update.downloading', { n: st.percent || 0 });
      case 'ready': return TT.t('setting.update.ready', { v: v });
      case 'latest': return TT.t('setting.update.latest', { v: st.local || state.version || '' });
      case 'error': return TT.t('setting.update.error');
      default: return TT.t('setting.update.idle', { v: st.local || state.version || '' });
    }
  }

  function refreshUpdateUI(st) {
    if (st) upd.state = st;
    var el = $('#updateState');
    if (el) el.textContent = updateText(upd.state || { local: state.version });
    var box = $('#setAutoUpdate');
    if (box) box.checked = !!(settings.update && settings.update.check);
  }

  function setUpdateState(st) {
    upd.state = st;
    refreshUpdateUI(st);
  }

  function autoUpdateCheck(manual) {
    if (!api || upd.busy) return;
    upd.busy = true;
    if (manual) setUpdateState({ state: 'checking', local: state.version });
    callApi('check_update').then(function (st) {
      upd.busy = false;
      setUpdateState(st || {});
      if (st && st.has_update) {
        if (manual || (settings.update && settings.update.check)) startUpdateDownload();
      }
    }).catch(function () {
      upd.busy = false;
      setUpdateState({ state: 'error', local: state.version });
    });
  }

  function startUpdateDownload() {
    callApi('download_update').then(function (st) {
      setUpdateState(st || {});
      pollUpdateState();
    }).catch(function () { /* 下载失败就下次再说 */ });
  }

  function pollUpdateState() {
    if (upd.timer) clearTimeout(upd.timer);
    upd.timer = setTimeout(function () {
      callApi('get_update_state').then(function (st) {
        setUpdateState(st || {});
        if (st && st.state === 'downloading') pollUpdateState();
        else if (st && st.state === 'ready' && !upd.asked) askRestartUpdate(st);
      }).catch(function () { /* 忽略 */ });
    }, 1200);
  }

  function askRestartUpdate(st) {
    upd.asked = true;
    showModal({
      title: TT.t('upd.ready.title', { v: st.latest || '' }),
      html: TT.t('upd.ready.body', { v: st.latest || '' }) +
        (st.notes ? '<p class="dlg-note">' + esc(st.notes) + '</p>' : '') +
        '<p class="dlg-hint">' + esc(TT.t('upd.ready.hint')) + '</p>',
      buttons: [
        { label: TT.t('upd.ready.later'), value: false },
        { label: TT.t('upd.ready.now'), value: true, kind: 'solid' }
      ]
    }).then(function (now) {
      if (!now) {
        toast(TT.t('upd.toast.later'));
        return;
      }
      callApi('restart_for_update').then(function (res) {
        if (res && res.ok === false) toast(TT.t('upd.toast.fail'), 'err');
      }).catch(function () { toast(TT.t('upd.toast.fail'), 'err'); });
    });
  }

  /* ════════════════════════ 5. 大纲列表渲染 ════════════════════════ */
  var refreshListSoon = debounce(function () { renderList(); updateStats(); }, 220);

  /*
   * 折叠状态：{ 节点 id: true } 表示这个标题被收起来了。
   * 只放在内存里——重开软件就全部展开，免得"看不见的内容"让人以为丢了。
   */
  var collapsed = {};

  /** 层级深度：大纲 0 / 部分 1 / 步骤 2，用来做缩进与折叠判断 */
  function depthOf(n) {
    if (n.type === 'outline') return 0;
    if (n.type === 'part') return 1;
    return 2;
  }

  /** 第 i 个节点下面还有没有从属内容（没有就不画折叠箭头） */
  function hasChildren(nodes, i) {
    var d = depthOf(nodes[i]);
    for (var j = i + 1; j < nodes.length; j++) {
      var dj = depthOf(nodes[j]);
      if (dj > d) return true;
      if (dj <= d) return false;
    }
    return false;
  }

  function renderList() {
    var list = $('#nodeList');
    if (!list) return;
    if (!state.doc) { list.innerHTML = ''; return; }

    var nodes = state.doc.nodes;
    var num = numbering(state.doc);
    var html = [];
    var hideDeeperThan = -1;   /* 正在被折叠隐藏的层级 */

    nodes.forEach(function (n, i) {
      var depth = depthOf(n);

      /* 被上层折叠掉的内容直接跳过 */
      if (hideDeeperThan >= 0) {
        if (depth > hideDeeperThan) return;
        hideDeeperThan = -1;
      }

      var info = num[n.id] || { label: '' };
      var kids = hasChildren(nodes, i);
      var folded = !!(kids && collapsed[n.id]);
      if (folded) hideDeeperThan = depth;

      var cls = 'node-item d' + depth;
      if (TYPE_CLASS[n.type]) cls += ' ' + TYPE_CLASS[n.type];
      if (n.summary) cls += ' summary';
      if (n.id === state.selected) cls += ' on';

      var label = displayTitle(n);

      /* 副标题：有正文的显示正文开头，标题层显示类型说明 */
      var sub;
      if (SUB_TEXT[n.type]) sub = TT.t(SUB_TEXT[n.type]);
      else sub = textOf(n.html).slice(0, 28) || TT.t('node.noBody');

      /* 折叠箭头：只有带从属内容的标题层才有 */
      var foldBtn = kids
        ? '<button class="node-fold' + (folded ? ' folded' : '') + '" data-fold="' + n.id + '" title="' +
            esc(TT.t(folded ? 'node.unfold.tip' : 'node.fold.tip')) + '">' + (folded ? '▸' : '▾') + '</button>'
        : '<span class="node-fold-ph"></span>';

      html.push(
        '<div class="' + cls + '" data-id="' + n.id + '" draggable="true">' +
          '<span class="node-handle">⠿</span>' +
          foldBtn +
          '<span class="node-num">' + esc(info.label) + '</span>' +
          '<div class="node-text">' +
            '<div class="node-label">' + esc(label) + '</div>' +
            '<div class="node-sub">' + esc(sub) + '</div>' +
          '</div>' +
          (n.type === 'step'
            ? '<button class="node-sum' + (n.summary ? ' on' : '') + '" data-sum="' + n.id +
              '" title="' + esc(TT.t(n.summary ? 'node.toStep.tip' : 'node.toSummary.tip')) + '">Σ</button>'
            : '') +
          '<button class="node-del" data-del="' + n.id + '" title="' + esc(TT.t('node.delete.tip')) + '">×</button>' +
        '</div>'
      );
    });

    list.innerHTML = html.join('');
    updateStats();
  }

  /** 折叠 / 展开一个标题层 */
  function toggleFold(id) {
    if (collapsed[id]) delete collapsed[id];
    else collapsed[id] = true;
    renderList();
  }

  /** 一键全折叠 / 全展开（看按钮当前是哪种语气） */
  function toggleFoldAll() {
    var anyOpen = false;
    state.doc.nodes.forEach(function (n, i) {
      if (depthOf(n) < 2 && hasChildren(state.doc.nodes, i) && !collapsed[n.id]) anyOpen = true;
    });
    collapsed = {};
    if (!anyOpen) return renderList();
    state.doc.nodes.forEach(function (n, i) {
      if (depthOf(n) < 2 && hasChildren(state.doc.nodes, i)) collapsed[n.id] = true;
    });
    renderList();
  }

  /** 左下角统计：步骤数与字数（小结不计入步骤数） */
  function updateStats() {
    if (!state.doc) return;
    var steps = 0, words = 0;
    state.doc.nodes.forEach(function (n) {
      if (n.type === 'step' && !n.summary) steps++;
      words += textOf(n.html).replace(/\s/g, '').length + (n.title || '').trim().length;
    });
    var cnt = $('#nodeCount');
    if (cnt) cnt.textContent = state.doc.nodes.length;
    var st = $('#statText');
    if (st) st.textContent = TT.t('side.unit', { n: steps, w: words });
  }

  /* ════════════════════════ 6. 编辑画布渲染 ════════════════════════ */

  /** 把编辑区当前内容写回节点（切走 / 保存前都要调） */
  function syncEditorToDoc() {
    var n = currentNode();
    if (!n) return;
    n.title = $('#nodeTitle').value;
    if (hasBody(n.type)) n.html = $('#richBody').innerHTML;
  }

  /** 左上角的序号徽标：大纲=罗马数字，部分=1.1，小结=Σ，步骤=01 */
  function updateBadge() {
    var n = currentNode(), badge = $('#stepBadge');
    if (!badge) return;
    if (!n) { badge.hidden = true; return; }
    badge.hidden = false;
    var info = numbering(state.doc)[n.id] || { label: '' };
    badge.className = 'step-badge';
    if (n.type === 'outline') badge.classList.add('outline-badge');
    else if (n.type === 'part') badge.classList.add('part-badge');
    else if (n.summary) badge.classList.add('sum-badge');
    badge.textContent = info.label;
  }

  /** 把选中节点灌进编辑区 */
  function loadNodeIntoEditor() {
    var n = currentNode();
    var canvas = $('#canvas'), empty = $('#emptyState');
    if (!canvas) return;

    if (!n) {
      canvas.hidden = true;
      if (empty) empty.hidden = false;
      return;
    }
    canvas.hidden = false;
    if (empty) empty.hidden = true;

    var title = $('#nodeTitle');
    title.value = n.title || '';
    title.placeholder = TT.t(TITLE_PH[n.type] || TITLE_PH.step);

    var rich = $('#richBody');
    var hint = $('#sectionHint');
    var toolbar = $('#toolbar');

    if (hasBody(n.type)) {
      rich.hidden = false;
      if (hint) hint.hidden = true;
      if (toolbar) { toolbar.style.opacity = '1'; toolbar.style.pointerEvents = 'auto'; }
      var html = n.html || '';
      if (rich.innerHTML !== html) rich.innerHTML = html;
    } else {
      /* 部分 / 大纲只有标题，正文区隐藏并给一句说明 */
      rich.hidden = true;
      if (hint) hint.hidden = false;
      if (toolbar) { toolbar.style.opacity = '.45'; toolbar.style.pointerEvents = 'none'; }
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

  /* ════════════════════════ 7. 检查器渲染 ════════════════════════ */

  function renderInspector() {
    var d = state.doc;
    if (!d) return;
    /* 顶栏标题与右侧表单都跟着文档走（打开文件、恢复草稿后也要刷新） */
    var top = $('#docTitleInput');
    if (top && top.value !== (d.title || '')) top.value = d.title || '';
    $('#fTitle').value = d.title || '';
    $('#fSubtitle').value = d.subtitle || '';
    $('#fAuthor').value = d.author || '';
    $('#fVersion').value = d.version || '';
    $('#fDate').value = d.date || '';
    renderCover();
  }

  function renderCover() {
    var box = $('#coverPreview');
    if (!box) return;
    if (state.doc && state.doc.cover) {
      box.innerHTML = '<img src="' + esc(state.doc.cover) + '" alt="">';
    } else {
      box.innerHTML = '<em>' + esc(TT.t('insp.cover.none')) + '</em>';
    }
  }

  function updateStatus() {
    var pathEl = $('#filePath'), saveEl = $('#saveState');
    if (pathEl) {
      pathEl.textContent = state.path || TT.t('status.unsavedNew');
      pathEl.title = state.path || '';
    }
    if (saveEl) {
      saveEl.textContent = state.dirty ? TT.t('status.dirty')
        : (state.path ? TT.t('status.saved') : TT.t('status.unsaved'));
    }
    var t = state.doc && state.doc.title ? state.doc.title : TT.t('app.title.placeholder');
    document.title = t + ' — ' + TT.t('app.sub');
  }

  /* 窗口标题同步到任务栏（改得太频繁所以防抖） */
  var syncWindowTitle = debounce(function () {
    if (api && api.set_title) api.set_title((state.doc && state.doc.title) || '', TT.get());
  }, 400);

  /* ════════════════════════ 8. Toast 与模态框 ════════════════════════ */

  /** 右下角气泡提示；action 可带一个按钮（打开文件 / 打开所在文件夹） */
  function toast(msg, kind, action) {
    var box = $('#toasts');
    if (!box) return;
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
    }, action ? 9000 : 3200);
  }

  /**
   * 通用模态框。
   * opt: { title, html, buttons:[{label,value,kind}], width, enterSubmit, mount }
   * 注意：关闭时只把 mask 隐藏，不清理内容，所以调用方可以在 then 里
   * 继续读取表单控件的值（值还在 DOM 上）。
   */
  function showModal(opt) {
    return new Promise(function (resolve) {
      var mask = $('#modalMask'), boxEl = $('#modalBox');
      $('#modalTitle').textContent = opt.title || TT.t('dlg.notice');
      $('#modalBody').innerHTML = opt.html || '';
      boxEl.style.width = opt.width ? opt.width + 'px' : '';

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

      /* 回车认"主按钮"：优先实心的，其次危险色的（删除 / 清空那种确认框） */
      var primary = null;
      buttons.forEach(function (b) { if (!primary && b.kind === 'solid') primary = b; });
      if (!primary) {
        buttons.forEach(function (b) { if (!primary && b.kind === 'dang') primary = b; });
      }
      var enterValue = primary ? primary.value : '__ok';

      mask.hidden = false;

      function onKey(e) {
        if (e.key === 'Escape') { e.preventDefault(); done(undefined); return; }
        if (e.key === 'Enter' && (opt.enterSubmit || e.ctrlKey || e.metaKey)) {
          /* 文本框里回车默认不提交时（如 textarea），保持原样 */
          var t = e.target;
          if (t && t.tagName === 'TEXTAREA' && !(e.ctrlKey || e.metaKey)) return;
          if (e.key === 'Enter' && t && t.tagName === 'SELECT') return;
          /* 别让这一下回车再漏进正文编辑器里换行 */
          e.preventDefault();
          done(enterValue);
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

  /** 单行文本输入对话框，返回输入值或 null */
  function askText(title, placeholder, defaultValue) {
    return showModal({
      title: title,
      html: '<div class="form-row"><input id="mInput" type="text" placeholder="' +
        esc(placeholder || '') + '" value="' + esc(defaultValue || '') + '"></div>',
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

  /* ════════════════════════ 9. 内容块增删改 ════════════════════════ */

  /** 把某个位置上面的标题层全部展开，保证这个位置看得见 */
  function expandFor(idx) {
    var nodes = state.doc.nodes;
    for (var i = idx - 1; i >= 0; i--) {
      var d = depthOf(nodes[i]);
      if (d < 2) delete collapsed[nodes[i].id];
      if (d === 0) break;
    }
  }

  /**
   * 新增内容块。落点按层级规则算，保证加完还是 大纲 > 部分 > 步骤：
   *   大纲 → 追加到最末尾
   *   部分 → 追加到当前大纲的最后（没有大纲就先补一个）
   *   步骤 → 落在当前部分里；当前选中的是步骤就紧跟它后面
   */
  function addNode(type) {
    syncEditorToDoc();
    var nodes = state.doc.nodes;
    var sel = nodeIndex(state.selected);
    var node = blankNode(type);
    var at = nodes.length;

    if (type === 'outline') {
      at = nodes.length;
    } else if (type === 'part') {
      var oi = parentIndexOf(nodes, sel < 0 ? nodes.length - 1 : sel, 'outline');
      if (oi < 0) {                        /* 一个纲都没有：先垫一个 */
        var no = blankNode('outline');
        nodes.push(no);
        oi = nodes.length - 1;
      }
      at = blockRange(nodes, oi)[1];
    } else {
      var pi = parentIndexOf(nodes, sel < 0 ? nodes.length - 1 : sel, 'part');
      if (pi < 0) {                        /* 这一层还没有部分：补一个大纲 + 部分 */
        var oi2 = parentIndexOf(nodes, sel < 0 ? nodes.length - 1 : sel, 'outline');
        if (oi2 < 0) { nodes.push(blankNode('outline')); oi2 = nodes.length - 1; }
        var np = blankNode('part');
        at = blockRange(nodes, oi2)[1];
        nodes.splice(at, 0, np);
        pi = at;
        at = pi + 1;
      } else if (nodes[sel] && nodes[sel].type === 'step') {
        at = sel + 1;                      /* 紧跟在选中的步骤后面 */
      } else {
        at = blockRange(nodes, pi)[1];      /* 这个部分的末尾 */
      }
    }

    nodes.splice(at, 0, node);
    sanitize(state.doc);
    state.selected = node.id;
    markDirty();
    expandFor(nodeIndex(node.id));
    loadNodeIntoEditor();
    renderList();
    renderInspector();
    updateStatus();
    setTimeout(function () {
      var t = $('#nodeTitle');
      if (t) t.focus();
      var sc = $('#canvasScroll');
      if (sc) sc.scrollTo({ top: 0, behavior: 'smooth' });
    }, 30);
  }

  /** 某类型的节点总数 */
  function countType(type) {
    var c = 0;
    (state.doc.nodes || []).forEach(function (n) { if (n.type === type) c++; });
    return c;
  }

  /** 清空一个节点，但保留它的类型与编号（"替换为空白的"） */
  function blankOut(n) {
    n.title = '';
    n.html = '';
    n.images = [];
    n.tip = { kind: '', text: '' };
    n.summary = false;
  }

  function deleteNode(id) {
    var idx = nodeIndex(id);
    if (idx < 0) return;
    var nodes = state.doc.nodes;
    var n = nodes[idx];
    var label = displayTitle(n);
    var range = blockRange(nodes, idx);       /* 部分 / 大纲连同里面的内容一起删 */
    var kids = range[1] - range[0] - 1;
    /* 整篇只剩一个大纲 / 一个部分时删不掉：把它清空成空白，结构留着 */
    var lastOne = (n.type === 'outline' || n.type === 'part') && countType(n.type) <= 1;
    var body;
    if (lastOne) body = TT.t('dlg.clear.body.' + n.type, { name: esc(label) });
    else if (kids > 0) body = TT.t('dlg.del.bodyBlock', { name: esc(label), n: kids });
    else body = TT.t('dlg.del.body', { name: esc(label) });

    showModal({
      title: TT.t(lastOne ? 'dlg.clear.title' : 'dlg.del.title'),
      html: body + '<p class="dlg-hint">' +
        esc(TT.t(lastOne ? 'dlg.clear.enterHint' : 'dlg.enterHint')) + '</p>',
      enterSubmit: true,
      buttons: [
        { label: TT.t('dlg.cancel'), value: false },
        { label: TT.t(lastOne ? 'dlg.clear.btn' : 'dlg.del.btn'), value: true, kind: 'dang' }
      ]
    }).then(function (ok) {
      if (!ok) return;
      if (lastOne) {
        blankOut(n);
        state.selected = n.id;
        markDirty();
        loadNodeIntoEditor();
        renderList();
        renderInspector();
        updateStatus();
        toast(TT.t('toast.clearedBlank'));
        return;
      }
      nodes.splice(range[0], range[1] - range[0]);
      sanitize(state.doc);                     /* 删空了就补回空骨架 */
      if (!nodeIndex(state.selected)) {
        var next = state.doc.nodes[Math.min(idx, state.doc.nodes.length - 1)];
        state.selected = next ? next.id : null;
      }
      var keep = currentNode();
      state.selected = keep ? keep.id : null;
      markDirty();
      loadNodeIntoEditor();
      renderList();
      renderInspector();
      updateStatus();
      toast(TT.t('toast.deleted'));
    });
  }

  /** 同一层里换位置：只跟同深度的兄弟换，块（含子内容）整体搬 */
  function moveNode(id, delta) {
    var nodes = state.doc.nodes;
    var idx = nodeIndex(id);
    if (idx < 0) return;
    var depth = depthOf(nodes[idx]);

    /* 找同深度的前 / 后一个兄弟 */
    var to = -1;
    for (var i = idx + delta; i >= 0 && i < nodes.length; i += delta) {
      var d = depthOf(nodes[i]);
      if (d === depth) { to = i; break; }
      if (d < depth) break;                 /* 出了自己这一层，说明没有兄弟了 */
    }
    if (to < 0) return;

    syncEditorToDoc();
    var a = blockRange(nodes, idx);
    var b = blockRange(nodes, to);
    var blockA = nodes.splice(a[0], a[1] - a[0]);
    var shift = blockA.length;
    var insertAt = delta > 0 ? b[1] - shift : b[0];
    nodes.splice(insertAt, 0, ...blockA);
    sanitize(state.doc);
    markDirty();
    renderList();
    loadNodeIntoEditor();
    updateBadge();
  }

  /** 复制：连同子内容一起复制，插在原块后面 */
  function duplicateNode(id) {
    var nodes = state.doc.nodes;
    var idx = nodeIndex(id);
    if (idx < 0) return;
    syncEditorToDoc();
    var range = blockRange(nodes, idx);
    var copies = nodes.slice(range[0], range[1]).map(function (n) {
      var c = JSON.parse(JSON.stringify(n));
      c.id = uid();
      return c;
    });
    nodes.splice(range[1], 0, ...copies);
    sanitize(state.doc);
    state.selected = copies[0].id;
    markDirty();
    loadNodeIntoEditor();
    renderList();
    renderInspector();
    updateStatus();
    toast(TT.t('toast.duplicated'));
  }

  /** 步骤 ↔ 小结：把这一步标记成小结，或者改回来 */
  function toggleSummary(id) {
    var idx = nodeIndex(id);
    if (idx < 0) return;
    var n = state.doc.nodes[idx];
    if (n.type !== 'step') return;
    syncEditorToDoc();
    n.summary = !n.summary;
    markDirty();
    loadNodeIntoEditor();
    renderList();
    renderInspector();
    toast(TT.t(n.summary ? 'toast.markedSummary' : 'toast.markedStep'));
  }

  /* ── 脏标记与自动保存 ── */

  var autosaveTimer = null;
  function markDirty() {
    if (!state.dirty) {
      state.dirty = true;
      var dot = $('#dirtyDot');
      if (dot) dot.hidden = false;
    }
    updateStatus();
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(function () {
      if (api && state.doc) {
        try { api.autosave(JSON.stringify(state.doc)); } catch (e) { /* 忽略 */ }
      }
    }, 2500);
  }
  function markClean() {
    state.dirty = false;
    var dot = $('#dirtyDot');
    if (dot) dot.hidden = true;
    updateStatus();
  }

  /* ═══════════════════ 10. 富文本与原子块（公式 / 图表 / 表格） ═══════════════════ */

  /*
   * 光标位置记忆：
   * 点工具条或弹对话框会让编辑区失去焦点、DOM 选区丢失。
   * 所以打开对话框前先把 Range 存下来，插入内容前再恢复，保证插在用户想插的地方。
   */
  var savedRange = null;

  function saveSelection() {
    var sel = window.getSelection();
    var rich = $('#richBody');
    if (!sel || !sel.rangeCount || !rich) return;
    var r = sel.getRangeAt(0);
    if (rich.contains(r.startContainer) || rich === r.startContainer) {
      savedRange = r.cloneRange();
    }
  }

  function restoreSelection() {
    var rich = $('#richBody');
    if (!rich) return false;
    rich.focus();
    if (!savedRange) return false;
    var sel = window.getSelection();
    try {
      sel.removeAllRanges();
      sel.addRange(savedRange);
      return true;
    } catch (e) { return false; }
  }

  /** 在光标处插入一段 HTML（原子块、表格、图片、链接都走这里） */
  function insertHTMLAtCaret(html) {
    var rich = $('#richBody');
    if (!rich) return;
    restoreSelection();
    rich.focus();
    var ok = false;
    try { ok = document.execCommand('insertHTML', false, html); } catch (e) { ok = false; }
    if (!ok) {
      /* 兜底：execCommand 不支持时直接追加到末尾 */
      rich.insertAdjacentHTML('beforeend', html);
    }
    syncRich();
  }

  function syncRich() {
    var n = currentNode();
    if (!n || !hasBody(n.type)) return;
    n.html = $('#richBody').innerHTML;
    markDirty();
    refreshListSoon();
  }

  function execCmd(cmd, arg) {
    var rich = $('#richBody');
    if (!rich) return;
    rich.focus();
    try { document.execCommand(cmd, false, arg || null); } catch (e) {
      reportFatal('execCommand failed: ' + cmd);
    }
    syncRich();
    updateToolState();
  }

  function updateToolState() {
    try {
      $$('#toolbar .tb[data-cmd]').forEach(function (b) {
        var on = false;
        try { on = document.queryCommandState(b.dataset.cmd); } catch (e) { /* 忽略 */ }
        b.classList.toggle('on', !!on);
      });
    } catch (e) { /* 忽略 */ }
  }

  /* ────────────────────────── 公式（KaTeX） ────────────────────────── */

  /** 把 LaTeX 渲染成原子块 HTML；语法错误时退化为源码显示 */
  function mathHTML(tex, block) {
    var rendered;
    if (window.katex) {
      try {
        rendered = katex.renderToString(tex, {
          throwOnError: true,
          displayMode: !!block,
          output: 'html'
        });
      } catch (e) {
        rendered = '<span class="fallback">' + esc(tex) + '</span>';
      }
    } else {
      /* KaTeX 没加载成功时也要能存文本，不丢内容 */
      rendered = '<span class="fallback">' + esc(tex) + '</span>';
    }
    var tag = block ? 'div' : 'span';
    return '<' + tag + ' class="' + (block ? 'math-block' : 'math-node') + '"' +
      ' contenteditable="false" data-tex="' + esc(tex) + '" data-block="' + (block ? '1' : '0') + '">' +
      rendered + '</' + tag + '>';
  }

  /**
   * 公式对话框。opt.el 传入了就表示在编辑已有公式（原地替换）。
   */
  function openMathDialog(opt) {
    opt = opt || {};
    var old = opt.el || null;
    var initTex = old ? old.getAttribute('data-tex') || '' : '';
    var initBlock = old ? old.getAttribute('data-block') === '1' : false;

    var html = [
      '<div class="form-row">',
        '<label>' + esc(TT.t('math.title')) + '</label>',
        '<div class="seg" id="mMathMode" style="margin-bottom:0">',
          '<button data-mode="inline"' + (initBlock ? '' : ' class="on"') + '>' + esc(TT.t('math.inline')) + '</button>',
          '<button data-mode="block"' + (initBlock ? ' class="on"' : '') + '>' + esc(TT.t('math.block')) + '</button>',
        '</div>',
      '</div>',
      '<div class="form-row">',
        '<label>' + esc(TT.t('math.tex')) + '</label>',
        '<textarea id="mTex" rows="3" placeholder="' + esc(TT.t('math.tex.ph')) + '">' + esc(initTex) + '</textarea>',
        '<div class="form-hint">' + esc(TT.t('math.hint')) + '</div>',
      '</div>',
      '<div class="form-row">',
        '<label>' + esc(TT.t('math.preview')) + '</label>',
        '<div class="math-preview" id="mMathPrev"></div>',
      '</div>'
    ].join('');

    var mode = initBlock ? 'block' : 'inline';

    function refresh() {
      var tex = ($('#mTex').value || '').trim();
      var box = $('#mMathPrev');
      if (!tex) {
        box.className = 'math-preview';
        box.textContent = TT.t('math.empty');
        return true;
      }
      if (!window.katex) {
        box.className = 'math-preview err';
        box.textContent = TT.t('math.error');
        return false;
      }
      try {
        box.className = 'math-preview';
        box.innerHTML = katex.renderToString(tex, { throwOnError: true, displayMode: mode === 'block', output: 'html' });
        return true;
      } catch (e) {
        box.className = 'math-preview err';
        box.textContent = TT.t('math.error');
        return false;
      }
    }

    return showModal({
      title: old ? TT.t('math.edit') : TT.t('math.title'),
      width: 440,
      html: html,
      buttons: [
        { label: TT.t('dlg.cancel'), value: undefined },
        { label: TT.t('dlg.insert'), value: '__ok', kind: 'solid' }
      ],
      mount: function () {
        $$('#mMathMode button').forEach(function (b) {
          b.onclick = function () {
            mode = b.dataset.mode;
            $$('#mMathMode button').forEach(function (x) { x.classList.toggle('on', x === b); });
            refresh();
            $('#mTex').focus();
          };
        });
        $('#mTex').addEventListener('input', refresh);
        refresh();
        $('#mTex').focus();
      }
    }).then(function (v) {
      if (v !== '__ok') return;
      var tex = ($('#mTex').value || '').trim();
      if (!tex) { toast(TT.t('toast.texEmpty'), 'err'); return; }
      var block = mode === 'block';
      var html2 = mathHTML(tex, block);

      if (old) {
        /* 编辑已有公式：直接换掉原节点 */
        old.insertAdjacentHTML('beforebegin', html2);
        old.parentNode.removeChild(old);
        syncRich();
      } else {
        insertHTMLAtCaret(html2 + (block ? '<p><br></p>' : ''));
        toast(TT.t('toast.mathInserted'));
      }
    });
  }

  /* ────────────────────────── 统计图（纯 SVG） ────────────────────────── */

  /** 把 "名称, 数值" 的每行文本解析成数据数组 */
  function parseChartData(text) {
    var lines = String(text || '').split(/\r?\n/);
    var items = [];
    for (var i = 0; i < lines.length; i++) {
      var raw = lines[i].trim();
      if (!raw) continue;
      var cut = raw.split(/[,，\t]+/);
      if (cut.length < 2) return { error: { n: i + 1, line: raw } };
      var v = Number(String(cut[1]).replace(/[^0-9.\-]/g, ''));
      if (!isFinite(v)) return { error: { n: i + 1, line: raw } };
      items.push({ label: String(cut[0]).trim(), value: v });
    }
    return { items: items };
  }

  /** 把数据序列化回可编辑的文本 */
  function chartDataText(items) {
    return (items || []).map(function (it) { return it.label + ', ' + it.value; }).join('\n');
  }

  /** 生成图表的原子块 HTML */
  function chartHTML(type, items, caption) {
    var svg = window.TutChart ? TutChart.render({ type: type, items: items, caption: caption }) : '';
    return '<figure class="chart-node" contenteditable="false"' +
      ' data-chart-type="' + esc(type) + '"' +
      ' data-chart-items="' + esc(JSON.stringify(items)) + '"' +
      ' data-caption="' + esc(caption || '') + '">' +
      svg +
      (caption ? '<figcaption>' + esc(caption) + '</figcaption>' : '') +
      '</figure>';
  }

  /**
   * 图表对话框。opt.el 传入时表示编辑已有图表。
   */
  function openChartDialog(opt) {
    opt = opt || {};
    var old = opt.el || null;
    var initType = 'bar', initItems = [], initCaption = '';

    if (old) {
      initType = old.getAttribute('data-chart-type') || 'bar';
      initCaption = old.getAttribute('data-caption') || '';
      try { initItems = JSON.parse(old.getAttribute('data-chart-items') || '[]'); } catch (e) { initItems = []; }
    }

    var typeOpts = ['bar', 'line', 'pie', 'donut'].map(function (t) {
      return '<option value="' + t + '"' + (t === initType ? ' selected' : '') + '>' +
        esc(TT.t('chart.type.' + t)) + '</option>';
    }).join('');

    var html = [
      '<div class="form-row">',
        '<label>' + esc(TT.t('chart.type')) + '</label>',
        '<select id="mChartType">' + typeOpts + '</select>',
      '</div>',
      '<div class="form-row">',
        '<label>' + esc(TT.t('chart.data')) + '</label>',
        '<textarea id="mChartData" rows="5" placeholder="' + esc(TT.t('chart.data.ph')) + '">' +
          esc(chartDataText(initItems)) + '</textarea>',
        '<div class="form-hint">' + esc(TT.t('chart.hint')) + '</div>',
      '</div>',
      '<div class="form-row">',
        '<label>' + esc(TT.t('chart.caption')) + '</label>',
        '<input id="mChartCap" type="text" value="' + esc(initCaption) + '">',
      '</div>',
      '<div class="form-row">',
        '<label>' + esc(TT.t('math.preview')) + '</label>',
        '<div class="math-preview" id="mChartPrev" style="display:block;min-height:80px"></div>',
      '</div>'
    ].join('');

    function refresh() {
      var box = $('#mChartPrev');
      var parsed = parseChartData($('#mChartData').value);
      if (parsed.error) {
        box.className = 'math-preview err';
        box.textContent = TT.t('chart.badLine', { n: parsed.error.n, line: parsed.error.line });
        return null;
      }
      if (!parsed.items.length) {
        box.className = 'math-preview err';
        box.textContent = TT.t('chart.empty');
        return null;
      }
      box.className = 'math-preview';
      box.innerHTML = window.TutChart
        ? TutChart.render({
            type: $('#mChartType').value,
            items: parsed.items,
            caption: $('#mChartCap').value.trim()
          })
        : '';
      return parsed.items;
    }

    return showModal({
      title: old ? TT.t('chart.edit') : TT.t('chart.title'),
      width: 480,
      html: html,
      buttons: [
        { label: TT.t('dlg.cancel'), value: undefined },
        { label: TT.t('dlg.insert'), value: '__ok', kind: 'solid' }
      ],
      mount: function () {
        $('#mChartType').onchange = refresh;
        $('#mChartCap').addEventListener('input', debounce(refresh, 300));
        $('#mChartData').addEventListener('input', debounce(refresh, 300));
        refresh();
        $('#mChartData').focus();
      }
    }).then(function (v) {
      if (v !== '__ok') return;
      var parsed = parseChartData($('#mChartData').value);
      if (parsed.error) {
        toast(TT.t('chart.badLine', { n: parsed.error.n, line: parsed.error.line }), 'err');
        return;
      }
      if (!parsed.items.length) { toast(TT.t('chart.empty'), 'err'); return; }

      var html2 = chartHTML($('#mChartType').value, parsed.items, $('#mChartCap').value.trim());
      if (old) {
        old.insertAdjacentHTML('beforebegin', html2);
        old.parentNode.removeChild(old);
        syncRich();
      } else {
        insertHTMLAtCaret(html2 + '<p><br></p>');
        toast(TT.t('toast.chartInserted'));
      }
    });
  }

  /* ────────────────────────── 表格 ────────────────────────── */

  function tableHTML(rows, cols, withHeader) {
    var h = ['<table>'];
    var r, c;
    if (withHeader) {
      h.push('<thead><tr>');
      for (c = 1; c <= cols; c++) h.push('<th><br></th>');
      h.push('</tr></thead>');
    }
    h.push('<tbody>');
    for (r = 1; r <= rows; r++) {
      h.push('<tr>');
      for (c = 1; c <= cols; c++) h.push('<td><br></td>');
      h.push('</tr>');
    }
    h.push('</tbody></table>');
    return h.join('');
  }

  function openTableDialog() {
    var html = [
      '<div class="form-row">',
        '<div class="form-2col">',
          '<div><label>' + esc(TT.t('table.rows')) + '</label>' +
            '<input id="mTableRows" type="number" min="1" max="40" value="3"></div>',
          '<div><label>' + esc(TT.t('table.cols')) + '</label>' +
            '<input id="mTableCols" type="number" min="1" max="12" value="3"></div>',
        '</div>',
      '</div>',
      '<label class="chk"><input type="checkbox" id="mTableHeader" checked>' +
        '<span class="chk-text">' + esc(TT.t('table.header')) + '</span></label>',
      '<div class="form-hint">' + esc(TT.t('table.hint')) + '</div>'
    ].join('');

    return showModal({
      title: TT.t('table.title'),
      width: 380,
      html: html,
      enterSubmit: true,
      buttons: [
        { label: TT.t('dlg.cancel'), value: undefined },
        { label: TT.t('dlg.insert'), value: '__ok', kind: 'solid' }
      ],
      mount: function () { $('#mTableRows').focus(); $('#mTableRows').select(); }
    }).then(function (v) {
      if (v !== '__ok') return;
      var rows = Math.max(1, Math.min(40, parseInt($('#mTableRows').value, 10) || 3));
      var cols = Math.max(1, Math.min(12, parseInt($('#mTableCols').value, 10) || 3));
      var header = $('#mTableHeader').checked;
      insertHTMLAtCaret(tableHTML(rows, cols, header) + '<p><br></p>');
      toast(TT.t('toast.tableInserted'));
    });
  }

  /* ────────────────────────── 图片 ────────────────────────── */

  /** 压缩图片成 dataURL，避免项目文件无限膨胀 */
  function compressImage(file, maxW, quality) {
    maxW = maxW || 1240;
    quality = quality || 0.86;
    return new Promise(function (resolve) {
      var img = new Image();
      var url = URL.createObjectURL(file);
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight;
        if (!w || !h) { URL.revokeObjectURL(url); resolve(null); return; }
        if (w > maxW) { h = Math.round(h * maxW / w); w = maxW; }
        var cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        var ctx = cv.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        resolve(cv.toDataURL('image/jpeg', quality));
      };
      img.onerror = function () { URL.revokeObjectURL(url); resolve(null); };
      img.src = url;
    });
  }

  function insertImageFile(file) {
    return compressImage(file).then(function (dataUrl) {
      if (!dataUrl) return false;
      insertHTMLAtCaret(
        '<figure class="shot-img"><img src="' + dataUrl + '" alt="">' +
        '<figcaption data-placeholder="' + esc(TT.t('canvas.caption.ph')) + '"></figcaption>' +
        '</figure><p><br></p>'
      );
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

  /* ═══════════════════ 11. 保存 / 导出 / 打开 / 预览 ═══════════════════ */

  function docPayload() {
    syncEditorToDoc();
    return JSON.stringify(state.doc);
  }

  function doSave(saveAs) {
    if (!api) {
      toast(TT.t('toast.desktopOnly', { feature: TT.t('btn.save') }), 'err');
      return Promise.resolve(false);
    }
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

  /* 导出用的背景图暂存（对话框里选的图片） */
  var bgPickCallback = null;

  /** 触发背景图片选择；选好后回调压缩过的 dataURL */
  function pickBgImage(cb) {
    bgPickCallback = cb;
    var p = $('#bgPicker');
    p.value = '';
    p.click();
  }

  /** 三态层级选择器已经合并成一个：只有"自动"和"始终显示" */
  function levelSelect(sel) {
    return ['auto', 'show'].map(function (v) {
      return '<option value="' + v + '"' + (v === sel ? ' selected' : '') + '>' +
        esc(TT.t('export.level.' + v)) + '</option>';
    }).join('');
  }

  /**
   * 导出选项对话框：水印、目录、层级、背景。
   * 选项会写回 settings.export，下次打开还记得。
   */
  function openExportDialog() {
    var op = settings.export;
    var bg = op.bg || { type: 'none', color: '#eef2f6', image: '' };

    var html = [
      '<p class="form-hint" style="margin:-6px 0 14px">' + esc(TT.t('export.subtitle')) + '</p>',

      /* 背景 */
      '<div class="form-row">',
        '<label>' + esc(TT.t('export.bg')) + '</label>',
        '<select id="exBgType">',
          '<option value="none"' + (bg.type === 'none' ? ' selected' : '') + '>' + esc(TT.t('export.bg.none')) + '</option>',
          '<option value="color"' + (bg.type === 'color' ? ' selected' : '') + '>' + esc(TT.t('export.bg.color')) + '</option>',
          '<option value="image"' + (bg.type === 'image' ? ' selected' : '') + '>' + esc(TT.t('export.bg.image')) + '</option>',
        '</select>',
        '<div class="color-row" id="exBgColorRow" style="margin-top:8px"' + (bg.type === 'color' ? '' : ' hidden') + '>',
          '<input type="color" id="exBgColor" value="' + esc(bg.color || '#eef2f6') + '">',
          '<input type="text" class="hex" id="exBgHex" value="' + esc(bg.color || '#eef2f6') + '">',
        '</div>',
        '<div id="exBgImgRow" style="margin-top:8px"' + (bg.type === 'image' ? '' : ' hidden') + '>',
          '<div class="color-row">',
            '<button class="btn tiny" id="exBgPick" type="button">' + esc(TT.t('export.bg.pick')) + '</button>',
            '<button class="btn tiny ghost" id="exBgClear" type="button">' + esc(TT.t('export.bg.clear')) + '</button>',
            '<span class="form-hint" id="exBgName" style="margin:0"></span>',
          '</div>',
          '<div class="form-hint">' + esc(TT.t('export.bg.tip')) + '</div>',
        '</div>',
        '<input type="hidden" id="exBgImgData" value="' + esc(bg.image || '') + '">',
      '</div>',

      /* 标题层：一个选项搞定两级 */
      '<div class="form-row">',
        '<label>' + esc(TT.t('export.level')) + '</label>',
        '<select id="exLevel">' + levelSelect(op.level) + '</select>',
        '<div class="form-hint">' + esc(TT.t('export.level.desc')) + '</div>',
      '</div>',

      /* 开关 */
      '<label class="chk"><input type="checkbox" id="exWatermark"' + (op.watermark ? ' checked' : '') + '>' +
        '<span class="chk-text">' + esc(TT.t('export.watermark')) +
        '<small>' + esc(TT.t('export.watermark.desc')) + '</small></span></label>',

      '<label class="chk"><input type="checkbox" id="exToc"' + (op.toc ? ' checked' : '') + '>' +
        '<span class="chk-text">' + esc(TT.t('export.toc')) +
        '<small>' + esc(TT.t('export.toc.desc')) + '</small></span></label>'
    ].join('');

    function syncBgRows() {
      var t = $('#exBgType').value;
      $('#exBgColorRow').hidden = t !== 'color';
      $('#exBgImgRow').hidden = t !== 'image';
    }

    function setName() {
      var v = $('#exBgImgData').value;
      $('#exBgName').textContent = v ? '✓' : '';
    }

    return showModal({
      title: TT.t('export.title'),
      width: 470,
      html: html,
      buttons: [
        { label: TT.t('dlg.cancel'), value: undefined },
        { label: TT.t('export.confirm'), value: '__ok', kind: 'solid' }
      ],
      mount: function () {
        syncBgRows();
        setName();

        $('#exBgType').onchange = syncBgRows;

        /* 颜色：颜色选择器与十六进制输入框互相同步 */
        var c = $('#exBgColor'), hex = $('#exBgHex');
        c.oninput = function () { hex.value = c.value; };
        hex.oninput = function () {
          if (/^#[0-9a-fA-F]{6}$/.test(hex.value)) c.value = hex.value;
        };

        $('#exBgPick').onclick = function () {
          pickBgImage(function (f) {
            compressImage(f, 1600, 0.8).then(function (url) {
              if (!url) { toast(TT.t('toast.imgUnreadable'), 'err'); return; }
              $('#exBgImgData').value = url;
              setName();
              toast(TT.t('toast.bgSet'));
            });
          });
        };
        $('#exBgClear').onclick = function () {
          $('#exBgImgData').value = '';
          setName();
        };
      }
    }).then(function (v) {
      if (v !== '__ok') return false;

      /* 读回选项并写进 settings */
      var type = $('#exBgType').value;
      var color = (/^#[0-9a-fA-F]{6}$/.test($('#exBgHex').value)) ? $('#exBgHex').value : $('#exBgColor').value;
      var img = $('#exBgImgData').value || '';
      if (type === 'image' && !img) type = 'none';
      if (type === 'color' && !color) type = 'none';

      settings.export = {
        watermark: $('#exWatermark').checked,
        toc: $('#exToc').checked,
        level: $('#exLevel').value,
        bg: { type: type, color: color, image: img }
      };
      saveSettingsSoon();
      return doExport(settings.export);
    });
  }

  /** 真正调用后端导出 */
  function doExport(opts) {
    if (!api) {
      toast(TT.t('toast.desktopOnly', { feature: TT.t('btn.export') }), 'err');
      return Promise.resolve(false);
    }
    return callApi('export_html', docPayload(), TT.get(), JSON.stringify(opts || settings.export))
      .then(function (res) {
        if (!res || res.cancel) return false;
        if (!res.ok) { toast(res.msg || TT.t('toast.exportFail'), 'err'); return false; }
        toast(TT.t('toast.exportOk', { path: res.path }), 'ok', {
          label: TT.t('action.open'), kind: 'open', path: res.path
        });
        return true;
      }).catch(function (e) {
        reportFatal('导出异常: ' + (e && e.message ? e.message : e));
        toast(TT.t('toast.exportFail'), 'err');
        return false;
      });
  }

  function doOpen() {
    if (!api) {
      toast(TT.t('toast.desktopOnly', { feature: TT.t('btn.open') }), 'err');
      return Promise.resolve();
    }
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

  /** 有未保存改动时先问一句再做下一步 */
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
      state.selected = state.doc.nodes[state.doc.nodes.length - 1].id;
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

  /* 预览：直接把导出用的 HTML 塞进 iframe */
  function buildPreviewHTML() {
    return callApi('build_preview', docPayload(), TT.get(), JSON.stringify(settings.export));
  }

  function openPreview() {
    if (!api) {
      toast(TT.t('toast.desktopOnly', { feature: TT.t('btn.preview') }), 'err');
      return;
    }
    buildPreviewHTML().then(function (html) {
      $('#previewFrame').srcdoc = html;
      $('#previewLayer').hidden = false;
      state.mode = 'preview';
    }).catch(function (e) { reportFatal('预览异常: ' + e); });
  }

  function closePreview() {
    $('#previewLayer').hidden = true;
    state.mode = 'edit';
    $('#previewFrame').srcdoc = '';
  }

  /* ════════════════════════ 12. 事件绑定 ════════════════════════ */

  function bindEvents() {
    /* ── 顶栏 ── */
    $('#btnSave').onclick = function () { doSave(false); };
    $('#btnSaveAs').onclick = function () { doSave(true); };
    $('#btnExport').onclick = openExportDialog;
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
      buildPreviewHTML().then(function (html) { $('#previewFrame').srcdoc = html; })
        .catch(function (e) { reportFatal('预览异常: ' + e); });
    };

    /* ── 设置面板 ── */
    $('#btnSettings').onclick = function () {
      $('#settingMask').hidden = false;
      applyTheme();
      $$('#langCards .lang-card').forEach(function (c) {
        c.classList.toggle('on', c.getAttribute('data-lang') === TT.get());
      });
      refreshUpdateUI();
    };
    $('#btnSettingClose').onclick = function () { $('#settingMask').hidden = true; };
    $('#settingMask').addEventListener('mousedown', function (e) {
      if (e.target === $('#settingMask')) $('#settingMask').hidden = true;
    });

    /* 自动更新开关 + 手动检查 */
    $('#setAutoUpdate').onchange = function () {
      settings.update = settings.update || {};
      settings.update.check = !!$('#setAutoUpdate').checked;
      saveSettingsSoon();
      if (settings.update.check) autoUpdateCheck(false);
    };
    $('#btnCheckUpdate').onclick = function () { autoUpdateCheck(true); };

    $$('#langCards .lang-card').forEach(function (c) {
      c.onclick = function () {
        var lang = c.getAttribute('data-lang');
        $$('#langCards .lang-card').forEach(function (x) { x.classList.toggle('on', x === c); });
        TT.set(lang);   /* 会触发 __onLangChanged → 刷新界面 + 通知后端 */
      };
    });

    $$('#themeCards .theme-card').forEach(function (c) {
      c.onclick = function () {
        setTheme(c.getAttribute('data-theme-value'));
        toast(TT.t('toast.themeChanged'));
      };
    });

    /* ── 文档标题（顶栏输入框） ── */
    var titleInput = $('#docTitleInput');
    titleInput.addEventListener('input', function () {
      state.doc.title = titleInput.value;
      $('#fTitle').value = titleInput.value;
      markDirty();
      syncWindowTitle();
      updateStatus();
    });

    /* ── 大纲列表：点击、删除、折叠、拖拽排序 ── */
    var list = $('#nodeList');
    list.addEventListener('click', function (e) {
      var fold = e.target.closest('[data-fold]');
      if (fold) { e.stopPropagation(); toggleFold(fold.getAttribute('data-fold')); return; }
      var del = e.target.closest('[data-del]');
      if (del) { e.stopPropagation(); deleteNode(del.getAttribute('data-del')); return; }
      var sum = e.target.closest('[data-sum]');
      if (sum) { e.stopPropagation(); toggleSummary(sum.getAttribute('data-sum')); return; }
      var item = e.target.closest('.node-item');
      if (item) selectNode(item.dataset.id);
    });

    var dragId = null;
    list.addEventListener('dragstart', function (e) {
      var item = e.target.closest('.node-item');
      if (!item) return;
      dragId = item.dataset.id;
      item.classList.add('dragging');
      try { e.dataTransfer.setData('text/plain', dragId); } catch (err) { /* 忽略 */ }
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
      var nodes = state.doc.nodes;
      var from = nodeIndex(dragId);
      var target = nodeIndex(item.dataset.id);
      if (from < 0 || target < 0 || from === target) return;
      /* 只允许同层之间换位置，这样层级永远不会被拖乱 */
      if (depthOf(nodes[from]) !== depthOf(nodes[target])) return;

      syncEditorToDoc();
      var a = blockRange(nodes, from);
      var block = nodes.splice(a[0], a[1] - a[0]);
      var tb = blockRange(nodes, nodeIndex(item.dataset.id));
      var rr = item.getBoundingClientRect();
      var at = e.clientY >= rr.top + rr.height / 2 ? tb[1] : tb[0];
      nodes.splice(at, 0, ...block);
      sanitize(state.doc);
      markDirty();
      renderList();
      updateBadge();
    });

    /* ── 添加内容块：步骤 / 部分 / 大纲（小结由步骤切换而来） ── */
    $('#btnAddStep').onclick = function () { addNode('step'); };
    $('#btnAddPart').onclick = function () { addNode('part'); };
    $('#btnAddOutline').onclick = function () { addNode('outline'); };
    $('#btnEmptyAdd').onclick = function () { addNode('step'); };
    $('#btnFoldAll').onclick = toggleFoldAll;

    /* ── 编辑区标题 ── */
    $('#nodeTitle').addEventListener('input', function () {
      var n = currentNode();
      if (!n) return;
      n.title = $('#nodeTitle').value;
      markDirty();
      refreshListSoon();
    });
    $('#nodeTitle').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        var rich = $('#richBody');
        if (!rich.hidden) rich.focus();
      }
    });

    /* ── 富文本区 ── */
    var rich = $('#richBody');
    rich.addEventListener('input', syncRich);
    rich.addEventListener('keyup', function () { updateToolState(); saveSelection(); });
    rich.addEventListener('mouseup', function () { updateToolState(); saveSelection(); });
    rich.addEventListener('blur', saveSelection);

    /* 单元格里按 Tab 跳到下一个单元格（表格编辑体验） */
    rich.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var td = e.target.closest ? e.target.closest('td, th') : null;
      if (!td) return;
      e.preventDefault();
      var cells = $$('td, th', td.closest('table'));
      var i = cells.indexOf(td);
      var next = cells[i + (e.shiftKey ? -1 : 1)];
      if (next) next.focus();
    });

    /* 粘贴：图片走压缩后插入，其余按纯文本处理（避免带入网页样式） */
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

    /* 拖图片进来 */
    rich.addEventListener('dragover', function (e) {
      if (e.dataTransfer && e.dataTransfer.types && e.dataTransfer.types.indexOf('Files') >= 0) {
        e.preventDefault();
      }
    });
    rich.addEventListener('drop', function (e) {
      var files = e.dataTransfer && e.dataTransfer.files;
      if (files && files.length) {
        var imgs = Array.prototype.slice.call(files).filter(function (f) {
          return f.type.indexOf('image') === 0;
        });
        if (imgs.length) { e.preventDefault(); insertImages(imgs); }
      }
    });

    /* 双击公式 / 图表 → 打开对应对话框重新编辑 */
    rich.addEventListener('dblclick', function (e) {
      var target = e.target;
      if (!target || !target.closest) return;
      var math = target.closest('[data-tex]');
      if (math) { e.preventDefault(); saveSelection(); openMathDialog({ el: math }); return; }
      var chart = target.closest('[data-chart-type]');
      if (chart) { e.preventDefault(); saveSelection(); openChartDialog({ el: chart }); }
    });

    /* ── 工具条 ── */
    var toolbar = $('#toolbar');
    toolbar.addEventListener('mousedown', function (e) {
      if (e.target.closest('.tb')) { saveSelection(); e.preventDefault(); }
    });
    toolbar.addEventListener('click', function (e) {
      var btn = e.target.closest('.tb');
      if (!btn) return;
      if (btn.dataset.cmd) { execCmd(btn.dataset.cmd); return; }
      if (btn.dataset.block) { execCmd('formatBlock', btn.dataset.block); return; }
    });

    $('#btnCodeBlock').onclick = function () {
      insertHTMLAtCaret('<pre><code>' + esc(TT.t('canvas.code.ph')) + '\n</code></pre><p><br></p>');
    };

    $('#btnLink').onclick = function () {
      saveSelection();
      askText(TT.t('dlg.link.title'), TT.t('dlg.link.ph'), 'https://').then(function (url) {
        if (!url || url === 'https://') return;
        var sel = window.getSelection();
        var collapsed = !sel || sel.isCollapsed;
        restoreSelection();
        if (collapsed) {
          insertHTMLAtCaret('<a href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(url) + '</a>');
        } else {
          try { document.execCommand('createLink', false, url); } catch (e) { /* 忽略 */ }
          syncRich();
        }
      });
    };

    $('#btnImage').onclick = function () { saveSelection(); $('#imgPicker').click(); };
    $('#imgPicker').onchange = function (e) {
      insertImages(e.target.files);
      e.target.value = '';
    };

    $('#btnTable').onclick = function () { saveSelection(); openTableDialog(); };
    $('#btnMath').onclick = function () { saveSelection(); openMathDialog({}); };
    $('#btnChart').onclick = function () { saveSelection(); openChartDialog({}); };

    $('#btnHr').onclick = function () {
      insertHTMLAtCaret('<hr><p><br></p>');
    };

    /* ── 检查器：文档信息 ── */
    $('#fTitle').addEventListener('input', function () {      state.doc.title = $('#fTitle').value;
      $('#docTitleInput').value = $('#fTitle').value;
      markDirty();
      syncWindowTitle();
      updateStatus();
    });
    $('#fSubtitle').addEventListener('input', function () {
      state.doc.subtitle = $('#fSubtitle').value; markDirty();
    });
    $('#fAuthor').addEventListener('input', function () {
      state.doc.author = $('#fAuthor').value; markDirty();
    });
    $('#fVersion').addEventListener('input', function () {
      state.doc.version = $('#fVersion').value; markDirty();
    });
    $('#fDate').addEventListener('input', function () {
      state.doc.date = $('#fDate').value; markDirty();
    });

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

    /* ── 内容块操作：只在侧栏和快捷键里，右栏不再放这些控件 ── */
    document.addEventListener('keydown', function (e) {
      var n = currentNode();
      if (!n) return;
      var t = e.target || {};
      var typing = /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || '') || t.isContentEditable;
      if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault();
        moveNode(n.id, e.key === 'ArrowUp' ? -1 : 1);
        return;
      }
      if (typing) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        duplicateNode(n.id);
        return;
      }
      if (e.key === 'Delete' && $('#modalMask').hidden) {
        e.preventDefault();
        deleteNode(n.id);
      }
    });

    /* ── 背景图选择器（导出对话框里用） ── */
    $('#bgPicker').onchange = function (e) {
      var f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (f && bgPickCallback) bgPickCallback(f);
      bgPickCallback = null;
    };

    /* ── 快捷键 ── */
    document.addEventListener('keydown', function (e) {
      var mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      var k = e.key.toLowerCase();
      if (k === 's') { e.preventDefault(); doSave(e.shiftKey); }
      else if (k === 'e') { e.preventDefault(); if ($('#modalMask').hidden) openExportDialog(); }
      else if (k === 'o') { e.preventDefault(); doOpen(); }
      else if (k === 'n') { e.preventDefault(); doNew(); }
      else if (k === ',') { e.preventDefault(); $('#btnSettings').click(); }
    });

    /* ── 关闭窗口：有改动先问 ── */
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

  /** 语言切换后刷新所有动态生成的内容 */
  function refreshLangUI() {
    TT.apply();
    applyTheme();
    if (state.doc) {
      loadNodeIntoEditor();
      renderAll();
      updateStatus();
    }
    /* 设置面板里的选中态 */
    $$('#langCards .lang-card').forEach(function (c) {
      c.classList.toggle('on', c.getAttribute('data-lang') === TT.get());
    });
  }

  window.__onLangChanged = function (lang) {
    refreshLangUI();
    syncWindowTitle();
    if (api && api.set_lang) { try { api.set_lang(lang); } catch (e) { /* 忽略 */ } }
  };

  /** 整块重绘（打开文件、新建后调用） */
  function renderAll() {
    renderList();
    renderInspector();
    updateStatus();
    updateStats();
  }

  /* ════════════════════════ 13. 启动 ════════════════════════ */

  /**
   * 首次启动先问语言。
   * 后端在 config.json 里找不到 lang 时会带 first_run=true 过来，
   * 选完就通过 __onLangChanged → api.set_lang 写进配置，下次直接进主界面。
   */
  function askFirstLang() {
    var mask = $('#helloMask');
    if (!mask) return;
    mask.hidden = false;

    function mark(lang) {
      $$('#helloMask .hello-pick').forEach(function (b) {
        b.classList.toggle('on', b.getAttribute('data-lang') === lang);
      });
    }
    function choose(lang) {
      mask.hidden = true;
      document.removeEventListener('keydown', onKey, true);
      TT.set(lang || TT.get());   /* 非静默：会刷新界面并通知后端保存 */
    }
    function onKey(e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        var on = $('#helloMask .hello-pick.on') || $('#helloMask .hello-pick');
        choose(on ? on.getAttribute('data-lang') : TT.get());
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        var cur = $('#helloMask .hello-pick.on');
        var curLang = cur ? cur.getAttribute('data-lang') : TT.get();
        mark(curLang === 'zh' ? 'en' : 'zh');
        var t = $('#helloMask .hello-pick.on');
        if (t) t.focus();
      }
    }

    $$('#helloMask .hello-pick').forEach(function (btn) {
      var lang = btn.getAttribute('data-lang');
      btn.classList.toggle('on', lang === TT.get());
      btn.onclick = function () { choose(lang); };
    });
    document.addEventListener('keydown', onKey, true);
    setTimeout(function () {
      var first = $('#helloMask .hello-pick.on') || $('#helloMask .hello-pick');
      if (first) first.focus();
    }, 30);
  }

  function init(apiObj) {
    api = apiObj || null;

    /* 先用本地检测的语言把界面文字铺好，后端如果给了更权威的设置再覆盖 */
    TT.set(TT.detect(), true);

    /* 支持 ?theme=light|dark|auto 强制主题：用于截图与分享链接，不影响保存的设置 */
    var qTheme = (window.location.search.match(/[?&]theme=(light|dark|auto)/) || [])[1];
    if (qTheme) settings.theme = qTheme;
    applyTheme();

    state.doc = newDoc();
    /* 新文档默认选中末尾的部分，这样点「＋ 步骤」会落在部分里面 */
    state.selected = state.doc.nodes[state.doc.nodes.length - 1].id;

    bindEvents();
    loadNodeIntoEditor();
    renderAll();
    refreshLangUI();

    if (!api) {
      toast(TT.t('err.browser'), 'err');
      return;
    }

    callApi('bootstrap').then(function (b) {
      /* 语言与设置以后端为准 */
      if (b && b.settings) {
        settings = normalizeSettings(b.settings);
        if (settings.theme) applyTheme();
      }
      var lang = (b && b.lang) || (b && b.settings && b.settings.lang) || TT.get();
      if (lang && lang !== TT.get()) {
        TT.set(lang, true);
        refreshLangUI();
      }

      /* 这台机器还没选过语言 → 先问一次 */
      if (b && b.first_run) askFirstLang();

      /* 版本号 + 更新状态 */
      state.version = (b && b.version) || '';
      if (b && b.update) setUpdateState(b.update);
      else refreshUpdateUI({ local: state.version });
      if (settings.update && settings.update.check) {
        setTimeout(function () { autoUpdateCheck(false); }, 4000);
      }

      /* 恢复上次没保存的草稿 */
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

  /* 只启动一次 */
  var started = false;  function start(apiObj) {
    if (started) return;
    started = true;
    init(apiObj || (window.pywebview && window.pywebview.api) || null);
  }

  window.addEventListener('pywebviewready', function () {
    start(window.pywebview && window.pywebview.api);
  });

  /*
   * 兜底轮询：等 pywebview 把方法挂上来。
   * - 完全没有 window.pywebview：说明是直接用浏览器打开的，1.5 秒后就按"无后端"模式跑；
   * - 对象在但方法还没挂上：说明是桌面版正在注入，最多等 10 秒。
   */
  var tries = 0;
  var poll = setInterval(function () {
    var a = window.pywebview && window.pywebview.api;
    if (a && Object.keys(a).length > 0) {
      clearInterval(poll);
      start(a);
      return;
    }
    tries++;
    if (!window.pywebview && tries > 30) {
      clearInterval(poll);
      start(null);
    } else if (tries > 200) {
      clearInterval(poll);
      start(null);
    }
  }, 50);
})();
