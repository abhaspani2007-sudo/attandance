export enum AttendanceStatus {
  Present = 'Present',
  Absent = 'Absent',
}

export type InputMode = 'register' | 'quick' | 'ocr' | 'names' | 'report' | 'saved';

export interface ClassSession {
  course: string;
  section: string;
  subject: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  maxStudents: number;
  presentRollNos: number[];
}

export interface SavedAttendanceSheet extends ClassSession {
  id: string;
  savedAt: string; // ISO timestamp
  rosterSnapshot: Record<number, string>;
}

// Maps `${course.trim().toUpperCase()}::${section.trim().toUpperCase()}` -> { [rollNo]: studentName }
export type RosterStore = Record<string, Record<number, string>>;

export interface QuickParseMatch {
  rollNo: number;
  matchedBy: 'roll' | 'name';
  sourceToken: string;
  studentName?: string;
}

export interface QuickParseResult {
  matches: QuickParseMatch[];
  outOfRange: string[];
  unmatched: string[];
}

export interface OcrApiEntry {
  rollNo: number | null;
  name: string | null;
  rawText: string;
  confidence: 'high' | 'medium' | 'low';
}

export interface OcrScanMatch {
  id: string;
  rollNo: number | null;
  detectedName: string | null;
  rosterName: string | null;
  rawText: string;
  confidence: 'high' | 'medium' | 'low';
  selected: boolean;
  matchReason: 'roll' | 'name' | 'unmatched';
}
