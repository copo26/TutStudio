# -*- coding: utf-8 -*-
"""把教程文档数据渲染成自包含的单文件 HTML。

设计要点
--------
1. **单文件、离线可用**：样式全部内联，图片以 base64 内嵌（编辑器里已经转好），
   文档里有公式时再把 KaTeX 的 CSS 与 woff2 字体以 base64 内联进来。
2. **安全**：用户正文会先清洗（去掉 script / iframe / on* 事件 / javascript: 协议），
   导出的文件不会因为粘贴了外部网页而带上可执行脚本。
3. **一份数据两种用途**：导出文件与编辑器内的"预览"共用同一套渲染，
   保证所见即所得。
4. **层级自适应**：文档支持 部分 / 大纲 / 步骤 / 小结 四种内容块。
   只有一个"部分"或只有一个"大纲"时，该层标题自动隐藏（可用导出选项强制显示/隐藏），
   因为孤零零一个标题层只会让读者多翻一次页。

对外接口
--------
build_html(doc, preview=False, lang="zh", options=None) -> str
word_count(doc) -> int
"""

import base64
import datetime
import html
import os
import re
import sys

# ---------------------------------------------------------------- 路径工具


def _base_dir():
    """打包后资源根目录（PyInstaller 解包到 _MEIPASS），否则取本文件所在目录。"""
    if getattr(sys, "frozen", False):
        return getattr(sys, "_MEIPASS", os.path.dirname(sys.executable))
    return os.path.dirname(os.path.abspath(__file__))


# ---------------------------------------------------------------- 文本清洗

# 这些标签整段连带内容一起丢掉
_BLOCK_TAGS = ("script", "style", "iframe", "object", "embed", "noscript", "template", "form")
_BLOCK_PAIR = re.compile(
    r"<(" + "|".join(_BLOCK_TAGS) + r")\b[^>]*>.*?</\1>",
    re.I | re.S,
)
# 这些是单标签，出现即删（link/meta 引外部资源，input/button 会带来交互）
_BLOCK_SELF = re.compile(
    r"<(" + "|".join(_BLOCK_TAGS) + r"|link|meta|base|input|button|textarea|frame|frameset)\b[^>]*>",
    re.I,
)
# 事件属性 onclick=... 之类
_ON_ATTR = re.compile(r"\s+on[a-zA-Z]+\s*=\s*(\"[^\"]*\"|'[^']*'|[^\s>]+)", re.I)
# javascript: 协议
_JS_URL = re.compile(r"(href|src|action)\s*=\s*(\"|')\s*javascript:[^\"']*\2", re.I)
# 导出的正文不需要可编辑属性
_CE_ATTR = re.compile(r"\s+contenteditable\s*=\s*(\"[^\"]*\"|'[^']*'|[^\s>]+)", re.I)


def esc(value):
    """转义纯文本（标题、说明、作者等）。"""
    return html.escape("" if value is None else str(value), quote=True)


def sanitize_rich(fragment):
    """清洗富文本正文：保留排版（含表格 / 公式 / SVG 图表），去掉可执行内容。"""
    if not fragment:
        return ""
    text = _BLOCK_PAIR.sub("", str(fragment))
    text = _BLOCK_SELF.sub("", text)
    text = _ON_ATTR.sub("", text)
    text = _JS_URL.sub(r'\1="#"', text)
    text = _CE_ATTR.sub("", text)
    return text


# ---------------------------------------------------------------- KaTeX 内联

_KATEX_CSS_CACHE = None


