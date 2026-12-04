# -*- coding: utf-8 -*-
"""生成示例教程：.tutproj 项目文件 + 对应的导出 HTML。

示例本身也是一份"功能清单"：四类内容块、表格、公式、统计图、提示框、
图片与图注全部用上，方便开箱体验，也方便改完代码后做回归检查。

用法（在 TutStudio 目录下）：
    python make_sample.py
"""

import base64
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import render  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "examples")
os.makedirs(OUT, exist_ok=True)

KATEX_JS = os.path.join(HERE, "ui", "vendor", "katex", "katex.min.js")

# 一次性调用的渲染脚本：node render.js <katex.js> <tex> <displayMode 0|1>
_NODE_SCRIPT = (
    "const katex = require(process.argv[2]);"
    "process.stdout.write(katex.renderToString(process.argv[3],"
    "{throwOnError:true,displayMode:process.argv[4]==='1',output:'html'}));"
)


# ---------------------------------------------------------------- 工具函数


def data_url(name, maxw=1240, quality=86):
    """把 assets 里的图片压成 dataURL（项目文件与导出 HTML 都用它）。"""
    path = os.path.join(HERE, "assets", name)
    im = Image.open(path).convert("RGB")
    if im.width > maxw:
        im = im.resize((maxw, round(im.height * maxw / im.width)), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=quality, optimize=True)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()


def fig(src, caption):
    return (
        '<figure class="shot-img"><img src="' + src + '" alt="">'
        "<figcaption>" + caption + "</figcaption></figure>"
    )


def katex_html(tex, block=True):
    """用本机 node + 仓库里的 KaTeX 把公式渲染成 HTML。

    没有 node 时退化为源码显示（仍然能导出一个可读的文件），
    这样示例生成脚本在任何机器上都不会失败。
    """
    tag = "div" if block else "span"
    cls = "math-block" if block else "math-node"
    fallback = '<span class="fallback">%s</span>' % tex

    if not os.path.exists(KATEX_JS) or not shutil.which("node"):
        return '<%s class="%s" data-tex="%s">%s</%s>' % (tag, cls, tex, fallback, tag)

    tmp = None
    try:
        fd, tmp = tempfile.mkstemp(suffix=".js")
        with os.fdopen(fd, "w", encoding="utf-8") as fp:
            fp.write(_NODE_SCRIPT)
        res = subprocess.run(
            ["node", tmp, KATEX_JS, tex, "1" if block else "0"],
            capture_output=True,
            timeout=20,
        )
        html = res.stdout.decode("utf-8", "replace").strip()
        if res.returncode != 0 or not html:
            html = fallback
    except Exception:
        html = fallback
    finally:
        if tmp and os.path.exists(tmp):
            try:
                os.remove(tmp)
            except OSError:
                pass

    return '<%s class="%s" data-tex="%s">%s</%s>' % (tag, cls, tex, html, tag)


def table(head, rows):
    """生成一个简单表格（首行为表头）。"""
    out = ["<table><thead><tr>"]
    out += ["<th>" + h + "</th>" for h in head]
    out.append("</tr></thead><tbody>")
    for row in rows:
        out.append("<tr>" + "".join("<td>" + c + "</td>" for c in row) + "</tr>")
    out.append("</tbody></table>")
    return "".join(out)


def chart(kind, items, caption):
    """把图表数据写成一个原子块。

    SVG 由前端的 chart.js 生成；这里为了不重复实现绘图逻辑，
    用 node 跑一次 chart.js（它只依赖 window，可以脱离浏览器执行）。
    """
    js = os.path.join(HERE, "ui", "chart.js")
    payload = json.dumps({"type": kind, "items": items, "caption": caption}, ensure_ascii=False)
    svg = ""
    if os.path.exists(js) and shutil.which("node"):
        tmp = None
        try:
            fd, tmp = tempfile.mkstemp(suffix=".js")
            with os.fdopen(fd, "w", encoding="utf-8") as fp:
                fp.write(
                    "global.window={};"
                    "new Function('window',require('fs').readFileSync(process.argv[2],'utf8'))(global.window);"
                    "process.stdout.write(global.window.TutChart.render(JSON.parse(process.argv[3])));"
                )
            res = subprocess.run(["node", tmp, js, payload], capture_output=True, timeout=20)
            if res.returncode == 0:
                svg = res.stdout.decode("utf-8", "replace")
        except Exception:
            svg = ""
        finally:
            if tmp and os.path.exists(tmp):
                try:
                    os.remove(tmp)
                except OSError:
                    pass

    return (
        '<figure class="chart-node" data-chart-type="%s" data-chart-items=\'%s\' data-caption="%s">%s'
        "<figcaption>%s</figcaption></figure>"
        % (kind, json.dumps(items, ensure_ascii=False), caption, svg, caption)
    )


