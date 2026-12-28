import { randomBytes, createCipheriv, createDecipheriv, createHash } from 'node:crypto'
const rich = (s) => (s ? [{ type: 'text', text: { content: String(s).slice(0, 1900) } }] : [])
const property = (s) => ({ rich_text: rich(s) })
const option = (s) => ({ select: { name: String(s).replaceAll(',', '，').slice(0, 90) } })
const uuid = (s) => typeof s === 'string' && /^[0-9a-f-]{32,36}$/i.test(s)
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store')
  res.setHeader('Referrer-Policy', 'no-referrer')
  const {
    NOTION_CLIENT_ID: id,
    NOTION_CLIENT_SECRET: secret,
    NOTION_SESSION_KEY: key,
    NOTION_ORIGIN: origin,
  } = process.env
  const send = (code, value = {}) => res.status(code).json(value)
  if (!id || !secret || !origin || !key || key.length < 32) return send(503)
  const { op } = req.query,
    callback = origin + '/api/notion?op=callback'
  if (origin !== 'https://' + req.headers.host) return send(403)
  if (
    op !== 'callback' &&
    op !== 'connect' &&
    (req.method !== 'POST' ||
      req.headers.origin !== origin ||
      !req.headers['content-type']?.startsWith('application/json'))
  )
    return send(403)
  const aesKey = createHash('sha256').update(key).digest()
  const cookieName = '__Host-relay-notion'
  function set(session, seconds = 86400) {
    const iv = randomBytes(12),
      c = createCipheriv('aes-256-gcm', aesKey, iv)
    const ciphertext = Buffer.concat([
      c.update(JSON.stringify({ ...session, expires: Date.now() + seconds * 1000 })),
      c.final(),
    ])
    const value = Buffer.concat([iv, c.getAuthTag(), ciphertext]).toString('base64url')
    res.setHeader(
      'Set-Cookie',
      cookieName + '=' + value + '; Path=/; Max-Age=' + seconds + '; Secure; HttpOnly; SameSite=Lax',
    )
  }
  function read() {
    try {
      const value = req.headers.cookie
        .split(/;\s*/)
        .find((x) => x.startsWith(cookieName + '='))
        .split('=')[1]
      const buf = Buffer.from(value, 'base64url'),
        c = createDecipheriv('aes-256-gcm', aesKey, buf.subarray(0, 12))
      c.setAuthTag(buf.subarray(12, 28))
      const s = JSON.parse(Buffer.concat([c.update(buf.subarray(28)), c.final()]).toString())
      if (s.expires > Date.now()) return s
    } catch {}
    return {}
  }
  const session = read()
  async function call(path, body, basic = false) {
    const r = await fetch('https://api.notion.com/v1/' + path, {
      method: 'POST',
      headers: {
        'Notion-Version': '2025-09-03',
        'Content-Type': 'application/json',
        Authorization: basic
          ? 'Basic ' + Buffer.from(id + ':' + secret).toString('base64')
          : 'Bearer ' + session.token,
      },
      body: JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    })
    if (!r.ok) throw Object.assign(new Error(), { status: r.status })
    return r.status === 204 ? {} : r.json()
  }
  try {
    const data = req.body || {}
    if (op === 'status') return send(200, { connected: !!session.token, ready: !!session.source })
    if (op === 'connect') {
      const state = randomBytes(24).toString('hex')
      set({ state }, 600)
      return res.redirect(
        302,
        'https://api.notion.com/v1/oauth/authorize?' +
          new URLSearchParams({
            client_id: id,
            redirect_uri: callback,
            response_type: 'code',
            owner: 'user',
            state,
          }),
      )
    }
    if (op === 'callback') {
      if (!session.state || session.state !== req.query.state || typeof req.query.code !== 'string')
        return send(403)
      const token = await call(
        'oauth/token',
        { grant_type: 'authorization_code', code: req.query.code, redirect_uri: callback },
        true,
      )
      set({ token: token.access_token })
      return res.redirect(303, origin + '/#lex')
    }
    if (op === 'disconnect') {
      set({}, 0)
      if (session.token) await call('oauth/revoke', { token: session.token }, true)
      return send(200)
    }
    if (!session.token) return send(401)
    if (op === 'pages') {
      const pages = await call('search', { filter: { property: 'object', value: 'page' }, page_size: 100 })
      return send(
        200,
        pages.results.map((p) => ({
          id: p.id,
          name:
            Object.values(p.properties).find((v) => v.type === 'title')?.title?.[0]?.plain_text || 'Untitled',
        })),
      )
    }
    if (op === 'create' && uuid(data.page) && !session.source) {
      const db = await call('databases', {
        parent: { type: 'page_id', page_id: data.page },
        title: rich('Relay · 口译词汇'),
        initial_data_source: {
          properties: {
            词条: { title: {} },
            释义: { rich_text: {} },
            类型: { select: {} },
            话题: { select: {} },
            标签: { multi_select: {} },
            掌握程度: { select: {} },
            收藏日期: { date: {} },
            来源: { rich_text: {} },
            'Relay ID': { rich_text: {} },
          },
        },
      })
      const source = db.data_sources[0].id
      if (!uuid(source)) return send(502)
      set({ token: session.token, source })
      return send(200)
    }
    if (
      op === 'send' &&
      uuid(session.source) &&
      uuid(data.id) &&
      data.word &&
      Array.isArray(data.body) &&
      Array.isArray(data.tags)
    ) {
      const result = await call('data_sources/' + session.source + '/query', {
        filter: { property: 'Relay ID', rich_text: { equals: data.id } },
        page_size: 1,
      })
      if (result.results.length) return send(200, { skipped: true })
      const children = data.body
        .flatMap((s) => String(s).match(/[\s\S]{1,1800}/g) || [])
        .map((s) => ({ object: 'block', type: 'paragraph', paragraph: { rich_text: rich(s) } }))
      if (children.length > 100) return send(413)
      await call('pages', {
        parent: { type: 'data_source_id', data_source_id: session.source },
        properties: {
          词条: { title: rich(data.word) },
          释义: property(data.def),
          类型: option(data.type),
          话题: option(data.topic),
          标签: { multi_select: data.tags.slice(0, 30).map((t) => option(t).select) },
          掌握程度: option(data.level),
          收藏日期: { date: { start: data.date } },
          来源: property(data.source),
          'Relay ID': property(data.id),
        },
        children,
      })
      return send(200, { skipped: false })
    }
    return send(400)
  } catch (e) {
    if (e.status === 401) set({}, 0)
    return send(e.status || 502)
  }
}
