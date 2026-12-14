import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Camera,
  Check,
  FileDown,
  FilePlus2,
  FolderOpen,
  Grid2x2,
  Keyboard,
  Save,
  Users,
  X,
} from 'lucide-react';
import { ClassSetupPanel } from './components/ClassSetupPanel';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PhotoOcrPanel } from './components/PhotoOcrPanel';
import { PWAInstallButton } from './components/PWAInstallButton';
import { QuickEntryPanel } from './components/QuickEntryPanel';
import { RegisterPanel } from './components/RegisterPanel';
import { SavedSheetsPanel } from './components/SavedSheetsPanel';
import { StudentNamesPanel } from './components/StudentNamesPanel';
import { StudentReportPanel } from './components/StudentReportPanel';
import {
  ClassSession,
  InputMode,
  RosterStore,
  SavedAttendanceSheet,
} from './types/attendance';
import { downloadAttendancePdf } from './utils/pdfExport';
import {
  formatSavedTimestamp,
  getCurrentDateIso,
  getCurrentTime24,
  getRosterKey,
  loadRosters,
  loadSavedSheets,
  loadSession,
  saveRosters,
  saveSavedSheets,
  saveSession,
} from './utils/storage';

const INPUT_MODES: Array<{
  id: InputMode;
  label: string;
  mobileLabel: string;
  icon: typeof Grid2x2;
}> = [
  { id: 'register', label: 'Register', mobileLabel: 'Register', icon: Grid2x2 },
  { id: 'quick', label: 'Quick Entry', mobileLabel: 'Quick Entry', icon: Keyboard },
  { id: 'ocr', label: 'Photo OCR', mobileLabel: 'Photo OCR', icon: Camera },
  { id: 'names', label: 'Student Names', mobileLabel: 'Names', icon: Users },
  { id: 'report', label: 'Student Report', mobileLabel: 'Report', icon: BarChart3 },
  { id: 'saved', label: 'Saved Sheets', mobileLabel: 'Saved', icon: FolderOpen },
];

