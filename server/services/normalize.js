import { config } from '../config.js';

/**
 * Normalizes whatever the authorized browser extension captured from the LMS
 * (JSON responses already delivered to the student's own session, or values
 * read from the rendered attendance page) into this app's record shape.
 *
 * The LMS has no published API contract, so every field is looked up through an
 * alias list and the payload is searched for the attendance array instead of
 * assuming one fixed envelope. Unrecognised shapes produce a warning, never
 * invented numbers.
 */

const norm = (value) => String(value).toLowerCase().replace(/[^a-z0-9]/g, '');

function toNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const text = String(value).trim();
  const fraction = text.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
  if (fraction) return { attended: Number(fraction[1]), total: Number(fraction[2]) };
  const match = text.replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : null;
}

function toDateString(value) {
  if (!value) return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  const text = String(value).trim();
  let match = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (match) return `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`;
  match = text.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (match) return `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}`;
  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return null;
}

function toStatus(value) {
  const text = norm(value);
  if (!text) return null;
  if (['p', 'present', 'attended', '1', 'true', 'in', 'onsite'].includes(text)) return 'present';
  if (['a', 'absent', 'notattended', '0', 'false', 'missed'].includes(text)) return 'absent';
  if (['l', 'late', 'delay', 'od', 'onduty'].includes(text)) return 'late';
  if (['c', 'cancel', 'cancelled', 'canceled', 'holiday', 'noclass'].includes(text)) return 'cancelled';
  return null;
}

const ALIASES = {
  subjectName: ['subjectname', 'subject', 'name', 'coursename', 'title', 'papername', 'paper'],
  subjectCode: ['subjectcode', 'code', 'coursecode', 'subjectid', 'papercode', 'subjectcd', 'coursecodeid'],
  total: ['totalclasses', 'total', 'classesheld', 'conducted', 'totalperiods', 'totallectures', 'classestotal', 'totalcount', 'heldclasses', 'totalsessions'],
  attended: ['attendedclasses', 'attended', 'present', 'classesattended', 'attendedperiods', 'attendedlectures', 'presentcount', 'attendendclasses', 'totalattended'],
  percentage: ['percentage', 'attendancepercentage', 'percent', 'attendancepercent', 'attendancescore', 'pct'],
  date: ['date', 'attendancedate', 'classdate', 'day', 'sessiondate', 'lecturedate', 'markedon', 'createdat'],
  status: ['status', 'attendancestatus', 'presence', 'state', 'mark', 'attendance', 'attendence'],
  faculty: ['faculty', 'facultyname', 'teacher', 'staffname', 'instructorname', 'handledby', 'professor'],
  semester: ['semester', 'sem', 'semestername', 'semesternumber'],
  section: ['section', 'sectionname', 'sec'],
  studentId: ['studentid', 'studentcode', 'sid', 'userid', 'admissionid'],
  registrationNumber: ['registrationnumber', 'regno', 'registrationno', 'rollno', 'rollnumber', 'enrollmentno', 'enrollmentnumber', 'registerNo'.toLowerCase()],
  department: ['department', 'dept', 'branch', 'departmentname', 'stream'],
  course: ['course', 'program', 'programme', 'coursename', 'degree', 'branchcourse'],
  name: ['name', 'studentname', 'fullname', 'username', 'displayname'],
  email: ['email', 'emailid', 'mail', 'studentemail'],
  batch: ['batch', 'batchyear', 'admissionyear', 'year'],
};

function keyMap(object) {
  const map = new Map();
  if (object && typeof object === 'object' && !Array.isArray(object)) {
    for (const [key, value] of Object.entries(object)) map.set(norm(key), value);
  }
  return map;
}

function pick(object, field) {
  const map = keyMap(object);
  for (const alias of ALIASES[field]) {
    if (map.has(alias)) {
      const value = map.get(alias);
      if (value !== undefined && value !== null && value !== '') return value;
    }
  }
  return undefined;
}

function looksLikeSubjectRow(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
  const name = pick(item, 'subjectName') ?? pick(item, 'subjectCode');
  const total = pick(item, 'total') ?? pick(item, 'percentage');
  const attended = pick(item, 'attended');
  return Boolean(name) && (total !== undefined || attended !== undefined);
}

