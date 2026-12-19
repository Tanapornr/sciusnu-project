const CONFIG = window.STUDENT_SUBMIT_CONFIG || {};
const REQUESTED_DEMO = new URLSearchParams(window.location.search).get('demo') === '1';
const PRESENTER_MODE = REQUESTED_DEMO && new URLSearchParams(window.location.search).get('presenter') === '1';
const STORAGE_KEY = REQUESTED_DEMO ? 'projectflow_demo_auth_v2' : 'projectflow_auth_v1';
const DEMO_KEY = 'projectflow_demo_data_v4';
const DEFAULT_VIEW = document.body.dataset.defaultView || '';

const roleText = {
  student: 'นักเรียน',
  advisor: 'อาจารย์ที่ปรึกษา',
  co_advisor: 'อาจารย์ที่ปรึกษาร่วม',
  school_advisor: 'อาจารย์ที่ปรึกษาโรงเรียน',
  admin: 'ผู้ดูแลระบบ'
};

const state = {
  auth: null,
  dashboard: null,
  view: 'overview',
  defaultViewApplied: false,
  projectSearch: ''
};

const elements = {
  loginView: document.getElementById('loginView'),
  appView: document.getElementById('appView'),
  loginForm: document.getElementById('loginForm'),
  loginButton: document.getElementById('loginButton'),
  account: document.getElementById('account'),
  password: document.getElementById('password'),
  passwordModal: document.getElementById('passwordModal'),
  changePasswordForm: document.getElementById('changePasswordForm'),
  currentPassword: document.getElementById('currentPassword'),
  changeNewPassword: document.getElementById('changeNewPassword'),
  confirmNewPassword: document.getElementById('confirmNewPassword'),
  changePasswordButton: document.getElementById('changePasswordButton'),
  logoutButton: document.getElementById('logoutButton'),
  roleBadge: document.getElementById('roleBadge'),
  workspaceTitle: document.getElementById('workspaceTitle'),
  workspaceSubtitle: document.getElementById('workspaceSubtitle'),
  userInitial: document.getElementById('userInitial'),
  userName: document.getElementById('userName'),
  userEmail: document.getElementById('userEmail'),
  statsGrid: document.getElementById('statsGrid'),
  notificationSummary: document.getElementById('notificationSummary'),
  projectList: document.getElementById('projectList'),
  submissionList: document.getElementById('submissionList'),
  reviewQueue: document.getElementById('reviewQueue'),
  submitProject: document.getElementById('submitProject'),
  selectedProjectTitle: document.getElementById('selectedProjectTitle'),
  submitForm: document.getElementById('submitForm'),
  submitButton: document.getElementById('submitButton'),
  submissionFile: document.getElementById('submissionFile'),
  reminderButton: document.getElementById('reminderButton'),
  userForm: document.getElementById('userForm'),
  projectForm: document.getElementById('projectForm'),
  deadlineForm: document.getElementById('deadlineForm'),
  deadlineProject: document.getElementById('deadlineProject'),
  deadlineStage: document.getElementById('deadlineStage'),
  deadlineAt: document.getElementById('deadlineAt'),
  installAutomationButton: document.getElementById('installAutomationButton'),
  scanDeadlinesButton: document.getElementById('scanDeadlinesButton'),
  runOneMinuteDemoButton: document.getElementById('runOneMinuteDemoButton'),
  generateAccountsButton: document.getElementById('generateAccountsButton'),
  generatedCredential: document.getElementById('generatedCredential'),
  toast: document.getElementById('toast')
};

function boot() {
  enhanceLoginView();

  if (PRESENTER_MODE && new URLSearchParams(window.location.search).get('reset') === '1') {
    resetPresenterDemo();
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete('reset');
    window.history.replaceState(null, '', cleanUrl.href);
  }
  if (PRESENTER_MODE) applyEmailCardScenario();

  const studentPreview = REQUESTED_DEMO && !PRESENTER_MODE && new URLSearchParams(window.location.search).get('student') === '1';
  if (PRESENTER_MODE) {
    const store = getDemoStore();
    const requestedUserId = new URLSearchParams(window.location.search).get('role');
    const storedUserId = getAuth()?.provider === 'presenter' ? getAuth().user?.userId : '';
    const user = store.users.find(item => item.userId === requestedUserId) || store.users.find(item => item.userId === storedUserId) || store.users.find(item => item.userId === '00000001');
    const { password, ...safeUser } = user;
    state.auth = { token: `presenter-${user.userId}-${Date.now()}`, user: safeUser, provider: 'presenter' };
    saveAuth(state.auth);
  } else if (studentPreview) {
    const store = getDemoStore();
    const sample = store.submissions.find(item => item.submissionId === 'DEMO-001');
    if (sample && sample.status === 'ส่งแล้ว') {
      sample.status = 'ขอแก้ไข';
      sample.reviewerId = 'advisor@example.com';
      sample.reviewerName = 'ดร. กานต์ธิดา สุขสกุล';
      sample.reviewerNote = 'กรุณาเพิ่มสรุปผลการทดลองและตรวจคำอธิบายรูปก่อนส่งฉบับแก้ไข';
      sample.updatedAt = new Date().toISOString();
      setDemoStore(store);
    }
    const user = store.users.find(item => item.userId === '00000001');
    const { password, ...safeUser } = user;
    state.auth = { token: `demo-student-${Date.now()}`, user: safeUser, provider: 'demo' };
    saveAuth(state.auth);
  } else {
    state.auth = getAuth();
  }
  bindEvents();
  if (PRESENTER_MODE) initPresenterControls();

  const emailLink = !REQUESTED_DEMO && new URLSearchParams(window.location.hash.slice(1)).get('emailLink');
  if (emailLink) {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    redeemEmailLink(emailLink);
    return;
  }

  if (hasStoredAuth(state.auth)) {
    renderLoadingShell();
    showApp();
    loadDashboard({ restore: true }).then(loaded => {
      if (loaded && PRESENTER_MODE) {
        const view = new URLSearchParams(window.location.search).get('view') || sessionStorage.getItem('projectflow_presenter_view') || 'overview';
        sessionStorage.removeItem('projectflow_presenter_view');
        const button = document.querySelector(`[data-view="${CSS.escape(view)}"]`);
        if (button && !button.classList.contains('hidden')) switchView(view);
      }
    });
  } else {
    showLogin();
  }
}

function applyEmailCardScenario() {
  const params = new URLSearchParams(window.location.search);
  const fallback = params.get('role') === 'advisor@example.com' && params.get('view') === 'review' ? 'submission'
    : params.get('role') === '00000001' && params.get('view') === 'submit' ? 'revision'
    : params.get('role') === '00000001' && params.get('view') === 'history' ? 'approval' : '';
  const scenario = params.get('scenario') || fallback;
  if (!['submission', 'revision', 'approval'].includes(scenario)) return;
  const store = getDemoStore();
  const item = store.submissions.find(submission => submission.submissionId === 'DEMO-001');
  if (item) {
    item.status = scenario === 'revision' ? 'ขอแก้ไข' : scenario === 'approval' ? 'อนุมัติ' : 'ส่งแล้ว';
    item.reviewerId = scenario === 'submission' ? '' : 'advisor@example.com';
    item.reviewerName = scenario === 'submission' ? '' : 'ดร. กานต์ธิดา สุขสกุล';
    item.reviewerNote = scenario === 'revision' ? 'กรุณาปรับปรุงรายงานตามข้อเสนอแนะของอาจารย์' : '';
    item.updatedAt = new Date().toISOString();
    setDemoStore(store);
  }
  const cleanUrl = new URL(window.location.href);
  cleanUrl.searchParams.delete('scenario');
  window.history.replaceState(null, '', cleanUrl.href);
}

async function redeemEmailLink(token) {
  try {
    const response = await fetch(CONFIG.APPS_SCRIPT_URL, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'exchangeEmailLink', payload: { token } })
    });
    const data = await response.json();
    if (!data.ok) throw new Error(data.message || 'ลิงก์อีเมลหมดอายุ');
    if (await enterAuthenticatedSession(data.data, 'email')) switchView(data.data.view);
  } catch (error) {
    showLogin();
    toast(error.message || 'ลิงก์อีเมลหมดอายุ กรุณาเข้าสู่ระบบ', true);
  }
}

function initPresenterControls() {
  const panel = document.createElement('aside');
  panel.className = 'presenter-panel is-collapsed';
  panel.setAttribute('aria-label', 'เส้นทางนำเสนอระบบ');
  panel.innerHTML = `
    <button type="button" class="presenter-toggle" aria-expanded="false"><span class="presenter-toggle-full">เส้นทางนำเสนอ</span><span class="presenter-toggle-short">บทบาท</span><span aria-hidden="true">⌄</span></button>
    <div class="presenter-body">
      <p>ข้อมูลสมมติ · สลับบทบาทได้ทันที</p>
      <ol>
        <li><button type="button" data-presenter-user="00000002">พิมพ์ชนก ศิริวัฒน์</button><span>ดูว่าเพื่อนส่งงานแล้ว</span></li>
        <li><button type="button" data-presenter-user="00000003" data-presenter-view="submit">ณัฐชา วัฒนกิจ</button><span>ดูคำแนะนำและส่งฉบับแก้ไข</span></li>
        <li><button type="button" data-presenter-user="advisor@example.com" data-presenter-view="review">ดร. กานต์ธิดา สุขสกุล</button><span>เปิดไฟล์และส่งกลับแก้ไข</span></li>
        <li><button type="button" data-presenter-user="00000001">ธันวา พิพัฒน์</button><span>อ่านคำแนะนำและส่ง PDF ฉบับแก้ไข</span></li>
        <li><button type="button" data-presenter-user="advisor@example.com" data-presenter-view="review">ดร. กานต์ธิดา สุขสกุล</button><span>อนุมัติฉบับใหม่</span></li>
        <li><button type="button" data-presenter-user="coadvisor@example.com">รศ. ดร. วรเมธ ธีรพงศ์</button><span>ที่ปรึกษาร่วม ดูอย่างเดียว</span></li>
        <li><button type="button" data-presenter-user="schooladvisor@example.com">อาจารย์ มาลินี สุขใจ</button><span>ที่ปรึกษาโรงเรียน ดูอย่างเดียว</span></li>
        <li><button type="button" data-presenter-user="admin@example.com">ผู้ดูแลระบบ</button><span>ดู 30 โครงงานและการแจ้งเตือน</span></li>
      </ol>
      <div class="presenter-tools"><a href="demo-guide.html" target="_blank" rel="noopener">รายการหน้าสาธิตทั้งหมด</a><a href="demo-project.pdf" download="โครงงานตัวอย่าง.pdf">ดาวน์โหลด PDF สำหรับส่งงาน</a><button type="button" data-presenter-reset>เริ่มข้อมูลใหม่</button></div>
      <small>การกดส่งและอนุมัติในหน้านี้บันทึกเฉพาะเบราว์เซอร์นี้</small>
    </div>`;
  document.body.appendChild(panel);
  panel.querySelector('.presenter-toggle').addEventListener('click', event => {
    const collapsed = panel.classList.toggle('is-collapsed');
    event.currentTarget.setAttribute('aria-expanded', String(!collapsed));
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.classList.contains('is-collapsed')) {
      panel.classList.add('is-collapsed');
      panel.querySelector('.presenter-toggle').setAttribute('aria-expanded', 'false');
    }
  });
  panel.addEventListener('click', event => {
    const role = event.target.closest('[data-presenter-user]');
    if (role) {
      switchPresenterUser(role.dataset.presenterUser, role.dataset.presenterView || 'overview');
      return;
    }
    if (event.target.closest('[data-presenter-reset]')) {
      resetPresenterDemo();
      switchPresenterUser('00000001', 'overview');
    }
  });
}

function resetPresenterDemo() {
  localStorage.removeItem(DEMO_KEY);
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith('projectflow_demo_seen_')) localStorage.removeItem(key);
  }
}

function switchPresenterUser(userId, view) {
  if (!PRESENTER_MODE) return;
  const user = getDemoStore().users.find(item => item.userId === userId);
  if (!user) return;
  const { password, ...safeUser } = user;
  saveAuth({ token: `presenter-${userId}-${Date.now()}`, user: safeUser, provider: 'presenter' });
  const url = new URL(window.location.href);
  url.searchParams.set('role', userId);
  url.searchParams.set('view', view);
  window.location.href = url.href;
}

function enhanceLoginView() {
  const hero = document.querySelector('.login-hero');
  const loginCard = document.querySelector('.login-card');
  if (!hero || !loginCard || loginCard.dataset.enhanced === 'true') return;

  hero.innerHTML = `
    <div class="sat-brand"><div class="brand-emblems" aria-label="ตรา วมว. และมหาวิทยาลัยนเรศวร"><img src="logo-scius-original.png" alt="ตรา วมว."><img src="logo-nu-original.png" alt="ตรามหาวิทยาลัยนเรศวร"></div><div class="brand-copy"><strong>โครงการ วมว.</strong><small>ศูนย์มหาวิทยาลัยนเรศวร</small><small>SCIUS:NU</small></div></div>
    <div class="login-hero-copy">
      <h1>
        <span>ระบบสารสนเทศเพื่อติดตาม</span>
        <strong>การส่งงานโครงงานของนักเรียน</strong>
        <em>โครงการ วมว. ศูนย์มหาวิทยาลัยนเรศวร</em>
      </h1>
      <div class="orange-rule"></div>
      <p>ระบบที่ช่วยอำนวยความสะดวกในการติดตาม ตรวจสอบ และประเมินความก้าวหน้าการส่งงานโครงงานของนักเรียนได้อย่างมีประสิทธิภาพ</p>
    </div>
    <div class="login-illustration" aria-hidden="true">
      <span class="illus-orbit"></span>
      <span class="illus-cloud">☁</span>
      <span class="illus-folder">▰</span>
      <span class="illus-chart">◖</span>
      <div class="illus-laptop">
        <span></span>
        <b></b>
        <i></i>
      </div>
      <span class="illus-clock">◷</span>
    </div>
  `;

  const cardIntro = loginCard.querySelector(':scope > div');
  if (cardIntro) {
    cardIntro.className = 'login-card-head';
    cardIntro.innerHTML = `
      <div class="login-lock" aria-hidden="true">🔒</div>
      <h2>เข้าสู่ระบบ</h2>
    `;
  }

  const accountLabel = elements.account?.closest('label');
  const passwordLabel = elements.password?.closest('label');
  if (accountLabel) {
    accountLabel.classList.add('login-field', 'user-field');
    accountLabel.childNodes[0].textContent = '';
    elements.account.placeholder = 'รหัสนักเรียน หรือบัญชีอาจารย์';
  }
  if (passwordLabel) {
    passwordLabel.classList.add('login-field', 'password-field');
    passwordLabel.childNodes[0].textContent = '';
    elements.password.placeholder = 'รหัสผ่าน (Password)';
  }

  if (elements.loginForm && !document.getElementById('loginOptions')) {
    passwordLabel?.insertAdjacentHTML('afterend', `
      <div id="loginOptions" class="login-options">
        <label class="remember-row">
          <input type="checkbox" aria-label="จดจำฉัน">
          <span>จดจำฉัน</span>
        </label>
        <a href="mailto:sciusnu@nu.ac.th">ลืมรหัสผ่าน?</a>
      </div>
    `);
  }

  if (!document.getElementById('loginFooter')) {
    const footer = document.createElement('footer');
    footer.id = 'loginFooter';
    footer.className = 'login-footer';
    footer.innerHTML = `
      <span>📍 โครงการ วมว. ศูนย์มหาวิทยาลัยนเรศวร 99 หมู่ 9 ต.ท่าโพธิ์ อ.เมือง จ.พิษณุโลก 65000</span>
      <span>🌐 www.sciusnu.nu.ac.th</span>
      <span>✉ sciusnu@nu.ac.th</span>
    `;
    elements.loginView.appendChild(footer);
  }

  loginCard.dataset.enhanced = 'true';
}

