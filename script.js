// ===== STATE MANAGEMENT =====
let subjects = [];
let timetable = [];

// ===== DOM ELEMENTS =====
const subjectNameInput = document.getElementById('subject-name');
const examDateInput = document.getElementById('exam-date');
const difficultyInput = document.getElementById('difficulty');
const difficultyValue = document.getElementById('difficulty-value');
const startDateInput = document.getElementById('start-date');
const dailyHoursInput = document.getElementById('daily-hours');
const hoursValue = document.getElementById('hours-value');
const sessionLengthInput = document.getElementById('session-length');
const sessionValue = document.getElementById('session-value');
const subjectsList = document.getElementById('subjects-list');
const timetableSection = document.getElementById('timetable-section');
const timetableDiv = document.getElementById('timetable');
const addSubjectBtn = document.getElementById('add-subject-btn');
const generateBtn = document.getElementById('generate-btn');
const clearBtn = document.getElementById('clear-btn');
const exportBtn = document.getElementById('export-btn');

// ===== INITIALIZATION =====
function init() {
    // Set default start date to today
    const today = new Date();
    startDateInput.value = formatDateForInput(today);

    // Set minimum exam date to today
    examDateInput.min = formatDateForInput(today);
    startDateInput.min = formatDateForInput(today);

    // Load saved data
    loadFromStorage();

    // Event listeners
    addSubjectBtn.addEventListener('click', addSubject);
    generateBtn.addEventListener('click', generateTimetable);
    clearBtn.addEventListener('click', clearAll);
    exportBtn.addEventListener('click', exportToPDF);

    // Slider updates
    difficultyInput.addEventListener('input', (e) => {
        difficultyValue.textContent = e.target.value;
    });

    dailyHoursInput.addEventListener('input', (e) => {
        hoursValue.textContent = e.target.value;
    });

    sessionLengthInput.addEventListener('input', (e) => {
        sessionValue.textContent = e.target.value;
    });

    // Enter key to add subject
    subjectNameInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') addSubject();
    });
}

// ===== HELPER FUNCTIONS =====
function formatDateForInput(date) {
    return date.toISOString().split('T')[0];
}

function formatDateForDisplay(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
}

