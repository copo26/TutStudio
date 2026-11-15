# -*- coding: utf-8 -*-
"""生成示例教程项目（.tutproj）与对应的导出 HTML，用于自测与开箱体验。"""

import base64
import io
import json
import os
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import render  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "examples")
os.makedirs(OUT, exist_ok=True)


def data_url(name, maxw=1240, quality=86):
    path = os.path.join(HERE, "assets", name)
    im = Image.open(path).convert("RGB")
    if im.width > maxw:
        im = im.resize((maxw, round(im.height * maxw / im.width)), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=quality, optimize=True)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()


PHOTO = data_url("photo.jpg")
DIAGRAM = data_url("diagram.jpg", maxw=1100)


def fig(src, caption):
    return (
        '<figure class="shot-img"><img src="' + src + '" alt="">'
        "<figcaption>" + caption + "</figcaption></figure>"
    )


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

doc = {
    "v": 1,
    "title": "用 Arduino 点亮第一颗 LED",
    "subtitle": "从零开始，十五分钟完成人生第一次硬件点亮",
    "author": "TutStudio 示例",
    "version": "1.0",
    "date": "2026-11-15",
    "cover": PHOTO,
    "nodes": [
        {
            "id": "n1",
            "type": "section",
            "title": "准备材料",
            "html": "",
            "images": [],
            "tip": {"kind": "", "text": ""},
        },
        {
            "id": "n2",
            "type": "step",
            "title": "先认识一下这些元件",
            "html": (
                "<p>这次要用到的东西不多，桌面上摆好就可以开始：</p>"
                "<ul>"
                "<li>一块 <b>Arduino UNO</b> 开发板，和一根数据线</li>"
                "<li>一块白色面包板，不需要焊接</li>"
                "<li>一颗 <b>红色 LED</b> 灯珠，长脚是正极</li>"
                "<li>一只 <b>220Ω 电阻</b>，用来限制电流，保护灯珠</li>"
                "<li>两三根公对公跳线</li>"
                "</ul>"
                "<p>照片里就是全部材料，摆好后先别通电，下一步再接线。</p>"
                + fig(PHOTO, "桌面上的全部材料：开发板、面包板、LED、电阻和跳线")
            ),
            "images": [],
            "tip": {"kind": "tip", "text": "LED 是分正负极的：长脚（正极）接电阻，短脚接 GND，接反了不会亮。"},
        },
        {
            "id": "n3",
            "type": "step",
            "title": "把 LED 和电阻插到面包板上",
            "html": (
                "<p>面包板中间的那条凹槽把左右两半隔开，同一列五个孔在内部是连通的。</p>"
                "<ol>"
                "<li>把 LED 的两只脚插进凹槽两侧，长脚在左边，短脚在右边。</li>"
                "<li>电阻一端插在 LED 长脚同一列的孔里，另一端跨到旁边一列。</li>"
                "<li>用手轻轻推一下，确认元件没有松动。</li>"
                "</ol>"
                + fig(DIAGRAM, "接线示意：数字引脚经过电阻接到 LED 正极，负极回到 GND")
            ),
            "images": [],
            "tip": {"kind": "warn", "text": "不要跳过电阻直接把 LED 接到 5V 和 GND，灯珠会瞬间烧毁，甚至烫到手。"},
        },
        {
            "id": "n4",
            "type": "section",
            "title": "接线与烧录",
            "html": "",
            "images": [],
            "tip": {"kind": "", "text": ""},
        },
        {
            "id": "n5",
            "type": "step",
            "title": "连上三根跳线",
            "html": (
                "<p>接下来把面包板和开发板连起来，一共三根线：</p>"
                "<ol>"
                "<li>电阻的空闲一端 → 开发板的 <b>数字引脚 13</b></li>"
                "<li>LED 短脚所在列 → 面包板上的 <b>GND</b> 排</li>"
                "<li>面包板 GND 排 → 开发板的 <b>GND</b> 引脚</li>"
                "</ol>"
                "<p>插好之后的样子应该和照片差不多，跳线不要压到别元件的脚。</p>"
                "<blockquote>板子上标着 13 的那个引脚旁边有一颗板载 LED，所以第 13 脚也叫 LED 脚。</blockquote>"
            ),
            "images": [],
            "tip": {"kind": "note", "text": "接线时开发板最好先拔掉 USB，全部接好再插上，可以避免手抖短路。"},
        },
        {
            "id": "n6",
            "type": "step",
            "title": "写一段让灯闪烁的程序",
            "html": (
                "<p>打开 Arduino IDE，新建一个空白的 sketch，把下面的代码整段粘进去：</p>"
                "<pre><code>" + CODE + "</code></pre>"
                "<p>这段程序只做一件事：把 13 号引脚设为输出，然后每秒在高电平和低电平之间切换一次。</p>"
                "<ul>"
                "<li><code>setup()</code> 只在开机时跑一次，用来初始化。</li>"
                "<li><code>loop()</code> 会一直重复执行。</li>"
                "<li><code>delay(1000)</code> 表示停 1 秒，单位是毫秒。</li>"
                "</ul>"
            ),
            "images": [],
            "tip": {"kind": "tip", "text": "IDE 没装的话去 arduino.cc 官网下载，装好后第一次要选对开发板型号和串口号。"},
        },
        {
            "id": "n7",
            "type": "step",
            "title": "上传程序，看它亮起来",
            "html": (
                "<p>把 USB 线插到电脑上，板子上的电源灯会先亮起来。</p>"
                "<ol>"
                "<li>在「工具」菜单里把开发板选成 <b>Arduino UNO</b>。</li>"
                "<li>端口选择带 USB 字样或 COMx 的那一项。</li>"
                "<li>点左上角的向右箭头按钮开始上传，等进度条走完。</li>"
                "</ol>"
                "<p>上传成功的瞬间，你会看到面包板上那颗红灯开始一秒一闪地呼吸。</p>"
            ),
            "images": [],
            "tip": {"kind": "note", "text": "如果上传一直失败：换一根数据线（很多是只能充电的线）、确认端口没被别的软件占用、然后重新插拔一次。"},
        },
    ],
}

