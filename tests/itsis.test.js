const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const code = fs.readFileSync(path.join(__dirname, '../outputs/student-work-submission-new/Code.gs'), 'utf8');
const context = {
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => '', setProperty: () => {}, deleteProperty: () => {}, getProperties: () => ({}) }) },
  Utilities: {
    Charset: { UTF_8: 'UTF-8' },
    getUuid: () => 'test-id',
    base64EncodeWebSafe: (value, charset) => {
      assert.equal(charset, 'UTF-8');
      return Buffer.from(value, 'utf8').toString('base64url');
    },
    base64DecodeWebSafe: value => Buffer.from(value, 'base64url'),
    newBlob: bytes => ({ getDataAsString: charset => {
      assert.equal(charset, 'UTF-8');
      return Buffer.from(bytes).toString('utf8');
    } }),
    formatDate: (date, zone, pattern) => {
      const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
      const value = Object.fromEntries(parts.map(part => [part.type, part.value]));
      return pattern === 'yyyy' ? value.year : `${value.year}-${value.month}-${value.day}`;
    }
  },
  MailApp: { sendEmail: () => {} },
  Session: { getEffectiveUser: () => ({ getEmail: () => 'sciusnu@nu.ac.th' }) },
  CalendarApp: { getDefaultCalendar: () => ({ createEvent: () => ({ getId: () => 'event-1' }) }) },
  console
};
vm.createContext(context);
vm.runInContext(code, context);
const realAppendRow = context.appendRow_;
const realStoreSubmissionFile = context.storeSubmissionFile_;
context.sign_ = () => 'test-signature';
assert.equal(context.readToken_(context.createToken_({ userId: 'ดร.ภาณุพงศ์ ช้างต่อ' })).userId, 'ดร.ภาณุพงศ์ ช้างต่อ');

const projects = [
  { projectId: 'SSC13-CH-01', title: 'ทดลอง', studentIds: '111,222', advisorId: 'teacher-a', coAdvisorId: 'teacher-b', status: 'กำลังดำเนินการ' },
  { projectId: 'SSC13-SE-02', title: 'อีกโครงงาน', studentIds: '333,444', advisorId: 'teacher-b', coAdvisorId: 'teacher-a', status: 'กำลังดำเนินการ' }
];
const teacherA = { userId: 'teacher-a', role: 'advisor' };
const teacherB = { userId: 'teacher-b', role: 'co_advisor' };
assert.equal(context.submissionYearFolderName_(new Date('2026-12-14T03:00:00Z')), 'ปี 69');
assert.equal(context.submissionYearFolderName_(new Date('2027-01-01T00:00:00Z')), 'ปี 70');
assert.equal(context.filterProjectsForUser_(projects, teacherA).length, 2);
assert.equal(context.canReviewSubmission_(teacherA, projects[0]), true);
assert.equal(context.canReviewSubmission_(teacherA, projects[1]), false);
assert.equal(context.canReviewSubmission_(teacherB, projects[0]), false);
assert.equal(context.canReviewSubmission_(teacherB, projects[1]), true);
assert.equal(context.canViewSubmissionFile_(teacherA, projects[1]), true);

const today = new Date();
const dueIn = days => new Date(today.getTime() + days * 86400000).toISOString();
const rows = {
  Projects: [projects[0]],
  Users: [
    { userId: '111', studentId: '111', name: 'นักเรียนหนึ่ง', email: 'one@nu.ac.th', active: 'TRUE' },
    { userId: '222', studentId: '222', name: 'นักเรียนสอง', email: '', active: 'TRUE' },
    { userId: 'teacher-a', name: 'อาจารย์', email: 'partial-address', active: 'TRUE' }
  ],
  ProgressSteps: [],
  ProjectProgress: [{ projectId: 'SSC13-CH-01', processId: 'progress_1', status: 'not_started', dueDate: dueIn(7) }],
  Submissions: [],
  DeadlineNotifications: []
};
context.ensureSheets_ = () => {};
context.readRows_ = definition => rows[definition.name] || [];
context.audit_ = () => {};
context.appendRow_ = (definition, row) => rows[definition.name].push(row);
const emails = [];
context.MailApp.sendEmail = (email, subject) => emails.push(typeof email === 'object'
  ? { email: email.to, subject: email.subject, body: email.body, htmlBody: email.htmlBody }
  : { email, subject });