function bindEvents() {
  elements.loginForm.addEventListener('submit', handleLogin);
  elements.changePasswordForm.addEventListener('submit', handleChangePassword);
  document.addEventListener('submit', event => {
    if (event.target.id === 'accountSettingsForm') handleAccountSettings(event);
  });
  elements.logoutButton.addEventListener('click', logout);
  elements.submitForm.addEventListener('submit', handleSubmitWork);
  elements.submitProject.addEventListener('change', updateSelectedProjectTitle);
  elements.reminderButton.addEventListener('click', handleReminder);
  elements.userForm.addEventListener('submit', handleCreateUser);
  elements.projectForm.addEventListener('submit', handleCreateProject);
  elements.deadlineForm?.addEventListener('submit', handleUpdateDeadline);
  document.getElementById('groupConfigForm')?.addEventListener('submit', handleGroupConfig);
  document.getElementById('groupNoticeForm')?.addEventListener('submit', handleGroupNotice);
  elements.installAutomationButton?.addEventListener('click', handleInstallDeadlineAutomation);
  elements.scanDeadlinesButton?.addEventListener('click', handleScanDeadlines);
  elements.runOneMinuteDemoButton?.addEventListener('click', handleRunOneMinuteDemo);
  elements.generateAccountsButton.addEventListener('click', handleGenerateStudentAccounts);

  document.querySelectorAll('.nav-item').forEach(button => {
    button.addEventListener('click', () => switchView(button.dataset.view));
  });

  document.addEventListener('click', event => {
    const photoTrigger = event.target.closest('[data-photo-trigger]');
    if (photoTrigger) {
      triggerProfilePhotoPicker();
      return;
    }

    const actionButton = event.target.closest('[data-review-action]');
    if (actionButton) {
      const status = actionButton.dataset.reviewAction;
      const card = actionButton.closest('.review-card');
      const form = card?.querySelector('.review-decision-form');
      if (!form) return;
      form.hidden = false;
      form.dataset.status = status;
      form.querySelector('.review-decision-title').textContent = status === 'อนุมัติ' ? 'ยืนยันอนุมัติงาน' : 'ส่งงานกลับให้แก้ไข';
      const note = form.querySelector('textarea');
      note.required = status === 'ขอแก้ไข';
      note.placeholder = status === 'อนุมัติ' ? 'ข้อความถึงนักเรียน (ถ้ามี)' : 'บอกนักเรียนว่าต้องแก้ไขจุดใด';
      form.querySelector('[type="submit"]').textContent = status === 'อนุมัติ' ? 'ยืนยันอนุมัติ' : 'ยืนยันส่งแก้ไข';
      note.focus();
      return;
    }

    const cancelReview = event.target.closest('[data-cancel-review]');
    if (cancelReview) {
      cancelReview.closest('.review-decision-form').hidden = true;
      return;
    }

    const feedbackButton = event.target.closest('[data-show-student-feedback]');
    if (feedbackButton) {
      switchView('history');
      document.querySelector('.student-review-history')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    const projectButton = event.target.closest('[data-open-project-detail]');
    if (projectButton) {
      openProjectDetail(projectButton.dataset.openProjectDetail);
      return;
    }

    const personButton = event.target.closest('[data-open-person]');
    if (personButton) {
      openPersonDetail(personButton.dataset.personType, personButton.dataset.personIndex);
      return;
    }

    const copyEmailButton = event.target.closest('[data-copy-email]');
    if (copyEmailButton) {
      copyText(copyEmailButton.dataset.copyEmail, 'คัดลอกอีเมลแล้ว');
      return;
    }

    const closeContactModal = event.target.closest('[data-close-contact-modal]');
    if (closeContactModal || event.target.classList.contains('contact-modal')) {
      document.getElementById('contactModal')?.remove();
      return;
    }

    const switchButton = event.target.closest('[data-switch-view]');
    if (switchButton) {
      switchView(switchButton.dataset.switchView);
      return;
    }

    const passwordButton = event.target.closest('[data-open-password-modal]');
    if (passwordButton) {
      showPasswordModal();
      return;
    }
    const photoButton = event.target.closest('[data-change-photo]');
    if (photoButton) triggerProfilePhotoPicker();
  });
  document.addEventListener('submit', event => {
    const form = event.target.closest('.review-decision-form');
    if (!form) return;
    event.preventDefault();
    reviewSubmission(form);
  });
}

async function handleLogin(event) {
  event.preventDefault();
  setBusy(elements.loginButton, true, 'กำลังเข้าสู่ระบบ...');

  try {
    const result = await api('login', {
      account: elements.account.value.trim(),
      password: elements.password.value
    });
    const loaded = await enterAuthenticatedSession(result, 'password');
    if (loaded) toast(`ยินดีต้อนรับ ${result.user.name}`);
  } catch (error) {
    toast(error.message, true);
  } finally {
    setBusy(elements.loginButton, false, 'เข้าสู่ระบบ');
  }
}

async function enterAuthenticatedSession(result, provider) {
  state.auth = { token: result.token, user: result.user, provider };
  saveAuth(state.auth);
  renderLoadingShell();
  showApp();
  const loaded = await loadDashboard({ restore: true });
  if (!loaded) return false;
  if (provider === 'google') hidePasswordModal();
  return true;
}

async function loadDashboard(options = {}) {
  try {
    state.dashboard = await api('dashboard');
    if (state.dashboard.user && state.auth) {
      state.auth.user = state.dashboard.user;
      saveAuth(state.auth);
    }
    render();
    return true;
  } catch (error) {
    if (options.restore || isAuthError(error)) {
      console.error('Dashboard load failed:', error);
      clearAuth();
      showLogin();
      toast(isDemoMode() ? `โหลดข้อมูลไม่สำเร็จ: ${error.message}` : 'เซสชันหมดอายุหรือโหลดข้อมูลไม่สำเร็จ กรุณาเข้าสู่ระบบใหม่', true);
      return false;
    }
    toast(error.message, true);
    return false;
  }
}

async function handleChangePassword(event) {
  event.preventDefault();
  const currentPassword = elements.currentPassword.value;
  const newPassword = elements.changeNewPassword.value;
  const confirmPassword = elements.confirmNewPassword.value;

  try {
    if (newPassword.length < 4) throw new Error('รหัสผ่านใหม่ต้องมีอย่างน้อย 4 ตัว');
    if (newPassword !== confirmPassword) throw new Error('ยืนยันรหัสผ่านใหม่ไม่ตรงกัน');
    setBusy(elements.changePasswordButton, true, 'กำลังบันทึก...');
    const result = await api('changePassword', { currentPassword, newPassword });
    state.auth.user = result.user || { ...state.auth.user, mustChangePassword: false };
    saveAuth(state.auth);
    elements.changePasswordForm.reset();
    hidePasswordModal();
    toast('เปลี่ยนรหัสผ่านเรียบร้อยแล้ว');
  } catch (error) {
    toast(error.message, true);
  } finally {
    setBusy(elements.changePasswordButton, false, 'บันทึกรหัสผ่านใหม่');
  }
}

async function handleSubmitWork(event) {
  event.preventDefault();
  setBusy(elements.submitButton, true, 'กำลังส่งงาน...');

  try {
    const selectedFile = elements.submissionFile.files[0];
    if (!selectedFile) throw new Error('กรุณาอัปโหลดไฟล์ PDF');
    if (!isPdfFile(selectedFile)) throw new Error('อัปโหลดได้เฉพาะไฟล์ PDF เท่านั้น');
    const filePayload = selectedFile ? await readFilePayload(selectedFile) : {};

    const result = await api('submitWork', {
      projectId: elements.submitProject.value,
      workType: document.getElementById('workType').value,
      note: document.getElementById('studentNote').value.trim(),
      ...filePayload
    });
    elements.submitForm.reset();
    updateSelectedProjectTitle();
    toast(isDemoMode()
      ? `ส่งงานแล้ว สมาชิกในกลุ่มเห็นสถานะเดียวกัน${result.demoEmailSent ? ' · ส่งการ์ดสาธิตทางอีเมลแล้ว' : result.demoEmailError ? ' · อีเมลสาธิต: ' + result.demoEmailError : ''}`
      : `ส่งงานแล้ว สมาชิกในกลุ่มเห็นสถานะเดียวกัน · แจ้งอีเมลเพื่อน ${result.teammateEmailsSent || 0} คน`);
    await loadDashboard();
    switchView('overview');
  } catch (error) {
    toast(error.message, true);
  } finally {
    setBusy(elements.submitButton, false, 'ส่งงานให้อาจารย์');
    updateSelectedProjectTitle();
  }
}

async function reviewSubmission(form) {
  const submissionId = form.dataset.submissionId;
  const status = form.dataset.status;
  const note = form.querySelector('textarea').value.trim();
  if (status === 'ขอแก้ไข' && !note) return;
  const button = form.querySelector('[type="submit"]');
  const label = button.textContent;
  setBusy(button, true, 'กำลังบันทึก...');
  try {
    const result = await api('reviewSubmission', { submissionId, status, note });
    toast((status === 'อนุมัติ' ? 'อนุมัติงานแล้ว' : 'ส่งงานกลับให้นักเรียนแก้ไขแล้ว') +
      (result.demoEmailSent ? ' · ส่งการ์ดสาธิตทางอีเมลแล้ว' : result.demoEmailError ? ' · อีเมลสาธิต: ' + result.demoEmailError : ''));
    await loadDashboard();
  } catch (error) {
    toast(error.message, true);
    setBusy(button, false, label);
  }
}

async function handleReminder() {
  try {
    const result = await api('sendReminder', {});
    toast(isDemoMode() ? `แสดงรายการที่ต้องแจ้งเตือน ${result.count || 0} รายการ` : `ส่งอีเมลเตือนแล้ว ${result.count || 0} รายการ`);
  } catch (error) {
    toast(error.message, true);
  }
}

async function handleCreateUser(event) {
  event.preventDefault();
  try {
    const result = await api('createUser', {
      userId: document.getElementById('newUserId').value.trim(),
      password: document.getElementById('newPassword').value,
      role: document.getElementById('newRole').value,
      name: document.getElementById('newName').value.trim(),
      email: document.getElementById('newEmail').value.trim(),
      studentId: document.getElementById('newStudentId').value.trim(),
      school: document.getElementById('newSchool').value.trim()
    });
    elements.userForm.reset();
    renderCredentials(result.credentials ? [result.credentials] : []);
    toast(result.credentials?.generated ? 'เพิ่มผู้ใช้งานและ Gen Password แล้ว' : 'เพิ่มผู้ใช้งานแล้ว');
    await loadDashboard();
  } catch (error) {
    toast(error.message, true);
  }
}

async function handleGenerateStudentAccounts() {
  try {
    const result = await api('generateStudentAccounts', {});
    renderCredentials(result.credentials || []);
    toast(`Gen Password นักเรียนแล้ว ${result.credentials?.length || 0} บัญชี`);
    await loadDashboard();
  } catch (error) {
    toast(error.message, true);
  }
}

async function handleCreateProject(event) {
  event.preventDefault();
  try {
    await api('createProject', {
      projectId: document.getElementById('newProjectId').value.trim(),
      title: document.getElementById('newProjectTitle').value.trim(),
      studentIds: document.getElementById('newProjectStudents').value.trim(),
      studentNames: document.getElementById('newProjectStudentNames').value.trim(),
      advisorId: document.getElementById('newAdvisorId').value.trim(),
      coAdvisorId: document.getElementById('newCoAdvisorId').value.trim(),
      schoolAdvisorId: document.getElementById('newSchoolAdvisorId').value.trim(),
      school: document.getElementById('newProjectSchool').value.trim(),
      dueDate: document.getElementById('newDueDate').value
    });
    elements.projectForm.reset();
    toast('บันทึกโครงงานแล้ว');
    await loadDashboard();
  } catch (error) {
    toast(error.message, true);
  }
}

async function handleUpdateDeadline(event) {
  event.preventDefault();
  const button = document.getElementById('saveAllDeadlinesButton');
  if (button?.disabled) return;
  try {
    if (!elements.deadlineAt.value) throw new Error('กรุณากำหนดวันและเวลา');
    if (button) setBusy(button, true, 'กำลังบันทึกและส่งอีเมล…');
    const result = await api('updateAllDeadlines', {
      processId: elements.deadlineStage.value,
      dueDate: new Date(elements.deadlineAt.value).toISOString()
    });
    const message = isDemoMode() && PRESENTER_MODE
      ? `${result.alreadySent ? 'รายการนี้ส่งแล้ว ไม่ส่งซ้ำ' : 'บันทึกกำหนดส่งสาธิต'} ${result.updated || 0}/${result.total || 0} โครงงาน · เวลาสาธิต ${new Date(result.dueDate).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', dateStyle: 'short', timeStyle: 'short' })} · ส่งการ์ดอีเมลถึง tanapornr68@nu.ac.th ${result.demoEmailSent ? 'สำเร็จ' : 'ไม่สำเร็จ'} · Google Calendar ${result.calendarCreated ? 'สร้างแล้ว' : 'ยังไม่สำเร็จ'}${result.demoEmailError ? ` · ${result.demoEmailError}` : ''}`
      : `บันทึกกำหนดส่ง ${result.updated || 0}/${result.total || 0} โครงงาน · Calendar ${result.calendarCreated || 0} รายการ · อีเมลนักเรียนที่เชิญได้ ${result.calendarInvitees || 0} คน`;
    const resultBox = document.getElementById('bulkDeadlineResult');
    if (resultBox) {
      resultBox.textContent = result.failures?.length ? `${message} · มีปัญหา ${result.failures.length} โครงงาน: ${result.failures.map(item => item.projectId).join(', ')}` : message;
      resultBox.classList.remove('hidden');
    }
    toast(message, !!result.failures?.length || !!result.demoEmailError);
    if (button) button.textContent = '✓ บันทึกและส่งแล้ว';
    await loadDashboard();
  } catch (error) {
    toast(error.message, true);
    if (button) button.textContent = 'ลองบันทึกอีกครั้ง';
  } finally {
    if (button) button.disabled = false;
  }
}

function renderGroupConfig(config) {
  document.getElementById('groupStudentsEmail').value = config.students || '';
  document.getElementById('groupAdvisorsEmail').value = config.advisors || '';
  document.getElementById('groupAllEmail').value = config.all || '';
}

async function handleGroupConfig(event) {
  event.preventDefault();
  const button = event.target.querySelector('[type="submit"]');
  if (button.disabled) return;
  try {
    setBusy(button, true, 'กำลังบันทึก…');
    const config = await api('updateGroupConfig', {
      students: document.getElementById('groupStudentsEmail').value.trim(),
      advisors: document.getElementById('groupAdvisorsEmail').value.trim(),
      all: document.getElementById('groupAllEmail').value.trim()
    });
    state.dashboard.groupConfig = config;
    toast('บันทึกอีเมล Google Groups แล้ว');
  } catch (error) { toast(error.message, true); }
  finally { setBusy(button, false, 'บันทึกอีเมลกลุ่ม'); }
}

async function handleGroupNotice(event) {
  event.preventDefault();
  const button = event.target.querySelector('[type="submit"]');
  if (button.disabled) return;
  try {
    setBusy(button, true, 'กำลังส่งประกาศ…');
    const result = await api('sendGroupNotice', {
      group: document.getElementById('groupNoticeTarget').value,
      subject: document.getElementById('groupNoticeSubject').value.trim(),
      message: document.getElementById('groupNoticeMessage').value.trim(),
      dueDate: document.getElementById('groupNoticeAt').value ? new Date(document.getElementById('groupNoticeAt').value).toISOString() : ''
    });
    toast(isDemoMode() ? 'แสดงการส่งประกาศสาธิตแล้ว' : `ส่งประกาศถึง ${result.email} แล้ว${result.calendarCreated ? ' และสร้างกิจกรรม Calendar แล้ว' : ''}${result.calendarError ? ` · Calendar: ${result.calendarError}` : ''}`);
  } catch (error) { toast(error.message, true); }
  finally { setBusy(button, false, 'ส่งประกาศไปยัง Google Group'); }
}

async function handleInstallDeadlineAutomation() {
  try {
    const result = await api('installDeadlineAutomation', {});
    toast(isDemoMode() ? 'บันทึกการตั้งค่าแล้ว' : `เปิดระบบแจ้งเตือนอัตโนมัติแล้ว (${result.schedule || 'ทุกวัน'})`);
  } catch (error) {
    toast(error.message, true);
  }
}

async function handleScanDeadlines() {
  try {
    const result = await api('scanDeadlinesNow', {});
    toast(isDemoMode() ? 'สแกนกำหนดส่งเสร็จแล้ว' : `สแกนเสร็จ ส่งอีเมล ${result.sent || 0} ฉบับ`);
  } catch (error) {
    toast(error.message, true);
  }
}

async function handleRunOneMinuteDemo() {
  const button = elements.runOneMinuteDemoButton;
  const box = document.getElementById('oneMinuteDemoResult');
  if (!button || !box) return;
  button.disabled = true;
  box.textContent = 'กำลังเตรียมอีเมลและกิจกรรมปฏิทิน…';
  try {
    const result = await api('runOneMinuteDemo');
    const time = new Date(result.dueDate).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' });
    box.textContent = isDemoMode() && !PRESENTER_MODE
      ? `ตัวอย่างหน้าจอ · หากใช้บัญชีแอดมินในระบบปกติ ระบบจะส่งอีเมลและคำเชิญ Calendar ถึง ${result.recipient} สำหรับกำหนดส่ง ${time}`
      : `อีเมล: ${result.emailSent ? 'ส่งจากระบบแล้ว' : 'ส่งไม่สำเร็จ'} · ไฟล์ปฏิทิน: ${result.calendarAttachmentSent ? 'แนบไปกับอีเมลแล้ว' : 'ไม่สำเร็จ'} · Google Calendar: ${result.calendarCreated ? 'สร้างและส่งคำเชิญแล้ว' : 'ยังสร้างโดยตรงไม่ได้'} · เริ่ม ${time} · ผู้รับ ${result.recipient}${result.errors?.length ? ' · ' + result.errors.join(' · ') : ''}`;
    toast(isDemoMode() && !PRESENTER_MODE ? 'แสดงผลตัวอย่างแล้ว' : 'ดำเนินการสาธิตแล้ว', !!result.errors?.length);
  } catch (error) {
    box.textContent = error.message;
    toast(error.message, true);
  } finally {
    button.disabled = false;
  }
}

function renderCredentials(credentials) {
  if (!credentials.length) {
    elements.generatedCredential.classList.add('hidden');
    elements.generatedCredential.innerHTML = '';
    return;
  }

  elements.generatedCredential.classList.remove('hidden');
  elements.generatedCredential.innerHTML = `
    <strong>บัญชีที่สร้างล่าสุด</strong>
    <span>รหัสผ่านนักเรียนเป็นรหัสชั่วคราว 4 ตัว และต้องเปลี่ยนเมื่อเข้าใช้ครั้งแรก</span>
    ${credentials.map(item => `
      <div>
        ${escapeHtml(item.name || item.userId)}:
        USER <code>${escapeHtml(item.userId)}</code>
        PASS <code>${escapeHtml(item.password)}</code>
      </div>
    `).join('')}
  `;
}

function render() {
  const user = state.dashboard?.user || state.auth.user;
  const data = state.dashboard || {};
  const projects = data.projects || [];
  const submissions = data.submissions || [];
  const queue = data.reviewQueue || [];
  const visiblePending = ['advisor', 'co_advisor', 'school_advisor'].includes(user.role)
    ? latestSubmissions(submissions).filter(item => item.canViewFile !== false && ['ส่งแล้ว', 'รอตรวจ'].includes(item.status))
    : queue;

  elements.roleBadge.textContent = roleText[user.role] || user.role;
  elements.workspaceTitle.textContent = `สวัสดี ${user.name}`;
  elements.workspaceSubtitle.textContent = getSubtitle(user.role);
  elements.userName.textContent = user.name;
  elements.userEmail.textContent = user.role === 'student'
    ? (user.school || user.email || `รหัส ${user.studentId || user.userId || '-'}`)
    : (user.email || user.userId || '-');
  renderProfileShell(user, projects);
  applyStudentShell(user.role);
  renderAdvisorNavigation(user, visiblePending);

  if (user.role === 'student') {
    renderStudentDashboard(data);
    renderStudentHistory(projects, submissions);
    renderAccountSettings(user);
    renderStudentNavigationBadges(projects, submissions);
  } else {
    renderStats(data.stats || deriveStats(projects, submissions, queue), projects, submissions);
    renderNotificationSummary(data.notificationSummary, projects);
    if (user.role === 'admin') { renderAdminOverview(data); renderGroupConfig(data.groupConfig || {}); }
    renderProjects(projects);
    renderSubmissions(submissions, projects);
    renderAdvisorOverview(user, projects, visiblePending);
    renderAdvisorHistory(user, submissions);
    renderAccountSettings(user);
  }
  renderReviewQueue(visiblePending);
  renderSubmitOptions(projects);
  organizeAdminPanels();
  renderDeadlineOptions(projects);
  applyRoleVisibility(user.role);
  applyDefaultView();
}

function organizeAdminPanels() {
  const adminPanel = document.getElementById('adminPanel');
  if (!adminPanel) return;
  if (state.auth?.user?.role === 'admin') {
    const status = document.getElementById('statusPanel');
    const submissionCard = elements.submissionList?.closest('.panel-card');
    if (status && submissionCard && submissionCard.parentElement !== status) status.appendChild(submissionCard);
    document.getElementById('advisorFocus')?.remove();
    document.getElementById('advisorHomeQueue')?.remove();
    document.getElementById('advisorMore')?.remove();
    if (elements.notificationSummary?.parentElement !== adminPanel) adminPanel.appendChild(elements.notificationSummary);
  }
  for (const [view, formId] of [['accounts', 'userForm'], ['projects', 'projectForm'], ['deadlines', 'deadlineForm']]) {
    let panel = document.getElementById(`${view}Panel`);
    if (!panel) {
      panel = document.createElement('section');
      panel.id = `${view}Panel`;
      panel.className = 'view-panel hidden admin-form-page';
      adminPanel.after(panel);
    }
    const card = document.getElementById(formId)?.closest('.panel-card');
    if (card && card.parentElement !== panel) panel.appendChild(card);
  }
  adminPanel.querySelector('.two-column')?.remove();
}

function applyStudentShell(role) {
  const isStudent = role === 'student';
  const isAdvisor = ['advisor', 'co_advisor', 'school_advisor'].includes(role);
  elements.appView.classList.toggle('student-shell', isStudent);
  document.body.classList.toggle('student-page', isStudent);
  document.body.classList.toggle('advisor-page', isAdvisor);
  updateStudentNavigation(isStudent);
  updateStudentBrand(isStudent);
}

function updateStudentNavigation(isStudent) {
  const nav = document.querySelector('.nav-list');
  if (!nav) return;
  nav.classList.toggle('student-nav', isStudent);
  if (!isStudent) {
    document.querySelectorAll('[data-student-extra-nav]').forEach(item => item.remove());
    const overview = nav.querySelector('[data-view="overview"]');
    const submit = nav.querySelector('[data-view="submit"]');
    if (overview) overview.textContent = 'หน้าแรก';
    if (submit) submit.textContent = 'ส่งงาน';
    return;
  }

  const labels = {
    overview: 'หน้าแรก',
    submit: 'งานที่ต้องส่ง'
  };
  Object.entries(labels).forEach(([view, label]) => {
    const button = nav.querySelector(`[data-view="${view}"]`);
    if (button) button.textContent = label;
  });

  nav.querySelector('[data-view="review"]')?.classList.add('hidden');
  nav.querySelector('[data-view="admin"]')?.classList.add('hidden');
  for (const [view, label] of [['history', 'ประวัติส่งคืนแก้ไข'], ['settings', 'ตั้งค่าบัญชี']]) {
    let button = nav.querySelector(`[data-view="${view}"]`);
    if (!button) {
      button = document.createElement('button');
      button.className = 'nav-item';
      button.dataset.view = view;
      button.addEventListener('click', () => switchView(view));
      nav.appendChild(button);
    }
    button.textContent = label;
    button.classList.remove('hidden');
  }
}

function renderStudentNavigationBadges(projects, submissions) {
  const workButton = document.querySelector('.nav-list [data-view="submit"]');
  const historyButton = document.querySelector('.nav-list [data-view="history"]');
  const actionProjects = projects.filter(project => {
    const step = project.progressCurrent || {};
    return step.processId && !['submitted', 'reviewing', 'approved', 'completed'].includes(step.status);
  });
  const workSignature = actionProjects.map(project => `${project.projectId}:${project.progressCurrent.processId}:${project.progressCurrent.status}:${project.progressCurrent.dueDate || ''}`).sort().join('|');
  const revisions = latestSubmissions(submissions).filter(item => item.status === 'ขอแก้ไข');
  const historySignature = revisions.map(item => `${item.submissionId}:${item.updatedAt || item.createdAt || ''}`).sort().join('|');
  state.studentBadgeSignatures = { submit: workSignature, history: historySignature };
  const workUnread = workSignature && localStorage.getItem(studentBadgeKey('submit')) !== workSignature;
  const historyUnread = historySignature && localStorage.getItem(studentBadgeKey('history')) !== historySignature;
  if (workButton) workButton.innerHTML = `งานที่ต้องส่ง${workUnread ? '<span class="student-nav-task" aria-label="มีงานใหม่ที่ต้องดู">ต้องทำ</span>' : ''}`;
  if (historyButton) historyButton.innerHTML = `ประวัติส่งคืนแก้ไข${historyUnread ? `<span class="student-nav-revisions" aria-label="มีงานส่งคืนให้ดู ${revisions.length} รายการ">${escapeHtml(revisions.length)}</span>` : ''}`;
}

function studentBadgeKey(view) {
  const user = state.auth?.user || {};
  return `projectflow_${REQUESTED_DEMO ? 'demo' : 'live'}_seen_${user.studentId || user.userId || ''}_${view}`;
}

function updateStudentBrand(isStudent) {
  // The same institutional identity is shown for every role.
}

function renderStats(stats, projects = [], submissions = []) {
  const advisorView = ['advisor', 'co_advisor', 'school_advisor'].includes(state.auth?.user?.role);
  const adminView = state.auth?.user?.role === 'admin';
  const completed = projects.filter(isProjectCompleted).length;
  const pendingReview = latestSubmissions(submissions).filter(item => ['ส่งแล้ว', 'รอตรวจ'].includes(item.status)).length;
  const items = adminView ? [
    ['โครงงานทั้งหมด', projects.length],
    ['กำลังติดตาม', projects.length - completed],
    ['เสร็จสมบูรณ์', completed],
    ['งานรอตรวจ', pendingReview]
  ] : advisorView ? [
    ['โครงงานที่ดูแล', stats.projects || 0],
    ['งานที่รอตรวจ', stats.pending || 0]
  ] : [
    ['โครงงาน', stats.projects || 0],
    ['ส่งแล้ว', stats.submitted || 0],
    ['รอตรวจ', stats.pending || 0],
    ['อนุมัติแล้ว', stats.approved || 0]
  ];

  elements.statsGrid.innerHTML = items.map(([label, value]) => `
    <div class="stat-card">
      <span>${escapeHtml(label)}</span>
      <strong>${escapeHtml(value)}</strong>
    </div>
  `).join('');
}

function renderAdvisorOverview(user, projects, queue) {
  if (!['advisor', 'co_advisor', 'school_advisor'].includes(user.role)) return;
  const overview = document.getElementById('overviewPanel');
  if (!overview) return;
  overview.classList.add('advisor-overview');
  let focus = document.getElementById('advisorFocus');
  if (!focus) {
    focus = document.createElement('section');
    focus.id = 'advisorFocus';
    focus.className = 'advisor-focus';
    overview.insertBefore(focus, elements.statsGrid);
  }
  const count = queue.length;
  const actionable = queue.filter(item => item.canReview).length;
  focus.innerHTML = count ? `
    <div><span>${actionable ? 'สิ่งที่ต้องทำ' : 'งานใหม่ในโครงงานที่ดูแล'}</span><strong>${actionable ? `งานรอตรวจ ${escapeHtml(actionable)} รายการ` : `งานส่งใหม่ ${escapeHtml(count)} รายการ`}</strong><p>${actionable ? 'เปิดไฟล์ล่าสุด แล้วอนุมัติหรือส่งแก้ไขได้จากหน้าแรก' : 'เปิดไฟล์ ดูสถานะ และอ่านประวัติการส่งแก้ไขได้'}</p></div>
  ` : `
    <div><span>สถานะวันนี้</span><strong>ยังไม่มีงานที่ต้องตรวจ</strong><p>ดูสถานะและไฟล์ของ ${escapeHtml(projects.length)} โครงงานที่ดูแลได้ด้านล่าง</p></div>
  `;
  let homeQueue = document.getElementById('advisorHomeQueue');
  if (!homeQueue) {
    homeQueue = document.createElement('section');
    homeQueue.id = 'advisorHomeQueue';
    homeQueue.className = 'advisor-home-queue';
    focus.after(homeQueue);
  }
  homeQueue.innerHTML = count ? `<div class="advisor-home-queue-head"><h2>งานส่งใหม่ในโครงงานที่ดูแล</h2><span>${escapeHtml(count)} รายการ</span></div><div class="review-grid">${queue.map(reviewCardMarkup).join('')}</div>` : '';
  homeQueue.hidden = !count;
  let more = document.getElementById('advisorMore');
  if (!more) {
    more = document.createElement('details');
    more.id = 'advisorMore';
    more.className = 'advisor-more';
    more.innerHTML = '<summary>ดูประวัติการส่งงานและการแจ้งเตือน</summary>';
    overview.appendChild(more);
  }
  const submissionCard = elements.submissionList?.closest('.panel-card');
  if (submissionCard && submissionCard.parentElement !== more) more.appendChild(submissionCard);
  elements.notificationSummary?.classList.add('hidden');
  more.hidden = true;
}

function renderAdvisorNavigation(user, queue) {
  const isAdvisor = ['advisor', 'co_advisor', 'school_advisor'].includes(user.role);
  const nav = document.querySelector('.nav-list');
  if (!nav) return;
  nav.querySelector('[data-view="overview"]').textContent = 'หน้าแรก';
  nav.querySelector('[data-view="review"]').innerHTML = isAdvisor
    ? `งานส่งใหม่ <span class="nav-count">${escapeHtml(queue.length)}</span>` : 'ตรวจงาน';
  for (const [view, label] of [['history', user.role === 'student' ? 'ประวัติส่งคืนแก้ไข' : 'ประวัติการตรวจ'], ['settings', 'ตั้งค่าบัญชี']]) {
    let button = nav.querySelector(`[data-view="${view}"]`);
    if (!button) {
      button = document.createElement('button');
      button.className = 'nav-item';
      button.dataset.view = view;
      button.addEventListener('click', () => switchView(view));
      nav.appendChild(button);
    }
    button.textContent = label;
    button.classList.toggle('hidden', !isAdvisor && user.role !== 'student');
  }
  document.getElementById('reviewBell')?.remove();
  if (isAdvisor) elements.workspaceSubtitle.textContent = 'ติดตามโครงงาน ตรวจงาน และดูผลการส่งแก้ไข';
  elements.reminderButton?.classList.toggle('hidden', isAdvisor);
  const reviewDescription = document.querySelector('#reviewPanel .section-head p');
  if (reviewDescription && isAdvisor) reviewDescription.textContent = 'เปิดไฟล์ล่าสุดและดูสถานะ · ที่ปรึกษาหลักจึงอนุมัติหรือส่งกลับให้แก้ไขได้';
}

function ensureAdvisorPanel(id, title) {
  let panel = document.getElementById(`${id}Panel`);
  if (!panel) {
    panel = document.createElement('section');
    panel.id = `${id}Panel`;
    panel.className = 'view-panel hidden';
    document.getElementById('overviewPanel').after(panel);
  }
  panel.innerHTML = `<article class="glass-card panel-card wide-card"><div class="section-head"><div><h2>${title}</h2></div></div><div class="advisor-panel-body"></div></article>`;
  return panel.querySelector('.advisor-panel-body');
}

function renderAdvisorHistory(user, submissions) {
  if (!['advisor', 'co_advisor', 'school_advisor'].includes(user.role)) return;
  const body = ensureAdvisorPanel('history', 'ประวัติการส่งงานและผลตรวจ');
  const groups = new Map();
  for (const item of submissions) {
    const key = `${item.projectId || ''}|${submissionStageId(item)}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  const sortedGroups = [...groups.values()].sort((a, b) =>
    new Date(b[0].createdAt || b[0].updatedAt || 0) - new Date(a[0].createdAt || a[0].updatedAt || 0)
  );
  body.innerHTML = sortedGroups.length ? `<div class="history-groups">${sortedGroups.map(items => {
    items.sort((a, b) => new Date(a.createdAt || a.updatedAt || 0) - new Date(b.createdAt || b.updatedAt || 0));
    const latest = items[items.length - 1];
    return `<section class="history-group">
      <div class="history-group-head"><div><small>${escapeHtml(latest.projectId || '')} · ${escapeHtml(latest.workType || '')}</small><h3>${escapeHtml(latest.projectTitle || latest.title || latest.projectId || 'งานโครงงาน')}</h3><span>ส่งแล้ว ${items.length} ครั้ง</span></div><span class="pill ${statusClass(latest.status)}">${escapeHtml(displaySubmissionStatus(latest.status))}</span></div>
      <ol class="history-rounds">${items.map((item, index) => `<li class="history-round">
        <div class="history-round-marker">${index + 1}</div><div class="history-round-content">
          <div class="history-round-top"><strong>ส่งครั้งที่ ${index + 1}</strong><span>${escapeHtml(formatDate(item.createdAt || item.updatedAt))}</span></div>
          <p>นักเรียนส่งไฟล์${item.note ? ` · หมายเหตุ: ${escapeHtml(item.note)}` : ''}</p>
          ${item.canViewFile !== false && item.fileUrl ? `<a href="${escapeAttribute(item.fileUrl)}" target="_blank" rel="noopener">เปิดไฟล์ครั้งที่ ${index + 1}</a>` : ''}
          ${['อนุมัติ', 'ขอแก้ไข'].includes(item.status) ? `<div class="history-review"><span class="pill ${statusClass(item.status)}">${escapeHtml(displaySubmissionStatus(item.status))}</span><strong>${escapeHtml(item.reviewerName || 'อาจารย์ที่ปรึกษาหลัก')}</strong><small>${escapeHtml(formatDate(item.updatedAt || item.createdAt))}</small><p>${item.reviewerNote ? escapeHtml(item.reviewerNote) : 'ไม่มีข้อความเพิ่มเติมจากอาจารย์'}</p></div>` : '<div class="history-waiting">รออาจารย์ตรวจ</div>'}
        </div>
      </li>`).join('')}</ol>
    </section>`;
  }).join('')}</div>` : emptyState('ยังไม่มีประวัติการส่งงาน');
}

function renderAccountSettings(user) {
  if (!['advisor', 'co_advisor', 'school_advisor', 'student'].includes(user.role)) return;
  const body = ensureAdvisorPanel('settings', 'ตั้งค่าบัญชี');
  body.innerHTML = `<div class="settings-profile">${avatarMarkup(user.photoUrl, user.name, 'settings-avatar')}<div><strong>${escapeHtml(user.name || '')}</strong><small>${escapeHtml(roleText[user.role] || '')}</small><button type="button" class="secondary-button" data-change-photo>เปลี่ยนรูป</button></div></div>
    <form id="accountSettingsForm" class="settings-form"><label>อีเมล<input name="email" type="email" value="${escapeAttribute(user.email || '')}" autocomplete="email"></label><label>เบอร์โทรศัพท์<input name="phone" type="tel" value="${escapeAttribute(user.phone || '')}" autocomplete="tel"></label><button class="primary-button" type="submit">บันทึกข้อมูลติดต่อ</button></form>
    <div class="settings-password"><div><strong>รหัสผ่าน</strong><p>เปลี่ยนรหัสผ่านสำหรับเข้าระบบ</p></div><button type="button" class="secondary-button" data-open-password-modal>เปลี่ยนรหัสผ่าน</button></div>`;
}

async function handleAccountSettings(event) {
  event.preventDefault();
  const form = event.target;
  const button = form.querySelector('[type="submit"]');
  setBusy(button, true, 'กำลังบันทึก...');
  try {
    const result = await api('updateProfile', { email: form.elements.email.value.trim(), phone: form.elements.phone.value.trim() });
    state.auth.user = result.user;
    if (state.dashboard) state.dashboard.user = result.user;
    saveAuth(state.auth);
    render();
    toast('บันทึกข้อมูลติดต่อแล้ว');
  } catch (error) {
    toast(error.message, true);
    setBusy(button, false, 'บันทึกข้อมูลติดต่อ');
  }
}

function renderNotificationSummary(summary, projects = []) {
  if (!elements.notificationSummary) return;
  const data = summary || { people: 0, deliveries: 0, sevenDays: 0, threeDays: 0, recent: [] };
  const recent = Array.isArray(data.recent) ? data.recent : [];
  const projectMap = Object.fromEntries(projects.map(project => [project.projectId, project]));
  const stageTitles = { progress_1: 'รายงานความก้าวหน้า', proposal: 'โครงร่างโครงงาน', final_report: 'รายงานฉบับสมบูรณ์' };
  elements.notificationSummary.innerHTML = `
    <div class="section-head"><div><span class="eyebrow">การแจ้งเตือน</span><h2>สรุปการแจ้งเตือนกำหนดส่ง</h2><p>รายการแจ้งเตือนและผู้รับในโครงงานที่ดูแล</p></div></div>
    <div class="notification-metrics">
      <div><span>ผู้รับไม่ซ้ำ</span><strong>${escapeHtml(data.people || 0)}</strong><small>คน</small></div>
      <div><span>อีเมลที่ส่ง</span><strong>${escapeHtml(data.deliveries || 0)}</strong><small>ครั้ง</small></div>
      <div><span>ก่อนกำหนด 7 วัน</span><strong>${escapeHtml(data.sevenDays || 0)}</strong><small>ฉบับ</small></div>
      <div><span>ก่อนกำหนด 3 วัน</span><strong>${escapeHtml(data.threeDays || 0)}</strong><small>ฉบับ</small></div>
    </div>
    <details class="notification-template"><summary>ดูตัวอย่างการ์ดอีเมล</summary><div><p>ตัวอย่างอีเมลที่ระบบส่งตามเหตุการณ์</p><a href="email-preview-deadline-7.html" target="_blank" rel="noopener">เอไอเอเจนต์เตือนก่อนกำหนด 7 วัน →</a><br><a href="email-preview-deadline-3.html" target="_blank" rel="noopener">เอไอเอเจนต์เตือนก่อนกำหนด 3 วัน →</a><br><a href="email-preview-main-advisor.html" target="_blank" rel="noopener">งานใหม่: อาจารย์ที่ปรึกษาหลัก →</a><br><a href="email-preview-co-advisor.html" target="_blank" rel="noopener">งานใหม่: อาจารย์ที่ปรึกษาร่วม →</a><br><a href="email-preview-school-advisor.html" target="_blank" rel="noopener">งานใหม่: อาจารย์ที่ปรึกษาโรงเรียน →</a><br><a href="email-preview.html" target="_blank" rel="noopener">เพื่อนร่วมกลุ่มส่งงาน →</a><br><a href="email-preview-revision.html" target="_blank" rel="noopener">ส่งกลับให้แก้ไข: นักเรียน →</a><br><a href="email-preview-approval.html" target="_blank" rel="noopener">อนุมัติ: นักเรียน →</a><br><a href="email-preview-teacher-revision.html" target="_blank" rel="noopener">ส่งกลับให้แก้ไข: อาจารย์ร่วม / โรงเรียน →</a><br><a href="email-preview-teacher-approval.html" target="_blank" rel="noopener">อนุมัติ: อาจารย์ร่วม / โรงเรียน →</a><small>ข้อมูลตัวอย่าง · อีเมลจริงส่งเฉพาะบัญชีที่มีที่อยู่อีเมลในระบบ</small></div></details>
    <div class="notification-history-head"><h3>ประวัติการแจ้งเตือนทั้งหมด</h3><span>${escapeHtml(recent.length)} รายการ</span></div>
    ${recent.length ? `<div class="notification-card-grid">${recent.map(item => {
      const project = projectMap[item.projectId] || {};
      const recipients = (item.recipients || []).map(email => {
        const key = String(email).toLowerCase();
        const student = (project.students || []).find(person => String(person.email || '').toLowerCase() === key);
        const advisor = (project.advisorProfiles || []).find(person => String(person.email || '').toLowerCase() === key);
        return { email, name: student?.name || advisor?.name || email, role: student ? 'นักเรียน' : (advisor?.role || 'ผู้รับอื่น') };
      });
      const studentCount = recipients.filter(person => person.role === 'นักเรียน').length;
      const teacherCount = recipients.filter(person => person.role.startsWith('อาจารย์')).length;
      return `
      <article class="notification-card ${item.kind === 'review_result' ? (item.resultStatus === 'อนุมัติ' ? 'is-approved' : item.resultStatus === 'ขอแก้ไข' ? 'is-revision' : '') : ''}">
        <div class="notification-card-top"><span class="notification-day">${item.kind === 'teammate' ? 'แจ้งเพื่อนร่วมกลุ่ม' : item.kind === 'review' ? 'แจ้งอาจารย์ตรวจงาน' : item.kind === 'review_result' ? (item.resultStatus === 'อนุมัติ' ? 'อนุมัติแล้ว' : item.resultStatus === 'ขอแก้ไข' ? 'ส่งกลับให้แก้ไข' : 'แจ้งผลตรวจ') : `ก่อนกำหนด ${escapeHtml(item.daysBefore || '-')} วัน`}</span><span class="notification-sent">บันทึกแล้ว</span></div>
        <strong>${escapeHtml(project.title || item.projectId || '-')}</strong>
        <small>${escapeHtml(item.projectId || '-')} · ${escapeHtml(stageTitles[item.processId] || item.processId || '-')}</small>
        <div class="notification-audience"><span>นักเรียน ${studentCount} คน</span><span>อาจารย์ ${teacherCount} คน</span></div>
        <div class="notification-card-foot"><span>ส่งถึง ${escapeHtml(recipients.length)} คน</span><time>${escapeHtml(formatDate(item.sentAt))}</time></div>
        <details><summary>ดูผู้รับอีเมล</summary><ul>${recipients.map(person => `<li><b>${escapeHtml(person.role)}</b> ${escapeHtml(person.name)}<small>${escapeHtml(person.email)}</small></li>`).join('')}</ul></details>
      </article>
    `; }).join('')}</div>` : '<p class="notification-empty">ยังไม่มีการแจ้งเตือนที่ส่งสำเร็จ เมื่อกำหนดเวลาและเติมอีเมลผู้รับ ประวัติจะปรากฏที่นี่</p>'}
  `;
}

function renderAdminOverview(data) {
  const target = document.getElementById('adminOverview');
  if (!target) return;
  const projects = data.projects || [];
  const missing = projects.filter(project => {
    const step = project.progressCurrent || {};
    return step.processId && ['not_started', 'in_progress', 'revision'].includes(step.status);
  });
  const notSubmitted = projects.filter(project => ['not_started', 'in_progress'].includes(project.progressCurrent?.status));
  const needsRevision = projects.filter(project => project.progressCurrent?.status === 'revision');
  const notSubmittedIds = new Set(notSubmitted.flatMap(project => splitValues(project.studentIds)));
  const revisionIds = new Set(needsRevision.flatMap(project => splitValues(project.studentIds)));
  const summary = data.notificationSummary || {};
  const missingEmails = new Set(projects.flatMap(project => project.students || []).filter(student => !student.email).map(student => student.studentId)).size;
  target.innerHTML = `
    <div class="section-head"><div><span class="eyebrow">Admin dashboard</span><h2>ภาพรวมการติดตามงาน ${projects.length} โครงงาน</h2><p>ติดตามสถานะโครงงาน กำหนดส่ง และการแจ้งเตือน</p></div></div>
    <div class="admin-actions"><button type="button" data-switch-view="deadlines">กำหนดส่งทุกโครงงาน</button><button type="button" data-switch-view="accounts">จัดการผู้ใช้งาน</button><button type="button" data-switch-view="projects">ลงทะเบียนโครงงาน</button></div>
    <div class="admin-metrics">
      <div><small>ส่งแจ้งเตือนแล้ว</small><strong>${escapeHtml(summary.people || 0)}</strong><span>ผู้รับไม่ซ้ำ · ${escapeHtml(summary.deliveries || 0)} อีเมล</span></div>
      <div><small>ยังไม่ได้ส่งงานระยะปัจจุบัน</small><strong>${notSubmittedIds.size}</strong><span>${notSubmitted.length} โครงงาน</span></div>
      <div><small>รอส่งฉบับแก้ไข</small><strong>${revisionIds.size}</strong><span>${needsRevision.length} โครงงาน</span></div>
      <div><small>ยังไม่มีอีเมลในข้อมูลโครงงาน</small><strong>${missingEmails}</strong><span>ต้องเติมอีเมล NU ก่อนส่งคำเชิญ</span></div>
    </div>
    <h3>โครงงานที่รอส่งงานหรือส่งฉบับแก้ไข</h3>
    <div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>รหัสโครงงาน</th><th>โครงงาน</th><th>งานที่ต้องส่ง</th><th>นักเรียน</th><th>กำหนดส่ง</th></tr></thead><tbody>
      ${missing.map(project => `<tr><td><strong>${escapeHtml(project.projectId)}</strong></td><td>${escapeHtml(project.title || '-')}</td><td>${escapeHtml(project.progressCurrent.title || '-')}<br><small>${project.progressCurrent.status === 'revision' ? 'รอส่งฉบับแก้ไข' : 'ยังไม่ได้ส่ง'}</small></td><td>${escapeHtml((project.students || []).map(student => student.name).join(', ') || project.studentNames || '-')}</td><td>${escapeHtml(project.progressCurrent.dueDate ? formatDate(project.progressCurrent.dueDate) : 'ยังไม่กำหนด')}</td></tr>`).join('') || '<tr><td colspan="5">ไม่มีโครงงานที่รอส่ง</td></tr>'}
    </tbody></table></div>
  `;
}

function renderStudentDashboard(data) {
  const user = data.user || state.auth.user || {};
  const projects = data.projects || [];
  const submissions = data.submissions || [];
  const project = projects[0] || {};
  const overviewPanel = document.getElementById('overviewPanel');
  if (!overviewPanel) return;

  const displayName = user.name || 'นักเรียน';
  const summary = studentSubmissionSummary(submissions);
  const current = project.progressCurrent || {};
  const nextDue = current.dueDate ? formatDate(current.dueDate) : 'ยังไม่กำหนด';
  overviewPanel.innerHTML = `
    <div class="student-dashboard">
      <section class="student-greeting">
        <div><p>หน้าของฉัน</p><h1>สวัสดี ${escapeHtml(displayName)}</h1><strong>ติดตามโครงงานและงานที่ต้องส่ง</strong></div>
        <span class="student-home-id">${escapeHtml(user.studentId || user.userId || '')}</span>
      </section>

      ${studentHomePeople(project, user)}
      ${studentNextAction(project, submissions, user)}
      <section class="student-home-metrics" aria-label="สรุปงาน">
        <article><span>ส่งแล้ว</span><strong>${escapeHtml(summary.sent)}</strong><small>รายการ</small></article>
        <article><span>รอตรวจ</span><strong>${escapeHtml(summary.pending)}</strong><small>รายการ</small></article>
        <article><span>ยังไม่ส่ง</span><strong>${escapeHtml(summary.missing)}</strong><small>รายการ</small></article>
      </section>
      <section class="student-home-bottom">
        <article class="student-home-project">
          <span class="student-home-kicker">โครงงานของฉัน</span>
          <h2>${escapeHtml(project.title || 'ยังไม่มีโครงงาน')}</h2>
          <p>${escapeHtml(project.projectId || '')}</p>
          <button type="button" data-switch-view="submit">ดูงานทั้ง 3 ระยะ <span aria-hidden="true">→</span></button>
        </article>
        <article class="student-home-deadline">
          <span class="student-home-kicker">กำหนดส่งถัดไป</span>
          <strong>${escapeHtml(nextDue)}</strong>
          <p>${escapeHtml(current.title || 'รอประกาศระยะงานถัดไป')}</p>
          <button type="button" data-switch-view="submit">ไปหน้างานที่ต้องส่ง <span aria-hidden="true">→</span></button>
        </article>
      </section>
    </div>
  `;
  const submitPanel = document.getElementById('submitPanel');
  let stageList = document.getElementById('studentStageList');
  if (!stageList && submitPanel) {
    stageList = document.createElement('div');
    stageList.id = 'studentStageList';
    submitPanel.prepend(stageList);
  }
  if (stageList) stageList.innerHTML = studentSubmissionTable(submissions, project) + studentCalendarPanel(project);
}

function studentHomePeople(project, user) {
  if (!project.projectId) return '';
  const students = projectStudentsForDashboard(project, user);
  const advisors = projectAdvisorsForDashboard(project);
  const currentId = String(user.studentId || user.userId || '');
  const classmates = students.map((student, index) => ({ student, index })).filter(({ student }) => {
    const studentId = String(student.studentId || student.userId || '');
    return currentId && studentId ? studentId !== currentId : String(student.name || '').trim() !== String(user.name || '').trim();
  });
  const studentRows = classmates.map(({ student, index }) => studentHomePerson(student, index, 'student', 'เพื่อนร่วมโครงงาน')).join('');
  const advisorRows = advisors.map((advisor, index) => studentHomePerson(advisor, index, 'advisor', advisor.role || 'อาจารย์ที่ปรึกษา')).join('');
  return `<section class="student-home-people" aria-label="คนในโครงงาน">
    <article class="student-home-people-card student-home-team-card"><div class="student-home-people-head"><span>สมาชิกในกลุ่ม</span><small>${escapeHtml(classmates.length)} คน</small></div><div class="student-home-people-list">${studentRows || '<p>ยังไม่มีเพื่อนร่วมโครงงาน</p>'}</div><div class="student-home-team-foot">ทำโครงงานร่วมกัน <strong>${escapeHtml(project.projectId)}</strong></div></article>
    <article class="student-home-people-card"><div class="student-home-people-head"><span>อาจารย์ที่ปรึกษา</span><small>${escapeHtml(advisors.length)} คน</small></div><div class="student-home-people-list">${advisorRows || '<p>ยังไม่มีข้อมูลอาจารย์</p>'}</div></article>
  </section>`;
}

function studentHomePerson(person, index, type, role) {
  const name = person.name || person.studentId || person.userId || 'ยังไม่ระบุชื่อ';
  return `<button class="student-home-person" type="button" data-open-person data-person-type="${type}" data-person-index="${index}" aria-label="ดูข้อมูล ${escapeAttribute(name)}">
    ${avatarMarkup(person.photoUrl, name, 'student-home-avatar')}
    <span><strong>${escapeHtml(name)}</strong><small>${escapeHtml(role)}</small></span><span class="student-home-chevron" aria-hidden="true">›</span>
  </button>`;
}

function renderStudentHistory(projects, submissions) {
  const body = ensureAdvisorPanel('history', 'ประวัติการส่งและผลตรวจ');
  const history = projects.map(project => studentReviewHistory(project, submissions)).filter(Boolean).join('');
  body.innerHTML = history || emptyState('ยังไม่มีประวัติการส่งงาน');
}

function studentNextAction(project, submissions = [], user = {}) {
  if (!project?.projectId) return '';
  const step = project.progressCurrent || {};
  const due = step.dueDate ? `กำหนด ${formatDate(step.dueDate)}` : '';
  if (step.status === 'revision') {
    const latest = latestSubmissions(submissions).find(item => item.projectId === project.projectId && submissionStageId(item) === step.processId);
    return `<div class="next-action-card"><div><span>สิ่งที่ควรทำต่อ</span><strong>อาจารย์ส่งงานกลับให้แก้ไข</strong><small>${escapeHtml(latest?.reviewerNote || 'อ่านคำแนะนำด้านล่าง แล้วส่งไฟล์ฉบับใหม่')}</small></div><button type="button" data-switch-view="submit">ส่งฉบับแก้ไข</button></div>`;
  }
  if (['reviewing', 'submitted'].includes(step.status)) {
    const latest = latestSubmissions(submissions).find(item => item.projectId === project.projectId && submissionStageId(item) === step.processId);
    const isTeammate = latest && String(latest.studentId || '') !== String(user.studentId || user.userId || '');
    const sender = latest?.studentNames || latest?.studentId || 'สมาชิกในกลุ่ม';
    return `<div class="next-action-card is-waiting"><div><span>สถานะล่าสุด</span><strong>${isTeammate ? `${escapeHtml(sender)} ส่งงานแล้ว` : 'ส่งงานแล้ว'} รออาจารย์ที่ปรึกษาหลักตรวจ</strong><small>${escapeHtml(step.title || 'งานโครงงาน')}${latest ? ` · ส่งโดย ${escapeHtml(sender)}` : ''}${due ? ` · ${escapeHtml(due)}` : ''}</small></div></div>`;
  }
  if (!step.processId) {
    return '<div class="next-action-card is-waiting"><div><span>สถานะล่าสุด</span><strong>ครบทุกระยะแล้ว</strong><small>ติดตามผลสรุปได้จากรายการส่งงาน</small></div></div>';
  }
  return `<div class="next-action-card"><div><span>สิ่งที่ควรทำต่อ</span><strong>ส่ง${escapeHtml(step.title || 'งานโครงงาน')}</strong><small>${escapeHtml(due || 'ดูรายละเอียดและเตรียมไฟล์ PDF')}</small></div><button type="button" data-switch-view="submit">ไปส่งงาน</button></div>`;
}

function studentRevisionFeedback(project, submissions) {
  const current = project?.progressCurrent || {};
  const latest = latestSubmissions(submissions).find(item => item.projectId === project.projectId && submissionStageId(item) === current.processId);
  if (latest?.status !== 'ขอแก้ไข') return '';
  return `<section id="studentFeedback" class="student-feedback-card">
    <span>คำแนะนำจากอาจารย์ที่ปรึกษาหลัก</span>
    <h2>กรุณาแก้ไข${escapeHtml(latest.workType || current.title || 'งานโครงงาน')}</h2>
    <p>${escapeHtml(latest.reviewerNote || 'อาจารย์ส่งงานกลับให้แก้ไข กรุณาติดต่ออาจารย์เพื่อสอบถามรายละเอียด')}</p>
    <small>${escapeHtml(latest.reviewerName || 'อาจารย์ที่ปรึกษาหลัก')} · ${escapeHtml(formatDate(latest.updatedAt || latest.createdAt))}</small>
    <div class="student-feedback-actions">${latest.canViewFile !== false && latest.fileUrl ? `<a href="${escapeAttribute(latest.fileUrl)}" target="_blank" rel="noopener">เปิดไฟล์ที่ต้องแก้</a>` : ''}<button type="button" data-switch-view="submit">ส่งไฟล์ฉบับแก้ไข</button></div>
  </section>`;
}

function studentReviewHistory(project, submissions) {
  if (!project?.projectId) return '';
  const items = submissions.filter(item => item.projectId === project.projectId)
    .sort((a, b) => new Date(a.createdAt || a.updatedAt || 0) - new Date(b.createdAt || b.updatedAt || 0));
  if (!items.length) return '';
  const counts = {};
  return `<section class="student-review-history"><h2>${escapeHtml(project.title || project.projectId)} · ${escapeHtml(project.projectId)}</h2><div class="student-history-list">${items.map(item => {
    const stage = submissionStageId(item);
    counts[stage] = (counts[stage] || 0) + 1;
    return `<article class="student-history-item"><div class="student-history-head"><strong>${escapeHtml(item.workType || 'งานโครงงาน')} · ส่งครั้งที่ ${counts[stage]}</strong><span class="pill ${statusClass(item.status)}">${escapeHtml(displaySubmissionStatus(item.status))}</span></div>
      <small>ส่งโดย ${escapeHtml(item.studentNames || item.studentId || 'สมาชิกในกลุ่ม')} · ${escapeHtml(formatDate(item.createdAt || item.updatedAt))}</small>
      ${item.note ? `<p>หมายเหตุที่ส่ง: ${escapeHtml(item.note)}</p>` : ''}
      ${['ขอแก้ไข', 'อนุมัติ'].includes(item.status) ? `<div class="student-history-feedback"><strong>${escapeHtml(item.reviewerName || 'อาจารย์ที่ปรึกษาหลัก')}</strong><small>ตรวจ ${escapeHtml(formatDate(item.updatedAt || item.createdAt))}</small><p>${escapeHtml(item.reviewerNote || 'ไม่มีข้อความเพิ่มเติมจากอาจารย์')}</p></div>` : '<p>รออาจารย์ตรวจ</p>'}
      ${item.canViewFile !== false && item.fileUrl ? `<a href="${escapeAttribute(item.fileUrl)}" target="_blank" rel="noopener">เปิดไฟล์ครั้งนี้</a>` : ''}
    </article>`;
  }).join('')}</div></section>`;
}

function studentProfilePanel(user) {
  const studentId = user.studentId || user.userId || '-';
  const email = user.email || '-';
  const passwordDate = user.passwordUpdatedAt ? dateOnlyLabel(user.passwordUpdatedAt) : 'ยังไม่มีข้อมูล';
  return `
    <article class="student-card student-profile-card">
      <button class="student-photo-button" type="button" data-photo-trigger aria-label="เปลี่ยนรูปนักเรียน">
        ${avatarMarkup(user.photoUrl, user.name || studentId, 'student-profile-photo')}
        <span class="student-camera-badge">📷</span>
      </button>
      <div class="student-profile-info">
        ${studentInfoRow('✉', email, 'อีเมล')}
        ${studentInfoRow('⌁', passwordDate, 'เปลี่ยนรหัสผ่านล่าสุด')}
        ${studentInfoRow('▦', studentId, 'รหัสนักเรียน')}
      </div>
      <div class="student-profile-actions">
        <button class="student-outline-button" type="button" data-photo-trigger>เปลี่ยนรูปโปรไฟล์</button>
        <button class="student-muted-button" type="button" data-open-password-modal>เปลี่ยนรหัสผ่าน</button>
      </div>
    </article>
  `;
}

function studentInfoRow(icon, value, label) {
  return `
    <div class="student-info-row">
      <span>${escapeHtml(icon)}</span>
      <div>
        <strong>${escapeHtml(value || '-')}</strong>
        <small>${escapeHtml(label)}</small>
      </div>
    </div>
  `;
}

function studentSummaryPanel(submissions) {
  const summary = studentSubmissionSummary(submissions);
  return `
    <article class="student-card student-work-overview-card">
      <h2>ภาพรวมการส่งงาน</h2>
      <div class="student-donut-wrap">
        <div class="student-donut" style="--sent-end:${summary.sentEnd}deg; --pending-end:${summary.pendingEnd}deg;">
          <span>${summary.total}</span>
          <small>รายการ</small>
        </div>
        <div class="student-donut-legend">
          ${studentLegendRow('sent', 'ส่งแล้ว', summary.sent)}
          ${studentLegendRow('pending', 'รอตรวจสอบ', summary.pending)}
          ${studentLegendRow('missing', 'ยังไม่ส่ง', summary.missing)}
        </div>
      </div>
      <button class="student-orange-button" type="button" data-switch-view="submit">ดูรายการส่งงานทั้งหมด</button>
    </article>
  `;
}

function studentLegendRow(type, label, value) {
  return `
    <div class="student-legend-row">
      <span class="student-dot ${escapeAttribute(type)}"></span>
      <strong>${escapeHtml(label)}</strong>
      <small>${escapeHtml(value)} รายการ</small>
    </div>
  `;
}

function studentSubmissionSummary(submissions) {
  const latest = latestSubmissions(submissions);
  const total = 3;
  const approved = latest.filter(item => item.status === 'อนุมัติ').length;
  const pending = latest.filter(item => ['ส่งแล้ว', 'รอตรวจ', 'รอตรวจสอบ'].includes(item.status)).length;
  const submittedOther = latest.filter(item => item.status === 'ขอแก้ไข').length;
  const sent = approved + submittedOther;
  const missing = Math.max(total - sent - pending, 0);
  const sentEnd = Math.round((sent / total) * 360);
  const pendingEnd = Math.round(((sent + pending) / total) * 360);
  return { total, sent, pending, missing, sentEnd, pendingEnd };
}

function studentProjectPanel(project, user) {
  const hasProject = Boolean(project.projectId || project.title);
  const title = project.title || 'ยังไม่มีโครงงานในบัญชีนี้';
  const status = project.status || (hasProject ? 'กำลังดำเนินการ' : 'รอข้อมูลโครงงาน');
  const nextDue = project.progressCurrent?.dueDate || '';
  const dueLabel = nextDue ? dateOnlyLabel(nextDue) : 'ยังไม่กำหนด';
  const students = projectStudentsForDashboard(project, user);
  const advisors = projectAdvisorsForDashboard(project);
  return `
    <article class="student-card student-project-card">
      <div class="student-card-head">
        <h2>โครงงานของฉัน</h2>
      </div>
      <div class="student-project-layout">
        <div class="student-project-main">
          <span class="student-document-icon">▤</span>
          <div>
            <h3>${escapeHtml(title)}</h3>
            <p>
              ${project.projectId ? `<span>รหัสโครงงาน ${escapeHtml(project.projectId)}</span>` : ''}
              <span>ประเภท : ${escapeHtml(project.type || project.category || 'โครงงานวิทยาศาสตร์')}</span>
            </p>
            <div class="student-project-status">
              <span>สถานะปัจจุบัน</span>
              <strong>${escapeHtml(status)}</strong>
            </div>
            <div class="student-next-due">
              <span>กำหนดส่งถัดไป</span>
              <strong>${escapeHtml(dueLabel)}</strong>
            </div>
            ${studentProjectProgress(project)}
            <button class="student-outline-button compact" type="button" data-open-project-detail="${escapeAttribute(project.projectId || '')}">ดูข้อมูลโครงงาน</button>
          </div>
        </div>

        <div class="student-project-members">
          <h4>สมาชิกในกลุ่ม (${students.length || 1} คน)</h4>
          <div class="student-mini-list">
            ${students.map((student, index) => `
              <div class="student-mini-person is-clickable">
                <button class="student-mini-profile-button" type="button" data-open-person data-person-type="student" data-person-index="${escapeAttribute(index)}" aria-label="ดูข้อมูล ${escapeAttribute(student.name || student.studentId || 'สมาชิก')}">
                  ${avatarMarkup(student.photoUrl, student.name || student.studentId, 'student-mini-avatar')}
                  <div>
                    <strong>${escapeHtml(student.name || student.studentId)}</strong>
                    <small>${escapeHtml(student.studentId || student.email || 'นักเรียน')}</small>
                  </div>
                </button>
                ${student.email ? `<a class="student-mini-mail" href="${escapeAttribute(mailtoHref(student.email))}" title="ส่งอีเมลถึง ${escapeAttribute(student.name || student.email)}">✉</a>` : ''}
              </div>
            `).join('')}
          </div>
        </div>

        <div class="student-project-advisors">
          <h4>อาจารย์ที่ปรึกษา</h4>
          <div class="student-mini-list">
            ${advisors.map((advisor, index) => `
              <div class="student-mini-person is-clickable">
                <button class="student-mini-profile-button" type="button" data-open-person data-person-type="advisor" data-person-index="${escapeAttribute(index)}" aria-label="ดูข้อมูล ${escapeAttribute(advisor.name || advisor.role || 'อาจารย์ที่ปรึกษา')}">
                  ${avatarMarkup(advisor.photoUrl, advisor.name || advisor.email || advisor.role, 'student-advisor-avatar')}
                  <div>
                    <strong>${escapeHtml(advisor.name || 'ยังไม่ระบุ')}</strong>
                    <small>${escapeHtml(advisor.role)}</small>
                  </div>
                </button>
                ${advisor.email ? `<a class="student-mini-mail" href="${escapeAttribute(mailtoHref(advisor.email))}" title="ส่งอีเมลถึง ${escapeAttribute(advisor.name || advisor.email)}">✉</a>` : ''}
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    </article>
  `;
}

function projectStudentsForDashboard(project, user) {
  if (project.students && project.students.length) return project.students;
  const ids = splitValues(project.studentIds);
  const names = splitValues(project.studentNames);
  if (ids.length || names.length) {
    return (ids.length ? ids : names).map((studentId, index) => ({
      studentId: ids[index] || studentId,
      name: names[index] || studentId,
      photoUrl: ''
    }));
  }
  return [{
    studentId: user.studentId || user.userId || '',
    name: user.name || 'นักเรียน',
    email: user.email || '',
    phone: user.phone || '',
    school: user.school || '',
    photoUrl: user.photoUrl || ''
  }];
}

function projectAdvisorsForDashboard(project) {
  if (project.advisorProfiles && project.advisorProfiles.length) return project.advisorProfiles;
  return [
    { role: 'อาจารย์ที่ปรึกษาหลัก', name: project.advisorName || project.advisorId, email: emailFromValue(project.advisorId), userId: project.advisorId || '' },
    { role: 'อาจารย์ที่ปรึกษาร่วม', name: project.coAdvisorName || project.coAdvisorId, email: emailFromValue(project.coAdvisorId), userId: project.coAdvisorId || '' },
    { role: 'อาจารย์ที่ปรึกษาโรงเรียน', name: project.schoolAdvisorName || project.schoolAdvisorId, email: emailFromValue(project.schoolAdvisorId), userId: project.schoolAdvisorId || '' }
  ].filter(advisor => advisor.name || advisor.email || advisor.userId);
}

function emailFromValue(value) {
  const text = String(value || '').trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text) ? text : '';
}

function mailtoHref(email) {
  const cleanEmail = String(email || '').trim();
  return cleanEmail ? `mailto:${cleanEmail}?subject=${encodeURIComponent('ติดต่อจากระบบส่งงานโครงงาน')}` : '#';
}

function currentStudentProject(projectId) {
  const projects = state.dashboard?.projects || [];
  if (projectId) {
    return projects.find(project => String(project.projectId || '') === String(projectId)) || {};
  }
  return projects[0] || {};
}

function openPersonDetail(type, index) {
  const project = currentStudentProject();
  const list = type === 'advisor'
    ? projectAdvisorsForDashboard(project)
    : projectStudentsForDashboard(project, state.dashboard?.user || state.auth?.user || {});
  const person = list[Number(index)] || {};
  if (!person.name && !person.email && !person.studentId && !person.userId) {
    toast('ยังไม่มีข้อมูลบุคคลนี้ในฐานข้อมูล', true);
    return;
  }
  showContactModal(person, type === 'advisor' ? 'ข้อมูลอาจารย์ที่ปรึกษา' : 'ข้อมูลสมาชิกในกลุ่ม');
}

function openProjectDetail(projectId) {
  const project = currentStudentProject(projectId);
  if (!project.projectId && !project.title) {
    toast('ยังไม่มีข้อมูลโครงงานในบัญชีนี้', true);
    return;
  }
  const students = projectStudentsForDashboard(project, state.dashboard?.user || state.auth?.user || {});
  const advisors = projectAdvisorsForDashboard(project);
  const submissions = latestSubmissions(state.dashboard?.submissions || []).filter(item => item.projectId === project.projectId);
  const role = projectRoleLabel(project);
  const dueDate = project.progressCurrent ? project.progressCurrent.dueDate : project.dueDate;
  showContactModal({
    name: project.title || project.projectId,
    role: 'ข้อมูลโครงงาน',
    projectId: project.projectId || '',
    status: project.status || 'กำลังดำเนินการ',
    school: project.school || '',
    dueDate: dueDate ? dateOnlyLabel(dueDate) : 'ยังไม่กำหนด',
    hideContactActions: true,
    detailHtml: `
      <div class="contact-project-summary">
        ${contactDetailRow('รหัสโครงงาน', project.projectId || '-')}
        ${contactDetailRow('สถานะ', project.status || 'กำลังดำเนินการ')}
        ${contactDetailRow('กำหนดส่งระยะปัจจุบัน', dueDate ? formatDate(dueDate) : 'ยังไม่กำหนด')}
        ${contactDetailRow('บทบาทของฉัน', role)}
      </div>
      <div class="contact-section">
        <h3>ไฟล์ล่าสุดของนักเรียน</h3>
        ${submissions.length ? submissions.map(item => `
          <div class="project-detail-file">
            <div><strong>${escapeHtml(item.workType || item.title || 'งานโครงงาน')}</strong><small>เวอร์ชัน ${escapeHtml(item.version || 1)} · ${escapeHtml(displaySubmissionStatus(item.status))} · ${escapeHtml(formatDate(item.createdAt || item.updatedAt))}</small></div>
            ${item.canViewFile !== false && item.fileUrl ? `<a href="${escapeAttribute(item.fileUrl)}" target="_blank" rel="noopener">เปิดไฟล์</a>` : '<span>ไม่มีสิทธิ์เปิดไฟล์</span>'}
          </div>
        `).join('') : '<p>ยังไม่มีไฟล์ส่งในโครงงานนี้</p>'}
        ${role === 'อาจารย์ที่ปรึกษาร่วม' ? '<p class="project-readonly-note">ดูข้อมูลและไฟล์ได้อย่างเดียว การตรวจและอนุมัติเป็นหน้าที่ของที่ปรึกษาหลัก</p>' : ''}
      </div>
      <div class="contact-section">
        <h3>สมาชิกในกลุ่ม</h3>
        ${students.map(person => compactContactRow(person, 'นักเรียน')).join('')}
      </div>
      <div class="contact-section">
        <h3>อาจารย์ที่ปรึกษา</h3>
        ${advisors.map(person => compactContactRow(person, person.role)).join('')}
      </div>
    `
  }, 'ข้อมูลโครงงาน');
}

function showContactModal(person, title) {
  document.getElementById('contactModal')?.remove();
  const email = person.email || '';
  const phone = person.phone || '';
  const meta = person.studentId || person.userId || person.role || '';
  const mailto = email ? mailtoHref(email) : '';
  const modal = document.createElement('div');
  modal.id = 'contactModal';
  modal.className = 'contact-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.innerHTML = `
    <section class="contact-card">
      <button class="contact-close" type="button" data-close-contact-modal aria-label="ปิด">×</button>
      <div class="contact-hero">
        ${avatarMarkup(person.photoUrl, person.name || person.email || person.projectId || 'ข้อมูล', 'contact-avatar')}
        <div>
          <span>${escapeHtml(title || person.role || 'ข้อมูล')}</span>
          <h2>${escapeHtml(person.name || person.email || person.projectId || '-')}</h2>
          <p>${escapeHtml(meta || person.status || '')}</p>
        </div>
      </div>

      ${person.detailHtml || `
        <div class="contact-detail-grid">
          ${contactDetailRow('ชื่อ-นามสกุล', person.name || '-')}
          ${contactDetailRow('บทบาท', person.role || (person.studentId ? 'นักเรียน' : '-'))}
          ${contactDetailRow('รหัสนักเรียน/บัญชี', person.studentId || person.userId || '-')}
          ${contactDetailRow('โรงเรียน/หน่วยงาน', person.school || '-')}
          ${contactDetailRow('เบอร์โทร', phone || '-')}
          ${contactDetailRow('อีเมล', email || '-')}
        </div>
      `}

      ${person.hideContactActions ? '' : `<div class="contact-actions">
        ${email ? `<a class="contact-action primary" href="${escapeAttribute(mailto)}">✉ ส่งอีเมล</a>` : `<button class="contact-action primary" type="button" disabled>✉ ไม่มีอีเมล</button>`}
        ${email ? `<button class="contact-action" type="button" data-copy-email="${escapeAttribute(email)}">คัดลอกอีเมล</button>` : ''}
        ${phone ? `<a class="contact-action" href="tel:${escapeAttribute(phone)}">โทรหา</a>` : ''}
      </div>`}
    </section>
  `;
  document.body.appendChild(modal);
}

function contactDetailRow(label, value) {
  return `
    <div class="contact-detail-row">
      <small>${escapeHtml(label)}</small>
      <strong>${escapeHtml(value || '-')}</strong>
    </div>
  `;
}

function compactContactRow(person, fallbackRole) {
  const email = person.email || '';
  return `
    <div class="contact-compact-row">
      ${avatarMarkup(person.photoUrl, person.name || person.email || fallbackRole, 'contact-compact-avatar')}
      <div>
        <strong>${escapeHtml(person.name || person.email || 'ยังไม่ระบุ')}</strong>
        <small>${escapeHtml(person.role || fallbackRole || '')}${email ? ` · ${escapeHtml(email)}` : ''}</small>
      </div>
    </div>
  `;
}

async function copyText(value, successMessage) {
  const text = String(value || '').trim();
  if (!text) return;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const input = document.createElement('textarea');
      input.value = text;
      input.style.position = 'fixed';
      input.style.opacity = '0';
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      input.remove();
    }
    toast(successMessage || 'คัดลอกแล้ว');
  } catch (error) {
    toast('คัดลอกไม่สำเร็จ กรุณาคัดลอกด้วยตนเอง', true);
  }
}

function studentCalendarPanel(project) {
  const items = studentScheduleItems(project).filter(item => item.date);
  return `
    <article class="student-card student-calendar-card">
      <div class="student-card-head inline">
        <h2>ปฏิทินกำหนดการ</h2>
        <small>${isDemoMode() ? 'กำหนดส่งแสดงในระบบ' : 'ระบบส่งคำเชิญปฏิทินไปยังอีเมลนักเรียนอัตโนมัติ'}</small>
      </div>
      <div class="student-calendar-list">
        ${items.map(item => {
          const parts = thaiDateParts(item.date);
          return `
            <div class="student-calendar-item">
              <div class="student-calendar-date">
                <span>${escapeHtml(parts.month)}</span>
                <strong>${escapeHtml(parts.day)}</strong>
              </div>
              <div>
                <strong>${escapeHtml(item.title)}</strong>
                <small>${escapeHtml(parts.label)}</small>
              </div>
              <span class="calendar-save-link">${isDemoMode() ? 'กำหนดส่งของกลุ่ม' : (state.auth?.user?.email ? 'ส่งคำเชิญอัตโนมัติ' : 'รออีเมลนักเรียน')}</span>
            </div>
          `;
        }).join('') || '<p>แอดมินยังไม่ได้กำหนดวันส่ง</p>'}
      </div>
    </article>
  `;
}

function studentSubmissionTable(submissions, project) {
  const rows = studentSubmissionRows(submissions, project);
  return `
    <article class="student-card student-submission-card">
      <h2>งานทั้ง 3 ระยะ</h2>
      <div class="student-table-wrap">
        <table class="student-submission-table">
          <thead>
            <tr>
              <th>รายการส่งงาน</th>
              <th>กำหนดส่ง</th>
              <th>สถานะ</th>
              <th>วันที่ส่ง</th>
              <th>การดำเนินการ</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map(row => `
              <tr>
                <td>
                  <div class="student-file-cell">
                    <span class="student-file-icon ${escapeAttribute(row.iconClass)}">${escapeHtml(row.icon)}</span>
                    <strong>${escapeHtml(row.title)}</strong>
                  </div>
                </td>
                <td>${escapeHtml(row.due)}</td>
                <td><span class="student-row-status ${escapeAttribute(row.state)}">${escapeHtml(row.status)}</span></td>
                <td>${escapeHtml(row.submittedAt)}</td>
                <td>${row.action}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </article>
  `;
}

function studentSubmissionRows(submissions, project) {
  submissions = latestSubmissions(submissions);
  const schedules = studentScheduleItems(project);
  const stages = [
    { title: 'ความก้าวหน้า ครั้งที่ 1', keywords: ['รายงานความก้าวหน้า', 'progress', 'ความก้าวหน้า'], icon: '▣', iconClass: 'slide' },
    { title: 'เค้าโครงโครงงาน (Proposal)', keywords: ['ข้อเสนอโครงงาน', 'โครงร่าง', 'proposal'], icon: '▣', iconClass: 'doc' },
    { title: 'เล่มสมบูรณ์', keywords: ['รูปเล่มสมบูรณ์', 'รายงานฉบับสมบูรณ์', 'final'], icon: '▣', iconClass: 'pdf' }
  ];

  return stages.map((stage, index) => {
    const submission = findSubmissionByKeywords(submissions, stage.keywords);
    const dueParts = thaiDateParts(schedules[index]?.date);
    const status = submission ? displaySubmissionStatus(submission.status) : 'ยังไม่ส่ง';
    const state = submission ? submissionState(submission) : 'missing';
    return {
      title: stage.title,
      due: dueParts.label,
      status,
      state,
      submittedAt: submission ? formatDate(submission.createdAt || submission.updatedAt) : '-',
      icon: stage.icon,
      iconClass: stage.iconClass,
      action: studentSubmissionAction(submission, index === 0 || stages.slice(0, index).every((_, previousIndex) => {
        const previous = findSubmissionByKeywords(submissions, stages[previousIndex].keywords);
        return previous && previous.status === 'อนุมัติ';
      }))
    };
  });
}

function studentSubmissionAction(submission, unlocked) {
  if (!submission) {
    return unlocked ? '<button class="student-table-button" type="button" data-switch-view="submit">ส่งงาน</button>' : '<span class="student-table-empty">รออนุมัติระยะก่อน</span>';
  }
  if (submission.status === 'ขอแก้ไข') {
    return '<button class="student-table-button" type="button" data-show-student-feedback>อ่านคำสั่งแก้ไข</button>';
  }
  if (submission.canViewFile !== false && submission.fileUrl) {
    return `<a class="student-table-button muted" href="${escapeAttribute(submission.fileUrl)}" target="_blank" rel="noopener">เปิดไฟล์ที่ส่ง</a>`;
  }
  return '<span class="student-table-empty">-</span>';
}

function studentScheduleItems(project) {
  const byId = Object.fromEntries((project.progressSteps || []).map(step => [step.processId, step]));
  return [
    { title: 'ส่งรายงานความก้าวหน้า', date: parseDateValue(byId.progress_1?.dueDate) },
    { title: 'ส่งโครงร่างโครงงาน', date: parseDateValue(byId.proposal?.dueDate) },
    { title: 'ส่งรายงานฉบับสมบูรณ์', date: parseDateValue(byId.final_report?.dueDate || project.dueDate) }
  ];
}

function thaiDateParts(value) {
  const date = parseDateValue(value);
  if (!date) return { day: '--', month: '-', label: 'ยังไม่กำหนด' };
  return {
    day: new Intl.DateTimeFormat('th-TH', { day: '2-digit' }).format(date),
    month: new Intl.DateTimeFormat('th-TH', { month: 'short' }).format(date).replace('.', ''),
    label: new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
  };
}

function dateOnlyLabel(value) {
  const date = parseDateValue(value);
  if (!date) return value || '-';
  return new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}

function parseDateValue(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function renderProfileShell(user, projects) {
  ensureProfileShell();
  const photoUrl = user.photoUrl || '';
  const initial = userInitialText(user);
  setAvatarContent(elements.userInitial, photoUrl, initial, user.name || 'ผู้ใช้งาน');

  const profilePill = document.querySelector('.profile-pill');
  if (profilePill) {
    profilePill.classList.toggle('can-change-photo', user.role === 'student');
    profilePill.toggleAttribute('data-photo-trigger', user.role === 'student');
    profilePill.title = user.role === 'student' ? 'คลิกเพื่อเปลี่ยนรูปโปรไฟล์' : '';
  }

  const welcomeCard = document.getElementById('studentWelcomeCard');
  if (!welcomeCard) return;
  const isStudent = user.role === 'student';
  welcomeCard.classList.add('hidden');
  if (!isStudent) return;

  const studentId = user.studentId || user.userId || '-';
  const project = (projects || [])[0] || {};
  setAvatarContent(document.getElementById('welcomeAvatar'), photoUrl, initial, user.name || 'นักเรียน');
  document.getElementById('welcomeName').textContent = user.name || 'นักเรียน';
  document.getElementById('welcomeStudentId').textContent = `ID: ${studentId}`;
  document.getElementById('welcomeProjectHint').textContent = project.projectId
    ? `โครงงาน ${project.projectId}`
    : 'กดรูปเพื่อเปลี่ยนรูปโปรไฟล์';
}

function ensureProfileShell() {
  if (!document.getElementById('profilePhotoInput')) {
    const input = document.createElement('input');
    input.id = 'profilePhotoInput';
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/webp';
    input.hidden = true;
    input.addEventListener('change', handleProfilePhotoChange);
    document.body.appendChild(input);
  }
}

function setAvatarContent(target, photoUrl, fallback, altText) {
  if (!target) return;
  if (photoUrl) {
    target.classList.add('has-photo');
    target.innerHTML = `<img src="${escapeAttribute(photoUrl)}" alt="${escapeAttribute(altText || 'รูปโปรไฟล์')}">`;
    return;
  }
  target.classList.remove('has-photo');
  target.textContent = fallback || 'U';
}

function userInitialText(user) {
  return (user?.name || user?.userId || 'U').trim().charAt(0).toUpperCase();
}

function renderProjects(projects) {
  if (!projects.length) {
    elements.projectList.innerHTML = emptyState('ยังไม่มีโครงงานในบัญชีนี้');
    return;
  }

  const query = state.projectSearch.trim().toLocaleLowerCase('th-TH');
  const visibleProjects = query ? projects.filter(project => [
    project.projectId, project.title, project.studentNames, project.studentIds,
    project.advisorName, project.coAdvisorName, project.schoolAdvisorName,
    project.advisorId, project.coAdvisorId, project.schoolAdvisorId,
    ...(project.advisorProfiles || []).map(profile => profile.name)
  ].some(value => String(value || '').toLocaleLowerCase('th-TH').includes(query))) : projects;
  const activeProjects = visibleProjects.filter(project => !isProjectCompleted(project));
  const completedProjects = visibleProjects.filter(isProjectCompleted);
  const advisorView = ['advisor', 'co_advisor', 'school_advisor'].includes(state.auth?.user?.role);
  const table = list => `
    <div class="project-table-wrap"><table class="project-tracking-table">
      ${advisorView ? '<thead><tr><th>โครงงาน</th><th>สถานะ / กำหนดส่ง</th><th>บทบาท</th><th>รายละเอียด</th></tr></thead>' : '<thead><tr><th>รหัส</th><th>โครงงาน / นักเรียน</th><th>อาจารย์ที่ปรึกษา</th><th>ระยะปัจจุบัน</th><th>สถานะ</th><th>กำหนดส่ง</th><th>รายละเอียด</th></tr></thead>'}
      <tbody>${list.map(project => `
        <tr>${advisorView ? `
          <td><strong>${escapeHtml(project.title || project.projectId || '-')}</strong><small>${escapeHtml(project.projectId || '')} · ${escapeHtml(project.studentNames || project.studentIds || '-')}</small></td>
          <td><span class="status-chip ${statusClass(project.status)}">${escapeHtml(project.status || 'กำลังดำเนินการ')}</span><small>${project.progressCurrent?.dueDate ? `กำหนด ${escapeHtml(formatDate(project.progressCurrent.dueDate))}` : 'ยังไม่กำหนดส่ง'}</small></td>
          <td>${escapeHtml(projectRoleLabel(project))}</td>
          <td><button class="project-open-button" type="button" data-open-project-detail="${escapeAttribute(project.projectId)}">เปิดโครงงาน</button></td>
        ` : `
          <td><strong>${escapeHtml(project.projectId || '-')}</strong></td>
          <td><strong>${escapeHtml(project.title || project.projectId || '-')}</strong><small>${escapeHtml(project.studentNames || project.studentIds || '-')}</small></td>
          <td>${escapeHtml(project.advisorName || project.advisorId || 'ยังไม่ระบุ')}<small>${escapeHtml(project.coAdvisorName || project.coAdvisorId ? `ร่วม: ${project.coAdvisorName || project.coAdvisorId}` : '')}</small></td>
          <td>${escapeHtml(project.progressCurrent?.title || (isProjectCompleted(project) ? 'ครบทุกระยะ' : 'ยังไม่เริ่ม'))}</td>
          <td><span class="status-chip ${statusClass(isProjectCompleted(project) ? 'อนุมัติ' : project.status)}">${escapeHtml(isProjectCompleted(project) ? 'เสร็จสมบูรณ์' : (project.status || 'กำลังดำเนินการ'))}</span></td>
          <td>${project.progressCurrent?.dueDate ? formatDate(project.progressCurrent.dueDate) : 'ยังไม่กำหนด'}</td>
          <td><button class="project-open-button" type="button" data-open-project-detail="${escapeAttribute(project.projectId)}">เปิดโครงงาน</button></td>
        `}</tr>
      `).join('')}</tbody>
    </table></div>
  `;
  const filter = `
    <div class="project-filter-bar">
      <label class="project-search-label">ค้นหาโครงงาน / นักเรียน / อาจารย์
        <input id="projectSearch" type="search" placeholder="พิมพ์ชื่อ รหัส หรืออาจารย์ที่ปรึกษา" value="${escapeAttribute(state.projectSearch)}" autocomplete="off">
      </label>
      <span>${visibleProjects.length} โครงงาน</span>
    </div>
  `;
  elements.projectList.innerHTML = `
    ${filter}
    <section class="project-status-group">
      <div class="section-head"><div><span class="eyebrow">In progress</span><h3>โครงงานที่อยู่ระหว่างติดตาม</h3></div><b>${activeProjects.length}</b></div>
      ${activeProjects.length ? table(activeProjects) : emptyState('ไม่มีโครงงานที่อยู่ระหว่างติดตาม')}
    </section>
    ${advisorView ? (completedProjects.length ? `<details class="project-status-group advisor-completed"><summary>โครงงานที่เสร็จสมบูรณ์ (${completedProjects.length})</summary>${table(completedProjects)}</details>` : '') : `<section class="project-status-group">
      <div class="section-head"><div><span class="eyebrow">Completed</span><h3>โครงงานที่เสร็จสมบูรณ์</h3></div><b>${completedProjects.length}</b></div>
      ${completedProjects.length ? table(completedProjects) : emptyState('ยังไม่มีโครงงานที่เสร็จสมบูรณ์')}
    </section>`}
  `;
  document.getElementById('projectSearch')?.addEventListener('input', event => {
    state.projectSearch = event.target.value;
    const cursor = event.target.selectionStart;
    renderProjects(projects);
    const search = document.getElementById('projectSearch');
    search?.focus();
    search?.setSelectionRange(cursor, cursor);
  });
}

function isProjectCompleted(project) {
  const status = String(project.status || '').toLowerCase();
  if (['เสร็จสิ้น', 'อนุมัติ', 'approved', 'completed', 'complete'].includes(status)) return true;
  const steps = project.progressSteps || [];
  return steps.length >= 3 && steps.every(step => ['approved', 'completed'].includes(String(step.status || '').toLowerCase()));
}

function projectRoleLabel(project) {
  const user = state.auth?.user || {};
  if (user.role === 'admin') return 'ผู้ดูแลระบบ';
  if (user.role === 'student') return 'นักเรียนในกลุ่ม';
  const keys = [user.userId, user.email].filter(Boolean).map(value => String(value).trim().toLowerCase());
  if (keys.includes(String(project.advisorId || '').trim().toLowerCase())) return 'อาจารย์ที่ปรึกษาหลัก';
  if (keys.includes(String(project.coAdvisorId || '').trim().toLowerCase())) return 'อาจารย์ที่ปรึกษาร่วม';
  if (keys.includes(String(project.schoolAdvisorId || '').trim().toLowerCase())) return 'อาจารย์ที่ปรึกษาโรงเรียน';
  return 'ผู้ติดตามโครงงาน';
}

function projectCohort(project) {
  const id = String(project?.projectId || '').trim();
  const ssc = id.match(/^(SSC\d{1,2})-/i)?.[1];
  if (ssc) return ssc.toUpperCase();
  const number = id.match(/^(\d{1,2})-/)?.[1];
  if (number) return `SSC${number}`;
  return id.split('-').slice(0, 1).join('') || '';
}

function studentProjectProgress(project) {
  if (!project.progressSteps?.length) return '';
  const current = project.progressCurrent || {};
  const percent = Number(project.progressPercent || 0);
  return `
    <div class="student-project-progress">
      <div>
        <span>กระบวนการปัจจุบัน</span>
        <strong>${escapeHtml(current.title || 'ยังไม่เริ่ม')}</strong>
        <small>${escapeHtml(current.statusText || project.progressStatusText || '')}</small>
      </div>
      <div class="student-progress-meter" aria-label="ความคืบหน้า ${escapeAttribute(percent)}%">
        <span style="width:${Math.max(0, Math.min(100, percent))}%"></span>
      </div>
    </div>
  `;
}

function projectProgressBlock(project) {
  if (!project.progressSteps?.length) return '';
  const current = project.progressCurrent || {};
  const percent = Number(project.progressPercent || 0);
  return `
    <div class="project-progress-block">
      <div>
        <span>Progress</span>
        <strong>${escapeHtml(current.title || 'ยังไม่เริ่ม')}</strong>
        <small>${escapeHtml(current.statusText || project.progressStatusText || '')}</small>
      </div>
      <b>${escapeHtml(percent)}%</b>
      <div class="project-progress-bar"><span style="width:${Math.max(0, Math.min(100, percent))}%"></span></div>
    </div>
  `;
}

function projectExpertsStrip(project) {
  const experts = project.experts || [];
  if (!experts.length) return '';
  return `
    <div class="project-expert-strip">
      <span>ผู้เชี่ยวชาญ</span>
      ${experts.slice(0, 4).map(expert => `
        <strong>${escapeHtml(expert.name || expert.expertId)}<small>${escapeHtml(expert.roleText || expert.role || '')}</small></strong>
      `).join('')}
    </div>
  `;
}

function projectStudentStrip(project) {
  const students = project.students || [];
  if (!students.length) return '';
  return `
    <div class="project-student-strip">
      ${students.slice(0, 4).map(student => `
        <span class="project-student-chip">
          ${avatarMarkup(student.photoUrl, student.name || student.studentId, 'project-student-avatar')}
          <span>
            <strong>${escapeHtml(student.name || student.studentId)}</strong>
            <small>${escapeHtml(student.studentId || student.userId || '')}</small>
          </span>
        </span>
      `).join('')}
    </div>
  `;
}

function advisorBlock(label, value) {
  const name = String(value || '').trim();
  return `
    <div class="advisor-item ${name ? '' : 'is-empty'}">
      <span>${escapeHtml(label)}</span>
      <strong>${escapeHtml(name || 'ยังไม่ระบุ')}</strong>
    </div>
  `;
}

function renderSubmissions(submissions, projects = []) {
  updateOverviewSubmissionTitle();
  if (state.auth?.user?.role === 'admin') {
    const recent = latestSubmissions(submissions);
    elements.submissionList.innerHTML = `<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>โครงงาน</th><th>รายงานความก้าวหน้า</th><th>โครงร่าง</th><th>รายงานฉบับสมบูรณ์</th><th>ไฟล์ล่าสุด</th></tr></thead><tbody>${projects.map(project => {
      const statuses = Object.fromEntries((project.progressSteps || []).map(step => [step.processId, step.status]));
      const latest = recent.find(item => item.projectId === project.projectId);
      return `<tr><td><strong>${escapeHtml(project.projectId)}</strong><br><small>${escapeHtml(project.title || '')}</small></td>${['progress_1', 'proposal', 'final_report'].map(id => `<td>${adminStageStatus(statuses[id])}</td>`).join('')}<td>${latest?.fileUrl && latest.canViewFile !== false ? `<a href="${escapeAttribute(latest.fileUrl)}" target="_blank" rel="noopener">เปิดไฟล์ล่าสุด</a>` : 'ยังไม่มีไฟล์'}</td></tr>`;
    }).join('')}</tbody></table></div>`;
    return;
  }
  const latest = latestSubmissions(submissions);
  const stages = buildSubmissionStages(latest);
  const recent = latest.slice(0, 6);

  elements.submissionList.innerHTML = `
    <article class="submission-status-panel">
      <div class="submission-status-head">
        <span class="status-truck" aria-hidden="true">🚚</span>
        <h3>สถานะการส่งงาน</h3>
      </div>
      <ol class="submission-step-list">
        ${stages.map((stage, index) => `
          <li class="submission-step ${stage.state}">
            <span class="step-marker">${stage.state === 'approved' ? '✓' : index + 1}</span>
            <div>
              <strong>${escapeHtml(stage.title)}</strong>
              <small>${escapeHtml(stage.label)}</small>
            </div>
          </li>
        `).join('')}
      </ol>
      ${recent.length ? `
        <div class="recent-submissions">
          ${recent.map(item => `
            <div class="recent-submission-row">
              <span class="pill ${statusClass(item.status)}">${escapeHtml(displaySubmissionStatus(item.status))}</span>
              <div>
                <strong>${escapeHtml(item.workType || item.title || item.projectId)}</strong>
                <small>${escapeHtml(item.projectId || '')} · ${formatDate(item.createdAt || item.updatedAt)}${item.reviewerNote ? ` · ${escapeHtml(item.reviewerNote)}` : ''}</small>
              </div>
              ${item.canViewFile !== false && item.fileUrl ? `<a href="${escapeAttribute(item.fileUrl)}" target="_blank" rel="noopener">เปิดไฟล์</a>` : ''}
            </div>
          `).join('')}
        </div>
      ` : ''}
    </article>
  `;
}

function adminStageStatus(status) {
  const labels = { not_started: 'ยังไม่ส่ง', in_progress: 'กำลังทำ', submitted: 'ส่งแล้ว', reviewing: 'รอตรวจ', revision: 'ส่งกลับแก้ไข', approved: 'อนุมัติแล้ว', completed: 'เสร็จแล้ว' };
  const value = String(status || 'not_started');
  return `<span class="pill ${value === 'revision' ? 'danger' : (['approved', 'completed'].includes(value) ? 'success' : 'warning')}">${escapeHtml(labels[value] || value)}</span>`;
}

function latestSubmissions(submissions) {
  const latest = new Map();
  for (const item of submissions || []) {
    const stageId = item.stageId || submissionStageId(item);
    const key = `${item.projectId || ''}|${stageId}`;
    const prior = latest.get(key);
    if (!prior || new Date(item.createdAt || item.updatedAt || 0) > new Date(prior.createdAt || prior.updatedAt || 0)) {
      latest.set(key, item);
    }
  }
  return [...latest.values()].sort((a, b) => new Date(b.createdAt || b.updatedAt || 0) - new Date(a.createdAt || a.updatedAt || 0));
}

function updateOverviewSubmissionTitle() {
  const heading = elements.submissionList?.closest('.panel-card')?.querySelector('h2');
  const eyebrow = elements.submissionList?.closest('.panel-card')?.querySelector('.eyebrow');
  if (heading) heading.textContent = 'สถานะการส่งงาน';
  if (eyebrow) eyebrow.textContent = 'Status';
}

function buildSubmissionStages(submissions) {
  const stageDefinitions = [
    { title: 'รายงานความก้าวหน้า', keywords: ['รายงานความก้าวหน้า', 'progress'] },
    { title: 'โครงร่าง (Proposal)', keywords: ['ข้อเสนอโครงงาน', 'โครงร่าง', 'proposal'] },
    { title: 'รายงานฉบับสมบูรณ์', keywords: ['รูปเล่มสมบูรณ์', 'รายงานฉบับสมบูรณ์', 'final'] }
  ];

  return stageDefinitions.map(stage => {
    const submission = findSubmissionByKeywords(submissions, stage.keywords);
    const state = submissionState(submission);
    return {
      title: stage.title,
      state,
      label: submission ? displaySubmissionStatus(submission.status) : 'ยังไม่ส่งงาน'
    };
  });
}

function findSubmissionByKeywords(submissions, keywords) {
  return (submissions || []).find(item => {
    const text = `${item.workType || ''} ${item.title || ''}`.toLowerCase();
    return keywords.some(keyword => text.includes(keyword.toLowerCase()));
  });
}

function submissionState(submission) {
  if (!submission) return 'waiting';
  const status = String(submission.status || '');
  if (status === 'อนุมัติ') return 'approved';
  if (status === 'ขอแก้ไข') return 'revision';
  return 'submitted';
}

function displaySubmissionStatus(status) {
  if (status === 'อนุมัติ') return 'อนุมัติแล้ว';
  if (status === 'ขอแก้ไข') return 'ส่งกลับแก้ไข';
  if (!status) return 'รอตรวจ';
  return status;
}

function renderReviewQueue(queue) {
  queue = latestSubmissions(queue).filter(item => item.canViewFile !== false);
  if (!queue.length) {
    elements.reviewQueue.innerHTML = emptyState('ไม่มีงานรอตรวจตอนนี้ สงบเหมือนโต๊ะทำงานก่อนเปิดเทอม');
    return;
  }

  elements.reviewQueue.innerHTML = queue.map(reviewCardMarkup).join('');
}

function reviewCardMarkup(item) {
  return `
    <article class="review-card">
      <div class="meta-row">
        <span class="pill ${statusClass(item.status)}">${escapeHtml(item.status)}</span>
        <span class="pill">${escapeHtml(item.workType || '-')}</span>
        <span class="pill">${formatDate(item.createdAt)}</span>
      </div>
      <h3>${escapeHtml(item.title || item.projectTitle || item.projectId)}</h3>
      ${studentInfoCard(item)}
      <p>${escapeHtml(item.note || 'ไม่มีหมายเหตุจากนักเรียน')}</p>
      <div class="review-actions">
        ${item.canViewFile !== false && item.fileUrl ? `<a class="mini-button link" href="${escapeAttribute(item.fileUrl)}" target="_blank" rel="noopener">เปิดไฟล์</a>` : ''}
        <button type="button" class="mini-button link" data-switch-view="history">ดูประวัติการส่งแก้ไข</button>
        ${item.canReview !== false ? `
          <button type="button" class="mini-button approve" data-review-action="อนุมัติ">อนุมัติงาน</button>
          <button type="button" class="mini-button revise" data-review-action="ขอแก้ไข">ส่งกลับให้แก้ไข</button>
        ` : `<span class="review-status-only">ดูได้อย่างเดียว</span>`}
      </div>
      ${item.canReview !== false ? `<form class="review-decision-form" data-submission-id="${escapeAttribute(item.submissionId)}" hidden>
        <strong class="review-decision-title"></strong>
        <label>ข้อความถึงนักเรียน<textarea rows="3" maxlength="1000"></textarea></label>
        <div class="review-decision-actions"><button type="submit" class="mini-button approve"></button><button type="button" class="mini-button" data-cancel-review>ยกเลิก</button></div>
      </form>` : ''}
    </article>
  `;
}

function studentInfoCard(item) {
  const name = item.studentNames || item.studentId || 'นักเรียน';
  const studentId = item.studentId || '-';
  const meta = [
    `รหัส ${studentId}`,
    item.studentPhone ? `โทร ${item.studentPhone}` : '',
    item.studentSchool || ''
  ].filter(Boolean).join(' · ');
  return `
    <div class="student-review-profile">
      ${avatarMarkup(item.studentPhotoUrl, name, 'student-review-avatar')}
      <div>
        <strong>${escapeHtml(name)}</strong>
        <small>${escapeHtml(meta || '-')}</small>
      </div>
    </div>
  `;
}

function avatarMarkup(photoUrl, name, className) {
  const initial = String(name || 'U').trim().charAt(0).toUpperCase();
  return `
    <span class="${escapeAttribute(className || 'avatar-mark')} ${photoUrl ? 'has-photo' : ''}">
      ${photoUrl ? `<img src="${escapeAttribute(photoUrl)}" alt="${escapeAttribute(name || 'รูปโปรไฟล์')}">` : escapeHtml(initial)}
    </span>
  `;
}

function renderSubmitOptions(projects) {
  elements.submitProject.innerHTML = projects.map(project => `
    <option value="${escapeAttribute(project.projectId)}">${escapeHtml(project.projectId)} — ${escapeHtml(project.title || project.projectId)}</option>
  `).join('');
  updateSelectedProjectTitle();
}

function renderDeadlineOptions(projects) {
  if (!elements.deadlineProject) return;
  const previous = elements.deadlineProject.value;
  elements.deadlineProject.innerHTML = projects.map(project => `
    <option value="${escapeAttribute(project.projectId)}">${escapeHtml(project.projectId)} — ${escapeHtml(project.title || project.projectId)}</option>
  `).join('');
  if (projects.some(project => project.projectId === previous)) elements.deadlineProject.value = previous;
}

function updateSelectedProjectTitle() {
  if (!elements.selectedProjectTitle) return;
  const selectedProjectId = elements.submitProject.value;
  const project = (state.dashboard?.projects || []).find(item => item.projectId === selectedProjectId);
  if (!project) {
    elements.selectedProjectTitle.classList.add('hidden');
    elements.selectedProjectTitle.innerHTML = '';
    elements.submitButton.disabled = true;
    return;
  }
  const submissionState = projectSubmissionState(project);
  const workType = document.getElementById('workType');
  if (workType && submissionState.workType) workType.value = submissionState.workType;
  if (workType) workType.disabled = true;
  elements.selectedProjectTitle.classList.remove('hidden');
  elements.selectedProjectTitle.classList.toggle('is-submitted', !submissionState.canSubmit);
  elements.selectedProjectTitle.innerHTML = `
    <strong>${escapeHtml(project.title || project.projectId)}</strong>
    <small>รหัสโครงงาน ${escapeHtml(project.projectId)} · ${escapeHtml(submissionState.message)}</small>
  `;
  elements.submitButton.disabled = !submissionState.canSubmit;
  elements.submitButton.textContent = submissionState.canSubmit ? (submissionState.isRevision ? 'ส่งฉบับแก้ไขให้อาจารย์' : 'ส่งงานให้อาจารย์') : 'ยังไม่เปิดให้ส่ง';
  const submitHeading = document.querySelector('#submitPanel .section-head h2');
  if (submitHeading) submitHeading.textContent = submissionState.isRevision ? 'ส่งไฟล์ฉบับแก้ไข' : 'ส่งงานใหม่';
  let feedback = document.getElementById('submitRevisionFeedback');
  if (!feedback) {
    feedback = document.createElement('div');
    feedback.id = 'submitRevisionFeedback';
    elements.submitForm.before(feedback);
  }
  const latest = latestSubmissions(state.dashboard?.submissions || []).find(item => item.projectId === project.projectId && submissionStageId(item) === project.progressCurrent?.processId);
  feedback.innerHTML = submissionState.isRevision && latest?.status === 'ขอแก้ไข'
    ? `<div class="submit-revision-feedback"><strong>อาจารย์ขอให้แก้ไขก่อนส่งใหม่</strong><p>${escapeHtml(latest.reviewerNote || 'กรุณาติดต่ออาจารย์เพื่อสอบถามรายละเอียด')}</p><small>${escapeHtml(latest.reviewerName || 'อาจารย์ที่ปรึกษาหลัก')} · ส่งฉบับใหม่ในระยะงานเดิม</small></div>` : '';
}

function projectSubmissionState(project) {
  const current = project?.progressCurrent || {};
  if (!current.processId) return { canSubmit: false, message: 'ส่งครบทุกระยะแล้ว', workType: '' };
  const submissions = (state.dashboard?.submissions || []).filter(item => {
    const stageId = item.stageId || submissionStageId(item);
    return item.projectId === project.projectId && stageId === current.processId;
  });
  const latest = latestSubmissions(submissions)[0];
  const pending = latest && ['ส่งแล้ว', 'รอตรวจ'].includes(String(latest.status || ''));
  const isRevision = latest?.status === 'ขอแก้ไข' || current.status === 'revision';
  return {
    canSubmit: !pending && !['approved', 'completed'].includes(String(current.status || '')),
    isRevision,
    workType: current.workType || stageWorkType(current.processId),
    message: pending
      ? `${current.title || 'ระยะปัจจุบัน'} · รอตรวจ`
      : `${current.title || 'ระยะปัจจุบัน'}${isRevision ? ' · ส่งฉบับแก้ไขได้' : ' · เปิดให้ส่ง'}`
  };
}

function submissionStageId(submission) {
  const text = `${submission?.workType || ''} ${submission?.title || ''}`.toLowerCase();
  if (text.includes('ความก้าว') || text.includes('progress')) return 'progress_1';
  if (text.includes('ข้อเสนอ') || text.includes('โครงร่าง') || text.includes('proposal')) return 'proposal';
  if (text.includes('สมบูรณ์') || text.includes('final') || text.includes('เล่ม')) return 'final_report';
  return '';
}

function stageWorkType(processId) {
  return {
    progress_1: 'รายงานความก้าวหน้า',
    proposal: 'ข้อเสนอโครงงาน',
    final_report: 'รายงานฉบับสมบูรณ์'
  }[processId] || '';
}

function applyRoleVisibility(role) {
  const isStudent = role === 'student';
  const isReviewer = ['advisor', 'co_advisor', 'school_advisor'].includes(role);
  const isAdmin = role === 'admin';

  document.querySelector('[data-view="submit"]').classList.toggle('hidden', !isStudent);
  document.querySelector('[data-view="review"]').classList.toggle('hidden', !['advisor', 'co_advisor', 'school_advisor'].includes(role));
  document.querySelector('[data-view="status"]').classList.toggle('hidden', !isAdmin);
  document.querySelector('[data-view="admin"]').classList.toggle('hidden', !isAdmin);
  for (const view of ['deadlines', 'projects', 'accounts', 'groups']) {
    document.querySelector(`[data-view="${view}"]`)?.classList.toggle('hidden', !isAdmin);
  }

  if ((state.view === 'submit' && !isStudent) || (state.view === 'review' && !isReviewer) || (['admin', 'status', 'deadlines', 'projects', 'accounts', 'groups'].includes(state.view) && !isAdmin)) {
    switchView('overview');
  }
}

function applyDefaultView() {
  if (state.defaultViewApplied || !DEFAULT_VIEW) return;
  const button = document.querySelector(`[data-view="${DEFAULT_VIEW}"]`);
  const panel = document.getElementById(`${DEFAULT_VIEW}Panel`);
  if (!button || !panel || button.classList.contains('hidden')) return;
  state.defaultViewApplied = true;
  switchView(DEFAULT_VIEW);
}

function switchView(view) {
  state.view = view;
  document.querySelectorAll('.view-panel').forEach(panel => panel.classList.add('hidden'));
  document.getElementById(`${view}Panel`).classList.remove('hidden');
  document.querySelectorAll('.nav-item').forEach(button => button.classList.toggle('active', button.dataset.view === view));
  if (PRESENTER_MODE && state.auth?.user) {
    const url = new URL(window.location.href);
    url.searchParams.set('role', state.auth.user.userId);
    url.searchParams.set('view', view);
    window.history.replaceState(null, '', url);
  }
  if (state.auth?.user?.role === 'student' && ['submit', 'history'].includes(view)) {
    const signature = state.studentBadgeSignatures?.[view];
    if (signature) localStorage.setItem(studentBadgeKey(view), signature);
    renderStudentNavigationBadges(state.dashboard?.projects || [], state.dashboard?.submissions || []);
  }
}

async function api(action, payload = {}) {
  if (isDemoMode()) return demoApi(action, payload);

  const response = await fetch(CONFIG.APPS_SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action,
      token: state.auth?.token || '',
      payload
    })
  });
  const data = await response.json();
  if (!data.ok) throw new Error(data.message || 'ระบบไม่สามารถทำรายการได้');
  return data.data || {};
}

async function sendPresenterDemoCard(kind, note = '', extra = {}) {
  if (!PRESENTER_MODE || !CONFIG.APPS_SCRIPT_URL) return {};
  try {
    const response = await fetch(CONFIG.APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'sendDemoCard', payload: { kind, note, ...extra } })
    });
    const result = await response.json();
    if (!result.ok) throw new Error(result.message || 'ส่งอีเมลไม่สำเร็จ');
    return { ...result.data, demoEmailSent: !!result.data?.emailSent };
  } catch (error) {
    return { demoEmailError: error.message || String(error) };
  }
}

