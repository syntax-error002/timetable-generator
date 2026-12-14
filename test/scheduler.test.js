'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../scheduler.js');

const subject = (id, name, examDate, difficulty) => ({ id, name, examDate, difficulty });

test('date helpers work in UTC and validate input', () => {
  assert.equal(S.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(S.addDays('2028-03-01', -1), '2028-02-29');
  assert.equal(S.daysBetween('2026-12-14', '2026-12-20'), 6);
  assert.equal(S.daysBetween('2026-12-20', '2026-12-14'), -6);
  assert.equal(S.isISODate('2026-02-30'), false);
  assert.equal(S.isISODate('2026-02-28'), true);
});

test('todayISO uses local calendar date, not UTC', () => {
  // 00:30 local time on 15 Dec must still be the 15th
  const local = new Date(2026, 11, 15, 0, 30);
  assert.equal(S.todayISO(local), '2026-12-15');
});

test('formatHour handles noon, midnight and half hours', () => {
  assert.equal(S.formatHour(9), '9:00 AM');
  assert.equal(S.formatHour(12), '12:00 PM');
  assert.equal(S.formatHour(13.5), '1:30 PM');
  assert.equal(S.formatHour(0), '12:00 AM');
});

test('priorityLabel combines urgency and difficulty', () => {
  const today = '2026-12-14';
  assert.equal(S.priorityLabel(subject(1, 'A', '2026-12-18', 8), today), 'High');
  assert.equal(S.priorityLabel(subject(2, 'B', '2026-12-25', 5), today), 'Medium');
  assert.equal(S.priorityLabel(subject(3, 'C', '2027-02-01', 5), today), 'Medium');
  assert.equal(S.priorityLabel(subject(4, 'D', '2027-02-01', 2), today), 'Low');
});

test('exam day and revision day are placed correctly', () => {
  const plan = S.generateTimetable({
    subjects: [subject(1, 'Maths', '2026-12-20', 5)],
    startDate: '2026-12-14',
  });
  const byDate = Object.fromEntries(plan.days.map((d) => [d.date, d]));
  assert.equal(byDate['2026-12-20'].sessions[0].type, 'exam');
  assert.ok(byDate['2026-12-19'].sessions.every((s) => s.type === 'revision' || s.type === 'break'));
  assert.ok(byDate['2026-12-14'].sessions.some((s) => s.type === 'study'));
  assert.equal(plan.days.at(-1).date, '2026-12-20');
});

test('every subject gets study time (no starvation)', () => {
  // 1 session per day, 4 subjects: the old rotation always picked subject #1.
  const subjects = [
    subject(1, 'Physics', '2027-01-20', 9),
    subject(2, 'Chemistry', '2027-01-21', 7),
    subject(3, 'English', '2027-01-25', 3),
    subject(4, 'History', '2027-01-27', 2),
  ];
  const plan = S.generateTimetable({ subjects, startDate: '2026-12-14', dailyHours: 2, sessionLength: 2 });
  for (const s of plan.summary) {
    assert.equal(s.shortfall, 0, `${s.name} should be fully scheduled`);
    assert.equal(s.scheduled, s.needed);
  }
});

test('the same subject is not scheduled twice in a row when others need time', () => {
  const plan = S.generateTimetable({
    subjects: [subject(1, 'A', '2026-12-30', 10), subject(2, 'B', '2026-12-31', 10)],
    startDate: '2026-12-14',
    dailyHours: 6,
    sessionLength: 2,
  });
  for (const day of plan.days) {
    const study = day.sessions.filter((s) => s.type === 'study').map((s) => s.subjectId);
    for (let i = 1; i < study.length; i++) assert.notEqual(study[i], study[i - 1], `repeat on ${day.date}`);
  }
});

test('two exams on the same day are both shown, and both get revision', () => {
  const plan = S.generateTimetable({
    subjects: [subject(1, 'A', '2026-12-20', 5), subject(2, 'B', '2026-12-20', 5)],
    startDate: '2026-12-14',
  });
  const examDay = plan.days.find((d) => d.date === '2026-12-20');
  assert.deepEqual(examDay.sessions.map((s) => s.subject).sort(), ['A', 'B']);
  const revDay = plan.days.find((d) => d.date === '2026-12-19');
  const revised = new Set(revDay.sessions.filter((s) => s.type === 'revision').map((s) => s.subject));
  assert.deepEqual([...revised].sort(), ['A', 'B']);
});

test('back-to-back exams get evening revision after the first exam', () => {
  const plan = S.generateTimetable({
    subjects: [subject(1, 'A', '2026-12-20', 5), subject(2, 'B', '2026-12-21', 5)],
    startDate: '2026-12-14',
  });
  const day = plan.days.find((d) => d.date === '2026-12-20');
  assert.equal(day.sessions[0].type, 'exam');
  assert.ok(day.sessions.some((s) => s.type === 'revision' && s.subject === 'B'));
});

test('sessions never overlap and stay within the day', () => {
  const plan = S.generateTimetable({
    subjects: [subject(1, 'A', '2027-01-10', 10), subject(2, 'B', '2027-01-12', 8)],
    startDate: '2026-12-14',
    dailyHours: 12,
    sessionLength: 1.5,
  });
  for (const day of plan.days) {
    const timed = day.sessions.filter((s) => typeof s.start === 'number');
    for (let i = 1; i < timed.length; i++) assert.ok(timed[i].start >= timed[i - 1].end - 1e-9);
    for (const s of timed) assert.ok(s.end <= 23);
  }
});

test('shortfall is reported when there is not enough time', () => {
  const plan = S.generateTimetable({
    subjects: [subject(1, 'Maths', '2026-12-17', 10)],
    startDate: '2026-12-14',
    dailyHours: 2,
    sessionLength: 2,
  });
  assert.equal(plan.summary[0].needed, 30);
  assert.ok(plan.summary[0].shortfall > 0);
  assert.ok(plan.warnings.some((w) => w.includes('Maths')));
});

test('subjects with exams before the start date are skipped with a warning', () => {
  const plan = S.generateTimetable({
    subjects: [subject(1, 'Old', '2026-12-01', 5), subject(2, 'New', '2026-12-30', 5)],
    startDate: '2026-12-14',
  });
  assert.deepEqual(plan.summary.map((s) => s.name), ['New']);
  assert.ok(plan.warnings.some((w) => w.includes('Old')));
});

test('invalid options throw clear errors', () => {
  assert.throws(() => S.generateTimetable({ subjects: [], startDate: 'tomorrow' }), /startDate/);
  assert.throws(() => S.generateTimetable({ subjects: [], startDate: '2026-12-14', sessionLength: 0 }), /sessionLength/);
});

test('toICS produces a valid calendar with escaped text', () => {
  const plan = S.generateTimetable({
    subjects: [subject(1, 'Maths, Paper; 1', '2026-12-17', 3)],
    startDate: '2026-12-14',
  });
  const ics = S.toICS(plan.days, { stamp: '20261214T000000Z' });
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.trimEnd().endsWith('END:VCALENDAR'));
  assert.ok(ics.includes('SUMMARY:Study: Maths\\, Paper\\; 1'));
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20261217'));
  assert.ok(ics.includes('DTSTART:20261214T090000'));
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, (ics.match(/END:VEVENT/g) || []).length);
  assert.ok(!ics.includes('Break'));
});
