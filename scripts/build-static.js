const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = process.cwd();
const source = path.join(root, 'outputs', 'student-work-submission-new');
const target = path.join(root, 'dist');
const files = [
  'index.html',
  'student.html',
  'advisor.html',
  'admin.html',
  'demo-guide.html',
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

let emailPreview = '';
const emailContext = {
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => '' }) },
  MailApp: { sendEmail: message => { emailPreview = message.htmlBody; } }
};
vm.createContext(emailContext);
vm.runInContext(fs.readFileSync(path.join(source, 'Code.gs'), 'utf8'), emailContext);
emailContext.sendProjectEmail_('friend@example.com', 'ตัวอย่างอีเมล', 'ตัวอย่างข้อความ', {
  badge: 'ส่งงานแล้ว', title: 'เพื่อนร่วมกลุ่มส่งงานแล้ว', greeting: 'เรียน พิมพ์ชนก ศิริวัฒน์',
  description: 'ธันวา พิพัฒน์ ส่งไฟล์เรียบร้อยแล้ว เปิดดูไฟล์และติดตามผลการตรวจได้ในระบบ',
  project: { projectId: 'PF-001', title: 'ระบบแจ้งเตือนคุณภาพน้ำด้วย IoT' },
  details: [['งานที่ส่ง', 'รายงานความก้าวหน้า'], ['ผู้ส่ง', 'ธันวา พิพัฒน์'], ['สถานะ', 'ส่งแล้ว รอ ดร. กานต์ธิดา สุขสกุล ตรวจ']],
  action: 'ดูงานของกลุ่ม'
});
fs.writeFileSync(path.join(target, 'email-preview.html'), emailPreview, 'utf8');
for (const days of [7, 3]) {
  emailContext.sendProjectEmail_('student@example.com', 'ตัวอย่างอีเมลเตือนกำหนดส่ง', 'ตัวอย่างข้อความ', {
    badge: `ก่อนกำหนด ${days} วัน`, title: 'ใกล้ถึงกำหนดส่งงาน', greeting: 'เรียน ธันวา พิพัฒน์',
    description: 'ระบบช่วยเตือนกำหนดส่งของโครงงานที่ยังไม่ได้รับการอนุมัติ',
    project: { projectId: 'PF-001', title: 'ระบบแจ้งเตือนคุณภาพน้ำด้วย IoT' },
    details: [['งานที่ต้องส่ง', 'รายงานความก้าวหน้า'], ['กำหนดส่ง', '26 ธ.ค. 2569 23:59 น.'], ['สถานะ', 'รอการส่งหรืออนุมัติ']],
    action: 'ดูรายละเอียดโครงงาน'
  });
  fs.writeFileSync(path.join(target, `email-preview-deadline-${days}.html`), emailPreview, 'utf8');
}
for (const [file, role, name, action] of [
  ['email-preview-main-advisor.html', 'อาจารย์ที่ปรึกษาหลัก', 'ดร. กานต์ธิดา สุขสกุล', 'เปิดงานที่รอตรวจ'],
  ['email-preview-co-advisor.html', 'อาจารย์ที่ปรึกษาร่วม', 'รศ. ดร. วรเมธ ธีรพงศ์', 'ดูไฟล์และประวัติ'],
  ['email-preview-school-advisor.html', 'อาจารย์ที่ปรึกษาโรงเรียน', 'อาจารย์ มาลินี สุขใจ', 'ดูไฟล์และประวัติ']
]) {
  emailContext.sendProjectEmail_('advisor@example.com', 'ตัวอย่างอีเมล', 'ตัวอย่างข้อความ', {
    badge: 'งานใหม่', title: 'มีงานใหม่รอตรวจ', greeting: 'เรียน ' + name,
    description: role === 'อาจารย์ที่ปรึกษาหลัก'
      ? 'นักเรียนส่งไฟล์แล้ว กรุณาเปิดระบบเพื่อตรวจงานและบันทึกผล'
      : 'นักเรียนส่งไฟล์แล้ว คุณสามารถเปิดดูไฟล์และประวัติการส่งแก้ไขได้',
    project: { projectId: 'PF-001', title: 'ระบบแจ้งเตือนคุณภาพน้ำด้วย IoT' },
    details: [['งานที่ส่ง', 'รายงานความก้าวหน้า'], ['ผู้ส่ง', 'ธันวา พิพัฒน์'], ['บทบาท', role], ['หมายเหตุ', '-']],
    action
  });
  fs.writeFileSync(path.join(target, file), emailPreview, 'utf8');
}
emailContext.sendProjectEmail_('student@example.com', 'ตัวอย่างอีเมลส่งกลับให้แก้ไข', 'ตัวอย่างข้อความ', {
  tone: 'revision',
  badge: 'ส่งกลับให้แก้ไข', title: 'อาจารย์ส่งงานกลับให้แก้ไข', greeting: 'เรียน ธันวา พิพัฒน์ และ พิมพ์ชนก ศิริวัฒน์',
  description: 'ดร. กานต์ธิดา สุขสกุล ตรวจงานแล้วและขอให้แก้ไขก่อนส่งใหม่',
  project: { projectId: 'PF-001', title: 'ระบบแจ้งเตือนคุณภาพน้ำด้วย IoT' },
  details: [['งานที่ส่ง', 'รายงานความก้าวหน้า'], ['อาจารย์ที่ปรึกษาหลัก', 'ดร. กานต์ธิดา สุขสกุล'], ['ผลการตรวจ', 'ส่งกลับให้แก้ไข']],
  callout: 'กรุณาเพิ่มสรุปผลการทดลองและตรวจคำอธิบายรูปก่อนส่งฉบับแก้ไข',
  action: 'ดูคำแนะนำและส่งฉบับแก้ไข'
});
fs.writeFileSync(path.join(target, 'email-preview-revision.html'), emailPreview, 'utf8');
for (const [file, approved, teacher] of [
  ['email-preview-approval.html', true, false],
  ['email-preview-teacher-revision.html', false, true],
  ['email-preview-teacher-approval.html', true, true]
]) {
  emailContext.sendProjectEmail_('sample@example.com', 'ตัวอย่างอีเมลผลตรวจ', 'ตัวอย่างข้อความ', {
    tone: approved ? 'approved' : 'revision',
    badge: approved ? 'อนุมัติแล้ว' : 'ส่งกลับให้แก้ไข',
    title: teacher ? (approved ? 'งานโครงงานได้รับการอนุมัติ' : 'งานโครงงานถูกส่งกลับให้แก้ไข') : 'อาจารย์อนุมัติงานแล้ว',
    greeting: teacher ? 'เรียน รศ. ดร. วรเมธ ธีรพงศ์' : 'เรียน ธันวา พิพัฒน์ และ พิมพ์ชนก ศิริวัฒน์',
    description: teacher ? 'ดร. กานต์ธิดา สุขสกุล ตรวจงานของนักเรียนแล้ว เปิดระบบเพื่อดูผลและประวัติการส่งงาน' : 'ดร. กานต์ธิดา สุขสกุล ตรวจและอนุมัติงานแล้ว',
    project: { projectId: 'PF-001', title: 'ระบบแจ้งเตือนคุณภาพน้ำด้วย IoT' },
    details: teacher
      ? [['งานที่ส่ง', 'รายงานความก้าวหน้า'], ['ผู้ตรวจ', 'ดร. กานต์ธิดา สุขสกุล'], ['ผลการตรวจ', approved ? 'อนุมัติแล้ว' : 'ส่งกลับให้แก้ไข']]
      : [['งานที่ส่ง', 'รายงานความก้าวหน้า'], ['อาจารย์ที่ปรึกษาหลัก', 'ดร. กานต์ธิดา สุขสกุล'], ['ผลการตรวจ', 'อนุมัติแล้ว']],
    callout: approved ? 'ผ่านการตรวจแล้ว' : 'กรุณาเพิ่มสรุปผลการทดลองและตรวจคำอธิบายรูปก่อนส่งฉบับแก้ไข',
    action: teacher ? 'ดูผลการตรวจและประวัติ' : 'ดูผลการตรวจ'
  });
  fs.writeFileSync(path.join(target, file), emailPreview, 'utf8');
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