function triggerProfilePhotoPicker() {
  const user = state.auth?.user;
  if (!user) return;
  const input = document.getElementById('profilePhotoInput');
  if (input) input.click();
}

async function handleProfilePhotoChange(event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;

  try {
    if (!file.type.startsWith('image/')) throw new Error('กรุณาเลือกไฟล์รูปภาพ');
    const payload = await readImagePayload(file);
    const result = await api('updateProfilePhoto', payload);
    state.auth.user = result.user;
    if (state.dashboard) state.dashboard.user = result.user;
    syncDashboardPhoto(result.user);
    saveAuth(state.auth);
    render();
    toast('เปลี่ยนรูปโปรไฟล์เรียบร้อยแล้ว');
  } catch (error) {
    toast(error.message, true);
  }
}

function readImagePayload(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const size = 360;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const context = canvas.getContext('2d');
        const scale = Math.max(size / image.width, size / image.height);
        const width = image.width * scale;
        const height = image.height * scale;
        const x = (size - width) / 2;
        const y = (size - height) / 2;
        context.fillStyle = '#f8fafc';
        context.fillRect(0, 0, size, size);
        context.drawImage(image, x, y, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
        resolve({
          fileName: file.name || `profile-${Date.now()}.jpg`,
          fileMimeType: 'image/jpeg',
          fileData: dataUrl.split(',').pop()
        });
      };
      image.onerror = () => reject(new Error('อ่านรูปภาพไม่สำเร็จ'));
      image.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('อ่านไฟล์ไม่สำเร็จ'));
    reader.readAsDataURL(file);
  });
}

