/* global TimetableScheduler */
(function () {
  'use strict';

  const S = TimetableScheduler;
  const STORAGE_KEY = 'timetable-subjects';
  const PREFS_KEY = 'timetable-preferences';

  // ===== STATE =====
  let subjects = [];
  let lastPlan = null;

  // ===== DOM =====
  const $ = (id) => document.getElementById(id);
  const subjectNameInput = $('subject-name');
  const examDateInput = $('exam-date');
  const difficultyInput = $('difficulty');
  const difficultyValue = $('difficulty-value');
  const startDateInput = $('start-date');
  const dailyHoursInput = $('daily-hours');
  const hoursValue = $('hours-value');
  const sessionLengthInput = $('session-length');
  const sessionValue = $('session-value');
  const subjectsList = $('subjects-list');
  const formMessage = $('form-message');
  const timetableSection = $('timetable-section');
  const timetableDiv = $('timetable');
  const planSummary = $('plan-summary');

  // ===== HELPERS =====
  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDateForDisplay(iso) {
    // Noon UTC keeps the weekday correct in every time zone.
    return new Date(`${iso}T12:00:00Z`).toLocaleDateString(undefined, {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: 'UTC',
    });
  }

  function showMessage(text) {
    formMessage.textContent = text;
    formMessage.classList.toggle('hidden', !text);
  }

  // ===== STORAGE =====
  function saveToStorage() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(subjects));
    localStorage.setItem(
      PREFS_KEY,
      JSON.stringify({
        dailyHours: dailyHoursInput.value,
        sessionLength: sessionLengthInput.value,
      })
    );
  }

  function loadFromStorage() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      subjects = Array.isArray(saved)
        ? saved
            .filter((s) => s && typeof s.name === 'string' && S.isISODate(s.examDate))
            .map((s) => ({ id: s.id, name: s.name, examDate: s.examDate, difficulty: Number(s.difficulty) || 5 }))
        : [];
      const prefs = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      if (prefs.dailyHours) dailyHoursInput.value = prefs.dailyHours;
      if (prefs.sessionLength) sessionLengthInput.value = prefs.sessionLength;
    } catch (err) {
      subjects = [];
    }
  }

  // ===== SUBJECTS =====
  function addSubject() {
    const name = subjectNameInput.value.trim();
    const examDate = examDateInput.value;
    const difficulty = parseInt(difficultyInput.value, 10);
    const today = S.todayISO();

    if (!name || !examDate) {
      showMessage('Please fill in both the subject name and the exam date.');
      return;
    }
    if (examDate < today) {
      showMessage('The exam date cannot be in the past.');
      return;
    }
    if (subjects.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
      showMessage(`"${name}" is already in your list.`);
      return;
    }

    showMessage('');
    subjects.push({ id: Date.now(), name, examDate, difficulty });
    subjects.sort((a, b) => (a.examDate < b.examDate ? -1 : a.examDate > b.examDate ? 1 : 0));
    renderSubjects();
    saveToStorage();

    subjectNameInput.value = '';
    examDateInput.value = '';
    difficultyInput.value = 5;
    difficultyValue.textContent = 5;
    subjectNameInput.focus();
  }

  function removeSubject(id) {
    subjects = subjects.filter((s) => s.id !== id);
    renderSubjects();
    saveToStorage();
    if (subjects.length === 0) timetableSection.classList.add('hidden');
  }

  function renderSubjects() {
    if (subjects.length === 0) {
      subjectsList.innerHTML =
        '<div class="empty-state"><div class="empty-state-icon">📚</div><div class="empty-state-text">No subjects added yet</div></div>';
      return;
    }

    const today = S.todayISO();
    subjectsList.innerHTML = subjects
      .map((subject) => {
        const daysLeft = S.daysBetween(today, subject.examDate);
        const passed = daysLeft < 0;
        const priority = passed ? 'Done' : S.priorityLabel(subject, today);
        const priorityClass =
          priority === 'High' ? 'priority-high' : priority === 'Medium' ? 'priority-medium' : 'priority-low';
        const daysText = passed ? 'Exam passed' : daysLeft === 0 ? 'Today' : `${daysLeft} day${daysLeft === 1 ? '' : 's'}`;

        return `
      <div class="subject-card">
        <div class="subject-card-header">
          <div class="subject-name">${escapeHtml(subject.name)}</div>
          <span class="subject-priority ${priorityClass}">${priority}</span>
        </div>
        <div class="subject-info">
          <div class="info-row">
            <span class="info-label">Exam date:</span>
            <span class="info-value">${escapeHtml(formatDateForDisplay(subject.examDate))}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Days until exam:</span>
            <span class="info-value">${daysText}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Difficulty:</span>
            <span class="info-value">${subject.difficulty}/10</span>
          </div>
        </div>
        <button class="remove-btn" type="button" data-remove-id="${subject.id}" aria-label="Remove ${escapeHtml(subject.name)}">Remove</button>
      </div>`;
      })
      .join('');
  }

  // ===== TIMETABLE =====
  function generateTimetable() {
    if (subjects.length === 0) {
      showMessage('Please add at least one subject first.');
      return;
    }
    showMessage('');

    lastPlan = S.generateTimetable({
      subjects,
      startDate: startDateInput.value || S.todayISO(),
      dailyHours: parseFloat(dailyHoursInput.value),
      sessionLength: parseFloat(sessionLengthInput.value),
    });

    renderSummary(lastPlan);
    renderTimetable(lastPlan.days);
    timetableSection.classList.remove('hidden');
    timetableSection.scrollIntoView({ behavior: 'smooth' });
    saveToStorage();
  }

  function renderSummary(plan) {
    const rows = plan.summary
      .map(
        (s) => `
        <div class="summary-row ${s.shortfall > 0 ? 'short' : ''}">
          <span>${escapeHtml(s.name)}</span>
          <span>${s.scheduled} / ${s.needed} h</span>
        </div>`
      )
      .join('');
    const warnings = plan.warnings.map((w) => `<li>${escapeHtml(w)}</li>`).join('');
    planSummary.innerHTML = `
      <div class="summary-grid">${rows}</div>
      ${warnings ? `<ul class="plan-warnings">${warnings}</ul>` : ''}`;
  }

  function renderTimetable(days) {
    if (days.length === 0) {
      timetableDiv.innerHTML =
        '<div class="empty-state"><div class="empty-state-icon">📅</div><div class="empty-state-text">Nothing to schedule between the start date and your exams</div></div>';
      return;
    }

    timetableDiv.innerHTML = days
      .map((day) => {
        const display = formatDateForDisplay(day.date);
        const [weekday, ...rest] = display.split(',');
        return `
    <div class="day-block">
      <div class="day-header">
        <h3 class="day-title">${escapeHtml(weekday)}</h3>
        <span class="day-date">${escapeHtml(rest.join(',').trim())}</span>
      </div>
      <div class="sessions">
        ${day.sessions
          .map(
            (session) => `
          <div class="session ${session.type}">
            <div class="session-info">
              <div class="session-subject">${escapeHtml(session.subject)}</div>
              <div class="session-time">${escapeHtml(session.time)}</div>
            </div>
            <span class="session-type ${session.type}">${session.type}</span>
          </div>`
          )
          .join('')}
      </div>
    </div>`;
      })
      .join('');
  }

  function downloadCalendar() {
    if (!lastPlan || lastPlan.days.length === 0) return;
    const blob = new Blob([S.toICS(lastPlan.days)], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'study-timetable.ics';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function clearAll() {
    if (!confirm('Clear all subjects and the timetable?')) return;
    subjects = [];
    lastPlan = null;
    renderSubjects();
    timetableSection.classList.add('hidden');
    localStorage.removeItem(STORAGE_KEY);
  }

  // ===== INIT =====
  function init() {
    const today = S.todayISO();
    startDateInput.value = today;
    examDateInput.min = today;
    startDateInput.min = today;

    loadFromStorage();
    hoursValue.textContent = dailyHoursInput.value;
    sessionValue.textContent = sessionLengthInput.value;
    renderSubjects();

    $('add-subject-btn').addEventListener('click', addSubject);
    $('generate-btn').addEventListener('click', generateTimetable);
    $('clear-btn').addEventListener('click', clearAll);
    $('print-btn').addEventListener('click', () => window.print());
    $('ics-btn').addEventListener('click', downloadCalendar);

    subjectsList.addEventListener('click', (e) => {
      const button = e.target.closest('[data-remove-id]');
      if (button) removeSubject(Number(button.dataset.removeId));
    });

    difficultyInput.addEventListener('input', (e) => {
      difficultyValue.textContent = e.target.value;
    });
    dailyHoursInput.addEventListener('input', (e) => {
      hoursValue.textContent = e.target.value;
    });
    sessionLengthInput.addEventListener('input', (e) => {
      sessionValue.textContent = e.target.value;
    });
    subjectNameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') addSubject();
    });
  }

  init();
})();
