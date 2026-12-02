// Shared UI layout for the class attendance system.
// Renders the login overlay and control panel so each page only keeps its
// page-specific content and logic.

const PERIODS = [
  '早修活動', '第一節', '第二節', '第三節', '第四節',
  '午餐時間', '第五節', '第六節', '第七節'
];

const PAGE_CONFIG = {
  Attendance: {
    label: '📋 點名',
    hasPeriod: true,
    actionBtn: { id: 'submitBtn', class: 'btn-attendance', icon: 'fa-paper-plane', label: '提交', onclick: 'submitData()' },
  },
  Points: {
    label: '⭐ 加分',
    hasPeriod: false,
    actionBtn: { id: 'submitBtn', class: 'btn-points', icon: 'fa-floppy-disk', label: '提交', onclick: 'submitData()' },
    extraHtml: `
      <div class="reason-bar">
        <span style="font-size: 13px; font-weight: bold; color: #555;">事由：</span>
        <span class="reason-tag positive active" onclick="selectPresetReason(this, '回答問題')">🙋‍♂️ 回答問題</span>
        <span class="reason-tag positive" onclick="selectPresetReason(this, '作業優良')">📝 作業優良</span>
        <span class="reason-tag positive" onclick="selectPresetReason(this, '課堂熱心')">❤️ 課堂熱心</span>
        <span class="reason-tag positive" onclick="selectPresetReason(this, '小組討論')">👥 小組討論</span>
        <span class="reason-tag positive" onclick="selectPresetReason(this, '表現優異')">👏 表現優異</span>
        <span class="reason-tag negative" onclick="selectPresetReason(this, '課堂講話')">💬 課堂講話</span>
        <span class="reason-tag negative" onclick="selectPresetReason(this, '不專心')">💤 不專心</span>
        <span class="reason-tag negative" onclick="selectPresetReason(this, '遲到')">⏰ 遲到</span>
        <span class="reason-tag negative" onclick="selectPresetReason(this, '未帶課本')">📚 未帶課本</span>
        <span class="reason-tag negative" onclick="selectPresetReason(this, '缺交作業')">❌ 缺交作業</span>
        <input type="text" id="customReasonInput" class="reason-input" placeholder="自訂事由..." oninput="onCustomReasonChange()">
      </div>
    `,
  },
  Picker: {
    label: '🎲 抽籤',
    hasPeriod: false,
    actionBtn: null,
  },
  SeatMap: {
    label: '🪑 座位',
    hasPeriod: true,
    actionBtn: { id: 'submitBtn', class: 'btn-submit', icon: 'fa-paper-plane', label: '提交點名', onclick: 'submitAttendance()' },
    extraBtn: { id: 'saveSeatsBtn', class: 'btn-save-seats', icon: 'fa-floppy-disk', label: '儲存座位', onclick: 'saveSeats()' },
  },
  Report: {
    label: '📊 統計',
    hasPeriod: false,
    classOnchange: '',
    actionBtn: { id: 'queryBtn', class: 'btn-query', icon: 'fa-magnifying-glass', label: '查詢', onclick: 'loadReport()' },
    extraInputs: true,
  },
  Exam: {
    label: '📝 考試',
    hasPeriod: false,
    classOnchange: '',
    hideClassSelect: true,
    hidePeriodSelect: true,
    actionBtn: null,
  },
};

// Render the login overlay into the given container element.
function renderLoginOverlay(container) {
  container.innerHTML = `
    <div id="loginOverlay" class="login-overlay">
      <div class="login-card">
        <h3><i class="fa-solid fa-user-lock"></i> 教師身分驗證</h3>
        <input type="text" id="accountInput" class="login-input" placeholder="請輸入帳號" autocomplete="off">
        <input type="password" id="passwordInput" class="login-input" placeholder="請輸入密碼" onkeypress="if(event.key==='Enter') verifyLogin()">
        <button id="loginBtn" onclick="verifyLogin()"><i class="fa-solid fa-right-to-bracket"></i> 登入系統</button>
      </div>
    </div>
  `;
}

// Initialize the shared layout: render login overlay + control panel.
// Call this from each page's script, e.g. initLayout('Attendance').
function initLayout(currentPage) {
  const loginRoot = document.getElementById('loginRoot');
  const controlRoot = document.getElementById('controlRoot');
  if (loginRoot) renderLoginOverlay(loginRoot);
  if (controlRoot) renderControlPanel(controlRoot, currentPage);
}

// Render the control panel into the given container element.
function renderControlPanel(container, currentPage) {
  const cfg = PAGE_CONFIG[currentPage] || PAGE_CONFIG.Attendance;
  const classOnchange = cfg.classOnchange ? `onchange="${cfg.classOnchange}"` : 'onchange="loadMembers()"';

  // Build nav options, marking the current page as selected.
  const navOptions = ['Attendance', 'Points', 'Picker', 'SeatMap', 'Report', 'Exam']
    .map(p => {
      const selected = p === currentPage ? 'selected' : '';
      return `<option value="${p}" ${selected}>${PAGE_CONFIG[p].label}</option>`;
    })
    .join('');

  let periodSelect = '';
  if (cfg.hasPeriod) {
    periodSelect = `
      <select id="periodSelect" onchange="loadMembers()" style="min-width: 80px;">
        ${PERIODS.map(p => `<option value="${p}">${p}</option>`).join('')}
      </select>
    `;
  }

  let extraInputs = '';
  if (cfg.extraInputs) {
    extraInputs = `
      <input type="date" id="startDate" title="起始日期">
      <span style="font-size:13px;">～</span>
      <input type="date" id="endDate" title="結束日期">
    `;
  }

  let actionBtnHtml = '';
  if (cfg.actionBtn) {
    const b = cfg.actionBtn;
    actionBtnHtml = `
      <button id="${b.id}" class="action-btn ${b.class}" onclick="${b.onclick}">
        <i class="fa-solid ${b.icon}"></i> ${b.label}
      </button>
    `;
  }

  let extraBtnHtml = '';
  if (cfg.extraBtn) {
    const b = cfg.extraBtn;
    extraBtnHtml = `
      <button id="${b.id}" class="action-btn ${b.class}" onclick="${b.onclick}">
        <i class="fa-solid ${b.icon}"></i> ${b.label}
      </button>
    `;
  }

  container.innerHTML = `
    <div class="control-panel">
      <div class="single-row">
        <select class="nav-select" onchange="navigateToPage(this.value)">
          ${navOptions}
        </select>

        <div style="display: flex; align-items: center; gap: 4px; flex: 1;">
          ${cfg.hideClassSelect ? '' : `
          <span id="teacherNameDisplay" class="teacher-tag" style="display: none;"></span>
          <select id="classSelect" ${classOnchange}>
            <option value="">-- 請先登入 --</option>
          </select>
          `}
          ${cfg.hidePeriodSelect ? '' : periodSelect}
          ${extraInputs}
          ${extraBtnHtml}
          ${actionBtnHtml}
        </div>

        ${cfg.extraHtml || ''}

        <button id="logoutBtn" class="action-btn btn-logout" title="登出" onclick="logout()" style="display:none;">
          <i class="fa-solid fa-right-from-bracket"></i>
        </button>
      </div>
    </div>
  `;
}
