const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.join(__dirname, '..');
const sourcePath = path.join(root, 'outputs/student-work-submission-new/Code.gs');
const scriptId = JSON.parse(fs.readFileSync(path.join(root, 'outputs/student-work-submission-new/.clasp.json'), 'utf8')).scriptId;
const deploymentId = 'AKfycbyUMyiw5f-pQZo4GLjDVaFwDUy_mJC-Xkq5Tho3fKnGoog5yOtGsV9b5B8UiOLmieceXw';
const sha = value => crypto.createHash('sha256').update(value).digest('hex');

async function main() {
  const tokenPath = path.join(process.env.USERPROFILE || process.env.HOME, '.clasprc.json');
  const credentials = JSON.parse(fs.readFileSync(tokenPath, 'utf8')).tokens.default;
  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: credentials.client_id,
      client_secret: credentials.client_secret,
      refresh_token: credentials.refresh_token,
      grant_type: 'refresh_token'
    })
  });
  const token = await tokenResponse.json();
  if (!tokenResponse.ok) throw new Error(`Google token refresh failed: ${token.error || tokenResponse.status}`);
  const base = `https://script.googleapis.com/v1/projects/${scriptId}`;
  async function request(relative, options = {}) {
    const response = await fetch(base + relative, {
      ...options,
      headers: { Authorization: `Bearer ${token.access_token}`, 'Content-Type': 'application/json', ...options.headers }
    });
    const body = await response.json();
    if (!response.ok) throw new Error(`${relative}: ${body.error?.message || response.status}`);
    return body;
  }

  const content = await request('/content');
  const code = content.files.find(file => file.name === 'Code');
  if (!code) throw new Error('Remote Code.gs was not found');
  const expectedRemoteSha = process.env.EXPECTED_REMOTE_SHA;
  if (!expectedRemoteSha || sha(code.source) !== expectedRemoteSha) {
    throw new Error('Remote source changed or EXPECTED_REMOTE_SHA is missing; inspect the diff before deploying');
  }
  const localSource = fs.readFileSync(sourcePath, 'utf8');
  code.source = localSource;
  await request('/content', { method: 'PUT', body: JSON.stringify({ files: content.files }) });
  const updated = await request('/content');
  if (sha(updated.files.find(file => file.name === 'Code').source) !== sha(localSource)) throw new Error('HEAD source verification failed');
  const version = await request('/versions', { method: 'POST', body: JSON.stringify({ description: 'Advisor navigation and account settings' }) });
  const deployment = await request(`/deployments/${deploymentId}`, {
    method: 'PUT',
    body: JSON.stringify({ deploymentConfig: {
      scriptId,
      versionNumber: version.versionNumber,
      manifestFileName: 'appsscript',
      description: 'iTsis production API'
    } })
  });
  if (deployment.deploymentConfig?.versionNumber !== version.versionNumber) throw new Error('Production deployment version verification failed');
  console.log(`Apps Script production deployment updated to version ${version.versionNumber}`);
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