def node(nid, ntype, title, html="", tip=None, summary=False):
    """一个内容块。outline / part 只有标题；step 有正文；summary=True 时是"小结步骤"。"""
    return {
        "id": nid,
        "type": ntype,
        "title": title,
        "html": html,
        "images": [],
        "tip": tip or {"kind": "", "text": ""},
        "summary": bool(summary),
    }


# ---------------------------------------------------------------- 素材


PHOTO = data_url("photo.jpg")
DIAGRAM = data_url("diagram.jpg", maxw=1100)

CODE = """const int LED = 13;

void setup() {
  pinMode(LED, OUTPUT);
}

void loop() {
  digitalWrite(LED, HIGH);
  delay(1000);
  digitalWrite(LED, LOW);
  delay(1000);
}"""


# ---------------------------------------------------------------- 中文示例


def build_zh():
    formula = katex_html(r"R=\frac{V_{cc}-V_f}{I}=\frac{5V-2V}{0.02A}=150\Omega", block=True)
    inline_i = katex_html(r"I", block=False)
    inline_r = katex_html(r"R", block=False)

    nodes = [
        node("o1", "outline", "准备工作"),
        node("p1", "part", "认识这些元件"),
        node(
            "n1", "step", "先认识一下这些元件",
            "<p>这次要用到的东西不多，桌面上摆好就可以开始。先把它们认一遍：</p>"
            + table(
                ["元件", "数量", "作用"],
                [
                    ["Arduino UNO", "1 块", "控制引脚输出电压"],
                    ["红色 LED", "1 颗", "发光，长脚是正极"],
                    ["220Ω 电阻", "1 只", "限制电流，保护灯珠"],
                    ["面包板", "1 块", "免焊接线平台"],
                ],
            )
            + "<p>照片里就是全部材料（见封面），摆好后先别通电，下一步再接线。</p>",
            {"kind": "tip", "text": "LED 分正负极：长脚（正极）接电阻，短脚接 GND，接反了不会亮，但也不会烧坏。"},
        ),
        node(
            "n2", "step", "面包板为什么不用焊",
            "<p>面包板中间那条凹槽把左右两半隔开，同一列五个孔在内部是连通的；"
            "上下两条标着红蓝线的长排分别是电源和地。</p>"
            "<ul><li>凹槽两侧<strong>不连通</strong>，所以 LED 两只脚要跨在凹槽两边</li>"
            "<li>同一列五个孔<strong>彼此连通</strong>，可以直接插元件和跳线</li></ul>",
            {"kind": "note", "text": "插拔元件时扶着板子，别把面板撬起来。"},
        ),
        node("p2", "part", "接线与烧录"),
        node(
            "n3", "step", "连上三根跳线",
            "<ol>"
            "<li>电阻的空闲一端 → 开发板的 <b>数字引脚 13</b></li>"
            "<li>LED 短脚所在列 → 面包板上的 <b>GND</b> 排</li>"
            "<li>面包板 GND 排 → 开发板的 <b>GND</b> 引脚</li>"
            "</ol>"
            + fig(DIAGRAM, "接线示意：数字引脚经过电阻接到 LED 正极，负极回到 GND"),
            {"kind": "warn", "text": "不要跳过电阻直接把 LED 接到 5V 和 GND，灯珠会瞬间烧毁，甚至烫到手。"},
        ),
        node(
            "n4", "step", "电阻要多大：算一下就知道了",
            "<p>电阻太小，电流会超过 LED 的承受范围；太大，灯又不够亮。用欧姆定律先算一遍：</p>"
            + formula
            + "<p>式子里 " + inline_i + " 是电流，" + inline_r + " 是电阻，"
            "<b>Vcc</b> 是电源电压 5V，<b>Vf</b> 是 LED 的正向压降 2V 左右。"
            "算出来 150Ω，手上没有这个值就取最接近的 <b>220Ω</b>，宁可暗一点也别过流。</p>"
            + chart(
                "bar",
                [
                    {"label": "150Ω", "value": 20},
                    {"label": "220Ω", "value": 13.6},
                    {"label": "330Ω", "value": 9.1},
                    {"label": "1kΩ", "value": 3},
                ],
                "不同限流电阻对应的电流（单位 mA，5V 供电）",
            ),
            {"kind": "tip", "text": "LED 亮度对电流很敏感，20mA 和 13mA 肉眼看差别其实不大。"},
        ),
        node(
            "n5", "step", "写一段让灯闪烁的程序",
            "<p>打开 Arduino IDE，新建一个空白的 sketch，把下面的代码整段粘进去：</p>"
            "<pre><code>" + CODE + "</code></pre>"
            "<p>这段程序只做一件事：把 13 号引脚设为输出，然后每秒在高电平和低电平之间切换一次。</p>"
            "<ul><li><code>setup()</code> 只在开机时跑一次</li>"
            "<li><code>loop()</code> 会一直重复执行</li>"
            "<li><code>delay(1000)</code> 表示停 1 秒，单位是毫秒</li></ul>",
            {"kind": "tip", "text": "IDE 没装的话去 arduino.cc 下载，装好后第一次要选对开发板型号和串口号。"},
        ),
        node(
            "n6", "step", "上传程序，看它亮起来",
            "<ol><li>在「工具」菜单里把开发板选成 <b>Arduino UNO</b></li>"
            "<li>端口选择带 USB 字样或 COMx 的那一项</li>"
            "<li>点左上角的向右箭头开始上传，等进度条走完</li></ol>"
            "<p>上传成功的瞬间，面包板上那颗红灯就会一秒一闪地呼吸起来。</p>",
            {"kind": "note", "text": "上传一直失败？先换根数据线（很多线只能充电）、确认端口没被占用，再重新插拔一次。"},
        ),
        node(
            "n7", "step", "小结",
            "<p>到这一步，你已经完成了一次完整的硬件实验：认元件、算参数、接线、写代码、上传。"
            "下次可以试试把 <code>delay()</code> 改成渐变，做一段呼吸灯效果。</p>",
            summary=True,
        ),
        node("o2", "outline", "再往前走一步"),
        node("p3", "part", "让它更好玩"),
        node(
            "n8", "step", "改成呼吸灯",
            "<p>把 <code>digitalWrite()</code> 换成 <code>analogWrite()</code>，"
            "用 <code>for</code> 循环让数值从 0 慢慢加到 255，就能看到亮度平滑变化。</p>"
            "<pre><code>for (int i = 0; i &lt;= 255; i += 5) {\n"
            "  analogWrite(LED, i);\n  delay(20);\n}</code></pre>"
            "<p>注意只有带 <b>~</b> 标记的引脚才支持 PWM 调光。</p>",
            {"kind": "warn", "text": "13 号引脚在某些板子上 PWM 表现不稳定，改接 9 号脚会更顺滑。"},
        ),
    ]

    return {
        "v": 3,
        "title": "用 Arduino 点亮第一颗 LED",
        "subtitle": "从零开始，十五分钟完成人生第一次硬件点亮",
        "author": "TutStudio 示例",
        "version": "1.1",
        "date": "2026-12-04",
        "cover": PHOTO,
        "nodes": nodes,
    }