function syncDashboardPhoto(user) {
  if (!state.dashboard || !user) return;
  const keys = [user.userId, user.studentId, user.email].filter(Boolean).map(value => String(value).toLowerCase());
  (state.dashboard.projects || []).forEach(project => {
    (project.students || []).forEach(student => {
      const studentKeys = [student.userId, student.studentId].filter(Boolean).map(value => String(value).toLowerCase());
      if (studentKeys.some(key => keys.includes(key))) student.photoUrl = user.photoUrl || '';
    });
  });
  (state.dashboard.submissions || []).forEach(submission => {
    const submissionKey = String(submission.studentId || '').toLowerCase();
    if (keys.includes(submissionKey)) submission.studentPhotoUrl = user.photoUrl || '';
  });
}

function readFilePayload(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      resolve({
        fileName: file.name,
        fileMimeType: file.type || 'application/octet-stream',
        fileData: result.includes(',') ? result.split(',').pop() : result
      });
    };
    reader.onerror = () => reject(new Error('อ่านไฟล์ไม่สำเร็จ'));
    reader.readAsDataURL(file);
  });
}

function isPdfFile(file) {
  const fileName = String(file?.name || '').toLowerCase();
  return file?.type === 'application/pdf' || fileName.endsWith('.pdf');
}

function isDemoMode() {
  return REQUESTED_DEMO || CONFIG.DEMO_MODE || !CONFIG.APPS_SCRIPT_URL || CONFIG.APPS_SCRIPT_URL.includes('PASTE_');
}

