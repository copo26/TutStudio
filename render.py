# -*- coding: utf-8 -*-
"""把教程文档数据渲染成自包含的单文件 HTML。

设计要点：
- 所有样式内联，图片以 base64 内嵌，导出的 HTML 可离线双击打开、可直接发给别人。
- 用户正文会被清洗（去掉 script / on* 事件 / javascript: 协议），避免导出的文件被注入。
- 一份数据两种用途：导出文件 与 编辑器内预览，保证"所见即所得"。
"""

import datetime
import html
import re

# ---------------------------------------------------------------- 文本清洗

_BLOCK_TAGS = ("script", "style", "iframe", "object", "embed", "noscript", "template", "form")
_BLOCK_PAIR = re.compile(
    r"<(" + "|".join(_BLOCK_TAGS) + r")\b[^>]*>.*?</\1>",
    re.I | re.S,
)
_BLOCK_SELF = re.compile(
    r"<(" + "|".join(_BLOCK_TAGS) + r"|link|meta|base|input|button|textarea)\b[^>]*>",
    re.I,
)
_ON_ATTR = re.compile(r"\s+on[a-zA-Z]+\s*=\s*(\"[^\"]*\"|'[^']*'|[^\s>]+)", re.I)
_JS_URL = re.compile(r"(href|src|action)\s*=\s*(\"|')\s*javascript:[^\"']*\2", re.I)


def esc(value):
    """转义纯文本（标题、说明、作者等）。"""
    return html.escape("" if value is None else str(value), quote=True)


def sanitize_rich(fragment):
    """清洗富文本正文，保留排版标签，去掉可执行内容。"""
    if not fragment:
        return ""
    text = _BLOCK_PAIR.sub("", str(fragment))
    text = _BLOCK_SELF.sub("", text)
    text = _ON_ATTR.sub("", text)
    text = _JS_URL.sub(r'\1="#"', text)
    return text


# ---------------------------------------------------------------- 样式表

