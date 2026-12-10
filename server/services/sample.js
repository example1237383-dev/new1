/**
 * Deterministic sample dataset used for demos and for the test suite.
 *
 * Every record produced here is stamped with source = 'sample' so the UI can
 * label it loudly and it can never be mistaken for real LMS attendance.
 */

function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SUBJECT_BLUEPRINT = [
  { code: 'CS501', name: 'Artificial Intelligence', faculty: 'Dr. K. Rao', rate: 0.93, slotsPerWeek: 3 },
  { code: 'CS502', name: 'Computer Networks', faculty: 'Prof. S. Menon', rate: 0.86, slotsPerWeek: 3 },
  { code: 'CS503', name: 'Database Management Systems', faculty: 'Dr. A. Iyer', rate: 0.79, slotsPerWeek: 3 },
  { code: 'CS504', name: 'Operating Systems', faculty: 'Prof. R. Sharma', rate: 0.71, slotsPerWeek: 3 },
  { code: 'CS505', name: 'Software Engineering', faculty: 'Dr. P. Nair', rate: 0.64, slotsPerWeek: 2 },
  { code: 'CS506', name: 'Web Technologies Lab', faculty: 'Prof. V. Desai', rate: 0.56, slotsPerWeek: 2 },
];

function isoDate(date) {
  return date.toISOString().slice(0, 10);
}

export function buildSampleRecords({ weeks = 14, semester = '5', seed = 20250101 } = {}) {
  const random = mulberry32(seed);
  const records = [];
  const today = new Date();
  const start = new Date(today);
  start.setDate(start.getDate() - weeks * 7);
  start.setHours(12, 0, 0, 0);

  for (const subject of SUBJECT_BLUEPRINT) {
    const days = [];
    const cursor = new Date(start);
    while (cursor <= today) {
      const day = cursor.getDay();
      if (day >= 1 && day <= 5) days.push(new Date(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }
    // Spread the weekly slots across the available weekdays.
    const chosen = days.filter((_, index) => index % Math.max(1, Math.round(5 / subject.slotsPerWeek)) === 0);
    for (const date of chosen) {
      if (date > today) continue;
      const roll = random();
      let status = 'present';
      if (roll > subject.rate) {
        status = random() > 0.86 ? 'late' : 'absent';
      }
      records.push({
        kind: 'session',
        subjectCode: subject.code,
        subjectName: subject.name,
        semester,
        faculty: subject.faculty,
        date: isoDate(date),
        status,
        totalClasses: 1,
        attendedClasses: status === 'present' || status === 'late' ? 1 : 0,
        source: 'sample',
        lmsRecordId: `${subject.code}-${isoDate(date)}`,
      });
    }
  }
  return records;
}

export const sampleProfile = {
  studentId: 'GVP2023CS0142',
  registrationNumber: '231CS0142',
  department: 'Computer Science & Engineering',
  course: 'B.E. Computer Science',
  semester: '5',
  section: 'A',
  batch: '2023-2027',
};

export const SAMPLE_SUBJECTS = SUBJECT_BLUEPRINT.map(({ code, name, faculty }) => ({ code, name, faculty }));