def katex_inline_css():
    """读取 KaTeX 样式，把 @font-face 里的字体文件换成 base64 data URI。

    找不到资源时返回空串（公式会以 KaTeX 生成的结构显示，只是字形走系统字体）。
    """
    global _KATEX_CSS_CACHE
    if _KATEX_CSS_CACHE is not None:
        return _KATEX_CSS_CACHE

    base = os.path.join(_base_dir(), "ui", "vendor", "katex")
    css_path = os.path.join(base, "katex.min.css")
    if not os.path.exists(css_path):
        _KATEX_CSS_CACHE = ""
        return ""

    try:
        with open(css_path, "r", encoding="utf-8") as fh:
            css = fh.read()
    except OSError:
        _KATEX_CSS_CACHE = ""
        return ""

    # 只内嵌 woff2（体积最小、现代浏览器都支持），先删掉 woff / ttf 的引用
    css = re.sub(
        r',\s*url\(fonts/[^)]+\.(?:woff|ttf)\)\s*format\("(?:woff|truetype)"\)',
        "",
        css,
        flags=re.I,
    )

    def _to_data_uri(match):
        name = match.group(1)
        path = os.path.join(base, "fonts", name)
        if not os.path.exists(path):
            return match.group(0)
        try:
            with open(path, "rb") as fh:
                data = base64.b64encode(fh.read()).decode("ascii")
        except OSError:
            return match.group(0)
        return 'url(data:font/woff2;base64,' + data + ') format("woff2")'

    css = re.sub(
        r'url\(fonts/([\w\-.]+\.woff2)\)\s*format\("woff2"\)',
        _to_data_uri,
        css,
        flags=re.I,
    )

    _KATEX_CSS_CACHE = css
    return css


def _has_math(nodes):
    """文档里有没有公式（有才注入 KaTeX 样式，避免每个导出文件都变大）。"""
    for node in nodes:
        if not isinstance(node, dict):
            continue
        if "katex" in (node.get("html") or ""):
            return True
    return False


# ---------------------------------------------------------------- 样式表

