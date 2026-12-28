import { zipSync, strToU8, Papa } from './vendor/lex-lib.js'
const download = (name, data, type = 'application/octet-stream') => {
  const a = document.createElement('a')
  a.download = name
  a.href = URL.createObjectURL(new Blob([data], { type }))
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
const safe = (s) =>
  s
    .replace(/[\\/:*?"<>|\[\]#^\x00-\x1f]/g, '-')
    .trim()
    .slice(0, 90)
    .replace(/[. ]+$/, '') || '词条'
const folder = (e) =>
  'Relay/' + (e.type === '单词' ? '口译词汇' : '口译表达') + '/' + safe(e.word) + '-' + e.id.slice(0, 8)
const topics = (e) => [...new Set(e.uses.map((u) => u.topic))]
const tags = (e) => [...new Set(e.uses.flatMap((u) => u.tags))]
const stamp = (e) => new Date(e.uses[0].time).toISOString().slice(0, 10)
const plain = (s) =>
  String(s || '')
    .replaceAll('<', '&lt;')
    .replaceAll('![', '！[')
function lines(e, f) {
  return [
    e.word + (f.has('ipa') && e.ipa ? '  /' + e.ipa + '/' : ''),
    f.has('def') && e.def,
    f.has('forms') && e.forms && [e.word, ...e.forms.split('|')].join(' — '),
    f.has('syn') && e.syn,
    ...e.uses.flatMap((u) => [
      f.has('sentence') && u.sentence,
      f.has('translation') && u.translation,
      f.has('meaning') && u.meaning,
      f.has('source') && u.source + ' · ' + new Date(u.time).toLocaleDateString(),
    ]),
    f.has('note') && e.note && '个人笔记 · ' + e.note,
  ].filter(Boolean)
}
function md(e, f) {
  return [
    '# ' + plain(e.word),
    'Relay ID · ' + e.id,
    topics(e)
      .map((t) => '[[Relay/话题索引/' + safe(t) + '|' + safe(t) + ']]')
      .join(' · '),
    tags(e)
      .map((t) => '#' + safe(t).replace(/\s/g, '_'))
      .join(' '),
    ...lines(e, f).map(plain),
  ].join('\n\n')
}
function archive(rows, f) {
  const map = {},
    indexes = {}
  for (const e of rows) {
    map[folder(e) + '.md'] = strToU8(md(e, f))
    for (const topic of [...topics(e).map((t) => '话题索引/' + safe(t)), '学习记录/' + stamp(e)])
      (indexes[topic] ??= []).push('- [[' + folder(e) + '|' + safe(e.word) + ']]')
  }
  for (const [k, list] of Object.entries(indexes)) map['Relay/' + k + '.md'] = strToU8(list.join('\n'))
  download('Relay-Markdown.zip', zipSync(map))
}
function obsidian(e, f, prefs) {
  if (!prefs.vault) throw Error('请先在查词偏好中填写 Obsidian 仓库名')
  if (!confirm('将向 Obsidian 发送本条笔记，同名时追加。继续？')) return
  const params = new URLSearchParams({
    vault: prefs.vault,
    file: folder(e),
    content: md(e, f),
    append: 'true',
  })
  const url = 'obsidian://new?' + params.toString().replaceAll('+', '%20')
  if (url.length > 7000) throw Error('笔记较长，请改用 Markdown ZIP')
  location.href = url
}
function sheet(rows, f, xlsx, esc) {
  const data = [
    ['词条', '释义', '分类', '标签', '类型', '掌握程度', 'Relay ID', '详细内容'],
    ...rows.map((e) => [
      e.word,
      f.has('def') ? e.def : '',
      topics(e).join(' / '),
      tags(e).join(' / '),
      e.type,
      e.level,
      e.id,
      lines(e, f).join('\n'),
    ]),
  ]
  if (!xlsx)
    return download(
      'Relay-Notion.csv',
      '\ufeff' + Papa.unparse(data, { escapeFormulae: true }),
      'text/csv;charset=utf-8',
    )
  const files = {},
    ns = 'http://schemas.openxmlformats.org/',
    sheet = ns + 'spreadsheetml/2006/main',
    rel = ns + 'officeDocument/2006/relationships'
  const put = (name, s) => (files[name] = strToU8('<?xml version="1.0" encoding="UTF-8"?>' + s))
  put(
    '[Content_Types].xml',
    '<Types xmlns="' +
      ns +
      'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
  )
  const link = (type, target) =>
    '<Relationships xmlns="' +
    ns +
    'package/2006/relationships"><Relationship Id="rId1" Type="' +
    rel +
    '/' +
    type +
    '" Target="' +
    target +
    '"/></Relationships>'
  put('_rels/.rels', link('officeDocument', 'xl/workbook.xml'))
  put('xl/_rels/workbook.xml.rels', link('worksheet', 'worksheets/sheet1.xml'))
  put(
    'xl/workbook.xml',
    '<workbook xmlns="' +
      sheet +
      '" xmlns:r="' +
      rel +
      '"><sheets><sheet name="Relay" sheetId="1" r:id="rId1"/></sheets></workbook>',
  )
  put(
    'xl/worksheets/sheet1.xml',
    '<worksheet xmlns="' +
      sheet +
      '"><cols><col min="1" max="7" width="28" customWidth="1"/><col min="8" max="8" width="72" customWidth="1"/></cols><sheetData>' +
      data
        .map(
          (r, i) =>
            '<row r="' +
            (i + 1) +
            '">' +
            r
              .map(
                (s, j) =>
                  '<c r="' +
                  String.fromCharCode(65 + j) +
                  (i + 1) +
                  '" t="inlineStr"><is><t>' +
                  esc(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '') +
                  '</t></is></c>',
              )
              .join('') +
            '</row>',
        )
        .join('') +
      '</sheetData></worksheet>',
  )
  download('Relay.xlsx', zipSync(files))
}
function groups(rows, f) {
  const map = new Map()
  for (const e of rows)
    for (const k of f.has('group') ? topics(e) : ['口译表达']) {
      if (!map.has(k)) map.set(k, [])
      map.get(k).push(e)
    }
  return [...map]
}
async function word(rows, f) {
  const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType } =
    await import('./vendor/docx.js')
  const body = [],
    para = (text, bold = false, size = 23) =>
      new Paragraph({
        spacing: { after: 100 },
        children: [new TextRun({ text, bold, size, color: bold ? '174B72' : '20354A' })],
      })
  for (const [title, items] of groups(rows, f)) {
    body.push(para(title, true, 34))
    if (f.get('template') === '速查')
      body.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [['词条', '释义'], ...items.map((e) => [e.word, e.def])].map(
            (pair, i) =>
              new TableRow({ children: pair.map((s) => new TableCell({ children: [para(s, !i)] })) }),
          ),
        }),
      )
    else for (const e of items) lines(e, f).forEach((s, i) => body.push(para(s, !i, i ? 22 : 27)))
  }
  download('Relay.docx', await Packer.toBlob(new Document({ sections: [{ children: body }] })))
}
function printPDF(rows, f, esc) {
  const frame = document.createElement('iframe')
  frame.style = 'position:fixed;left:-200vw;width:900px;height:1200px'
  document.body.append(frame)
  const d = frame.contentDocument,
    pattern =
      {
        横线: 'repeating-linear-gradient(transparent 0 29px,#c2ced7 29px 30px)',
        方格: 'repeating-linear-gradient(90deg,#dde7ee 0 1px,transparent 1px 20px),repeating-linear-gradient(#dde7ee 0 1px,transparent 1px 20px)',
        点阵: 'radial-gradient(#b3c2d2 1px,transparent 1px) 0 0 / 16px 16px',
      }[f.get('pattern')] || 'none'
  d.head.innerHTML =
    '<style>@page{size:' +
    (f.get('paper') === 'A4' ? 'A4' : '210mm 280mm') +
    ';margin:18mm}body{font:16px/1.6 Georgia,serif;color:#163754}article{break-inside:avoid;border-bottom:1px solid #cbdce9}section+section{break-before:page}div{height:120px;background:' +
    pattern +
    ';print-color-adjust:exact}p{white-space:pre-wrap}</style>'
  d.body.innerHTML =
    groups(rows, f)
      .map(
        ([t, items]) =>
          '<section><h1>Relay · ' +
          esc(t) +
          '</h1>' +
          items
            .map(
              (e) =>
                '<article><h2>' +
                esc(e.word) +
                '</h2><p>' +
                esc(f.has('hide') ? e.uses[0].sentence : lines(e, f).slice(1).join('\n')) +
                '</p><div></div></article>',
            )
            .join('') +
          '</section>',
      )
      .join('') +
    (f.has('hide')
      ? '<section><h1>答案</h1>' +
        rows.map((e) => '<p>' + esc(e.word + ' · ' + e.def) + '</p>').join('') +
        '</section>'
      : '')
  frame.contentWindow.onafterprint = () => setTimeout(() => frame.remove(), 100)
  frame.contentWindow.focus()
  frame.contentWindow.print()
}
export function backup(entries) {
  download('Relay-backup.json', JSON.stringify({ version: 1, entries }))
}
export function restore(apply) {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.json'
  input.onchange = async () => {
    try {
      const { version, entries } = JSON.parse(await input.files[0].text())
      if (
        version !== 1 ||
        !Array.isArray(entries) ||
        !entries.every(
          (e) =>
            typeof e.word === 'string' &&
            typeof e.id === 'string' &&
            /^[a-f0-9-]{36}$/i.test(e.id) &&
            Array.isArray(e.uses) &&
            e.uses.length &&
            e.uses.every(
              (u) => Array.isArray(u.tags) && typeof u.sentence === 'string' && Number.isFinite(u.time),
            ),
        )
      )
        throw Error()
      if (confirm('合并 ' + entries.length + ' 个词条？相同 ID 保留本地版本。')) apply(entries)
    } catch {
      alert('备份格式无效')
    }
  }
  input.click()
}
async function notionRequest(op, payload = {}) {
  const r = await fetch('/api/notion?op=' + op, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!r.ok)
    throw Error(
      [404, 503].includes(r.status)
        ? '此站尚未配置 Notion，请先使用 CSV 或 Markdown'
        : 'Notion 请求失败 ' + r.status,
    )
  return r.json()
}
async function notion(rows, f, message) {
  const state = await notionRequest('status')
  if (!state.connected) {
    if (confirm('将前往 Notion 选择授权页面。返回后请重新点击发送。'))
      location.href = '/api/notion?op=connect'
    return
  }
  if (!state.ready) {
    const pages = await notionRequest('pages')
    if (!pages.length) throw Error('请在 Notion 授权至少一个父页面')
    const choice = prompt(
      '选择创建 Relay 数据库的父页面编号\n' + pages.map((p, i) => i + 1 + '. ' + p.name).join('\n'),
      '1',
    )
    if (!pages[+choice - 1]) return
    await notionRequest('create', { page: pages[+choice - 1].id })
  }
  if (!confirm('将把 ' + rows.length + ' 条及勾选内容发送至 Notion。已有 ID 会跳过。')) return
  let sent = 0
  for (const e of rows) {
    const r = await notionRequest('send', {
      id: e.id,
      word: e.word,
      def: f.has('def') ? e.def : '',
      topic: topics(e)[0],
      tags: tags(e),
      date: stamp(e),
      source: f.has('source') ? e.uses[0].source : '',
      type: e.type,
      level: e.level,
      body: lines(e, f),
    })
    if (!r.skipped) sent++
    await new Promise((resolve) => setTimeout(resolve, 750))
  }
  message('发送 ' + sent + ' 条，跳过 ' + (rows.length - sent) + ' 条')
}
export function output(rows, { dialog, esc, message, prefs, modal }) {
  if (!rows.length) return message('请先收藏词条')
  const fields = {
    def: '释义',
    ipa: '音标',
    forms: '动词三态',
    sentence: '原句',
    translation: '对译',
    meaning: '语境义',
    syn: '近义词',
    source: '来源',
    note: '个人笔记',
    group: '按话题分组',
  }
  dialog(
    '导出与连接 · ' + rows.length + ' 条',
    '<form id="lx-export"><select name="template"><option>精读</option><option>速查</option><option>自由组合</option></select><div class="lx-row">' +
      Object.entries(fields)
        .map(
          ([k, l]) =>
            '<label><input type="checkbox" name="' +
            k +
            '" ' +
            (k !== 'note' ? 'checked' : '') +
            '> ' +
            l +
            '</label>',
        )
        .join('') +
      '</div><div class="lx-row"><select name="paper"><option>A4</option><option>平板</option></select><select name="pattern"><option>横线</option><option>方格</option><option>点阵</option><option>空白</option></select><label><input name="hide" type="checkbox">答案放末尾</label></div><div class="lx-row">' +
      [
        'Word',
        '打印 / PDF',
        'Excel',
        'Notion CSV',
        'Markdown ZIP',
        ...(rows.length === 1 ? ['Obsidian'] : []),
        '发送到 Notion',
        '断开 Notion',
        '备份 JSON',
      ]
        .map((s) => '<button value="' + s + '">' + s + '</button>')
        .join('') +
      '</div><small>备份包含所选词条的全部例句和笔记。速查 Word 仅列词条和释义。</small></form>',
  )
  const form = modal.querySelector('form')
  form.onsubmit = async (ev) => {
    ev.preventDefault()
    const f = new FormData(form),
      b = ev.submitter
    b.disabled = true
    try {
      switch (b.value) {
        case 'Word':
          await word(rows, f)
          break
        case '打印 / PDF':
          printPDF(rows, f, esc)
          break
        case 'Excel':
        case 'Notion CSV':
          sheet(rows, f, b.value === 'Excel', esc)
          break
        case 'Markdown ZIP':
          archive(rows, f)
          break
        case 'Obsidian':
          obsidian(rows[0], f, prefs)
          break
        case '备份 JSON':
          backup(rows)
          break
        case '发送到 Notion':
          await notion(rows, f, message)
          break
        case '断开 Notion':
          await notionRequest('disconnect')
          message('已断开')
          break
      }
    } catch (err) {
      message(err.message)
    } finally {
      b.disabled = false
    }
  }
}
