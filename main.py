# -*- coding: utf-8 -*-
"""TutStudio —— 教程文档编辑器（桌面版）

界面用 HTML/CSS/JS 渲染在原生 WebView2 窗口里，Python 负责文件读写、
导出和窗口管理。整个程序最终打包成一个 exe。
"""

import json
import os
import sys
import time
import traceback
from pathlib import Path

import updater

APP_NAME = "TutStudio"
APP_TITLE = "教程文档编辑器"
APP_TITLES = {"zh": "教程文档编辑器", "en": "Tutorial Editor"}
APP_VERSION = "1.4.0"
PROJECT_EXT = ".tutproj"

MSG = {
    "bad_doc": {"zh": "文档数据格式错误", "en": "Invalid document data"},
    "write_fail": {
        "zh": "无法写入文件，请换个位置试试。",
        "en": "Could not write the file. Try another location.",
    },
    "bad_project": {
        "zh": "这不是一个有效的教程项目文件。",
        "en": "This is not a valid TutStudio project file.",
    },
    "untitled": {"zh": "未命名教程", "en": "Untitled tutorial"},
    "tutorial": {"zh": "教程", "en": "Tutorial"},
    "proj_type": {"zh": "教程项目", "en": "TutStudio project"},
    "all_type": {"zh": "所有文件", "en": "All files"},
    "html_type": {"zh": "HTML 文件", "en": "HTML file"},
    "preview_fail": {"zh": "预览失败", "en": "Preview failed"},
}


def msg(key, lang="zh"):
    item = MSG.get(key, {})
    return item.get(lang, item.get("zh", key))


def resource_dir():
    """打包后资源在 _MEIPASS 解压目录里，开发时在源码目录。"""
    base = getattr(sys, "_MEIPASS", None)
    if base:
        return base
    return os.path.dirname(os.path.abspath(__file__))


def data_dir():
    root = os.environ.get("APPDATA") or os.path.expanduser("~")
    path = Path(root) / APP_NAME
    path.mkdir(parents=True, exist_ok=True)
    return path


CONFIG_FILE = data_dir() / "config.json"
DRAFT_FILE = data_dir() / "draft.json"
LOG_FILE = data_dir() / "app.log"


def read_json(path, default=None):
    try:
        # utf-8-sig：兼容外部工具写入的带 BOM 的 JSON
        with open(path, "r", encoding="utf-8-sig") as fp:
            return json.load(fp)
    except Exception:
        return default


def write_json(path, data):
    tmp = str(path) + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fp:
        json.dump(data, fp, ensure_ascii=False)
    os.replace(tmp, str(path))


def append_log(text):
    try:
        if os.path.exists(LOG_FILE) and os.path.getsize(LOG_FILE) > 512 * 1024:
            os.remove(LOG_FILE)
        stamp = time.strftime("%Y-%m-%d %H:%M:%S")
        with open(LOG_FILE, "a", encoding="utf-8") as fp:
            fp.write("[%s] %s\n" % (stamp, text))
    except Exception:
        pass


