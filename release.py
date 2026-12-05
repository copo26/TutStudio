# -*- coding: utf-8 -*-
"""一键发版：改版本号 → 打包 exe → 算 sha256/size → 重写仓库根的 version.json。

用法（在本文件所在目录下执行）：
    python release.py                  # 沿用 main.py 里的版本号重新打包
    python release.py 1.4.1            # 先升到 1.4.1 再打包
    python release.py 1.4.1 "修了导出乱码"   # 同时写入更新说明

打完包要做的两件事（脚本会打印提醒）：
    1. 把 dist\\TutStudio.exe 传成 GitHub Release 资产，tag 用 v<版本号>
    2. 提交 version.json，必要时刷 jsDelivr 缓存
"""

import hashlib
import json
import os
import re
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
MAIN = os.path.join(HERE, "main.py")
BUILD = os.path.join(HERE, "build.py")
EXE = os.path.join(HERE, "dist", "TutStudio.exe")
MANIFEST = os.path.join(HERE, "version.json")
REPO = "https://github.com/copo26/TutStudio"


def read_version():
    with open(MAIN, encoding="utf-8") as fp:
        for line in fp:
            m = re.match(r'^APP_VERSION\s*=\s*"([^"]+)"', line)
            if m:
                return m.group(1)
    raise SystemExit("main.py 里找不到 APP_VERSION")


def write_version(new):
    with open(MAIN, encoding="utf-8") as fp:
        src = fp.read()
    src = re.sub(r'^APP_VERSION\s*=\s*"[^"]+"',
                 'APP_VERSION = "%s"' % new, src, count=1, flags=re.M)
    with open(MAIN, "w", encoding="utf-8", newline="\n") as fp:
        fp.write(src)


def sha256_of(path):
    h = hashlib.sha256()
    with open(path, "rb") as fp:
        for chunk in iter(lambda: fp.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def main():
    args = [a for a in sys.argv[1:]]
    notes = ""
    if args and re.match(r"^\d+(\.\d+){0,2}$", args[0]):
        ver = args.pop(0)
        if read_version() != ver:
            write_version(ver)
            print("版本号 -> %s" % ver)
    else:
        ver = read_version()

    if args:
        notes = args.pop(0)

    # 打包前先看一眼：别让旧 dist 里的 exe 混进来
    if os.path.exists(EXE):
        os.remove(EXE)

    print("开始打包 %s ..." % ver)
    r = subprocess.run([sys.executable, BUILD], cwd=HERE)
    if r.returncode != 0 or not os.path.exists(EXE):
        raise SystemExit("打包失败")

    size = os.path.getsize(EXE)
    sha = sha256_of(EXE)

    old = {}
    if os.path.exists(MANIFEST):
        try:
            with open(MANIFEST, encoding="utf-8") as fp:
                old = json.load(fp)
        except Exception:
            old = {}

    manifest = {
        "version": ver,
        "date": time.strftime("%Y-%m-%d"),
        "notes": notes or old.get("notes") or ("TutStudio %s" % ver),
        "min": old.get("min") or "1.0.0",
        "url": "%s/releases/download/v%s/TutStudio.exe" % (REPO, ver),
        "mirror": "",
        "size": size,
        "sha256": sha,
    }
    with open(MANIFEST, "w", encoding="utf-8", newline="\n") as fp:
        json.dump(manifest, fp, ensure_ascii=False, indent=2)
        fp.write("\n")

    print("\nversion.json 已更新")
    print("  version %s" % ver)
    print("  size    %d B (%.2f MB)" % (size, size / 1048576.0))
    print("  sha256  %s" % sha)
    print("\n接下来：")
    print("  1) 把 dist\\TutStudio.exe 传成 Release 资产：%s/releases/new?tag=v%s" % (REPO, ver))
    print("  2) git add version.json main.py && git commit -m \"release v%s\"" % ver)
    print("  3) 刷一下 CDN：https://purge.jsdelivr.net/gh/copo26/TutStudio@main/version.json")


if __name__ == "__main__":
    main()