function hasStoredAuth(auth) {
  return Boolean(auth && auth.token && auth.user);
}

function showApp() {
  elements.loginView.classList.add('hidden');
  elements.appView.classList.remove('hidden');
}

function showLogin() {
  elements.appView.classList.add('hidden');
  elements.loginView.classList.remove('hidden');
  hidePasswordModal();
}

function renderLoadingShell() {
  const user = state.auth?.user || {};
  const role = user.role || 'student';
  elements.roleBadge.textContent = 'Loading';
  elements.workspaceTitle.textContent = 'กำลังโหลดข้อมูลของคุณ';
  elements.workspaceSubtitle.textContent = 'กำลังเตรียมข้อมูลการส่งโครงงาน';
  elements.userName.textContent = user.name || 'กำลังโหลด';
  elements.userEmail.textContent = role === 'student'
    ? (user.school || user.email || `รหัส ${user.studentId || user.userId || '-'}`)
    : (user.email || user.userId || '-');
  ensureProfileShell();
  setAvatarContent(elements.userInitial, user.photoUrl || '', userInitialText(user), user.name || 'ผู้ใช้งาน');
  renderProfileShell(user, []);
  applyStudentShell(role);
  if (role === 'student') {
    renderStudentLoadingDashboard(user);
    elements.reviewQueue.innerHTML = loadingState('กำลังโหลดรายการตรวจงาน');
    renderSubmitOptions([]);
    applyRoleVisibility(role);
    return;
  }
  elements.statsGrid.innerHTML = [1, 2, 3, 4].map(() => `
    <div class="stat-card skeleton-card">
      <span></span>
      <strong></strong>
    </div>
  `).join('');
  elements.projectList.innerHTML = loadingState('กำลังโหลดโครงงานและทีมอาจารย์ที่ปรึกษา');
  elements.submissionList.innerHTML = loadingState('กำลังโหลดประวัติการส่งงาน');
  elements.reviewQueue.innerHTML = loadingState('กำลังโหลดรายการตรวจงาน');
  renderSubmitOptions([]);
  applyRoleVisibility(role);
}

