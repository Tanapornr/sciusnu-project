var SETTINGS = {
  spreadsheetId: PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID') || '14Zs2kyIE8B3DpwvX78l8_IHqtQVYdWP6AZCaS_F0XRc',
  driveFolderId: PropertiesService.getScriptProperties().getProperty('DRIVE_FOLDER_ID') || '1a2663IC5L_fkFE28AkUojDPVca8ITi8W',
  adminEmail: PropertiesService.getScriptProperties().getProperty('ADMIN_EMAIL') || 'admin@example.com',
  webUrl: PropertiesService.getScriptProperties().getProperty('WEB_URL') || 'https://sciusnu-project.vercel.app',
  prefix: 'NEW_',
  appName: 'ProjectFlow'
};

var SHEETS = {
  users: {
    name: 'Users',
    headers: ['userId', 'password', 'role', 'name', 'email', 'studentId', 'school', 'active', 'createdAt', 'updatedAt', 'mustChangePassword', 'passwordUpdatedAt', 'phone', 'photoUrl', 'photoFileId']
  },
  students: {
    name: 'Students',
    headers: ['studentId', 'userId', 'prefix', 'name', 'email', 'phone', 'school', 'classLevel', 'room', 'photoUrl', 'projectIds', 'active', 'createdAt', 'updatedAt', 'note']
  },
  projects: {
    name: 'Projects',
    headers: ['projectId', 'title', 'studentIds', 'studentNames', 'advisorId', 'coAdvisorId', 'schoolAdvisorId', 'school', 'dueDate', 'status', 'createdAt', 'updatedAt']
  },
  experts: {
    name: 'Experts',
    headers: ['expertId', 'name', 'email', 'phone', 'organization', 'expertise', 'expertRole', 'photoUrl', 'active', 'createdAt', 'updatedAt', 'note']
  },
  projectExperts: {
    name: 'ProjectExperts',
    headers: ['projectExpertId', 'projectId', 'expertId', 'expertRole', 'responsibility', 'assignedAt', 'active', 'note']
  },
  progressSteps: {
    name: 'ProgressSteps',
    headers: ['processId', 'stepOrder', 'title', 'description', 'workType', 'requiredFileType', 'defaultStatus', 'sortOrder', 'active']
  },
  projectProgress: {
    name: 'ProjectProgress',
    headers: ['projectProgressId', 'projectId', 'processId', 'status', 'percent', 'dueDate', 'startedAt', 'submittedAt', 'reviewedAt', 'completedAt', 'ownerId', 'reviewerId', 'submissionId', 'note', 'calendarEventId', 'updatedAt']
  },
  submissions: {
    name: 'Submissions',
    headers: ['submissionId', 'projectId', 'stageId', 'version', 'studentId', 'studentNames', 'title', 'workType', 'fileUrl', 'note', 'status', 'reviewerId', 'reviewerName', 'reviewerNote', 'createdAt', 'updatedAt', 'fileName', 'driveFileId']
  },
  reviewHistory: {
    name: 'ReviewHistory',
    headers: ['reviewId', 'submissionId', 'projectId', 'stageId', 'version', 'studentId', 'reviewerId', 'reviewerName', 'status', 'reviewerNote', 'reviewedAt', 'driveFileId', 'fileUrl']
  },
  deadlineNotifications: {
    name: 'DeadlineNotifications',
    headers: ['notificationId', 'projectId', 'processId', 'daysBefore', 'dueDate', 'recipients', 'sentAt']
  },
  audit: {
    name: 'AuditLog',
    headers: ['time', 'actor', 'action', 'detail']
  }
};

var DATA_OPTIONS = {
  projectStatus: ['กำลังดำเนินการ', 'ส่งงานแล้ว', 'รอตรวจ', 'อนุมัติ', 'ขอแก้ไข', 'เสร็จสิ้น'],
  progressStatus: ['not_started', 'in_progress', 'submitted', 'reviewing', 'revision', 'approved', 'completed'],
  expertRole: ['advisor', 'co_advisor', 'school_advisor', 'external_expert', 'content_expert', 'methodology_expert'],
  workType: ['รายงานความก้าวหน้า', 'ข้อเสนอโครงงาน', 'รายงานฉบับสมบูรณ์']
};

var DEFAULT_PROGRESS_STEPS = [
  { processId: 'progress_1', stepOrder: 1, title: 'รายงานความก้าวหน้า (Progress Report)', description: 'ส่งรายงานความก้าวหน้าเพื่อให้อาจารย์ตรวจ', workType: 'รายงานความก้าวหน้า', requiredFileType: 'pdf', defaultStatus: 'not_started', sortOrder: 1, active: 'TRUE' },
  { processId: 'proposal', stepOrder: 2, title: 'โครงร่าง (Proposal)', description: 'ส่งและตรวจโครงร่างโครงงาน', workType: 'ข้อเสนอโครงงาน', requiredFileType: 'pdf', defaultStatus: 'not_started', sortOrder: 2, active: 'TRUE' },
  { processId: 'final_report', stepOrder: 3, title: 'รายงานฉบับสมบูรณ์ (Final Report)', description: 'ส่งรายงานฉบับสมบูรณ์ของโครงงาน', workType: 'รายงานฉบับสมบูรณ์', requiredFileType: 'pdf', defaultStatus: 'not_started', sortOrder: 3, active: 'TRUE' }
];

var REQUIRED_STAGE_IDS = ['progress_1', 'proposal', 'final_report'];

var DATA_SCHEMA_VERSION = 'advisor-data-v3';

function doGet() {
  ensureSheets_();
  return json_({
    ok: true,
    data: {
      app: SETTINGS.appName,
      message: 'ProjectFlow Apps Script is ready',
      sheets: Object.keys(SHEETS).map(function (key) { return sheetName_(SHEETS[key].name); }),
      options: DATA_OPTIONS
    }
  });
}

function doPost(e) {
  try {
    ensureSheets_();
    var request = parseRequest_(e);
    var result = route_(request);
    return json_({ ok: true, data: result || {} });
  } catch (error) {
    return json_({ ok: false, message: error.message || String(error) });
  }
}

function route_(request) {
  var action = request.action;
  var payload = request.payload || {};

  if (action === 'login') return login_(payload);
  if (action === 'exchangeEmailLink') return exchangeEmailLink_(payload);
  if (action === 'sendDemoCard') return sendDemoCard_(payload);

  var user = requireUser_(request.token);
  if (action === 'logout') return logout_(user);
  if (action === 'changePassword') return changePassword_(user, payload);
  if (action === 'updateProfile') return updateProfile_(user, payload);
  if (action === 'updateProfilePhoto') return updateProfilePhoto_(user, payload);
  if (action === 'dashboard') return dashboard_(user);
  if (action === 'submitWork') return submitWork_(user, payload);
  if (action === 'reviewSubmission') return reviewSubmission_(user, payload);
  if (action === 'sendReminder') return sendReminder_(user, payload);
  if (action === 'updateGroupConfig') return updateGroupConfig_(user, payload);
  if (action === 'sendGroupNotice') return sendGroupNotice_(user, payload);
  if (action === 'createUser') return createUser_(user, payload);
  if (action === 'createProject') return createProject_(user, payload);
  if (action === 'updateDeadline') return updateDeadline_(user, payload);
  if (action === 'updateAllDeadlines') return updateAllDeadlines_(user, payload);
  if (action === 'installDeadlineAutomation') return installDeadlineAutomation_(user);
  if (action === 'runOneMinuteDemo') return runOneMinuteDemo_(user);
  if (action === 'scanDeadlinesNow') {
    requireAdmin_(user);
    return runDeadlineNotifications();
  }
  if (action === 'generateStudentAccounts') return generateStudentAccounts_(user);
  if (action === 'syncSourceData') return syncSourceData_(user);
  if (action === 'repairStudentPasswords') return repairStudentPasswords_(user);

  throw new Error('ไม่พบคำสั่งที่ต้องการ');
}

