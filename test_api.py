# -*- coding: utf-8 -*-
"""后端接口自测：保存 / 读回 / 预览 / 草稿 / 导出选项 / 清洗。

不涉及 GUI 文件对话框，所以可以直接跑：
    python test_api.py
"""

import json
import os
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import main  # noqa: E402
import render  # noqa: E402

# 测试用的草稿不要写到真实的应用数据目录，免得覆盖用户的草稿
TMP_DIR = tempfile.mkdtemp(prefix="tutstudio_")
main.DRAFT_FILE = main.Path(os.path.join(TMP_DIR, "draft.json"))
main.DATA_DIR = TMP_DIR

SAMPLE = os.path.join(HERE, "examples", "sample-zh.tutproj")
OLD_SAMPLE = os.path.join(HERE, "..", "dist", "示例教程.tutproj")

if os.path.exists(SAMPLE):
    with open(SAMPLE, "r", encoding="utf-8") as fp:
        doc = json.load(fp)
else:  # 还没生成示例时用一个最小文档顶上
    doc = {
        "v": 2,
        "title": "测试教程",
        "nodes": [{"id": "a", "type": "step", "title": "第一步", "html": "<p>内容</p>"}],
    }

payload = json.dumps(doc, ensure_ascii=False)
api = main.Api()
api.current_path = os.path.join(TMP_DIR, "测试项目.tutproj")

# ---------------------------------------------------------------- 首启动标记
# 选过语言后 first_run 必须变 False（前端靠它决定要不要弹语言选择）
b0 = api.bootstrap()
print("bootstrap first_run:", b0.get("first_run"), "lang:", b0.get("lang"))
assert "first_run" in b0, "bootstrap 要带 first_run"
api.set_lang(b0.get("lang") or "zh")
assert api.bootstrap().get("first_run") is False, "选过语言后不应再问"

# ---------------------------------------------------------------- 自动更新
# 源码运行不该换文件；快照字段要齐，前端才画得出状态
print("bootstrap version:", b0.get("version"), "update:", b0.get("update", {}).get("state"))
assert b0.get("version") == main.APP_VERSION
assert set(("state", "local", "has_update", "percent")) <= set(b0.get("update") or {})
snap = api.get_update_state()
assert snap.get("local") == main.APP_VERSION
assert api.apply_update(False).get("ok") is False, "源码运行不能换 exe"

# ---------------------------------------------------------------- 项目读写
res = api.save_project(payload, False)
print("save_project:", res)
assert res.get("ok"), "保存失败"
assert os.path.getsize(api.current_path) > 0

with open(api.current_path, "r", encoding="utf-8") as fp:
    back = json.load(fp)
print("readback nodes:", len(back["nodes"]), "title:", back["title"])
assert len(back["nodes"]) == len(doc["nodes"])
assert back["nodes"][0]["title"] == doc["nodes"][0]["title"]

# ---------------------------------------------------------------- 预览
html = api.build_preview(payload)
print("preview bytes:", len(html))
assert html.startswith("<!DOCTYPE html>")
assert "<script>" not in html, "预览不应包含脚本"

# 预览也要认导出选项（背景 / 水印 / 层级）
html2 = api.build_preview(
    payload,
    "en",
    json.dumps({
        "watermark": False,
        "toc": False,
        "level": "show",
        "bg": {"type": "color", "color": "#123456"},
    }),
)
assert "background-color:#123456" in html2
assert "Made with" not in html2
assert 'class="wrap no-toc"' in html2
print("preview with options: ok")

# ---------------------------------------------------------------- 自动草稿
ok = api.autosave(payload)
with open(str(main.DRAFT_FILE), "r", encoding="utf-8") as fp:
    draft = json.load(fp)
print("autosave:", ok, "draft keys:", list(draft.keys()))
assert ok and draft["doc"]["title"] == doc["title"]

# ---------------------------------------------------------------- 设置持久化
assert api.set_settings(json.dumps({"theme": "dark", "export": {"watermark": False}})) is True
saved = json.load(open(str(main.CONFIG_FILE), "r", encoding="utf-8"))
assert saved["settings"]["theme"] == "dark"
print("settings persisted:", saved["settings"])

