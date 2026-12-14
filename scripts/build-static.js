const fs = require('fs');
const path = require('path');

const root = process.cwd();
const source = path.join(root, 'outputs', 'student-work-submission-new');
const target = path.join(root, 'dist');
const files = [
  'index.html',
  'student.html',
  'advisor.html',
  'admin.html',
  'style.css',
  'logo-banner-scius.png',
  'logo-scius-original.png',
  'logo-nu-original.png',
  'app.js',
  'config.js'
];

fs.rmSync(target, { recursive: true, force: true });
fs.mkdirSync(target, { recursive: true });

for (const file of files) {
  const from = path.join(source, file);
  const to = path.join(target, file);
  if (path.extname(file) === '.png') {
    fs.copyFileSync(from, to);
    continue;
  }
  let content = fs.readFileSync(from, 'utf8');

  if (file === 'config.js' && process.env.PROJECTFLOW_APPS_SCRIPT_URL) {
    content = content
      .replace("APPS_SCRIPT_URL: '',", "APPS_SCRIPT_URL: '" + process.env.PROJECTFLOW_APPS_SCRIPT_URL + "',")
      .replace('DEMO_MODE: true', 'DEMO_MODE: false');
  }

  fs.writeFileSync(to, content, 'utf8');
}

const demoText = 'BT /F1 22 Tf 55 735 Td (iTsis Sample Project File) Tj /F1 12 Tf 0 -35 Td (Demonstration data only - not a real student submission.) Tj ET';
const pdfObjects = [
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  `<< /Length ${Buffer.byteLength(demoText)} >>\nstream\n${demoText}\nendstream`
];
let demoPdf = '%PDF-1.4\n';
const offsets = [0];
pdfObjects.forEach((object, index) => {
  offsets.push(Buffer.byteLength(demoPdf));
  demoPdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
});
const xrefOffset = Buffer.byteLength(demoPdf);
demoPdf += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
offsets.slice(1).forEach(offset => { demoPdf += `${String(offset).padStart(10, '0')} 00000 n \n`; });
demoPdf += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
fs.writeFileSync(path.join(target, 'demo-project.pdf'), demoPdf, 'ascii');

console.log('Built ProjectFlow submission site into dist');