CSS = r"""
*,*::before,*::after{box-sizing:border-box}
:root{
  --bg:#f3f5f7;
  --card:#ffffff;
  --ink:#151b23;
  --ink-2:#3d4753;
  --muted:#6a7684;
  --line:#e2e7ed;
  --brand:#0e7c78;
  --brand-soft:#e6f4f3;
  --brand-ink:#ffffff;
  --warn:#b06000;
  --warn-soft:#fff5e6;
  --shadow:0 1px 2px rgba(16,24,40,.06),0 8px 24px -12px rgba(16,24,40,.14);
}
@media (prefers-color-scheme: dark){
  :root{
    --bg:#0e1317;
    --card:#161d24;
    --ink:#e8eff5;
    --ink-2:#c2cfda;
    --muted:#8d9aa8;
  --line:#25313b;
    --brand:#5ad3c8;
    --brand-soft:#12312f;
    --brand-ink:#062522;
    --warn:#f5b544;
    --warn-soft:#241c0c;
    --shadow:none;
  }
}
html{-webkit-text-size-adjust:100%}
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

/* 目录 */
.toc{position:sticky;top:0;align-self:start;max-height:100vh;overflow:auto;padding:52px 0 40px;font-size:13.5px;line-height:1.7}
.toc-title{font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:var(--muted);margin:0 0 14px;font-weight:700}
.toc a{display:block;color:var(--ink-2);text-decoration:none;padding:7px 10px;border-radius:8px;border-left:2px solid transparent;transition:background .15s,color .15s}
.toc a:hover{background:var(--card);color:var(--ink)}
.toc a.on{background:var(--brand-soft);color:var(--brand);border-left-color:var(--brand);font-weight:600}
.toc a .n{display:inline-block;min-width:22px;color:var(--muted);font-variant-numeric:tabular-nums}
.toc a.on .n{color:inherit}
.toc .sec{font-weight:700;color:var(--ink);margin-top:6px}

/* 正文容器 */
.main{padding:56px 0 96px;min-width:0}
.hero{padding-bottom:30px;border-bottom:1px solid var(--line);margin-bottom:40px}
.eyebrow{display:inline-block;font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:var(--brand);font-weight:800;margin-bottom:14px}
.hero h1{font-size:clamp(26px,3.4vw,38px);line-height:1.24;letter-spacing:-.5px;margin:0 0 14px;font-weight:800}
.hero .sub{color:var(--ink-2);font-size:16.5px;margin:0;max-width:70ch}
.hero .meta{display:flex;flex-wrap:wrap;gap:8px;margin-top:20px;font-size:12.5px;color:var(--muted)}
.hero .meta span{background:var(--card);border:1px solid var(--line);padding:5px 11px;border-radius:999px}
.cover{margin:0 0 36px}
.cover img{width:100%;max-height:420px;object-fit:cover;display:block;border-radius:16px;border:1px solid var(--line);box-shadow:var(--shadow)}

/* 章节 */
.section{position:relative;margin:52px 0 26px;padding-top:22px}
.section:not(:first-child)::before{content:"";position:absolute;top:0;left:0;right:0;height:1px;background:var(--line)}
.section:first-of-type::before{content:none}
.section h2{font-size:22px;margin:0;letter-spacing:-.2px;font-weight:800}
.section .sd{color:var(--muted);font-size:14px;margin:8px 0 0}

/* 单个步骤 */
.step{margin:0 0 38px;scroll-margin-top:24px}
.step-head{display:flex;align-items:center;gap:13px;margin-bottom:14px}
.step-no{flex:0 0 auto;width:34px;height:34px;border-radius:10px;background:var(--brand);color:var(--brand-ink);display:grid;place-items:center;font-size:13px;font-weight:800;letter-spacing:.2px;font-variant-numeric:tabular-nums}
.step-head h3{font-size:20px;line-height:1.4;margin:0;font-weight:700;letter-spacing:-.2px}
.step-body{color:var(--ink-2);font-size:15.5px}
.step-body p{margin:0 0 13px}
.step-body p:last-child{margin-bottom:0}
.step-body h2,.step-body h3,.step-body h4{color:var(--ink);margin:20px 0 10px;font-weight:700}
.step-body h2{font-size:19px}.step-body h3{font-size:17px}.step-body h4{font-size:15.5px}
.step-body ul,.step-body ol{margin:0 0 13px;padding-left:22px}
.step-body li{margin:4px 0}
.step-body a{color:var(--brand);text-decoration:none;border-bottom:1px solid color-mix(in srgb,var(--brand) 35%,transparent)}
.step-body b,.step-body strong{color:var(--ink);font-weight:700}
.step-body blockquote{margin:14px 0;padding:2px 16px;border-left:3px solid var(--line);color:var(--muted)}
.step-body pre{background:#0d1720;color:#dbe7f2;padding:15px 17px;border-radius:11px;overflow:auto;font:13px/1.65 ui-monospace,SFMono-Regular,Consolas,"Courier New",monospace;margin:14px 0}
.step-body code{font-family:ui-monospace,SFMono-Regular,Consolas,"Courier New",monospace;font-size:.9em;background:var(--brand-soft);color:var(--brand);padding:2px 6px;border-radius:5px}
.step-body pre code{background:none;color:inherit;padding:0;font-size:13px}
.step-body hr{border:0;border-top:1px solid var(--line);margin:22px 0}
.step-body img{max-width:100%;height:auto;display:block;margin:14px 0;border-radius:10px;border:1px solid var(--line)}
.step-body table{border-collapse:collapse;width:100%;font-size:14.5px;margin:14px 0}
.step-body th,.step-body td{border:1px solid var(--line);padding:8px 12px;text-align:left}
.step-body th{background:var(--card);font-weight:700;color:var(--ink)}

/* 图片 */
figure.shot{margin:18px 0 0}
figure.shot img{width:100%;display:block;border-radius:12px;border:1px solid var(--line);box-shadow:var(--shadow)}
figure.shot figcaption{font-size:12.8px;color:var(--muted);text-align:center;margin-top:9px;line-height:1.6}
.step-body figure.shot-img{margin:18px 0}
.step-body figure.shot-img img{margin:0;width:100%}
.step-body figure.shot-img figcaption{font-size:12.8px;color:var(--muted);text-align:center;margin-top:9px;line-height:1.6}

/* 提示框 */
.tip{display:flex;gap:11px;margin:18px 0 0;padding:13px 16px;border-radius:11px;font-size:14.8px;line-height:1.7;background:var(--brand-soft);color:var(--ink-2);border-left:3px solid var(--brand)}
.tip .lb{flex:0 0 auto;font-weight:800;color:var(--brand);font-size:12.5px;letter-spacing:.6px;padding-top:2px}
.tip.warn{background:var(--warn-soft);border-left-color:var(--warn)}
.tip.warn .lb{color:var(--warn)}

/* 页脚 */
footer{margin-top:64px;padding-top:24px;border-top:1px solid var(--line);color:var(--muted);font-size:12.5px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}
footer .brand{color:var(--brand);font-weight:700}

@media (max-width:880px){
  .wrap{grid-template-columns:minmax(0,1fr);gap:0;padding:0 18px}
  .toc{display:none}
  .main{padding:34px 0 64px}
}
@media print{
  #progress,.toc{display:none!important}
  body{background:#fff}
  .wrap{display:block;max-width:none;padding:0}
  .main{padding:0}
  .step,.section{break-inside:avoid}
  .cover img,figure.shot img{box-shadow:none}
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


# ---------------------------------------------------------------- 渲染

_STRINGS = {
    "zh": {
        "untitled": "未命名教程",
        "part": "第 %d 部分",
        "step": "第 %d 步",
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
        "part": "Part %d",
        "step": "Step %d",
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


def _render_images(images):
    if not images:
        return ""
    out = []
    for img in images:
        src = (img or {}).get("src") or ""
        if not src:
            continue
        caption = esc((img or {}).get("caption") or "")
        cap = ('<figcaption>' + caption + '</figcaption>') if caption else ""
        out.append('<figure class="shot"><img src="' + esc(src) + '" alt="' + caption + '">' + cap + '</figure>')
    return "".join(out)


def _render_tip(tip, lang="zh"):
    if not tip:
        return ""
    kind = (tip.get("kind") or "").strip()
    text = esc(tip.get("text") or "").strip()
    if kind not in _TIP_CLASS or not text:
        return ""
    label, cls = _str(lang)["tip"][kind], _TIP_CLASS[kind]
    return '<div class="' + cls + '"><span class="lb">' + label + '</span><div>' + text.replace("\n", "<br>") + "</div></div>"


def build_html(doc, preview=False, lang="zh"):
    """把文档 dict 渲染为完整 HTML 字符串。lang 取 zh / en。"""
    doc = doc or {}
    S = _str(lang)
    lang_code = S["lang"]
    title = (doc.get("title") or "").strip() or S["untitled"]
    subtitle = (doc.get("subtitle") or "").strip()
    author = (doc.get("author") or "").strip()
    version = (doc.get("version") or "").strip()
    date = (doc.get("date") or "").strip()
    cover = (doc.get("cover") or "").strip()
    nodes = doc.get("nodes") or []

    today = datetime.date.today().strftime("%Y-%m-%d")

    # --- 目录与正文
    toc = []
    body = []
    step_idx = 0
    sec_idx = 0
    for node in nodes:
        if not isinstance(node, dict):
            continue
        nid = esc(node.get("id") or "")
        ntype = node.get("type") or "step"
        ntitle = (node.get("title") or "").strip()

        if ntype == "section":
            sec_idx += 1
            h = ntitle or (S["part"] % sec_idx)
            toc.append(
                '<a class="sec" data-target="' + nid + '" href="#' + nid + '">' + esc(h) + "</a>"
            )
            body.append(
                '<div class="section" id="' + nid + '"><h2>' + esc(h) + "</h2></div>"
            )
            continue

        step_idx += 1
        h = ntitle or (S["step"] % step_idx)
        num = "%02d" % step_idx
        toc.append(
            '<a data-target="' + nid + '" href="#' + nid + '">'
            + '<span class="n">' + num + "</span>" + esc(h) + "</a>"
        )
        parts = [
            '<div class="step" id="' + nid + '">',
            '<div class="step-head"><span class="step-no">' + num + '</span><h3>' + esc(h) + "</h3></div>",
        ]
        rich = sanitize_rich(node.get("html") or "")
        if rich:
            parts.append('<div class="step-body">' + rich + "</div>")
        parts.append(_render_images(node.get("images")))
        parts.append(_render_tip(node.get("tip"), lang))
        parts.append("</div>")
        body.append("".join(parts))

    # --- 头部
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
        cover_html = ('<div class="cover"><img src="' + esc(cover)
                     + '" alt="' + S["cover"] + '"></div>')

    if not body:
        body.append(
            '<div class="step"><div class="step-body"><p style="color:var(--muted)">'
            + S["empty"] + "</p></div></div>"
        )

    if preview:
        # 预览时不做进度条与滚动监听（减少开销），其余完全一致
        prog = ""
        script = ""
    else:
        prog = '<div id="progress"></div>'
        script = "<script>" + JS + "</script>"

    toc_html = ""
    if toc:
        toc_html = (
            '<nav class="toc"><p class="toc-title">' + S["toc"] + "</p>"
            + "".join(toc)
            + "</nav>"
        )
    footer_text = (
        "<footer><span>"
        + S["made_by"].format('<span class="brand">TutStudio</span>')
        + "</span><span>" + S["generated"] + today + "</span></footer>"
    )

    document = (
        "<!DOCTYPE html>\n<html lang=\"" + lang_code + "\">\n<head>\n"
        '<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width,initial-scale=1">\n'
        "<title>" + esc(title) + "</title>\n"
        "<style>" + CSS + "</style>\n"
        "</head>\n<body>\n"
        + prog
        + '<div class="wrap">'
        + toc_html
        + '<main class="main">'
        + "".join(head)
        + cover_html
        + "".join(body)
        + footer_text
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
