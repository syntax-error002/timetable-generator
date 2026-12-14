/**
 * Smart Timetable Generator - scheduling engine.
 *
 * Pure functions with no DOM access, so the same file runs in the browser
 * (as `window.TimetableScheduler`) and in Node (via `require`) for tests.
 *
 * All dates are plain `YYYY-MM-DD` strings and all date maths is done in UTC,
 * so a schedule never shifts by a day because of the user's time zone.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.TimetableScheduler = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DAY_MS = 24 * 60 * 60 * 1000;
  const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
  const LATEST_END_HOUR = 23;

  // ---------------------------------------------------------------------------
  // Date helpers (UTC based, string in / string out)
  // ---------------------------------------------------------------------------

  function isISODate(value) {
    if (typeof value !== 'string' || !ISO_DATE.test(value)) return false;
    const [y, m, d] = value.split('-').map(Number);
    const date = new Date(Date.UTC(y, m - 1, d));
    return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
  }

  function toUTC(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  }

  function fromUTC(ms) {
    return new Date(ms).toISOString().slice(0, 10);
  }

  function addDays(iso, days) {
    return fromUTC(toUTC(iso) + days * DAY_MS);
  }

  /** Signed number of whole days from `from` to `to`. */
  function daysBetween(from, to) {
    return Math.round((toUTC(to) - toUTC(from)) / DAY_MS);
  }

  /** Today's date in the user's local time zone, as `YYYY-MM-DD`. */
  function todayISO(now) {
    const d = now || new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function formatHour(hour) {
    let totalMinutes = Math.round(hour * 60);
    const h = Math.floor(totalMinutes / 60) % 24;
    const m = totalMinutes % 60;
    const period = h >= 12 ? 'PM' : 'AM';
    const displayHour = h % 12 === 0 ? 12 : h % 12;
    return `${displayHour}:${String(m).padStart(2, '0')} ${period}`;
  }

  function formatTimeRange(start, end) {
    return `${formatHour(start)} - ${formatHour(end)}`;
  }

  // ---------------------------------------------------------------------------
  // Priority
  // ---------------------------------------------------------------------------

  /**
   * High / Medium / Low label shown on each subject card.
   * Urgency: exam within 7 days = 3, within 14 = 2, later = 1.
   * Difficulty: 7+ = 3, 4-6 = 2, 1-3 = 1. Total 5+ is High, 3-4 Medium.
   */
  function priorityLabel(subject, today) {
    const daysLeft = daysBetween(today, subject.examDate);
    const urgency = daysLeft <= 7 ? 3 : daysLeft <= 14 ? 2 : 1;
    const difficulty = subject.difficulty >= 7 ? 3 : subject.difficulty >= 4 ? 2 : 1;
    const total = urgency + difficulty;
    if (total >= 5) return 'High';
    if (total >= 3) return 'Medium';
    return 'Low';
  }

  // ---------------------------------------------------------------------------
  // Timetable generation
  // ---------------------------------------------------------------------------

  const DEFAULTS = {
    dailyHours: 4,
    sessionLength: 2,
    dayStartHour: 9,
    breakMinutes: 30,
    hoursPerDifficulty: 3,
  };

  function validateSubject(subject) {
    return (
      subject &&
      typeof subject.name === 'string' &&
      subject.name.trim() !== '' &&
      isISODate(subject.examDate) &&
      Number.isFinite(subject.difficulty) &&
      subject.difficulty >= 1 &&
      subject.difficulty <= 10
    );
  }

  /**
   * Build a study plan.
   *
   * Rules:
   *  - Every subject needs `difficulty x hoursPerDifficulty` hours of study.
   *  - The exam day shows the exam; the day before an exam is a revision day.
   *  - On ordinary days, each session goes to the subject that needs the
   *    fastest pace (hours still needed / study days left before its exam),
   *    so no subject is starved. The same subject is not given two sessions
   *    in a row when another one still needs time.
   *  - Sessions are separated by a break and never run past 11 PM.
   *
   * @returns {{days: Array, summary: Array, warnings: string[]}}
   */
  function generateTimetable(input) {
    const opts = Object.assign({}, DEFAULTS, input);
    const warnings = [];
    const startDate = opts.startDate;

    if (!isISODate(startDate)) {
      throw new Error('startDate must be a YYYY-MM-DD date');
    }
    if (!(opts.sessionLength > 0)) {
      throw new Error('sessionLength must be greater than 0');
    }
    if (!(opts.dailyHours > 0)) {
      throw new Error('dailyHours must be greater than 0');
    }
    if (opts.sessionLength > opts.dailyHours) {
      warnings.push(
        `Session length (${opts.sessionLength} h) is longer than your daily study hours (${opts.dailyHours} h), so each day gets one shorter session.`
      );
    }

    const breakHours = opts.breakMinutes / 60;
    const subjects = [];
    for (const raw of opts.subjects || []) {
      if (!validateSubject(raw)) {
        warnings.push(`Skipped an invalid subject entry${raw && raw.name ? ` ("${raw.name}")` : ''}.`);
        continue;
      }
      if (raw.examDate < startDate) {
        warnings.push(`Skipped "${raw.name}": its exam (${raw.examDate}) is before the start date.`);
        continue;
      }
      subjects.push({
        id: raw.id,
        name: raw.name.trim(),
        examDate: raw.examDate,
        difficulty: raw.difficulty,
        needed: raw.difficulty * opts.hoursPerDifficulty,
        scheduled: 0,
      });
    }

    if (subjects.length === 0) {
      return { days: [], summary: [], warnings };
    }

    // Days on which no regular study happens: exam days and revision days.
    const blocked = new Set();
    for (const s of subjects) {
      blocked.add(s.examDate);
      blocked.add(addDays(s.examDate, -1));
    }

    const lastExam = subjects.reduce((max, s) => (s.examDate > max ? s.examDate : max), subjects[0].examDate);

    /** Study days from `day` up to two days before `examDate`, not blocked. */
    function studyDaysLeft(day, examDate) {
      let count = 0;
      for (let d = day; d <= addDays(examDate, -2); d = addDays(d, 1)) {
        if (!blocked.has(d)) count++;
      }
      return count;
    }

    function layoutSessions(entries, firstHour) {
      // entries: [{subject, hours, type, description}] -> timed sessions with breaks
      const sessions = [];
      let hour = firstHour;
      entries.forEach((entry, index) => {
        const end = hour + entry.hours;
        if (end > LATEST_END_HOUR) return;
        if (index > 0 && breakHours > 0) {
          sessions.push({
            subject: 'Break',
            type: 'break',
            start: hour - breakHours,
            end: hour,
            time: formatTimeRange(hour - breakHours, hour),
            description: 'Rest and recharge',
          });
        }
        sessions.push({
          subjectId: entry.subjectId,
          subject: entry.subject,
          type: entry.type,
          start: hour,
          end,
          time: formatTimeRange(hour, end),
          description: entry.description,
        });
        hour = end + breakHours;
      });
      return sessions;
    }

    const days = [];
    for (let day = startDate; day <= lastExam; day = addDays(day, 1)) {
      const tomorrow = addDays(day, 1);
      const examsToday = subjects.filter((s) => s.examDate === day);
      const examsTomorrow = subjects.filter((s) => s.examDate === tomorrow);
      let sessions = [];

      if (examsToday.length > 0) {
        sessions = examsToday.map((s) => ({
          subjectId: s.id,
          subject: s.name,
          type: 'exam',
          time: 'Exam day',
          description: 'Good luck! 🍀',
        }));
        if (examsTomorrow.length > 0) {
          // Back-to-back exams: a short evening revision for tomorrow's paper.
          const hours = Math.min(opts.sessionLength, opts.dailyHours);
          sessions = sessions.concat(
            layoutSessions(
              examsTomorrow.map((s) => ({
                subjectId: s.id,
                subject: s.name,
                hours,
                type: 'revision',
                description: 'Evening revision for tomorrow',
              })),
              18
            )
          );
        }
      } else if (examsTomorrow.length > 0) {
        const share = opts.dailyHours / examsTomorrow.length;
        const entries = [];
        for (const s of examsTomorrow) {
          let left = share;
          while (left > 1e-9) {
            const hours = Math.min(opts.sessionLength, left);
            entries.push({
              subjectId: s.id,
              subject: s.name,
              hours,
              type: 'revision',
              description: 'Final revision before the exam',
            });
            left -= hours;
          }
        }
        sessions = layoutSessions(entries, opts.dayStartHour);
      } else {
        const slots = Math.max(1, Math.floor(opts.dailyHours / opts.sessionLength));
        const slotHours = Math.min(opts.sessionLength, opts.dailyHours);
        const entries = [];
        let previousId = null;

        for (let i = 0; i < slots; i++) {
          const candidates = subjects
            .filter((s) => s.examDate > tomorrow && s.needed - s.scheduled > 1e-9)
            .map((s) => ({
              s,
              pace: (s.needed - s.scheduled) / Math.max(1, studyDaysLeft(day, s.examDate)),
            }))
            .sort(
              (a, b) =>
                b.pace - a.pace ||
                (a.s.examDate < b.s.examDate ? -1 : a.s.examDate > b.s.examDate ? 1 : 0) ||
                b.s.difficulty - a.s.difficulty
            );

          if (candidates.length === 0) break;
          let pick = candidates[0].s;
          if (pick.id === previousId && candidates.length > 1) pick = candidates[1].s;

          const hours = Math.min(slotHours, pick.needed - pick.scheduled);
          pick.scheduled += hours;
          previousId = pick.id;
          entries.push({
            subjectId: pick.id,
            subject: pick.name,
            hours,
            type: 'study',
            description: `${pick.scheduled} of ${pick.needed} h planned`,
          });
        }
        sessions = layoutSessions(entries, opts.dayStartHour);
      }

      if (sessions.length > 0) {
        days.push({ date: day, sessions });
      }
    }

    const summary = subjects.map((s) => ({
      id: s.id,
      name: s.name,
      examDate: s.examDate,
      needed: s.needed,
      scheduled: s.scheduled,
      shortfall: Math.max(0, s.needed - s.scheduled),
    }));

    for (const s of summary) {
      if (s.shortfall > 0) {
        warnings.push(
          `"${s.name}" gets ${s.scheduled} of the ${s.needed} study hours it needs. Start earlier or raise your daily hours.`
        );
      }
    }

    return { days, summary, warnings };
  }

  // ---------------------------------------------------------------------------
  // Calendar export (.ics)
  // ---------------------------------------------------------------------------

  function escapeICS(text) {
    return String(text)
      .replace(/\\/g, '\\\\')
      .replace(/\n/g, '\\n')
      .replace(/,/g, '\\,')
      .replace(/;/g, '\\;');
  }

  function icsDateTime(date, hour) {
    const minutes = Math.round(hour * 60);
    const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
    const mm = String(minutes % 60).padStart(2, '0');
    return `${date.replace(/-/g, '')}T${hh}${mm}00`;
  }

  /**
   * Turn generated days into an iCalendar file that Google Calendar,
   * Apple Calendar and Outlook can import. Times are "floating" local times.
   */
  function toICS(days, options) {
    const stamp = (options && options.stamp) || new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//syntax-error002//Smart Timetable Generator//EN',
      'CALSCALE:GREGORIAN',
    ];
    let n = 0;
    for (const day of days) {
      for (const s of day.sessions) {
        if (s.type === 'break') continue;
        n++;
        lines.push('BEGIN:VEVENT');
        lines.push(`UID:${day.date}-${n}@smart-timetable`);
        lines.push(`DTSTAMP:${stamp}`);
        if (s.type === 'exam') {
          lines.push(`DTSTART;VALUE=DATE:${day.date.replace(/-/g, '')}`);
          lines.push(`DTEND;VALUE=DATE:${addDays(day.date, 1).replace(/-/g, '')}`);
          lines.push(`SUMMARY:${escapeICS(`Exam: ${s.subject}`)}`);
        } else {
          lines.push(`DTSTART:${icsDateTime(day.date, s.start)}`);
          lines.push(`DTEND:${icsDateTime(day.date, s.end)}`);
          const label = s.type === 'revision' ? 'Revise' : 'Study';
          lines.push(`SUMMARY:${escapeICS(`${label}: ${s.subject}`)}`);
        }
        if (s.description) lines.push(`DESCRIPTION:${escapeICS(s.description)}`);
        lines.push('END:VEVENT');
      }
    }
    lines.push('END:VCALENDAR');
    return lines.join('\r\n') + '\r\n';
  }

  return {
    DEFAULTS,
    isISODate,
    addDays,
    daysBetween,
    todayISO,
    formatHour,
    priorityLabel,
    generateTimetable,
    toICS,
  };
});