CSS = r"""
*,*::before,*::after{box-sizing:border-box}
:root{
  --bg:#f3f5f7;
  --card:#ffffff;
  --panel:#ffffff;
  --ink:#151b23;
  --ink-2:#3d4753;
  --muted:#6a7684;
  --line:#e2e7ed;
  --brand:#0e7c78;
  --brand-soft:#e6f4f3;
  --brand-ink:#ffffff;
  --warn:#b06000;
  --warn-soft:#fff5e6;
  --sum:#8a6d3b;
  --sum-soft:#fbf6ec;
  --shadow:0 1px 2px rgba(16,24,40,.06),0 8px 24px -12px rgba(16,24,40,.14);
}
@media (prefers-color-scheme: dark){
  :root{
    --bg:#0e1317;
    --card:#161d24;
    --panel:#161d24;
    --ink:#e8eff5;
    --ink-2:#c2cfda;
    --muted:#8d9aa8;
    --line:#25313b;
    --brand:#5ad3c8;
    --brand-soft:#12312f;
    --brand-ink:#062522;
    --warn:#f5b544;
    --warn-soft:#241c0c;
    --sum:#d9bd8a;
    --sum-soft:#221d14;
    --shadow:none;
  }
}
html{-webkit-text-size-adjust:100%;scroll-behavior:smooth}
body{
  margin:0;
  background:var(--bg);
  color:var(--ink);
  font-family:"PingFang SC","Microsoft YaHei UI","Microsoft YaHei","Hiragino Sans GB",system-ui,-apple-system,"Segoe UI",sans-serif;
  font-size:16px;
  line-height:1.78;
  -webkit-font-smoothing:antialiased;
}
#progress{position:fixed;top:0;left:0;height:3px;width:0;background:var(--brand);z-index:99;transition:width .1s linear}
.wrap{max-width:1180px;margin:0 auto;padding:0 28px;display:grid;grid-template-columns:236px minmax(0,1fr);gap:48px;align-items:start}
/* 关掉目录时退化为单栏，否则正文会被挤进 236px 的目录列 */
.wrap.no-toc{grid-template-columns:minmax(0,1fr)}

/* 自定义背景：正文垫一层半透明卡片，保证任何背景下都读得清 */
body.bg-custom{background-size:cover;background-position:center center;background-attachment:fixed;background-repeat:no-repeat}
body.bg-custom .main{
  background:color-mix(in srgb,var(--card) 93%,transparent);
  border-radius:20px;
  padding:44px 46px 56px;
  margin:34px 0;
  box-shadow:0 18px 60px -30px rgba(0,0,0,.45);
}
body.bg-custom .toc{padding-top:34px}

/* 目录 */
.toc{position:sticky;top:0;align-self:start;max-height:100vh;overflow:auto;padding:52px 0 40px;font-size:13.5px;line-height:1.7}
.toc-title{font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:var(--muted);margin:0 0 14px;font-weight:700}
.toc a{display:block;color:var(--ink-2);text-decoration:none;padding:7px 10px;border-radius:8px;border-left:2px solid transparent;transition:background .15s,color .15s}
.toc a:hover{background:var(--card);color:var(--ink)}
.toc a.on{background:var(--brand-soft);color:var(--brand);border-left-color:var(--brand);font-weight:600}
.toc a .n{display:inline-block;min-width:26px;margin-right:2px;color:var(--muted);font-variant-numeric:tabular-nums}
.toc a.on .n{color:inherit}
.toc a.outline{font-weight:800;color:var(--ink);margin-top:10px}
.toc a.part{padding-left:20px;font-weight:600}

/* 正文容器 */
.main{padding:56px 0 96px;min-width:0}
.hero{padding-bottom:30px;border-bottom:1px solid var(--line);margin-bottom:34px}
.eyebrow{display:inline-block;font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:var(--brand);font-weight:800;margin-bottom:14px}
.hero h1{font-size:clamp(26px,3.4vw,38px);line-height:1.24;letter-spacing:-.5px;margin:0 0 14px;font-weight:800}
.hero .sub{color:var(--ink-2);font-size:16.5px;margin:0;max-width:70ch}
.hero .meta{display:flex;flex-wrap:wrap;gap:8px;margin-top:20px;font-size:12.5px;color:var(--muted)}
.hero .meta span{background:var(--card);border:1px solid var(--line);padding:5px 11px;border-radius:999px}
.cover{margin:0 0 36px}
.cover img{width:100%;max-height:420px;object-fit:cover;display:block;border-radius:16px;border:1px solid var(--line);box-shadow:var(--shadow)}

/* ── 层级标题：大纲（最外层） ── */
.lvl-outline{position:relative;margin:64px 0 10px;padding:26px 0 0;border-top:2px solid var(--brand)}
.lvl-outline:first-of-type{border-top:0;padding-top:0;margin-top:10px}
.lvl-outline .lv-kicker{
  display:inline-block;font-size:11px;letter-spacing:1.8px;text-transform:uppercase;
  color:var(--brand);font-weight:800;margin-bottom:10px;
}
.lvl-outline h2{font-size:clamp(22px,2.6vw,30px);line-height:1.3;letter-spacing:-.3px;margin:0;font-weight:800}
.lvl-outline .lv-rule{display:block;width:44px;height:3px;border-radius:2px;background:var(--brand);margin-top:16px}

/* ── 层级标题：部分（第二层） ── */
.lvl-part{position:relative;margin:44px 0 18px;padding-left:16px}
.lvl-part::before{content:"";position:absolute;left:0;top:4px;bottom:4px;width:3px;border-radius:2px;background:var(--brand-soft)}
.lvl-part .lv-kicker{display:block;font-size:11px;letter-spacing:1.4px;color:var(--muted);font-weight:700;margin-bottom:6px;font-variant-numeric:tabular-nums}
.lvl-part h3{font-size:19.5px;line-height:1.4;margin:0;font-weight:700;letter-spacing:-.2px}

/* 单个步骤 */
.step{margin:0 0 38px;scroll-margin-top:24px}
.step-head{display:flex;align-items:center;gap:13px;margin-bottom:14px}
.step-no{flex:0 0 auto;width:34px;height:34px;border-radius:10px;background:var(--brand);color:var(--brand-ink);display:grid;place-items:center;font-size:13px;font-weight:800;letter-spacing:.2px;font-variant-numeric:tabular-nums}
.step-head h3{font-size:20px;line-height:1.4;margin:0;font-weight:700;letter-spacing:-.2px}

/* 正文排版（步骤与小结共用） */
.step-body{color:var(--ink-2);font-size:15.5px}
.step-body p{margin:0 0 13px}
.step-body p:last-child{margin-bottom:0}
.step-body h2,.step-body h3,.step-body h4{color:var(--ink);margin:20px 0 10px;font-weight:700}
.step-body h2{font-size:19px}.step-body h3{font-size:17px}.step-body h4{font-size:15.5px}
.step-body ul,.step-body ol{margin:0 0 13px;padding-left:22px}
.step-body li{margin:4px 0}
.step-body a{color:var(--brand);text-decoration:none;border-bottom:1px solid color-mix(in srgb,var(--brand) 35%,transparent)}
.step-body a:hover{border-bottom-color:var(--brand)}
.step-body b,.step-body strong{color:var(--ink);font-weight:700}
.step-body blockquote{margin:14px 0;padding:2px 16px;border-left:3px solid var(--line);color:var(--muted)}
.step-body pre{background:#0d1720;color:#dbe7f2;padding:15px 17px;border-radius:11px;overflow:auto;font:13px/1.65 ui-monospace,SFMono-Regular,Consolas,"Courier New",monospace;margin:14px 0}
.step-body code{font-family:ui-monospace,SFMono-Regular,Consolas,"Courier New",monospace;font-size:.9em;background:var(--brand-soft);color:var(--brand);padding:2px 6px;border-radius:5px}
.step-body pre code{background:none;color:inherit;padding:0;font-size:13px}
.step-body hr{border:0;border-top:1px solid var(--line);margin:22px 0}
.step-body img{max-width:100%;height:auto;display:block;margin:14px 0;border-radius:10px;border:1px solid var(--line)}

/* ── 表格（横向可滚动，窄屏不挤字） ── */
.step-body table{border-collapse:collapse;width:100%;font-size:14.5px;margin:16px 0}
.step-body th,.step-body td{border:1px solid var(--line);padding:8px 12px;text-align:left;vertical-align:top}
.step-body th{background:var(--brand-soft);font-weight:700;color:var(--ink)}
.step-body tbody tr:nth-child(even) td{background:color-mix(in srgb,var(--card) 60%,transparent)}

/* ── 图片与图注 ── */
figure.shot{margin:18px 0 0}
figure.shot img{width:100%;display:block;border-radius:12px;border:1px solid var(--line);box-shadow:var(--shadow)}
figure.shot figcaption{font-size:12.8px;color:var(--muted);text-align:center;margin-top:9px;line-height:1.6}
.step-body figure.shot-img{margin:18px 0}
.step-body figure.shot-img img{margin:0;width:100%}
.step-body figure.shot-img figcaption{font-size:12.8px;color:var(--muted);text-align:center;margin-top:9px;line-height:1.6}

/* ── 公式 ── */
.step-body .math-node{display:inline-block;padding:1px 2px}
.step-body .math-block{
  display:block;margin:18px 0;padding:6px 4px;text-align:center;
  overflow-x:auto;overflow-y:hidden;
}
.step-body .math-block .katex-display{margin:0}
.step-body .fallback{
  font-family:ui-monospace,Consolas,monospace;font-size:13px;color:var(--warn);
  background:var(--warn-soft);border:1px dashed var(--warn);border-radius:6px;padding:2px 6px;
}

/* ── 统计图 ── */
.step-body .chart-node{
  margin:20px 0;padding:10px;border:1px solid var(--line);border-radius:12px;
  background:var(--card);box-shadow:var(--shadow);
}
.step-body .chart-node svg{display:block;width:100%;height:auto}
.step-body .chart-node figcaption{font-size:12.8px;color:var(--muted);text-align:center;margin-top:8px}

/* ── 提示框 ── */
.tip{display:flex;gap:11px;margin:18px 0 0;padding:13px 16px;border-radius:11px;font-size:14.8px;line-height:1.7;background:var(--brand-soft);color:var(--ink-2);border-left:3px solid var(--brand)}
.tip .lb{flex:0 0 auto;font-weight:800;color:var(--brand);font-size:12.5px;letter-spacing:.6px;padding-top:2px}
.tip.warn{background:var(--warn-soft);border-left-color:var(--warn)}
.tip.warn .lb{color:var(--warn)}

/* ── 小结 ── */
.lvl-sum{
  margin:34px 0 8px;padding:20px 24px;
  background:var(--sum-soft);border:1px solid color-mix(in srgb,var(--sum) 22%,transparent);
  border-radius:14px;scroll-margin-top:24px;
}
.lvl-sum .sum-head{display:flex;align-items:center;gap:10px;margin-bottom:10px}
.lvl-sum .sum-badge{
  width:26px;height:26px;border-radius:8px;display:grid;place-items:center;
  background:var(--sum);color:#fff;font-size:13px;font-weight:800;flex:0 0 auto;
}
.lvl-sum h4{margin:0;font-size:14px;letter-spacing:1px;text-transform:uppercase;color:var(--sum);font-weight:800}
.lvl-sum .step-body{font-size:15px}

/* 页脚 */
footer{margin-top:64px;padding-top:24px;border-top:1px solid var(--line);color:var(--muted);font-size:12.5px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}
footer .brand{color:var(--brand);font-weight:700}
footer .only-right{justify-content:flex-end}

@media (max-width:880px){
  .wrap{grid-template-columns:minmax(0,1fr);gap:0;padding:0 18px}
  .toc{display:none}
  .main{padding:34px 0 64px}
  body.bg-custom .main{padding:28px 22px 40px;margin:14px 0;border-radius:16px}
}
@media print{
  #progress,.toc{display:none!important}
  body{background:#fff!important}
  body.bg-custom .main{background:none;box-shadow:none;margin:0;padding:0;border-radius:0}
  .wrap{display:block;max-width:none;padding:0}
  .main{padding:0}
  .step,.section,.lvl-outline,.lvl-part,.lvl-sum{break-inside:avoid}
  .cover img,figure.shot img,.chart-node{box-shadow:none}
  a{color:inherit}
  @page{margin:16mm}
}
"""