function renderStudentLoadingDashboard(user) {
  const overviewPanel = document.getElementById('overviewPanel');
  if (!overviewPanel) return;
  const name = user.name || 'นักเรียน';
  overviewPanel.innerHTML = `
    <div class="student-dashboard">
      <section class="student-greeting">
        <p>สวัสดีครับ,</p>
        <h1>${escapeHtml(name)}</h1>
        <strong>กำลังเตรียมข้อมูลของคุณ</strong>
      </section>

      <section class="student-dashboard-grid">
        <article class="student-card student-profile-card student-loading-card">
          <div class="student-loading-circle"></div>
          <div class="student-loading-stack">
            <span class="student-loading-line medium"></span>
            <span class="student-loading-line short"></span>
            <span class="student-loading-line"></span>
          </div>
          <div class="student-loading-stack">
            <span class="student-loading-button"></span>
            <span class="student-loading-button muted"></span>
          </div>
        </article>

        <article class="student-card student-work-overview-card student-loading-card">
          <span class="student-loading-line medium"></span>
          <div class="student-donut-wrap">
            <div class="student-loading-donut"></div>
            <div class="student-loading-stack">
              <span class="student-loading-line"></span>
              <span class="student-loading-line"></span>
              <span class="student-loading-line short"></span>
            </div>
          </div>
          <span class="student-loading-button"></span>
        </article>

        <article class="student-card student-project-card student-loading-card">
          <span class="student-loading-line medium"></span>
          <div class="student-loading-project">
            <span class="student-loading-icon"></span>
            <div class="student-loading-stack">
              <span class="student-loading-line"></span>
              <span class="student-loading-line"></span>
              <span class="student-loading-line short"></span>
            </div>
          </div>
        </article>

        <article class="student-card student-calendar-card student-loading-card">
          <span class="student-loading-line medium"></span>
          <div class="student-loading-stack">
            <span class="student-loading-line"></span>
            <span class="student-loading-line"></span>
            <span class="student-loading-line short"></span>
          </div>
        </article>

        <article class="student-card student-submission-card student-loading-card">
          <span class="student-loading-line medium"></span>
          <span class="student-loading-line"></span>
          <span class="student-loading-line"></span>
          <span class="student-loading-line short"></span>
        </article>
      </section>
    </div>
  `;
}

