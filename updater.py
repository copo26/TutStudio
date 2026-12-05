# -*- coding: utf-8 -*-
"""自动更新：读清单 → 后台静默下载 → 关闭时换文件。

清单是仓库根目录的 version.json，格式：
    {
      "version": "1.4.0",
      "date": "2026-12-05",
      "notes": "一句话更新说明",
      "min": "1.0.0",
      "url": "https://github.com/<user>/<repo>/releases/download/v1.4.0/TutStudio.exe",
      "mirror": "可选的备用下载地址，留空则不启用",
      "size": 13380756,
      "sha256": "64 位小写哈希"
    }

设计要点：
- 查清单只读几十字节，最多两个源、每个 5 秒超时，失败静默，不影响写作；
- exe 在后台线程下载，带进度，下完校验大小和 sha256，不通过就丢掉；
- 真正替换发生在进程退出之后：写一个 PowerShell 脚本，等本进程 PID 消失再换文件，
  换完按需重启。这样既不会锁住运行中的 exe，也不占用退出过程的时间。
"""

import hashlib
import json
import os
import re
import subprocess
import sys
import threading
import time
import urllib.request
from pathlib import Path

DEFAULT_URLS = [
    "https://raw.githubusercontent.com/copo26/TutStudio/main/version.json",
    "https://cdn.jsdelivr.net/gh/copo26/TutStudio@main/version.json",
]
UA = "TutStudio-Updater/1.0"
CHUNK = 64 * 1024


def manifest_urls():
    """允许用环境变量替换清单地址，方便本地测试。"""
    raw = os.environ.get("TUTSTUDIO_UPDATE_MANIFEST")
    if raw:
        return [u.strip() for u in raw.split(",") if u.strip()]
    return list(DEFAULT_URLS)


def shell_exe():
    """系统自带 PowerShell 5.1 的绝对路径，避免 PATH 里找不到。"""
    root = os.environ.get("SystemRoot") or r"C:\Windows"
    path = os.path.join(root, "System32", "WindowsPowerShell", "v1.0", "powershell.exe")
    return path if os.path.exists(path) else "powershell.exe"


def parse_version(text):
    """'v1.4.0' / '1.4' → (1, 4, 0)；解析不出来返回 None。"""
    nums = re.findall(r"\d+", str(text or ""))
    if not nums:
        return None
    out = [int(x) for x in nums[:3]]
    while len(out) < 3:
        out.append(0)
    return tuple(out)


def is_newer(remote, local):
    a, b = parse_version(remote), parse_version(local)
    if not a or not b:
        return False
    return a > b


def _open(url, timeout):
    req = urllib.request.Request(url, headers={
        "User-Agent": UA,
        "Cache-Control": "no-cache",
        "Pragma": "no-cache",
    })
    return urllib.request.urlopen(req, timeout=timeout)


def _sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as fp:
        for chunk in iter(lambda: fp.read(CHUNK), b""):
            h.update(chunk)
    return h.hexdigest()


def fetch_manifest(timeout=5):
    """依次试各个源；返回 (manifest, 命中的地址)。全失败就抛最后一个异常。"""
    last = None
    for url in manifest_urls():
        try:
            with _open(url, timeout) as fp:
                info = json.loads(fp.read().decode("utf-8-sig"))
            if not isinstance(info, dict) or not info.get("version"):
                raise ValueError("manifest has no version")
            return info, url
        except Exception as exc:          # 网络、解析、404 一律换下一个源
            last = exc
    raise last or RuntimeError("no manifest source")