JS = r"""
(function(){
  var bar=document.getElementById('progress');
  function onScroll(){
    var h=document.documentElement;
    var max=h.scrollHeight-h.clientHeight;
    var p=max>0?(h.scrollTop/max)*100:0;
    if(bar) bar.style.width=p.toFixed(2)+'%';
    var links=document.querySelectorAll('.toc a[data-target]');
    var cur=null;
    for(var i=0;i<links.length;i++){
      var el=document.getElementById(links[i].getAttribute('data-target'));
      if(el && el.getBoundingClientRect().top<=90) cur=links[i];
    }
    if(cur){
      for(var j=0;j<links.length;j++) links[j].classList.remove('on');
      cur.classList.add('on');
    }
  }
  window.addEventListener('scroll',onScroll,{passive:true});
  window.addEventListener('resize',onScroll);
  onScroll();
})();
"""


# ---------------------------------------------------------------- 文案

_STRINGS = {
    "zh": {
        "untitled": "未命名教程",
        "outline": "第 %d 章",
        "outline_untitled": "未命名大纲",
        "part_untitled": "未命名部分",
        "step": "第 %d 步",
        "summary": "小结",
        "by": "作者 · ",
        "ver": "版本 · ",
        "steps": "共 %d 步",
        "empty": "这份教程还没有内容。",
        "toc": "目录",
        "made_by": "本教程由 {} 制作",
        "generated": "导出于 ",
        "cover": "封面",
        "tip": {"tip": "提示", "note": "说明", "warn": "注意"},
        "lang": "zh-CN",
    },
    "en": {
        "untitled": "Untitled tutorial",
        "outline": "Chapter %d",
        "outline_untitled": "Untitled chapter",
        "part_untitled": "Untitled part",
        "step": "Step %d",
        "summary": "Summary",
        "by": "By ",
        "ver": "Version ",
        "steps": "%d steps",
        "empty": "This tutorial is empty.",
        "toc": "Contents",
        "made_by": "Made with {}",
        "generated": "Generated on ",
        "cover": "Cover",
        "tip": {"tip": "Tip", "note": "Note", "warn": "Warning"},
        "lang": "en",
    },
}