export default function App() {
  const [session, setSession] = useState<ClassSession>(() => loadSession());
  const [rosters, setRosters] = useState<RosterStore>(() => loadRosters());
  const [savedSheets, setSavedSheets] = useState<SavedAttendanceSheet[]>(() =>
    loadSavedSheets()
  );
  const [activeSheetId, setActiveSheetId] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  const [activeMode, setActiveMode] = useState<InputMode>('register');

  useEffect(() => {
    saveSession(session);
  }, [session]);

  useEffect(() => {
    saveRosters(rosters);
  }, [rosters]);

  useEffect(() => {
    saveSavedSheets(savedSheets);
  }, [savedSheets]);

  useEffect(() => {
    if (!saveToast) return;
    const timer = window.setTimeout(() => setSaveToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [saveToast]);

  const rosterKey = useMemo(
    () => getRosterKey(session.course, session.section),
    [session.course, session.section]
  );

  const currentRoster = useMemo(
    () => rosters[rosterKey] ?? {},
    [rosters, rosterKey]
  );

  const mappedRosterCount = useMemo(
    () =>
      Object.keys(currentRoster).filter((k) => {
        const n = Number.parseInt(k, 10);
        return n >= 1 && n <= session.maxStudents && Boolean(currentRoster[n]?.trim());
      }).length,
    [currentRoster, session.maxStudents]
  );

  const presentSet = useMemo(
    () => new Set(session.presentRollNos),
    [session.presentRollNos]
  );

  const totalPresent = useMemo(
    () =>
      session.presentRollNos.filter((n) => n >= 1 && n <= session.maxStudents)
        .length,
    [session.presentRollNos, session.maxStudents]
  );
  const totalAbsent = Math.max(0, session.maxStudents - totalPresent);
  const attendancePct =
    session.maxStudents > 0
      ? ((totalPresent / session.maxStudents) * 100).toFixed(1)
      : '0.0';

  const markDirty = () => {
    setHasUnsavedChanges(true);
    setSaveToast(null);
  };

  const handleUpdateSession = (patch: Partial<ClassSession>) => {
    setSession((prev) => ({ ...prev, ...patch }));
    markDirty();
  };

  const handleToggleRoll = (rollNo: number) => {
    setSession((prev) => {
      const nextSet = new Set(prev.presentRollNos);
      if (nextSet.has(rollNo)) {
        nextSet.delete(rollNo);
      } else if (rollNo >= 1 && rollNo <= prev.maxStudents) {
        nextSet.add(rollNo);
      }
      return {
        ...prev,
        presentRollNos: Array.from(nextSet).sort((a, b) => a - b),
      };
    });
    markDirty();
  };

  const handleSetRollStatus = (rollNo: number, present: boolean) => {
    setSession((prev) => {
      const nextSet = new Set(prev.presentRollNos);
      if (present && rollNo >= 1 && rollNo <= prev.maxStudents) {
        nextSet.add(rollNo);
      } else {
        nextSet.delete(rollNo);
      }
      return {
        ...prev,
        presentRollNos: Array.from(nextSet).sort((a, b) => a - b),
      };
    });
    markDirty();
  };

  const handleMarkRolls = (rollNos: number[], present: boolean) => {
    setSession((prev) => {
      const nextSet = new Set(prev.presentRollNos);
      for (const roll of rollNos) {
        if (roll < 1 || roll > prev.maxStudents) continue;
        if (present) nextSet.add(roll);
        else nextSet.delete(roll);
      }
      return {
        ...prev,
        presentRollNos: Array.from(nextSet).sort((a, b) => a - b),
      };
    });
    markDirty();
  };

  const handleMarkAllPresent = () => {
    setSession((prev) => ({
      ...prev,
      presentRollNos: Array.from({ length: prev.maxStudents }, (_, i) => i + 1),
    }));
    markDirty();
  };

  const handleMarkAllAbsent = () => {
    setSession((prev) => ({
      ...prev,
      presentRollNos: [],
    }));
    markDirty();
  };

  const handleSaveSheet = () => {
    const nowIso = new Date().toISOString();
    const id =
      activeSheetId ??
      (typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `sheet-${Date.now()}`);

    const snapshot: SavedAttendanceSheet = {
      ...session,
      id,
      savedAt: nowIso,
      rosterSnapshot: { ...currentRoster },
    };

    setSavedSheets((prev) => {
      const withoutExisting = prev.filter((s) => s.id !== id);
      return [snapshot, ...withoutExisting];
    });

    setActiveSheetId(id);
    setHasUnsavedChanges(false);
    setLastSavedAt(nowIso);
    setSaveToast(
      `Saved ${session.course} · ${session.section} · ${session.subject} (${totalPresent}/${session.maxStudents} Present).`
    );
  };

  const handleStartNewSheet = () => {
    setActiveSheetId(null);
    setHasUnsavedChanges(false);
    setLastSavedAt(null);
    setSaveToast(null);
    setActiveMode('register');
    setSession((prev) => ({
      ...prev,
      date: getCurrentDateIso(),
      time: getCurrentTime24(),
      presentRollNos: [],
    }));
  };

  const handleLoadSavedSheet = (sheet: SavedAttendanceSheet) => {
    setSession({
      course: sheet.course,
      section: sheet.section,
      subject: sheet.subject,
      date: sheet.date,
      time: sheet.time,
      maxStudents: sheet.maxStudents,
      presentRollNos: [...sheet.presentRollNos],
    });
    if (Object.keys(sheet.rosterSnapshot).length > 0) {
      const key = getRosterKey(sheet.course, sheet.section);
      setRosters((prev) => ({
        ...prev,
        [key]: { ...(prev[key] ?? {}), ...sheet.rosterSnapshot },
      }));
    }
    setActiveSheetId(sheet.id);
    setHasUnsavedChanges(false);
    setLastSavedAt(sheet.savedAt);
    setActiveMode('register');
    setSaveToast(`Opened saved sheet for ${sheet.subject}.`);
  };

  const handleDeleteSavedSheet = (id: string) => {
    setSavedSheets((prev) => prev.filter((s) => s.id !== id));
    if (activeSheetId === id) {
      setActiveSheetId(null);
      setHasUnsavedChanges(true);
    }
  };

  const handleUpdateStudentName = (rollNo: number, name: string) => {
    setRosters((prev) => {
      const existing = { ...(prev[rosterKey] ?? {}) };
      if (name.trim()) {
        existing[rollNo] = name;
      } else {
        delete existing[rollNo];
      }
      return {
        ...prev,
        [rosterKey]: existing,
      };
    });
    markDirty();
  };

  const handleSaveRoster = (nextMapping: Record<number, string>) => {
    setRosters((prev) => ({
      ...prev,
      [rosterKey]: nextMapping,
    }));
    markDirty();
  };

  const handleDownloadPdf = () => {
    downloadAttendancePdf(session, currentRoster);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-8">
      {/* Sticky Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-4">
          <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Attendance Register
          </h1>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />

            <button
              type="button"
              onClick={handleSaveSheet}
              className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 min-h-[40px] text-xs sm:text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
                hasUnsavedChanges
                  ? 'bg-emerald-700 hover:bg-emerald-800 border-emerald-700 text-white'
                  : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800'
              }`}
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">
                {hasUnsavedChanges ? 'Save Sheet' : 'Saved'}
              </span>
              <span className="sm:hidden">
                {hasUnsavedChanges ? 'Save' : 'Saved'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 min-h-[40px] text-xs sm:text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
            >
              <FileDown className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Download PDF</span>
              <span className="sm:hidden">PDF</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-5">
        {/* Save Confirmation Banner */}
        {saveToast && (
          <div
            role="status"
            className="flex items-center justify-between gap-3 px-4 py-3 text-xs sm:text-sm font-medium text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-xl"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Check className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span className="truncate">{saveToast}</span>
            </div>
            <button
              type="button"
              onClick={() => setActiveMode('saved')}
              className="text-xs font-semibold text-emerald-800 hover:text-emerald-950 underline underline-offset-2 whitespace-nowrap shrink-0"
            >
              View Saved Sheets
            </button>
          </div>
        )}

        {/* 1. Class & Session Setup */}
        <ClassSetupPanel
          session={session}
          mappedRosterCount={mappedRosterCount}
          onUpdateSession={handleUpdateSession}
          onOpenRoster={() => setActiveMode('names')}
        />

        {/* Live Counter Strip */}
        <section
          aria-label="Live attendance counts"
          className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 overflow-hidden"
        >
          <div className="px-4 sm:px-6 py-3.5">
            <p className="text-xs font-medium text-slate-500">Total Strength</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
              {session.maxStudents}
            </p>
          </div>

          <div className="px-4 sm:px-6 py-3.5 border-l border-slate-200 sm:border-l-0">
            <p className="text-xs font-medium text-emerald-700 flex items-center gap-1">
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              Present
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700">
              {totalPresent}
            </p>
          </div>

          <div className="px-4 sm:px-6 py-3.5">
            <p className="text-xs font-medium text-red-700 flex items-center gap-1">
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              Absent
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-red-700">
              {totalAbsent}
            </p>
          </div>

          <div className="px-4 sm:px-6 py-3.5 border-l border-slate-200 sm:border-l-0">
            <p className="text-xs font-medium text-slate-500">Attendance</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
              {attendancePct}%
            </p>
          </div>
        </section>

        {/* 2. Three Synced Attendance Marking Modes */}
        <section
          aria-label="Mark attendance workspace"
          className="bg-white border border-slate-200 rounded-xl overflow-hidden"
        >
          {/* Mode Switcher + New Sheet Control */}
          <div className="px-4 sm:px-6 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Attendance workspace tabs"
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5 p-1 bg-slate-200/70 rounded-xl w-full xl:max-w-4xl"
            >
              {INPUT_MODES.map((mode) => {
                const Icon = mode.icon;
                const active = activeMode === mode.id;
                const isSavedTab = mode.id === 'saved';
                return (
                  <button
                    key={mode.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveMode(mode.id)}
                    className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 min-h-[40px] text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="hidden lg:inline">{mode.label}</span>
                    <span className="lg:hidden">{mode.mobileLabel}</span>
                    {isSavedTab && (
                      <span className="font-mono tabular-nums text-xs text-slate-500">
                        ({savedSheets.length})
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleStartNewSheet}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <FilePlus2 className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                <span>New Sheet</span>
              </button>
            </div>
          </div>

          {/* Active Panel */}
          {activeMode === 'register' && (
            <RegisterPanel
              maxStudents={session.maxStudents}
              presentSet={presentSet}
              roster={currentRoster}
              onToggleRoll={handleToggleRoll}
              onSetRollStatus={handleSetRollStatus}
              onMarkAllPresent={handleMarkAllPresent}
              onMarkAllAbsent={handleMarkAllAbsent}
              onUpdateName={handleUpdateStudentName}
            />
          )}

          {activeMode === 'quick' && (
            <QuickEntryPanel
              maxStudents={session.maxStudents}
              roster={currentRoster}
              onMarkRolls={handleMarkRolls}
            />
          )}

          {activeMode === 'ocr' && (
            <PhotoOcrPanel
              maxStudents={session.maxStudents}
              roster={currentRoster}
              onConfirmPresent={(rolls) => handleMarkRolls(rolls, true)}
            />
          )}

          {activeMode === 'names' && (
            <StudentNamesPanel
              course={session.course}
              section={session.section}
              maxStudents={session.maxStudents}
              roster={currentRoster}
              onUpdateName={handleUpdateStudentName}
              onReplaceRoster={handleSaveRoster}
            />
          )}

          {activeMode === 'report' && (
            <StudentReportPanel
              currentSession={session}
              savedSheets={savedSheets}
              activeSheetId={activeSheetId}
              rosters={rosters}
            />
          )}

          {activeMode === 'saved' && (
            <SavedSheetsPanel
              sheets={savedSheets}
              activeSheetId={activeSheetId}
              onLoadSheet={handleLoadSavedSheet}
              onDownloadPdf={(sheet) =>
                downloadAttendancePdf(sheet, sheet.rosterSnapshot)
              }
              onDeleteSheet={handleDeleteSavedSheet}
              onStartNewSheet={handleStartNewSheet}
            />
          )}

          {/* Sheet Footer Save Bar */}
          <div className="px-4 sm:px-6 py-4 border-t border-slate-200 bg-slate-50/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-slate-600 tabular-nums">
              {hasUnsavedChanges ? (
                <span className="font-medium text-amber-800">
                  Unsaved updates · Click Save Sheet to store this attendance
                  record
                </span>
              ) : lastSavedAt ? (
                <span className="font-medium text-emerald-700">
                  Sheet saved at {formatSavedTimestamp(lastSavedAt)}
                </span>
              ) : (
                <span>
                  Update attendance above, then save this sheet to your Saved
                  Sheets list.
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleSaveSheet}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                {activeSheetId ? 'Save Changes' : 'Save Sheet'}
              </button>

              <button
                type="button"
                onClick={handleDownloadPdf}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] text-sm font-medium text-slate-800 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
              >
                <FileDown className="w-4 h-4" aria-hidden="true" />
                Download PDF
              </button>
            </div>
          </div>
        </section>
      </main>
      <OfflineIndicator />
    </div>
  );
}