class Updater:
    """一次运行期间唯一的更新状态机：idle → checking → (latest | downloading → ready)。"""

    def __init__(self, local_version, data_dir, log=None):
        self.local = local_version
        self.data_dir = Path(data_dir)
        self.update_dir = self.data_dir / "update"
        self.state_file = self.data_dir / "update.json"
        self.log = log or (lambda *_: None)
        self.lock = threading.Lock()
        self.info = None                 # 清单内容
        self.percent = 0
        self.state = "idle"              # idle | checking | latest | downloading | ready | error
        self.msg = ""
        self.new_exe = None
        self._thread = None
        self._cancelled = False
        self._restore()

    # ---------------------------------------------------------------- 状态

    def _restore(self):
        """上次已经下好（或下到一半）的，只有文件真在才算数。"""
        saved = None
        try:
            with open(self.state_file, "r", encoding="utf-8-sig") as fp:
                saved = json.load(fp)
        except Exception:
            return
        if not isinstance(saved, dict):
            return
        path = saved.get("file")
        if not path or not os.path.exists(path):
            return
        if saved.get("state") == "ready" and is_newer(saved.get("version"), self.local):
            self.info = saved
            self.new_exe = path
            self.state = "ready"

    def snapshot(self):
        return {
            "state": self.state,
            "local": self.local,
            "latest": (self.info or {}).get("version", ""),
            "notes": (self.info or {}).get("notes", ""),
            "percent": self.percent,
            "has_update": bool(self.info) and is_newer(self.info.get("version"), self.local),
            "ready": self.state == "ready",
            "msg": self.msg,
        }

    def _save(self):
        if not self.info:
            return
        data = {
            "state": self.state,
            "version": self.info.get("version", ""),
            "notes": self.info.get("notes", ""),
            "sha256": self.info.get("sha256", ""),
            "size": self.info.get("size", 0),
            "file": self.new_exe or "",
            "at": time.strftime("%Y-%m-%d %H:%M:%S"),
        }
        try:
            self.update_dir.mkdir(parents=True, exist_ok=True)
            tmp = str(self.state_file) + ".tmp"
            with open(tmp, "w", encoding="utf-8") as fp:
                json.dump(data, fp, ensure_ascii=False)
            os.replace(tmp, str(self.state_file))
        except Exception:
            pass

    # ---------------------------------------------------------------- 查清单

    def check(self):
        """同步查一次；被网络拖住最多 10 秒（两个源 × 5 秒）。"""
        with self.lock:
            if self.state == "downloading":
                return self.snapshot()
            self.state = "checking"
        try:
            info, url = fetch_manifest()
            self.log("update manifest from " + url)
        except Exception as exc:
            with self.lock:
                self.state = "error"
                self.msg = str(exc)
            self.log("update check failed: %r" % (exc,))
            return self.snapshot()

        with self.lock:
            self.info = info
            if is_newer(info.get("version"), self.local):
                self.state = "idle"
                self.percent = 0
            else:
                self.state = "latest"
        self._save()
        return self.snapshot()

    # ---------------------------------------------------------------- 下载

    def download(self):
        """后台下载；重复调用不会开第二个线程。"""
        if not self.info or not is_newer(self.info.get("version"), self.local):
            return self.snapshot()
        if self.state in ("downloading", "ready"):
            return self.snapshot()
        self._thread = threading.Thread(target=self._download_worker, daemon=True)
        self._thread.start()
        return self.snapshot()

    def _candidate_urls(self):
        urls = []
        for key in ("url", "mirror"):
            u = (self.info or {}).get(key) or ""
            if u.startswith("http") and u not in urls:
                urls.append(u)
        return urls

    def _download_worker(self):
        with self.lock:
            self.state = "downloading"
            self.percent = 0
        self.update_dir.mkdir(parents=True, exist_ok=True)
        target = self.update_dir / "TutStudio.new.exe"
        part = self.update_dir / "TutStudio.part"

        last_err = None
        for url in self._candidate_urls():
            try:
                self._fetch_to(url, part)
                last_err = None
                break
            except Exception as exc:
                last_err = exc
                self.log("update download failed (%s): %r" % (url, exc))

        if last_err is not None:
            with self.lock:
                self.state = "error"
                self.msg = str(last_err)
            self._safe_remove(part)
            return

        try:
            self._verify(part)
            os.replace(str(part), str(target))
        except Exception as exc:
            with self.lock:
                self.state = "error"
                self.msg = str(exc)
            self.log("update verify failed: %r" % (exc,))
            self._safe_remove(part)
            return

        with self.lock:
            self.new_exe = str(target)
            self.state = "ready"
            self.percent = 100
            self.msg = ""
        self._save()
        self.log("update ready: " + (self.info or {}).get("version", ""))

    def _fetch_to(self, url, path):
        expected = int((self.info or {}).get("size") or 0)
        done = 0
        with _open(url, 15) as resp, open(path, "wb") as out:
            total = expected or int(resp.headers.get("Content-Length") or 0)
            while True:
                chunk = resp.read(CHUNK)
                if not chunk:
                    break
                out.write(chunk)
                done += len(chunk)
                if total:
                    with self.lock:
                        self.percent = min(99, int(done * 100 / total))
        if expected and done != expected:
            raise ValueError("size mismatch: %d != %d" % (done, expected))

    def _verify(self, path):
        want = ((self.info or {}).get("sha256") or "").strip().lower()
        if not want:
            return                    # 清单没写哈希就只能信 HTTPS
        got = _sha256_file(path)
        if got != want:
            raise ValueError("sha256 mismatch: %s != %s" % (got, want))

    @staticmethod
    def _safe_remove(path):
        try:
            os.remove(str(path))
        except OSError:
            pass

    # ---------------------------------------------------------------- 换文件

    def can_apply(self):
        return bool(self.state == "ready" and self.new_exe and os.path.exists(self.new_exe))

    def apply(self, launch_after=False):
        """写一个 PowerShell 脚本，等本进程退出后换 exe；调用方随后负责关窗口。

        为什么不用 .cmd：cmd 里调 tasklist 经管道时，在无窗口的分离进程里会挂住，
        脚本永远等不到进程退出。PowerShell 的 Get-Process 没有这个问题。
        等待最多 10 分钟，搬运各重试 60 秒，失败就放弃（下次启动还能再下）。
        """
        if not self.can_apply():
            return {"ok": False, "msg": "no update ready"}
        if not getattr(sys, "frozen", False):
            return {"ok": False, "msg": "dev build, skip"}

        exe = Path(sys.executable)
        bak = exe.with_suffix(exe.suffix + ".bak")
        script = self.update_dir / "apply-update.ps1"
        ps = self._ps1(exe, bak, Path(self.new_exe), os.getpid(), launch_after,
                       getattr(self, "state_file", None))
        try:
            self._write_script(script, ps)
            flags = 0
            if hasattr(subprocess, "CREATE_NO_WINDOW"):
                flags |= subprocess.CREATE_NO_WINDOW
            # 注意：这里不能加 DETACHED_PROCESS —— PowerShell 5.1 在分离进程里会静默不执行。
            subprocess.Popen([shell_exe(), "-NoProfile", "-NonInteractive",
                              "-ExecutionPolicy", "Bypass", "-File", str(script)],
                             close_fds=True, creationflags=flags,
                             stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                             stderr=subprocess.DEVNULL)
        except Exception as exc:
            self.log("apply update failed: " + traceback_text())
            return {"ok": False, "msg": str(exc)}

        with self.lock:
            self.state = "applying"
        self.log("update will be applied on exit (restart=%s)" % launch_after)
        return {"ok": True, "restart": bool(launch_after)}

    @staticmethod
    def _ps1(exe, bak, new, pid, launch_after, state_file=None):
        def q(p):
            return "'" + str(p).replace("'", "''") + "'"

        lines = [
            '$ErrorActionPreference = "SilentlyContinue"',
            "$exe = %s" % q(exe),
            "$bak = %s" % q(bak),
            "$new = %s" % q(new),
            "$state = %s" % q(state_file or ""),
            "$placed = $false",
            "$target = %d" % pid,
            "# 1) 等本进程退出（最多 10 分钟）",
            "$until = (Get-Date).AddMinutes(10)",
            "while ((Get-Date) -lt $until) {",
            "  if (-not (Get-Process -Id $target -ErrorAction SilentlyContinue)) { break }",
            "  Start-Sleep -Milliseconds 500",
            "}",
            "# 2) 旧 exe 让位成 .bak，新 exe 顶上（各有 60 次重试）",
            "$ok = $false",
            "for ($i = 0; $i -lt 60 -and -not $ok; $i++) {",
            "  try { Move-Item -LiteralPath $exe -Destination $bak -Force -ErrorAction Stop; $ok = $true }",
            "  catch { Start-Sleep -Seconds 1 }",
            "}",
            "if ($ok) {",
            "  for ($i = 0; $i -lt 60 -and -not $placed; $i++) {",
            "    try { Move-Item -LiteralPath $new -Destination $exe -Force -ErrorAction Stop; $placed = $true }",
            "    catch { Start-Sleep -Seconds 1 }",
            "  }",
        ]
        if launch_after:
            lines += [
                "  if ($placed) { Start-Process -FilePath $exe -WorkingDirectory (Split-Path -Parent $exe) }",
            ]
        lines += [
            "}",
            "Remove-Item -LiteralPath $new -Force -ErrorAction SilentlyContinue",
            # 换成功了就把"待更新"记录清掉；失败则留着，下次启动还能再挂
            "if ($placed) { Remove-Item -LiteralPath $state -Force -ErrorAction SilentlyContinue }",
            "Remove-Item -LiteralPath $PSCommandPath -Force -ErrorAction SilentlyContinue",
        ]
        return "\n".join(lines) + "\n"

    def _write_script(self, path, text):
        """ps1 用 UTF-8 带 BOM + CRLF，PowerShell 5.1 读中文路径才不出错。"""
        data = text.replace("\r\n", "\n").replace("\n", "\r\n").encode("utf-8-sig")
        with open(path, "wb") as fp:
            fp.write(data)


def traceback_text():
    import traceback
    return traceback.format_exc()
