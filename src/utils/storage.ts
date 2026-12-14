import {
  ClassSession,
  RosterStore,
  SavedAttendanceSheet,
} from '../types/attendance';

const SESSION_STORAGE_KEY = 'classroom_attendance_session_v2';
const ROSTER_STORAGE_KEY = 'classroom_attendance_rosters_v2';
const SAVED_SHEETS_STORAGE_KEY = 'classroom_attendance_saved_sheets_v1';

export const COURSE_PRESETS = ['MBA', 'B.Com', 'BBA', 'B.Tech', 'MCA', 'BA'];
export const SECTION_PRESETS = ['Section A', 'Section B', 'Section C', 'Section D'];
export const SUBJECT_PRESETS = [
  'Financial Accounting',
  'Business Statistics',
  'Organizational Behavior',
  'Marketing Management',
  'Managerial Economics',
  'Corporate Finance',
  'Business Law',
  'Operations Management',
];

export function getCurrentDateIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentTime24(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function getRosterKey(course: string, section: string): string {
  return `${course.trim().toUpperCase()}::${section.trim().toUpperCase()}`;
}

export function getDefaultSession(): ClassSession {
  return {
    course: 'MBA',
    section: 'Section A',
    subject: 'Financial Accounting',
    date: getCurrentDateIso(),
    time: getCurrentTime24(),
    maxStudents: 60,
    presentRollNos: [],
  };
}

export function loadSession(): ClassSession {
  const fallback = getDefaultSession();
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<ClassSession>;
    if (!parsed || typeof parsed !== 'object') return fallback;

    const maxStudents =
      typeof parsed.maxStudents === 'number' &&
      Number.isInteger(parsed.maxStudents) &&
      parsed.maxStudents >= 1 &&
      parsed.maxStudents <= 300
        ? parsed.maxStudents
        : fallback.maxStudents;

    const presentRollNos = Array.isArray(parsed.presentRollNos)
      ? Array.from(
          new Set(
            parsed.presentRollNos.filter(
              (n): n is number =>
                typeof n === 'number' &&
                Number.isInteger(n) &&
                n >= 1 &&
                n <= maxStudents
            )
          )
        ).sort((a, b) => a - b)
      : [];

    return {
      course:
        typeof parsed.course === 'string' && parsed.course.trim()
          ? parsed.course
          : fallback.course,
      section:
        typeof parsed.section === 'string' && parsed.section.trim()
          ? parsed.section
          : fallback.section,
      subject:
        typeof parsed.subject === 'string' && parsed.subject.trim()
          ? parsed.subject
          : fallback.subject,
      date:
        typeof parsed.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.date)
          ? parsed.date
          : fallback.date,
      time:
        typeof parsed.time === 'string' && /^\d{2}:\d{2}$/.test(parsed.time)
          ? parsed.time
          : fallback.time,
      maxStudents,
      presentRollNos,
    };
  } catch {
    return fallback;
  }
}

export function saveSession(session: ClassSession): void {
  try {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore private mode / quota errors gracefully
  }
}

export function loadRosters(): RosterStore {
  try {
    const raw = window.localStorage.getItem(ROSTER_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const clean: RosterStore = {};
    for (const [key, mapping] of Object.entries(parsed as Record<string, unknown>)) {
      if (mapping && typeof mapping === 'object' && !Array.isArray(mapping)) {
        const cleanMap: Record<number, string> = {};
        for (const [rollStr, name] of Object.entries(mapping as Record<string, unknown>)) {
          const rollNo = Number.parseInt(rollStr, 10);
          if (
            Number.isInteger(rollNo) &&
            rollNo >= 1 &&
            rollNo <= 500 &&
            typeof name === 'string' &&
            name.trim()
          ) {
            cleanMap[rollNo] = name.trim();
          }
        }
        clean[key] = cleanMap;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveRosters(rosters: RosterStore): void {
  try {
    window.localStorage.setItem(ROSTER_STORAGE_KEY, JSON.stringify(rosters));
  } catch {
    // Ignore storage errors gracefully
  }
}

export function formatReadableDate(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatReadableTime(time24: string): string {
  if (!/^\d{2}:\d{2}$/.test(time24)) return time24;
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${mStr} ${period}`;
}

export function loadSavedSheets(): SavedAttendanceSheet[] {
  try {
    const raw = window.localStorage.getItem(SAVED_SHEETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const valid: SavedAttendanceSheet[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Partial<SavedAttendanceSheet>;
      if (
        typeof obj.id === 'string' &&
        typeof obj.savedAt === 'string' &&
        typeof obj.course === 'string' &&
        typeof obj.section === 'string' &&
        typeof obj.subject === 'string' &&
        typeof obj.date === 'string' &&
        typeof obj.time === 'string' &&
        typeof obj.maxStudents === 'number' &&
        Number.isInteger(obj.maxStudents) &&
        obj.maxStudents >= 1 &&
        obj.maxStudents <= 300 &&
        Array.isArray(obj.presentRollNos)
      ) {
        const cleanRoster: Record<number, string> = {};
        if (obj.rosterSnapshot && typeof obj.rosterSnapshot === 'object') {
          for (const [k, v] of Object.entries(obj.rosterSnapshot)) {
            const num = Number.parseInt(k, 10);
            if (Number.isInteger(num) && typeof v === 'string' && v.trim()) {
              cleanRoster[num] = v.trim();
            }
          }
        }
        valid.push({
          id: obj.id,
          savedAt: obj.savedAt,
          course: obj.course,
          section: obj.section,
          subject: obj.subject,
          date: obj.date,
          time: obj.time,
          maxStudents: obj.maxStudents,
          presentRollNos: obj.presentRollNos.filter(
            (n): n is number =>
              typeof n === 'number' &&
              Number.isInteger(n) &&
              n >= 1 &&
              n <= obj.maxStudents!
          ),
          rosterSnapshot: cleanRoster,
        });
      }
    }
    return valid;
  } catch {
    return [];
  }
}

export function saveSavedSheets(sheets: SavedAttendanceSheet[]): void {
  try {
    window.localStorage.setItem(SAVED_SHEETS_STORAGE_KEY, JSON.stringify(sheets));
  } catch {
    // Ignore storage errors gracefully
  }
}

export function formatSavedTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

