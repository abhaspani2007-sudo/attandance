import { QuickParseMatch, QuickParseResult } from '../types/attendance';

function normalizeName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function findRollByStudentName(
  query: string,
  roster: Record<number, string>,
  maxStudents: number
): number | null {
  const normalizedQuery = normalizeName(query);
  if (normalizedQuery.length < 2) return null;

  const entries = Object.entries(roster)
    .map(([rollStr, name]) => ({
      rollNo: Number.parseInt(rollStr, 10),
      name,
      normalized: normalizeName(name),
    }))
    .filter((entry) => entry.rollNo >= 1 && entry.rollNo <= maxStudents && entry.normalized);

  // 1. Exact full-name match
  const exact = entries.find((e) => e.normalized === normalizedQuery);
  if (exact) return exact.rollNo;

  // 2. Prefix match on full name or individual word
  const prefixMatches = entries.filter(
    (e) =>
      e.normalized.startsWith(normalizedQuery) ||
      e.normalized.split(' ').some((part) => part.startsWith(normalizedQuery))
  );
  if (prefixMatches.length === 1) return prefixMatches[0].rollNo;

  // 3. Substring match (all query words present)
  const queryWords = normalizedQuery.split(' ');
  const wordMatches = entries.filter((e) =>
    queryWords.every((word) => e.normalized.includes(word))
  );
  if (wordMatches.length === 1) return wordMatches[0].rollNo;

  return null;
}

export function parseQuickEntry(
  input: string,
  maxStudents: number,
  roster: Record<number, string>
): QuickParseResult {
  const seen = new Set<number>();
  const matches: QuickParseMatch[] = [];
  const outOfRange: string[] = [];
  const unmatched: string[] = [];

  if (!input.trim()) {
    return { matches, outOfRange, unmatched };
  }

  // Split by commas, semicolons, or newlines first
  const rawSegments = input
    .split(/[\n,;]+/)
    .map((segment) => segment.trim())
    .filter(Boolean);

  // If a segment contains only digits/ranges separated by spaces (e.g. "1 5 12-15"), expand by whitespace too
  const tokens: string[] = [];
  for (const segment of rawSegments) {
    if (/^[\d\s\-–—]+$/.test(segment)) {
      const subTokens = segment
        .replace(/\s*[-–—]\s*/g, '-')
        .split(/\s+/)
        .filter(Boolean);
      tokens.push(...subTokens);
    } else {
      tokens.push(segment);
    }
  }

  const addMatch = (
    rollNo: number,
    matchedBy: 'roll' | 'name',
    sourceToken: string
  ) => {
    if (seen.has(rollNo)) return;
    seen.add(rollNo);
    matches.push({
      rollNo,
      matchedBy,
      sourceToken,
      studentName: roster[rollNo],
    });
  };

  for (const token of tokens) {
    // Check range: e.g., 12-15, 12–15, 12 to 15
    const rangeMatch = token.match(/^(\d+)\s*(?:-|–|—|\bto\b)\s*(\d+)$/i);
    if (rangeMatch) {
      const start = Number.parseInt(rangeMatch[1], 10);
      const end = Number.parseInt(rangeMatch[2], 10);
      const low = Math.min(start, end);
      const high = Math.max(start, end);

      if (high < 1 || low > maxStudents) {
        outOfRange.push(token);
        continue;
      }

      for (let num = low; num <= high; num += 1) {
        if (num >= 1 && num <= maxStudents) {
          addMatch(num, 'roll', token);
        } else {
          outOfRange.push(String(num));
        }
      }
      continue;
    }

    // Check pure integer or prefixed roll number like "R-05", "#12", "Roll 7"
    const rollMatch = token.match(/^(?:#|roll\s*no\.?\s*|roll\s*|r[-_ ]?)?(\d+)$/i);
    if (rollMatch) {
      const num = Number.parseInt(rollMatch[1], 10);
      if (num >= 1 && num <= maxStudents) {
        addMatch(num, 'roll', token);
      } else {
        outOfRange.push(token);
      }
      continue;
    }

    // Try matching by student name in roster
    const matchedRoll = findRollByStudentName(token, roster, maxStudents);
    if (matchedRoll !== null) {
      addMatch(matchedRoll, 'name', token);
      continue;
    }

    unmatched.push(token);
  }

  matches.sort((a, b) => a.rollNo - b.rollNo);
  return { matches, outOfRange, unmatched };
}

export function parseBulkRosterText(
  text: string,
  maxStudents: number
): Record<number, string> {
  const result: Record<number, string> = {};
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  let nextSequentialRoll = 1;

  for (const line of lines) {
    // Skip common CSV header rows
    if (/^(roll\s*no\.?|roll|sr\.?\s*no\.?)\s*[,\t;|-]/i.test(line)) {
      continue;
    }

    // Match formats like: "1, Aarav Sharma" | "01 - Aarav Sharma" | "1\tAarav" | "1. Aarav" | "1: Aarav"
    const explicitMatch = line.match(
      /^(\d{1,3})\s*(?:[,\t;:\-|.]|\s+)\s*(.+)$/
    );
    if (explicitMatch) {
      const rollNo = Number.parseInt(explicitMatch[1], 10);
      const name = explicitMatch[2].replace(/^["']|["']$/g, '').trim();
      if (rollNo >= 1 && rollNo <= maxStudents && name) {
        result[rollNo] = name;
        nextSequentialRoll = Math.max(nextSequentialRoll, rollNo + 1);
      }
      continue;
    }

    // Otherwise treat plain name line as sequential roll number
    if (nextSequentialRoll <= maxStudents) {
      const cleanName = line.replace(/^["']|["']$/g, '').trim();
      if (cleanName) {
        result[nextSequentialRoll] = cleanName;
        nextSequentialRoll += 1;
      }
    }
  }

  return result;
}
