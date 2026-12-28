// The worker holds searchable indexes, never imported page markup.
const indexes = new Map(),
  phrases = new Map()
let difficulty = '大学英语',
  known = [],
  always = []
const basic = new Set(
  'a an the there am is was are were has have had being been be for but if it its we he she they i you me my their hers them to and or of do did does this these those that can could not would should shall will must may might some any from on at by with in into out as so such very up down more too which why when how who what where our us your his her no yes'
    .split(' ')
    .concat([...'的一了是在我他她们和于着到为有这那与或而也都从以对及将把被就个来去要能会可以']),
)
const normalize = (s) => s.trim().toLowerCase().replaceAll('’', "'").replace(/\s+/g, ' ')
function install(name, rows) {
  const idx = new Map()
  for (const r of rows) idx.set(normalize(r[0]), r)
  for (const row of rows) {
    const [word, zh, en, ipa, forms, rank, syn, aliases] = row
    if (!word) continue
    const add = (k) => {
      k = normalize(k)
      if (k && !idx.has(k)) idx.set(k, row)
    }
    add(word)
    for (const k of [forms, aliases].filter(Boolean).join('|').split('|')) if (k) add(k)
  }
  indexes.set(name, idx)
  if (name === '搭配') {
    phrases.clear()
    for (const [s, r] of idx)
      for (const w of s.split(' ')) {
        if (w.length < 3) continue
        if (!phrases.has(w)) phrases.set(w, [])
        const group = phrases.get(w)
        if (group.length < 8) group.push(r)
      }
  }
}
const test = [
  [
    'impose',
    '征收；施加；强制实行',
    'to introduce a rule or charge',
    'ɪmˈpəʊz',
    'imposed|imposed',
    0,
    'levy, enforce',
    'imposes|imposing',
  ],
  ['would rather', '宁愿'],
  ['take into account', '考虑到'],
  ['in light of', '鉴于'],
  [
    'address',
    '处理；致辞；地址',
    '',
    'əˈdres',
    'addressed|addressed',
    0,
    'tackle, deal with',
    'addresses|addressing',
  ],
  ['impose tariffs', '征收关税', '', '', '', 0, '', 'imposed tariffs|imposing tariffs'],
  [
    'mitigate',
    '缓解；减轻',
    'to make less severe',
    'ˈmɪtɪɡeɪt',
    'mitigated|mitigated',
    0,
    'alleviate, ease',
    'mitigating|mitigates',
  ],
  ['绿色低碳转型', 'green and low-carbon transition'],
  ['碳排放交易', 'carbon emissions trading'],
  ['扩大内需', 'expand domestic demand'],
  ['低碳', 'low-carbon'],
  ['go', '去', '', 'ɡəʊ', 'went|gone', 1, '', 'goes|going'],
  ['tariff', '关税', '', 'ˈtærɪf', '', 0, 'duty', 'tariffs'],
]
install('Relay', test)
function lookup({ before = '', after = '', query, force, order, custom }) {
  const candidates = []
  if (query) candidates.push([query, 0])
  else if (/[\u3400-\u9fff]/.test(after[0])) {
    const left = before.match(/[\u3400-\u9fff]{0,14}$/)[0],
      right = after.match(/^[\u3400-\u9fff]{1,15}/)[0]
    for (let i = 0; i <= left.length; i++)
      for (let j = 1; j <= right.length && i + j <= 15; j++)
        candidates.push([left.slice(left.length - i) + right.slice(0, j), i])
  } else {
    const left = before.match(/[a-zA-Z'’-]*$/)[0],
      right = after.match(/^[a-zA-Z'’-]+/)?.[0]
    if (!right) return
    const prefix = before.slice(0, before.length - left.length).match(/(?:[a-zA-Z'’-]+[ \t]+){0,5}$/)[0]
    const suffix = after.slice(right.length).match(/^(?:[ \t]+[a-zA-Z'’-]+){0,5}/)[0]
    for (const off of [0, ...Array.from(prefix.matchAll(/\s+(?=\S|$)/g), (m) => m.index + m[0].length)])
      for (const end of [0, ...Array.from(suffix.matchAll(/[a-zA-Z'’-]+/g), (m) => m.index + m[0].length)]) {
        const a = prefix.slice(off) + left
        candidates.push([a + right + suffix.slice(0, end), a.length])
      }
  }
  const hits = []
  for (const [raw, back] of candidates.sort((a, b) => b[0].length - a[0].length)) {
    const key = normalize(raw),
      sources = []
    if (!query && /\s/.test(key) && /^(?:a|an|the) /.test(key) && key.split(' ').length === 2) continue
    for (const name of order) {
      const idx = indexes.get(name)
      let row = idx?.get(key)
      if (!row && key.includes(' ')) {
        const [first, ...rest] = key.split(' '),
          lemma = indexes.get('英汉')?.get(first)?.[0]
        if (lemma) row = idx?.get([lemma, ...rest].join(' '))
      }
      if (row) sources.push({ name, row })
    }
    if (!sources.length) continue
    const primary = sources[0].row,
      word = primary[0],
      k = normalize(word)
    const filtered =
      difficulty === '自定义'
        ? custom.includes(k)
        : difficulty !== '全部词汇' &&
          (basic.has(k) ||
            basic.has(key) ||
            (Number(primary[5]) > 0 &&
              primary[5] <= ({ 大学英语: 300, 专业英语: 2000, 高阶口译: 5000 }[difficulty] || 0)))
    if (
      !force &&
      !always.includes(k) &&
      (known.includes(k) ||
        (filtered &&
          !raw.includes(' ') &&
          !/[\u3400-\u9fff].+/.test(raw) &&
          !sources[0].name.startsWith('个人')))
    )
      continue
    hits.push({ word, raw, back, sources })
    if (hits.length >= 6) break
  }
  return hits
}
onmessage = async ({ data }) => {
  const { id, op, name } = data
  try {
    let result
    if (op === 'load') {
      const url = './lex-data/' + name + '.gz?v=1'
      const cache = await self.caches?.open('relay-lex-1').catch(() => null)
      let r = await cache?.match(url)
      if (!r) {
        r = await fetch(url)
        if (r.ok && cache) cache.put(url, r.clone()).catch(() => {})
      }
      if (!r.ok) throw Error(name)
      const rows = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json()
      install(name, rows)
      result = rows.length
    } else if (op === 'phrases') {
      result = (phrases.get(normalize(data.word)) || [])
        .map((r) => r[0] + '  ' + r[1].split('\n')[0])
        .join('\n')
    } else if (op === 'install') install(name, data.rows)
    else if (op === 'remove') {
      indexes.delete(name)
      if (name === '搭配') phrases.clear()
    } else if (op === 'prefs') ({ known, always, difficulty } = data)
    else if (op === 'import') {
      const { parse } = await import('./lex-import.js')
      result = await parse(data.files)
    } else result = lookup(data)
    postMessage({ id, result })
  } catch (e) {
    postMessage({ id, error: e.message })
  }
}
