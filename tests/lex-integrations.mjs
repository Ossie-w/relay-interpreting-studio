import assert from 'node:assert/strict'
import handler from '../api/notion.mjs'
import { parse } from '../dist/lex-import.js'
import { deflateSync } from 'node:zlib'
const u64 = (n) => {
  let b = Buffer.alloc(8)
  b.writeBigUInt64BE(BigInt(n))
  return b
}
const u32 = (n) => {
  let b = Buffer.alloc(4)
  b.writeUInt32BE(n)
  return b
}
const block = (b) => Buffer.concat([Buffer.from([2, 0, 0, 0, 0, 0, 0, 0]), deflateSync(b)])
function fixture(name, word, body, media = false) {
  const header = Buffer.from(
    '<Dictionary GeneratedByEngineVersion="2.0" Encrypted="No" Encoding="UTF-8"/>',
    'utf16le',
  )
  const term = Buffer.from(word + '\0', media ? 'utf16le' : 'utf8'),
    keys = Buffer.concat([u64(0), term]),
    k = block(keys)
  const edge = Buffer.concat([Buffer.from([0, word.length]), term])
  const info = Buffer.concat([u64(1), edge, edge, u64(k.length), u64(keys.length)]),
    i = block(info),
    r = block(body)
  return new File(
    [
      Buffer.concat([
        u32(header.length),
        header,
        u32(0),
        u64(1),
        u64(1),
        u64(info.length),
        u64(i.length),
        u64(k.length),
        u32(0),
        i,
        k,
        u64(1),
        u64(1),
        u64(16),
        u64(r.length),
        u64(r.length),
        u64(body.length),
        r,
      ]),
    ],
    name,
  )
}
const rows = await parse([
  fixture(
    'sample.mdx',
    'test',
    Buffer.from('<script>alert(1)</script><b>测试</b><img src="pic.png"><a href="sound://abc.wav"></a>'),
  ),
  fixture('sample.mdd', 'pic.png', Buffer.from('test'), true),
  fixture('sample.1.mdd', 'abc.wav', Buffer.from('test'), true),
])
assert.equal(rows[0][1], '测试')
assert.deepEqual(
  rows[0][8].map((x) => x.type),
  ['image/png', 'audio/wav'],
)
console.log('MDX and MDD v2 synthetic compressed fixtures passed')
const origin = 'https://sample.example'
Object.assign(process.env, {
  NOTION_ORIGIN: origin,
  NOTION_CLIENT_ID: 'sample',
  NOTION_CLIENT_SECRET: 'sample',
  NOTION_SESSION_KEY: 'x'.repeat(32),
})
let cookie = '',
  calls = [],
  existing = false
global.fetch = async (url, options) => {
  calls.push(url)
  const data = url.endsWith('oauth/token')
    ? { access_token: 'testmock' }
    : url.endsWith('databases')
      ? { data_sources: [{ id: 'a'.repeat(32) }] }
      : url.endsWith('query')
        ? { results: existing ? [{}] : [] }
        : {}
  return Response.json(data)
}
async function request(op, body = {}, query = {}, ref = origin) {
  const res = {
    setHeader(n, val) {
      if (n === 'Set-Cookie') cookie = val.split(';')[0]
    },
    status(s) {
      this.code = s
      return this
    },
    json(data) {
      return { status: this.code, data }
    },
    redirect(code, url) {
      return new URL(url)
    },
  }
  return handler(
    {
      query: { op, ...query },
      method: 'POST',
      headers: { origin: ref, host: 'sample.example', cookie, 'content-type': 'application/json' },
      body,
    },
    res,
  )
}
const redirect = await request('connect')
assert.equal((await request('callback', {}, { state: 'wrong', code: 'x' })).status, 403)
await request('callback', {}, { state: redirect.searchParams.get('state'), code: 'x' })
assert(!cookie.includes('testmock'))
assert.equal((await request('create', { page: 'b'.repeat(32) })).status, 200)
const item = { id: crypto.randomUUID(), word: 'test', body: ['hello'], tags: [] }
assert.equal((await request('send', item, {}, 'https://other.example')).status, 403)
assert.equal((await request('send', item)).data.skipped, false)
existing = true
assert.equal((await request('send', item)).data.skipped, true)
assert.equal(calls.filter((x) => x.endsWith('/pages')).length, 1)
await request('disconnect')
assert.equal((await request('status')).data.connected, false)
console.log('Mock Notion OAuth, origin check, send, duplicate and disconnect passed')