_TIP_CLASS = {"tip": "tip", "note": "tip", "warn": "tip warn"}


def _str(lang):
    return _STRINGS["en"] if lang == "en" else _STRINGS["zh"]


# ---------------------------------------------------------------- 选项

DEFAULT_OPTIONS = {
    "watermark": True,       # 是否显示 TutStudio 水印
    "toc": True,             # 是否生成侧边目录
    "level": "auto",         # 标题层：auto 只有一个时隐藏 / show 始终显示
    "bg": {"type": "none", "color": "#eef2f6", "image": ""},
}


def _norm_options(raw):
    """把前端传来的选项补齐，任何异常值都退回默认值。"""
    opt = {
        "watermark": DEFAULT_OPTIONS["watermark"],
        "toc": DEFAULT_OPTIONS["toc"],
        "level": DEFAULT_OPTIONS["level"],
        "bg": dict(DEFAULT_OPTIONS["bg"]),
    }
    if not isinstance(raw, dict):
        return opt

    if "watermark" in raw:
        opt["watermark"] = bool(raw.get("watermark"))
    if "toc" in raw:
        opt["toc"] = bool(raw.get("toc"))
    if raw.get("level") in ("auto", "show"):
        opt["level"] = raw.get("level")

    bg = raw.get("bg")
    if isinstance(bg, dict):
        btype = bg.get("type")
        if btype in ("none", "color", "image"):
            opt["bg"]["type"] = btype
        color = bg.get("color")
        if isinstance(color, str) and re.match(r"^#[0-9a-fA-F]{6}$", color):
            opt["bg"]["color"] = color
        image = bg.get("image")
        if isinstance(image, str) and image.startswith("data:image/"):
            opt["bg"]["image"] = image
    # 选了图片却没图，等于没背景
    if opt["bg"]["type"] == "image" and not opt["bg"]["image"]:
        opt["bg"]["type"] = "none"
    return opt


