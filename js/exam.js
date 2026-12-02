// Exam page logic for the class attendance system.
// Handles: exam schedule (date + 4 periods), attendance counts (expected/actual/absent),
// current time display, and countdown timer for the current period.

const EXAM_PERIODS = [1, 2, 3, 4];
const PERIOD_LABELS = { 1: '第一節', 2: '第二節', 3: '第三節', 4: '第四節' };

let currentExamDate = '';
let examSchedules = {};   // period -> { subject, start_time, end_time }
let examAttendance = {};  // period -> { expected, actual, absent }
let timerInterval = null;

// ---------- Date helpers ----------
function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// ---------- Load data ----------
async function loadExamData() {
  const date = document.getElementById('examDate').value || todayISO();
  currentExamDate = date;

  try {
    // Load schedules
    const { data: schedules, error: sErr } = await window.sb
      .from('exam_schedules')
      .select('*')
      .eq('exam_date', date)
      .order('period', { ascending: true });
    if (sErr) throw sErr;

    examSchedules = {};
    (schedules || []).forEach(s => { examSchedules[s.period] = s; });

    // Load attendance counts
    const { data: atts, error: aErr } = await window.sb
      .from('exam_attendance')
      .select('*')
      .eq('exam_date', date);
    if (aErr) throw aErr;

    examAttendance = {};
    (atts || []).forEach(a => { examAttendance[a.period] = a; });

    renderSchedule();
    renderAttendanceCounts();
  } catch (e) {
    alert('載入考試資料失敗：' + e.message);
  }
}

// ---------- Render schedule (4 periods) ----------
function renderSchedule() {
  const container = document.getElementById('scheduleContainer');
  container.innerHTML = '';

  EXAM_PERIODS.forEach(p => {
    const s = examSchedules[p] || { subject: '', start_time: '', end_time: '' };
    const item = document.createElement('div');
    item.className = 'schedule-item';
    item.innerHTML = `
      <label>${PERIOD_LABELS[p]}</label>
      <div class="schedule-fields">
        <input type="text" id="subj-${p}" placeholder="科目" value="${escapeHtml(s.subject || '')}">
        <input type="time" id="start-${p}" placeholder="開始" value="${escapeHtml(s.start_time || '')}">
        <input type="time" id="end-${p}" placeholder="結束" value="${escapeHtml(s.end_time || '')}">
      </div>
    `;
    container.appendChild(item);
  });
}

// ---------- Render attendance counts ----------
function renderAttendanceCounts() {
  const container = document.getElementById('attendanceContainer');
  container.innerHTML = '';

  EXAM_PERIODS.forEach(p => {
    const a = examAttendance[p] || { expected: 0, actual: 0, absent: 0 };
    const item = document.createElement('div');
    item.className = 'count-item';
    item.innerHTML = `
      <label>${PERIOD_LABELS[p]}</label>
      <div class="count-fields">
        <input type="number" id="exp-${p}" placeholder="應到" value="${a.expected || 0}" min="0">
        <input type="number" id="act-${p}" placeholder="實到" value="${a.actual || 0}" min="0">
        <input type="number" id="abs-${p}" placeholder="缺席" value="${a.absent || 0}" min="0">
      </div>
    `;
    container.appendChild(item);
  });
}

// ---------- Save schedule ----------
async function saveSchedule() {
  const date = currentExamDate || todayISO();
  const rows = [];

  for (const p of EXAM_PERIODS) {
    const subject = document.getElementById(`subj-${p}`).value.trim();
    const start = document.getElementById(`start-${p}`).value;
    const end = document.getElementById(`end-${p}`).value;

    if (!subject || !start || !end) continue;

    rows.push({
      exam_date: date,
      period: p,
      subject: subject,
      start_time: start,
      end_time: end,
    });
  }

  if (rows.length === 0) return alert('請至少填完一節考試的科目與時間');

  if (!confirm(`確認儲存 ${rows.length} 節考試排程？`)) return;

  const btn = document.getElementById('saveScheduleBtn');
  btn.disabled = true;
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> 儲存中...';

  try {
    for (const row of rows) {
      const { error } = await window.sb
        .from('exam_schedules')
        .upsert(row, { onConflict: 'exam_date, period' });
      if (error) throw error;
    }
    btn.disabled = false;
    btn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> 儲存排程';
    alert('考試排程已儲存！');
    loadExamData();
  } catch (e) {
    btn.disabled = false;
    btn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> 儲存排程';
    alert('儲存失敗：' + e.message);
  }
}