assert.equal(context.runDeadlineNotifications().sent, 1);
assert.equal(emails[0].email, 'one@nu.ac.th');
let notificationSummary = context.notificationSummary_(rows.DeadlineNotifications, ['SSC13-CH-01']);
assert.equal(notificationSummary.people, 1);
assert.equal(notificationSummary.deliveries, 1);
assert.equal(notificationSummary.sevenDays, 1);
assert.equal(context.notificationSummary_(rows.DeadlineNotifications, ['SSC13-SE-02']).deliveries, 0);
assert.equal(context.runDeadlineNotifications().sent, 0, 'repeat scan must not resend');
rows.ProjectProgress[0].dueDate = dueIn(3);
assert.equal(context.runDeadlineNotifications().sent, 1);
notificationSummary = context.notificationSummary_(rows.DeadlineNotifications, ['SSC13-CH-01']);
assert.equal(notificationSummary.people, 1, 'repeat recipient counts once');
assert.equal(notificationSummary.deliveries, 2);
assert.equal(notificationSummary.threeDays, 1);
rows.ProjectProgress[0].status = 'approved';
assert.equal(context.runDeadlineNotifications().sent, 0);
rows.ProjectProgress[0].status = 'not_started';
rows.Projects[0].status = 'เสร็จสิ้น';
assert.equal(context.runDeadlineNotifications().sent, 0);

