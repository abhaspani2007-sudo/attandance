import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Download,
  FileDown,
  Search,
  X,
} from 'lucide-react';
import { ClassSession, RosterStore, SavedAttendanceSheet } from '../types/attendance';
import { getRosterKey } from '../utils/storage';
import {
  buildStudentAttendanceReport,
  downloadStudentReportPdf,
  exportStudentReportCsv,
} from '../utils/studentReport';

interface StudentReportPanelProps {
  currentSession: ClassSession;
  savedSheets: SavedAttendanceSheet[];
  activeSheetId: string | null;
  rosters: RosterStore;
}

type ThresholdFilter = 'all' | 'low' | 'good';
type SortKey = 'rollNo' | 'name' | 'totalPercentage' | `subject:${string}`;

function percentageColorClass(pct: number, hasClasses: boolean): string {
  if (!hasClasses) return 'text-slate-400';
  if (pct >= 75) return 'text-emerald-700';
  if (pct >= 60) return 'text-amber-700';
  return 'text-red-700';
}

export function StudentReportPanel({
  currentSession,
  savedSheets,
  activeSheetId,
  rosters,
}: StudentReportPanelProps) {
  // Available Course + Section combinations across current session and saved sheets
  const classOptions = useMemo(() => {
    const map = new Map<string, { course: string; section: string }>();
    const addOption = (course: string, section: string) => {
      const key = getRosterKey(course, section);
      if (!map.has(key)) {
        map.set(key, { course: course.trim() || 'Class', section: section.trim() || 'Section A' });
      }
    };
    addOption(currentSession.course, currentSession.section);
    for (const s of savedSheets) {
      addOption(s.course, s.section);
    }
    return Array.from(map.entries()).map(([key, val]) => ({
      key,
      course: val.course,
      section: val.section,
    }));
  }, [currentSession.course, currentSession.section, savedSheets]);

  const currentClassKey = getRosterKey(
    currentSession.course,
    currentSession.section
  );
  const [selectedClassKey, setSelectedClassKey] = useState<string>(currentClassKey);
  const [includeCurrent, setIncludeCurrent] = useState(true);
  const [search, setSearch] = useState('');
  const [threshold, setThreshold] = useState<ThresholdFilter>('all');
  const [sortKey, setSortKey] = useState<SortKey>('rollNo');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const resolvedClass = useMemo(() => {
    return (
      classOptions.find((o) => o.key === selectedClassKey) ??
      classOptions[0] ?? {
        key: currentClassKey,
        course: currentSession.course,
        section: currentSession.section,
      }
    );
  }, [classOptions, selectedClassKey, currentClassKey, currentSession.course, currentSession.section]);

  const report = useMemo(() => {
    const rosterForClass = rosters[resolvedClass.key] ?? {};
    return buildStudentAttendanceReport({
      course: resolvedClass.course,
      section: resolvedClass.section,
      savedSheets,
      currentSession,
      activeSheetId,
      includeCurrentSession: includeCurrent,
      roster: rosterForClass,
    });
  }, [
    resolvedClass,
    rosters,
    savedSheets,
    currentSession,
    activeSheetId,
    includeCurrent,
  ]);

  const filteredAndSortedStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = report.students.filter((student) => {
      if (threshold === 'low' && !(student.totalClasses > 0 && student.totalPercentage < 75)) {
        return false;
      }
      if (threshold === 'good' && !(student.totalClasses > 0 && student.totalPercentage >= 75)) {
        return false;
      }
      if (q) {
        if (
          !String(student.rollNo).includes(q) &&
          !student.name.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'rollNo') {
        cmp = a.rollNo - b.rollNo;
      } else if (sortKey === 'name') {
        cmp = (a.name || 'zzz').localeCompare(b.name || 'zzz');
      } else if (sortKey === 'totalPercentage') {
        cmp = a.totalPercentage - b.totalPercentage;
      } else if (sortKey.startsWith('subject:')) {
        const subj = sortKey.slice('subject:'.length);
        const pctA = a.bySubject[subj]?.percentage ?? 0;
        const pctB = b.bySubject[subj]?.percentage ?? 0;
        cmp = pctA - pctB;
      }
      if (cmp !== 0) return sortDir === 'asc' ? cmp : -cmp;
      return a.rollNo - b.rollNo;
    });
  }, [report.students, search, threshold, sortKey, sortDir]);

  const handleSort = (nextKey: SortKey) => {
    if (sortKey === nextKey) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(nextKey);
      setSortDir(nextKey === 'rollNo' || nextKey === 'name' ? 'asc' : 'desc');
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-slate-900 shrink-0" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-slate-900 shrink-0" aria-hidden="true" />
    );
  };

  return (
    <div>
      {/* Report Controls Toolbar */}
      <div className="p-4 sm:px-6 border-b border-slate-200 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {/* Class Selector */}
            <div className="flex items-center gap-2">
              <label
                htmlFor="report-class-select"
                className="text-xs font-medium text-slate-600 whitespace-nowrap"
              >
                Class
              </label>
              <select
                id="report-class-select"
                value={resolvedClass.key ?? ''}
                onChange={(e) => setSelectedClassKey(e.target.value)}
                className="h-10 px-3 text-sm font-medium bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
              >
                {classOptions.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.course} · {opt.section}
                  </option>
                ))}
              </select>
            </div>

            {/* Include Current Active Sheet Toggle */}
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={Boolean(includeCurrent)}
                onChange={(e) => setIncludeCurrent(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
              />
              <span>Include current active sheet</span>
            </label>
          </div>

          {/* Export Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={report.students.length === 0}
              onClick={() => exportStudentReportCsv(report)}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export CSV
            </button>
            <button
              type="button"
              disabled={report.students.length === 0}
              onClick={() => downloadStudentReportPdf(report)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
              Download Report PDF
            </button>
          </div>
        </div>

        {/* Summary Metadata + Search + Threshold Filter */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 tabular-nums">
            <span className="font-semibold text-slate-900">
              {report.totalClassesHeld} class
              {report.totalClassesHeld === 1 ? '' : 'es'} across{' '}
              {report.subjects.length} subject
              {report.subjects.length === 1 ? '' : 's'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Class avg:{' '}
              <strong className="font-mono text-slate-900">
                {report.averagePercentage.toFixed(1)}%
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-red-700 font-medium">
              {report.below75Count} below 75%
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:flex-initial sm:w-52">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={search ?? ''}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search roll or name..."
                aria-label="Search student report"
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

            <div
              role="group"
              aria-label="Filter by attendance percentage"
              className="inline-flex items-center p-1 bg-slate-100 rounded-lg"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'low', label: '< 75%' },
                  { id: 'good', label: '≥ 75%' },
                ] as Array<{ id: ThresholdFilter; label: string }>
              ).map((opt) => {
                const active = threshold === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setThreshold(opt.id)}
                    aria-pressed={active}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Empty States */}
      {report.totalClassesHeld === 0 ? (
        <div className="px-6 py-14 text-center">
          <p className="text-sm font-medium text-slate-900">
            No attendance sheets recorded for {report.course} · {report.section}
          </p>
          <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
            Mark attendance and click <span className="font-semibold text-slate-700">Save Sheet</span>{' '}
            for each subject, or enable “Include current active sheet” above to view live subject-wise percentages.
          </p>
        </div>
      ) : filteredAndSortedStudents.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <p className="text-sm font-medium text-slate-900">
            No students match the current filter
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setThreshold('all');
            }}
            className="mt-4 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
          >
            Reset Report Filters
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Subject-Wise Matrix Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 sm:px-6 whitespace-nowrap w-24 sticky left-0 bg-slate-50 z-10">
                    <button
                      type="button"
                      onClick={() => handleSort('rollNo')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      <span>Roll No.</span>
                      {renderSortIcon('rollNo')}
                    </button>
                  </th>

                  <th className="py-3 px-4 whitespace-nowrap min-w-[160px]">
                    <button
                      type="button"
                      onClick={() => handleSort('name')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      <span>Student Name</span>
                      {renderSortIcon('name')}
                    </button>
                  </th>

                  {report.subjects.map((subj) => {
                    const key: SortKey = `subject:${subj.name}`;
                    return (
                      <th
                        key={subj.name}
                        className="py-3 px-4 whitespace-nowrap text-right"
                      >
                        <button
                          type="button"
                          onClick={() => handleSort(key)}
                          className="inline-flex items-center justify-end gap-1 hover:text-slate-900"
                        >
                          <span>
                            {subj.name}{' '}
                            <span className="font-mono font-normal text-slate-400">
                              ({subj.totalClasses})
                            </span>
                          </span>
                          {renderSortIcon(key)}
                        </button>
                      </th>
                    );
                  })}

                  <th className="py-3 px-4 whitespace-nowrap text-right">
                    Total ({report.totalClassesHeld})
                  </th>

                  <th className="py-3 px-4 sm:px-6 whitespace-nowrap text-right w-28">
                    <button
                      type="button"
                      onClick={() => handleSort('totalPercentage')}
                      className="inline-flex items-center justify-end gap-1 hover:text-slate-900"
                    >
                      <span>Total %</span>
                      {renderSortIcon('totalPercentage')}
                    </button>
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredAndSortedStudents.map((student) => (
                  <tr
                    key={student.rollNo}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3 px-4 sm:px-6 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap sticky left-0 bg-white">
                      {student.rollNo}
                    </td>

                    <td className="py-3 px-4 text-slate-800 whitespace-nowrap">
                      {student.name || (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>

                    {report.subjects.map((subj) => {
                      const st = student.bySubject[subj.name];
                      const pct = st?.percentage ?? 0;
                      return (
                        <td
                          key={subj.name}
                          className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap"
                        >
                          <span className="text-slate-900">
                            {st?.present ?? 0}/{st?.total ?? 0}
                          </span>
                          <span className="text-slate-300 mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          <span
                            className={`text-xs font-semibold ${percentageColorClass(
                              pct,
                              (st?.total ?? 0) > 0
                            )}`}
                          >
                            {pct.toFixed(0)}%
                          </span>
                        </td>
                      );
                    })}

                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-800 whitespace-nowrap">
                      {student.totalPresent}/{student.totalClasses}
                    </td>

                    <td
                      className={`py-3 px-4 sm:px-6 text-right font-mono tabular-nums font-bold whitespace-nowrap ${percentageColorClass(
                        student.totalPercentage,
                        student.totalClasses > 0
                      )}`}
                    >
                      {student.totalPercentage.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Student Cards */}
          <ul className="md:hidden divide-y divide-slate-200">
            {filteredAndSortedStudents.map((student) => (
              <li key={student.rollNo} className="px-4 py-4 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="font-mono tabular-nums text-sm font-bold text-slate-900">
                      Roll #{student.rollNo}
                    </span>
                    {student.name && (
                      <span className="ml-2 text-sm text-slate-700 truncate">
                        {student.name}
                      </span>
                    )}
                  </div>
                  <div className="text-right shrink-0 font-mono tabular-nums">
                    <span
                      className={`text-sm font-bold ${percentageColorClass(
                        student.totalPercentage,
                        student.totalClasses > 0
                      )}`}
                    >
                      {student.totalPercentage.toFixed(1)}%
                    </span>
                    <span className="ml-1.5 text-xs text-slate-500">
                      ({student.totalPresent}/{student.totalClasses})
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-1.5 pt-1 border-t border-slate-100">
                  {report.subjects.map((subj) => {
                    const st = student.bySubject[subj.name];
                    const pct = st?.percentage ?? 0;
                    return (
                      <div
                        key={subj.name}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="text-slate-600 truncate">
                          {subj.name}
                        </span>
                        <span className="font-mono tabular-nums shrink-0">
                          <span className="text-slate-900">
                            {st?.present ?? 0}/{st?.total ?? 0}
                          </span>
                          <span className="text-slate-300 mx-1">·</span>
                          <span
                            className={`font-semibold ${percentageColorClass(
                              pct,
                              (st?.total ?? 0) > 0
                            )}`}
                          >
                            {pct.toFixed(0)}%
                          </span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
