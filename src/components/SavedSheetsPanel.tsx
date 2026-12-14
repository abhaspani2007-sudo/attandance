import { useMemo, useState } from 'react';
import {
  FileDown,
  FilePlus2,
  FolderOpen,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { SavedAttendanceSheet } from '../types/attendance';
import {
  formatReadableDate,
  formatReadableTime,
  formatSavedTimestamp,
} from '../utils/storage';

interface SavedSheetsPanelProps {
  sheets: SavedAttendanceSheet[];
  activeSheetId: string | null;
  onLoadSheet: (sheet: SavedAttendanceSheet) => void;
  onDownloadPdf: (sheet: SavedAttendanceSheet) => void;
  onDeleteSheet: (id: string) => void;
  onStartNewSheet: () => void;
}

export function SavedSheetsPanel({
  sheets,
  activeSheetId,
  onLoadSheet,
  onDownloadPdf,
  onDeleteSheet,
  onStartNewSheet,
}: SavedSheetsPanelProps) {
  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('');
  const [sectionFilter, setSectionFilter] = useState('');

  const courses = useMemo(
    () => Array.from(new Set(sheets.map((s) => s.course))).sort(),
    [sheets]
  );

  const sections = useMemo(
    () => Array.from(new Set(sheets.map((s) => s.section))).sort(),
    [sheets]
  );

  const filteredSheets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sheets.filter((sheet) => {
      if (courseFilter && sheet.course !== courseFilter) return false;
      if (sectionFilter && sheet.section !== sectionFilter) return false;
      if (q) {
        return (
          sheet.subject.toLowerCase().includes(q) ||
          sheet.course.toLowerCase().includes(q) ||
          sheet.section.toLowerCase().includes(q) ||
          sheet.date.includes(q)
        );
      }
      return true;
    });
  }, [sheets, search, courseFilter, sectionFilter]);

  const hasFilters = Boolean(search.trim() || courseFilter || sectionFilter);

  return (
    <div>
      {/* Filter Toolbar */}
      <div className="p-4 sm:px-6 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search ?? ''}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search subject, course, date..."
              aria-label="Search saved sheets"
              className="w-full h-10 pl-9 pr-8 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {courses.length > 1 && (
            <select
              aria-label="Filter by course"
              value={courseFilter ?? ''}
              onChange={(e) => setCourseFilter(e.target.value)}
              className="h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
            >
              <option value="">All courses</option>
              {courses.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          )}

          {sections.length > 1 && (
            <select
              aria-label="Filter by section"
              value={sectionFilter ?? ''}
              onChange={(e) => setSectionFilter(e.target.value)}
              className="h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
            >
              <option value="">All sections</option>
              {sections.map((sec) => (
                <option key={sec} value={sec}>
                  {sec}
                </option>
              ))}
            </select>
          )}

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCourseFilter('');
                setSectionFilter('');
              }}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 px-2 py-1.5 rounded hover:bg-slate-100 whitespace-nowrap"
            >
              Reset
            </button>
          )}
        </div>

        <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap">
          Showing {filteredSheets.length} of {sheets.length} saved sheet
          {sheets.length === 1 ? '' : 's'}
        </span>
      </div>

      {/* Empty States */}
      {sheets.length === 0 ? (
        <div className="px-6 py-16 text-center">
          <p className="text-sm font-semibold text-slate-900">
            No saved sheets yet
          </p>
          <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
            Mark attendance in the Register, Quick Entry, or Photo OCR tab, then
            click <span className="font-semibold text-slate-700">Save Sheet</span>{' '}
            to keep a copy here.
          </p>
          <button
            type="button"
            onClick={onStartNewSheet}
            className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
          >
            <FilePlus2 className="w-4 h-4" aria-hidden="true" />
            Go to Register
          </button>
        </div>
      ) : filteredSheets.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <p className="text-sm font-medium text-slate-900">
            No saved sheets match your filter
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setCourseFilter('');
              setSectionFilter('');
            }}
            className="mt-4 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-slate-200">
          {filteredSheets.map((sheet) => {
            const presentCount = sheet.presentRollNos.filter(
              (n) => n >= 1 && n <= sheet.maxStudents
            ).length;
            const absentCount = Math.max(0, sheet.maxStudents - presentCount);
            const pct =
              sheet.maxStudents > 0
                ? ((presentCount / sheet.maxStudents) * 100).toFixed(1)
                : '0.0';
            const isCurrent = sheet.id === activeSheetId;

            return (
              <li
                key={sheet.id}
                className={`px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 transition-colors ${
                  isCurrent ? 'bg-slate-50/90' : 'bg-white hover:bg-slate-50/60'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {sheet.subject || 'Untitled Subject'}
                    </span>
                    {isCurrent && (
                      <span className="text-xs font-semibold text-emerald-700">
                        · Currently open
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600 tabular-nums">
                    <span className="font-medium text-slate-800">
                      {sheet.course}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{sheet.section}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">
                      {formatReadableDate(sheet.date)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">
                      {formatReadableTime(sheet.time)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                    <span className="font-semibold text-emerald-700">
                      {presentCount} Present
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-semibold text-red-700">
                      {absentCount} Absent
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono font-semibold text-slate-800">
                      {pct}% ({presentCount}/{sheet.maxStudents})
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-slate-400">
                      Saved {formatSavedTimestamp(sheet.savedAt)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onLoadSheet(sheet)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-slate-800 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                  >
                    <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    Open
                  </button>

                  <button
                    type="button"
                    onClick={() => onDownloadPdf(sheet)}
                    aria-label={`Download PDF for ${sheet.subject}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                  >
                    <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                    PDF
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteSheet(sheet.id)}
                    aria-label={`Delete saved sheet ${sheet.subject}`}
                    className="p-2 min-h-[40px] min-w-[40px] inline-flex items-center justify-center text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