def _resolve_level(mode, count):
    """决定某一层标题是否显示。

    auto：只有出现 2 个及以上时才显示（一个标题层单独存在没有意义）。
    show：不管几个都显示。
    """
    if mode == "show":
        return True
    return count > 1


def _bg_css(opt):
    """生成 body 的内联背景样式与额外 class。"""
    bg = opt.get("bg") or {}
    btype = bg.get("type") or "none"
    if btype == "color":
        return "background-color:%s" % bg.get("color", "#eef2f6"), "bg-custom"
    if btype == "image":
        return (
            "background-image:url('%s');background-color:%s"
            % (bg.get("image", ""), bg.get("color", "#eef2f6")),
            "bg-custom",
        )
    return "", ""


# ---------------------------------------------------------------- 渲染

def _render_images(images):
    """兼容旧数据里的 images 数组（新版本把图片直接写进正文 HTML 了）。"""
    if not images:
        return ""
    out = []
    for img in images:
        src = (img or {}).get("src") or ""
        if not src:
            continue
        caption = esc((img or {}).get("caption") or "")
        cap = ('<figcaption>' + caption + "</figcaption>") if caption else ""
        out.append(
            '<figure class="shot"><img src="' + esc(src) + '" alt="' + caption + '">' + cap + "</figure>"
        )
    return "".join(out)


def _render_tip(tip, lang="zh"):
    """步骤下方的提示框（提示 / 说明 / 注意）。"""
    if not isinstance(tip, dict):
        return ""
    kind = (tip.get("kind") or "").strip()
    text = esc((tip.get("text") or "").strip())
    if kind not in _TIP_CLASS or not text:
        return ""
    label, cls = _str(lang)["tip"][kind], _TIP_CLASS[kind]
    return (
        '<div class="' + cls + '"><span class="lb">' + label + "</span><div>"
        + text.replace("\n", "<br>") + "</div></div>"
    )