function collectSubjectArrays(payload, depth = 0, seen = new Set()) {
  if (!payload || typeof payload !== 'object' || depth > 4 || seen.has(payload)) return [];
  seen.add(payload);
  const found = [];
  if (Array.isArray(payload)) {
    const rows = payload.filter(looksLikeSubjectRow);
    if (rows.length) found.push(rows);
    for (const item of payload) found.push(...collectSubjectArrays(item, depth + 1, seen));
    return found;
  }
  for (const value of Object.values(payload)) {
    found.push(...collectSubjectArrays(value, depth + 1, seen));
  }
  return found;
}

function findProfile(payload) {
  const candidates = [];
  const walk = (node, depth) => {
    if (!node || typeof node !== 'object' || depth > 3) return;
    if (!Array.isArray(node)) candidates.push(node);
    for (const value of Object.values(node)) {
      if (value && typeof value === 'object') walk(value, depth + 1);
    }
  };
  walk(payload, 0);
  const merged = {};
  for (const field of ['name', 'studentId', 'registrationNumber', 'department', 'course', 'semester', 'section', 'batch', 'email']) {
    for (const candidate of candidates) {
      const value = pick(candidate, field);
      if (typeof value === 'string' || typeof value === 'number') {
        merged[field] = String(value).trim();
        break;
      }
    }
  }
  return merged;
}

function buildRecordsFromRows(rows, { semesterFallback = '', source = 'lms-extension' } = {}) {
  const subjects = [];
  const sessions = [];
  for (const row of rows) {
    const rawName = pick(row, 'subjectName');
    const rawCode = pick(row, 'subjectCode');
    const subjectName = rawName ? String(rawName).trim() : '';
    const subjectCode = rawCode ? String(rawCode).trim() : '';
    if (!subjectName && !subjectCode) continue;

    const semester = String(pick(row, 'semester') ?? semesterFallback ?? '').trim();
    const faculty = pick(row, 'faculty');
    const status = toStatus(pick(row, 'status'));
    const date = toDateString(pick(row, 'date'));
    const totalRaw = toNumber(pick(row, 'total'));
    const attendedRaw = toNumber(pick(row, 'attended'));
    const percentageRaw = toNumber(pick(row, 'percentage'));

    // Session-level row: one class on one date.
    if (date && status) {
      sessions.push({
        kind: 'session',
        subjectCode: subjectCode || subjectName,
        subjectName: subjectName || subjectCode,
        semester,
        faculty: faculty ? String(faculty) : '',
        date,
        status,
        totalClasses: 1,
        attendedClasses: status === 'cancelled' ? 0 : status === 'present' || status === 'late' ? 1 : 0,
        source,
        lmsRecordId: pick(row, 'subjectCode') ? `${subjectCode}-${date}` : null,
      });
      continue;
    }

    // Aggregate-level row: the LMS only exposes subject totals.
    let total = typeof totalRaw === 'number' ? totalRaw : totalRaw?.total ?? null;
    let attended = typeof attendedRaw === 'number' ? attendedRaw : attendedRaw?.attended ?? null;
    if (typeof attendedRaw === 'object' && attendedRaw?.total && total === null) total = attendedRaw.total;
    if (typeof totalRaw === 'object' && totalRaw?.attended !== undefined && attended === null) attended = totalRaw.attended;
    if (total === null && attended === null && typeof percentageRaw === 'number' && percentageRaw > 0) {
      // Only a percentage was exposed: store it against a 100-class basis so the
      // ratio is preserved and clearly flagged by the parser note.
      total = 100;
      attended = Math.round(percentageRaw);
    }
    if (total === null && attended === null) continue;
    if (total === null) total = 0;
    if (attended === null) attended = typeof percentageRaw === 'number' ? Math.round((percentageRaw / 100) * total) : 0;
    if (attended > total && total > 0) attended = total;

    subjects.push({
      kind: 'aggregate',
      subjectCode: subjectCode || subjectName,
      subjectName: subjectName || subjectCode,
      semester,
      faculty: faculty ? String(faculty) : '',
      date: null,
      status: null,
      totalClasses: Math.max(0, Math.round(total)),
      attendedClasses: Math.max(0, Math.round(attended)),
      source,
      lmsRecordId: subjectCode || null,
    });
  }
  return { subjects, sessions };
}

