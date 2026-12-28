import { Papa, readSheet, unzlibSync } from './vendor/lex-lib.js'
// MDict v2, unencrypted, raw or zlib. Treat definitions as data only.
function mdict(bytes, resource) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let pos = 0
  function take(n) {
    if (n < 0 || pos + n > bytes.length) throw Error('词典数据不完整')
    return bytes.subarray(pos, (pos += n))
  }
  const u32 = () => view.getUint32((pos += 4) - 4)
  function num() {
    const n = Number(view.getBigUint64((pos += 8) - 8))
    if (!Number.isSafeInteger(n)) throw Error('词典尺寸无效')
    return n
  }
  function block(n, size) {
    const b = take(n)
    if (size > 268435456 || b.length < 8) throw Error('词典块过大或不完整')
    const out =
      b[0] === 0
        ? b.subarray(8)
        : b[0] === 2
          ? unzlibSync(b.subarray(8), { out: new Uint8Array(size) })
          : null
    if (!out || out.length !== size) throw Error('仅支持原始或 zlib 压缩的 MDict v2')
    return out
  }
  const header = new TextDecoder('utf-16le').decode(take(u32()))
  take(4)
  const attr = (k) => header.match(new RegExp(k + '="([^"]*)"', 'i'))?.[1]
  if (!/^2\./.test(attr('GeneratedByEngineVersion')) || !/^(?:no|0)?$/i.test(attr('Encrypted') || ''))
    throw Error('请使用未加密的 MDict v2 文件')
  const encoding = resource ? 'utf-16le' : attr('Encoding') || 'utf-8',
    decoder = new TextDecoder(encoding),
    unit = decoder.encoding.startsWith('utf-16') ? 2 : 1
  const blocks = num(),
    total = num(),
    rawSize = num(),
    size = num(),
    all = num()
  take(4)
  const metadata = block(size, rawSize),
    info = new DataView(metadata.buffer, metadata.byteOffset, metadata.byteLength)
  let at = 0
  const keys = []
  for (let i = 0; i < blocks; i++) {
    const count = Number(info.getBigUint64(at))
    at += 8
    for (let j = 0; j < 2; j++) at += 2 + (info.getUint16(at) + 1) * unit
    const part = block(Number(info.getBigUint64(at)), Number(info.getBigUint64(at + 8)))
    at += 16
    const data = new DataView(part.buffer, part.byteOffset, part.length)
    let k = 0
    for (let j = 0; j < count; j++) {
      const offset = Number(data.getBigUint64(k))
      k += 8
      let end = k
      while (end < part.length && (part[end] || (unit === 2 && part[end + 1]))) end += unit
      keys.push([decoder.decode(part.subarray(k, end)), offset])
      k = end + unit
    }
  }
  const records = num()
  if (num() !== total || keys.length !== total || num() !== records * 16) throw Error('MDict 索引不匹配')
  num()
  const sizes = []
  let length = 0
  for (let i = 0; i < records; i++) {
    const n = num(),
      r = num()
    sizes.push([n, r])
    length += r
  }
  if (length > 384 * 1024 * 1024) throw Error('解压超过 384 MB，请拆分词典')
  const body = new Uint8Array(length)
  let cursor = 0
  for (const [n, r] of sizes) {
    body.set(block(n, r), cursor)
    cursor += r
  }
  const entries = new Map()
  keys.forEach(([word, start], i) => {
    const b = body.subarray(start, keys[i + 1]?.[1] ?? length)
    if (resource) {
      const ext = word.split('.').pop().toLowerCase(),
        mime = {
          png: 'image/png',
          jpg: 'image/jpeg',
          jpeg: 'image/jpeg',
          gif: 'image/gif',
          webp: 'image/webp',
          mp3: 'audio/mpeg',
          wav: 'audio/wav',
          ogg: 'audio/ogg',
        }[ext]
      if (mime && b.length < 8e6) entries.set(path(word), new Blob([b], { type: mime }))
    } else entries.set(word, decoder.decode(b).replace(/\0+$/, ''))
  })
  return entries
}
const path = (s) =>
  s
    .replaceAll('\\', '/')
    .replace(/^(?:sound:\/\/|\.?\/)+/i, '')
    .toLowerCase()
export async function parse(files) {
  if (files.reduce((s, f) => s + f.size, 0) > 300 * 1024 * 1024) throw Error('文件超过 300 MB')
  const file = files.find((f) => !f.name.toLowerCase().endsWith('.mdd'))
  if (/\.mdx$/i.test(file.name)) {
    const dict = mdict(new Uint8Array(await file.arrayBuffer()), false),
      media = new Map()
    for (const f of files.filter((f) => /\.mdd$/i.test(f.name)))
      for (const [k, v] of mdict(new Uint8Array(await f.arrayBuffer()), true)) media.set(k, v)
    return Array.from(dict, ([w, html]) => {
      if (html.startsWith('@@@LINK=')) html = dict.get(html.slice(8).trim()) || html
      const assets = Array.from(html.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/gi), (m) =>
        media.get(path(m[1])),
      )
        .filter(Boolean)
        .slice(0, 5)
      const text = html
        .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
        .replace(/<(br|\/div|\/p)\b[^>]*>/gi, '\n')
        .replace(/<[^>]+>/g, '')
        .replaceAll('&nbsp;', ' ')
        .replaceAll('&amp;', '&')
        .trim()
      return [w, text, '', '', '', 0, '', '', assets]
    })
  }
  if (!/\.(csv|xlsx)$/i.test(file.name)) throw Error('仅支持 CSV、XLSX 和 MDX')
  const rows = /\.xlsx$/i.test(file.name)
    ? await readSheet(file)
    : Papa.parse(await file.text(), { skipEmptyLines: true }).data
  if (/^(词条|单词|中文|英文|word|term|english|chinese)$/i.test(rows[0]?.[0])) rows.shift()
  return rows
    .filter((x) => x[0] && x[1])
    .flatMap((x) => {
      const [a, b] = x.slice(0, 2).map((v) => String(v).trim())
      return [
        [a, b],
        [b, a],
      ]
    })
}
