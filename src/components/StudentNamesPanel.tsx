import { useMemo, useRef, useState } from 'react';
import {
  Check,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { parseBulkRosterText } from '../utils/quickParser';

interface StudentNamesPanelProps {
  course: string;
  section: string;
  maxStudents: number;
  roster: Record<number, string>;
  onUpdateName: (rollNo: number, name: string) => void;
  onReplaceRoster: (nextRoster: Record<number, string>) => void;
}

type NameFilter = 'all' | 'named' | 'unnamed';

export function StudentNamesPanel({
  course,
  section,
  maxStudents,
  roster,
  onUpdateName,
  onReplaceRoster,
}: StudentNamesPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputRefs = useRef<Record<number, HTMLInputElement | null>>({});

  const [showBulkImport, setShowBulkImport] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [search, setSearch] = useState('');
  const [nameFilter, setNameFilter] = useState<NameFilter>('all');
  const [confirmClear, setConfirmClear] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const mappedCount = useMemo(() => {
    let count = 0;
    for (let roll = 1; roll <= maxStudents; roll += 1) {
      if (roster[roll]?.trim()) count += 1;
    }
    return count;
  }, [roster, maxStudents]);

  const parsedBulk = useMemo(
    () => parseBulkRosterText(bulkText, maxStudents),
    [bulkText, maxStudents]
  );
  const parsedBulkCount = Object.keys(parsedBulk).length;

  const visibleRolls = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list: number[] = [];
    for (let roll = 1; roll <= maxStudents; roll += 1) {
      const name = roster[roll] ?? '';
      const hasName = Boolean(name.trim());
      if (nameFilter === 'named' && !hasName) continue;
      if (nameFilter === 'unnamed' && hasName) continue;
      if (q && !String(roll).includes(q) && !name.toLowerCase().includes(q)) {
        continue;
      }
      list.push(roll);
    }
    return list;
  }, [maxStudents, roster, nameFilter, search]);

  const handleBulkFile = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    setBulkText(text);
    setFeedback(null);
  };

  const handleApplyBulk = () => {
    if (parsedBulkCount === 0) return;
    onReplaceRoster({ ...roster, ...parsedBulk });
    setFeedback(
      `Added ${parsedBulkCount} student name${
        parsedBulkCount === 1 ? '' : 's'
      } to ${course} · ${section}.`
    );
    setBulkText('');
    setShowBulkImport(false);
  };

  const handleClearAll = () => {
    onReplaceRoster({});
    setConfirmClear(false);
    setFeedback(`Cleared all student names for ${course} · ${section}.`);
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    rollNo: number
  ) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const idx = visibleRolls.indexOf(rollNo);
      if (idx >= 0 && idx + 1 < visibleRolls.length) {
        const nextRoll = visibleRolls[idx + 1];
        inputRefs.current[nextRoll]?.focus();
      }
    }
  };

  return (
    <div>
      {/* Header & Controls Toolbar */}
      <div className="p-4 sm:px-6 border-b border-slate-200 space-y-3.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Roll Number to Student Name Mapping
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
              {course} · {section} · {mappedCount} of {maxStudents} students
              named · Saved automatically
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShowBulkImport((prev) => !prev);
                setFeedback(null);
              }}
              aria-expanded={showBulkImport}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                showBulkImport
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800'
              }`}
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              {showBulkImport ? 'Hide Bulk Import' : 'Bulk Paste / CSV'}
            </button>

            {mappedCount > 0 &&
              (confirmClear ? (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleClearAll}
                    className="px-3 py-2 min-h-[40px] text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg whitespace-nowrap"
                  >
                    Confirm Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="px-3 py-2 min-h-[40px] text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg whitespace-nowrap"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium text-red-700 bg-white hover:bg-red-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Clear All
                </button>
              ))}
          </div>
        </div>

        {/* Optional Collapsible Bulk Import Panel */}
        {showBulkImport && (
          <div
            key="names-bulk-import"
            className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-600">
                Paste <span className="font-mono text-slate-800">Roll No, Name</span>{' '}
                per line (e.g. <span className="font-mono">1, Aarav Sharma</span>)
                or one name per line to assign sequentially from Roll 1.
              </p>
              <input
                key="names-bulk-file"
                ref={fileInputRef}
                type="file"
                accept=".csv,.txt,text/csv,text/plain"
                className="hidden"
                onChange={(e) => handleBulkFile(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                Upload CSV / TXT
              </button>
            </div>

            <textarea
              key="names-bulk-textarea"
              rows={5}
              value={bulkText ?? ''}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={`1, Aarav Sharma\n2, Priya Patel\n3, Rohan Verma`}
              className="w-full p-3 text-sm font-mono bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500 tabular-nums">
                {parsedBulkCount > 0
                  ? `Ready to add ${parsedBulkCount} student name${
                      parsedBulkCount === 1 ? '' : 's'
                    }`
                  : 'Paste names or upload a CSV file above'}
              </span>
              <button
                type="button"
                disabled={parsedBulkCount === 0}
                onClick={handleApplyBulk}
                className="px-4 py-2 min-h-[40px] text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-40 rounded-lg whitespace-nowrap"
              >
                Apply Names ({parsedBulkCount})
              </button>
            </div>
          </div>
        )}

        {feedback && (
          <div
            role="status"
            className="flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg"
          >
            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{feedback}</span>
          </div>
        )}

        {/* Search & Filter Row */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              key="names-search-input"
              type="text"
              value={search ?? ''}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search roll no or name..."
              aria-label="Search roll numbers or student names"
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
            aria-label="Filter roll numbers by name status"
            className="inline-flex items-center p-1 bg-slate-100 rounded-lg"
          >
            {(
              [
                { id: 'all', label: `All (${maxStudents})` },
                { id: 'named', label: `Named (${mappedCount})` },
                { id: 'unnamed', label: `Missing (${maxStudents - mappedCount})` },
              ] as Array<{ id: NameFilter; label: string }>
            ).map((opt) => {
              const active = nameFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setNameFilter(opt.id)}
                  aria-pressed={active}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap tabular-nums ${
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

      {/* Roll-by-Roll Student Name Inputs */}
      {visibleRolls.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <p className="text-sm font-medium text-slate-900">
            No roll numbers match this filter
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setNameFilter('all');
            }}
            className="mt-4 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
          >
            Show All Roll Numbers
          </button>
        </div>
      ) : (
        <div className="p-4 sm:p-6">
          <p className="text-xs text-slate-500 mb-3">
            Type each student&apos;s name next to their roll number and press{' '}
            <span className="font-mono text-slate-700">Enter</span> to move to
            the next roll number.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {visibleRolls.map((roll) => (
              <div
                key={roll}
                className="flex items-center gap-2.5 px-3 py-2 border border-slate-200 rounded-lg bg-white focus-within:border-slate-400 focus-within:ring-2 focus-within:ring-slate-900/10 transition-all"
              >
                <label
                  htmlFor={`student-name-roll-${roll}`}
                  className="font-mono tabular-nums text-xs font-semibold text-slate-600 w-14 shrink-0"
                >
                  Roll {roll}
                </label>
                <input
                  id={`student-name-roll-${roll}`}
                  ref={(el) => {
                    inputRefs.current[roll] = el;
                  }}
                  type="text"
                  value={roster[roll] ?? ''}
                  onChange={(e) => onUpdateName(roll, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(e, roll)}
                  placeholder="Enter student name"
                  className="flex-1 min-w-0 h-8 text-sm text-slate-900 placeholder:text-slate-400 bg-transparent focus:outline-none"
                />
                {roster[roll] ? (
                  <button
                    type="button"
                    onClick={() => onUpdateName(roll, '')}
                    aria-label={`Clear name for Roll ${roll}`}
                    className="p-1 text-slate-300 hover:text-slate-600 rounded shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
