# TutStudio

一个写**分步图文教程**的桌面编辑器。把教程组织成「部分 → 大纲 → 步骤 → 小结」，
存成一个项目文件，再导出**一个自包含的 HTML 页面**——离线能打开，发给谁都能看。

**[English](README.md) | [简体中文](README.zh-CN.md)**

![TutStudio 编辑器](screenshots/editor-zh.png)

## 为什么做这个

写硬件或软件教程时，截图一多，文档排版就开始乱。TutStudio 把结构固定下来——部分、
大纲、步骤、提示框——你只管写内容，版式交给它。

## 功能

**把教程搭起来**

- **四类内容块**：部分（章）、大纲（节）、步骤、小结
- **自动编号**：部分显示「第 1 部分」，大纲 `1.2`，步骤 `01`，小结 `Σ`
- **层级自动隐藏**：整篇只有一个部分时不打印部分标题，只有一个大纲时不打印大纲标题；
  导出对话框里也能对每个层级强制「显示 / 隐藏」
- **随意排序**：上移、下移、复制、删除

**把内容写进去**

- **富文本正文**：加粗 / 斜体 / 下划线、标题、列表、引用、代码块、超链接、分割线
- **截图随手贴**：`Ctrl+V` 粘贴或直接拖入，自动压缩并内嵌
- **表格**：选行列数、可选首行表头，单元格里 `Tab` 跳格
- **公式**：行内或块级，用随包内置的 KaTeX 离线渲染，字体一并内联进导出文件；
  双击公式可以再改
- **统计图**：柱状图 / 折线图 / 饼图 / 环形图，纯 SVG 手绘，不联网、不依赖图表库；
  按「名称, 数值」一行一条写数据，右边实时预览
- **提示框**：提示 / 说明 / 注意，挂在任意内容块下面
- **文档信息**：标题、一句话简介、作者、版本、日期、封面图

**导出**

- **单文件 HTML**：样式、图片、KaTeX 字体全部内联，离线可看、可打印、窄屏自适应
- **水印开关**：页脚那行「本教程由 TutStudio 制作」可以关掉
- **页面背景**：无 / 纯色 / 自己的背景图（会自动压缩并内嵌）；正文垫在一层半透明卡片上，
  压在照片上也看得清
- **侧边目录开关**：目录同样遵守上面那套层级规则

**编辑器本身**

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

## 下载

在 [Releases](../../releases) 页面下载 `TutStudio.exe`，单文件绿色版，不用安装。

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
make_sample.py      重新生成示例项目
test_api.py         后端自测（输出 ALL PASS）
screenshots/        本 README 用到的图片
```

## 文件格式

`.tutproj` 就是普通 JSON：

```json
{
  "v": 2,
  "title": "用 Arduino 点亮第一颗 LED",
  "subtitle": "从零开始，十五分钟完成人生第一次硬件点亮",
  "author": "你",
  "version": "1.1",
  "date": "2026-12-04",
  "cover": "data:image/jpeg;base64,...",
  "nodes": [
    { "id": "n1", "type": "part",    "title": "准备工作" },
    { "id": "n2", "type": "section", "title": "认识这些元件" },
    { "id": "n3", "type": "step",    "title": "先认识一下这些元件",
      "html": "<p>这次要用到的东西不多……</p>",
      "images": [],
      "tip": { "kind": "warn", "text": "接线前请先断电。" } },
    { "id": "n4", "type": "summary", "title": "小结",
      "html": "<p>从一堆零件到一颗会亮的灯，你已经走完了整条链路。</p>" }
  ]
}
```

公式在正文里存成 `<span class="math-node" data-tex="…">`，统计图存成
`<div class="chart-node" data-chart="{…}">`——源文件仍然可读，导出时再重新渲染。
图片是 base64，所以带截图的工程文件会比较大，也所以它能一个文件到处走。

旧版（v1，只有步骤和大纲）的工程照样能打开，载入时会自动升级到新结构。

## 数据放在哪

`%APPDATA%\TutStudio\` 下有 `config.json`（上次的目录、界面语言、设置项）、
`draft.json`（自动草稿）、`app.log`（启动与错误日志，超过 512 KB 轮转）。
全部本地，不联网。

## 许可

MIT，见 [LICENSE](LICENSE)。
