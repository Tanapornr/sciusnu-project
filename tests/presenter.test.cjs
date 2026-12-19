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
    assert.match(await page.locator('#workspaceTitle').innerText(), /ธันวา พิพัฒน์/);
    assert.equal(await page.locator('.brand-line .brand-emblems img').count(), 2);
    assert.equal(await page.locator('.brand-line .brand-emblems').evaluate(element => getComputedStyle(element).flexDirection === 'row'), true);
    assert.equal(await page.locator('.brand-line .brand-emblems img').first().evaluate(image => image.naturalWidth > 0), true);
    const panel = page.locator('.presenter-panel');
    async function openPanel() {
      if (await panel.evaluate(node => node.classList.contains('is-collapsed'))) await panel.locator('.presenter-toggle').click();
    }
    async function selectRole(account) {
      await openPanel();
      await panel.locator(`[data-presenter-user="${account}"]`).first().click();
    }
    assert.equal(await panel.locator('[data-presenter-user]').count(), 8);
    assert.equal(await panel.locator('.presenter-toggle').getAttribute('aria-expanded'), 'false');
    await selectRole('00000003');
    await page.locator('#submitPanel:not(.hidden)').waitFor();
    assert.match(await page.locator('#submitPanel').innerText(), /กรุณาเพิ่มวัตถุประสงค์และวิธีดำเนินงาน/);
    assert.match(await page.locator('#submitButton').innerText(), /ส่งฉบับแก้ไข/);
    assert.equal(await page.locator('[data-view="submit"] .student-nav-task').count(), 0);
    assert.equal(await page.locator('[data-view="history"] .student-nav-revisions').count(), 1);
    await page.locator('[data-view="history"]:visible').click();
    assert.equal(await page.locator('[data-view="history"] .student-nav-revisions').count(), 0);
    await selectRole('00000003');
    assert.equal(await page.locator('[data-view="history"] .student-nav-revisions').count(), 0);
    for (const [account, name] of [
      ['00000002', 'พิมพ์ชนก ศิริวัฒน์'],
      ['advisor@example.com', 'ดร. กานต์ธิดา สุขสกุล'],
      ['00000001', 'ธันวา พิพัฒน์'],
      ['coadvisor@example.com', 'รศ. ดร. วรเมธ ธีรพงศ์'],
      ['schooladvisor@example.com', 'อาจารย์ มาลินี สุขใจ'],
      ['admin@example.com', 'ผู้ดูแลระบบ']
    ]) {
      await selectRole(account);
      await page.waitForFunction(expected => document.querySelector('#workspaceTitle')?.textContent.includes(expected), name);
    }
    assert.equal(await page.locator('.agent-showcase').count(), 0);
    await page.locator('[data-view="groups"]:visible').click();
    await page.locator('#groupsPanel:not(.hidden)').waitFor();
    await page.locator('#groupStudentsEmail').fill('students@nu.ac.th');
    await page.locator('#groupConfigForm [type="submit"]').click();
    assert.equal(await page.locator('#groupStudentsEmail').inputValue(), 'students@nu.ac.th');
    await openPanel();
    await panel.locator('[data-presenter-reset]').click();
    await page.waitForFunction(() => document.querySelector('#workspaceTitle')?.textContent.includes('ธันวา พิพัฒน์'));
    assert.ok((await panel.locator('a[download]').getAttribute('href')).endsWith('.pdf'));
    await selectRole('advisor@example.com');
    await page.waitForFunction(() => document.querySelector('#workspaceTitle')?.textContent.includes('ดร. กานต์ธิดา สุขสกุล'));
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
    await page.waitForFunction(() => document.querySelector('#workspaceTitle')?.textContent.includes('พิมพ์ชนก ศิริวัฒน์'));
    await page.waitForTimeout(600);
    assert.match(await page.locator('#overviewPanel').innerText(), /อนุมัติ|ส่งแล้ว/);
    const resetUrl = new URL(url);
    resetUrl.searchParams.set('reset', '1');
    resetUrl.searchParams.set('role', 'advisor@example.com');
    resetUrl.searchParams.set('view', 'review');
    await page.goto(resetUrl.href);
    await page.locator('#reviewPanel:not(.hidden)').waitFor();
    assert.ok(await page.locator('[data-review-action="ขอแก้ไข"]:visible').count() > 0);
    assert.equal(new URL(page.url()).searchParams.has('reset'), false);
    await selectRole('00000002');
    assert.match(await page.locator('#overviewPanel').innerText(), /ส่งแล้ว/);
    const cardUrl = new URL(url);
    cardUrl.searchParams.set('role', 'advisor@example.com');
    cardUrl.searchParams.set('view', 'review');
    cardUrl.searchParams.set('scenario', 'submission');
    await page.goto(cardUrl.href);
    await page.locator('#reviewPanel:not(.hidden)').waitFor();
    assert.ok(await page.locator('[data-review-action="อนุมัติ"]:visible').count() > 0, 'submission email must open an actionable review');
    cardUrl.searchParams.set('role', '00000001');
    cardUrl.searchParams.set('view', 'submit');
    cardUrl.searchParams.set('scenario', 'revision');
    await page.goto(cardUrl.href);
    await page.locator('#submitPanel:not(.hidden)').waitFor();
    assert.match(await page.locator('#submitPanel').innerText(), /ส่งฉบับแก้ไข/);
    cardUrl.searchParams.set('view', 'history');
    cardUrl.searchParams.set('scenario', 'approval');
    await page.goto(cardUrl.href);
    await page.locator('#historyPanel:not(.hidden)').waitFor();
    assert.match(await page.locator('#historyPanel').innerText(), /อนุมัติ/);
    cardUrl.searchParams.delete('scenario');
    await page.goto(cardUrl.href);
    await page.locator('#historyPanel:not(.hidden)').waitFor();
    assert.match(await page.locator('#historyPanel').innerText(), /อนุมัติ/, 'older approval email links must show the approved result');
    console.log('Presenter role switching, revision, resubmission, approval and reset passed');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