function login_(payload) {
  var account = String(payload.account || '').trim().toLowerCase();
  var password = String(payload.password || '');
  if (!account || !password) {
    audit_(safeAuditAccount_(account), 'login_failed', 'missing_credentials');
    throw new Error('กรุณากรอกบัญชีผู้ใช้และรหัสผ่าน');
  }

  var user = findUser_(account);
  if (!user || String(user.password || '') !== password || !isActive_(user)) {
    audit_(safeAuditAccount_(account), 'login_failed', 'invalid_credentials');
    throw new Error('บัญชีผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
  }

  audit_(user.userId, 'login', user.role);
  return {
    token: createToken_(user),
    user: safeUser_(user)
  };
}

function logout_(user) {
  audit_(user.userId, 'logout', user.role);
  return { ok: true };
}

function safeAuditAccount_(value) {
  var account = String(value || '').trim().slice(0, 120);
  return /^[=+\-@]/.test(account) ? "'" + account : (account || 'unknown');
}

function changePassword_(user, payload) {
  var currentPassword = String(payload.currentPassword || '');
  var newPassword = String(payload.newPassword || '');
  if (!currentPassword || !newPassword) throw new Error('กรุณากรอกรหัสผ่านเดิมและรหัสผ่านใหม่');
  if (String(user.password || '') !== currentPassword) throw new Error('รหัสผ่านเดิมไม่ถูกต้อง');
  if (newPassword.length < 4) throw new Error('รหัสผ่านใหม่ต้องมีอย่างน้อย 4 ตัว');
  if (newPassword === currentPassword) throw new Error('กรุณาตั้งรหัสผ่านใหม่ที่ไม่ซ้ำกับรหัสเดิม');

  var now = new Date().toISOString();
  updateRowById_(SHEETS.users, 'userId', user.userId, {
    password: newPassword,
    mustChangePassword: 'FALSE',
    updatedAt: now,
    passwordUpdatedAt: now
  });
  audit_(user.userId, 'changePassword', user.role);

  return {
    user: safeUser_(findUser_(user.userId))
  };
}

function updateProfile_(user, payload) {
  var email = String(payload.email || '').trim();
  var phone = String(payload.phone || '').trim();
  if (email && !isEmail_(email)) throw new Error('รูปแบบอีเมลไม่ถูกต้อง');
  if (phone && !/^[0-9+()\-\s]{7,20}$/.test(phone)) throw new Error('รูปแบบเบอร์โทรศัพท์ไม่ถูกต้อง');
  updateRowById_(SHEETS.users, 'userId', user.userId, {
    email: email,
    phone: phone,
    updatedAt: new Date().toISOString()
  });
  if (user.role === 'student' && email && email.toLowerCase() !== String(user.email || '').toLowerCase()) {
    syncStudentDeadlineCalendar_(user.studentId || user.userId);
  }
  audit_(user.userId, 'updateProfile', user.role);
  return { user: safeUser_(findUser_(user.userId)) };
}

function updateProfilePhoto_(user, payload) {
  if (!payload.fileData) throw new Error('กรุณาเลือกรูปภาพ');

  var mimeType = String(payload.fileMimeType || '').toLowerCase();
  var allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (allowedTypes.indexOf(mimeType) === -1) throw new Error('รองรับเฉพาะไฟล์รูป JPG, PNG หรือ WEBP');

  var storedFile = storeProfilePhoto_(user, payload);
  var now = new Date().toISOString();
  updateRowById_(SHEETS.users, 'userId', user.userId, {
    photoUrl: storedFile.url,
    photoFileId: storedFile.id,
    updatedAt: now
  });

  if (user.photoFileId && user.photoFileId !== storedFile.id) {
    try {
      DriveApp.getFileById(user.photoFileId).setTrashed(true);
    } catch (error) {
      // ไม่หยุดการทำงาน ถ้าลบรูปเก่าไม่ได้
    }
  }

  audit_(user.userId, 'updateProfilePhoto', storedFile.id);
  return {
    user: safeUser_(findUser_(user.userId))
  };
}

function dashboard_(user) {
  var users = readRows_(SHEETS.users);
  var students = readRows_(SHEETS.students);
  var experts = readRows_(SHEETS.experts);
  var projectExperts = readRows_(SHEETS.projectExperts);
  var progressSteps = readRows_(SHEETS.progressSteps);
  var projectProgress = readRows_(SHEETS.projectProgress);
  var projectContext = {
    users: users,
    students: students,
    experts: experts,
    projectExperts: projectExperts,
    progressSteps: progressSteps,
    projectProgress: projectProgress
  };
  var projects = filterProjectsForUser_(readRows_(SHEETS.projects), user).map(function (project) {
    return enrichProject_(project, projectContext);
  });
  var projectIds = projects.map(function (project) { return project.projectId; });
  var submissions = readRows_(SHEETS.submissions).filter(function (submission) {
    return user.role === 'admin' || projectIds.indexOf(submission.projectId) !== -1;
  }).map(function (submission) {
    return enrichSubmission_(submission, projects, user, users);
  });
  submissions.sort(function (a, b) {
    return new Date(b.createdAt || b.updatedAt || 0) - new Date(a.createdAt || a.updatedAt || 0);
  });
  annotateSubmissionVersions_(submissions);

  var canReview = user.role === 'advisor' || user.role === 'co_advisor';
  var reviewQueue = canReview ? submissions.filter(function (submission) {
    return submission.canReview && submission.isLatest && ['ส่งแล้ว', 'รอตรวจ'].indexOf(String(submission.status || '')) !== -1;
  }) : [];

  return {
    user: safeUser_(user),
    projects: projects,
    submissions: submissions,
    reviewQueue: reviewQueue,
    notificationSummary: notificationSummary_(readRows_(SHEETS.deadlineNotifications), projectIds),
    groupConfig: user.role === 'admin' ? getGroupConfig_() : null,
    options: DATA_OPTIONS,
    stats: {
      projects: projects.length,
      submitted: submissions.length,
      pending: reviewQueue.length,
      approved: submissions.filter(function (submission) { return submission.status === 'อนุมัติ'; }).length
    }
  };
}

function getGroupConfig_() {
  var properties = PropertiesService.getScriptProperties();
  return {
    all: properties.getProperty('GROUP_ALL_EMAIL') || '',
    students: properties.getProperty('GROUP_STUDENTS_EMAIL') || '',
    advisors: properties.getProperty('GROUP_ADVISORS_EMAIL') || ''
  };
}

function updateGroupConfig_(user, payload) {
  requireAdmin_(user);
  var properties = PropertiesService.getScriptProperties();
  [['all', 'GROUP_ALL_EMAIL'], ['students', 'GROUP_STUDENTS_EMAIL'], ['advisors', 'GROUP_ADVISORS_EMAIL']].forEach(function (item) {
    var email = String(payload[item[0]] || '').trim().toLowerCase();
    if (email && !isEmail_(email)) throw new Error('อีเมล Google Group ไม่ถูกต้อง: ' + item[0]);
    properties.setProperty(item[1], email);
  });
  audit_(user.userId, 'updateGroupConfig', JSON.stringify(getGroupConfig_()));
  return getGroupConfig_();
}

function sendGroupNotice_(user, payload) {
  requireAdmin_(user);
  var target = String(payload.group || '');
  if (['all', 'students', 'advisors'].indexOf(target) === -1) throw new Error('กรุณาเลือกกลุ่มผู้รับ');
  var email = getGroupConfig_()[target];
  if (!isEmail_(email)) throw new Error('ยังไม่ได้ตั้งค่าอีเมลของกลุ่มนี้');
  var subject = String(payload.subject || '').trim().slice(0, 120);
  var message = String(payload.message || '').trim().slice(0, 2000);
  if (!subject || !message) throw new Error('กรุณากรอกหัวข้อและข้อความ');
  var due = payload.dueDate ? new Date(payload.dueDate) : null;
  if (due && (isNaN(due.getTime()) || due.getTime() <= Date.now())) throw new Error('วันและเวลานัดหมายต้องอยู่ในอนาคต');
  if (MailApp.getRemainingDailyQuota() < 1) throw new Error('โควตาอีเมลวันนี้หมดแล้ว');
  sendProjectEmail_(email, '[' + SETTINGS.appName + '] ' + subject, message, {
    badge: 'ประกาศถึงกลุ่ม', title: subject, greeting: 'เรียน สมาชิก Google Group',
    description: message, project: { projectId: 'SCiUS NU', title: 'ระบบติดตามโครงงาน' },
    details: [['กลุ่มผู้รับ', target === 'all' ? 'ทุกคน' : target === 'students' ? 'นักเรียน' : 'อาจารย์ที่ปรึกษา']],
    action: 'เปิดระบบติดตามโครงงาน'
  });
  var calendarCreated = false;
  var calendarError = '';
  if (due) {
    try {
      CalendarApp.getDefaultCalendar().createEvent(subject, due, new Date(due.getTime() + 30 * 60000),
        { description: message, guests: email, sendInvites: true });
      calendarCreated = true;
    } catch (error) { calendarError = error.message || String(error); }
  }
  audit_(user.userId, 'sendGroupNotice', target + ' ' + email);
  return { sent: true, group: target, email: email, calendarCreated: calendarCreated, calendarError: calendarError };
}

function notificationSummary_(rows, projectIds) {
  var allowed = {};
  projectIds.forEach(function (id) { allowed[String(id)] = true; });
  var entries = rows.filter(function (row) { return allowed[String(row.projectId)] && row.sentAt; }).map(function (row) {
    var recipients = split_(row.recipients).filter(function (email) { return !!email; });
    return {
      projectId: String(row.projectId || ''),
      processId: String(row.processId || ''),
      daysBefore: Number(row.daysBefore) || 0,
      kind: String(row.notificationId || '').indexOf('submission-teammate|') === 0 ? 'teammate' : (String(row.notificationId || '').indexOf('submission-review|') === 0 ? 'review' : (String(row.notificationId || '').indexOf('review-result|') === 0 ? 'review_result' : 'deadline')),
      resultStatus: String(row.notificationId || '').indexOf('review-result|') === 0 ? String(row.notificationId).split('|')[2] || '' : '',
      sentAt: String(row.sentAt || ''),
      recipients: recipients
    };
  });
  entries.sort(function (a, b) { return new Date(b.sentAt) - new Date(a.sentAt); });
  var people = {};
  var deliveries = 0;
  var sevenDays = 0;
  var threeDays = 0;
  entries.forEach(function (entry) {
    deliveries += entry.recipients.length;
    if (entry.daysBefore === 7) sevenDays += entry.recipients.length;
    if (entry.daysBefore === 3) threeDays += entry.recipients.length;
    entry.recipients.forEach(function (email) { people[email.toLowerCase()] = true; });
  });
  return {
    people: Object.keys(people).length,
    deliveries: deliveries,
    sevenDays: sevenDays,
    threeDays: threeDays,
    recent: entries
  };
}

function submitWork_(user, payload) {
  if (user.role !== 'student') throw new Error('เฉพาะนักเรียนเท่านั้นที่ส่งงานได้');

  var project = readRows_(SHEETS.projects).filter(function (item) {
    return item.projectId === payload.projectId;
  })[0];
  if (!project) throw new Error('ไม่พบโครงงาน');

  var studentKey = String(user.studentId || user.userId || '');
  if (split_(project.studentIds).indexOf(studentKey) === -1) {
    throw new Error('บัญชีนี้ไม่ได้อยู่ในโครงงานที่เลือก');
  }

  var stageId = processIdFromWorkType_(payload.workType);
  if (!stageId || REQUIRED_STAGE_IDS.indexOf(stageId) === -1) {
    throw new Error('กรุณาเลือกระยะการส่งงานที่ถูกต้อง');
  }
  var stageState = submissionStageState_(project, readRows_(SHEETS.submissions));
  if (!stageState.current || stageState.current.processId !== stageId) {
    throw new Error('ระยะนี้ยังไม่เปิดให้ส่ง กรุณาส่งและรออนุมัติระยะปัจจุบันก่อน');
  }
  if (stageState.latest && ['ส่งแล้ว', 'รอตรวจ'].indexOf(String(stageState.latest.status || '')) !== -1) {
    throw new Error('งานระยะนี้อยู่ระหว่างรอตรวจ จึงยังส่งซ้ำไม่ได้');
  }

  if (!payload.fileData) throw new Error('กรุณาอัปโหลดไฟล์ PDF');
  validatePdfPayload_(payload);

  var now = new Date().toISOString();
  payload.title = project.title || payload.workType || 'ไฟล์โครงงาน';
  payload.stageId = stageId;
  payload.version = stageState.version + 1;
  var storedFile = storeSubmissionFile_(project, payload, user);
  var submission = {
    submissionId: 'SUB-' + Utilities.getUuid(),
    projectId: project.projectId,
    stageId: stageId,
    version: payload.version,
    studentId: studentKey,
    studentNames: user.name,
    title: payload.title,
    workType: payload.workType || 'ส่งงาน',
    fileUrl: storedFile.url,
    fileName: storedFile.name,
    driveFileId: storedFile.id,
    note: payload.note || '',
    status: 'ส่งแล้ว',
    reviewerId: '',
    reviewerName: '',
    reviewerNote: '',
    createdAt: now,
    updatedAt: now
  };

  appendRow_(SHEETS.submissions, submission);
  markProjectProgressFromSubmission_(project, submission, 'submitted', now, user);
  updateRowById_(SHEETS.projects, 'projectId', project.projectId, { status: 'ส่งงานแล้ว', updatedAt: now });
  var teammateEmailsSent = 0;
  try { notifyReviewers_(project, submission); } catch (reviewError) { audit_('system', 'reviewerEmailFailed', String(reviewError)); }
  try { teammateEmailsSent = notifyTeammates_(project, submission); } catch (teammateError) { audit_('system', 'teammateEmailFailed', String(teammateError)); }
  audit_(user.userId, 'submitWork', submission.submissionId);
  return { submissionId: submission.submissionId, stageId: stageId, version: submission.version, teammateEmailsSent: teammateEmailsSent };
}

function reviewSubmission_(user, payload) {
  if (['advisor', 'co_advisor'].indexOf(user.role) === -1) {
    throw new Error('บัญชีนี้ไม่มีสิทธิ์ตรวจงาน');
  }

  var submissions = readRows_(SHEETS.submissions);
  var submission = submissions.filter(function (item) { return item.submissionId === payload.submissionId; })[0];
  if (!submission) throw new Error('ไม่พบรายการส่งงาน');

  var project = readRows_(SHEETS.projects).filter(function (item) { return item.projectId === submission.projectId; })[0];
  if (!project) throw new Error('ไม่พบโครงงานของรายการนี้');

  if (!canReviewSubmission_(user, project)) {
    throw new Error('บัญชีนี้ไม่มีสิทธิ์ตรวจโครงงานนี้');
  }
  var latest = submissions.filter(function (item) {
    return String(item.projectId) === String(project.projectId) && submissionStageId_(item) === submissionStageId_(submission);
  }).sort(function (a, b) {
    return new Date(b.createdAt || b.updatedAt || 0) - new Date(a.createdAt || a.updatedAt || 0);
  })[0];
  if (!latest || String(latest.submissionId) !== String(submission.submissionId) || ['ส่งแล้ว', 'รอตรวจ'].indexOf(String(submission.status)) === -1) {
    throw new Error('ตรวจได้เฉพาะไฟล์ฉบับล่าสุดที่รอตรวจ');
  }
  if (['อนุมัติ', 'ขอแก้ไข'].indexOf(String(payload.status || '')) === -1) throw new Error('ผลการตรวจไม่ถูกต้อง');

  var status = payload.status === 'อนุมัติ' ? 'อนุมัติ' : 'ขอแก้ไข';
  var now = new Date().toISOString();
  moveReviewedSubmissionFile_(submission, status);
  updateRowById_(SHEETS.submissions, 'submissionId', submission.submissionId, {
    status: status,
    reviewerId: user.userId,
    reviewerName: user.name,
    reviewerNote: payload.note || '',
    updatedAt: now
  });
  appendRow_(SHEETS.reviewHistory, {
    reviewId: 'REV-' + Utilities.getUuid(),
    submissionId: submission.submissionId,
    projectId: submission.projectId,
    stageId: submissionStageId_(submission),
    version: submission.version || '',
    studentId: submission.studentId || '',
    reviewerId: user.userId,
    reviewerName: user.name || '',
    status: status,
    reviewerNote: payload.note || '',
    reviewedAt: now,
    driveFileId: submission.driveFileId || '',
    fileUrl: submission.fileUrl || ''
  });
  markProjectProgressFromReview_(project, submission, status, now, user, payload.note || '');
  updateRowById_(SHEETS.projects, 'projectId', project.projectId, {
    status: status === 'อนุมัติ' && isFinalStage_(submission) ? 'เสร็จสิ้น' : (status === 'อนุมัติ' ? 'กำลังดำเนินการ' : 'ขอแก้ไข'),
    updatedAt: now
  });

  try { notifyStudents_(project, submission, status, payload.note || '', user); } catch (emailError) { audit_('system', 'studentReviewEmailFailed', String(emailError)); }
  audit_(user.userId, 'reviewSubmission', submission.submissionId + ' ' + status);
  return { submissionId: submission.submissionId, status: status };
}

function sendReminder_(user) {
  if (user.role !== 'admin') {
    throw new Error('บัญชีนี้ไม่มีสิทธิ์ส่งแจ้งเตือน');
  }

  var projects = filterProjectsForUser_(readRows_(SHEETS.projects), user);
  var projectIds = projects.map(function (project) { return project.projectId; });
  var pending = readRows_(SHEETS.submissions).filter(function (submission) {
    return projectIds.indexOf(submission.projectId) !== -1 && ['ส่งแล้ว', 'รอตรวจ', 'ขอแก้ไข'].indexOf(submission.status) !== -1;
  });

  var count = 0;
  pending.forEach(function (submission) {
    var project = projects.filter(function (item) { return item.projectId === submission.projectId; })[0];
    count += sendStudentReminder_(project, submission);
  });

  audit_(user.userId, 'sendReminder', String(count));
  return { count: count };
}

function createUser_(user, payload) {
  requireAdmin_(user);
  var normalized = normalizeNewUser_(payload);
  if (findUser_(normalized.userId) || findUser_(normalized.email) || findUser_(normalized.studentId)) throw new Error('มีบัญชีนี้แล้ว');

  var now = new Date().toISOString();
  appendRow_(SHEETS.users, {
    userId: normalized.userId,
    password: normalized.password,
    role: normalized.role,
    name: normalized.name,
    email: normalized.email || '',
    studentId: normalized.studentId || '',
    school: normalized.school || '',
    phone: normalized.phone || '',
    active: 'TRUE',
    mustChangePassword: normalized.mustChangePassword ? 'TRUE' : 'FALSE',
    createdAt: now,
    updatedAt: now,
    passwordUpdatedAt: ''
  });
  if (normalized.role === 'student') upsertStudentProfile_(normalized, '');
  if (normalized.role === 'student' && normalized.email) syncStudentDeadlineCalendar_(normalized.studentId || normalized.userId);
  if (['advisor', 'co_advisor', 'school_advisor'].indexOf(normalized.role) !== -1) upsertExpertFromUser_(normalized);
  sendCredentialEmail_(normalized);
  audit_(user.userId, 'createUser', normalized.userId);
  return {
    userId: normalized.userId,
    credentials: {
      userId: normalized.userId,
      password: normalized.password,
      name: normalized.name,
      generated: normalized.generated,
      mustChangePassword: normalized.mustChangePassword
    }
  };
}

function createProject_(user, payload) {
  requireAdmin_(user);
  if (!payload.projectId || !payload.title) throw new Error('กรุณากรอกรหัสและชื่อโครงงาน');
  var projectId = String(payload.projectId).trim().toUpperCase();
  if (!/^SSC\d{1,2}-(CH|SE|FD|MMA)-\d{2,3}$/.test(projectId)) {
    throw new Error('รหัสโครงงานต้องเป็นรูปแบบ SSC13-CH-01 (รุ่น-สาขา-ลำดับ)');
  }
  var projects = readRows_(SHEETS.projects);
  if (projects.some(function (project) { return String(project.projectId).toUpperCase() === projectId; })) {
    throw new Error('มีรหัสโครงงานนี้แล้ว');
  }

  var now = new Date().toISOString();
  appendRow_(SHEETS.projects, {
    projectId: projectId,
    title: payload.title,
    studentIds: payload.studentIds || '',
    studentNames: payload.studentNames || '',
    advisorId: payload.advisorId || '',
    coAdvisorId: payload.coAdvisorId || '',
    schoolAdvisorId: payload.schoolAdvisorId || '',
    school: payload.school || '',
    dueDate: payload.dueDate || '',
    status: 'กำลังดำเนินการ',
    createdAt: now,
    updatedAt: now
  });
  ensureProjectExpertLinks_();
  ensureProjectProgressRows_();
  audit_(user.userId, 'createProject', projectId);
  return { projectId: projectId };
}

function updateDeadline_(user, payload) {
  requireAdmin_(user);
  var projectId = String(payload.projectId || '').trim();
  var processId = String(payload.processId || '').trim();
  var dueDate = String(payload.dueDate || '').trim();
  if (!projectId || REQUIRED_STAGE_IDS.indexOf(processId) === -1 || !dueDate) {
    throw new Error('กรุณาเลือกโครงงาน ระยะงาน และวันเวลาที่กำหนดส่ง');
  }
  var due = new Date(dueDate);
  if (isNaN(due.getTime())) throw new Error('วันเวลาที่กำหนดส่งไม่ถูกต้อง');
  var projects = readRows_(SHEETS.projects);
  var project = projects.filter(function (item) { return String(item.projectId) === projectId; })[0];
  if (!project) throw new Error('ไม่พบโครงงาน');

  var progressId = projectId + '-' + processId;
  var existing = readRows_(SHEETS.projectProgress).filter(function (item) {
    return String(item.projectProgressId) === progressId;
  })[0] || {};
  var now = new Date().toISOString();
  upsertRowById_(SHEETS.projectProgress, 'projectProgressId', progressId, {
    projectProgressId: progressId,
    projectId: projectId,
    processId: processId,
    status: existing.status || 'not_started',
    percent: existing.percent || 0,
    dueDate: due.toISOString(),
    calendarEventId: existing.calendarEventId || '',
    updatedAt: now
  });
  if (processId === 'final_report') {
    updateRowById_(SHEETS.projects, 'projectId', projectId, { dueDate: due.toISOString(), updatedAt: now });
  }
  var calendarEventId = existing.calendarEventId || '';
  var calendarCreated = false;
  var calendarError = '';
  var calendarInvitees = studentCalendarRecipients_(project, readRows_(SHEETS.users)).length;
  try {
    calendarEventId = upsertDeadlineCalendarEvent_(project, processId, due, calendarEventId);
    updateRowById_(SHEETS.projectProgress, 'projectProgressId', progressId, { calendarEventId: calendarEventId });
    calendarCreated = true;
  } catch (error) {
    calendarError = error.message || String(error);
  }
  audit_(user.userId, 'updateDeadline', projectId + ' ' + processId + ' ' + due.toISOString());
  return { projectId: projectId, processId: processId, dueDate: due.toISOString(), calendarEventId: calendarEventId, calendarCreated: calendarCreated, calendarInvitees: calendarInvitees, calendarError: calendarError };
}

function updateAllDeadlines_(user, payload) {
  requireAdmin_(user);
  var processId = String(payload.processId || '').trim();
  var dueDate = String(payload.dueDate || '').trim();
  if (REQUIRED_STAGE_IDS.indexOf(processId) === -1 || !dueDate || isNaN(new Date(dueDate).getTime())) {
    throw new Error('กรุณาเลือกระยะงานและวันเวลาที่ถูกต้อง');
  }
  var projects = readRows_(SHEETS.projects).filter(function (item) { return !!item.projectId; });
  if (!projects.length) throw new Error('ยังไม่มีโครงงานให้กำหนดวันส่ง');
  var results = { total: projects.length, updated: 0, calendarCreated: 0, calendarInvitees: 0, failures: [] };
  projects.forEach(function (project) {
    try {
      var result = updateDeadline_(user, { projectId: project.projectId, processId: processId, dueDate: dueDate });
      results.updated += 1;
      if (result.calendarCreated) {
        results.calendarCreated += 1;
        results.calendarInvitees += result.calendarInvitees || 0;
      } else {
        results.failures.push({ projectId: project.projectId, reason: result.calendarError || 'สร้างกิจกรรม Calendar ไม่สำเร็จ' });
      }
    } catch (error) {
      results.failures.push({ projectId: project.projectId, reason: error.message || String(error) });
    }
  });
  audit_(user.userId, 'updateAllDeadlines', processId + ' ' + dueDate + ' ' + results.updated + '/' + results.total);
  return results;
}

function installDeadlineAutomation_(user) {
  requireAdmin_(user);
  var handler = 'runDeadlineNotifications';
  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    if (trigger.getHandlerFunction() === handler) ScriptApp.deleteTrigger(trigger);
  });
  ScriptApp.newTrigger(handler).timeBased().everyDays(1).atHour(8).create();
  audit_(user.userId, 'installDeadlineAutomation', 'daily 08:00 Asia/Bangkok');
  return { installed: true, schedule: 'ทุกวันประมาณ 08:00 น.' };
}