project_path = os.path.join(OUT, "sample-zh.tutproj")
with open(project_path, "w", encoding="utf-8") as fp:
    json.dump(doc, fp, ensure_ascii=False, indent=1)

html_path = os.path.join(OUT, "sample-zh.html")
with open(html_path, "w", encoding="utf-8") as fp:
    fp.write(render.build_html(doc))

print("project:", project_path, round(os.path.getsize(project_path) / 1024), "KB")
print("html:   ", html_path, round(os.path.getsize(html_path) / 1024), "KB")
print("words:", render.word_count(doc))


# ---------------------------------------------------------------- 英文示例
doc_en = {
    "v": 1,
    "title": "Blink your first LED with Arduino",
    "subtitle": "From a pile of parts to a glowing LED in fifteen minutes.",
    "author": "TutStudio",
    "version": "1.0",
    "date": "2026-11-15",
    "cover": PHOTO,
    "nodes": [
        {
            "id": "s1", "type": "section", "title": "Getting ready",
            "html": "", "images": [], "tip": {"kind": "", "text": ""},
        },
        {
            "id": "n1", "type": "step", "title": "Meet the components",
            "html": (
                "<p>Put everything on the desk before you start. You need:</p>"
                "<ul><li>An <b>Arduino UNO</b> board and a USB cable</li>"
                "<li>A breadboard and three jumper wires</li>"
                "<li>One red LED and one 220 \u03a9 resistor</li></ul>"
            ),
            "images": [],
            "tip": {"kind": "warn", "text": "Always unplug the USB cable before rewiring."},
        },
        {
            "id": "n2", "type": "step", "title": "Wire it up",
            "html": (
                "<p>The LED has two legs of different lengths. The long one is the "
                "positive leg, and it goes through the resistor to pin 9; the short "
                "one goes to GND.</p>"
                "<pre><code>D9 --- [220\u03a9] --- |LED&gt; --- GND</code></pre>"
            ),
            "images": [],
            "tip": {"kind": "tip", "text": "Bend the legs gently so they slide into the breadboard."},
        },
        {
            "id": "s2", "type": "section", "title": "Making it glow",
            "html": "", "images": [], "tip": {"kind": "", "text": ""},
        },
        {
            "id": "n3", "type": "step", "title": "Upload the sketch",
            "html": (
                "<p>Open the Arduino IDE, paste the code below and press upload. "
                "The LED should start blinking once the transfer finishes.</p>"
                "<pre><code>void setup() {\n  pinMode(9, OUTPUT);\n}\n\n"
                "void loop() {\n  digitalWrite(9, HIGH);\n  delay(500);\n"
                "  digitalWrite(9, LOW);\n  delay(500);\n}</code></pre>"
            ),
            "images": [],
            "tip": {"kind": "note", "text": "If nothing happens, check that the correct board and port are selected."},
        },
    ],
}

with open(os.path.join(OUT, "sample-tutorial-en.html"), "w", encoding="utf-8") as fp:
    fp.write(render.build_html(doc_en, lang="en"))
print("html(en):", os.path.join(OUT, "sample-tutorial-en.html"))