# ---------------------------------------------------------------- 英文示例


def build_en():
    formula = katex_html(r"R=\frac{V_{cc}-V_f}{I}=\frac{5-2}{0.02}=150\Omega", block=True)

    nodes = [
        node("o1", "outline", "Getting ready"),
        node("p1", "part", "Meet the parts"),
        node(
            "n1", "step", "What is in the box",
            "<p>Put everything on the desk before you start:</p>"
            + table(
                ["Part", "Qty", "Why"],
                [
                    ["Arduino UNO", "1", "Drives the pin"],
                    ["Red LED", "1", "Emits light"],
                    ["220 Ohm resistor", "1", "Limits current"],
                    ["Breadboard", "1", "Solderless wiring"],
                ],
            ),
            {"kind": "warn", "text": "Always unplug the USB cable before rewiring."},
        ),
        node("p2", "part", "Wire and upload"),
        node(
            "n2", "step", "Work out the resistor",
            "<p>The LED needs a current limiter. Ohm's law gives it in one line:</p>"
            + formula
            + "<p>150 Ohm is the exact value; 220 Ohm is the closest common one and is safer.</p>"
            + chart(
                "line",
                [
                    {"label": "150Ω", "value": 20},
                    {"label": "220Ω", "value": 13.6},
                    {"label": "330Ω", "value": 9.1},
                    {"label": "1kΩ", "value": 3},
                ],
                "Current through the LED for different resistors (mA)",
            ),
        ),
        node(
            "n3", "step", "Upload the sketch",
            "<p>Open the Arduino IDE, paste the code and hit upload.</p>"
            "<pre><code>void setup() {\n  pinMode(13, OUTPUT);\n}\n\n"
            "void loop() {\n  digitalWrite(13, HIGH);\n  delay(500);\n"
            "  digitalWrite(13, LOW);\n  delay(500);\n}</code></pre>",
            {"kind": "note", "text": "If nothing happens, check the board and port selection."},
        ),
        node("n4", "step", "Summary",
            "<p>You just went through a full hardware loop: parts, maths, wiring, code, upload. "
            "Next stop: swap <code>digitalWrite</code> for <code>analogWrite</code> and make it breathe.</p>",
            summary=True),
        node("o2", "outline", "Going further"),
        node("p3", "part", "Make it breathe"),
        node(
            "n5", "step", "Turn it into a breathing light",
            "<p>Swap <code>digitalWrite()</code> for <code>analogWrite()</code> and let a "
            "<code>for</code> loop push the value from 0 to 255:</p>"
            "<pre><code>for (int i = 0; i &lt;= 255; i += 5) {\n"
            "  analogWrite(LED, i);\n  delay(20);\n}</code></pre>"
            "<p>Only pins marked with <b>~</b> support PWM dimming.</p>",
            {"kind": "warn", "text": "PWM on pin 13 is uneven on some boards; pin 9 is smoother."},
        ),
    ]

    return {
        "v": 3,
        "title": "Blink your first LED with Arduino",
        "subtitle": "From a pile of parts to a glowing LED in fifteen minutes.",
        "author": "TutStudio",
        "version": "1.1",
        "date": "2026-12-04",
        "cover": PHOTO,
        "nodes": nodes,
    }


# ---------------------------------------------------------------- 输出


def main():
    doc = build_zh()
    project_path = os.path.join(OUT, "sample-zh.tutproj")
    with open(project_path, "w", encoding="utf-8") as fp:
        json.dump(doc, fp, ensure_ascii=False, indent=1)

    html_path = os.path.join(OUT, "sample-zh.html")
    with open(html_path, "w", encoding="utf-8") as fp:
        fp.write(render.build_html(doc, lang="zh", options={"watermark": True, "level": "auto"}))

    doc_en = build_en()
    en_html = os.path.join(OUT, "sample-tutorial-en.html")
    with open(en_html, "w", encoding="utf-8") as fp:
        fp.write(render.build_html(doc_en, lang="en", options={"watermark": True, "level": "auto"}))

    en_proj = os.path.join(OUT, "sample-en.tutproj")
    with open(en_proj, "w", encoding="utf-8") as fp:
        json.dump(doc_en, fp, ensure_ascii=False, indent=1)

    for p in (project_path, html_path, en_html, en_proj):
        print("%-46s %5d KB" % (os.path.basename(p), round(os.path.getsize(p) / 1024)))
    print("words(zh):", render.word_count(doc), " words(en):", render.word_count(doc_en))


if __name__ == "__main__":
    main()