function authorizeCalendarAccess() {
  var calendar = CalendarApp.getDefaultCalendar();
  if (!calendar) throw new Error('ไม่พบ Google Calendar หลักของบัญชีที่เผยแพร่ระบบ');
  return 'อนุญาต Google Calendar แล้ว: ' + calendar.getName();
}

function runOneMinuteDemo_(user) {
  requireAdmin_(user);
  var recipient = 'tanapornr68@nu.ac.th';
  var due = new Date(Date.now() + 60000);
  var result = { recipient: recipient, dueDate: due.toISOString(), emailSent: false, calendarCreated: false, calendarInviteSent: false, calendarAttachmentSent: false, errors: [] };
  var calendar;
  try {
    calendar = CalendarApp.getDefaultCalendar();
    if (!calendar) throw new Error('ไม่พบ Google Calendar ของบัญชีที่ติดตั้งระบบ');
    var event = calendar.createEvent(
      'กำหนดส่งรายงานความก้าวหน้า — สาธิตใน 1 นาที',
      due,
      new Date(due.getTime() + 15 * 60000),
      { description: 'กำหนดส่งรายงานความก้าวหน้าโครงงาน (สาธิต)\nกรุณาส่งไฟล์รายงานในระบบ ProjectFlow ก่อนเวลาที่กำหนด\nไม่มีการเปลี่ยนกำหนดส่งจริงของโครงงาน', guests: recipient, sendInvites: true }
    );
    result.calendarCreated = !!event;
    result.calendarInviteSent = !!event;
    result.calendarEventId = event.getId();
  } catch (error) {
    result.errors.push('Calendar: ' + (error.message || String(error)));
  }
  try {
    if (MailApp.getRemainingDailyQuota() < 1) throw new Error('โควตาอีเมลวันนี้หมดแล้ว');
    sendProjectEmail_(
      recipient,
      '[ProjectFlow] สาธิตแจ้งเตือนกำหนดส่งใน 1 นาที',
      'กำหนดส่งตัวอย่าง: ' + formatThaiDateTime_(due) + '\nอีเมลนี้ใช้สาธิตระบบ ไม่มีการเปลี่ยนกำหนดส่งจริง',
      { badge: 'สาธิต 1 นาที', title: 'ใกล้ถึงกำหนดส่งงาน', greeting: 'เรียน ผู้เข้าร่วมสาธิต',
        description: 'ระบบส่งข้อความสาธิตเพื่อแสดงการแจ้งเตือนกำหนดส่งภายใน 1 นาที',
        project: { projectId: 'DEMO', title: 'ตัวอย่างการแจ้งเตือนโครงงาน' },
        details: [['งานที่ต้องส่ง', 'รายงานความก้าวหน้า'], ['กำหนดส่ง', formatThaiDateTime_(due)]],
        action: 'เปิดระบบติดตามโครงงาน',
        attachments: [calendarInviteAttachment_(recipient, due)] }
    );
    result.emailSent = true;
    result.calendarAttachmentSent = true;
  } catch (error) {
    result.errors.push('อีเมล: ' + (error.message || String(error)));
  }
  audit_(user.userId, 'runOneMinuteDemo', recipient + ' ' + due.toISOString() + ' email=' + result.emailSent + ' calendar=' + result.calendarCreated);
  return result;
}

function runSelectedDeadlineDemo_(payload) {
  var processId = String(payload.processId || '').trim();
  var due = new Date(payload.dueDate);
  if (REQUIRED_STAGE_IDS.indexOf(processId) === -1 || isNaN(due.getTime())) throw new Error('กรุณาเลือกรายการงานและวันเวลาที่ถูกต้อง');
  if (due.getTime() <= Date.now()) due = new Date(Date.now() + 60000);
  var recipient = 'tanapornr68@nu.ac.th';
  var stageTitle = { progress_1: 'รายงานความก้าวหน้า', proposal: 'โครงร่างโครงงาน', final_report: 'รายงานฉบับสมบูรณ์' }[processId];
  var eventTitle = 'กำหนดส่ง' + stageTitle + ' (สาธิต)';
  var description = 'ส่ง' + stageTitle + ' ในระบบ ProjectFlow ก่อนเวลาที่กำหนด\nกิจกรรมนี้ใช้สาธิตและไม่เปลี่ยนกำหนดส่งของโครงงานจริง';
  var result = { recipient: recipient, processId: processId, dueDate: due.toISOString(), emailSent: false, calendarCreated: false, calendarInviteSent: false, calendarAttachmentSent: false, errors: [] };
  var event;
  try {
    var calendar = CalendarApp.getDefaultCalendar();
    if (!calendar) throw new Error('ไม่พบ Google Calendar ของบัญชีที่ติดตั้งระบบ');
    event = calendar.createEvent(eventTitle, due, new Date(due.getTime() + 15 * 60000),
      { description: description, guests: recipient, sendInvites: true });
    result.calendarCreated = !!event;
    result.calendarInviteSent = !!event;
    result.calendarEventId = event.getId();
  } catch (error) {
    result.errors.push('Google Calendar: ' + (error.message || String(error)));
  }
  try {
    if (MailApp.getRemainingDailyQuota() < 1) throw new Error('โควตาอีเมลวันนี้หมดแล้ว');
    var card = { badge: 'กำหนดส่งงาน', title: 'กำหนดส่ง' + stageTitle,
      greeting: 'เรียน ผู้เข้าร่วมสาธิต',
      description: 'ระบบบันทึกกำหนดส่งแล้ว กรุณาส่งงานก่อนเวลาที่กำหนด',
      project: { projectId: 'DEMO', title: 'การสาธิตระบบติดตามโครงงาน' },
      details: [['งานที่ต้องส่ง', stageTitle], ['กำหนดส่ง', formatThaiDateTime_(due)]],
      action: 'เปิดระบบติดตามโครงงาน',
      attachments: [calendarInviteAttachment_(recipient, due, stageTitle, event ? event.getId() : '')] };
    sendProjectEmail_(recipient, '[ProjectFlow] กำหนดส่ง' + stageTitle + ' — ' + formatThaiDateTime_(due), description, card);
    result.emailSent = true;
    result.calendarAttachmentSent = true;
  } catch (error) {
    result.errors.push('อีเมล: ' + (error.message || String(error)));
  }
  audit_('demo_presenter', 'runSelectedDeadlineDemo', processId + ' ' + due.toISOString() + ' email=' + result.emailSent + ' calendar=' + result.calendarCreated);
  return result;
}

function calendarInviteAttachment_(recipient, due, stageTitle, eventId) {
  function stamp(value) { return Utilities.formatDate(value, 'UTC', "yyyyMMdd'T'HHmmss'Z'"); }
  var title = String(stageTitle || 'รายงานความก้าวหน้า');
  var uid = String(eventId || 'projectflow-demo-' + due.getTime() + '@sciusnu.nu.ac.th');
  var organizer = PropertiesService.getScriptProperties().getProperty('CALENDAR_ORGANIZER_EMAIL') || 'tanapornro@nu.ac.th';
  var content = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ProjectFlow//SCiUS NU//TH', 'CALSCALE:GREGORIAN', 'METHOD:REQUEST',
    'BEGIN:VEVENT', 'UID:' + uid,
    'DTSTAMP:' + stamp(new Date()), 'DTSTART:' + stamp(due), 'DTEND:' + stamp(new Date(due.getTime() + 15 * 60000)),
    'SUMMARY:กำหนดส่ง' + title + ' (สาธิต)',
    'DESCRIPTION:กรุณาส่ง' + title + 'ในระบบ ProjectFlow ก่อนเวลาที่กำหนด',
    'ORGANIZER:MAILTO:' + organizer,
    'ATTENDEE;ROLE=REQ-PARTICIPANT;RSVP=FALSE:MAILTO:' + recipient,
    'TRANSP:TRANSPARENT', 'X-MICROSOFT-CDO-BUSYSTATUS:FREE',
    'STATUS:CONFIRMED', 'END:VEVENT', 'END:VCALENDAR'
  ].join('\r\n') + '\r\n';
  return Utilities.newBlob(content, 'text/calendar', 'ProjectFlow-deadline.ics');
}

function sendDemoCard_(payload) {
  var kind = String(payload.kind || '');
  if (['submission', 'revision', 'approval'].indexOf(kind) !== -1) throw new Error('ปิดการส่งการ์ดอีเมลอัตโนมัติจากการกดส่งหรือตรวจงานในโหมดสาธิตแล้ว');
  if (['one_minute', 'deadline'].indexOf(kind) === -1) throw new Error('ประเภทการ์ดสาธิตไม่ถูกต้อง');
  var recipient = 'tanapornr68@nu.ac.th';
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) throw new Error('กำลังส่งการ์ดสาธิต กรุณารอสักครู่');
  try {
    var properties = PropertiesService.getScriptProperties();
    var day = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyyMMdd');
    var countKey = 'DEMO_EMAIL_COUNT_' + day;
    var lastKey = 'DEMO_EMAIL_LAST_' + kind;
    var deadlineKey = kind === 'deadline' ? 'DEMO_DEADLINE_' + sign_(String(payload.processId || '') + '|' + String(payload.dueDate || '')) : '';
    if (deadlineKey) {
      var previous = properties.getProperty(deadlineKey);
      if (previous) {
        var repeated = JSON.parse(previous);
        repeated.alreadySent = true;
        return repeated;
      }
    }
    var count = Number(properties.getProperty(countKey) || 0);
    if (count >= 100) throw new Error('ส่งการ์ดสาธิตครบ 100 ครั้งสำหรับวันนี้แล้ว');
    if (Date.now() - Number(properties.getProperty(lastKey) || 0) < 10000) throw new Error('เพิ่งส่งการ์ดชนิดนี้ กรุณารอ 10 วินาที');
    var result;
    if (kind === 'deadline') {
      result = runSelectedDeadlineDemo_(payload);
      if (!result.emailSent && !result.calendarCreated) throw new Error(result.errors.join(' · ') || 'สาธิตไม่สำเร็จ');
    } else if (kind === 'one_minute') {
      result = runOneMinuteDemo_({ role: 'admin', userId: 'demo_presenter' });
      if (!result.emailSent && !result.calendarCreated) throw new Error(result.errors.join(' · ') || 'สาธิตไม่สำเร็จ');
    } else {
      if (MailApp.getRemainingDailyQuota() < 1) throw new Error('โควตาอีเมลวันนี้หมดแล้ว');
      var project = { projectId: 'PF-001', title: 'ระบบแจ้งเตือนคุณภาพน้ำด้วย IoT' };
      var note = String(payload.note || '').trim().slice(0, 500);
      var cards = {
        submission: { badge: 'ส่งงานแล้ว', title: 'นักเรียนส่งงานใหม่', greeting: 'เรียน ดร. กานต์ธิดา สุขสกุล',
          description: 'ธันวา พิพัฒน์ ส่งรายงานความก้าวหน้าแล้ว กรุณาเปิดไฟล์และบันทึกผลการตรวจ',
          details: [['งานที่ส่ง', 'รายงานความก้าวหน้า'], ['ผู้ส่ง', 'ธันวา พิพัฒน์']], action: 'เปิดงานที่รอตรวจ' },
        revision: { tone: 'revision', badge: 'ส่งกลับให้แก้ไข', title: 'อาจารย์ส่งงานกลับให้แก้ไข',
          greeting: 'เรียน ธันวา พิพัฒน์ และ พิมพ์ชนก ศิริวัฒน์',
          description: 'ดร. กานต์ธิดา สุขสกุล ตรวจงานแล้วและขอให้แก้ไขก่อนส่งใหม่',
          details: [['งานที่ส่ง', 'รายงานความก้าวหน้า'], ['ผลการตรวจ', 'ส่งกลับให้แก้ไข']],
          callout: note || 'กรุณาปรับปรุงรายงานตามข้อเสนอแนะของอาจารย์', action: 'ดูคำแนะนำและส่งฉบับแก้ไข' },
        approval: { tone: 'approved', badge: 'อนุมัติแล้ว', title: 'งานผ่านการอนุมัติ',
          greeting: 'เรียน ธันวา พิพัฒน์ และ พิมพ์ชนก ศิริวัฒน์',
          description: 'ดร. กานต์ธิดา สุขสกุล อนุมัติรายงานความก้าวหน้าแล้ว',
          details: [['งานที่ส่ง', 'รายงานความก้าวหน้า'], ['ผลการตรวจ', 'อนุมัติแล้ว']], action: 'ดูผลการตรวจ' }
      };
      var card = cards[kind];
      card.project = project;
      var demoUrl = String(SETTINGS.webUrl || 'https://sciusnu-project.vercel.app').replace(/\/$/, '') + '/?demo=1&presenter=1&role=';
      card.actionUrl = kind === 'submission'
        ? demoUrl + 'advisor%40example.com&view=review&scenario=submission'
        : demoUrl + '00000001&view=' + (kind === 'revision' ? 'submit' : 'history') + '&scenario=' + kind;
      sendProjectEmail_(recipient, '[ProjectFlow] การ์ดสาธิต — ' + card.title, card.description + (note ? '\n' + note : ''), card);
      result = { recipient: recipient, emailSent: true, kind: kind };
      audit_('demo_presenter', 'sendDemoCard', kind + ' ' + recipient);
    }
    properties.setProperty(countKey, String(count + 1));
    properties.setProperty(lastKey, String(Date.now()));
    if (deadlineKey && result.emailSent && result.calendarCreated) properties.setProperty(deadlineKey, JSON.stringify(result));
    return result;
  } finally {
    lock.releaseLock();
  }
}

function generateStudentAccounts_(user) {
  requireAdmin_(user);
  var projects = readRows_(SHEETS.projects);
  var credentials = [];

  projects.forEach(function (project) {
    var ids = split_(project.studentIds);
    var names = split_(project.studentNames);
    ids.forEach(function (studentId, index) {
      if (findUser_(studentId)) return;
      var now = new Date().toISOString();
      var password = generateStudentPassword_();
      var student = {
        userId: studentId,
        password: password,
        role: 'student',
        name: names[index] || studentId,
        email: '',
        studentId: studentId,
        school: project.school || '',
        phone: '',
        active: 'TRUE',
        mustChangePassword: 'TRUE',
        createdAt: now,
        updatedAt: now,
        passwordUpdatedAt: ''
      };
      appendRow_(SHEETS.users, student);
      upsertStudentProfile_(student, project.projectId);
      credentials.push({
        userId: student.userId,
        password: password,
        name: student.name,
        generated: true,
        mustChangePassword: true
      });
    });
  });

  audit_(user.userId, 'generateStudentAccounts', String(credentials.length));
  return { credentials: credentials };
}