class Api:
    """暴露给前端的接口。所有方法返回 JSON 可序列化的对象。"""

    def __init__(self):
        self._window = None
        self.dirty = False
        self.current_path = None
        self.config = read_json(CONFIG_FILE, {}) or {}
        self.last_dir = self.config.get("last_dir") or str(Path.home() / "Documents")
        lang = self.config.get("lang")
        self.lang = lang if lang in ("zh", "en") else "zh"
        # config.json 里没有 lang → 这台机器从没选过语言，界面要先问一次
        self.first_run = lang not in ("zh", "en")
        # 界面设置（主题、导出选项）整块存在 config.json 的 settings 里，
        # 结构由前端定义，后端只负责原样保存，避免两边字段对不上。
        settings = self.config.get("settings")
        self.settings = settings if isinstance(settings, dict) else {}
        # 自动更新：查清单、后台下载、退出时换文件都交给 updater
        self.updater = updater.Updater(APP_VERSION, data_dir(), self._log)
        self._update_applied = False

    # ---------------------------------------------------------- 基础设施

    def attach(self, window):
        self._window = window

    def _log(self, msg):
        append_log(str(msg))

    def log_error(self, msg):
        self._log("JS-ERROR: " + str(msg))
        return True

    def _remember(self, path):
        if not path:
            return
        self.last_dir = os.path.dirname(path) or self.last_dir
        recent = self.config.get("recent") or []
        recent = [p for p in recent if p != path]
        recent.insert(0, path)
        self.config["recent"] = recent[:8]
        self.config["last_dir"] = self.last_dir
        write_json(CONFIG_FILE, self.config)

    def _dialog(self, kind, **kwargs):
        if not self._window:
            return None
        try:
            result = self._window.create_file_dialog(kind, directory=self.last_dir, **kwargs)
        except Exception:
            self._log("dialog failed: " + traceback.format_exc())
            return None
        if not result:
            return None
        if isinstance(result, str):
            return result
        return result[0] if len(result) else None

    # ---------------------------------------------------------- 启动信息

    def bootstrap(self):
        self._log("启动 · 界面已连接")
        draft = read_json(DRAFT_FILE, None)
        return {
            "config": {
                "last_dir": self.last_dir,
                "recent": self.config.get("recent") or [],
            },
            "draft": draft,
            "lang": self.lang,
            "first_run": self.first_run,
            "settings": self.settings,
            "version": APP_VERSION,
            "update": self.updater.snapshot(),
        }

    # ---------------------------------------------------------- 自动更新

    def check_update(self):
        """查一下有没有新版本；结果里带上清单信息，前端据此决定要不要下载。"""
        return self.updater.check()

    def download_update(self):
        """后台下载（立刻返回，进度用 get_update_state 轮询）。"""
        return self.updater.download()

    def get_update_state(self):
        return self.updater.snapshot()

    def apply_update(self, restart=False):
        """换文件要在进程退出后做，所以这里只是把脚本挂上去。"""
        res = self.updater.apply(launch_after=bool(restart))
        if res.get("ok"):
            self._update_applied = True
        return res

    def restart_for_update(self):
        """用户点「立刻重启」：挂脚本 → 关窗口（脚本等退出后换文件并重启）。"""
        res = self.apply_update(True)
        if not res.get("ok"):
            return res
        self.dirty = False
        try:
            if self._window:
                self._window.destroy()
        except Exception:
            self._log("destroy failed: " + traceback.format_exc())
        return res

    def set_title(self, title, lang="zh"):
        base = APP_TITLES.get(lang, APP_TITLE)
        if self._window:
            try:
                name = (title or "").strip()
                if name:
                    self._window.set_title(name + " — " + base)
                else:
                    self._window.set_title(base)
            except Exception:
                pass
        return True

    def set_lang(self, lang):
        """记住界面语言，下次启动沿用。"""
        self.lang = "en" if lang == "en" else "zh"
        self.config["lang"] = self.lang
        self.first_run = False
        try:
            write_json(CONFIG_FILE, self.config)
        except Exception:
            self._log("save lang failed: " + traceback.format_exc())
        return self.lang

    def set_settings(self, settings_json):
        """保存界面设置（主题、导出选项等），结构由前端决定。

        这里刻意不校验字段：新增设置项时只改前端，后端不用跟着改。
        """
        try:
            data = json.loads(settings_json)
        except Exception:
            return False
        if not isinstance(data, dict):
            return False
        self.settings = data
        self.config["settings"] = data
        try:
            write_json(CONFIG_FILE, self.config)
        except Exception:
            self._log("save settings failed: " + traceback.format_exc())
            return False
        return True

    def set_dirty(self, flag):
        self.dirty = bool(flag)
        return True

    def on_closing(self):
        """返回 False 可阻止关闭（交给前端弹确认框）。"""
        if self.dirty:
            try:
                self._window.evaluate_js("window.__onCloseRequest && window.__onCloseRequest()")
            except Exception:
                pass
            return False
        self._apply_pending_update()
        return True

    def _apply_pending_update(self):
        """退出前把下好的更新挂上：不重启，下次打开就是新版。"""
        if self._update_applied:
            return
        if self.updater.can_apply():
            self.apply_update(False)

    def force_close(self):
        self.dirty = False
        self._apply_pending_update()
        try:
            if self._window:
                self._window.destroy()
        except Exception:
            self._log("destroy failed: " + traceback.format_exc())
        return True

    # ---------------------------------------------------------- 项目文件

    def save_project(self, doc_json, save_as=False):
        try:
            doc = json.loads(doc_json)
        except Exception:
            return {"ok": False, "msg": msg("bad_doc", self.lang)}
        path = self.current_path
        if save_as or not path:
            name = (doc.get("title") or msg("untitled", self.lang)).strip() \
                or msg("untitled", self.lang)
            name = "".join(c for c in name if c not in '\\/:*?"<>|')[:60]
            picked = self._dialog(
                _save_dialog(),
                save_filename=name + PROJECT_EXT,
                file_types=(
                    msg("proj_type", self.lang) + " (*" + PROJECT_EXT + ")",
                    msg("all_type", self.lang) + " (*.*)",
                ),
            )
            if not picked:
                return {"ok": False, "cancel": True}
            path = picked
            if not path.lower().endswith(PROJECT_EXT):
                path += PROJECT_EXT
        try:
            write_json(Path(path), doc)
        except Exception:
            return {"ok": False, "msg": msg("write_fail", self.lang)}
        self.current_path = path
        self.dirty = False
        self._remember(path)
        return {"ok": True, "path": path}

    def open_project(self):
        picked = self._dialog(
            _open_dialog(),
            allow_multiple=False,
            file_types=(
                msg("proj_type", self.lang) + " (*" + PROJECT_EXT + ";*.json)",
                msg("all_type", self.lang) + " (*.*)",
            ),
        )
        if not picked:
            return {"ok": False, "cancel": True}
        doc = read_json(picked, None)
        if not isinstance(doc, dict) or "nodes" not in doc:
            return {"ok": False, "msg": msg("bad_project", self.lang)}
        self.current_path = picked
        self.dirty = False
        self._remember(picked)
        return {"ok": True, "path": picked, "doc": doc}

    def export_html(self, doc_json, lang="zh", options_json=""):
        import render

        try:
            doc = json.loads(doc_json)
        except Exception:
            return {"ok": False, "msg": msg("bad_doc", self.lang)}

        # 导出选项（水印、目录、层级、背景）由前端传 JSON 字符串，
        # 解析失败时 render 内部会退回默认值，不影响导出。
        options = {}
        if options_json:
            try:
                options = json.loads(options_json)
            except Exception:
                options = {}

        name = (doc.get("title") or msg("tutorial", self.lang)).strip() \
            or msg("tutorial", self.lang)
        name = "".join(c for c in name if c not in '\\/:*?"<>|')[:60]
        picked = self._dialog(
            _save_dialog(),
            save_filename=name + ".html",
            file_types=(
                msg("html_type", self.lang) + " (*.html)",
                msg("all_type", self.lang) + " (*.*)",
            ),
        )
        if not picked:
            return {"ok": False, "cancel": True}
        if not picked.lower().endswith((".html", ".htm")):
            picked += ".html"
        try:
            with open(picked, "w", encoding="utf-8") as fp:
                fp.write(render.build_html(doc, lang=lang, options=options))
        except Exception:
            self._log("export failed: " + traceback.format_exc())
            return {"ok": False, "msg": msg("write_fail", self.lang)}
        self.dirty = False
        self._remember(picked)
        return {"ok": True, "path": picked}

    def build_preview(self, doc_json, lang="zh", options_json=""):
        import render

        try:
            doc = json.loads(doc_json)
        except Exception:
            return "<p>" + msg("preview_fail", self.lang) + "</p>"
        options = {}
        if options_json:
            try:
                options = json.loads(options_json)
            except Exception:
                options = {}
        return render.build_html(doc, preview=True, lang=lang, options=options)

    def autosave(self, doc_json):
        try:
            doc = json.loads(doc_json)
        except Exception:
            return False
        write_json(
            DRAFT_FILE,
            {
                "doc": doc,
                "path": self.current_path,
                "savedAt": time.strftime("%Y-%m-%d %H:%M:%S"),
            },
        )
        return True

    def clear_draft(self):
        try:
            if os.path.exists(DRAFT_FILE):
                os.remove(DRAFT_FILE)
        except Exception:
            pass
        return True

    # ---------------------------------------------------------- 外部集成

    def open_path(self, path):
        """用系统默认程序打开文件（如导出的 HTML）。"""
        try:
            os.startfile(path)  # noqa: S606 - 用户主动点击
            return True
        except Exception:
            return False

    def reveal_path(self, path):
        """在资源管理器里定位文件。"""
        try:
            import subprocess

            subprocess.Popen(["explorer", "/select,", os.path.normpath(path)])
            return True
        except Exception:
            return False

    def get_stats(self):
        return {"log": str(LOG_FILE), "data": str(data_dir())}