def build_html(doc, preview=False, lang="zh", options=None):
    """把文档 dict 渲染为完整 HTML 字符串。

    doc      文档数据（v1 / v2 都兼容）
    preview  预览模式：不插入进度条脚本，其余完全一致
    lang     zh / en，决定界面性文字（目录、页脚、提示标签）
    options  导出选项，见 DEFAULT_OPTIONS
    """
    doc = doc or {}
    opt = _norm_options(options)
    S = _str(lang)
    lang_code = S["lang"]

    title = (doc.get("title") or "").strip() or S["untitled"]
    subtitle = (doc.get("subtitle") or "").strip()
    author = (doc.get("author") or "").strip()
    version = (doc.get("version") or "").strip()
    date = (doc.get("date") or "").strip()
    cover = (doc.get("cover") or "").strip()
    nodes = [n for n in (doc.get("nodes") or []) if isinstance(n, dict)]

    today = datetime.date.today().strftime("%Y-%m-%d")

    # --- 先统计各层数量，决定这一层显不显示（大纲在外，部分在内）
    outline_count = sum(1 for n in nodes if (n.get("type") or "step") == "outline")
    part_count = sum(1 for n in nodes if (n.get("type") or "step") == "part")
    show_outline = _resolve_level(opt["level"], outline_count)
    show_part = _resolve_level(opt["level"], part_count)

    toc = []
    body = []
    step_idx = 0        # 步骤全局序号（始终连续，小结不占号）
    outline_idx = 0     # 大纲序号
    part_idx = 0        # 部分序号（全篇累计）
    part_in_outline = 0  # 当前大纲里的第几个部分，用来拼 "1.2"

    for node in nodes:
        nid = esc(node.get("id") or "")
        ntype = node.get("type") or "step"
        # 兼容老工程：v1/v2 的 section 就是现在的大纲，summary 就是小结步骤
        if ntype == "section":
            ntype = "outline"
        is_summary = ntype == "summary" or (ntype == "step" and bool(node.get("summary")))
        ntitle = (node.get("title") or "").strip()
        rich = sanitize_rich(node.get("html") or "")

        # ── 大纲（最外层标题）
        if ntype == "outline":
            outline_idx += 1
            part_in_outline = 0
            if not show_outline:
                continue      # 整层隐藏：标题本身没有正文，直接跳过
            heading = ntitle or S["outline_untitled"]
            toc.append(
                '<a class="outline" data-target="' + nid + '" href="#' + nid + '">'
                + esc(heading) + "</a>"
            )
            body.append(
                '<section class="lvl-outline" id="' + nid + '">'
                + '<span class="lv-kicker">' + (S["outline"] % outline_idx) + "</span>"
                + "<h2>" + esc(heading) + "</h2>"
                + '<span class="lv-rule"></span>'
                + "</section>"
            )
            continue

        # ── 部分（第二层标题）
        if ntype == "part":
            part_idx += 1
            part_in_outline += 1
            if not show_part:
                continue
            heading = ntitle or S["part_untitled"]
            # 有大纲层时编号 1.2；没有大纲层时退化为 02
            if show_outline and outline_idx:
                kicker = "%d.%d" % (outline_idx, part_in_outline)
            else:
                kicker = "%02d" % part_idx
            toc.append(
                '<a class="part" data-target="' + nid + '" href="#' + nid + '">'
                + '<span class="n">' + kicker + "</span>" + esc(heading) + "</a>"
            )
            body.append(
                '<section class="lvl-part" id="' + nid + '">'
                + '<span class="lv-kicker">' + kicker + "</span>"
                + "<h3>" + esc(heading) + "</h3>"
                + "</section>"
            )
            continue

        # ── 小结：其实是带 summary 标记的步骤
        if is_summary:
            heading = ntitle or S["summary"]
            inner = ('<div class="step-body">' + rich + "</div>") if rich else ""
            body.append(
                '<aside class="lvl-sum" id="' + nid + '">'
                + '<div class="sum-head"><span class="sum-badge">Σ</span><h4>'
                + esc(heading) + "</h4></div>"
                + inner
                + _render_tip(node.get("tip"), lang)
                + "</aside>"
            )
            continue

        # ── 步骤（默认类型）
        step_idx += 1
        heading = ntitle or (S["step"] % step_idx)
        num = "%02d" % step_idx
        toc.append(
            '<a data-target="' + nid + '" href="#' + nid + '">'
            + '<span class="n">' + num + "</span>" + esc(heading) + "</a>"
        )
        parts = [
            '<div class="step" id="' + nid + '">',
            '<div class="step-head"><span class="step-no">' + num + "</span><h3>"
            + esc(heading) + "</h3></div>",
        ]
        if rich:
            parts.append('<div class="step-body">' + rich + "</div>")
        parts.append(_render_images(node.get("images")))
        parts.append(_render_tip(node.get("tip"), lang))
        parts.append("</div>")
        body.append("".join(parts))

    # --- 头部信息
    head = ['<header class="hero">']
    head.append('<div class="eyebrow">Tutorial</div>')
    head.append("<h1>" + esc(title) + "</h1>")
    if subtitle:
        head.append('<p class="sub">' + esc(subtitle) + "</p>")
    meta = []
    if author:
        meta.append("<span>" + S["by"] + esc(author) + "</span>")
    if version:
        meta.append("<span>" + S["ver"] + esc(version) + "</span>")
    meta.append("<span>" + (S["steps"] % step_idx) + "</span>")
    if date:
        meta.append("<span>" + esc(date) + "</span>")
    head.append('<div class="meta">' + "".join(meta) + "</div>")
    head.append("</header>")

    cover_html = ""
    if cover:
        cover_html = (
            '<div class="cover"><img src="' + esc(cover) + '" alt="' + S["cover"] + '"></div>'
        )

    if not body:
        body.append(
            '<div class="step"><div class="step-body"><p style="color:var(--muted)">'
            + S["empty"] + "</p></div></div>"
        )

    # --- 进度条脚本（预览时省略，省开销）
    if preview:
        prog = ""
        script = ""
    else:
        prog = '<div id="progress"></div>'
        script = "<script>" + JS + "</script>"

    # --- 目录
    toc_html = ""
    if toc and opt["toc"]:
        toc_html = (
            '<nav class="toc"><p class="toc-title">' + S["toc"] + "</p>"
            + "".join(toc)
            + "</nav>"
        )

    # --- 页脚：水印开关控制左边那句
    foot_left = ""
    if opt["watermark"]:
        foot_left = "<span>" + S["made_by"].format('<span class="brand">TutStudio</span>') + "</span>"
    foot_html = ""
    if foot_left or today:
        foot_html = (
            "<footer" + ("" if foot_left else ' class="only-right"') + ">"
            + foot_left
            + "<span>" + S["generated"] + today + "</span>"
            + "</footer>"
        )

    # --- 公式样式（只有文档里真的出现公式才注入）
    math_css = katex_inline_css() if _has_math(nodes) else ""

    body_style, body_cls = _bg_css(opt)

    document = (
        "<!DOCTYPE html>\n<html lang=\"" + lang_code + "\">\n<head>\n"
        '<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width,initial-scale=1">\n'
        "<title>" + esc(title) + "</title>\n"
        + ("<style>" + math_css + "</style>\n" if math_css else "")
        + "<style>" + CSS + "</style>\n"
        "</head>\n<body" + (' class="' + body_cls + '"' if body_cls else "")
        + (' style="' + body_style + '"' if body_style else "") + ">\n"
        + prog
        + ('<div class="wrap' + ("" if toc_html else " no-toc") + '">')
        + toc_html
        + '<main class="main">'
        + "".join(head)
        + cover_html
        + "".join(body)
        + foot_html
        + "</main></div>\n"
        + script
        + "\n</body>\n</html>"
    )
    return document


def word_count(doc):
    """粗略统计正文文字数（不含标签）。"""
    total = 0
    for node in (doc or {}).get("nodes") or []:
        if not isinstance(node, dict):
            continue
        text = re.sub(r"<[^>]+>", "", node.get("html") or "")
        total += len(re.sub(r"\s+", "", text))
        total += len((node.get("title") or "").strip())
    return total