function syncSourceData_(user) {
  requireAdmin_(user);
  return syncSourceDataFromSheet1_();
}

function repairStudentPasswords_(user) {
  requireAdmin_(user);
  return repairStudentPasswordDisplay_();
}

function syncSourceDataManual_() {
  ensureSheets_();
  return syncSourceDataFromSheet1_();
}

function syncSourceDataManual() {
  return syncSourceDataManual_();
}

function syncSourceDataFromSheet1_() {
  var spreadsheet = SpreadsheetApp.openById(SETTINGS.spreadsheetId);
  var source = spreadsheet.getSheetByName('sheet1');
  if (!source) throw new Error('ไม่พบแท็บ sheet1');

  var values = source.getDataRange().getValues();
  if (values.length <= 1) throw new Error('sheet1 ยังไม่มีข้อมูลนำเข้า');
  var sourceHeaders = values[0].map(function (value) { return clean_(value).toLowerCase(); });

  ensureSheets_();
  var now = new Date().toISOString();
  var users = readRows_(SHEETS.users);
  var existingUsers = {};
  users.forEach(function (item) {
    [item.userId, item.email, item.studentId].forEach(function (value) {
      if (value) existingUsers[String(value).trim().toLowerCase()] = true;
    });
  });

  var projects = readRows_(SHEETS.projects);
  var existingProjects = {};
  projects.forEach(function (project) {
    if (project.projectId) existingProjects[String(project.projectId).trim()] = true;
  });

  var groupedProjects = {};
  var staff = {};
  var createdStudents = 0;
  var createdStaff = 0;

  values.slice(1).forEach(function (row) {
    var studentEmail = clean_(row[0]);
    var studentId = clean_(row[1]);
    var firstName = clean_(row[2]);
    var lastName = clean_(row[3]);
    var major = clean_(row[4]);
    var studentPhone = phoneFromSourceRow_(row, sourceHeaders);
    var projectId = clean_(row[5]);
    var advisorEmail = clean_(row[8]);
    var advisorName = clean_(row[9]);
    var advisorOrg = clean_(row[10]) || clean_(row[11]);
    var coAdvisorEmail = clean_(row[12]);
    var coAdvisorName = clean_(row[13]);
    var coAdvisorOrg = clean_(row[14]);
    var schoolAdvisorEmail = clean_(row[15]);
    var schoolAdvisorName = clean_(row[16]);
    var title = clean_(row[17]);
    if (!studentId || !projectId) return;

    var studentName = [firstName, lastName].filter(Boolean).join(' ') || studentId;
    if (!existingUsers[String(studentId).toLowerCase()]) {
      var studentPassword = generateStudentPassword_();
      var studentAccount = {
        userId: studentId,
        password: studentPassword,
        role: 'student',
        name: studentName,
        email: studentEmail,
        studentId: studentId,
        school: major,
        phone: studentPhone,
        active: 'TRUE',
        createdAt: now,
        updatedAt: now,
        mustChangePassword: 'TRUE',
        passwordUpdatedAt: ''
      };
      appendRow_(SHEETS.users, studentAccount);
      sendCredentialEmail_(studentAccount);
      existingUsers[String(studentId).toLowerCase()] = true;
      if (studentEmail) existingUsers[String(studentEmail).toLowerCase()] = true;
      createdStudents += 1;
    }
    upsertStudentProfile_({
      userId: studentId,
      role: 'student',
      name: studentName,
      email: studentEmail,
      studentId: studentId,
      school: major,
      phone: studentPhone,
      active: 'TRUE',
      createdAt: now,
      updatedAt: now
    }, projectId);

    var advisorId = collectStaff_(staff, existingUsers, 'advisor', advisorName, advisorEmail, advisorOrg, projectId);
    var coAdvisorId = collectStaff_(staff, existingUsers, 'co_advisor', coAdvisorName, coAdvisorEmail, coAdvisorOrg, projectId);
    var schoolAdvisorId = collectStaff_(staff, existingUsers, 'school_advisor', schoolAdvisorName, schoolAdvisorEmail, '', projectId);

    if (!groupedProjects[projectId]) {
      groupedProjects[projectId] = {
        projectId: projectId,
        title: title || projectId,
        studentIds: [],
        studentNames: [],
        advisorId: advisorId,
        coAdvisorId: coAdvisorId,
        schoolAdvisorId: schoolAdvisorId,
        school: major,
        dueDate: '',
        status: 'กำลังดำเนินการ',
        createdAt: now,
        updatedAt: now
      };
    }
    groupedProjects[projectId].studentIds.push(studentId);
    groupedProjects[projectId].studentNames.push(studentName);
    groupedProjects[projectId].advisorId = groupedProjects[projectId].advisorId || advisorId;
    groupedProjects[projectId].coAdvisorId = groupedProjects[projectId].coAdvisorId || coAdvisorId;
    groupedProjects[projectId].schoolAdvisorId = groupedProjects[projectId].schoolAdvisorId || schoolAdvisorId;
  });

  Object.keys(staff).forEach(function (key) {
    var item = staff[key];
    if (existingUsers[String(item.userId).toLowerCase()]) return;
    var staffPassword = generatePassword_();
    var staffAccount = {
      userId: item.userId,
      password: staffPassword,
      role: item.role,
      name: item.name,
      email: item.email,
      studentId: '',
      school: item.school,
      phone: '',
      active: 'TRUE',
      createdAt: now,
      updatedAt: now,
      mustChangePassword: item.email ? 'FALSE' : 'TRUE',
      passwordUpdatedAt: ''
    };
    appendRow_(SHEETS.users, staffAccount);
    sendCredentialEmail_(staffAccount);
    upsertExpertFromUser_({
      userId: item.userId,
      role: item.role,
      name: item.name,
      email: item.email,
      school: item.school,
      phone: '',
      active: 'TRUE',
      createdAt: now,
      updatedAt: now
    });
    existingUsers[String(item.userId).toLowerCase()] = true;
    if (item.email) existingUsers[String(item.email).toLowerCase()] = true;
    createdStaff += 1;
  });

  var createdProjects = 0;
  Object.keys(groupedProjects).forEach(function (projectId) {
    if (existingProjects[projectId]) return;
    var project = groupedProjects[projectId];
    project.studentIds = unique_(project.studentIds).join(', ');
    project.studentNames = unique_(project.studentNames).join(', ');
    appendRow_(SHEETS.projects, project);
    ensureProjectExpertLinks_();
    ensureProjectProgressRows_();
    existingProjects[projectId] = true;
    createdProjects += 1;
  });

  var missingEmailRows = Object.keys(staff).map(function (key) { return staff[key]; }).filter(function (item) {
    return !item.email;
  });
  writeMissingAdvisorEmails_(spreadsheet, missingEmailRows);
  audit_('system', 'syncSourceData', 'students=' + createdStudents + ', staff=' + createdStaff + ', projects=' + createdProjects);

  return {
    createdStudents: createdStudents,
    createdStaff: createdStaff,
    createdProjects: createdProjects,
    missingAdvisorEmails: missingEmailRows.length
  };
}

function normalizeNewUser_(payload) {
  var role = payload.role || 'student';
  var password = payload.password || (role === 'student' ? generateStudentPassword_() : generatePassword_());
  var generated = !payload.password;
  var email = String(payload.email || '').trim();
  var studentId = String(payload.studentId || '').trim();
  var phone = String(payload.phone || '').trim();
  var mustChangePassword = role === 'student';

  if (!payload.name) throw new Error('กรุณากรอกชื่อ-สกุล');

  if (role === 'student') {
    var studentUser = studentId || String(payload.userId || '').trim();
    if (!studentUser) throw new Error('นักเรียนต้องมีรหัสนักเรียน');
    return {
      userId: studentUser,
      password: password,
      role: role,
      name: payload.name,
      email: email,
      studentId: studentUser,
      school: payload.school || '',
      phone: phone,
      generated: generated,
      mustChangePassword: mustChangePassword
    };
  }

  var staffUser = email || String(payload.userId || '').trim();
  if (!staffUser) throw new Error('admin/อาจารย์ต้องใช้อีเมลเป็น USER');
  return {
    userId: staffUser,
    password: password,
    role: role,
    name: payload.name,
    email: staffUser,
    studentId: '',
    school: payload.school || '',
    phone: phone,
    generated: generated,
    mustChangePassword: false
  };
}

function storeSubmissionFile_(project, payload, user) {
  validatePdfPayload_(payload);
  var stageFolder = submissionStageFolder_(payload.stageId || processIdFromWorkType_(payload.workType), new Date());
  var bytes = Utilities.base64Decode(payload.fileData);
  var safeName = sanitizeFileName_(project.projectId) + '.pdf';
  var blob = Utilities.newBlob(bytes, 'application/pdf', safeName);
  var file = stageFolder.createFile(blob);
  file.setDescription('Project ' + project.projectId + ' | version ' + payload.version + ' | uploaded by ' + user.userId + ' via ' + SETTINGS.appName);
  grantSubmissionViewers_(file, project);
  return {
    id: file.getId(),
    name: file.getName(),
    url: file.getUrl()
  };
}

function grantSubmissionViewers_(file, project) {
  var studentIds = split_(project.studentIds);
  var advisorIds = [project.advisorId, project.coAdvisorId, project.schoolAdvisorId].filter(Boolean);
  var seen = {};
  readRows_(SHEETS.users).forEach(function (person) {
    var key = String(person.studentId || person.userId || '');
    var included = studentIds.indexOf(key) !== -1 || advisorIds.some(function (id) { return accountMatches_(person, id); });
    var email = String(person.email || '').toLowerCase();
    if (!included || !isActive_(person) || !isEmail_(email) || seen[email]) return;
    seen[email] = true;
    try { file.addViewer(email); } catch (error) { audit_('system', 'fileViewerFailed', project.projectId + ' | ' + email + ' | ' + String(error)); }
  });
}

var SUBMISSION_FOLDERS = {
  progress_1: { stage: 'รายงานความก้าวหน้า', approved: 'อนุมัติรายงานความก้าวหน้า', revision: 'แก้ไขรายงานความก้าวหน้า' },
  proposal: { stage: 'โครงร่างโครงงาน', approved: 'อนุมัติโครงร่างโครงงาน', revision: 'แก้ไขโครงร่างโครงงาน' },
  final_report: { stage: 'ส่งรายงานฉบับสมบูรณ์', approved: 'อนุมัติรายงานฉบับสมบูรณ์', revision: 'แก้ไขรายงานฉบับสมบูรณ์' }
};

function submissionYearFolderName_(date) {
  var year = Number(Utilities.formatDate(date, 'Asia/Bangkok', 'yyyy')) + 543;
  return 'ปี ' + String(year % 100).padStart(2, '0');
}

function submissionStageFolder_(stageId, date) {
  var names = SUBMISSION_FOLDERS[stageId];
  if (!names) throw new Error('ไม่พบระยะงานสำหรับจัดเก็บไฟล์');
  var root = DriveApp.getFolderById(SETTINGS.driveFolderId);
  var yearFolder = getOrCreateSubmissionYearFolder_(root, submissionYearFolderName_(date));
  var stageFolder = getOrCreateFolder_(yearFolder, names.stage);
  getOrCreateFolder_(stageFolder, names.approved);
  getOrCreateFolder_(stageFolder, names.revision);
  return stageFolder;
}

function getOrCreateSubmissionYearFolder_(root, name) {
  var existing = root.getFoldersByName(name);
  if (existing.hasNext()) return existing.next();
  var yearFolder = root.createFolder(name);
  Object.keys(SUBMISSION_FOLDERS).forEach(function (stageId) {
    var names = SUBMISSION_FOLDERS[stageId];
    var stageFolder = yearFolder.createFolder(names.stage);
    stageFolder.createFolder(names.approved);
    stageFolder.createFolder(names.revision);
  });
  return yearFolder;
}

function setupSubmissionFoldersManual() {
  var root = DriveApp.getFolderById(SETTINGS.driveFolderId);
  ['ปี 69', 'ปี 70', 'ปี 71'].forEach(function (yearName) {
    var yearFolder = getOrCreateSubmissionYearFolder_(root, yearName);
    Object.keys(SUBMISSION_FOLDERS).forEach(function (stageId) {
      var names = SUBMISSION_FOLDERS[stageId];
      var stageFolder = getOrCreateFolder_(yearFolder, names.stage);
      getOrCreateFolder_(stageFolder, names.approved);
      getOrCreateFolder_(stageFolder, names.revision);
    });
  });
  return 'Project_Submission: ปี 69, ปี 70, ปี 71 พร้อม 3 ระยะและ 2 สถานะต่อระยะ';
}

function moveReviewedSubmissionFile_(submission, status) {
  if (!submission.driveFileId) return;
  var stageId = submissionStageId_(submission);
  var stageFolder = submissionStageFolder_(stageId, new Date(submission.createdAt || Date.now()));
  var names = SUBMISSION_FOLDERS[stageId];
  var target = getOrCreateFolder_(stageFolder, status === 'อนุมัติ' ? names.approved : names.revision);
  var file = DriveApp.getFileById(submission.driveFileId);
  file.moveTo(target);
  file.setName(sanitizeFileName_(submission.projectId) + '.pdf');
}

function storeProfilePhoto_(user, payload) {
  var root = DriveApp.getFolderById(SETTINGS.driveFolderId);
  var profileFolder = getOrCreateFolder_(root, '_profile_photos');
  var bytes = Utilities.base64Decode(payload.fileData);
  if (bytes.length > 4 * 1024 * 1024) throw new Error('รูปภาพต้องมีขนาดไม่เกิน 4 MB');

  var extension = profilePhotoExtension_(payload.fileMimeType);
  var owner = user.studentId || user.userId || 'student';
  var safeName = sanitizeFileName_('profile-' + owner + '-' + Date.now()) + extension;
  var blob = Utilities.newBlob(bytes, payload.fileMimeType, safeName);
  var file = profileFolder.createFile(blob);
  file.setDescription('Profile photo of ' + user.name + ' in ' + SETTINGS.appName);
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (error) {
    // ถ้าองค์กรปิดการแชร์สาธารณะ ระบบยังเก็บรูปไว้ใน Drive ได้
  }
  return {
    id: file.getId(),
    name: file.getName(),
    url: 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w320'
  };
}

function profilePhotoExtension_(mimeType) {
  var type = String(mimeType || '').toLowerCase();
  if (type === 'image/png') return '.png';
  if (type === 'image/webp') return '.webp';
  return '.jpg';
}

function validatePdfPayload_(payload) {
  var fileName = String(payload.fileName || '').toLowerCase();
  var mimeType = String(payload.fileMimeType || '').toLowerCase();
  if (!payload.fileData || (mimeType !== 'application/pdf' && !/\.pdf$/i.test(fileName))) {
    throw new Error('อัปโหลดได้เฉพาะไฟล์ PDF เท่านั้น');
  }
}

function getOrCreateFolder_(parent, name) {
  var folders = parent.getFoldersByName(name);
  if (folders.hasNext()) return folders.next();
  return parent.createFolder(name);
}

