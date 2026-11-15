/* TutStudio 界面多语言：中文 / English */

(function () {
  'use strict';

  var I18N = {
    zh: {
      'app.sub': '教程文档编辑器',
      'app.title.placeholder': '未命名教程',
      'app.close': '退出 TutStudio',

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
      'btn.lang.tip': 'Switch to English',

      'side.title': '内容大纲',
      'side.addStep': '＋ 添加步骤',
      'side.addSection': '＋ 分节',
      'side.addSection.tip': '插入分节标题',
      'side.empty': '还没有内容块，点上面的按钮添加',
      'side.unit': '共 {n} 个步骤 · {w} 字',

      'node.untitled': '未命名步骤',
      'node.untitledSection': '未命名分节',
      'node.sectionSub': '分节标题',
      'node.noBody': '还没有正文',
      'node.delete.tip': '删除',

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
      'tb.hr': '分割线',
      'tb.clear': '清除格式',
      'tb.undo': '撤销 (Ctrl+Z)',
      'tb.redo': '重做 (Ctrl+Y)',
      'tb.hint': '选中文字后使用工具',

      'canvas.title.ph': '这一步做什么？',
      'canvas.title.ph.section': '这部分叫什么？',
      'canvas.body.ph': '在这里写这一步的操作说明，可以粘贴截图……',
      'canvas.sectionHint': '分节标题只用于把教程分成几大部分，不需要写正文。',
      'canvas.empty.title': '从一个步骤开始',
      'canvas.empty.desc': '左边点「添加步骤」写下第一步，或者直接打开之前保存的教程项目。',
      'canvas.empty.btn': '添加第一个步骤',
      'canvas.caption.ph': '点击输入图片说明',
      'canvas.code.ph': '// 在这里写代码',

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
      'insp.typeSection': '分节标题',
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

      'status.unsavedNew': '未保存 — 新文档',
      'status.saved': '已保存',
      'status.dirty': '有未保存的修改',
      'status.unsaved': '未保存',

      'preview.title': '预览（与导出的 HTML 完全一致）',
      'preview.refresh': '刷新',
      'preview.close': '回到编辑',

      'dlg.ok': '好',
      'dlg.notice': '提示',
      'dlg.okBtn': '确定',
      'dlg.cancel': '取消',

      'toast.deleted': '已删除',
      'toast.duplicated': '已复制一份',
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
      'toast.orderChanged': '已调整顺序',
      'action.reveal': '打开位置',
      'action.open': '打开看看',

      'dlg.del.title': '删除内容块',
      'dlg.del.body': '确定删除「{name}」吗？删除后可以通过「撤销」以外的方式恢复不了。',
      'dlg.del.name.step': '这个步骤',
      'dlg.del.name.section': '这个分节',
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

    en: {
      'app.sub': 'Tutorial Editor',
      'app.title.placeholder': 'Untitled tutorial',
      'app.close': 'Quit TutStudio',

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
      'btn.lang.tip': '切换到中文',

      'side.title': 'Outline',
      'side.addStep': '+ Add step',
      'side.addSection': '+ Section',
      'side.addSection.tip': 'Insert a section heading',
      'side.empty': 'No blocks yet. Use the buttons above to add one.',
      'side.unit': 'Steps: {n} · Chars: {w}',

      'node.untitled': 'Untitled step',
      'node.untitledSection': 'Untitled section',
      'node.sectionSub': 'Section heading',
      'node.noBody': 'No content yet',
      'node.delete.tip': 'Delete',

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
      'tb.hr': 'Divider',
      'tb.clear': 'Clear formatting',
      'tb.undo': 'Undo (Ctrl+Z)',
      'tb.redo': 'Redo (Ctrl+Y)',
      'tb.hint': 'Select text to apply',

      'canvas.title.ph': 'What does this step do?',
      'canvas.title.ph.section': 'Name this section',
      'canvas.body.ph': 'Describe this step. You can paste screenshots here…',
      'canvas.sectionHint': 'Section headings only group the tutorial into parts. No body text needed.',
      'canvas.empty.title': 'Start with one step',
      'canvas.empty.desc': 'Click “+ Add step” on the left, or open a project you saved before.',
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
      'insp.typeSection': 'Section',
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

      'toast.deleted': 'Deleted',
      'toast.duplicated': 'Duplicated',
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
      'toast.orderChanged': 'Order updated',
      'action.reveal': 'Show in folder',
      'action.open': 'Open it',

      'dlg.del.title': 'Delete block',
      'dlg.del.body': 'Delete “{name}”? This cannot be undone.',
      'dlg.del.name.step': 'this step',
      'dlg.del.name.section': 'this section',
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

  var current = 'zh';

  function detect() {
    var q = (window.location.search.match(/[?&]lang=(zh|en)/) || [])[1];
    if (q) return q;
    var saved = null;
    try { saved = window.localStorage.getItem('tutstudio.lang'); } catch (e) {}
    if (saved === 'zh' || saved === 'en') return saved;
    var nav = (navigator.language || 'zh').toLowerCase();
    return nav.indexOf('zh') === 0 ? 'zh' : 'en';
  }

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

  function apply(root) {
    var host = root || document;
    Array.prototype.forEach.call(host.querySelectorAll('[data-i18n]'), function (el) {
      var text = t(el.getAttribute('data-i18n'));
      if (el.textContent !== text) el.textContent = text;
    });
    Array.prototype.forEach.call(host.querySelectorAll('[data-i18n-ph]'), function (el) {
      var text = t(el.getAttribute('data-i18n-ph'));
      el.placeholder = text;
      // 供 CSS 的 attr(data-placeholder) 使用（contenteditable 的空状态提示）
      el.setAttribute('data-placeholder', text);
    });
    Array.prototype.forEach.call(host.querySelectorAll('[data-i18n-title]'), function (el) {
      el.title = t(el.getAttribute('data-i18n-title'));
    });
    document.documentElement.lang = current === 'zh' ? 'zh-CN' : 'en';
    document.documentElement.setAttribute('data-lang', current);
  }

  function set(lang, silent) {
    current = lang === 'en' ? 'en' : 'zh';
    try { window.localStorage.setItem('tutstudio.lang', current); } catch (e) {}
    apply();
    if (!silent && typeof window.__onLangChanged === 'function') window.__onLangChanged(current);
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