function getDaysDifference(date1, date2) {
    const diffTime = Math.abs(new Date(date2) - new Date(date1));
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

function addDays(dateString, days) {
    const date = new Date(dateString);
    date.setDate(date.getDate() + days);
    return formatDateForInput(date);
}

// ===== SUBJECT MANAGEMENT =====
function addSubject() {
    const name = subjectNameInput.value.trim();
    const examDate = examDateInput.value;
    const difficulty = parseInt(difficultyInput.value);

    if (!name || !examDate) {
        alert('Please fill in both subject name and exam date!');
        return;
    }

    const today = new Date();
    const exam = new Date(examDate);

    if (exam < today) {
        alert('Exam date must be in the future!');
        return;
    }

    const subject = {
        id: Date.now(),
        name,
        examDate,
        difficulty,
        daysUntilExam: getDaysDifference(today, examDate)
    };

    subjects.push(subject);
    renderSubjects();
    saveToStorage();

    // Clear inputs
    subjectNameInput.value = '';
    examDateInput.value = '';
    difficultyInput.value = 5;
    difficultyValue.textContent = 5;
    subjectNameInput.focus();
}

function removeSubject(id) {
    subjects = subjects.filter(s => s.id !== id);
    renderSubjects();
    saveToStorage();

    // Hide timetable if no subjects
    if (subjects.length === 0) {
        timetableSection.classList.add('hidden');
    }
}

function renderSubjects() {
    if (subjects.length === 0) {
        subjectsList.innerHTML = '<div class="empty-state"><div class="empty-state-icon">📚</div><div class="empty-state-text">No subjects added yet</div></div>';
        return;
    }

    subjectsList.innerHTML = subjects.map(subject => {
        const priority = calculatePriority(subject);
        const priorityClass = priority === 'High' ? 'priority-high' :
            priority === 'Medium' ? 'priority-medium' : 'priority-low';

        return `
      <div class="subject-card">
        <div class="subject-card-header">
          <div class="subject-name">${subject.name}</div>
          <span class="subject-priority ${priorityClass}">${priority}</span>
        </div>
        <div class="subject-info">
          <div class="info-row">
            <span class="info-label">Exam Date:</span>
            <span class="info-value">${formatDateForDisplay(subject.examDate)}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Days Until Exam:</span>
            <span class="info-value">${subject.daysUntilExam} days</span>
          </div>
          <div class="info-row">
            <span class="info-label">Difficulty:</span>
            <span class="info-value">${subject.difficulty}/10</span>
          </div>
        </div>
        <button class="remove-btn" onclick="removeSubject(${subject.id})">Remove</button>
      </div>
    `;
    }).join('');
}

function calculatePriority(subject) {
    const urgencyScore = subject.daysUntilExam <= 7 ? 3 :
        subject.daysUntilExam <= 14 ? 2 : 1;
    const difficultyScore = subject.difficulty >= 7 ? 3 :
        subject.difficulty >= 4 ? 2 : 1;

    const totalScore = urgencyScore + difficultyScore;

    if (totalScore >= 5) return 'High';
    if (totalScore >= 3) return 'Medium';
    return 'Low';
}

// ===== TIMETABLE GENERATION =====
function generateTimetable() {
    if (subjects.length === 0) {
        alert('Please add at least one subject!');
        return;
    }

    const startDate = startDateInput.value;
    const dailyHours = parseInt(dailyHoursInput.value);
    const sessionLength = parseFloat(sessionLengthInput.value);

    // Calculate priority scores
    const subjectsWithScores = subjects.map(subject => ({
        ...subject,
        priorityScore: (11 - subject.daysUntilExam / 10) * subject.difficulty
    })).sort((a, b) => b.priorityScore - a.priorityScore);

    timetable = [];
    let currentDate = startDate;
    let subjectStudyHours = {};

    // Initialize study hours tracking
    subjects.forEach(s => {
        subjectStudyHours[s.id] = {
            total: s.difficulty * 3, // More difficult = more hours needed
            completed: 0
        };
    });

    // Find the earliest exam date
    const earliestExam = new Date(Math.min(...subjects.map(s => new Date(s.examDate))));
    const latestExam = new Date(Math.max(...subjects.map(s => new Date(s.examDate))));

    // Generate schedule up to the latest exam
    while (new Date(currentDate) <= latestExam) {
        const daySchedule = {
            date: currentDate,
            displayDate: formatDateForDisplay(currentDate),
            sessions: []
        };

        // Check if any exam is tomorrow (revision day)
        const tomorrow = addDays(currentDate, 1);
        const examTomorrow = subjects.find(s => s.examDate === tomorrow);

        if (examTomorrow) {
            // Full day revision for tomorrow's exam
            daySchedule.sessions.push({
                subject: examTomorrow.name,
                time: '9:00 AM - 6:00 PM',
                type: 'revision',
                description: 'Final revision before exam'
            });
        } else {
            // Check if today is an exam day
            const examToday = subjects.find(s => s.examDate === currentDate);

            if (examToday) {
                daySchedule.sessions.push({
                    subject: examToday.name,
                    time: 'Exam Day',
                    type: 'exam',
                    description: 'Good luck! 🍀'
                });
            } else {
                // Regular study day
                let hoursAllocated = 0;
                let startHour = 9; // Start at 9 AM

                // Get subjects that still need study time and haven't had their exam yet
                const activeSubjects = subjectsWithScores.filter(s => {
                    const examDate = new Date(s.examDate);
                    const currentDateObj = new Date(currentDate);
                    return subjectStudyHours[s.id].completed < subjectStudyHours[s.id].total &&
                        examDate > currentDateObj;
                });

                if (activeSubjects.length > 0) {
                    const sessionsPerDay = Math.floor(dailyHours / sessionLength);

                    for (let i = 0; i < sessionsPerDay && activeSubjects.length > 0; i++) {
                        // Rotate through subjects for variety
                        const subjectIndex = i % activeSubjects.length;
                        const subject = activeSubjects[subjectIndex];

                        const endHour = startHour + sessionLength;
                        const timeString = `${formatHour(startHour)} - ${formatHour(endHour)}`;

                        daySchedule.sessions.push({
                            subject: subject.name,
                            time: timeString,
                            type: 'study',
                            description: `Study session ${Math.floor(subjectStudyHours[subject.id].completed / sessionLength) + 1}`
                        });

                        subjectStudyHours[subject.id].completed += sessionLength;
                        startHour = endHour + 0.5; // 30 min break
                        hoursAllocated += sessionLength;
                    }
                }

                // Add a break if there are sessions
                if (daySchedule.sessions.length > 0 && daySchedule.sessions.length < 4) {
                    daySchedule.sessions.push({
                        subject: 'Break',
                        time: '30 minutes between sessions',
                        type: 'break',
                        description: 'Rest and recharge'
                    });
                }
            }
        }

        if (daySchedule.sessions.length > 0) {
            timetable.push(daySchedule);
        }

        currentDate = addDays(currentDate, 1);
    }

    renderTimetable();
    timetableSection.classList.remove('hidden');

    // Scroll to timetable
    timetableSection.scrollIntoView({ behavior: 'smooth' });
}

function formatHour(hour) {
    const h = Math.floor(hour);
    const m = (hour % 1) * 60;
    const period = h >= 12 ? 'PM' : 'AM';
    const displayHour = h > 12 ? h - 12 : h === 0 ? 12 : h;
    return `${displayHour}:${m.toString().padStart(2, '0')} ${period}`;
}

function renderTimetable() {
    if (timetable.length === 0) {
        timetableDiv.innerHTML = '<div class="empty-state"><div class="empty-state-icon">📅</div><div class="empty-state-text">No timetable generated yet</div></div>';
        return;
    }

    timetableDiv.innerHTML = timetable.map(day => `
    <div class="day-block">
      <div class="day-header">
        <h3 class="day-title">${day.displayDate.split(',')[0]}</h3>
        <span class="day-date">${day.displayDate.split(',').slice(1).join(',').trim()}</span>
      </div>
      <div class="sessions">
        ${day.sessions.map(session => `
          <div class="session ${session.type}">
            <div class="session-info">
              <div class="session-subject">${session.subject}</div>
              <div class="session-time">${session.time}</div>
            </div>
            <span class="session-type ${session.type}">${session.type}</span>
          </div>
        `).join('')}
      </div>
    </div>
  `).join('');
}

// ===== EXPORT & STORAGE =====
function exportToPDF() {
    // Simple export by triggering print
    // In production, you'd use a library like jsPDF
    window.print();
}

function saveToStorage() {
    localStorage.setItem('timetable-subjects', JSON.stringify(subjects));
}

function loadFromStorage() {
    const saved = localStorage.getItem('timetable-subjects');
    if (saved) {
        subjects = JSON.parse(saved);
        // Update days until exam
        subjects = subjects.map(s => ({
            ...s,
            daysUntilExam: getDaysDifference(new Date(), s.examDate)
        }));
        renderSubjects();
    }
}

function clearAll() {
    if (confirm('Are you sure you want to clear all subjects and timetable?')) {
        subjects = [];
        timetable = [];
        renderSubjects();
        timetableSection.classList.add('hidden');
        localStorage.removeItem('timetable-subjects');
    }
}

// ===== START APP =====
init();
