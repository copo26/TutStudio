# -*- coding: utf-8 -*-
"""一键把源码重新打包成单文件 exe。

用法（在本目录）：
    pip install pywebview pyinstaller pillow
    python build.py

产物：dist/TutStudio.exe
"""

import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ENTRY = os.path.join(HERE, "main.py")
UI_DIR = os.path.join(HERE, "ui")
ICON = os.path.join(HERE, "assets", "icon.ico")
DIST = os.path.join(HERE, "dist")
WORK = os.path.join(HERE, "build", "pyi")
SPEC = os.path.join(HERE, "build")

if not os.path.exists(ICON):
    icon_script = os.path.join(HERE, "assets", "make_icon.py")
    if os.path.exists(icon_script):
        subprocess.run([sys.executable, icon_script], check=False)

cmd = [
    sys.executable,
    "-m",
    "PyInstaller",
    "--noconfirm",
    "--onefile",
    "--windowed",
    "--name",
    "TutStudio",
    "--icon",
    ICON,
    "--add-data",
    UI_DIR + ";ui",
    "--distpath",
    DIST,
    "--workpath",
    WORK,
    "--specpath",
    SPEC,
    "--hidden-import",
    "webview.platforms.edgechromium",
    "--hidden-import",
    "webview.platforms.winforms",
    "--hidden-import",
    "clr",
    ENTRY,
]

print("打包中，第一次大约需要一分钟……")
result = subprocess.run(cmd, cwd=HERE)
if result.returncode == 0:
    print("完成：", os.path.join(DIST, "TutStudio.exe"))
else:
    print("打包失败，请查看上面的输出")

sys.exit(result.returncode if result.returncode else 0)
