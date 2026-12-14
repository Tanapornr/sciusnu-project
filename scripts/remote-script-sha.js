const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

async function main() {
  const root = path.join(__dirname, '..');
  const scriptId = JSON.parse(fs.readFileSync(path.join(root, 'outputs/student-work-submission-new/.clasp.json'), 'utf8')).scriptId;
  const credentials = JSON.parse(fs.readFileSync(path.join(process.env.USERPROFILE || process.env.HOME, '.clasprc.json'), 'utf8')).tokens.default;
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: credentials.client_id, client_secret: credentials.client_secret, refresh_token: credentials.refresh_token, grant_type: 'refresh_token' })
  });
  const token = await response.json();
  if (!response.ok) throw new Error(token.error || `Token refresh ${response.status}`);
  const contentResponse = await fetch(`https://script.googleapis.com/v1/projects/${scriptId}/content`, { headers: { Authorization: `Bearer ${token.access_token}` } });
  const content = await contentResponse.json();
  if (!contentResponse.ok) throw new Error(content.error?.message || `Content ${contentResponse.status}`);
  const code = content.files.find(file => file.name === 'Code');
  if (!code) throw new Error('Remote Code.gs missing');
  console.log(crypto.createHash('sha256').update(code.source).digest('hex'));
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
