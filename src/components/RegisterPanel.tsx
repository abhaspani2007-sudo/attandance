import { useMemo, useState } from 'react';
import { Check, CheckCheck, LayoutGrid, List, Search, X, XCircle } from 'lucide-react';

interface RegisterPanelProps {
  maxStudents: number;
  presentSet: Set<number>;
  roster: Record<number, string>;
  onToggleRoll: (rollNo: number) => void;
  onSetRollStatus: (rollNo: number, present: boolean) => void;
  onMarkAllPresent: () => void;
  onMarkAllAbsent: () => void;
  onUpdateName: (rollNo: number, name: string) => void;
}

type StatusFilter = 'all' | 'present' | 'absent';
type ViewLayout = 'grid' | 'list';

export function RegisterPanel({
  maxStudents,
  presentSet,
  roster,
  onToggleRoll,
  onSetRollStatus,
  onMarkAllPresent,
  onMarkAllAbsent,
  onUpdateName,
}: RegisterPanelProps) {
  const [layout, setLayout] = useState<ViewLayout>('grid');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');

  const rollNumbers = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list: number[] = [];
    for (let roll = 1; roll <= maxStudents; roll += 1) {
      const isPresent = presentSet.has(roll);
      if (statusFilter === 'present' && !isPresent) continue;
      if (statusFilter === 'absent' && isPresent) continue;
      if (query) {
        const name = (roster[roll] ?? '').toLowerCase();
        if (!String(roll).includes(query) && !name.includes(query)) {
          continue;
        }
      }
      list.push(roll);
    }
    return list;
  }, [maxStudents, presentSet, roster, statusFilter, search]);

  return (
    <div>
      {/* Register Controls Toolbar */}
      <div className="p-4 sm:px-6 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onMarkAllPresent}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          >
            <CheckCheck className="w-4 h-4" aria-hidden="true" />
            Mark All Present
          </button>

          <button
            type="button"
            onClick={onMarkAllAbsent}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-red-800 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700"
          >
            <XCircle className="w-4 h-4" aria-hidden="true" />
            Mark All Absent
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search input */}
          <div className="relative flex-1 sm:flex-initial sm:w-52">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter roll or name..."
              aria-label="Filter by roll number or student name"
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

          {/* Status Filter */}
          <div
            role="group"
            aria-label="Filter register by status"
            className="inline-flex items-center p-1 bg-slate-100 rounded-lg"
          >
            {(['all', 'present', 'absent'] as StatusFilter[]).map((opt) => {
              const active = statusFilter === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setStatusFilter(opt)}
                  aria-pressed={active}
                  className={`px-3 py-1.5 text-xs font-medium capitalize rounded-md transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {/* Layout Toggle */}
          <div
            role="group"
            aria-label="Switch register layout"
            className="inline-flex items-center p-1 bg-slate-100 rounded-lg"
          >
            <button
              type="button"
              onClick={() => setLayout('grid')}
              aria-pressed={layout === 'grid'}
              aria-label="Grid view"
              className={`p-1.5 rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                layout === 'grid'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setLayout('list')}
              aria-pressed={layout === 'list'}
              aria-label="List view"
              className={`p-1.5 rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                layout === 'list'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Empty Filter Result */}
      {rollNumbers.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <p className="text-sm font-medium text-slate-900">
            No students match this filter
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Try switching to All or clearing the search box.
          </p>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('all');
              setSearch('');
            }}
            className="mt-4 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
          >
            Show All Roll Numbers
          </button>
        </div>
      ) : layout === 'grid' ? (
        /* Interactive High-Contrast Tap Grid */
        <div className="p-4 sm:p-6">
          <p className="text-xs text-slate-500 mb-3.5">
            Tap any roll number to toggle between Present and Absent.
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 gap-2.5">
            {rollNumbers.map((roll) => {
              const isPresent = presentSet.has(roll);
              const studentName = roster[roll];
              return (
                <button
                  key={roll}
                  type="button"
                  onClick={() => onToggleRoll(roll)}
                  aria-pressed={isPresent}
                  aria-label={`Roll ${roll}${studentName ? `, ${studentName}` : ''}, ${isPresent ? 'Present' : 'Absent'}. Click to toggle.`}
                  className={`min-h-[72px] p-2.5 rounded-xl border text-left flex flex-col justify-between transition-all active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1 ${
                    isPresent
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-950'
                      : 'bg-white border-slate-200 hover:border-red-300 text-slate-900'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span className="font-mono tabular-nums text-base font-bold leading-none">
                      {roll}
                    </span>
                    <span
                      className={`inline-flex items-center justify-center w-5 h-5 rounded-full shrink-0 ${
                        isPresent
                          ? 'bg-emerald-600 text-white'
                          : 'bg-red-100 text-red-700'
                      }`}
                      aria-hidden="true"
                    >
                      {isPresent ? (
                        <Check className="w-3 h-3 stroke-[2.5]" />
                      ) : (
                        <X className="w-3 h-3 stroke-[2.5]" />
                      )}
                    </span>
                  </div>

                  {studentName ? (
                    <span className="mt-1.5 text-[11px] leading-tight text-slate-700 truncate w-full">
                      {studentName}
                    </span>
                  ) : null}

                  <span
                    className={`mt-1.5 text-[11px] font-semibold tracking-tight ${
                      isPresent ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {isPresent ? 'Present' : 'Absent'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        /* Detailed List View */
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 sm:px-6 w-24">Roll No.</th>
                <th className="py-3 px-4 sm:px-6">Student Name</th>
                <th className="py-3 px-4 sm:px-6 text-right w-52">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rollNumbers.map((roll) => {
                const isPresent = presentSet.has(roll);
                const studentName = roster[roll];
                return (
                  <tr
                    key={roll}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-2.5 px-4 sm:px-6 font-mono tabular-nums text-sm font-semibold text-slate-900">
                      {roll}
                    </td>
                    <td className="py-2 px-4 sm:px-6 text-sm text-slate-700">
                      <input
                        type="text"
                        value={studentName ?? ''}
                        onChange={(e) => onUpdateName(roll, e.target.value)}
                        placeholder="Add student name..."
                        aria-label={`Student name for Roll ${roll}`}
                        className="w-full max-w-xs h-9 px-2.5 -mx-2.5 text-sm text-slate-900 placeholder:text-slate-400 bg-transparent border border-transparent hover:border-slate-200 focus:bg-white focus:border-slate-400 rounded-md focus:outline-none transition-colors"
                      />
                    </td>
                    <td className="py-2.5 px-4 sm:px-6 text-right">
                      <div
                        role="group"
                        aria-label={`Attendance status for Roll ${roll}`}
                        className="inline-flex items-center gap-1.5"
                      >
                        <button
                          type="button"
                          onClick={() => onSetRollStatus(roll, true)}
                          aria-pressed={isPresent}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 min-h-[38px] text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
                            isPresent
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'bg-white border-slate-200 text-slate-600 hover:border-emerald-300 hover:text-emerald-700'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          Present
                        </button>
                        <button
                          type="button"
                          onClick={() => onSetRollStatus(roll, false)}
                          aria-pressed={!isPresent}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 min-h-[38px] text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 ${
                            !isPresent
                              ? 'bg-red-600 border-red-600 text-white'
                              : 'bg-white border-slate-200 text-slate-600 hover:border-red-300 hover:text-red-700'
                          }`}
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                          Absent
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