# ---------------------------------------------------------------- 清洗
dirty = '<p onclick="alert(1)">x</p><script>alert(2)</script><a href="javascript:alert(3)">a</a>'
clean = render.sanitize_rich(dirty)
print("sanitize:", clean)
assert "script" not in clean.lower()
assert "onclick" not in clean.lower()
assert "javascript:" not in clean.lower()

# contenteditable 不该出现在导出正文里
assert "contenteditable" not in render.sanitize_rich('<p contenteditable="false">x</p>')

# ---------------------------------------------------------------- 层级自动识别
def count(html_text, needle):
    return html_text.count(needle)


one_part = {
    "v": 3, "title": "T",
    "nodes": [
        {"id": "o", "type": "outline", "title": "唯一大纲", "html": ""},
        {"id": "p", "type": "part", "title": "唯一部分", "html": ""},
        {"id": "a", "type": "step", "title": "步骤一", "html": "<p>x</p>"},
    ],
}
auto = render.build_html(one_part, lang="zh")
assert count(auto, '<section class="lvl-outline"') == 0, "只有一个大纲时应隐藏"
assert count(auto, '<section class="lvl-part"') == 0, "只有一个部分时应隐藏"

two_levels = {
    "v": 3, "title": "T",
    "nodes": [
        {"id": "o1", "type": "outline", "title": "大纲一", "html": ""},
        {"id": "p1", "type": "part", "title": "部分一", "html": ""},
        {"id": "a", "type": "step", "title": "步骤一", "html": ""},
        {"id": "p2", "type": "part", "title": "部分二", "html": ""},
        {"id": "b", "type": "step", "title": "步骤二", "html": ""},
        {"id": "o2", "type": "outline", "title": "大纲二", "html": ""},
        {"id": "p3", "type": "part", "title": "部分三", "html": ""},
        {"id": "c", "type": "step", "title": "步骤三", "html": ""},
    ],
}
two = render.build_html(two_levels, lang="zh")
assert count(two, '<section class="lvl-outline"') == 2
assert count(two, '<section class="lvl-part"') == 3

# 强制始终显示：只有一个也打印出来
forced = render.build_html(one_part, lang="zh", options={"level": "show"})
assert count(forced, '<section class="lvl-outline"') == 1
assert count(forced, '<section class="lvl-part"') == 1
# 部分编号：有大纲时是 1.1，只有一个大纲被隐藏时退化为 01
assert "1.1" in forced
assert "01" in render.build_html(one_part, lang="zh")
print("level detection: ok")

# ---------------------------------------------------------------- 水印 / 公式
# 老工程里的小结（type=summary 或 step+summary）现在都按普通步骤渲染
legacy_sum = render.build_html(
    {"v": 2, "nodes": [
        {"id": "x", "type": "summary", "title": "小结", "html": "<p>收尾</p>"},
        {"id": "y", "type": "step", "summary": True, "title": "旧小结", "html": "<p>收尾二</p>"},
    ]}
)
assert '<aside class="lvl-sum"' not in legacy_sum, "小结样式应该已经删掉"
assert legacy_sum.count('<div class="step"') == 2, "老小结要按普通步骤输出"

no_wm = render.build_html(doc, options={"watermark": False})
assert "TutStudio 制作" not in no_wm and "Made with" not in no_wm

with_math = render.build_html(
    {"v": 2, "nodes": [{"id": "m", "type": "step", "html":
                       '<div class="math-block" data-tex="x">'
                       '<span class="katex"><span class="katex-html">x</span></span></div>'}]}
)
assert "@font-face" in with_math and "data:font/woff2;base64," in with_math
plain = render.build_html({"v": 2, "nodes": [{"id": "s", "type": "step", "html": "<p>无公式</p>"}]})
assert "@font-face" not in plain, "没有公式时不该注入 KaTeX 字体"
print("legacy summary / watermark / katex: ok")

# ---------------------------------------------------------------- 老版本文件兼容
if os.path.exists(OLD_SAMPLE):
    old = json.load(open(OLD_SAMPLE, "r", encoding="utf-8"))
    render.build_html(old)  # v1 只有 section / step，不应报错
    print("legacy v1 project: ok")

# ---------------------------------------------------------------- dirty 状态
api.set_dirty(True)
print("dirty:", api.dirty)
api.save_project(payload, False)
assert api.dirty is False

print("\nALL PASS")