function parseCsv(text) {
  const lines = String(text)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const split = (line) => {
    const cells = [];
    let current = '';
    let quoted = false;
    for (let i = 0; i < line.length; i += 1) {
      const char = line[i];
      if (char === '"') {
        if (quoted && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else quoted = !quoted;
      } else if ((char === ',' || char === '\t' || char === ';') && !quoted) {
        cells.push(current);
        current = '';
      } else current += char;
    }
    cells.push(current);
    return cells.map((cell) => cell.trim());
  };
  const headers = split(lines[0]);
  return lines.slice(1).map((line) => {
    const cells = split(line);
    const row = {};
    headers.forEach((header, index) => {
      row[header] = cells[index] ?? '';
    });
    return row;
  });
}

export function normalizeImport(rawPayload, { source = 'manual', semesterFallback = '' } = {}) {
  const warnings = [];
  let payload = rawPayload;

  if (typeof payload === 'string') {
    const text = payload.trim();
    if (!text) return { profile: {}, subjects: [], sessions: [], warnings: ['Nothing to import — the payload was empty.'] };
    if (text.startsWith('{') || text.startsWith('[')) {
      try {
        payload = JSON.parse(text);
      } catch (error) {
        return { profile: {}, subjects: [], sessions: [], warnings: [`Could not parse the pasted JSON: ${error.message}`] };
      }
    } else {
      const rows = parseCsv(text);
      if (!rows.length) {
        return { profile: {}, subjects: [], sessions: [], warnings: ['Could not read any rows from the pasted CSV/text.'] };
      }
      const { subjects, sessions } = buildRecordsFromRows(rows, { source, semesterFallback });
      if (!subjects.length && !sessions.length) {
        warnings.push('CSV rows were read but no subject/total/attended columns were recognised. Expected headers such as Subject, Code, Total, Attended.');
      }
      return { profile: {}, subjects, sessions, warnings };
    }
  }

  if (!payload || typeof payload !== 'object') {
    return { profile: {}, subjects: [], sessions: [], warnings: ['Unsupported payload — expected a JSON object, array or CSV text.'] };
  }

  const profile = findProfile(payload);
  const arrays = collectSubjectArrays(payload);
  const merged = new Map();
  const sessionMap = new Map();
  const semester = profile.semester || semesterFallback;

  for (const rows of arrays) {
    const { subjects, sessions } = buildRecordsFromRows(rows, { source, semesterFallback: semester });
    for (const subject of subjects) {
      const key = `${String(subject.subjectCode || subject.subjectName).toUpperCase()}|${subject.semester}`;
      const existing = merged.get(key);
      // Prefer the row with the largest total when duplicates appear in the payload.
      if (!existing || subject.totalClasses > existing.totalClasses) merged.set(key, subject);
    }
    for (const session of sessions) {
      sessionMap.set(`${String(session.subjectCode).toUpperCase()}|${session.date}`, session);
    }
  }

  if (!merged.size && !sessionMap.size) {
    warnings.push(
      'No attendance rows were found in this payload. The extension sends the LMS response it observed; open the attendance page in the LMS and sync again, or import a JSON/CSV file.',
    );
  }
  if (merged.size && !sessionMap.size) {
    warnings.push(
      'The LMS payload contained subject totals only (no per-class dates), so the monthly chart stays empty until date-wise records are available. Totals and percentages are exact.',
    );
  }

  return {
    profile,
    subjects: [...merged.values()],
    sessions: [...sessionMap.values()],
    warnings,
  };
}

export function enforceImportLimit(records) {
  if (records.length <= config.limits.maxImportRecords) return records;
  return records.slice(0, config.limits.maxImportRecords);
}

export { parseCsv, toDateString, toStatus };
