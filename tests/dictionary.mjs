import { createRequire } from 'node:module'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright')
const server = spawn(process.execPath, ['serve.mjs'], { env: { ...process.env, PORT: '0' } })
const [line] = await once(server.stdout, 'data')
const browser = await chromium.launch({ executablePath: process.env.EDGE_PATH || undefined })
const p = await browser.newPage({ viewport: { width: 1370, height: 860 }, acceptDownloads: true })
const errors = []
p.on('pageerror', (e) => {
  errors.push(e.message)
  console.error(e.message)
})
p.on('console', (m) => {
  if (m.type() === 'error') console.log(m.text().slice(0, 160))
})
p.setDefaultTimeout(15000)
const shot = async (name) => {
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/' + name + '.png' })
}
try {
  await p.goto(line.toString().trim().split(' ').pop() + '/#lex')
  await p.waitForSelector('.lx-demo')
  await p.keyboard.press('d')
  const hover = async (selector, word) => {
    await p.locator(selector).scrollIntoViewIfNeeded()
    await p.waitForTimeout(150)
    let { x, y } = await p.locator(selector).evaluate((n, w) => {
      let i = n.textContent.indexOf(w),
        r = new Range()
      r.setStart(n.firstChild, i)
      r.setEnd(n.firstChild, i + 1)
      return r.getBoundingClientRect().toJSON()
    }, word)
    await p.mouse.move(x + 2, y + 7)
    await p.waitForTimeout(500)
  }
  const click = (a) =>
    p
      .locator('[data-lx="' + a + '"]:visible')
      .first()
      .click()
  await hover('.lx-demo p:first-child', 'mitigate')
  await p.waitForSelector('.lx-head')
  await shot('card')
  await click('star')
  await p.keyboard.press('Escape')
  await shot('book')
  await click('search')
  async function query(w) {
    await p.fill('#lx-search input', w)
    await p.keyboard.press('Enter')
    await p.waitForSelector('.lx-pop .lx-head')
    console.log(w, (await p.locator('.lx-pop').innerText()).slice(0, 110))
  }
  await query('imposed')
  assert.match(await p.locator('.lx-sub').innerText(), /impose · imposed · imposed/)
  for (let w of ['resilience', '经济', 'went', 'would rather']) {
    await p.keyboard.press('Escape')
    await click('search')
    await query(w)
    assert.doesNotMatch(await p.locator('.lx-def').innerText(), /暂无/)
  }
  await p.reload()
  await p.waitForSelector('.lx-item')
  assert.equal(await p.locator('.lx-info .lx-head').innerText(), 'mitigate')
  await click('export')
  let excel
  for (const type of ['Excel', 'Word', 'Notion CSV', 'Markdown ZIP', '备份 JSON']) {
    const [d] = await Promise.all([
      p.waitForEvent('download'),
      p.getByRole('button', { name: type, exact: true }).click(),
    ])
    const path = await d.path(),
      buf = await (await import('node:fs/promises')).readFile(path)
    console.log(type, d.suggestedFilename(), buf.length)
    assert(buf.length > 100)
    if (type === 'Excel') excel = buf
  }
  await click('dismiss')
  await click('page:词典管理')
  await p.setInputFiles('#lx-import', {
    name: 'test.xlsx',
    mimeType: 'application/octet-stream',
    buffer: excel,
  })
  await p.getByText('个人 · test', { exact: true }).waitFor()
  await p.setInputFiles('#lx-import', {
    name: 'custom.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('word,def\ncustomtest,测试用词'),
  })
  await p.getByText('个人 · custom', { exact: true }).waitFor()
  await click('search')
  await query('customtest')
  assert.equal(await p.locator('.lx-def').innerText(), '测试用词')
  await p.keyboard.press('Escape')
  await click('page:闪卡复习')
  await click('flip')
  await click('level:已掌握')
  await click('page:全部收藏')
  await p.locator('.lx-info button').filter({ hasText: '编辑' }).click()
  await p.fill('textarea[name=note]', '我的测试笔记')
  await p.getByRole('button', { name: '保存', exact: true }).click()
  await p.reload()
  await p.getByText('我的测试笔记').waitFor()
  await shot('notes')
  let apiCount = 0
  await p.route('https://api.deepseek.com/**', (r) => {
    apiCount++
    return r.fulfill({ json: { choices: [{ message: { content: '模拟译文' } }] } })
  })
  p.on('dialog', (d) => d.accept())
  await click('search')
  await query('mitigate')
  await click('ai')
  await p.fill('dialog[open] input[type=password]', 'test-only')
  await p.click('dialog[open] button[type=submit]')
  await p.locator('.lx-analysis', { hasText: '模拟译文' }).waitFor()
  await click('ai')
  await p.waitForTimeout(100)
  assert.equal(apiCount, 1)
  await p.keyboard.press('Escape')
  await p.evaluate(() => {
    location.hash = 'studio'
  })
  await p.waitForSelector('#studio')
  await p.evaluate(() => {
    let root = document.querySelector('#session')
    root.hidden = false
    root.innerHTML = '<p>We would rather address risks. I can help you.</p><p>我们推动绿色低碳转型。</p>'
  })
  await p.evaluate(() => (document.querySelector('#setup').hidden = true))
  await p.keyboard.press('d')
  await hover('#session p:first-child', 'would')
  await p.waitForSelector('.lx-pop .lx-head')
  assert.equal(await p.locator('.lx-pop .lx-head').innerText(), 'would rather')
  await p.keyboard.press('Escape')
  await hover('#session p:first-child', 'can')
  assert.equal(await p.locator('.lx-pop .lx-head').count(), 0)
  await hover('#session p:last-child', '低')
  assert.equal(await p.locator('.lx-pop .lx-head').innerText(), '绿色低碳转型')
  await p.keyboard.press('Escape')
  await p.evaluate(() => {
    let n = document.querySelector('#session p').firstChild
    getSelection().setBaseAndExtent(n, 16, n, 29)
    n.parentElement.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))
  })
  await p.waitForSelector('.lx-toast [data-lx="undo"]')
  await p.keyboard.press('Escape')
  await p.evaluate(() => {
    window.relayRecording = () => true
  })
  await p.click('#lexNav')
  await p.waitForSelector('.lx-drawer')
  assert.equal(new URL(p.url()).hash, '#studio')
  console.log('PASS hover, phrase priority, stop words, Chinese, context menu and recording drawer')
  assert.deepEqual(errors, [])
} finally {
  await shot('last')
  await browser.close()
  server.kill()
}