function sanitizeFileName_(value) {
  return String(value || 'file').replace(/[\\/:*?"<>|#%{}~&]/g, '-').slice(0, 160);
}

function sendCredentialEmail_(user) {
  if (!isEmail_(user.email)) return;
  var body = [
    'เรียน ' + user.name,
    '',
    'บัญชีของคุณถูกสร้างในระบบ ' + SETTINGS.appName,
    'USER: ' + user.userId,
    'PASSWORD: ' + user.password,
    ''
  ];
  if (user.mustChangePassword) {
    body.push('เมื่อเข้าสู่ระบบครั้งแรก กรุณาเปลี่ยนรหัสผ่านใหม่ก่อนเริ่มใช้งาน');
    body.push('');
  }
  body.push('กรุณาเก็บรหัสผ่านนี้ไว้เป็นความลับ');
  MailApp.sendEmail(
    user.email,
    '[' + SETTINGS.appName + '] ข้อมูลเข้าสู่ระบบ',
    body.join('\n')
  );
}

function emailEscape_(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function sendProjectEmail_(to, subject, body, card) {
  var esc = emailEscape_;
  var project = card.project || {};
  var tone = card.tone === 'approved' ? { ink: '#166534', soft: '#e8f6ec', pale: '#f5fbf6', border: '#b9e2c5', button: '#16803c' }
    : card.tone === 'revision' ? { ink: '#b42318', soft: '#feeceb', pale: '#fff7f6', border: '#f3c5c2', button: '#c62828' }
    : { ink: '#b84811', soft: '#fff0e5', pale: '#fff9f5', border: '#f0e3da', button: '#e95d16' };
  var rows = (card.details || []).map(function (detail) {
    return '<tr><td style="padding:10px 12px;border-bottom:1px solid #e8eaed;color:#697386;width:34%;vertical-align:top">' + esc(detail[0]) + '</td>' +
      '<td style="padding:10px 12px;border-bottom:1px solid #e8eaed;color:#242933;font-weight:700;vertical-align:top">' + esc(detail[1] || '-') + '</td></tr>';
  }).join('');
  var url = String(SETTINGS.webUrl || 'https://sciusnu-project.vercel.app').replace(/\/$/, '') + '/';
  var sciusLogoUrl = url + 'logo-scius-original.png';
  var nuLogoUrl = url + 'logo-nu-original.png';
  var html = '<!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>' +
    '<body style="margin:0;padding:24px 10px;background:#edf0f4;font-family:Arial,Tahoma,sans-serif;color:#242933">' +
    '<div style="max-width:440px;margin:0 auto;background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 12px 32px rgba(25,31,42,.12)">' +
    '<div style="padding:28px 24px;text-align:center;background:#22272e;color:#fff">' +
    '<div style="display:inline-block;padding:7px 12px;border-radius:38px;background:#fff;white-space:nowrap">' +
    '<img src="' + esc(sciusLogoUrl) + '" alt="ตรา วมว." width="54" height="54" style="display:inline-block;width:54px;height:54px;object-fit:contain;vertical-align:middle;margin-right:12px">' +
    '<img src="' + esc(nuLogoUrl) + '" alt="ตรามหาวิทยาลัยนเรศวร" width="54" height="54" style="display:inline-block;width:54px;height:54px;object-fit:contain;vertical-align:middle"></div>' +
    '<h1 style="font-size:19px;margin:16px 0 5px">ระบบติดตามโครงงาน โครงการ วมว.</h1>' +
    '<p style="font-size:12px;color:#cbd0d7;margin:0">ศูนย์มหาวิทยาลัยนเรศวร</p></div>' +
    '<div style="padding:25px 22px 30px;text-align:center">' +
    '<span style="display:inline-block;padding:5px 12px;border-radius:14px;background:' + tone.soft + ';color:' + tone.ink + ';font-size:12px;font-weight:700">' + esc(card.badge) + '</span>' +
    '<h2 style="margin:14px 0 5px;font-size:22px;color:#242933">' + esc(card.title) + '</h2>' +
    '<p style="font-size:14px;margin:0 0 7px;color:#444d5b">' + esc(card.greeting) + '</p>' +
    '<p style="font-size:13px;line-height:1.7;margin:0 0 20px;color:#697386">' + esc(card.description) + '</p>' +
    '<div style="padding:18px 12px;border:1px solid ' + tone.border + ';border-radius:14px;background:' + tone.pale + '">' +
    '<small style="display:block;color:#87909d">รหัสโครงงาน</small>' +
    '<strong style="display:block;margin:3px 0 5px;font-size:22px;color:' + tone.ink + '">' + esc(project.projectId || '-') + '</strong>' +
    '<span style="font-size:14px;color:#3f4651">' + esc(project.title || '') + '</span></div>' +
    '<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:18px 0 20px;background:#f8f9fa;border-radius:12px;text-align:left;font-size:13px">' + rows + '</table>' +
    (card.callout ? '<div style="margin:0 0 20px;padding:14px 16px;border-left:4px solid ' + tone.button + ';border-radius:8px;background:' + tone.pale + ';text-align:left"><strong style="display:block;margin-bottom:6px;color:' + tone.ink + ';font-size:13px">ข้อเสนอแนะจากอาจารย์</strong><span style="color:#364152;font-size:14px;line-height:1.7">' + esc(card.callout) + '</span></div>' : '') +
    '<a href="' + esc(card.actionUrl || url) + '" style="display:block;padding:13px 18px;border-radius:10px;background:' + tone.button + ';color:#fff;font-size:14px;font-weight:700;text-decoration:none">' + esc(card.action || 'เปิดระบบ') + '</a>' +
    '<p style="margin:17px 0 0;font-size:11px;line-height:1.5;color:#9299a5">หากปุ่มเปิดไม่ได้ กรุณาเข้าเว็บไซต์ ' + esc(url) + '<br>อีเมลนี้ส่งโดยระบบอัตโนมัติ</p></div></div></body></html>';
  var message = { to: to, subject: subject, body: body, htmlBody: html };
  if (card.attachments && card.attachments.length) message.attachments = card.attachments;
  MailApp.sendEmail(message);
}

function notifyReviewers_(project, submission) {
  var users = readRows_(SHEETS.users);
  var reviewerIds = [project.advisorId, project.coAdvisorId, project.schoolAdvisorId].filter(Boolean);
  var seen = {};
  var recipients = users.filter(function (user) {
    var matches = reviewerIds.some(function (id) { return accountMatches_(user, id); });
    var key = String(user.email || '').toLowerCase();
    if (!matches || !isActive_(user) || !isEmail_(user.email) || seen[key]) return false;
    seen[key] = true;
    return true;
  });
  var subject = '[' + SETTINGS.appName + '] มีงานใหม่รอตรวจ: ' + submission.title;
  var body = [
    'เรียนอาจารย์',
    '',
    'นักเรียนส่งงานใหม่ในโครงงาน: ' + project.title,
    'ประเภทงาน: ' + submission.workType,
    'ผู้ส่ง: ' + submission.studentNames,
    'ลิงก์ไฟล์: ' + submission.fileUrl,
    '',
    'หมายเหตุ: ' + (submission.note || '-')
  ].join('\n');

  recipients.forEach(function (recipient) {
    var isMain = accountMatches_(recipient, project.advisorId);
    sendProjectEmail_(recipient.email, subject, body.replace(/^เรียนอาจารย์/, 'เรียน ' + (recipient.name || 'อาจารย์')), {
      badge: 'งานใหม่', title: 'มีงานใหม่รอตรวจ', greeting: 'เรียน ' + (recipient.name || 'อาจารย์'),
      description: isMain ? 'นักเรียนส่งไฟล์แล้ว กรุณาเปิดระบบเพื่อตรวจงานและบันทึกผล' : 'นักเรียนส่งไฟล์แล้ว คุณสามารถเปิดดูไฟล์และประวัติการส่งแก้ไขได้', project: project,
      details: [['งานที่ส่ง', submission.workType], ['ผู้ส่ง', submission.studentNames], ['บทบาท', isMain ? 'อาจารย์ที่ปรึกษาหลัก' : (accountMatches_(recipient, project.coAdvisorId) ? 'อาจารย์ที่ปรึกษาร่วม' : 'อาจารย์ที่ปรึกษาโรงเรียน')], ['หมายเหตุ', submission.note || '-']],
      action: isMain ? 'เปิดงานที่รอตรวจ' : 'ดูไฟล์และประวัติ',
      actionUrl: emailAccessLink_(recipient, isMain ? 'review' : 'history')
    });
  });
  recordSubmissionEmail_(project, submission, 'review', recipients);
}

function notifyTeammates_(project, submission) {
  var studentIds = split_(project.studentIds);
  var users = readRows_(SHEETS.users);
  var mainAdvisor = findUserInList_(users, project.advisorId) || {};
  var waitingStatus = 'ส่งแล้ว รอ ' + (mainAdvisor.name || 'อาจารย์ที่ปรึกษาหลัก') + ' ตรวจ';
  var sent = 0;
  var delivered = [];
  users.forEach(function (student) {
    var studentId = String(student.studentId || student.userId || '');
    if (studentIds.indexOf(studentId) === -1 || studentId === String(submission.studentId) || !isActive_(student) || !isEmail_(student.email)) return;
    sendProjectEmail_(
      student.email,
      '[' + SETTINGS.appName + '] เพื่อนร่วมกลุ่มส่งงานแล้ว: ' + submission.workType,
      [
        'เรียน ' + (student.name || 'นักเรียน'),
        '',
        (submission.studentNames || 'เพื่อนร่วมกลุ่ม') + ' ส่งงานโครงงานแล้ว',
        'โครงงาน: ' + (project.title || project.projectId),
        'รหัสโครงงาน: ' + project.projectId,
        'งานที่ส่ง: ' + submission.workType,
        'ส่งเมื่อ: ' + formatThaiDateTime_(new Date(submission.createdAt)),
        'สถานะ: ' + waitingStatus,
        '',
        'เข้าสู่ระบบเพื่อดูไฟล์และติดตามผลการตรวจได้ที่ https://sciusnu-project.vercel.app/'
      ].join('\n'),
      { badge: 'ส่งงานแล้ว', title: 'เพื่อนร่วมกลุ่มส่งงานแล้ว', greeting: 'เรียน ' + (student.name || 'นักเรียน'),
        description: (submission.studentNames || 'เพื่อนร่วมกลุ่ม') + ' ส่งไฟล์เรียบร้อยแล้ว เปิดดูไฟล์และติดตามผลการตรวจได้ในระบบ', project: project,
        details: [['งานที่ส่ง', submission.workType], ['ผู้ส่ง', submission.studentNames], ['ส่งเมื่อ', formatThaiDateTime_(new Date(submission.createdAt))], ['สถานะ', waitingStatus]],
        action: 'ดูงานของกลุ่ม', actionUrl: emailAccessLink_(student, 'history') }
    );
    sent += 1;
    delivered.push(student);
  });
  recordSubmissionEmail_(project, submission, 'teammate', delivered);
  audit_('system', 'notifyTeammates', submission.submissionId + ' | sent=' + sent);
  return sent;
}

function recordSubmissionEmail_(project, submission, audience, recipients) {
  if (!recipients.length) return;
  appendRow_(SHEETS.deadlineNotifications, {
    notificationId: 'submission-' + audience + '|' + submission.submissionId,
    projectId: project.projectId,
    processId: submission.stageId,
    daysBefore: '',
    dueDate: '',
    recipients: recipients.map(function (item) { return item.email; }).join(', '),
    sentAt: new Date().toISOString()
  });
}

function notifyStudents_(project, submission, status, note, reviewer) {
  var users = readRows_(SHEETS.users);
  var studentIds = split_(project.studentIds);
  var projectNames = split_(project.studentNames);
  var groupNames = studentIds.map(function (id, index) {
    var account = findUserInList_(users, id) || {};
    return account.name || projectNames[index] || id;
  });
  var greeting = 'เรียน ' + (groupNames.length ? groupNames.join(' และ ') : 'นักเรียนในกลุ่ม');
  var seen = {};
  var recipients = users.filter(function (user) {
    var key = String(user.studentId || user.userId || '');
    var email = String(user.email || '').toLowerCase();
    if (studentIds.indexOf(key) === -1 || !isActive_(user) || !isEmail_(email) || seen[email]) return false;
    seen[email] = true;
    return true;
  });
  var isRevision = status === 'ขอแก้ไข';
  var advisorName = reviewer.name || 'อาจารย์ที่ปรึกษาหลัก';
  var subject = '[' + SETTINGS.appName + '] ' + (isRevision ? 'กรุณาแก้ไขงาน: ' : 'อนุมัติงานแล้ว: ') + submission.workType;
  var delivered = [];
  recipients.forEach(function (recipient) {
    var body = [
      greeting, '',
      advisorName + (isRevision ? ' ส่งงานกลับให้แก้ไข' : ' อนุมัติงานแล้ว'),
      'โครงงาน: ' + (project.title || project.projectId),
      'งานที่ส่ง: ' + submission.workType,
      'ผลการตรวจ: ' + (isRevision ? 'ส่งกลับให้แก้ไข' : 'อนุมัติแล้ว'),
      'ข้อเสนอแนะ: ' + (note || '-'), '',
      'เปิดระบบได้ที่ ' + SETTINGS.webUrl
    ].join('\n');
    try {
      sendProjectEmail_(recipient.email, subject, body, {
        tone: isRevision ? 'revision' : 'approved',
        badge: isRevision ? 'ส่งกลับให้แก้ไข' : 'อนุมัติแล้ว',
        title: isRevision ? 'อาจารย์ส่งงานกลับให้แก้ไข' : 'อาจารย์อนุมัติงานแล้ว',
        greeting: greeting,
        description: advisorName + (isRevision ? ' ตรวจงานแล้วและขอให้แก้ไขก่อนส่งใหม่' : ' ตรวจและอนุมัติงานแล้ว'),
        project: project,
        details: [['งานที่ส่ง', submission.workType], ['อาจารย์ที่ปรึกษาหลัก', advisorName], ['ผลการตรวจ', isRevision ? 'ส่งกลับให้แก้ไข' : 'อนุมัติแล้ว']],
        callout: note || (isRevision ? 'กรุณาเปิดระบบเพื่ออ่านรายละเอียดและส่งไฟล์ฉบับแก้ไข' : ''),
        action: isRevision ? 'ดูคำแนะนำและส่งฉบับแก้ไข' : 'ดูผลการตรวจ',
        actionUrl: emailAccessLink_(recipient, isRevision ? 'submit' : 'history')
      });
      delivered.push(recipient);
    } catch (error) { audit_('system', 'studentReviewEmailFailed', submission.submissionId + ' | ' + recipient.email + ' | ' + String(error)); }
  });
  users.forEach(function (recipient) {
    var email = String(recipient.email || '').toLowerCase();
    var isCoAdvisor = accountMatches_(recipient, project.coAdvisorId);
    var isSchoolAdvisor = accountMatches_(recipient, project.schoolAdvisorId);
    if ((!isCoAdvisor && !isSchoolAdvisor) || accountMatches_(recipient, project.advisorId) || !isActive_(recipient) || !isEmail_(email) || seen[email]) return;
    seen[email] = true;
    var teacherGreeting = 'เรียน ' + (recipient.name || 'อาจารย์');
    var resultText = isRevision ? 'ส่งกลับให้แก้ไข' : 'อนุมัติแล้ว';
    var teacherBody = [teacherGreeting, '', advisorName + ' ตรวจงานแล้ว',
      'โครงงาน: ' + (project.title || project.projectId),
      'งานที่ส่ง: ' + submission.workType,
      'ผลการตรวจ: ' + resultText,
      'ข้อเสนอแนะ: ' + (note || '-'), '',
      'เปิดระบบเพื่อดูผลและประวัติได้ที่ ' + SETTINGS.webUrl
    ].join('\n');
    try {
      sendProjectEmail_(recipient.email, subject, teacherBody, {
        tone: isRevision ? 'revision' : 'approved',
        badge: resultText,
        title: isRevision ? 'งานโครงงานถูกส่งกลับให้แก้ไข' : 'งานโครงงานได้รับการอนุมัติ',
        greeting: teacherGreeting,
        description: advisorName + ' ตรวจงานของนักเรียนแล้ว เปิดระบบเพื่อดูผลและประวัติการส่งงาน',
        project: project,
        details: [['งานที่ส่ง', submission.workType], ['ผู้ตรวจ', advisorName], ['ผลการตรวจ', resultText]],
        callout: note || '',
        action: 'ดูผลการตรวจและประวัติ',
        actionUrl: emailAccessLink_(recipient, 'history')
      });
      delivered.push(recipient);
    } catch (error) { audit_('system', 'advisorReviewEmailFailed', submission.submissionId + ' | ' + recipient.email + ' | ' + String(error)); }
  });
  if (delivered.length) appendRow_(SHEETS.deadlineNotifications, {
    notificationId: 'review-result|' + submission.submissionId + '|' + status,
    projectId: project.projectId, processId: submissionStageId_(submission), daysBefore: '', dueDate: '',
    recipients: delivered.map(function (item) { return item.email; }).join(', '), sentAt: new Date().toISOString()
  });
  return delivered.length;
}

function sendStudentReminder_(project, submission) {
  var users = readRows_(SHEETS.users);
  var studentIds = split_(project.studentIds);
  var count = 0;
  users.forEach(function (user) {
    var key = String(user.studentId || user.userId || '');
    if (studentIds.indexOf(key) === -1 || !isEmail_(user.email)) return;
    sendProjectEmail_(
      user.email,
      '[' + SETTINGS.appName + '] แจ้งเตือนงานที่ต้องติดตาม',
      [
        'เรียน ' + user.name,
        '',
        'กรุณาติดตามงานในโครงงาน: ' + project.title,
        'รายการล่าสุด: ' + submission.title,
        'สถานะ: ' + submission.status,
        '',
        'หากได้รับการส่งแก้ไข กรุณาปรับปรุงและส่งใหม่ในระบบ'
      ].join('\n'),
      { badge: 'แจ้งเตือนงาน', title: 'มีงานที่ต้องติดตาม', greeting: 'เรียน ' + (user.name || 'นักเรียน'),
        description: 'กรุณาตรวจสถานะและดำเนินการในระบบ', project: project,
        details: [['งานล่าสุด', submission.title], ['สถานะ', submission.status]], action: 'เปิดงานของฉัน',
        actionUrl: emailAccessLink_(user, submission.status === 'ขอแก้ไข' ? 'submit' : 'history') }
    );
    count += 1;
  });
  return count;
}

function runDeadlineNotifications() {
  cleanupExpiredEmailLinks_();
  ensureSheets_();
  var now = new Date();
  var users = readRows_(SHEETS.users);
  var projects = readRows_(SHEETS.projects);
  var projectMap = {};
  projects.forEach(function (project) { projectMap[String(project.projectId)] = project; });
  var sentIds = {};
  readRows_(SHEETS.deadlineNotifications).forEach(function (item) {
    if (item.notificationId) sentIds[String(item.notificationId)] = true;
  });
  var sent = 0;

  readRows_(SHEETS.projectProgress).forEach(function (progress) {
    if (!progress.dueDate || ['approved', 'completed'].indexOf(String(progress.status || '')) !== -1) return;
    var project = projectMap[String(progress.projectId)];
    if (!project || ['เสร็จสิ้น', 'อนุมัติ', 'approved', 'completed'].indexOf(String(project.status || '').toLowerCase()) !== -1) return;
    var due = new Date(progress.dueDate);
    if (isNaN(due.getTime())) return;
    var todayKey = Utilities.formatDate(now, 'Asia/Bangkok', 'yyyy-MM-dd');
    var dueKey = Utilities.formatDate(due, 'Asia/Bangkok', 'yyyy-MM-dd');
    var daysBefore = Math.round((Date.parse(dueKey + 'T00:00:00Z') - Date.parse(todayKey + 'T00:00:00Z')) / 86400000);
    if ([7, 3].indexOf(daysBefore) === -1) return;
    var notificationId = [progress.projectId, progress.processId, daysBefore, due.toISOString()].join('|');
    if (sentIds[notificationId]) return;
    var recipients = deadlineRecipients_(project, users);
    if (!recipients.length) return;
    var stage = progressStepById_(progress.processId);
    recipients.forEach(function (recipient) {
      sendProjectEmail_(
        recipient.email,
        '[' + SETTINGS.appName + '] เหลือ ' + daysBefore + ' วันก่อนกำหนดส่ง',
        [
          'เรียน ' + (recipient.name || 'ผู้ใช้งาน'),
          '',
          'โครงงาน: ' + (project.title || project.projectId),
          'ระยะงาน: ' + (stage.title || progress.processId),
          'กำหนดส่ง: ' + formatThaiDateTime_(due),
          '',
          'ระบบส่งข้อความนี้โดยอัตโนมัติเพื่อช่วยติดตามกำหนดส่ง'
        ].join('\n'),
        { badge: 'ก่อนกำหนด ' + daysBefore + ' วัน', title: 'ใกล้ถึงกำหนดส่งงาน',
          greeting: 'เรียน ' + (recipient.name || 'ผู้ใช้งาน'),
          description: 'ระบบช่วยเตือนกำหนดส่งของโครงงานที่ยังไม่ได้รับการอนุมัติ', project: project,
          details: [['งานที่ต้องส่ง', stage.title || progress.processId], ['กำหนดส่ง', formatThaiDateTime_(due)], ['สถานะ', 'รอการส่งหรืออนุมัติ']],
          action: 'ดูรายละเอียดโครงงาน',
          actionUrl: emailAccessLink_(recipient, recipient.role === 'student' ? 'submit' : (accountMatches_(recipient, project.advisorId) ? 'review' : 'history')) }
      );
    });
    appendRow_(SHEETS.deadlineNotifications, {
      notificationId: notificationId,
      projectId: progress.projectId,
      processId: progress.processId,
      daysBefore: daysBefore,
      dueDate: due.toISOString(),
      recipients: recipients.map(function (item) { return item.email; }).join(', '),
      sentAt: new Date().toISOString()
    });
    sentIds[notificationId] = true;
    sent += recipients.length;
  });

  audit_('system', 'runDeadlineNotifications', String(sent));
  return { sent: sent };
}

function deadlineRecipients_(project, users) {
  var studentIds = split_(project.studentIds);
  var advisorKeys = [project.advisorId, project.coAdvisorId, project.schoolAdvisorId].filter(Boolean).map(function (value) { return String(value).toLowerCase(); });
  var seen = {};
  return users.filter(function (user) {
    if (!isEmail_(user.email) || !isActive_(user)) return false;
    var studentKey = String(user.studentId || user.userId || '');
    var userKeys = [user.userId, user.email].filter(Boolean).map(function (value) { return String(value).toLowerCase(); });
    var included = studentIds.indexOf(studentKey) !== -1 || userKeys.some(function (key) { return advisorKeys.indexOf(key) !== -1; });
    var emailKey = String(user.email).toLowerCase();
    if (!included || seen[emailKey]) return false;
    seen[emailKey] = true;
    return true;
  });
}

function studentCalendarRecipients_(project, users) {
  var studentIds = split_(project.studentIds);
  var seen = {};
  return users.filter(function (user) {
    var studentId = String(user.studentId || user.userId || '');
    var email = String(user.email || '').toLowerCase();
    if (studentIds.indexOf(studentId) === -1 || !isEmail_(email) || !isActive_(user) || seen[email]) return false;
    seen[email] = true;
    return true;
  });
}

function syncStudentDeadlineCalendar_(studentId) {
  var projects = readRows_(SHEETS.projects).filter(function (project) {
    return split_(project.studentIds).indexOf(String(studentId)) !== -1;
  });
  var progressRows = readRows_(SHEETS.projectProgress);
  projects.forEach(function (project) {
    progressRows.filter(function (item) {
      return String(item.projectId) === String(project.projectId) && REQUIRED_STAGE_IDS.indexOf(String(item.processId)) !== -1 && item.dueDate;
    }).forEach(function (progress) {
      var due = new Date(progress.dueDate);
      if (isNaN(due.getTime())) return;
      try {
        var eventId = upsertDeadlineCalendarEvent_(project, progress.processId, due, progress.calendarEventId || '');
        if (eventId !== progress.calendarEventId) {
          updateRowById_(SHEETS.projectProgress, 'projectProgressId', progress.projectProgressId, { calendarEventId: eventId });
        }
      } catch (error) {
        audit_('system', 'calendarInviteFailed', String(project.projectId) + ' ' + progress.processId + ' ' + String(error));
      }
    });
  });
}

function upsertDeadlineCalendarEvent_(project, processId, due, existingEventId) {
  var calendar = CalendarApp.getDefaultCalendar();
  if (!calendar) throw new Error('ไม่พบ Google Calendar หลักของเจ้าของระบบ');
  var event = null;
  if (existingEventId) {
    try { event = CalendarApp.getEventById(existingEventId); } catch (error) { event = null; }
  }
  var stage = progressStepById_(processId);
  var title = 'กำหนดส่ง' + (stage.title || processId) + ' — ' + (project.projectId || '');
  var description = 'ส่ง' + (stage.title || processId) + ' ของโครงงาน ' + (project.title || project.projectId || '') + ' ในระบบ ProjectFlow ก่อนเวลาที่กำหนด';
  var start = new Date(due.getTime() - 30 * 60000);
  var end = new Date(due.getTime());
  var recipients = studentCalendarRecipients_(project, readRows_(SHEETS.users));
  if (event) {
    event.setTitle(title);
    event.setTime(start, end);
    event.setDescription(description);
    var currentGuests = event.getGuestList().map(function (guest) { return String(guest.getEmail()).toLowerCase(); });
    var targetGuests = recipients.map(function (recipient) { return String(recipient.email).toLowerCase(); });
    currentGuests.forEach(function (email) {
      if (targetGuests.indexOf(email) === -1) event.removeGuest(email);
    });
    recipients.forEach(function (recipient) {
      if (currentGuests.indexOf(String(recipient.email).toLowerCase()) === -1) event.addGuest(recipient.email);
    });
    return event.getId();
  }
  var options = { description: description };
  if (recipients.length) {
    options.guests = recipients.map(function (item) { return item.email; }).join(',');
    options.sendInvites = true;
  }
  event = calendar.createEvent(title, start, end, options);
  return event.getId();
}

function findUserInList_(users, account) {
  var key = String(account || '').trim().toLowerCase();
  if (!key) return null;
  return users.filter(function (user) {
    return [user.userId, user.email, user.studentId].filter(Boolean).map(function (value) {
      return String(value).trim().toLowerCase();
    }).indexOf(key) !== -1;
  })[0] || null;
}

function formatThaiDateTime_(value) {
  if (!value) return '-';
  var date = new Date(value);
  if (isNaN(date.getTime())) return String(value);
  return Utilities.formatDate(date, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm');
}

function enrichSubmission_(submission, projects, user, users) {
  var project = projects.filter(function (item) { return item.projectId === submission.projectId; })[0] || {};
  var student = findSubmissionStudent_(submission, project, users || []);
  submission.projectTitle = project.title || submission.projectId;
  submission.dueDate = project.dueDate || '';
  if (!submission.studentNames) submission.studentNames = student.name || project.studentNames || submission.studentId || '';
  submission.studentPhotoUrl = student.photoUrl || '';
  submission.studentPhone = student.phone || '';
  submission.studentSchool = student.school || project.school || '';
  submission.canViewFile = canViewSubmissionFile_(user, project);
  submission.canReview = canReviewSubmission_(user, project);
  if (!submission.canViewFile) {
    submission.fileUrl = '';
    submission.fileName = '';
    submission.driveFileId = '';
  }
  return submission;
}

function canViewSubmissionFile_(user, project) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (user.role === 'student') {
    var studentKey = String(user.studentId || user.userId || '');
    return split_(project.studentIds).indexOf(studentKey) !== -1;
  }
  if (user.role === 'advisor' || user.role === 'co_advisor') {
    return accountMatches_(user, project.coAdvisorId) || accountMatches_(user, project.advisorId);
  }
  if (user.role === 'school_advisor') {
    return accountMatches_(user, project.schoolAdvisorId) || Boolean(user.school && project.school === user.school);
  }
  return canReviewSubmission_(user, project);
}

function accountMatches_(user, account) {
  var target = String(account || '').trim().toLowerCase();
  if (!target) return false;
  return [user.userId, user.email].filter(Boolean).some(function (value) {
    return String(value).trim().toLowerCase() === target;
  });
}

function canReviewSubmission_(user, project) {
  if (!user) return false;
  if (['advisor', 'co_advisor'].indexOf(user.role) === -1) return false;
  return accountMatches_(user, project.advisorId);
}

function enrichProject_(project, context) {
  var projectContext = normalizeProjectContext_(context);
  project.advisorName = advisorName_(project.advisorId, projectContext.users);
  project.coAdvisorName = advisorName_(project.coAdvisorId, projectContext.users);
  project.schoolAdvisorName = advisorName_(project.schoolAdvisorId, projectContext.users);
  project.advisorProfiles = advisorProfiles_(project, projectContext.users);
  project.students = projectStudents_(project, projectContext.users, projectContext.students);
  project.experts = projectExperts_(project, projectContext.experts, projectContext.projectExperts);
  var progress = projectProgress_(project, projectContext.progressSteps, projectContext.projectProgress);
  project.progressSteps = progress.steps;
  project.progressCurrent = progress.current;
  project.progressPercent = progress.percent;
  project.progressStatusText = progress.statusText;
  return project;
}

function normalizeProjectContext_(context) {
  if (Array.isArray(context)) {
    return { users: context, students: [], experts: [], projectExperts: [], progressSteps: [], projectProgress: [] };
  }
  return {
    users: context && context.users ? context.users : [],
    students: context && context.students ? context.students : [],
    experts: context && context.experts ? context.experts : [],
    projectExperts: context && context.projectExperts ? context.projectExperts : [],
    progressSteps: context && context.progressSteps ? context.progressSteps : [],
    projectProgress: context && context.projectProgress ? context.projectProgress : []
  };
}

function projectStudents_(project, users, studentProfiles) {
  var ids = split_(project.studentIds);
  var names = split_(project.studentNames);
  return ids.map(function (studentId, index) {
    var student = findUserInList_(users, studentId) || {};
    var studentProfile = findStudentProfile_(studentProfiles || [], studentId) || {};
    return {
      studentId: studentProfile.studentId || student.studentId || studentId,
      userId: studentProfile.userId || student.userId || studentId,
      prefix: studentProfile.prefix || '',
      name: studentProfile.name || student.name || names[index] || studentId,
      email: studentProfile.email || student.email || '',
      photoUrl: studentProfile.photoUrl || student.photoUrl || '',
      phone: studentProfile.phone || student.phone || '',
      school: studentProfile.school || student.school || project.school || '',
      classLevel: studentProfile.classLevel || '',
      room: studentProfile.room || ''
    };
  });
}

function findStudentProfile_(students, account) {
  var key = String(account || '').trim().toLowerCase();
  if (!key) return null;
  return students.filter(function (student) {
    return [student.studentId, student.userId, student.email].filter(Boolean).map(function (value) {
      return String(value).trim().toLowerCase();
    }).indexOf(key) !== -1;
  })[0] || null;
}

function advisorProfiles_(project, users) {
  return [
    advisorProfile_(project.advisorId, users, 'อาจารย์ที่ปรึกษาหลัก', project.advisorName),
    advisorProfile_(project.coAdvisorId, users, 'อาจารย์ที่ปรึกษาร่วม', project.coAdvisorName),
    advisorProfile_(project.schoolAdvisorId, users, 'อาจารย์ที่ปรึกษาโรงเรียน', project.schoolAdvisorName)
  ].filter(function (profile) {
    return profile.name || profile.email || profile.userId;
  });
}

function advisorProfile_(account, users, roleLabel, fallbackName) {
  var user = findUserInList_(users, account) || {};
  return {
    userId: user.userId || account || '',
    role: roleLabel,
    name: user.name || fallbackName || account || '',
    email: user.email || (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(account || '')) ? account : ''),
    phone: user.phone || '',
    school: user.school || '',
    photoUrl: user.photoUrl || ''
  };
}

function projectExperts_(project, experts, projectExpertRows) {
  var links = (projectExpertRows || []).filter(function (link) {
    return String(link.projectId || '') === String(project.projectId || '') && String(link.active || 'TRUE').toUpperCase() !== 'FALSE';
  });
  return links.map(function (link) {
    var expert = findExpert_(experts || [], link.expertId) || {};
    return {
      projectExpertId: link.projectExpertId || '',
      expertId: link.expertId || expert.expertId || '',
      role: link.expertRole || expert.expertRole || 'external_expert',
      roleText: expertRoleText_(link.expertRole || expert.expertRole),
      name: expert.name || link.expertId || '',
      email: expert.email || '',
      phone: expert.phone || '',
      organization: expert.organization || '',
      expertise: expert.expertise || '',
      responsibility: link.responsibility || '',
      photoUrl: expert.photoUrl || ''
    };
  });
}

function findExpert_(experts, expertId) {
  var key = String(expertId || '').trim().toLowerCase();
  if (!key) return null;
  return experts.filter(function (expert) {
    return [expert.expertId, expert.email, expert.name].filter(Boolean).map(function (value) {
      return String(value).trim().toLowerCase();
    }).indexOf(key) !== -1;
  })[0] || null;
}

function projectProgress_(project, progressSteps, projectProgressRows) {
  var steps = activeProgressSteps_(progressSteps);
  var rows = {};
  (projectProgressRows || []).forEach(function (row) {
    if (String(row.projectId || '') === String(project.projectId || '')) rows[row.processId] = row;
  });

  var enriched = steps.map(function (step) {
    var row = rows[step.processId] || {};
    var status = row.status || step.defaultStatus || 'not_started';
    return {
      processId: step.processId,
      stepOrder: Number(step.stepOrder || step.sortOrder || 0),
      title: step.title,
      description: step.description || '',
      workType: step.workType || '',
      requiredFileType: step.requiredFileType || 'pdf',
      status: status,
      statusText: progressStatusText_(status),
      percent: Number(row.percent || progressPercentFromStatus_(status)),
      dueDate: row.dueDate || (step.processId === 'final_report' ? project.dueDate : ''),
      startedAt: row.startedAt || '',
      submittedAt: row.submittedAt || '',
      reviewedAt: row.reviewedAt || '',
      completedAt: row.completedAt || '',
      submissionId: row.submissionId || '',
      note: row.note || ''
    };
  });

  var current = enriched.filter(function (step) {
    return ['approved', 'completed'].indexOf(step.status) === -1;
  })[0] || enriched[enriched.length - 1] || {};
  var percent = enriched.length
    ? Math.round(enriched.reduce(function (sum, step) { return sum + Number(step.percent || 0); }, 0) / enriched.length)
    : 0;

  return {
    steps: enriched,
    current: current,
    percent: percent,
    statusText: current.statusText || 'ยังไม่เริ่ม'
  };
}

function activeProgressSteps_(progressSteps) {
  var source = progressSteps && progressSteps.length ? progressSteps : DEFAULT_PROGRESS_STEPS;
  var byId = {};
  source.forEach(function (step) { byId[String(step.processId || '')] = step; });
  DEFAULT_PROGRESS_STEPS.forEach(function (step) {
    var current = byId[step.processId] || {};
    byId[step.processId] = Object.assign({}, current, step);
  });
  return REQUIRED_STAGE_IDS.map(function (processId) { return byId[processId]; }).filter(function (step) {
    return step && String(step.active || 'TRUE').toUpperCase() !== 'FALSE';
  }).sort(function (a, b) {
    return Number(a.sortOrder || a.stepOrder || 0) - Number(b.sortOrder || b.stepOrder || 0);
  });
}

function progressStepById_(processId) {
  return activeProgressSteps_(readRows_(SHEETS.progressSteps)).filter(function (step) {
    return String(step.processId) === String(processId);
  })[0] || {};
}

function submissionStageState_(project, submissions) {
  var progressRows = readRows_(SHEETS.projectProgress);
  var steps = activeProgressSteps_(readRows_(SHEETS.progressSteps));
  var current = null;
  for (var index = 0; index < steps.length; index += 1) {
    var step = steps[index];
    var progress = progressRows.filter(function (row) {
      return String(row.projectId) === String(project.projectId) && String(row.processId) === String(step.processId);
    })[0] || {};
    if (['approved', 'completed'].indexOf(String(progress.status || 'not_started')) === -1) {
      current = step;
      break;
    }
  }
  if (!current) return { current: null, latest: null, version: 0 };
  var stageSubmissions = submissions.filter(function (submission) {
    return String(submission.projectId) === String(project.projectId) && submissionStageId_(submission) === current.processId;
  }).sort(function (a, b) {
    return new Date(b.createdAt || b.updatedAt || 0) - new Date(a.createdAt || a.updatedAt || 0);
  });
  return { current: current, latest: stageSubmissions[0] || null, version: stageSubmissions.length };
}

function submissionStageId_(submission) {
  return String(submission.stageId || processIdFromWorkType_(submission.workType || submission.title) || '');
}

function annotateSubmissionVersions_(submissions) {
  var counts = {};
  submissions.slice().reverse().forEach(function (submission) {
    var stageId = submissionStageId_(submission);
    var key = String(submission.projectId || '') + '|' + stageId;
    counts[key] = (counts[key] || 0) + 1;
    submission.stageId = stageId;
    submission.version = Number(submission.version || counts[key]);
    submission.isLatest = false;
  });
  var latest = {};
  submissions.forEach(function (submission) {
    var key = String(submission.projectId || '') + '|' + String(submission.stageId || '');
    if (!latest[key]) {
      submission.isLatest = true;
      latest[key] = true;
    }
  });
}

function isFinalStage_(submission) {
  return submissionStageId_(submission) === REQUIRED_STAGE_IDS[REQUIRED_STAGE_IDS.length - 1];
}

function progressStatusText_(status) {
  var map = {
    not_started: 'ยังไม่เริ่ม',
    in_progress: 'กำลังดำเนินการ',
    submitted: 'ส่งแล้ว',
    reviewing: 'รอตรวจสอบ',
    revision: 'ส่งกลับแก้ไข',
    approved: 'อนุมัติแล้ว',
    completed: 'เสร็จสิ้น'
  };
  return map[status] || status || 'ยังไม่เริ่ม';
}

function progressPercentFromStatus_(status) {
  var map = {
    not_started: 0,
    in_progress: 30,
    submitted: 55,
    reviewing: 70,
    revision: 50,
    approved: 100,
    completed: 100
  };
  return map[status] === undefined ? 0 : map[status];
}

function expertRoleText_(role) {
  var map = {
    advisor: 'อาจารย์ที่ปรึกษาหลัก',
    co_advisor: 'อาจารย์ที่ปรึกษาร่วม',
    school_advisor: 'อาจารย์ที่ปรึกษาโรงเรียน',
    external_expert: 'ผู้เชี่ยวชาญภายนอก',
    content_expert: 'ผู้เชี่ยวชาญด้านเนื้อหา',
    methodology_expert: 'ผู้เชี่ยวชาญด้านวิธีวิจัย'
  };
  return map[role] || role || 'ผู้เชี่ยวชาญ';
}

function markProjectProgressFromSubmission_(project, submission, status, now, actor) {
  var processId = processIdFromWorkType_(submission.workType || submission.title);
  if (!project.projectId || !processId) return;
  ensureProjectProgressRows_();
  var progressId = project.projectId + '-' + processId;
  var progressStatus = status === 'submitted' ? 'reviewing' : status;
  upsertRowById_(SHEETS.projectProgress, 'projectProgressId', progressId, {
    projectProgressId: progressId,
    projectId: project.projectId,
    processId: processId,
    status: progressStatus,
    percent: progressPercentFromStatus_(progressStatus),
    startedAt: now,
    submittedAt: now,
    reviewedAt: '',
    completedAt: '',
    ownerId: actor.userId || actor.studentId || '',
    reviewerId: '',
    submissionId: submission.submissionId || '',
    note: submission.note || '',
    updatedAt: now
  });
}

function markProjectProgressFromReview_(project, submission, reviewStatus, now, reviewer, note) {
  var processId = processIdFromWorkType_(submission.workType || submission.title);
  if (!project.projectId || !processId) return;
  var progressId = project.projectId + '-' + processId;
  var progressStatus = reviewStatus === 'อนุมัติ' ? 'approved' : (reviewStatus === 'ขอแก้ไข' ? 'revision' : 'reviewing');
  var completedAt = progressStatus === 'approved' ? now : '';
  upsertRowById_(SHEETS.projectProgress, 'projectProgressId', progressId, {
    projectProgressId: progressId,
    projectId: project.projectId,
    processId: processId,
    status: progressStatus,
    percent: progressPercentFromStatus_(progressStatus),
    reviewedAt: now,
    completedAt: completedAt,
    reviewerId: reviewer.userId || reviewer.email || '',
    submissionId: submission.submissionId || '',
    note: note || '',
    updatedAt: now
  });
}

function processIdFromWorkType_(value) {
  var text = String(value || '').toLowerCase();
  if (/ความก้าว|progress/.test(text)) return 'progress_1';
  if (/ข้อเสนอ|โครงร่าง|proposal/.test(text)) return 'proposal';
  if (/สมบูรณ์|final|เล่ม/.test(text)) return 'final_report';
  return '';
}

function findSubmissionStudent_(submission, project, users) {
  var keys = [submission.studentId].concat(split_(project.studentIds || ''));
  for (var index = 0; index < keys.length; index += 1) {
    var student = findUserInList_(users, keys[index]);
    if (student) return student;
  }
  return {};
}

function advisorName_(account, users) {
  var key = String(account || '').trim().toLowerCase();
  if (!key) return '';
  var user = users.filter(function (item) {
    return [item.userId, item.email].filter(Boolean).map(function (value) {
      return String(value).trim().toLowerCase();
    }).indexOf(key) !== -1;
  })[0];
  return user && user.name ? user.name : account;
}

function filterProjectsForUser_(projects, user) {
  if (user.role === 'admin') return projects;
  if (user.role === 'student') {
    var studentKey = String(user.studentId || user.userId || '');
    return projects.filter(function (project) {
      return split_(project.studentIds).indexOf(studentKey) !== -1;
    });
  }
  if (user.role === 'advisor' || user.role === 'co_advisor') {
    return projects.filter(function (project) {
      return accountMatches_(user, project.advisorId) || accountMatches_(user, project.coAdvisorId);
    });
  }
  if (user.role === 'school_advisor') {
    return projects.filter(function (project) {
      return project.schoolAdvisorId === user.userId || project.schoolAdvisorId === user.email || (user.school && project.school === user.school);
    });
  }
  return [];
}

function requireAdmin_(user) {
  if (user.role !== 'admin') throw new Error('เฉพาะผู้ดูแลระบบเท่านั้น');
}

function requireUser_(token) {
  var data = readToken_(token);
  var user = findUser_(data.userId);
  if (!user || !isActive_(user)) throw new Error('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่');
  return user;
}

function createToken_(user) {
  var body = Utilities.base64EncodeWebSafe(JSON.stringify({
    userId: user.userId,
    exp: Date.now() + 1000 * 60 * 60 * 12
  }), Utilities.Charset.UTF_8);
  var signature = sign_(body);
  return body + '.' + signature;
}

function emailAccessLink_(user, view) {
  if (!user || !isActive_(user) || !isEmail_(user.email)) return '';
  if (['review', 'submit', 'history'].indexOf(view) === -1) return '';
  var secret = Utilities.getUuid() + Utilities.getUuid();
  var key = 'EMAIL_LINK_' + sign_(secret);
  PropertiesService.getScriptProperties().setProperty(key, JSON.stringify({
    userId: user.userId, email: String(user.email).toLowerCase(), view: view,
    exp: Date.now() + 60 * 60 * 1000
  }));
  return String(SETTINGS.webUrl).replace(/\/$/, '') + '/#emailLink=' + encodeURIComponent(secret);
}

function cleanupExpiredEmailLinks_() {
  var properties = PropertiesService.getScriptProperties();
  var entries = properties.getProperties();
  Object.keys(entries).forEach(function (key) {
    if (key.indexOf('EMAIL_LINK_') !== 0) return;
    try {
      if (Date.now() > Number(JSON.parse(entries[key]).exp || 0)) properties.deleteProperty(key);
    } catch (error) { properties.deleteProperty(key); }
  });
}

function exchangeEmailLink_(payload) {
  var secret = String(payload.token || '');
  if (!/^[0-9a-f-]{72}$/i.test(secret)) throw new Error('ลิงก์อีเมลไม่ถูกต้องหรือหมดอายุ');
  var key = 'EMAIL_LINK_' + sign_(secret);
  var lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    var properties = PropertiesService.getScriptProperties();
    var stored = properties.getProperty(key);
    if (!stored) throw new Error('ลิงก์อีเมลถูกใช้แล้วหรือหมดอายุ');
    properties.deleteProperty(key);
    var record = JSON.parse(stored);
    if (Date.now() > Number(record.exp || 0)) throw new Error('ลิงก์อีเมลหมดอายุ');
    var user = findUser_(record.userId);
    if (!user || !isActive_(user) || String(user.email || '').toLowerCase() !== record.email) throw new Error('บัญชีผู้รับลิงก์ไม่พร้อมใช้งาน');
    audit_(user.userId, 'email_link_login', record.view);
    return { token: createToken_(user), user: safeUser_(user), view: record.view };
  } finally {
    lock.releaseLock();
  }
}

function readToken_(token) {
  if (!token || token.indexOf('.') === -1) throw new Error('กรุณาเข้าสู่ระบบ');
  var parts = token.split('.');
  if (sign_(parts[0]) !== parts[1]) throw new Error('เซสชันไม่ถูกต้อง');
  var data = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString('UTF-8'));
  if (Date.now() > Number(data.exp || 0)) throw new Error('เซสชันหมดอายุ');
  return data;
}