rows.Projects[0].status = 'กำลังดำเนินการ';
rows.ProjectProgress[0].dueDate = '';
rows.Projects[0].schoolAdvisorId = 'teacher-school';
rows.Users[2].email = 'main@nu.ac.th';
rows.Users.push(
  { userId: 'teacher-b', name: 'อาจารย์ร่วม', email: 'co@nu.ac.th', active: 'TRUE' },
  { userId: 'teacher-school', name: 'อาจารย์โรงเรียน', email: 'school@nu.ac.th', active: 'TRUE' }
);
emails.length = 0;
context.notifyReviewers_(projects[0], { submissionId: 'sample-review', stageId: 'progress_1', title: 'ทดลอง', workType: 'รายงานความก้าวหน้า', studentNames: 'นักเรียนหนึ่ง', fileUrl: 'https://drive.google.com/example' });
assert.deepEqual(emails.map(item => item.email).sort(), ['co@nu.ac.th', 'main@nu.ac.th', 'school@nu.ac.th']);
assert.match(emails.find(item => item.email === 'main@nu.ac.th').htmlBody, /เรียน อาจารย์/);
assert.doesNotMatch(emails.find(item => item.email === 'main@nu.ac.th').htmlBody, /สิทธิ์|สถานะ/);
assert.match(emails.find(item => item.email === 'co@nu.ac.th').htmlBody, /ดูประวัติ|ดูไฟล์และประวัติ/);
const viewers = [];
context.grantSubmissionViewers_({ addViewer: email => viewers.push(email) }, projects[0]);
assert.deepEqual(viewers.sort(), ['co@nu.ac.th', 'main@nu.ac.th', 'one@nu.ac.th', 'school@nu.ac.th']);
context.validatePdfPayload_ = () => {};
context.storeSubmissionFile_ = () => ({ url: 'https://drive.google.com/file/test', name: 'test.pdf', id: 'file-1' });
context.markProjectProgressFromSubmission_ = () => {};
context.updateRowById_ = () => {};
context.notifyReviewers_ = () => {};
emails.length = 0;
assert.throws(() => context.updateProfile_(teacherA, { email: 'bad-address', phone: '055123456' }), /อีเมล/);
assert.throws(() => context.updateProfile_(teacherA, { email: 'teacher@nu.ac.th', phone: 'bad-phone' }), /เบอร์โทร/);
let savedProfile;
context.updateRowById_ = (sheet, key, id, values) => { savedProfile = { sheet, key, id, values }; };
context.findUser_ = id => ({ userId: id, role: 'advisor', name: 'อาจารย์', ...savedProfile.values });
assert.equal(context.updateProfile_(teacherA, { email: 'teacher@nu.ac.th', phone: '055123456' }).user.email, 'teacher@nu.ac.th');
assert.equal(savedProfile.id, 'teacher-a');
context.updateRowById_ = () => {};
for (const studentId of ['111', '222']) {
  rows.Submissions = [];
  const result = context.submitWork_({ role: 'student', studentId, userId: studentId, name: studentId }, {
    projectId: projects[0].projectId, workType: 'รายงานความก้าวหน้า', fileData: 'pdf'
  });
  assert.equal(result.stageId, 'progress_1');
  assert.equal(rows.Submissions[0].studentId, studentId);
  assert.equal(result.teammateEmailsSent, studentId === '222' ? 1 : 0);
}
assert.equal(emails.length, 1, 'only the teammate with an email receives a submission notice');
assert.equal(emails[0].email, 'one@nu.ac.th');
assert.match(emails[0].subject, /เพื่อนร่วมกลุ่มส่งงานแล้ว/);
assert.match(emails[0].htmlBody, /ระบบติดตามโครงงาน โครงการ วมว/);
assert.match(emails[0].htmlBody, /เปิดระบบ|ดูงานของกลุ่ม/);
assert.match(emails[0].htmlBody, /งานที่ส่ง/);
assert.match(emails[0].htmlBody, /รอ อาจารย์ ตรวจ/);
assert.doesNotMatch(emails[0].htmlBody, /ดูสถานะเดียวกัน/);
assert.match(emails[0].body, /ส่งงานโครงงานแล้ว/);
assert.equal(context.emailEscape_('<script>'), '&lt;script&gt;');
assert.equal(context.notificationSummary_(rows.DeadlineNotifications, ['SSC13-CH-01']).recent.some(item => item.kind === 'teammate'), true);
emails.length = 0;
assert.equal(context.notifyStudents_(projects[0], rows.Submissions[0], 'ขอแก้ไข', 'กรุณาเพิ่มสรุปผล', { name: 'อาจารย์' }), 3);
assert.equal(emails[0].email, 'one@nu.ac.th');
assert.match(emails[0].htmlBody, /อาจารย์ส่งงานกลับให้แก้ไข/);
assert.match(emails[0].htmlBody, /กรุณาเพิ่มสรุปผล/);
assert.match(emails[0].htmlBody, /ดูคำแนะนำและส่งฉบับแก้ไข/);
assert.match(emails[0].htmlBody, /background:#c62828/);
assert.match(emails[0].htmlBody, /เรียน นักเรียนหนึ่ง และ นักเรียนสอง/);
assert.deepEqual(emails.map(item => item.email).sort(), ['co@nu.ac.th', 'one@nu.ac.th', 'school@nu.ac.th']);
assert.match(emails.find(item => item.email === 'co@nu.ac.th').htmlBody, /ดูผลการตรวจและประวัติ/);
assert.doesNotMatch(emails.find(item => item.email === 'co@nu.ac.th').htmlBody, /ส่งฉบับแก้ไข/);
assert.equal(context.notificationSummary_(rows.DeadlineNotifications, ['SSC13-CH-01']).recent.some(item => item.kind === 'review_result'), true);
rows.Users[1].email = 'two@nu.ac.th';
emails.length = 0;
assert.equal(context.notifyStudents_(projects[0], rows.Submissions[0], 'ขอแก้ไข', 'แก้ไขอีกครั้ง', { name: 'อาจารย์' }), 4);
assert.deepEqual(emails.map(item => item.email).sort(), ['co@nu.ac.th', 'one@nu.ac.th', 'school@nu.ac.th', 'two@nu.ac.th']);
assert.equal(emails.find(item => item.email === 'one@nu.ac.th').htmlBody, emails.find(item => item.email === 'two@nu.ac.th').htmlBody);
emails.length = 0;
assert.equal(context.notifyStudents_(projects[0], rows.Submissions[0], 'อนุมัติ', 'ผ่านแล้ว', { name: 'อาจารย์' }), 4);
assert.match(emails.find(item => item.email === 'school@nu.ac.th').htmlBody, /งานโครงงานได้รับการอนุมัติ/);
assert.match(emails.find(item => item.email === 'one@nu.ac.th').htmlBody, /อาจารย์อนุมัติงานแล้ว/);
assert.match(emails.find(item => item.email === 'one@nu.ac.th').htmlBody, /background:#16803c/);
rows.Users[1].email = '';
assert.throws(() => context.submitWork_({ role: 'student', studentId: '999', userId: '999' }, {
  projectId: projects[0].projectId, workType: 'รายงานความก้าวหน้า', fileData: 'pdf'
}), /ไม่ได้อยู่ในโครงงาน/);
assert.throws(() => context.reviewSubmission_(teacherB, { submissionId: 'missing', status: 'อนุมัติ' }), /ไม่พบรายการ/);
assert.throws(() => context.reviewSubmission_(teacherB, { submissionId: rows.Submissions[0].submissionId, status: 'อนุมัติ' }), /ไม่มีสิทธิ์ตรวจโครงงานนี้/);
assert.throws(() => context.createProject_({ role: 'admin' }, { projectId: 'invalid', title: 'ทดสอบ' }), /SSC13-CH-01/);
let savedDeadline = null;
context.upsertRowById_ = (definition, key, value, update) => { savedDeadline = update; };
const realCalendarUpsert = context.upsertDeadlineCalendarEvent_;
context.upsertDeadlineCalendarEvent_ = () => { throw new Error('calendar authorization pending'); };
const deadline = context.updateDeadline_({ role: 'admin', userId: 'admin' }, {
  projectId: projects[0].projectId, processId: 'progress_1', dueDate: dueIn(7)
});
assert.equal(deadline.calendarCreated, false);
assert.equal(deadline.calendarInvitees, 1);
assert.equal(savedDeadline.dueDate, deadline.dueDate);
context.upsertDeadlineCalendarEvent_ = realCalendarUpsert;
let calendarOptions = null;
context.CalendarApp = { getDefaultCalendar: () => ({
  createEvent: (title, start, end, options) => {
    calendarOptions = options;
    return { getId: () => 'calendar-event-1' };
  }
}) };
assert.equal(context.upsertDeadlineCalendarEvent_(projects[0], 'progress_1', new Date(dueIn(7)), ''), 'calendar-event-1');
assert.equal(calendarOptions.guests, 'one@nu.ac.th');
assert.equal(calendarOptions.sendInvites, true);
rows.Users[1].email = 'two@nu.ac.th';
context.upsertDeadlineCalendarEvent_(projects[0], 'progress_1', new Date(dueIn(7)), '');
assert.equal(calendarOptions.guests, 'one@nu.ac.th,two@nu.ac.th', 'both students receive one invitation');
rows.Users[1].email = '';
rows.ProjectProgress[0].projectProgressId = 'SSC13-CH-01-progress_1';
rows.ProjectProgress[0].dueDate = dueIn(7);
const calendarSyncs = [];
context.upsertDeadlineCalendarEvent_ = (project, processId) => {
  calendarSyncs.push([project.projectId, processId]);
  return 'calendar-event-2';
};
context.updateRowById_ = (definition, idKey, id, values) => {
  const row = (rows[definition.name] || []).find(item => item[idKey] === id);
  if (row) Object.assign(row, values);
};
context.updateProfile_({ role: 'student', userId: '222', studentId: '222', email: '' }, { email: 'two@nu.ac.th', phone: '' });
assert.deepEqual(calendarSyncs, [['SSC13-CH-01', 'progress_1']], 'adding a student email syncs existing deadlines');
assert.equal(rows.ProjectProgress[0].calendarEventId, 'calendar-event-2');
context.upsertDeadlineCalendarEvent_ = realCalendarUpsert;
const originalUpdateDeadline = context.updateDeadline_;
const bulkTargets = [];
context.updateDeadline_ = (user, payload) => {
  bulkTargets.push(payload.projectId);
  return { calendarCreated: true, calendarInvitees: 2 };
};
const bulk = context.updateAllDeadlines_({ role: 'admin', userId: 'admin' }, { processId: 'proposal', dueDate: dueIn(7) });
assert.equal(bulk.total, 1);
assert.equal(bulk.updated, 1);
assert.equal(bulk.calendarInvitees, 2);
assert.deepEqual(bulkTargets, ['SSC13-CH-01']);
assert.throws(() => context.updateAllDeadlines_({ role: 'student' }, { processId: 'proposal', dueDate: dueIn(7) }), /ผู้ดูแลระบบ/);
context.updateDeadline_ = originalUpdateDeadline;
context.requireUser_ = () => ({ role: 'student', userId: '111' });
assert.throws(() => context.route_({ action: 'createRequest', token: 'ignored', payload: {} }), /ไม่พบคำสั่ง/);

const auditEvents = [];
context.audit_ = (actor, action, detail) => auditEvents.push({ actor, action, detail });
context.findUser_ = () => null;
assert.throws(() => context.login_({ account: 'unknown@nu.ac.th', password: 'secret123' }), /ไม่ถูกต้อง/);
assert.deepEqual(auditEvents[0], { actor: 'unknown@nu.ac.th', action: 'login_failed', detail: 'invalid_credentials' });
assert.equal(JSON.stringify(auditEvents).includes('secret123'), false, 'password must not enter the audit log');
context.logout_(teacherA);
assert.equal(auditEvents[1].action, 'logout');

const oneMinuteEvents = [];
const oneMinuteMails = [];
context.CalendarApp = { getDefaultCalendar: () => ({ createEvent: (title, start, end, options) => {
  oneMinuteEvents.push({ title, start, end, options });
  return { getId: () => 'one-minute-event' };
} }) };
context.MailApp = { getRemainingDailyQuota: () => 5, sendEmail: message => oneMinuteMails.push(message) };
assert.throws(() => context.runOneMinuteDemo_({ role: 'student', userId: '111' }), /ผู้ดูแลระบบ/);
const oneMinuteResult = context.runOneMinuteDemo_({ role: 'admin', userId: 'admin' });
assert.equal(oneMinuteResult.recipient, 'tanapornr68@nu.ac.th');
assert.equal(oneMinuteResult.emailSent, true);
assert.equal(oneMinuteResult.calendarCreated, true);
assert.equal(oneMinuteEvents[0].options.guests, 'tanapornr68@nu.ac.th');
assert.equal(oneMinuteEvents[0].options.sendInvites, true);
assert.match(oneMinuteEvents[0].title, /กำหนดส่งรายงานความก้าวหน้า/);
assert.doesNotMatch(JSON.stringify(oneMinuteEvents[0]), /meet\.google|conferenceData|hangoutLink/);
assert.equal(oneMinuteMails[0].to, 'tanapornr68@nu.ac.th');
assert.equal(oneMinuteResult.calendarAttachmentSent, true);
assert.equal(oneMinuteMails[0].attachments.length, 1);
const originalNewBlob = context.Utilities.newBlob;
let outlookCalendarFile = '';
context.Utilities.newBlob = (content, mime, name) => {
  outlookCalendarFile = content;
  assert.equal(mime, 'text/calendar');
  assert.equal(name, 'ProjectFlow-deadline.ics');
  return { name };
};
context.calendarInviteAttachment_('tanapornr68@nu.ac.th', new Date(oneMinuteResult.dueDate));
context.Utilities.newBlob = originalNewBlob;
assert.match(outlookCalendarFile, /METHOD:REQUEST/);
assert.match(outlookCalendarFile, /SUMMARY:กำหนดส่งรายงานความก้าวหน้า/);
assert.match(outlookCalendarFile, /TRANSP:TRANSPARENT/);
assert.match(outlookCalendarFile, /ATTENDEE;ROLE=REQ-PARTICIPANT;RSVP=FALSE:MAILTO:tanapornr68@nu\.ac\.th/);
assert.doesNotMatch(outlookCalendarFile, /meet\.google|Microsoft Teams/);
assert.ok(new Date(oneMinuteResult.dueDate).getTime() - Date.now() <= 60000);
assert.ok(auditEvents.some(event => event.action === 'runOneMinuteDemo'));
const staleDeadline = context.runSelectedDeadlineDemo_({ processId: 'proposal', dueDate: new Date(Date.now() - 1000).toISOString() });
assert.ok(new Date(staleDeadline.dueDate).getTime() > Date.now(), 'stale demo deadline must move to the next minute');
const selectedDeadline = context.runSelectedDeadlineDemo_({ processId: 'proposal', dueDate: dueIn(7) });
assert.equal(selectedDeadline.emailSent, true);
assert.equal(selectedDeadline.calendarCreated, true);
assert.match(oneMinuteEvents.at(-1).title, /กำหนดส่งโครงร่างโครงงาน/);
assert.match(oneMinuteMails.at(-1).subject, /กำหนดส่งโครงร่างโครงงาน/);
const demoProperties = new Map();
context.PropertiesService = { getScriptProperties: () => ({
  getProperty: key => demoProperties.get(key) || '',
  setProperty: (key, value) => demoProperties.set(key, value),
  deleteProperty: key => demoProperties.delete(key),
  getProperties: () => Object.fromEntries(demoProperties)
}) };
context.LockService = { getScriptLock: () => ({ tryLock: () => true, waitLock: () => {}, releaseLock: () => {} }) };
assert.throws(() => context.updateGroupConfig_({ role: 'student' }, { students: 'students@nu.ac.th' }), /ผู้ดูแลระบบ/);
assert.equal(context.updateGroupConfig_({ role: 'admin', userId: 'admin' }, { students: 'students@nu.ac.th' }).students, 'students@nu.ac.th');
assert.equal(context.sendGroupNotice_({ role: 'admin', userId: 'admin' }, { group: 'students', subject: 'กำหนดส่ง', message: 'กรุณาตรวจวันกำหนดส่ง' }).email, 'students@nu.ac.th');
assert.equal(oneMinuteMails.at(-1).to, 'students@nu.ac.th');
assert.equal(context.sendGroupNotice_({ role: 'admin', userId: 'admin' }, { group: 'students', subject: 'นัดหมาย', message: 'พบกัน', dueDate: dueIn(7) }).calendarCreated, true);
const originalUuid = context.Utilities.getUuid;
const originalFindUser = context.findUser_;
context.Utilities.getUuid = () => '12345678-1234-1234-1234-123456789012';
context.findUser_ = () => ({ userId: '111', email: 'one@nu.ac.th', role: 'student', active: 'TRUE' });
const emailLink = context.emailAccessLink_({ userId: '111', email: 'one@nu.ac.th', active: 'TRUE' }, 'submit');
const emailToken = decodeURIComponent(emailLink.split('#emailLink=')[1]);
assert.equal(context.exchangeEmailLink_({ token: emailToken }).view, 'submit');
assert.throws(() => context.exchangeEmailLink_({ token: emailToken }), /ถูกใช้แล้ว/);
context.Utilities.getUuid = originalUuid;
context.findUser_ = originalFindUser;
const demoMailCount = oneMinuteMails.length;
for (const kind of ['submission', 'revision', 'approval']) {
  assert.throws(() => context.route_({ action: 'sendDemoCard', payload: { kind } }), /ปิดการส่งการ์ดอีเมลอัตโนมัติ/);
}
assert.equal(oneMinuteMails.length, demoMailCount, 'demo actions must not send surprise email');

const writtenRows = [];
context.appendRow_ = realAppendRow;
context.getSheet_ = () => ({
  getLastColumn: () => 3,
  getRange: () => ({ getValues: () => [['status', 'submissionId', 'projectId']] }),
  appendRow: row => writtenRows.push(row)
});
context.appendRow_(context.SHEETS.submissions, { submissionId: 'SUB-1', projectId: 'SSC13-CH-01', status: 'ส่งแล้ว' });
assert.deepEqual(writtenRows[0], ['ส่งแล้ว', 'SUB-1', 'SSC13-CH-01'], 'existing Sheet header order must be respected');

const files = new Map();
let fileNumber = 0;
function folder(name) {
  const children = new Map();
  return {
    name,
    children,
    getFoldersByName: childName => ({ hasNext: () => children.has(childName), next: () => children.get(childName) }),
    createFolder: childName => { const child = folder(childName); children.set(childName, child); return child; },
    createFile: blob => {
      const file = {
        id: `file-${++fileNumber}`, name: blob.name, parent: null,
        getId() { return this.id; }, getName() { return this.name; }, getUrl() { return `https://drive.google.com/file/${this.id}`; },
        setDescription() {}, setName(value) { this.name = value; }, moveTo(target) { this.parent = target; }
      };
      files.set(file.id, file);
      return file;
    }
  };
}
const rootFolder = folder('Project_Submission');
context.storeSubmissionFile_ = realStoreSubmissionFile;
context.DriveApp = { getFolderById: () => rootFolder, getFileById: id => files.get(id) };
context.Utilities.base64Decode = () => Buffer.from('%PDF-1.4');
context.Utilities.newBlob = (bytes, mime, name) => ({ name });
const stored = context.storeSubmissionFile_(projects[0], {
  fileData: 'pdf', fileName: 'original.pdf', fileMimeType: 'application/pdf',
  stageId: 'progress_1', version: 2
}, teacherA);
assert.equal(stored.name, 'SSC13-CH-01.pdf');
const yearFolder = [...rootFolder.children.values()][0];
assert.equal(yearFolder.children.size, 3, 'year must have all three stage folders');
const stageFolder = yearFolder.children.get('รายงานความก้าวหน้า');
assert.equal(stageFolder.children.size, 2, 'stage must have approved and revision folders');
context.moveReviewedSubmissionFile_({ driveFileId: stored.id, projectId: projects[0].projectId, stageId: 'progress_1', createdAt: new Date().toISOString() }, 'ขอแก้ไข');
assert.equal(files.get(stored.id).parent.name, 'แก้ไขรายงานความก้าวหน้า');
console.log('iTsis role, submission, folder and audit checks passed');