// ---------- Save attendance counts ----------
async function saveAttendance() {
  const date = currentExamDate || todayISO();
  const rows = [];

  for (const p of EXAM_PERIODS) {
    const expected = parseInt(document.getElementById(`exp-${p}`).value) || 0;
    const actual = parseInt(document.getElementById(`act-${p}`).value) || 0;
    const absent = parseInt(document.getElementById(`abs-${p}`).value) || 0;

    rows.push({
      exam_date: date,
      period: p,
      expected: expected,
      actual: actual,
      absent: absent,
    });
  }

  if (!confirm(`確認儲存 ${date} 的考試人數統計？`)) return;

  const btn = document.getElementById('saveAttendanceBtn');
  btn.disabled = true;
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> 儲存中...';

  try {
    for (const row of rows) {
      const { error } = await window.sb
        .from('exam_attendance')
        .upsert(row, { onConflict: 'exam_date, period' });
      if (error) throw error;
    }
    btn.disabled = false;
    btn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> 儲存人數';
    alert('考試人數已儲存！');
    loadExamData();
  } catch (e) {
    btn.disabled = false;
    btn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> 儲存人數';
    alert('儲存失敗：' + e.message);
  }
}

// ---------- Current time & countdown timer ----------
function updateClock() {
  const now = new Date();
  const timeStr = now.toLocaleTimeString('zh-TW', { hour12: false });
  document.getElementById('currentTime').textContent = timeStr;

  const date = currentExamDate || todayISO();
  const periodLabel = document.getElementById('currentPeriod');
  const countdownLabel = document.getElementById('countdownLabel');
  const countdown = document.getElementById('countdown');

  // 1. 找出目前進行中的考試節次
  const currentPeriod = getCurrentPeriod(now, date);

  if (currentPeriod) {
    // 正在考試中：顯示節次 + 倒數到該節結束
    const s = examSchedules[currentPeriod];
    periodLabel.textContent = `目前第 ${currentPeriod} 節（${PERIOD_LABELS[currentPeriod]}）${s.subject ? '— ' + s.subject : ''}`;
    countdownLabel.textContent = '距離本節結束';
    countdownLabel.style.color = '#ffab00';

    if (s && s.end_time) {
      const [eh, em] = s.end_time.split(':').map(Number);
      const end = new Date(now);
      end.setHours(eh, em, 0, 0);
      let diff = (end - now) / 1000; // seconds

      if (diff < 0) diff = 0;
      const h = Math.floor(diff / 3600);
      const m = Math.floor((diff % 3600) / 60);
      const sec = Math.floor(diff % 60);
      countdown.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
    } else {
      countdown.textContent = '--:--:--';
    }
    return;
  }

  // 2. 不在任何考試節次內，找出下一個即將開始的節次
  const nextPeriod = getNextPeriod(now, date);

  if (nextPeriod) {
    // 下課休息中：顯示休息中 + 倒數到下一節開始
    const s = examSchedules[nextPeriod];
    periodLabel.textContent = `下課休息中（下一節：第 ${nextPeriod} 節 ${PERIOD_LABELS[nextPeriod]} ${s.subject ? '— ' + s.subject : ''}）`;
    countdownLabel.textContent = '距離下一節開始';
    countdownLabel.style.color = '#4caf50';

    if (s && s.start_time) {
      const [sh, sm] = s.start_time.split(':').map(Number);
      const start = new Date(now);
      start.setHours(sh, sm, 0, 0);
      let diff = (start - now) / 1000; // seconds

      if (diff < 0) diff = 0;
      const h = Math.floor(diff / 3600);
      const m = Math.floor((diff % 3600) / 60);
      const sec = Math.floor(diff % 60);
      countdown.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
    } else {
      countdown.textContent = '--:--:--';
    }
    return;
  }

  // 3. 今日無更多考試節次
  periodLabel.textContent = '今日考試已結束';
  countdownLabel.textContent = '';
  countdownLabel.style.color = '';
  countdown.textContent = '--:--:--';
}

// 找出目前進行中的考試節次
function getCurrentPeriod(now, date) {
  for (const p of EXAM_PERIODS) {
    const s = examSchedules[p];
    if (!s || !s.start_time || !s.end_time) continue;
    const [sh, sm] = s.start_time.split(':').map(Number);
    const [eh, em] = s.end_time.split(':').map(Number);
    const start = new Date(now); start.setHours(sh, sm, 0, 0);
    const end = new Date(now); end.setHours(eh, em, 0, 0);
    if (now >= start && now <= end) return p;
  }
  return null;
}

// 找出下一個即將開始的考試節次（用於下課休息倒數）
function getNextPeriod(now, date) {
  let next = null;
  let minStartDiff = Infinity;

  for (const p of EXAM_PERIODS) {
    const s = examSchedules[p];
    if (!s || !s.start_time || !s.end_time) continue;
    const [sh, sm] = s.start_time.split(':').map(Number);
    const start = new Date(now); start.setHours(sh, sm, 0, 0);

    // 只考慮尚未開始的節次（開始時間在未來）
    const diff = (start - now) / 1000;
    if (diff > 0 && diff < minStartDiff) {
      minStartDiff = diff;
      next = p;
    }
  }
  return next;
}

function startTimer() {
  updateClock();
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = setInterval(updateClock, 1000);
}

function stopTimer() {
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = null;
}

// ---------- Escape HTML ----------
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ---------- Auto init ----------
window.addEventListener('DOMContentLoaded', () => {
  const dateInput = document.getElementById('examDate');
  if (dateInput && !dateInput.value) dateInput.value = todayISO();
  loadExamData();
  startTimer();
});