function sign_(value) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(value, getSecret_()));
}

function getSecret_() {
  var properties = PropertiesService.getScriptProperties();
  var secret = properties.getProperty('PROJECTFLOW_SECRET');
  if (!secret) {
    secret = Utilities.getUuid() + Utilities.getUuid();
    properties.setProperty('PROJECTFLOW_SECRET', secret);
  }
  return secret;
}

function findUser_(account) {
  var key = String(account || '').trim().toLowerCase();
  return readRows_(SHEETS.users).filter(function (user) {
    return [user.userId, user.email, user.studentId].filter(Boolean).map(function (value) {
      return String(value).trim().toLowerCase();
    }).indexOf(key) !== -1;
  })[0] || null;
}

function safeUser_(user) {
  return {
    userId: user.userId,
    role: user.role,
    name: user.name,
    email: user.email,
    studentId: user.studentId,
    school: user.school,
    phone: user.phone,
    photoUrl: user.photoUrl,
    passwordUpdatedAt: user.passwordUpdatedAt,
    mustChangePassword: toBoolean_(user.mustChangePassword)
  };
}

function isActive_(user) {
  return String(user.active || 'TRUE').toUpperCase() !== 'FALSE';
}

function isEmail_(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

function toBoolean_(value) {
  return value === true || String(value || '').toUpperCase() === 'TRUE';
}

function parseRequest_(e) {
  var text = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
  return JSON.parse(text);
}

function json_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function ensureSheets_() {
  Object.keys(SHEETS).forEach(function (key) {
    getSheet_(SHEETS[key]);
  });

  if (readRows_(SHEETS.users).length === 0) {
    var now = new Date().toISOString();
    appendRow_(SHEETS.users, {
      userId: SETTINGS.adminEmail,
      password: generatePassword_(),
      role: 'admin',
      name: 'ผู้ดูแลระบบ',
      email: SETTINGS.adminEmail,
      studentId: '',
      school: '',
      phone: '',
      active: 'TRUE',
      mustChangePassword: 'FALSE',
      createdAt: now,
      updatedAt: now,
      passwordUpdatedAt: ''
    });
  }
  seedProgressSteps_();
  seedStudentsFromUsers_();
  seedExpertsFromUsers_();
  ensureProjectExpertLinks_();
  ensureProjectProgressRows_();
  var properties = PropertiesService.getScriptProperties();
  if (properties.getProperty('DATA_SCHEMA_VERSION') !== DATA_SCHEMA_VERSION) {
    formatDataSheets_();
    properties.setProperty('DATA_SCHEMA_VERSION', DATA_SCHEMA_VERSION);
  }
}

function getSheet_(definition) {
  var spreadsheet = SpreadsheetApp.openById(SETTINGS.spreadsheetId);
  var name = sheetName_(definition.name);
  var sheet = spreadsheet.getSheetByName(name);
  if (!sheet) sheet = spreadsheet.insertSheet(name);

  var headerRange = sheet.getRange(1, 1, 1, definition.headers.length);
  var current = headerRange.getValues()[0];
  var hasHeader = current.some(function (value) { return value; });
  if (!hasHeader) {
    headerRange.setValues([definition.headers]);
    sheet.setFrozenRows(1);
  } else {
    var missing = definition.headers.filter(function (header) {
      return current.indexOf(header) === -1;
    });
    if (missing.length) {
      var headerCount = current.reduce(function (count, value, index) {
        return value ? index + 1 : count;
      }, 0);
      sheet.getRange(1, headerCount + 1, 1, missing.length).setValues([missing]);
    }
  }
  return sheet;
}

function formatDataSheets_() {
  formatTextColumns_(SHEETS.users, ['userId', 'password', 'studentId', 'phone']);
  formatTextColumns_(SHEETS.students, ['studentId', 'userId', 'phone', 'classLevel', 'room']);
  formatTextColumns_(SHEETS.experts, ['expertId', 'phone']);
  formatTextColumns_(SHEETS.projects, ['projectId']);
  formatTextColumns_(SHEETS.projectExperts, ['projectExpertId', 'projectId', 'expertId']);
  formatTextColumns_(SHEETS.projectProgress, ['projectProgressId', 'projectId', 'processId']);
}

function formatTextColumns_(definition, columns) {
  var sheet = getSheet_(definition);
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var rowCount = Math.max(sheet.getLastRow(), 2);
  columns.forEach(function (header) {
    var index = headers.indexOf(header);
    if (index !== -1) sheet.getRange(1, index + 1, rowCount, 1).setNumberFormat('@');
  });
}

function seedProgressSteps_() {
  var existing = readRows_(SHEETS.progressSteps);
  var existingIds = {};
  existing.forEach(function (step) {
    if (step.processId) existingIds[String(step.processId)] = true;
  });
  var pending = [];
  DEFAULT_PROGRESS_STEPS.forEach(function (step) {
    if (!existingIds[String(step.processId)]) pending.push(step);
  });
  appendRows_(SHEETS.progressSteps, pending);
}

function seedStudentsFromUsers_() {
  if (readRows_(SHEETS.students).length > 0) return;
  var projectsByStudent = {};
  readRows_(SHEETS.projects).forEach(function (project) {
    split_(project.studentIds).forEach(function (studentId) {
      if (!projectsByStudent[studentId]) projectsByStudent[studentId] = [];
      projectsByStudent[studentId].push(project.projectId);
    });
  });
  var now = new Date().toISOString();
  var students = readRows_(SHEETS.users).filter(function (user) {
    return user.role === 'student' && user.studentId;
  }).map(function (user) {
    var studentId = String(user.studentId || user.userId || '').trim();
    return {
      studentId: studentId,
      userId: user.userId || studentId,
      prefix: '',
      name: user.name || studentId,
      email: user.email || '',
      phone: user.phone || '',
      school: user.school || '',
      classLevel: user.classLevel || '',
      room: user.room || '',
      photoUrl: user.photoUrl || '',
      projectIds: unique_(projectsByStudent[studentId] || []).join(', '),
      active: user.active || 'TRUE',
      createdAt: user.createdAt || now,
      updatedAt: now,
      note: ''
    };
  });
  appendRows_(SHEETS.students, students);
}

function seedExpertsFromUsers_() {
  if (readRows_(SHEETS.experts).length > 0) return;
  var now = new Date().toISOString();
  var experts = readRows_(SHEETS.users).filter(function (user) {
    return ['advisor', 'co_advisor', 'school_advisor'].indexOf(user.role) !== -1;
  }).map(function (user) {
    return {
      expertId: user.userId || user.email || user.name,
      name: user.name || user.email || user.userId,
      email: user.email || '',
      phone: user.phone || '',
      organization: user.school || '',
      expertise: '',
      expertRole: user.role,
      photoUrl: user.photoUrl || '',
      active: user.active || 'TRUE',
      createdAt: user.createdAt || now,
      updatedAt: now,
      note: ''
    };
  });
  appendRows_(SHEETS.experts, experts);
}

function ensureProjectExpertLinks_() {
  var existing = {};
  readRows_(SHEETS.projectExperts).forEach(function (link) {
    existing[String(link.projectId || '') + '|' + String(link.expertId || '') + '|' + String(link.expertRole || '')] = true;
  });
  var pending = [];
  readRows_(SHEETS.projects).forEach(function (project) {
    collectProjectExpertLink_(existing, pending, project, project.advisorId, 'advisor', 'ดูแลและอนุมัติการตรวจโครงงาน');
    collectProjectExpertLink_(existing, pending, project, project.coAdvisorId, 'co_advisor', 'ให้คำปรึกษาร่วมและติดตามความก้าวหน้า');
    collectProjectExpertLink_(existing, pending, project, project.schoolAdvisorId, 'school_advisor', 'ประสานงานและติดตามจากโรงเรียน');
  });
  appendRows_(SHEETS.projectExperts, pending);
}

function collectProjectExpertLink_(existing, pending, project, expertId, expertRole, responsibility) {
  if (!project.projectId || !expertId) return;
  var key = String(project.projectId) + '|' + String(expertId) + '|' + String(expertRole);
  if (existing[key]) return;
  pending.push({
    projectExpertId: project.projectId + '-' + expertRole,
    projectId: project.projectId,
    expertId: expertId,
    expertRole: expertRole,
    responsibility: responsibility || '',
    assignedAt: project.createdAt || new Date().toISOString(),
    active: 'TRUE',
    note: ''
  });
  existing[key] = true;
}

function ensureProjectProgressRows_() {
  var steps = activeProgressSteps_(readRows_(SHEETS.progressSteps));
  var existing = {};
  readRows_(SHEETS.projectProgress).forEach(function (row) {
    existing[String(row.projectId || '') + '|' + String(row.processId || '')] = true;
  });
  var pending = [];
  readRows_(SHEETS.projects).forEach(function (project) {
    steps.forEach(function (step) {
      var key = String(project.projectId || '') + '|' + String(step.processId || '');
      if (!project.projectId || existing[key]) return;
      pending.push({
        projectProgressId: project.projectId + '-' + step.processId,
        projectId: project.projectId,
        processId: step.processId,
        status: step.defaultStatus || 'not_started',
        percent: progressPercentFromStatus_(step.defaultStatus || 'not_started'),
        dueDate: step.processId === 'final_report' ? (project.dueDate || '') : '',
        startedAt: '',
        submittedAt: '',
        reviewedAt: '',
        completedAt: '',
        ownerId: '',
        reviewerId: '',
        submissionId: '',
        note: '',
        updatedAt: project.createdAt || new Date().toISOString()
      });
      existing[key] = true;
    });
  });
  appendRows_(SHEETS.projectProgress, pending);
}

function upsertStudentProfile_(user, projectId) {
  var studentId = String(user.studentId || user.userId || '').trim();
  if (!studentId) return;
  var existing = readRows_(SHEETS.students).filter(function (item) {
    return String(item.studentId || '').trim() === studentId;
  })[0] || {};
  var projectIds = unique_(split_(existing.projectIds).concat(projectId ? [projectId] : []));
  var now = new Date().toISOString();
  upsertRowById_(SHEETS.students, 'studentId', studentId, {
    studentId: studentId,
    userId: user.userId || studentId,
    prefix: existing.prefix || '',
    name: user.name || existing.name || studentId,
    email: user.email || existing.email || '',
    phone: user.phone || existing.phone || '',
    school: user.school || existing.school || '',
    classLevel: user.classLevel || existing.classLevel || '',
    room: user.room || existing.room || '',
    photoUrl: user.photoUrl || existing.photoUrl || '',
    projectIds: projectIds.join(', '),
    active: user.active || existing.active || 'TRUE',
    createdAt: existing.createdAt || user.createdAt || now,
    updatedAt: now,
    note: existing.note || ''
  });
}

function upsertExpertFromUser_(user) {
  var expertId = String(user.email || user.userId || '').trim();
  if (!expertId) return;
  var existing = readRows_(SHEETS.experts).filter(function (item) {
    return String(item.expertId || '').trim().toLowerCase() === expertId.toLowerCase();
  })[0] || {};
  var now = new Date().toISOString();
  upsertRowById_(SHEETS.experts, 'expertId', expertId, {
    expertId: expertId,
    name: user.name || existing.name || expertId,
    email: user.email || existing.email || '',
    phone: user.phone || existing.phone || '',
    organization: user.school || existing.organization || '',
    expertise: existing.expertise || '',
    expertRole: user.role || existing.expertRole || 'external_expert',
    photoUrl: user.photoUrl || existing.photoUrl || '',
    active: user.active || existing.active || 'TRUE',
    createdAt: existing.createdAt || user.createdAt || now,
    updatedAt: now,
    note: existing.note || ''
  });
}

function readRows_(definition) {
  var sheet = getSheet_(definition);
  var values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];

  var headers = values[0];
  return values.slice(1).filter(function (row) {
    return row.some(function (cell) { return cell !== ''; });
  }).map(function (row) {
    var item = {};
    headers.forEach(function (header, index) {
      item[header] = row[index];
    });
    return item;
  });
}