function loadingState(text) {
  return `
    <div class="loading-state">
      <span></span>
      <strong>${escapeHtml(text)}</strong>
      <small>รอสักครู่ ระบบกำลังจัดข้อมูลให้เรียบร้อย</small>
    </div>
  `;
}

function isAuthError(error) {
  return /เข้าสู่ระบบ|เซสชัน|หมดอายุ|token|session|ไม่ถูกต้อง/i.test(error.message || '');
}

function clearAuth() {
  localStorage.removeItem(STORAGE_KEY);
  state.auth = null;
  state.dashboard = null;
  state.view = 'overview';
}

function maybeForcePasswordChange() {
  if (state.auth?.provider === 'google') {
    hidePasswordModal();
    return;
  }
  if (state.auth?.user?.mustChangePassword) {
    showPasswordModal();
  } else {
    hidePasswordModal();
  }
}

function showPasswordModal() {
  elements.passwordModal.classList.remove('hidden');
  window.setTimeout(() => elements.currentPassword.focus(), 80);
}

function hidePasswordModal() {
  elements.passwordModal.classList.add('hidden');
}

async function logout() {
  if (state.auth) {
    setBusy(elements.logoutButton, true, 'กำลังออกจากระบบ...');
    try {
      await api('logout');
    } catch (error) {
      // ออกจากเครื่องนี้ได้เสมอ แม้บริการบันทึกประวัติจะไม่ตอบกลับ
    }
  }
  clearAuth();
  const url = new URL(window.location.href);
  if (url.searchParams.has('student')) {
    url.searchParams.delete('student');
    window.history.replaceState({}, '', url);
  }
  window.location.reload();
}

function saveAuth(auth) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(auth));
}

function getAuth() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
  } catch (error) {
    return null;
  }
}

function setBusy(button, busy, label) {
  button.disabled = busy;
  button.textContent = label;
}

function toast(message, error = false) {
  elements.toast.textContent = message;
  elements.toast.classList.toggle('error', error);
  elements.toast.classList.add('show');
  window.setTimeout(() => elements.toast.classList.remove('show'), 3600);
}

function getSubtitle(role) {
  if (role === 'student') return 'ส่งงานใหม่ ติดตามผลตรวจ และดูข้อเสนอแนะจากอาจารย์';
  if (role === 'admin') return 'จัดการผู้ใช้งาน โครงงาน และภาพรวมการส่งงานทั้งหมด';
  if (['co_advisor', 'school_advisor'].includes(role)) return 'ติดตามสถานะและดูไฟล์งานของโครงงานที่ได้รับมอบหมาย';
  return 'ตรวจงาน อนุมัติ ส่งแก้ไข และแจ้งเตือนนักเรียนผ่านอีเมล';
}

function deriveStats(projects, submissions, queue) {
  return {
    projects: projects.length,
    submitted: submissions.length,
    pending: state.auth?.user?.role === 'admin'
      ? submissions.filter(item => ['ส่งแล้ว', 'รอตรวจ'].includes(item.status)).length
      : queue.length,
    approved: submissions.filter(item => item.status === 'อนุมัติ').length
  };
}

function statusClass(status) {
  if (status === 'อนุมัติ') return 'success';
  if (status === 'ขอแก้ไข') return 'danger';
  return 'warning';
}

function formatDate(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function emptyState(text) {
  return `<div class="empty-state">${escapeHtml(text)}</div>`;
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[char]);
}

