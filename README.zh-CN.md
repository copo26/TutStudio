# TutStudio

一个写**分步图文教程**的桌面编辑器。教程按「大纲 → 部分 → 步骤」组织，
存成一个项目文件，再导出**一个自包含的 HTML 页面**——离线能打开，发给谁都能看。

**[⬇ 下载 TutStudio.exe](https://github.com/copo26/TutStudio/releases/latest/download/TutStudio.exe)** ·
13 MB，免安装，Windows 10/11

[![下载](https://img.shields.io/badge/download-TutStudio.exe_for_Windows-2ea44f?style=for-the-badge&logo=windows)](https://github.com/copo26/TutStudio/releases/latest/download/TutStudio.exe)
[![最新版本](https://img.shields.io/github/v/release/copo26/TutStudio?style=for-the-badge)](https://github.com/copo26/TutStudio/releases)

**[English](README.md) | [简体中文](README.zh-CN.md)**

![TutStudio 编辑器](screenshots/editor-zh.png)

## 注意

该项目大部分由 AI 制作。使用中遇到问题欢迎开 issue。

## 为什么做这个

写硬件或软件教程时，截图一多，文档排版就开始乱。TutStudio 把结构固定下来——大纲、
部分、步骤——你只管写内容，版式交给它。

## 功能

**把教程搭起来**

- **三种内容块，层级写死**：大纲（最外层）> 部分 > 步骤。步骤一定在部分里，部分一定在大纲里，
  放错位置会自动补一个空白层，不会出现"步骤挂在大纲下面"这种半坏的结构
- **类型定下就不改**：新建时用 `+ 大纲` / `+ 部分` / `+ 步骤` 选好类型，之后各写各的，
  不需要在几种块之间来回切
- **自动编号**：大纲显示「第 1 章」，部分 `1.1`，步骤 `01`，一路连续
- **大纲可折叠**：侧栏里大纲、部分都能把自己的内容收起来；面板顶部那个箭头一键全折叠 / 全展开
- **层级自动隐藏**：整篇只有一个大纲时不打印大纲标题，只有一个部分时不打印部分标题；
  导出对话框里只有**一个开关**：自动 / 始终显示
- **内容块操作都在侧栏**：点行尾 `×` 删除（部分 / 大纲连同里面的内容一起删），
  同层拖拽换顺序，`Alt`+`↑`/`↓` 上下移，`Ctrl+D` 复制，`Delete` 删除

**把内容写进去**

- **富文本正文**：加粗 / 斜体 / 下划线、标题、列表、引用、代码块、超链接、分割线
- **截图随手贴**：`Ctrl+V` 粘贴或直接拖入，自动压缩并内嵌
- **表格**：选行列数、可选首行表头，单元格里 `Tab` 跳格
- **公式**：行内或块级，用随包内置的 KaTeX 离线渲染，字体一并内联进导出文件；
  双击公式可以再改
- **统计图**：柱状图 / 折线图 / 饼图 / 环形图，纯 SVG 手绘，不联网、不依赖图表库；
  按「名称, 数值」一行一条写数据，右边实时预览
- **文档信息**：标题、一句话简介、作者、版本、日期、封面图

**导出**

- **单文件 HTML**：样式、图片、KaTeX 字体全部内联，离线可看、可打印、窄屏自适应
- **水印开关**：页脚那行「本教程由 TutStudio 制作」可以关掉
- **页面背景**：无 / 纯色 / 自己的背景图（会自动压缩并内嵌）；正文垫在一层半透明卡片上，
  压在照片上也看得清
- **侧边目录开关**：目录同样遵守上面那套层级规则

**编辑器本身**

- **新文档自带骨架**：一打开就是一个大纲 + 一个部分，直接往里加步骤就能写
- **首次启动先问语言**：中文还是 English，选完记住，之后可以在设置里随时换
- **删除按回车**：删除 / 清空的确认框直接按回车确认，Esc 取消；整篇只剩一个大纲或一个部分时，删除按钮只会把它清空成空白，不会把结构删掉
- **设置面板**（右上角齿轮）：界面语言（中文 / English）+ 外观主题（浅色 / 深色 / 跟随系统），
  选完自动记住
- **深色模式**：编辑器和导出的页面都跟着变
- **保存项目**：`.tutproj` 一个文件装下整份教程（图片也在里面），拷到哪都能打开
- **自动草稿**：误关窗口也能找回上次的内容
- **实时预览**：预览用的就是导出那套代码，所见即所得

![导出效果](screenshots/exported-page.png)

| 设置面板 | 导出选项 |
| --- | --- |
| ![设置面板](screenshots/settings.png) | ![导出对话框](screenshots/export-options.png) |

第一次打开会先问一次语言：

![首次启动选语言](screenshots/first-run.png)

## 下载

**[⬇ 点这里下载 TutStudio.exe](https://github.com/copo26/TutStudio/releases/latest/download/TutStudio.exe)**
——点一下就开下，单文件绿色版，不用安装、不要管理员权限。

这个链接永远指向最新一个正式版。想要某个特定版本，去 [Releases](../../releases) 页面挑。

Windows 10/11 自带 Edge WebView2 运行时（界面就画在它上面）。老机器上如果窗口一片空白，
装一次 [WebView2](https://developer.microsoft.com/microsoft-edge/webview2/) 即可。

## 源码运行

```bash
pip install pywebview pillow
python main.py
```

## 打包成 exe

```bash
pip install pyinstaller
python build.py
```

产物在 `dist/TutStudio.exe`，约 13 MB，单文件、无控制台窗口。

## 自动更新

启动时先读仓库根目录的 `version.json`（GitHub raw 优先，国内走 jsDelivr 兜底）。清单里的
版本比自己新，就在后台静默下载新的 `TutStudio.exe`，下完按清单里的 `size` 和 `sha256`
核对；准备好了会弹窗问「现在重启」还是「稍后」。选稍后，就等你关软件时再换，下次打开
直接是新版。设置里的「启动时检查更新」可以关掉，「检查更新」按钮可以手动查。

换文件发生在进程退出之后：一个小 PowerShell 脚本等主程序真的退出，把旧 exe 改名成
`TutStudio.exe.bak`，再把新 exe 放进去；选「现在重启」就顺手拉起来。项目文件和设置都
不在这一步里动，`%APPDATA%\TutStudio\` 原样保留。

### 清单字段

仓库根目录的 `version.json`：

| 字段 | 含义 |
| --- | --- |
| `version` | 最新版本号，`主.次.修订` |
| `date` | 发版日期，`YYYY-MM-DD` |
| `notes` | 弹窗里显示的一两句更新说明 |
| `min` | 允许原地升级的最低版本（提示用） |
| `url` | exe 的直接下载地址（GitHub Release 资产） |
| `mirror` | 可选的备用下载地址，留空表示不用 |
| `size` | exe 的字节数 |
| `sha256` | exe 的 SHA-256（小写） |

### 发一个版本

```bash
python release.py 1.4.1 "这次改了什么"
```

这条命令会把 `main.py` 里的 `APP_VERSION` 改掉、打 exe、算好 `size` / `sha256` 并重写
`version.json`。然后把 `dist/TutStudio.exe` 传成 tag 为 `v1.4.1` 的 GitHub Release 资产，
提交清单，1.4.0 的用户下次启动就能收到。

jsDelivr 只能镜像仓库里的文件，镜像不了 Release 资产，所以清单有两个源、exe 下载还是走
GitHub；要国内也快，就把 exe 另存一份（Gitee、对象存储、自己的服务器），地址填进
`mirror`。

想回退，把程序旁边的 `TutStudio.exe.bak` 改回 `TutStudio.exe` 就行。

## 快捷键

| 按键 | 作用 |
| --- | --- |
| `Ctrl+S` | 保存项目 |
| `Ctrl+Shift+S` | 另存为 |
| `Ctrl+O` | 打开项目 |
| `Ctrl+N` | 新建教程 |
| `Ctrl+E` | 打开导出对话框 |
| `Ctrl+,` | 打开设置 |
| `Ctrl+V` | 往正文里粘贴文字或截图 |
| `Alt`+`↑` / `Alt`+`↓` | 当前内容块上移 / 下移（只在同一层里换） |
| `Ctrl+D` | 复制当前内容块（部分 / 大纲连带里面的内容） |
| `Delete` | 删除当前内容块 |

## 目录结构

```
main.py             窗口、js_api、文件读写、对话框、自动保存
render.py           导出用的 HTML 模板、层级规则、清洗逻辑、KaTeX 内联
ui/index.html       编辑器界面
ui/styles.css       界面样式（颜色全走 CSS 变量，深浅色只是换一套变量）
ui/i18n.js          中英文文案
ui/chart.js         离线 SVG 统计图渲染（柱状 / 折线 / 饼图 / 环形）
ui/app.js           编辑器逻辑
ui/vendor/katex/    随包内置的 KaTeX（公式渲染，离线可用）
assets/             应用图标与示例教程里的照片
examples/           中英文示例工程与导出成品
build.py            一键打包
release.py          改版本号 → 打包 → 写 version.json
version.json        发出去的版本读的更新清单
updater.py          查清单、后台下载、退出时换文件
make_sample.py      重新生成示例项目
test_api.py         后端自测（输出 ALL PASS）
screenshots/        本 README 用到的图片
```

## 文件格式

`.tutproj` 就是普通 JSON，第三版长这样：

```json
{
  "v": 3,
  "title": "用 Arduino 点亮第一颗 LED",
  "subtitle": "从零开始，十五分钟完成人生第一次硬件点亮",
  "author": "你",
  "version": "1.2",
  "date": "2026-12-04",
  "cover": "data:image/jpeg;base64,...",
  "nodes": [
    { "id": "n1", "type": "outline", "title": "准备工作" },
    { "id": "n2", "type": "part",    "title": "认识这些元件" },
    { "id": "n3", "type": "step",    "title": "先认识一下这些元件",
      "html": "<p>这次要用到的东西不多……</p>",
      "images": [],
      "tip": { "kind": "warn", "text": "接线前请先断电。" } }
  ]
}
```

`type` 只有 `outline` / `part` / `step` 三种。层级靠位置表达：`outline` 之后的内容归它管，
直到下一个 `outline`；`part` 之后的内容归这个部分管，直到下一个 `part` 或 `outline`。

公式在正文里存成 `<span class="math-node" data-tex="…">`，统计图存成
`<div class="chart-node" data-chart="{…}">`——源文件仍然可读，导出时再重新渲染。
图片是 base64，所以带截图的工程文件会比较大，也所以它能一个文件到处走。

旧工程照样能打开：v1（只有步骤和大纲）、v2（部分 / 大纲 / 步骤 / 小结）载入时自动升级，
`section` 变成 `outline`，老的小结自动降级成普通步骤——内容都在，只是不再有小结这种块。

## 数据放在哪

`%APPDATA%\TutStudio\` 下有 `config.json`（上次的目录、界面语言、设置项）、
`draft.json`（自动草稿）、`app.log`（启动与错误日志，超过 512 KB 轮转）。
自动更新还会用到 `update.json`（下了什么、是不是已经就绪）和 `update\` 文件夹
（新版本先放这儿，退出时才换上去）。
除了查更新，其它都不联网，全部本地。

## 许可

GPL-3.0，见 [LICENSE](LICENSE)。你可以自由使用、修改、分发，改过的版本也要同样开源。

Copyright (C) 2026 copo26