function appendRow_(definition, item) {
  var sheet = getSheet_(definition);
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var row = headers.map(function (header) {
    return item[header] === undefined ? '' : item[header];
  });
  sheet.appendRow(row);
}

function appendRows_(definition, items) {
  if (!items || !items.length) return;
  var sheet = getSheet_(definition);
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var rows = items.map(function (item) {
    return headers.map(function (header) {
      return item[header] === undefined ? '' : item[header];
    });
  });
  sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, headers.length).setValues(rows);
}

function updateRowById_(definition, idColumn, idValue, updates) {
  var sheet = getSheet_(definition);
  var values = sheet.getDataRange().getValues();
  if (values.length <= 1) throw new Error('ไม่พบข้อมูลสำหรับอัปเดต');

  var headers = values[0];
  var idIndex = headers.indexOf(idColumn);
  if (idIndex === -1) throw new Error('ไม่พบคอลัมน์ ' + idColumn);

  for (var rowIndex = 1; rowIndex < values.length; rowIndex += 1) {
    if (String(values[rowIndex][idIndex]) !== String(idValue)) continue;
    Object.keys(updates).forEach(function (key) {
      var columnIndex = headers.indexOf(key);
      if (columnIndex !== -1) sheet.getRange(rowIndex + 1, columnIndex + 1).setValue(updates[key]);
    });
    return;
  }
  throw new Error('ไม่พบรายการที่ต้องการอัปเดต');
}

