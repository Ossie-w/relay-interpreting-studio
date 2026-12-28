import {createRequire} from 'node:module'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright')
const server=spawn(process.execPath,['serve.mjs'],{env:{...process.env,PORT:'0'}})
const [line]=await once(server.stdout,'data')
const browser=await chromium.launch({executablePath:process.env.EDGE_PATH||undefined})
const p=await browser.newPage({viewport:{width:1370,height:860},acceptDownloads:true})
const errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,160))})
p.setDefaultTimeout(15000)
const shot=async name=>{if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+name+'.png'})}
try{
await p.goto(line.toString().trim().split(' ').pop()+'/#lex')
await p.waitForSelector('.lx-demo')
await p.keyboard.press('d')
const hover=async(selector,word)=>{let {x,y}=await p.locator(selector).evaluate((n,w)=>{let i=n.textContent.indexOf(w),r=new Range();r.setStart(n.firstChild,i);r.setEnd(n.firstChild,i+1);return r.getBoundingClientRect().toJSON()},word);await p.mouse.move(x+2,y+7);await p.waitForTimeout(500)}
const click=a=>p.locator('[data-lx="'+a+'"]:visible').first().click()
await hover('.lx-demo p:first-child','mitigate')
await p.waitForSelector('.lx-head')
await shot('card')
await click('star')
await p.keyboard.press('Escape')
await shot('book')
await click('search')
async function query(w){await p.fill('#lx-search input',w);await p.keyboard.press('Enter');await p.waitForSelector('.lx-pop .lx-head');console.log(w,(await p.locator('.lx-pop').innerText()).slice(0,110))}
await query('imposed')
assert.match(await p.locator('.lx-sub').innerText(),/impose · imposed · imposed/)
for(let w of ['resilience','经济','went','would rather']){await p.keyboard.press('Escape');await click('search');await query(w);assert.doesNotMatch(await p.locator('.lx-def').innerText(),/暂无/)}
await p.reload();await p.waitForSelector('.lx-item')
assert.equal(await p.locator('.lx-info .lx-head').innerText(),'mitigate')
assert.deepEqual(errors,[])
}finally{await shot('last');await browser.close();server.kill()}
