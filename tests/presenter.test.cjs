const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('C:/Users/admin/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const url = process.env.PRESENTER_TEST_URL || pathToFileURL(path.resolve(__dirname, '../dist/index.html')).href + '?demo=1&presenter=1';
    await page.goto(url);
    await page.locator('#appView:not(.hidden)').waitFor();
    assert.match(await page.locator('#workspaceTitle').innerText(), /นักเรียน ก/);
    const panel = page.locator('.presenter-panel');
    async function openPanel() {
      if (await panel.evaluate(node => node.classList.contains('is-collapsed'))) await panel.locator('.presenter-toggle').click();
    }
    async function selectRole(account) {
      await openPanel();
      await panel.locator(`[data-presenter-user="${account}"]`).first().click();
    }
    assert.equal(await panel.locator('[data-presenter-user]').count(), 7);
    assert.equal(await panel.locator('.presenter-toggle').getAttribute('aria-expanded'), 'false');
    for (const [account, name] of [
      ['00000002', 'นักเรียน ข'],
      ['advisor@example.com', 'อาจารย์ ก'],
      ['00000001', 'นักเรียน ก'],
      ['coadvisor@example.com', 'อาจารย์ ข'],
      ['schooladvisor@example.com', 'อาจารย์ ค'],
      ['admin@example.com', 'ผู้ดูแลระบบ']
    ]) {
      await selectRole(account);
      await page.waitForFunction(expected => document.querySelector('#workspaceTitle')?.textContent.includes(expected), name);
    }
    await openPanel();
    await panel.locator('[data-presenter-reset]').click();
    await page.waitForFunction(() => document.querySelector('#workspaceTitle')?.textContent.includes('นักเรียน ก'));
    assert.ok((await panel.locator('a[download]').getAttribute('href')).endsWith('.pdf'));
    await selectRole('advisor@example.com');
    await page.waitForFunction(() => document.querySelector('#workspaceTitle')?.textContent.includes('อาจารย์ ก'));
    await page.locator('#reviewPanel:not(.hidden)').waitFor();
    await page.locator('[data-review-action="ขอแก้ไข"]:visible').first().click();
    const revision = page.locator('.review-decision-form:visible').first();
    await revision.locator('textarea').fill('กรุณาเพิ่มคำอธิบายผลการทดลอง');
    await revision.locator('[type="submit"]').click();
    await revision.waitFor({ state: 'hidden' });
    await selectRole('00000001');
    await page.locator('[data-view="submit"]:visible').first().click();
    await page.locator('#submissionFile').setInputFiles(path.resolve(__dirname, '../dist/demo-project.pdf'));
    await page.locator('#studentNote').fill('เพิ่มคำอธิบายผลการทดลองแล้ว');
    await page.locator('#submitForm [type="submit"]').click();
    await page.waitForFunction(() => document.querySelector('#toast')?.textContent.includes('ส่งงานแล้ว'));
    await selectRole('advisor@example.com');
    await page.locator('[data-review-action="อนุมัติ"]:visible').first().click();
    await page.locator('.review-decision-form:visible [type="submit"]').first().click();
    await selectRole('00000002');
    await page.waitForFunction(() => document.querySelector('#workspaceTitle')?.textContent.includes('นักเรียน ข'));
    await page.waitForTimeout(600);
    assert.match(await page.locator('#overviewPanel').innerText(), /อนุมัติ|ส่งแล้ว/);
    console.log('Presenter role switching, revision, resubmission, approval and reset passed');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
