/* ============================================================================
 * TutStudio — 界面文案（中文 / English）
 * ----------------------------------------------------------------------------
 * 这个文件是唯一存放界面文字的地方。想加第三种语言，只要在 I18N 里再加一个
 * 语言包，并在设置面板的语言列表里补一项即可，其它代码不用动。
 *
 * 用法：
 *   TutI18N.t('btn.save')                  取文案
 *   TutI18N.t('toast.images', { n: 3 })    带占位符 {n} 的文案
 *   TutI18N.apply()                        刷新页面上所有 data-i18n* 元素
 *
 * HTML 侧约定：
 *   data-i18n="key"          改 textContent
 *   data-i18n-ph="key"       改 placeholder，并同步 data-placeholder（供 CSS 用）
 *   data-i18n-title="key"    改 title（鼠标悬停提示）
 *   data-i18n-data-empty="k" 改 data-empty（空列表的提示文字，见 styles.css）
 * ========================================================================== */

(function () {
  'use strict';

  var I18N = {

    /* ─────────────────────────── 简体中文 ─────────────────────────── */
    zh: {
      /* 品牌与标题 */
      'app.sub': '教程文档编辑器',
      'app.title.placeholder': '未命名教程',

      /* 顶栏按钮 */
      'btn.new': '新建',
      'btn.open': '打开',
      'btn.saveAs': '另存为',
      'btn.save': '保存',
      'btn.export': '导出 HTML',
      'btn.edit': '编辑',
      'btn.preview': '预览',
      'btn.new.tip': '新建教程 (Ctrl+N)',
      'btn.open.tip': '打开项目 (Ctrl+O)',
      'btn.saveAs.tip': '另存为 (Ctrl+Shift+S)',
      'btn.save.tip': '保存项目 (Ctrl+S)',
      'btn.export.tip': '导出为单文件 HTML (Ctrl+E)',
      'btn.settings.tip': '设置（语言、主题）',

      /* 左侧大纲 */
      'side.title': '内容大纲',
      'side.addStep': '＋ 步骤',
      'side.addOutline': '＋ 大纲',
      'side.addPart': '＋ 部分',
      'side.addOutline.tip': '插入一个大纲标题（最外层，可折叠）',
      'side.addPart.tip': '插入一个部分标题（在大纲下面）',
      'side.foldAll.tip': '折叠 / 展开全部标题层',
      'side.empty': '还没有内容块，点上面的按钮添加',
      'side.unit': '共 {n} 个步骤 · {w} 字',

      /* 大纲条目占位文字 */
      'node.untitled': '未命名步骤',
      'node.untitledOutline': '未命名大纲',
      'node.untitledPart': '未命名部分',
      'node.untitledSummary': '小结',
      'node.outlineSub': '大纲标题',
      'node.partSub': '部分标题',
      'node.summarySub': '一段总结文字',
      'node.noBody': '还没有正文',
      'node.delete.tip': '删除',
      'node.toSummary.tip': '改成本篇小结（不占步骤号）',
      'node.toStep.tip': '改回普通步骤',
      'node.fold.tip': '收起这一层',
      'node.unfold.tip': '展开这一层',

      /* 工具条 */
      'tb.bold': '加粗 (Ctrl+B)',
      'tb.italic': '斜体 (Ctrl+I)',
      'tb.underline': '下划线 (Ctrl+U)',
      'tb.strike': '删除线',
      'tb.h2': '标题',
      'tb.h3': '小标题',
      'tb.p': '正文',
      'tb.ul': '无序列表',
      'tb.ol': '有序列表',
      'tb.quote': '引用',
      'tb.code': '代码块',
      'tb.link': '插入链接',
      'tb.image': '插入图片',
      'tb.table': '插入表格',
      'tb.math': '插入公式（LaTeX）',
      'tb.chart': '插入统计图',
      'tb.hr': '分割线',
      'tb.clear': '清除格式',
      'tb.undo': '撤销 (Ctrl+Z)',
      'tb.redo': '重做 (Ctrl+Y)',
      'tb.hint': '选中文字后使用工具',

      /* 编辑画布 */
      'canvas.title.ph': '这一步做什么？',
      'canvas.title.ph.outline': '这一层大纲叫什么？',
      'canvas.title.ph.part': '这一部分叫什么？',
      'canvas.body.ph': '在这里写这一步的操作说明，可以粘贴截图……',
      'canvas.sectionHint': '这一块只用来做标题，不需要写正文；正文写在下面的步骤里。',
      'canvas.empty.title': '从一个步骤开始',
      'canvas.empty.desc': '左边点「＋ 步骤」写下第一步，或者打开之前保存的教程项目。',
      'canvas.empty.btn': '添加第一个步骤',
      'canvas.caption.ph': '点击输入图片说明',
      'canvas.code.ph': '// 在这里写代码',

      /* 右侧检查器 */
      'insp.doc': '文档信息',
      'insp.title': '教程标题',
      'insp.title.ph': '例如：用 Arduino 点亮第一颗 LED',
      'insp.subtitle': '一句话简介',
      'insp.subtitle.ph': '这份教程能学到什么',
      'insp.author': '作者',
      'insp.author.ph': '你的名字',
      'insp.version': '版本',
      'insp.date': '日期',
      'insp.cover': '封面图',
      'insp.cover.none': '暂无',
      'insp.cover.choose': '选择图片',
      'insp.cover.remove': '移除',
      'insp.block': '当前内容块',
      'insp.typeStep': '步骤',
      'insp.typeSummary': '小结',
      'insp.typePart': '部分',
      'insp.typeOutline': '大纲',
      'insp.callout': '提示框',
      'insp.calloutNone': '不需要',
      'insp.calloutTip': '提示',
      'insp.calloutNote': '说明',
      'insp.calloutWarn': '注意',
      'insp.calloutText': '提示内容',
      'insp.calloutText.ph': '给读者的一句提醒，比如：接线前请先断电。',
      'insp.up': '上移',
      'insp.down': '下移',
      'insp.dup': '复制',
      'insp.del': '删除',
      'insp.keys': '快捷键',
      'insp.k.save': '保存项目',
      'insp.k.export': '导出 HTML',
      'insp.k.bold': '加粗选中文字',
      'insp.k.paste': '可直接粘贴截图',

      /* 状态栏 */
      'status.unsavedNew': '未保存 — 新文档',
      'status.saved': '已保存',
      'status.dirty': '有未保存的修改',
      'status.unsaved': '未保存',

      /* 预览 */
      'preview.title': '预览（与导出的 HTML 完全一致）',
      'preview.refresh': '刷新',
      'preview.close': '回到编辑',

      /* 对话框通用 */
      'dlg.ok': '好',
      'dlg.notice': '提示',
      'dlg.okBtn': '确定',
      'dlg.cancel': '取消',
      'dlg.insert': '插入',

      /* —— 设置面板 —— */
      'setting.title': '设置',
      'setting.lang.title': '界面语言',
      'setting.lang.desc': '切换界面文字，并决定导出 HTML 用哪种语言。',
      'setting.theme.title': '外观主题',
      'setting.theme.desc': '只影响编辑器本身，不影响导出的 HTML。',
      'setting.theme.light': '浅色',
      'setting.theme.dark': '深色',
      'setting.theme.auto': '跟随系统',
      'setting.note': '设置会自动保存，下次打开继续沿用。导出相关的选项在「导出 HTML」对话框里。',
      'setting.update.title': '自动更新',
      'setting.update.desc': '启动时查一下有没有新版本，有就在后台静默下载；关闭软件时自动换上，下次打开就是新版。',
      'setting.update.check': '启动时检查更新',
      'setting.update.now': '检查更新',
      'setting.update.idle': '当前版本 {v}',
      'setting.update.checking': '正在检查…',
      'setting.update.downloading': '正在后台下载 {n}%',
      'setting.update.ready': '新版本 {v} 已下载，重启后生效',
      'setting.update.latest': '已是最新版（{v}）',
      'setting.update.error': '检查失败，下次启动再试',
      'upd.ready.title': '新版本 {v} 已就绪',
      'upd.ready.body': '更新包已经在后台下载完成，重启一下就能用上新版本。',
      'upd.ready.hint': '选「稍后」的话，这次关闭软件时会自动换上，下次打开就是新版。',
      'upd.ready.now': '现在重启',
      'upd.ready.later': '稍后（关闭时更新）',
      'upd.toast.later': '好的，关闭软件时自动更新',
      'upd.toast.fail': '更新没能装上，下次启动再试',

      /* —— 导出选项对话框 —— */
      'export.title': '导出 HTML',
      'export.subtitle': '这些选项只影响导出效果，上次的选择会被记住。',
      'export.watermark': '显示 TutStudio 水印',
      'export.watermark.desc': '页面底部的「本教程由 TutStudio 制作」',
      'export.toc': '生成侧边目录',
      'export.toc.desc': '内容较多时方便跳转，打印时自动隐藏',
      'export.bg': '页面背景',
      'export.bg.none': '无（默认）',
      'export.bg.color': '纯色',
      'export.bg.image': '图片',
      'export.bg.pick': '选择图片',
      'export.bg.clear': '清除',
      'export.bg.tip': '背景铺满整页，正文区域保持白底以便阅读',
      'export.level': '标题层显示',
      'export.level.desc': '选「自动」时，整篇只有一个大纲（或只有一个部分）就不打印那一级标题；选「始终显示」则一律保留。',
      'export.level.auto': '自动（只有一个时不显示）',
      'export.level.show': '始终显示',
      'export.confirm': '导出',

      /* —— 公式对话框 —— */
      'math.title': '插入公式',
      'math.inline': '行内公式',
      'math.block': '独立公式',
      'math.tex': 'LaTeX 代码',
      'math.tex.ph': '例如：E = mc^2 或者 \\frac{a}{b}',
      'math.preview': '预览',
      'math.empty': '在上面输入 LaTeX，这里会实时显示效果',
      'math.error': '公式有语法错误，检查一下括号和反斜杠',
      'math.hint': '常用写法：\\frac{a}{b} 分数、x^{2} 上标、\\sqrt{x} 根号、\\sum 求和、\\int 积分',
      'math.edit': '编辑公式',

      /* —— 表格对话框 —— */
      'table.title': '插入表格',
      'table.rows': '行数',
      'table.cols': '列数',
      'table.header': '首行作为表头',
      'table.hint': '插入后可以直接在单元格里打字，Tab 跳到下一格。',
      'table.edit': '编辑表格',

      /* —— 图表对话框 —— */
      'chart.title': '插入统计图',
      'chart.type': '图表类型',
      'chart.type.bar': '柱状图',
      'chart.type.line': '折线图',
      'chart.type.pie': '饼图',
      'chart.type.donut': '环形图',
      'chart.data': '数据',
      'chart.data.ph': '每行一项：名称, 数值\n一月, 120\n二月, 180',
      'chart.caption': '图表标题（可留空）',
      'chart.hint': '用逗号分隔名称和数值，一行一项。',
      'chart.edit': '编辑图表',
      'chart.empty': '至少填一行数据，格式：名称, 数值',
      'chart.badLine': '第 {n} 行看不懂：{line}',

      /* —— Toast 提示 —— */
      'toast.deleted': '已删除',
      'toast.clearedBlank': '唯一的大纲/部分删不掉，已清空为空白',
      'toast.duplicated': '已复制一份',
      'toast.markedSummary': '这一步已改为小结',
      'toast.markedStep': '已改回普通步骤',
      'toast.images': '已插入 {n} 张图片',
      'toast.saveOk': '项目已保存',
      'toast.saveAsOk': '已另存为项目文件',
      'toast.saveFail': '保存失败',
      'toast.saveErr': '保存失败，请查看错误提示',
      'toast.exportOk': '已导出 HTML：{path}',
      'toast.exportFail': '导出失败',
      'toast.openOk': '已打开：{path}',
      'toast.openFail': '打开失败',
      'toast.newOk': '已新建空教程',
      'toast.draftRestored': '已恢复上次编辑的内容（{time}）',
      'toast.desktopOnly': '{feature}需要运行桌面版',
      'toast.coverSet': '封面已设置',
      'toast.imgUnreadable': '这张图片读不出来',
      'toast.texEmpty': '公式不能为空',
      'toast.mathInserted': '已插入公式',
      'toast.tableInserted': '已插入表格',
      'toast.chartInserted': '已插入统计图',
      'toast.bgSet': '背景已设置',
      'toast.themeChanged': '主题已切换',
      'action.reveal': '打开位置',
      'action.open': '打开看看',

      /* —— 各类确认框 —— */
      'dlg.del.title': '删除内容块',
      'dlg.del.body': '确定删除「{name}」吗？删除后无法恢复。',
      'dlg.del.bodyBlock': '删除「{name}」连同里面的 {n} 个内容块？删除后无法恢复。',
      'dlg.del.btn': '删除',
      'dlg.clear.title': '清空内容块',
      'dlg.clear.body.outline': '「{name}」是整篇唯一的大纲，删掉就没有章节了，所以只会把它清空成空白大纲。确定清空吗？',
      'dlg.clear.body.part': '「{name}」是整篇唯一的部分，删掉就没有小节了，所以只会把它清空成空白部分。确定清空吗？',
      'dlg.clear.btn': '清空',
      'dlg.clear.enterHint': '按回车直接清空，按 Esc 取消',
      'dlg.enterHint': '按回车直接删除，按 Esc 取消',
      'dlg.del.name.step': '这个步骤',
      'dlg.del.name.section': '这个大组',
      'dlg.del.name.part': '这个部分',
      'dlg.del.name.summary': '这个小结',
      'dlg.unsaved.title': '还有未保存的修改',
      'dlg.unsaved.body': '当前教程有改动还没保存，继续操作会丢掉这些内容。',
      'dlg.unsaved.drop': '不保存',
      'dlg.unsaved.save': '先保存',
      'dlg.quit.title': '退出前要保存吗',
      'dlg.quit.body': '这份教程还有未保存的修改，直接退出会丢失这些内容。',
      'dlg.quit.drop': '不保存退出',
      'dlg.quit.save': '保存并退出',
      'dlg.link.title': '插入链接',
      'dlg.link.ph': '输入网址',
      'err.title': '程序出现错误：',
      'err.backend': '后端接口未就绪：{name}',
      'err.browser': '当前是浏览器预览模式，保存 / 导出需要运行桌面版'
    },

    /* ─────────────────────────────  English  ───────────────────────────── */
    en: {
      'app.sub': 'Tutorial Editor',
      'app.title.placeholder': 'Untitled tutorial',

      'btn.new': 'New',
      'btn.open': 'Open',
      'btn.saveAs': 'Save As',
      'btn.save': 'Save',
      'btn.export': 'Export HTML',
      'btn.edit': 'Edit',
      'btn.preview': 'Preview',
      'btn.new.tip': 'New tutorial (Ctrl+N)',
      'btn.open.tip': 'Open project (Ctrl+O)',
      'btn.saveAs.tip': 'Save as (Ctrl+Shift+S)',
      'btn.save.tip': 'Save project (Ctrl+S)',
      'btn.export.tip': 'Export as a single HTML file (Ctrl+E)',
      'btn.settings.tip': 'Settings (language, theme)',

      'side.title': 'Outline',
      'side.addStep': '+ Step',
      'side.addOutline': '+ Chapter',
      'side.addPart': '+ Part',
      'side.addOutline.tip': 'Insert a chapter heading (top level, collapsible)',
      'side.addPart.tip': 'Insert a part heading (inside a chapter)',
      'side.foldAll.tip': 'Collapse / expand all headings',
      'side.empty': 'No blocks yet. Use the buttons above to add one.',
      'side.unit': 'Steps: {n} · Chars: {w}',

      'node.untitled': 'Untitled step',
      'node.untitledOutline': 'Untitled chapter',
      'node.untitledPart': 'Untitled part',
      'node.untitledSummary': 'Summary',
      'node.outlineSub': 'Chapter heading',
      'node.partSub': 'Part heading',
      'node.summarySub': 'A closing paragraph',
      'node.noBody': 'No content yet',
      'node.delete.tip': 'Delete',
      'node.toSummary.tip': 'Turn into the summary of this tutorial (takes no step number)',
      'node.toStep.tip': 'Turn back into a normal step',
      'node.fold.tip': 'Collapse this level',
      'node.unfold.tip': 'Expand this level',

      'tb.bold': 'Bold (Ctrl+B)',
      'tb.italic': 'Italic (Ctrl+I)',
      'tb.underline': 'Underline (Ctrl+U)',
      'tb.strike': 'Strikethrough',
      'tb.h2': 'Heading',
      'tb.h3': 'Subheading',
      'tb.p': 'Body text',
      'tb.ul': 'Bulleted list',
      'tb.ol': 'Numbered list',
      'tb.quote': 'Blockquote',
      'tb.code': 'Code block',
      'tb.link': 'Insert link',
      'tb.image': 'Insert image',
      'tb.table': 'Insert table',
      'tb.math': 'Insert formula (LaTeX)',
      'tb.chart': 'Insert chart',
      'tb.hr': 'Divider',
      'tb.clear': 'Clear formatting',
      'tb.undo': 'Undo (Ctrl+Z)',
      'tb.redo': 'Redo (Ctrl+Y)',
      'tb.hint': 'Select text to apply',

      'canvas.title.ph': 'What does this step do?',
      'canvas.title.ph.section': 'Name this group',
      'canvas.title.ph.part': 'Name this part',
      'canvas.title.ph.summary': 'Summary',
      'canvas.body.ph': 'Describe this step. You can paste screenshots here…',
      'canvas.sectionHint': 'This block is only a heading. Put the actual content in the steps below.',
      'canvas.empty.title': 'Start with one step',
      'canvas.empty.desc': 'Click “+ Step” on the left, or open a project you saved before.',
      'canvas.empty.btn': 'Add the first step',
      'canvas.caption.ph': 'Click to add a caption',
      'canvas.code.ph': '// type your code here',

      'insp.doc': 'Document',
      'insp.title': 'Title',
      'insp.title.ph': 'e.g. Blink your first LED with Arduino',
      'insp.subtitle': 'One-line summary',
      'insp.subtitle.ph': 'What will readers learn',
      'insp.author': 'Author',
      'insp.author.ph': 'Your name',
      'insp.version': 'Version',
      'insp.date': 'Date',
      'insp.cover': 'Cover image',
      'insp.cover.none': 'None',
      'insp.cover.choose': 'Choose',
      'insp.cover.remove': 'Remove',
      'insp.block': 'Content block',
      'insp.typeStep': 'Step',
      'insp.typeSummary': 'Sum',
      'insp.typePart': 'Part',
      'insp.typeOutline': 'Ch.',
      'insp.callout': 'Callout',
      'insp.calloutNone': 'None',
      'insp.calloutTip': 'Tip',
      'insp.calloutNote': 'Note',
      'insp.calloutWarn': 'Warning',
      'insp.calloutText': 'Callout text',
      'insp.calloutText.ph': 'A short note for readers, e.g. disconnect power before wiring.',
      'insp.up': 'Move up',
      'insp.down': 'Move down',
      'insp.dup': 'Duplicate',
      'insp.del': 'Delete',
      'insp.keys': 'Shortcuts',
      'insp.k.save': 'Save project',
      'insp.k.export': 'Export HTML',
      'insp.k.bold': 'Bold selected text',
      'insp.k.paste': 'Paste screenshots',

      'status.unsavedNew': 'Unsaved — new document',
      'status.saved': 'Saved',
      'status.dirty': 'Unsaved changes',
      'status.unsaved': 'Unsaved',

      'preview.title': 'Preview (identical to the exported HTML)',
      'preview.refresh': 'Refresh',
      'preview.close': 'Back to editing',

      'dlg.ok': 'OK',
      'dlg.notice': 'Notice',
      'dlg.okBtn': 'OK',
      'dlg.cancel': 'Cancel',
      'dlg.insert': 'Insert',

      'setting.title': 'Settings',
      'setting.lang.title': 'Language',
      'setting.lang.desc': 'Changes the interface text, and the language used in exported HTML.',
      'setting.theme.title': 'Appearance',
      'setting.theme.desc': 'Affects the editor only, not the exported HTML.',
      'setting.theme.light': 'Light',
      'setting.theme.dark': 'Dark',
      'setting.theme.auto': 'System',
      'setting.note': 'Settings are saved automatically. Export options live in the “Export HTML” dialog.',
      'setting.update.title': 'Automatic updates',
      'setting.update.desc': 'Checks for a new version at startup and downloads it quietly in the background; the swap happens when you close the app, so the next launch is already up to date.',
      'setting.update.check': 'Check for updates at startup',
      'setting.update.now': 'Check now',
      'setting.update.idle': 'Version {v}',
      'setting.update.checking': 'Checking…',
      'setting.update.downloading': 'Downloading in background {n}%',
      'setting.update.ready': 'Version {v} is ready — restart to apply',
      'setting.update.latest': 'Up to date ({v})',
      'setting.update.error': 'Check failed, will retry next launch',
      'upd.ready.title': 'Version {v} is ready',
      'upd.ready.body': 'The update finished downloading in the background. Restart to start using it.',
      'upd.ready.hint': 'If you pick “Later”, it will be applied when you close the app and be ready next time.',
      'upd.ready.now': 'Restart now',
      'upd.ready.later': 'Later (apply on exit)',
      'upd.toast.later': 'OK — it will be applied when you close the app',
      'upd.toast.fail': 'The update could not be applied, will retry next launch',

      'export.title': 'Export HTML',
      'export.subtitle': 'These options shape the exported file; your choices are remembered.',
      'export.watermark': 'Show TutStudio watermark',
      'export.watermark.desc': 'The “Made with TutStudio” line in the footer',
      'export.toc': 'Generate side contents',
      'export.toc.desc': 'Handy for long tutorials; hidden when printing',
      'export.bg': 'Page background',
      'export.bg.none': 'None (default)',
      'export.bg.color': 'Solid colour',
      'export.bg.image': 'Image',
      'export.bg.pick': 'Choose image',
      'export.bg.clear': 'Clear',
      'export.bg.tip': 'The background fills the page; the reading column stays light.',
      'export.level': 'Heading levels',
      'export.level.desc': 'With "Auto", a heading level is skipped when it occurs only once (a single chapter or a single part). "Always show" keeps every level.',
      'export.level.auto': 'Auto (hide when only one)',
      'export.level.show': 'Always show',
      'export.confirm': 'Export',

      'math.title': 'Insert formula',
      'math.inline': 'Inline',
      'math.block': 'Display',
      'math.tex': 'LaTeX',
      'math.tex.ph': 'e.g. E = mc^2 or \\frac{a}{b}',
      'math.preview': 'Preview',
      'math.empty': 'Type LaTeX above; the result appears here',
      'math.error': 'Syntax error — check the braces and backslashes',
      'math.hint': 'Common: \\frac{a}{b}, x^{2}, \\sqrt{x}, \\sum, \\int',
      'math.edit': 'Edit formula',

      'table.title': 'Insert table',
      'table.rows': 'Rows',
      'table.cols': 'Columns',
      'table.header': 'First row is a header',
      'table.hint': 'Type straight into the cells after inserting. Tab moves to the next cell.',
      'table.edit': 'Edit table',

      'chart.title': 'Insert chart',
      'chart.type': 'Chart type',
      'chart.type.bar': 'Bar',
      'chart.type.line': 'Line',
      'chart.type.pie': 'Pie',
      'chart.type.donut': 'Donut',
      'chart.data': 'Data',
      'chart.data.ph': 'One per line: label, value\nJan, 120\nFeb, 180',
      'chart.caption': 'Chart caption (optional)',
      'chart.hint': 'Separate label and value with a comma, one item per line.',
      'chart.edit': 'Edit chart',
      'chart.empty': 'Add at least one line in the form: label, value',
      'chart.badLine': 'Line {n} is not readable: {line}',

      'toast.deleted': 'Deleted',
      'toast.clearedBlank': 'The only chapter / part cannot be removed — cleared it instead',
      'toast.duplicated': 'Duplicated',
      'toast.markedSummary': 'This step is now the summary',
      'toast.markedStep': 'Back to a normal step',
      'toast.images': '{n} image(s) inserted',
      'toast.saveOk': 'Project saved',
      'toast.saveAsOk': 'Saved as a new project file',
      'toast.saveFail': 'Save failed',
      'toast.saveErr': 'Save failed, please check the error message',
      'toast.exportOk': 'HTML exported: {path}',
      'toast.exportFail': 'Export failed',
      'toast.openOk': 'Opened: {path}',
      'toast.openFail': 'Open failed',
      'toast.newOk': 'New empty tutorial',
      'toast.draftRestored': 'Restored your last draft ({time})',
      'toast.desktopOnly': '{feature} requires the desktop app',
      'toast.coverSet': 'Cover image set',
      'toast.imgUnreadable': 'This image cannot be read',
      'toast.texEmpty': 'The formula is empty',
      'toast.mathInserted': 'Formula inserted',
      'toast.tableInserted': 'Table inserted',
      'toast.chartInserted': 'Chart inserted',
      'toast.bgSet': 'Background set',
      'toast.themeChanged': 'Theme changed',
      'action.reveal': 'Show in folder',
      'action.open': 'Open it',

      'dlg.del.title': 'Delete block',
      'dlg.del.body': 'Delete “{name}”? This cannot be undone.',
      'dlg.del.bodyBlock': 'Delete “{name}” together with the {n} blocks inside it? This cannot be undone.',
      'dlg.del.btn': 'Delete',
      'dlg.clear.title': 'Clear block',
      'dlg.clear.body.outline': '“{name}” is the only chapter in the tutorial — deleting it would leave no chapter at all, so it will just be cleared to a blank chapter. Clear it?',
      'dlg.clear.body.part': '“{name}” is the only part in the tutorial — deleting it would leave no part at all, so it will just be cleared to a blank part. Clear it?',
      'dlg.clear.btn': 'Clear',
      'dlg.clear.enterHint': 'Press Enter to clear, Esc to cancel',
      'dlg.enterHint': 'Press Enter to delete, Esc to cancel',
      'dlg.del.name.step': 'this step',
      'dlg.del.name.section': 'this group',
      'dlg.del.name.part': 'this part',
      'dlg.del.name.summary': 'this summary',
      'dlg.unsaved.title': 'Unsaved changes',
      'dlg.unsaved.body': 'This tutorial has unsaved changes. Continuing will discard them.',
      'dlg.unsaved.drop': "Don't save",
      'dlg.unsaved.save': 'Save first',
      'dlg.quit.title': 'Save before quitting?',
      'dlg.quit.body': 'This tutorial has unsaved changes. Quitting now will discard them.',
      'dlg.quit.drop': 'Quit without saving',
      'dlg.quit.save': 'Save and quit',
      'dlg.link.title': 'Insert link',
      'dlg.link.ph': 'Enter a URL',
      'err.title': 'Error: ',
      'err.backend': 'Backend not ready: {name}',
      'err.browser': 'Browser preview mode — saving and exporting need the desktop app'
    }
  };

  /* 当前语言，随 set() 变化 */
  var current = 'zh';

  /* --------------------------------------------------------------------
   * 语言检测：URL 参数 ?lang= > 上次选择 > 系统语言
   * ---------------------------------------------------------------- */
  function detect() {
    var q = (window.location.search.match(/[?&]lang=(zh|en)/) || [])[1];
    if (q) return q;
    var saved = null;
    try { saved = window.localStorage.getItem('tutstudio.lang'); } catch (e) { /* file:// 下可能被禁用 */ }
    if (saved === 'zh' || saved === 'en') return saved;
    var nav = (navigator.language || 'zh').toLowerCase();
    return nav.indexOf('zh') === 0 ? 'zh' : 'en';
  }

  /* --------------------------------------------------------------------
   * 取文案；缺 key 先回退中文，再缺就把 key 原样返回（方便发现漏翻）
   * ---------------------------------------------------------------- */
  function t(key, params) {
    var pack = I18N[current] || I18N.zh;
    var str = pack[key];
    if (str === undefined) str = I18N.zh[key];
    if (str === undefined) return key;
    if (params) {
      Object.keys(params).forEach(function (k) {
        str = str.split('{' + k + '}').join(String(params[k]));
      });
    }
    return str;
  }

  /* --------------------------------------------------------------------
   * 把当前语言的文案刷到页面上
   * root 传子树可只刷新局部（动态生成的节点用得上）
   * ---------------------------------------------------------------- */
  function apply(root) {
    var host = root || document;

    Array.prototype.forEach.call(host.querySelectorAll('[data-i18n]'), function (el) {
      var text = t(el.getAttribute('data-i18n'));
      if (el.textContent !== text) el.textContent = text;
    });

    Array.prototype.forEach.call(host.querySelectorAll('[data-i18n-ph]'), function (el) {
      var text = t(el.getAttribute('data-i18n-ph'));
      el.placeholder = text;
      // CSS 的 attr(data-placeholder) 读这个（contenteditable 没有原生 placeholder）
      el.setAttribute('data-placeholder', text);
    });

    Array.prototype.forEach.call(host.querySelectorAll('[data-i18n-title]'), function (el) {
      el.title = t(el.getAttribute('data-i18n-title'));
    });

    Array.prototype.forEach.call(host.querySelectorAll('[data-i18n-data-empty]'), function (el) {
      el.setAttribute('data-empty', t(el.getAttribute('data-i18n-data-empty')));
    });

    document.documentElement.lang = current === 'zh' ? 'zh-CN' : 'en';
    document.documentElement.setAttribute('data-lang', current);
  }

  /* --------------------------------------------------------------------
   * 切换语言；silent=true 时不触发 __onLangChanged（用于启动时初始化）
   * ---------------------------------------------------------------- */
  function set(lang, silent) {
    current = lang === 'en' ? 'en' : 'zh';
    try { window.localStorage.setItem('tutstudio.lang', current); } catch (e) { /* 忽略 */ }
    apply();
    if (!silent && typeof window.__onLangChanged === 'function') {
      window.__onLangChanged(current);
    }
  }

  function get() { return current; }

  window.TutI18N = {
    t: t,
    apply: apply,
    set: set,
    get: get,
    detect: detect,
    dict: I18N
  };
})();