def _open_dialog():
    import webview

    return webview.OPEN_DIALOG


def _save_dialog():
    import webview

    return webview.SAVE_DIALOG


def screen_size():
    """取屏幕逻辑分辨率，用于让窗口适配小屏笔记本。"""
    try:
        import ctypes

        user32 = ctypes.windll.user32
        return int(user32.GetSystemMetrics(0)), int(user32.GetSystemMetrics(1))
    except Exception:
        return 1366, 768


def main():
    import webview

    try:
        webview.settings["ALLOW_FILE_URLS"] = True
    except Exception:
        pass

    ui_file = os.path.join(resource_dir(), "ui", "index.html")
    if not os.path.exists(ui_file):
        append_log("UI 文件缺失: " + ui_file)
        raise SystemExit(1)

    sw, sh = screen_size()
    win_w = min(1380, max(1040, int(sw * 0.94)))
    win_h = min(880, max(660, int(sh * 0.92)))

    api = Api()
    window = webview.create_window(
        APP_TITLES.get(api.lang, APP_TITLE),
        url=Path(ui_file).as_uri(),
        js_api=api,
        width=win_w,
        height=win_h,
        min_size=(min(1040, win_w), min(660, win_h)),
        background_color="#eff2f5",
        text_select=True,
    )
    api.attach(window)
    window.events.closing += api.on_closing
    # private_mode=True：不使用持久化 WebView 存储，避免缓存目录被占导致白屏
    webview.start(debug=("--debug" in sys.argv), private_mode=True)


if __name__ == "__main__":
    try:
        main()
    except Exception:
        append_log("FATAL: " + traceback.format_exc())
        raise
