// Run with the data directory as argv[2]. See DICTIONARY.md.
const fs = require('node:fs'),
  z = require('node:zlib'),
  root = process.argv[2],
  dep = require('node:module').createRequire(require('path').resolve(root, 'package.json'))
const path = 'dist/lex-data/'
fs.mkdirSync(path, { recursive: true })
function emit(name, rows) {
  const buf = z.gzipSync(JSON.stringify(rows))
  console.log(name, rows.length, buf.length)
  fs.writeFileSync(path + name + '.gz', buf)
}
const zh = new Map()
for (const line of z
  .gunzipSync(fs.readFileSync(root + '/cedict.gz'))
  .toString()
  .split('\n')) {
  const m = line.match(/^(\S+) (\S+) \[(.*?)\] \/(.*)\//)
  if (!m) continue
  const [, trad, term, py, gloss] = m
  const prev = zh.get(term)
  if (prev) prev[1] += '；' + gloss
  else zh.set(term, [term, gloss.replaceAll('/', '；'), '', py, '', 0, '', trad])
}
emit('汉英', [...zh.values()])
const en = new Map()
for (const part of ['verb', 'noun', 'adj', 'adv']) {
  const lines = fs.readFileSync(root + '/node_modules/wordnet-db/dict/data.' + part, 'utf8').split('\n')
  for (const line of lines) {
    if (!/^\d/.test(line)) continue
    const [data, gloss] = line.split(' | '),
      t = data.split(' '),
      words = []
    for (let i = 0; i < parseInt(t[3], 16); i++)
      words.push(t[4 + 2 * i].replaceAll('_', ' ').replace(/\([a-z]+\)$/, ''))
    for (const word of words) {
      const r = en.get(word) || [word, '', '', '', '', 0, '']
      if (r[2].length < 360) r[2] += (r[2] ? '\n' : '') + part + '. ' + gloss.trim()
      r[6] = [...new Set([...r[6].split(', '), ...words].filter((w) => w && w !== word))]
        .slice(0, 10)
        .join(', ')
      en.set(word, r)
    }
  }
}
emit('WordNet', [...en.values()])
fs.writeFileSync(
  path + 'WordNet-LICENSE.txt',
  fs
    .readFileSync(root + '/node_modules/wordnet-db/dict/data.noun', 'utf8')
    .split('\n')
    .slice(0, 29)
    .join('\n'),
)
if (fs.existsSync(root + '/ec.csv')) {
  const rows = [],
    phr = []
  const raw = fs.readFileSync(root + '/ec.csv', 'utf8')
  for (const { word, exchange, translation, phonetic, frq } of dep('papaparse').parse(raw, {
    header: true,
    skipEmptyLines: true,
  }).data) {
    if (!word || !translation || !/^[a-zA-Z][a-zA-Z '-]{0,55}$/.test(word)) continue
    const forms = Object.fromEntries((exchange || '').split('/').map((x) => x.split(':')))
    if (forms[0] && forms[0] !== word) continue
    const dest = word.includes(' ') ? phr : rows
    dest.push([
      word,
      translation.replaceAll('\\n', '\n').slice(0, 550),
      '',
      phonetic || '',
      forms.p && forms.d ? forms.p + '|' + forms.d : '',
      +frq || 0,
      '',
      [forms.i, forms[3], forms.s, forms.r, forms.t].filter(Boolean).join('|'),
    ])
  }
  if (rows.length < 10000) throw Error('Incomplete ECDICT')
  emit('英汉', rows)
  emit('搭配', phr)
}
