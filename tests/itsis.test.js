const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const code = fs.readFileSync(path.join(__dirname, '../outputs/student-work-submission-new/Code.gs'), 'utf8');
const context = {
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => '' }) },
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
    formatDate: (date, zone) => {
      const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
      const value = Object.fromEntries(parts.map(part => [part.type, part.value]));
      return `${value.year}-${value.month}-${value.day}`;
    }
  },
  MailApp: { sendEmail: () => {} },
  CalendarApp: { getDefaultCalendar: () => ({ createEvent: () => ({ getId: () => 'event-1' }) }) },
  console
};
vm.createContext(context);
vm.runInContext(code, context);
context.sign_ = () => 'test-signature';
assert.equal(context.readToken_(context.createToken_({ userId: 'ดร.ภาณุพงศ์ ช้างต่อ' })).userId, 'ดร.ภาณุพงศ์ ช้างต่อ');

const projects = [
  { projectId: 'SSC13-CH-01', title: 'ทดลอง', studentIds: '111,222', advisorId: 'teacher-a', coAdvisorId: 'teacher-b', status: 'กำลังดำเนินการ' },
  { projectId: 'SSC13-SE-02', title: 'อีกโครงงาน', studentIds: '333,444', advisorId: 'teacher-b', coAdvisorId: 'teacher-a', status: 'กำลังดำเนินการ' }
];
const teacherA = { userId: 'teacher-a', role: 'advisor' };
const teacherB = { userId: 'teacher-b', role: 'co_advisor' };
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
    { userId: '111', studentId: '111', name: 'นิสิตหนึ่ง', email: 'one@nu.ac.th', active: 'TRUE' },
    { userId: '222', studentId: '222', name: 'นิสิตสอง', email: '', active: 'TRUE' },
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
context.MailApp.sendEmail = (email, subject) => emails.push({ email, subject });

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
context.validatePdfPayload_ = () => {};
context.storeSubmissionFile_ = () => ({ url: 'https://drive.google.com/file/test', name: 'test.pdf', id: 'file-1' });
context.markProjectProgressFromSubmission_ = () => {};
context.updateRowById_ = () => {};
context.notifyReviewers_ = () => {};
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
}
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
context.requireUser_ = () => ({ role: 'student', userId: '111' });
assert.throws(() => context.route_({ action: 'createRequest', token: 'ignored', payload: {} }), /ไม่พบคำสั่ง/);
console.log('iTsis role, submission and deadline checks passed');