function upsertRowById_(definition, idColumn, idValue, item) {
  var sheet = getSheet_(definition);
  var values = sheet.getDataRange().getValues();
  var headers = values[0] || definition.headers;
  var idIndex = headers.indexOf(idColumn);
  if (idIndex === -1) throw new Error('ไม่พบคอลัมน์ ' + idColumn);

  for (var rowIndex = 1; rowIndex < values.length; rowIndex += 1) {
    if (String(values[rowIndex][idIndex]) !== String(idValue)) continue;
    definition.headers.forEach(function (header) {
      if (item[header] === undefined) return;
      var columnIndex = headers.indexOf(header);
      if (columnIndex !== -1) sheet.getRange(rowIndex + 1, columnIndex + 1).setValue(item[header]);
    });
    return;
  }

  appendRow_(definition, item);
}

function audit_(actor, action, detail) {
  appendRow_(SHEETS.audit, {
    time: new Date().toISOString(),
    actor: actor || 'system',
    action: action,
    detail: detail || ''
  });
}

function sheetName_(name) {
  return SETTINGS.prefix + name;
}

function split_(value) {
  return String(value || '').split(',').map(function (item) {
    return item.trim();
  }).filter(Boolean);
}

function clean_(value) {
  return String(value || '').trim();
}

function phoneFromSourceRow_(row, headers) {
  var phoneHeaders = ['phone', 'tel', 'mobile', 'เบอร์', 'โทร', 'ติดต่อ'];
  for (var index = 0; index < headers.length; index += 1) {
    var header = String(headers[index] || '').toLowerCase();
    var matched = phoneHeaders.some(function (keyword) { return header.indexOf(keyword) !== -1; });
    if (matched) return clean_(row[index]);
  }
  return [clean_(row[6]), clean_(row[7])].filter(function (value) {
    var digits = value.replace(/\D/g, '');
    return digits.length >= 8 && digits.length <= 12;
  })[0] || '';
}

function collectStaff_(staff, existingUsers, role, name, email, school, projectId) {
  if (!name && !email) return '';
  var userId = email || name;
  var key = role + '|' + String(userId).toLowerCase();
  if (!staff[key] && !existingUsers[String(userId).toLowerCase()]) {
    staff[key] = {
      userId: userId,
      role: role,
      name: name || email,
      email: email,
      school: school || '',
      projects: []
    };
  }
  if (staff[key]) staff[key].projects.push(projectId);
  return userId;
}

function unique_(items) {
  var seen = {};
  return items.filter(function (item) {
    var key = String(item || '').trim();
    if (!key || seen[key]) return false;
    seen[key] = true;
    return true;
  });
}

function writeMissingAdvisorEmails_(spreadsheet, rows) {
  var sheetName = 'NEW_MissingAdvisorEmails';
  var sheet = spreadsheet.getSheetByName(sheetName);
  if (!sheet) sheet = spreadsheet.insertSheet(sheetName);
  sheet.clear();
  var values = [['role', 'name', 'temporaryUser', 'emailToFill', 'projects']];
  rows.forEach(function (item) {
    values.push([
      item.role,
      item.name,
      item.userId,
      '',
      unique_(item.projects).join(', ')
    ]);
  });
  sheet.getRange(1, 1, values.length, values[0].length).setValues(values);
  sheet.setFrozenRows(1);
}

function repairStudentPasswordDisplay_() {
  var sheet = getSheet_(SHEETS.users);
  formatDataSheets_();
  var values = sheet.getDataRange().getValues();
  if (values.length <= 1) return { repaired: 0 };

  var headers = values[0];
  var passwordIndex = headers.indexOf('password');
  var roleIndex = headers.indexOf('role');
  if (passwordIndex === -1 || roleIndex === -1) return { repaired: 0 };

  var repaired = 0;
  for (var rowIndex = 1; rowIndex < values.length; rowIndex += 1) {
    if (String(values[rowIndex][roleIndex]) !== 'student') continue;
    var password = String(values[rowIndex][passwordIndex] || '').trim();
    if (!password) password = generateStudentPassword_();
    if (/^\d+$/.test(password) && password.length < 4) {
      password = ('0000' + password).slice(-4);
    }
    if (/^\d{4}$/.test(password)) {
      sheet.getRange(rowIndex + 1, passwordIndex + 1).setNumberFormat('@').setValue(password);
      repaired += 1;
    }
  }
  return { repaired: repaired };
}

function generatePassword_() {
  var alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  var password = '';
  for (var index = 0; index < 10; index += 1) {
    password += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
  }
  return password;
}

function generateStudentPassword_() {
  var password = '';
  for (var index = 0; index < 4; index += 1) {
    password += String(Math.floor(Math.random() * 10));
  }
  return password;
}
