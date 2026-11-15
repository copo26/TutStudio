# -*- coding: utf-8 -*-
"""后端接口自测：保存项目、读回、预览、自动草稿。不涉及 GUI 对话框。"""

import json
import os
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import main  # noqa: E402
import render  # noqa: E402

sample = os.path.join(HERE, "..", "dist", "示例教程.tutproj")
with open(sample, "r", encoding="utf-8") as fp:
    doc = json.load(fp)
payload = json.dumps(doc, ensure_ascii=False)

api = main.Api()

tmp_dir = tempfile.mkdtemp(prefix="tutstudio_")
tmp_file = os.path.join(tmp_dir, "测试项目.tutproj")
api.current_path = tmp_file

res = api.save_project(payload, False)
print("save_project:", res)
assert res.get("ok"), "保存失败"
assert os.path.getsize(tmp_file) > 0

with open(tmp_file, "r", encoding="utf-8") as fp:
    back = json.load(fp)
print("readback nodes:", len(back["nodes"]), "title:", back["title"])
assert len(back["nodes"]) == len(doc["nodes"])
assert back["nodes"][0]["title"] == doc["nodes"][0]["title"]

html = api.build_preview(payload)
print("preview html bytes:", len(html))
assert html.startswith("<!DOCTYPE html>")
assert "<script>" not in html, "预览不应包含脚本"

ok = api.autosave(payload)
draft = json.load(open(str(main.DRAFT_FILE), "r", encoding="utf-8"))
print("autosave:", ok, "draft keys:", list(draft.keys()))
assert ok and draft["doc"]["title"] == doc["title"]

# 清洗逻辑
dirty = '<p onclick="alert(1)">x</p><script>alert(2)</script><a href="javascript:alert(3)">a</a>'
clean = render.sanitize_rich(dirty)
print("sanitize:", clean)
assert "script" not in clean.lower()
assert "onclick" not in clean.lower()
assert "javascript:" not in clean.lower()

# 保存后 dirty 状态
api.set_dirty(True)
print("dirty flag:", api.dirty)
api.save_project(payload, False)
print("after save dirty:", api.dirty)
assert api.dirty is False

print("\nALL PASS")
