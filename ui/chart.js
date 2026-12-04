/* ============================================================================
 * TutStudio — 统计图生成（纯 SVG，无第三方依赖）
 * ----------------------------------------------------------------------------
 * 为什么自己画 SVG 而不是引 Chart.js：
 *   1. 导出要求"单文件、离线可用"，任何外部脚本都得内联，Chart.js 有 200KB+；
 *   2. 图表一旦生成就是静态的，不需要交互，SVG 足够、还能直接复制；
 *   3. 颜色走 CSS 变量（var(--ink) 等），导出的 HTML 切换深色模式时图表自动跟着变。
 *
 * 对外只有一个函数：
 *   TutChart.render({ type, items, caption })
 *     type    'bar' | 'line' | 'pie' | 'donut'
 *     items   [{ label: '一月', value: 120 }, ...]
 *     caption 图表标题，可留空
 *   返回一段完整的 <svg> 字符串。
 * ========================================================================== */

(function () {
  'use strict';

  /* 系列配色：8 种，浅色/深色下都能分辨 */
  var PALETTE = [
    '#0e7c78', '#e8a33d', '#5b8ff9', '#e8684a',
    '#9270ca', '#3ba7c4', '#d4699b', '#7a9e3f'
  ];

  /* 画布逻辑尺寸；CSS 里 svg{width:100%} 自适应缩放 */
  var W = 760;
  var H = 400;
  var PAD = { top: 26, right: 20, bottom: 46, left: 54 };

  /* ---------------------------------------------------------------- 工具 */

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /** 数字格式化：小数最多两位 */
  function fmt(n) {
    if (!isFinite(n)) return '0';
    return String(Math.round(n * 100) / 100);
  }

  /** 文本截断，避免长标签挤在一起 */
  function clip(text, max) {
    var s = String(text == null ? '' : text);
    return s.length > max ? s.slice(0, max - 1) + '…' : s;
  }

  /**
   * 给定最大值，算一个"好看"的刻度步长与上限。
   * 例如 max=173 → 上限 200，步长 50，得到 0/50/100/150/200 的网格线。
   */
  function niceScale(maxValue, tickCount) {
    tickCount = tickCount || 4;
    if (!(maxValue > 0)) return { top: 1, step: 1 };
    var rough = maxValue / tickCount;
    var mag = Math.pow(10, Math.floor(Math.log(rough) / Math.LN10));
    var norm = rough / mag;
    var step;
    if (norm <= 1) step = 1;
    else if (norm <= 2) step = 2;
    else if (norm <= 2.5) step = 2.5;
    else if (norm <= 5) step = 5;
    else step = 10;
    step *= mag;
    var top = Math.ceil(maxValue / step) * step;
    if (top === 0) top = step;
    return { top: top, step: step };
  }

  /* 坐标轴与文字统一用 CSS 变量，导出页切换深色模式时自动适配 */
  var CSS = {
    axis: 'var(--line,#e3e8ee)',
    text: 'var(--muted,#6a7684)',
    strong: 'var(--ink,#151b23)',
    panel: 'var(--panel,#ffffff)'
  };

  /* ---------------------------------------------------------- 柱状图 */

  function renderBar(items) {
    var left = PAD.left, right = W - PAD.right;
    var top = PAD.top, bottom = H - PAD.bottom;
    var plotW = right - left, plotH = bottom - top;

    var maxVal = 0;
    items.forEach(function (it) { if (it.value > maxVal) maxVal = it.value; });
    var scale = niceScale(maxVal, 4);

    var parts = [];

    /* 网格线 + Y 轴刻度 */
    for (var v = 0; v <= scale.top + 1e-9; v += scale.step) {
      var y = bottom - (v / scale.top) * plotH;
      parts.push('<line x1="' + left + '" y1="' + fmt(y) + '" x2="' + right + '" y2="' + fmt(y) +
        '" stroke="' + CSS.axis + '" stroke-width="1"' + (v === 0 ? '' : ' stroke-dasharray="3 4"') + '/>');
      parts.push('<text x="' + (left - 10) + '" y="' + fmt(y + 4) +
        '" text-anchor="end" font-size="11.5" fill="' + CSS.text + '">' + fmt(v) + '</text>');
    }

    /* 柱子：等分宽度，柱宽最多 54px */
    var n = items.length || 1;
    var slot = plotW / n;
    var barW = Math.min(54, slot * 0.56);

    items.forEach(function (it, i) {
      var cx = left + slot * (i + 0.5);
      var h = scale.top > 0 ? (it.value / scale.top) * plotH : 0;
      var y = bottom - h;
      /* 圆角只做上两角，底边贴轴 */
      var r = Math.min(6, barW / 2, Math.max(0, h));
      var x = cx - barW / 2;
      var color = PALETTE[i % PALETTE.length];

      if (h > 0.5) {
        parts.push(
          '<path d="M' + fmt(x) + ',' + fmt(bottom) +
          ' L' + fmt(x) + ',' + fmt(y + r) +
          ' Q' + fmt(x) + ',' + fmt(y) + ' ' + fmt(x + r) + ',' + fmt(y) +
          ' L' + fmt(x + barW - r) + ',' + fmt(y) +
          ' Q' + fmt(x + barW) + ',' + fmt(y) + ' ' + fmt(x + barW) + ',' + fmt(y + r) +
          ' L' + fmt(x + barW) + ',' + fmt(bottom) + ' Z" fill="' + color + '"/>'
        );
        /* 柱顶数值 */
        parts.push('<text x="' + fmt(cx) + '" y="' + fmt(y - 7) +
          '" text-anchor="middle" font-size="11.5" font-weight="700" fill="' + CSS.strong + '">' +
          esc(fmt(it.value)) + '</text>');
      }

      /* X 轴标签 */
      parts.push('<text x="' + fmt(cx) + '" y="' + fmt(bottom + 22) +
        '" text-anchor="middle" font-size="11.5" fill="' + CSS.text + '">' +
        esc(clip(it.label, 10)) + '</text>');
    });

    /* 轴线 */
    parts.push('<line x1="' + left + '" y1="' + bottom + '" x2="' + right + '" y2="' + bottom +
      '" stroke="' + CSS.axis + '" stroke-width="1.2"/>');

    return parts.join('');
  }

  /* ---------------------------------------------------------- 折线图 */

  function renderLine(items) {
    var left = PAD.left, right = W - PAD.right;
    var top = PAD.top, bottom = H - PAD.bottom;
    var plotW = right - left, plotH = bottom - top;

    var maxVal = 0;
    items.forEach(function (it) { if (it.value > maxVal) maxVal = it.value; });

    var scale = niceScale(maxVal, 4);
    var span = scale.top || 1;

    var parts = [];

    for (var v = 0; v <= scale.top + 1e-9; v += scale.step) {
      var y = bottom - (v / span) * plotH;
      parts.push('<line x1="' + left + '" y1="' + fmt(y) + '" x2="' + right + '" y2="' + fmt(y) +
        '" stroke="' + CSS.axis + '" stroke-width="1"' + (v === 0 ? '' : ' stroke-dasharray="3 4"') + '/>');
      parts.push('<text x="' + (left - 10) + '" y="' + fmt(y + 4) +
        '" text-anchor="end" font-size="11.5" fill="' + CSS.text + '">' + fmt(v) + '</text>');
    }

    var n = items.length || 1;
    var slot = n > 1 ? plotW / (n - 1) : 0;

    var pts = items.map(function (it, i) {
      var cx = n > 1 ? left + slot * i : left + plotW / 2;
      var cy = bottom - (it.value / span) * plotH;
      return { x: cx, y: cy, it: it };
    });

    /* 面积填充（半透明），让折线不至于太单薄 */
    if (pts.length > 1) {
      var area = 'M' + fmt(pts[0].x) + ',' + fmt(bottom);
      pts.forEach(function (p) { area += ' L' + fmt(p.x) + ',' + fmt(p.y); });
      area += ' L' + fmt(pts[pts.length - 1].x) + ',' + fmt(bottom) + ' Z';
      parts.push('<path d="' + area + '" fill="' + PALETTE[0] + '" fill-opacity="0.10" stroke="none"/>');
      parts.push('<polyline points="' +
        pts.map(function (p) { return fmt(p.x) + ',' + fmt(p.y); }).join(' ') +
        '" fill="none" stroke="' + PALETTE[0] + '" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>');
    }

    pts.forEach(function (p, i) {
      parts.push('<circle cx="' + fmt(p.x) + '" cy="' + fmt(p.y) + '" r="4.2" fill="' +
        CSS.panel + '" stroke="' + PALETTE[0] + '" stroke-width="2.4"/>');
      /* 数值标注：点多时只标首尾，避免拥挤 */
      if (pts.length <= 8 || i === 0 || i === pts.length - 1) {
        parts.push('<text x="' + fmt(p.x) + '" y="' + fmt(p.y - 11) +
          '" text-anchor="middle" font-size="11" font-weight="700" fill="' + CSS.strong + '">' +
          esc(fmt(p.it.value)) + '</text>');
      }
      parts.push('<text x="' + fmt(p.x) + '" y="' + fmt(bottom + 22) +
        '" text-anchor="middle" font-size="11.5" fill="' + CSS.text + '">' +
        esc(clip(p.it.label, 10)) + '</text>');
    });

    parts.push('<line x1="' + left + '" y1="' + bottom + '" x2="' + right + '" y2="' + bottom +
      '" stroke="' + CSS.axis + '" stroke-width="1.2"/>');

    return parts.join('');
  }

  /* ------------------------------------------------------ 饼图 / 环形图 */

  function renderPie(items, donut) {
    /* 画布左侧放圆，右侧放图例 */
    var cx = 250, cy = H / 2 + 4;
    var outerR = 128;
    var innerR = donut ? 70 : 0;

    var total = 0;
    items.forEach(function (it) { total += Math.max(0, it.value); });
    if (total <= 0) total = 1;

    var parts = [];
    var angle = -Math.PI / 2; /* 12 点方向起笔 */

    items.forEach(function (it, i) {
      var val = Math.max(0, it.value);
      var sweep = (val / total) * Math.PI * 2;
      var color = PALETTE[i % PALETTE.length];

      if (sweep >= Math.PI * 2 - 1e-6) {
        /* 只有一项：整圆（环形则再挖个白心） */
        parts.push('<circle cx="' + cx + '" cy="' + cy + '" r="' + outerR + '" fill="' + color + '"/>');
        if (donut) {
          parts.push('<circle cx="' + cx + '" cy="' + cy + '" r="' + innerR + '" fill="' + CSS.panel + '"/>');
        }
      } else if (sweep > 1e-6) {
        var a1 = angle;
        var a2 = angle + sweep;
        var x1 = cx + outerR * Math.cos(a1), y1 = cy + outerR * Math.sin(a1);
        var x2 = cx + outerR * Math.cos(a2), y2 = cy + outerR * Math.sin(a2);
        var large = sweep > Math.PI ? 1 : 0;

        var d;
        if (donut) {
          var x3 = cx + innerR * Math.cos(a2), y3 = cy + innerR * Math.sin(a2);
          var x4 = cx + innerR * Math.cos(a1), y4 = cy + innerR * Math.sin(a1);
          d = 'M' + fmt(x1) + ',' + fmt(y1) +
              ' A' + outerR + ',' + outerR + ' 0 ' + large + ' 1 ' + fmt(x2) + ',' + fmt(y2) +
              ' L' + fmt(x3) + ',' + fmt(y3) +
              ' A' + innerR + ',' + innerR + ' 0 ' + large + ' 0 ' + fmt(x4) + ',' + fmt(y4) + ' Z';
        } else {
          d = 'M' + cx + ',' + cy +
              ' L' + fmt(x1) + ',' + fmt(y1) +
              ' A' + outerR + ',' + outerR + ' 0 ' + large + ' 1 ' + fmt(x2) + ',' + fmt(y2) + ' Z';
        }
        parts.push('<path d="' + d + '" fill="' + color + '" stroke="' + CSS.panel + '" stroke-width="1.5"/>');
      }
      angle += sweep;
    });

    /* 环形图中间放总计 */
    if (donut) {
      parts.push('<text x="' + cx + '" y="' + (cy + 4) +
        '" text-anchor="middle" font-size="26" font-weight="800" fill="' + CSS.strong + '">' + fmt(total) + '</text>');
    }

    /* 图例：右侧竖排，每项色块 + 名称 + 数值与占比 */
    var lx = 430, ly = 76;
    var lineH = 34;
    items.forEach(function (it, i) {
      var y = ly + i * lineH;
      if (y > H - 30) return; /* 条目太多时截断，避免溢出画布 */
      var pct = total > 0 ? (Math.max(0, it.value) / total) * 100 : 0;
      parts.push('<rect x="' + lx + '" y="' + (y - 10) + '" width="10" height="10" rx="3" fill="' +
        PALETTE[i % PALETTE.length] + '"/>');
      parts.push('<text x="' + (lx + 18) + '" y="' + (y - 1) +
        '" font-size="12.5" fill="' + CSS.strong + '">' + esc(clip(it.label, 14)) + '</text>');
      parts.push('<text x="' + (lx + 18) + '" y="' + (y + 14) +
        '" font-size="11" fill="' + CSS.text + '">' + fmt(it.value) + ' · ' + fmt(pct) + '%</text>');
    });

    return parts.join('');
  }

  /* ------------------------------------------------------------ 入口 */

  /**
   * 生成图表 SVG。
   * @param {Object} opt
   * @param {string} opt.type    bar / line / pie / donut
   * @param {Array}  opt.items   [{label, value}]
   * @param {string} [opt.caption] 图注
   * @returns {string} SVG 字符串
   */
  function render(opt) {
    opt = opt || {};
    var type = opt.type || 'bar';
    var items = (opt.items || []).filter(function (it) {
      return it && isFinite(Number(it.value));
    }).map(function (it) {
      return { label: String(it.label == null ? '' : it.label), value: Number(it.value) };
    });

    if (!items.length) items = [{ label: '-', value: 0 }];

    var inner;
    if (type === 'line') inner = renderLine(items);
    else if (type === 'pie') inner = renderPie(items, false);
    else if (type === 'donut') inner = renderPie(items, true);
    else inner = renderBar(items);

    var caption = opt.caption ? String(opt.caption) : '';

    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" ' +
      'role="img" aria-label="' + esc(caption || 'chart') + '" ' +
      'style="max-width:100%;height:auto">' +
      (caption ? '<title>' + esc(caption) + '</title>' : '') +
      inner +
      '</svg>'
    );
  }

  window.TutChart = {
    render: render,
    palette: PALETTE
  };
})();