function escapeAttribute(value) {
  return escapeHtml(value).replace(/`/g, '&#096;');
}

function getDemoStore() {
  const existing = localStorage.getItem(DEMO_KEY);
  if (existing) {
    const data = JSON.parse(existing);
    const refreshed = refreshDemoFixtures(data);
    const changed = addDemoReviewHistory(data);
    const updatedNotifications = addDemoTeacherRecipients(data);
    if (ensureDemoThirtyProjects(data) || changed || updatedNotifications || refreshed) setDemoStore(data);
    return data;
  }

  const now = new Date().toISOString();
  const dueIn = days => new Date(Date.now() + days * 86400000).toISOString();
  const data = {
    users: [
      { userId: 'admin@example.com', password: 'admin123', role: 'admin', name: 'ผู้ดูแลระบบ', email: 'admin@example.com', mustChangePassword: false },
      { userId: '00000001', password: '1234', role: 'student', name: 'ธันวา พิพัฒน์', email: 'student@example.com', studentId: '00000001', school: 'โรงเรียนสาธิตศรีวิทยา', phone: '0000000001', photoUrl: '', mustChangePassword: false },
      { userId: '00000002', password: '1234', role: 'student', name: 'พิมพ์ชนก ศิริวัฒน์', email: 'friend@example.com', studentId: '00000002', school: 'โรงเรียนสาธิตศรีวิทยา', phone: '0000000002', photoUrl: '', mustChangePassword: false },
      { userId: '00000003', password: '1234', role: 'student', name: 'ณัฐชา วัฒนกิจ', email: 'sample3@example.com', studentId: '00000003', school: 'โรงเรียนสาธิตนครไทย', mustChangePassword: false },
      { userId: '00000004', password: '1234', role: 'student', name: 'ภูริณัฐ แสงทิพย์', email: 'sample4@example.com', studentId: '00000004', school: 'โรงเรียนสาธิตนครไทย', mustChangePassword: false },
      { userId: 'advisor@example.com', password: 'demo123', role: 'advisor', name: 'ดร. กานต์ธิดา สุขสกุล', email: 'advisor@example.com', phone: '0000000011', school: 'มหาวิทยาลัยสมมติ', photoUrl: '' },
      { userId: 'coadvisor@example.com', password: 'demo123', role: 'co_advisor', name: 'รศ. ดร. วรเมธ ธีรพงศ์', email: 'coadvisor@example.com', phone: '0000000012', school: 'มหาวิทยาลัยสมมติ', photoUrl: '' },
      { userId: 'schooladvisor@example.com', password: 'demo123', role: 'school_advisor', name: 'อาจารย์ มาลินี สุขใจ', email: 'schooladvisor@example.com', phone: '0000000013', school: 'โรงเรียนสาธิตศรีวิทยา', photoUrl: '' }
    ],
    projects: [
      {
        projectId: 'PF-001',
        title: 'ระบบแจ้งเตือนคุณภาพน้ำด้วย IoT',
        studentIds: '00000001,00000002',
        studentNames: 'ธันวา พิพัฒน์,พิมพ์ชนก ศิริวัฒน์',
        advisorId: 'advisor@example.com',
        coAdvisorId: 'coadvisor@example.com',
        schoolAdvisorId: 'schooladvisor@example.com',
        school: 'MD',
        dueDate: dueIn(30),
        deadlines: { progress_1: dueIn(7), proposal: dueIn(15), final_report: dueIn(30) },
        status: 'กำลังดำเนินการ'
      },
      {
        projectId: 'SSC13-SE-02',
        title: 'ระบบคัดแยกวัสดุรีไซเคิลด้วยภาพ',
        studentIds: '00000003,00000004',
        studentNames: 'ณัฐชา วัฒนกิจ,ภูริณัฐ แสงทิพย์',
        advisorId: 'coadvisor@example.com',
        coAdvisorId: 'advisor@example.com',
        school: 'SE',
        dueDate: dueIn(35),
        deadlines: { progress_1: dueIn(3), proposal: dueIn(18), final_report: dueIn(35) },
        status: 'กำลังดำเนินการ'
      }
    ],
    submissions: [
      { submissionId: 'DEMO-001', projectId: 'PF-001', stageId: 'progress_1', version: 1, studentId: '00000001', studentNames: 'ธันวา พิพัฒน์', title: 'รายงานความก้าวหน้า', workType: 'รายงานความก้าวหน้า', fileUrl: 'demo-project.pdf', status: 'ส่งแล้ว', createdAt: now, updatedAt: now },
      { submissionId: 'DEMO-002', projectId: 'SSC13-SE-02', stageId: 'progress_1', version: 1, studentId: '00000003', studentNames: 'ณัฐชา วัฒนกิจ', title: 'รายงานความก้าวหน้า', workType: 'รายงานความก้าวหน้า', fileUrl: 'demo-project.pdf', status: 'อนุมัติ', createdAt: now, updatedAt: now },
      { submissionId: 'DEMO-003', projectId: 'SSC13-SE-02', stageId: 'proposal', version: 1, studentId: '00000004', studentNames: 'ภูริณัฐ แสงทิพย์', title: 'โครงร่างโครงงาน', workType: 'ข้อเสนอโครงงาน', fileUrl: 'demo-project.pdf', status: 'ขอแก้ไข', reviewerId: 'coadvisor@example.com', reviewerName: 'รศ. ดร. วรเมธ ธีรพงศ์', reviewerNote: 'กรุณาเพิ่มวัตถุประสงค์และวิธีดำเนินงานให้ชัดเจน', createdAt: now, updatedAt: now }
    ],
    notifications: [
      { projectId: 'PF-001', processId: 'progress_1', daysBefore: 7, kind: 'deadline', sentAt: now, recipients: ['student@example.com', 'friend@example.com', 'advisor@example.com', 'coadvisor@example.com'] },
      { projectId: 'SSC13-SE-02', processId: 'progress_1', daysBefore: 3, kind: 'deadline', sentAt: now, recipients: ['sample3@example.com', 'sample4@example.com', 'advisor@example.com'] },
      { projectId: 'PF-001', processId: 'progress_1', kind: 'teammate', sentAt: now, recipients: ['friend@example.com'] },
      { projectId: 'PF-001', processId: 'progress_1', kind: 'review', sentAt: now, recipients: ['advisor@example.com'] }
    ]
  };
  addDemoReviewHistory(data);
  ensureDemoThirtyProjects(data);
  localStorage.setItem(DEMO_KEY, JSON.stringify(data));
  return data;
}

function refreshDemoFixtures(data) {
  let changed = false;
  const names = {
    'นักเรียน ก': 'ธันวา พิพัฒน์', 'นักเรียน ข': 'พิมพ์ชนก ศิริวัฒน์',
    'นักเรียน ค': 'ณัฐชา วัฒนกิจ', 'นักเรียน ง': 'ภูริณัฐ แสงทิพย์',
    'อาจารย์ ก': 'ดร. กานต์ธิดา สุขสกุล', 'อาจารย์ ข': 'รศ. ดร. วรเมธ ธีรพงศ์',
    'อาจารย์ ค': 'อาจารย์ มาลินี สุขใจ',
    'โรงเรียน ก': 'โรงเรียนสาธิตศรีวิทยา', 'โรงเรียน ข': 'โรงเรียนสาธิตนครไทย'
  };
  const firstNames = ['กฤติน', 'ชญานิน', 'ธนกฤต', 'ณิชมน', 'ภัทรพล', 'ปาริฉัตร', 'วรินทร', 'พิชชาภา', 'สิรภพ', 'อริสรา', 'คณิน', 'มนัสวี', 'ธีรภัทร', 'ณัฐธิดา'];
  const lastNames = ['ศิริกุล', 'วัฒนศิลป์', 'ธนากร', 'รุ่งเรือง', 'พิทักษ์พร', 'กิตติวัฒน์', 'โชติภัทร', 'รัตนวงศ์'];
  const rename = value => {
    const text = String(value || '');
    return text.replace(/นักเรียน (\d+) ([กข])/g, (_, number, member) => {
      const index = (Number(number) - 1) * 2 + (member === 'ข' ? 1 : 0);
      return `${firstNames[index % firstNames.length]} ${lastNames[Math.floor(index / firstNames.length) % lastNames.length]}`;
    }).replace(/นักเรียน [ก-ง]|อาจารย์ [ก-ค]|โรงเรียน [กข]/g, match => names[match] || match);
  };
  for (const group of ['users', 'projects', 'submissions']) {
    for (const item of data[group] || []) {
      for (const key of ['name', 'studentNames', 'reviewerName', 'school']) {
        if (typeof item[key] === 'string') {
          const updated = rename(item[key]);
          if (updated !== item[key]) { item[key] = updated; changed = true; }
        }
      }
    }
  }
  const revision = (data.submissions || []).find(item => item.submissionId === 'DEMO-003');
  if (revision && revision.status === 'ส่งแล้ว') {
    Object.assign(revision, { status: 'ขอแก้ไข', reviewerId: 'coadvisor@example.com',
      reviewerName: 'รศ. ดร. วรเมธ ธีรพงศ์', reviewerNote: 'กรุณาเพิ่มวัตถุประสงค์และวิธีดำเนินงานให้ชัดเจน' });
    changed = true;
  }
  return changed;
}

function demoGeneratedName(index) {
  const firstNames = ['กฤติน', 'ชญานิน', 'ธนกฤต', 'ณิชมน', 'ภัทรพล', 'ปาริฉัตร', 'วรินทร', 'พิชชาภา', 'สิรภพ', 'อริสรา', 'คณิน', 'มนัสวี', 'ธีรภัทร', 'ณัฐธิดา'];
  const lastNames = ['ศิริกุล', 'วัฒนศิลป์', 'ธนากร', 'รุ่งเรือง', 'พิทักษ์พร', 'กิตติวัฒน์', 'โชติภัทร', 'รัตนวงศ์'];
  return `${firstNames[index % firstNames.length]} ${lastNames[Math.floor(index / firstNames.length) % lastNames.length]}`;
}

function addDemoTeacherRecipients(data) {
  let changed = false;
  data.notifications = data.notifications || [];
  for (const item of data.notifications || []) {
    const sample = item.projectId === 'PF-001' && item.processId === 'progress_1' && item.daysBefore === 7
      ? ['advisor@example.com', 'coadvisor@example.com']
      : item.projectId === 'SSC13-SE-02' && item.processId === 'progress_1' && item.daysBefore === 3
        ? ['advisor@example.com'] : [];
    for (const email of sample) {
      if (!(item.recipients || []).includes(email)) {
        item.recipients = [...(item.recipients || []), email];
        changed = true;
      }
    }
  }
  for (const [kind, email] of [['teammate', 'friend@example.com'], ['review', 'advisor@example.com']]) {
    if (!data.notifications.some(item => item.projectId === 'PF-001' && item.processId === 'progress_1' && item.kind === kind)) {
      data.notifications.push({ projectId: 'PF-001', processId: 'progress_1', kind, sentAt: new Date().toISOString(), recipients: [email] });
      changed = true;
    }
  }
  return changed;
}

function ensureDemoThirtyProjects(data) {
  if (data.projects.some(project => project.projectId === 'SSC13-CH-03')) return false;
  const dueIn = days => new Date(Date.now() + days * 86400000).toISOString();
  const branches = ['CH', 'SE', 'FD', 'MMA'];
  for (let index = 0; index < 28; index += 1) {
    const projectId = `SSC13-${branches[index % branches.length]}-${String(Math.floor(index / 4) + 3).padStart(2, '0')}`;
    const studentIds = [String(90000001 + index * 2), String(90000002 + index * 2)];
    studentIds.forEach((studentId, member) => data.users.push({
      userId: studentId, studentId, password: '1234', role: 'student',
      name: demoGeneratedName(index * 2 + member), email: '', mustChangePassword: false
    }));
    data.projects.push({
      projectId, title: `โครงงานวิทยาศาสตร์ ${branches[index % branches.length]} ลำดับ ${index + 1}`,
      studentIds: studentIds.join(','), studentNames: studentIds.map((_, member) => demoGeneratedName(index * 2 + member)).join(','),
      advisorId: index % 2 ? 'advisor@example.com' : 'coadvisor@example.com',
      coAdvisorId: index % 2 ? 'coadvisor@example.com' : 'advisor@example.com',
      school: branches[index % branches.length], dueDate: dueIn(45 + index),
      deadlines: { progress_1: dueIn(10 + index), proposal: dueIn(25 + index), final_report: dueIn(45 + index) },
      status: 'กำลังดำเนินการ'
    });
  }
  return true;
}

function addDemoReviewHistory(data) {
  if (data.submissions.some(item => item.submissionId === 'DEMO-HISTORY-1')) return false;
  const base = {
    projectId: 'SSC13-SE-02', stageId: 'progress_1', studentId: '00000003',
    studentNames: 'ณัฐชา วัฒนกิจ', title: 'รายงานความก้าวหน้า',
    workType: 'รายงานความก้าวหน้า', fileUrl: 'demo-project.pdf',
    reviewerId: 'coadvisor@example.com', reviewerName: 'รศ. ดร. วรเมธ ธีรพงศ์', status: 'ขอแก้ไข'
  };
  data.submissions.push(
    { ...base, submissionId: 'DEMO-HISTORY-1', version: 1, reviewerNote: 'กรุณาเพิ่มตารางผลทดลองและระบุวิธีเก็บข้อมูลให้ชัดเจน', createdAt: new Date(Date.now() - 14 * 86400000).toISOString(), updatedAt: new Date(Date.now() - 13 * 86400000).toISOString() },
    { ...base, submissionId: 'DEMO-HISTORY-2', version: 2, reviewerNote: 'ตารางครบแล้ว กรุณาแก้คำอธิบายรูปที่ 2 และตรวจหน่วยวัดอีกครั้ง', createdAt: new Date(Date.now() - 8 * 86400000).toISOString(), updatedAt: new Date(Date.now() - 7 * 86400000).toISOString() }
  );
  return true;
}

function setDemoStore(data) {
  localStorage.setItem(DEMO_KEY, JSON.stringify(data));
}

async function demoApi(action, payload) {
  const store = getDemoStore();

  if (action === 'login') {
    const account = String(payload.account || '').trim().toLowerCase();
    const user = store.users.find(item => [item.userId, item.email, item.studentId].filter(Boolean).map(String).map(value => value.toLowerCase()).includes(account));
    if (!user || user.password !== payload.password) throw new Error('บัญชีผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
    const { password, ...safeUser } = user;
    return { token: `demo-${safeUser.userId}-${Date.now()}`, user: safeUser };
  }

  if (!state.auth) throw new Error('กรุณาเข้าสู่ระบบ');

  if (action === 'logout') return { ok: true };

  if (action === 'dashboard') {
    return demoDashboard(store, state.auth.user);
  }
  if (action === 'updateGroupConfig') {
    if (state.auth.user.role !== 'admin') throw new Error('เฉพาะผู้ดูแลระบบเท่านั้น');
    store.groupConfig = { all: payload.all || '', students: payload.students || '', advisors: payload.advisors || '' };
    setDemoStore(store);
    return store.groupConfig;
  }
  if (action === 'sendGroupNotice') {
    if (state.auth.user.role !== 'admin') throw new Error('เฉพาะผู้ดูแลระบบเท่านั้น');
    if (!store.groupConfig?.[payload.group]) throw new Error('ยังไม่ได้ตั้งค่าอีเมลของกลุ่มนี้');
    return { sent: true, email: store.groupConfig[payload.group] };
  }

  if (action === 'changePassword') {
    const user = findDemoUser(store, state.auth.user.userId);
    if (!user || user.password !== payload.currentPassword) throw new Error('รหัสผ่านเดิมไม่ถูกต้อง');
    if (!payload.newPassword || payload.newPassword.length < 4) throw new Error('รหัสผ่านใหม่ต้องมีอย่างน้อย 4 ตัว');
    if (payload.newPassword === payload.currentPassword) throw new Error('กรุณาตั้งรหัสผ่านใหม่ที่ไม่ซ้ำกับรหัสเดิม');
    user.password = payload.newPassword;
    user.mustChangePassword = false;
    user.passwordUpdatedAt = new Date().toISOString();
    setDemoStore(store);
    const { password, ...safeUser } = user;
    return { user: safeUser };
  }

  if (action === 'updateProfilePhoto') {
    const user = findDemoUser(store, state.auth.user.userId);
    if (!user) throw new Error('ไม่พบบัญชีผู้ใช้');
    user.photoUrl = `data:${payload.fileMimeType || 'image/jpeg'};base64,${payload.fileData}`;
    setDemoStore(store);
    const { password, ...safeUser } = user;
    return { user: safeUser };
  }

  if (action === 'updateProfile') {
    const user = findDemoUser(store, state.auth.user.userId);
    if (!user) throw new Error('ไม่พบบัญชีผู้ใช้');
    if (payload.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) throw new Error('รูปแบบอีเมลไม่ถูกต้อง');
    user.email = payload.email || '';
    user.phone = payload.phone || '';
    setDemoStore(store);
    const { password, ...safeUser } = user;
    return { user: safeUser };
  }

  if (action === 'submitWork') {
    const project = store.projects.find(item => item.projectId === payload.projectId);
    if (!project || state.auth.user.role !== 'student' || !splitValues(project.studentIds).includes(state.auth.user.studentId || state.auth.user.userId)) {
      throw new Error('บัญชีนี้ไม่ได้อยู่ในโครงงานที่เลือก');
    }
    const now = new Date().toISOString();
    const stageId = submissionStageId({ workType: payload.workType });
    const stageOrder = ['progress_1', 'proposal', 'final_report'];
    const currentStage = stageOrder.find(id => !store.submissions.some(item =>
      item.projectId === project.projectId && submissionStageId(item) === id && item.status === 'อนุมัติ'
    ));
    if (stageId !== currentStage) throw new Error('ระยะนี้ยังไม่เปิดให้ส่ง');
    const stageSubmissions = store.submissions.filter(item => item.projectId === payload.projectId && submissionStageId(item) === stageId);
    const latest = latestSubmissions(stageSubmissions)[0];
    if (latest && ['ส่งแล้ว', 'รอตรวจ'].includes(latest.status)) throw new Error('งานระยะนี้อยู่ระหว่างรอตรวจ จึงยังส่งซ้ำไม่ได้');
    if (!payload.fileName || !String(payload.fileName).toLowerCase().endsWith('.pdf')) throw new Error('อัปโหลดได้เฉพาะไฟล์ PDF เท่านั้น');
    const fileUrl = 'demo-project.pdf';
    store.submissions.unshift({
      submissionId: `S-${Date.now()}`,
      projectId: payload.projectId,
      stageId,
      version: stageSubmissions.length + 1,
      title: project?.title || payload.workType || 'ไฟล์โครงงาน',
      workType: payload.workType,
      fileUrl,
      note: payload.note,
      status: 'ส่งแล้ว',
      studentId: state.auth.user.studentId || state.auth.user.userId,
      studentNames: state.auth.user.name,
      projectTitle: project?.title || payload.projectId,
      createdAt: now,
      updatedAt: now
    });
    const teammateEmails = splitValues(project.studentIds)
      .filter(id => id !== (state.auth.user.studentId || state.auth.user.userId))
      .map(id => findDemoUser(store, id)?.email).filter(Boolean);
    if (teammateEmails.length) store.notifications.unshift({ projectId: project.projectId, processId: stageId, kind: 'teammate', sentAt: now, recipients: teammateEmails });
    const advisorEmail = findDemoUser(store, project.advisorId)?.email;
    if (advisorEmail) store.notifications.unshift({ projectId: project.projectId, processId: stageId, kind: 'review', sentAt: now, recipients: [advisorEmail] });
    setDemoStore(store);
    return { ok: true, teammateEmailsSent: 0 };
  }

  if (action === 'reviewSubmission') {
    const submission = store.submissions.find(item => item.submissionId === payload.submissionId);
    if (!submission) throw new Error('ไม่พบรายการส่งงาน');
    const project = store.projects.find(item => item.projectId === submission.projectId);
    if (!project || !['advisor', 'co_advisor'].includes(state.auth.user.role) || ![state.auth.user.userId, state.auth.user.email].filter(Boolean).includes(project.advisorId)) {
      throw new Error('บัญชีนี้ไม่มีสิทธิ์ตรวจโครงงานนี้');
    }
    if (latestSubmissions(store.submissions.filter(item => item.projectId === submission.projectId)).find(item => submissionStageId(item) === submissionStageId(submission))?.submissionId !== submission.submissionId) {
      throw new Error('ตรวจได้เฉพาะไฟล์ฉบับล่าสุด');
    }
    submission.status = payload.status;
    submission.reviewerNote = payload.note;
    submission.reviewerId = state.auth.user.userId;
    submission.reviewerName = state.auth.user.name;
    submission.updatedAt = new Date().toISOString();
    const resultEmails = [...splitValues(project.studentIds).map(id => findDemoUser(store, id)?.email), findDemoUser(store, project.coAdvisorId)?.email, findDemoUser(store, project.schoolAdvisorId)?.email].filter(Boolean);
    if (resultEmails.length) store.notifications.unshift({ projectId: project.projectId, processId: submissionStageId(submission), kind: 'review_result', resultStatus: payload.status, sentAt: submission.updatedAt, recipients: [...new Set(resultEmails)] });
    setDemoStore(store);
    return { ok: true };
  }

  if (action === 'sendReminder') {
    if (state.auth.user.role !== 'admin') throw new Error('เฉพาะผู้ดูแลระบบเท่านั้นที่ส่งอีเมลเตือนได้');
    return { count: demoDashboard(store, state.auth.user).reviewQueue.length };
  }

  if (action === 'updateDeadline') {
    const project = store.projects.find(item => item.projectId === payload.projectId);
    if (!project) throw new Error('ไม่พบโครงงาน');
    project.deadlines = { ...(project.deadlines || {}), [payload.processId]: payload.dueDate };
    if (payload.processId === 'final_report') project.dueDate = payload.dueDate;
    setDemoStore(store);
    return { projectId: payload.projectId, processId: payload.processId, dueDate: payload.dueDate, calendarCreated: true };
  }

  if (action === 'updateAllDeadlines') {
    if (state.auth.user.role !== 'admin') throw new Error('เฉพาะผู้ดูแลระบบเท่านั้น');
    if (!['progress_1', 'proposal', 'final_report'].includes(payload.processId) || !payload.dueDate || Number.isNaN(new Date(payload.dueDate).getTime())) throw new Error('กรุณาเลือกระยะงานและวันเวลาที่ถูกต้อง');
    const live = await sendPresenterDemoCard('deadline', '', { processId: payload.processId, dueDate: payload.dueDate });
    if (PRESENTER_MODE && !live.emailSent && !live.calendarCreated) throw new Error(live.demoEmailError || 'ส่งอีเมลและสร้างกิจกรรมสาธิตไม่สำเร็จ');
    const savedDueDate = live.dueDate || payload.dueDate;
    store.projects.forEach(project => {
      project.deadlines = { ...(project.deadlines || {}), [payload.processId]: savedDueDate };
      if (payload.processId === 'final_report') project.dueDate = savedDueDate;
    });
    setDemoStore(store);
    return { total: store.projects.length, updated: store.projects.length,
      dueDate: savedDueDate,
      calendarCreated: live.calendarCreated ? 1 : 0, calendarInvitees: live.calendarInviteSent ? 1 : 0,
      demoEmailSent: !!live.emailSent, alreadySent: !!live.alreadySent,
      demoEmailError: live.demoEmailError || live.errors?.join(' · ') || '', failures: [] };
  }

  if (action === 'installDeadlineAutomation') {
    return { installed: true, schedule: 'ทุกวันประมาณ 08:00 น.' };
  }

  if (action === 'scanDeadlinesNow') {
    return { sent: 0 };
  }

  if (action === 'runOneMinuteDemo') {
    if (state.auth.user.role !== 'admin') throw new Error('เฉพาะผู้ดูแลระบบเท่านั้น');
    const live = await sendPresenterDemoCard('one_minute');
    return { recipient: 'tanapornr68@nu.ac.th', dueDate: live.dueDate || new Date(Date.now() + 60000).toISOString(), emailSent: !!live.emailSent, calendarCreated: !!live.calendarCreated, calendarAttachmentSent: !!live.calendarAttachmentSent, errors: live.demoEmailError ? [live.demoEmailError] : live.errors || [] };
  }

  if (action === 'createUser') {
    const normalized = normalizeNewUser(payload);
    if (findDemoUser(store, normalized.userId) || findDemoUser(store, normalized.email) || findDemoUser(store, normalized.studentId)) throw new Error('มีบัญชีนี้แล้ว');
    store.users.push(normalized);
    setDemoStore(store);
    return {
      credentials: {
        userId: normalized.userId,
        password: normalized.password,
        name: normalized.name,
        generated: normalized.generated
      }
    };
  }

  if (action === 'generateStudentAccounts') {
    const credentials = [];
    store.projects.forEach(project => {
      const ids = splitValues(project.studentIds);
      const names = splitValues(project.studentNames);
      ids.forEach((studentId, index) => {
        if (findDemoUser(store, studentId)) return;
        const password = generateDemoPassword();
        const user = {
          userId: studentId,
          password,
          role: 'student',
          name: names[index] || studentId,
          email: '',
          studentId,
          school: project.school || '',
          generated: true,
          mustChangePassword: true
        };
        store.users.push(user);
        credentials.push({ userId: studentId, password, name: user.name, generated: true, mustChangePassword: true });
      });
    });
    setDemoStore(store);
    return { credentials };
  }

  if (action === 'createProject') {
    if (store.projects.some(item => item.projectId === payload.projectId)) throw new Error('มีรหัสโครงงานนี้แล้ว');
    store.projects.push({ ...payload, status: 'กำลังดำเนินการ' });
    setDemoStore(store);
    return { ok: true };
  }

  throw new Error('ยังไม่รองรับคำสั่งนี้');
}

function normalizeNewUser(payload) {
  const role = payload.role || 'student';
  const generated = !payload.password;
  const password = payload.password || generateDemoPassword();
  const email = String(payload.email || '').trim();
  const studentId = String(payload.studentId || '').trim();

  if (role === 'student') {
    if (!studentId && !payload.userId) throw new Error('นักเรียนต้องมีรหัสนักเรียน');
    return {
      ...payload,
      userId: studentId || payload.userId,
      studentId: studentId || payload.userId,
      password,
      generated,
      mustChangePassword: true
    };
  }

  if (!email && !payload.userId) throw new Error('admin/อาจารย์ต้องใช้อีเมลเป็น USER');
  return {
    ...payload,
    userId: email || payload.userId,
    email: email || payload.userId,
    password,
    generated,
    mustChangePassword: false
  };
}

function findDemoUser(store, account) {
  const key = String(account || '').trim().toLowerCase();
  if (!key) return null;
  return store.users.find(item => [item.userId, item.email, item.studentId].filter(Boolean).map(String).map(value => value.toLowerCase()).includes(key)) || null;
}

function generateDemoPassword() {
  return Array.from({ length: 4 }, () => Math.floor(Math.random() * 10)).join('');
}

function demoPersonName(store, account) {
  const user = findDemoUser(store, account);
  return user?.name || account || '';
}

function demoAdvisorProfile(store, account, role) {
  const user = findDemoUser(store, account) || {};
  return {
    userId: user.userId || account || '',
    role,
    name: user.name || account || '',
    email: user.email || emailFromValue(account),
    phone: user.phone || '',
    school: user.school || '',
    photoUrl: user.photoUrl || ''
  };
}

function demoDashboard(store, user) {
  const projects = filterProjects(store.projects, user).map(project => ({
    ...project,
    students: splitValues(project.studentIds).map((studentId, index) => {
      const student = findDemoUser(store, studentId) || {};
      const names = splitValues(project.studentNames);
      return {
        studentId,
        userId: student.userId || studentId,
        name: student.name || names[index] || studentId,
        email: student.email || '',
        photoUrl: student.photoUrl || '',
        phone: student.phone || '',
        school: student.school || project.school || ''
      };
    })
    ,
    advisorName: demoPersonName(store, project.advisorId),
    coAdvisorName: demoPersonName(store, project.coAdvisorId),
    schoolAdvisorName: demoPersonName(store, project.schoolAdvisorId),
    advisorProfiles: [
      demoAdvisorProfile(store, project.advisorId, 'อาจารย์ที่ปรึกษาหลัก'),
      demoAdvisorProfile(store, project.coAdvisorId, 'อาจารย์ที่ปรึกษาร่วม'),
      demoAdvisorProfile(store, project.schoolAdvisorId, 'อาจารย์ที่ปรึกษาโรงเรียน')
    ].filter(item => item.name || item.email || item.userId)
  }));
  const allowedIds = new Set(projects.map(item => item.projectId));
  const submissions = store.submissions.filter(item => user.role === 'admin' || allowedIds.has(item.projectId)).map(item => {
    const project = projects.find(projectItem => projectItem.projectId === item.projectId) || {};
    const student = findDemoUser(store, item.studentId) || {};
    const canReview = ['advisor', 'co_advisor'].includes(user.role) && [user.userId, user.email].filter(Boolean).includes(project.advisorId);
    const canViewFile = user.role === 'admin' || user.role === 'student' || canReview ||
      (['advisor', 'co_advisor'].includes(user.role) && [user.userId, user.email].filter(Boolean).includes(project.coAdvisorId)) ||
      (user.role === 'school_advisor' && (project.schoolAdvisorId === user.userId || project.school === user.school));
    return {
      ...item,
      studentPhotoUrl: student.photoUrl || '',
      studentPhone: student.phone || '',
      studentSchool: student.school || project.school || '',
      canReview,
      canViewFile,
      fileUrl: canViewFile ? item.fileUrl : ''
    };
  });
  const reviewQueue = ['advisor', 'co_advisor'].includes(user.role)
    ? latestSubmissions(submissions).filter(item => item.canReview && ['ส่งแล้ว', 'รอตรวจ'].includes(item.status))
    : [];

  projects.forEach(project => {
    const steps = [
      { processId: 'progress_1', title: 'รายงานความก้าวหน้า (Progress Report)', workType: 'รายงานความก้าวหน้า' },
      { processId: 'proposal', title: 'โครงร่าง (Proposal)', workType: 'ข้อเสนอโครงงาน' },
      { processId: 'final_report', title: 'รายงานฉบับสมบูรณ์ (Final Report)', workType: 'รายงานฉบับสมบูรณ์' }
    ].map(step => {
      const stageItems = submissions.filter(item => item.projectId === project.projectId && submissionStageId(item) === step.processId);
      const latest = latestSubmissions(stageItems)[0];
      const status = latest?.status === 'อนุมัติ' ? 'approved' : (latest?.status === 'ขอแก้ไข' ? 'revision' : (latest ? 'reviewing' : 'not_started'));
      return { ...step, status, dueDate: project.deadlines?.[step.processId] || (step.processId === 'final_report' ? project.dueDate : '') };
    });
    project.progressSteps = steps;
    project.progressCurrent = steps.find(step => !['approved', 'completed'].includes(step.status)) || {};
  });

  return {
    user,
    projects,
    submissions,
    reviewQueue,
    groupConfig: user.role === 'admin' ? (store.groupConfig || {}) : null,
    notificationSummary: demoNotificationSummary(store.notifications || [], allowedIds),
    stats: deriveStats(projects, submissions, reviewQueue)
  };
}

function demoNotificationSummary(rows, allowedIds) {
  const recent = rows.filter(item => allowedIds.has(item.projectId));
  const recipients = recent.flatMap(item => item.recipients || []);
  return {
    people: new Set(recipients.map(email => email.toLowerCase())).size,
    deliveries: recipients.length,
    sevenDays: recent.filter(item => item.daysBefore === 7).reduce((sum, item) => sum + item.recipients.length, 0),
    threeDays: recent.filter(item => item.daysBefore === 3).reduce((sum, item) => sum + item.recipients.length, 0),
    recent
  };
}

function filterProjects(projects, user) {
  if (user.role === 'admin') return projects;
  if (user.role === 'student') {
    const key = user.studentId || user.userId;
    return projects.filter(project => splitValues(project.studentIds).includes(key));
  }
  if (['advisor', 'co_advisor'].includes(user.role)) return projects.filter(project =>
    [user.userId, user.email].filter(Boolean).some(key => [project.advisorId, project.coAdvisorId].includes(key))
  );
  if (user.role === 'school_advisor') return projects.filter(project => project.schoolAdvisorId === user.userId || project.school === user.school);
  return [];
}

function splitValues(value) {
  return String(value || '').split(',').map(item => item.trim()).filter(Boolean);
}

boot();
