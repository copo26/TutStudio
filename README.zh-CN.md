# TutStudio

一个写**分步图文教程**的桌面编辑器：存成项目文件，再导出**一个自包含的 HTML 页面**，
离线能打开，直接发给别人就能看。

**[English](README.md) | [简体中文](README.zh-CN.md)**

![TutStudio 编辑器](screenshots/editor-zh.png)

## 为什么做这个

写硬件或软件教程时，截图一多，文档排版就开始乱。TutStudio 把结构固定下来——步骤、分节、
提示框——你只管写内容，版式交给它。

## 功能

- **结构化大纲**：步骤与分节，拖动排序，复制、删除
- **富文本正文**：加粗 / 斜体 / 下划线、标题、列表、引用、代码块、链接、分割线
- **截图随手贴**：`Ctrl+V` 粘贴或直接拖入，自动压缩并内嵌
- **提示框**：提示 / 说明 / 注意，挂在任意步骤下面
- **文档信息**：标题、一句话简介、作者、版本、日期、封面图
- **保存项目**：`.tutproj` 一个文件装下整份教程（图片也在里面），拷到哪都能打开
- **导出 HTML**：单个 `.html`，样式与图片全部内联，离线可看、可打印、窄屏自适应、支持深色模式
- **自动草稿**：误关窗口也能找回上次的内容
- **中英文界面**：顶栏一键切换，会记住选择，导出的 HTML 也跟着走
- **实时预览**：预览用的就是导出那套代码，所见即所得

![导出效果](screenshots/export-en.png)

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

产物在 `dist/TutStudio.exe`，约 12 MB，单文件、无控制台窗口。

## 目录结构

```
main.py            窗口、js_api、文件读写、对话框、自动保存
render.py          导出用的 HTML 模板与清洗逻辑
ui/index.html      编辑器界面
ui/styles.css      界面样式
ui/i18n.js         中英文文案
ui/app.js          编辑器逻辑
build.py           一键打包
make_sample.py     生成示例项目
test_api.py        后端自测（输出 ALL PASS）
screenshots/       本 README 用到的图片
```

## 文件格式

`.tutproj` 就是普通 JSON：

```json
{
  "title": "用 Arduino 点亮第一颗 LED",
  "subtitle": "从零开始，十五分钟完成人生第一次硬件点亮",
  "author": "你",
  "version": "1.0",
  "date": "2026-11-15",
  "cover": "data:image/jpeg;base64,...",
  "nodes": [
    { "type": "section", "title": "准备材料" },
    { "type": "step", "title": "先认识一下这些元件",
      "html": "<p>这次要用到的东西不多……</p>",
      "tip": { "kind": "warn", "text": "接线前请先断电。" } }
  ]
}
```

图片以 base64 存在文档里——所以带截图的工程文件会比较大，也所以它能一个文件到处走。

## 数据放在哪

`%APPDATA%\TutStudio\` 下有 `config.json`（上次的目录、界面语言）、`draft.json`（自动草稿）、
`app.log`（启动与错误日志，超过 512 KB 轮转）。全部本地，不联网。

## 许可

MIT，见 [LICENSE](LICENSE)。
