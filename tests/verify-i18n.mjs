import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');

const server = spawn(process.execPath, ['serve.mjs'], { cwd: new URL('../', import.meta.url), env: { ...process.env, PORT: '0' }, stdio: ['ignore', 'pipe', 'inherit'] });
process.on('exit', () => server.kill());
const [ready] = await once(server.stdout, 'data');
const origin = ready.toString().trim().split(' ').pop();
const hasCn = s => /[\u4e00-\u9fff]/.test(s || '');

const browser = await chromium.launch({ executablePath: process.env.EDGE_PATH, headless: true });
try {
  const page = await browser.newPage();
  await page.goto(origin + '/#history');
  await page.waitForSelector('#history .card h2');
  console.log('EN insights title:', await page.locator('#history .card h2').first().textContent());
  console.log('EN analyze button:', (await page.locator('#history .card button').filter({ hasText: /DeepSeek/i }).first().textContent().catch(() => null)));

  // Numbers: default EN, then switch to Chinese while on the page, then back.
  await page.goto(origin + '/#numbers');
  await page.waitForSelector('#numListen');
  console.log('EN numbers title:', await page.locator('#numbers .card h2').textContent());
  const numSwitch = page.locator('#langSwitchTop, #langSwitch').first();
  await numSwitch.click();
  await page.waitForTimeout(250);
  console.log('ZH numbers title:', await page.locator('#numbers .card h2').textContent());
  console.log('ZH numbers listen btn:', await page.locator('#numListen').textContent());
  console.log('ZH numbers check enabled:', await page.locator('#numCheck').isEnabled());
  await numSwitch.click();
  await page.waitForTimeout(250);
  console.log('EN numbers title (after back):', await page.locator('#numbers .card h2').textContent());

  // Video page should have no Chinese in English mode.
  await page.goto(origin + '/#video');
  await page.waitForSelector('#video');
  const enVideo = await page.locator('#video').textContent();
  console.log('EN video Chinese leak:', hasCn(enVideo));
  await numSwitch.click();
  await page.waitForTimeout(250);
  const zhVideo = await page.locator('#video').textContent();
  console.log('ZH video shows Chinese:', hasCn(zhVideo));
} finally {
  await browser.close();
  server.kill();
}
