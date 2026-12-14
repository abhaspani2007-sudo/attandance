import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Clock, Users } from 'lucide-react';
import { ClassSession } from '../types/attendance';
import {
  COURSE_PRESETS,
  formatReadableDate,
  formatReadableTime,
  getCurrentDateIso,
  getCurrentTime24,
  SECTION_PRESETS,
  SUBJECT_PRESETS,
} from '../utils/storage';

interface ClassSetupPanelProps {
  session: ClassSession;
  mappedRosterCount: number;
  onUpdateSession: (patch: Partial<ClassSession>) => void;
  onOpenRoster: () => void;
}

export function ClassSetupPanel({
  session,
  mappedRosterCount,
  onUpdateSession,
  onOpenRoster,
}: ClassSetupPanelProps) {
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const [strengthInput, setStrengthInput] = useState(String(session.maxStudents));

  useEffect(() => {
    setStrengthInput(String(session.maxStudents));
  }, [session.maxStudents]);

  const commitStrength = (rawValue: string) => {
    const parsed = Number.parseInt(rawValue, 10);
    if (!Number.isFinite(parsed) || Number.isNaN(parsed)) {
      setStrengthInput(String(session.maxStudents));
      return;
    }
    const clamped = Math.min(300, Math.max(1, parsed));
    setStrengthInput(String(clamped));
    if (clamped !== session.maxStudents) {
      onUpdateSession({
        maxStudents: clamped,
        presentRollNos: session.presentRollNos.filter((n) => n <= clamped),
      });
    }
  };

  const handleStrengthChange = (value: string) => {
    setStrengthInput(value);
    const parsed = Number.parseInt(value, 10);
    if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 300) {
      onUpdateSession({
        maxStudents: parsed,
        presentRollNos: session.presentRollNos.filter((n) => n <= parsed),
      });
    }
  };

  return (
    <section
      aria-label="Class and session setup"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      {/* Header row — always visible, acts as mobile collapse toggle */}
      <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setMobileExpanded((prev) => !prev)}
          aria-expanded={mobileExpanded}
          className="md:pointer-events-none flex-1 min-w-0 text-left flex items-center justify-between gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 rounded"
        >
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900">
              Class &amp; Session Setup
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 truncate tabular-nums">
              {session.course || 'Course'} · {session.section} ·{' '}
              {session.subject || 'Subject'} · {formatReadableDate(session.date)}{' '}
              {formatReadableTime(session.time)} · Max {session.maxStudents}
            </p>
          </div>
          <span className="md:hidden p-1.5 text-slate-500 shrink-0" aria-hidden="true">
            {mobileExpanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenRoster}
          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
        >
          <Users className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
          <span>Add Names</span>
          <span className="font-mono tabular-nums text-slate-500">
            ({mappedRosterCount}/{session.maxStudents})
          </span>
        </button>
      </div>

      {/* Form fields */}
      <div
        className={`${
          mobileExpanded ? 'block' : 'hidden'
        } md:block p-4 sm:p-6`}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3.5">
          {/* Course */}
          <div>
            <label
              htmlFor="setup-course"
              className="block text-xs font-medium text-slate-600 mb-1.5"
            >
              Course
            </label>
            <input
              id="setup-course"
              type="text"
              list="course-presets"
              value={session.course ?? ''}
              onChange={(e) => onUpdateSession({ course: e.target.value })}
              placeholder="e.g. MBA, B.Com"
              className="w-full h-11 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
            />
            <datalist id="course-presets">
              {COURSE_PRESETS.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>

          {/* Section */}
          <div>
            <label
              htmlFor="setup-section"
              className="block text-xs font-medium text-slate-600 mb-1.5"
            >
              Section
            </label>
            <select
              id="setup-section"
              value={session.section ?? 'Section A'}
              onChange={(e) => onUpdateSession({ section: e.target.value })}
              className="w-full h-11 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
            >
              {SECTION_PRESETS.map((sec) => (
                <option key={sec} value={sec}>
                  {sec}
                </option>
              ))}
              <option value="Section E">Section E</option>
              <option value="Section F">Section F</option>
            </select>
          </div>

          {/* Subject */}
          <div className="sm:col-span-2 lg:col-span-1">
            <label
              htmlFor="setup-subject"
              className="block text-xs font-medium text-slate-600 mb-1.5"
            >
              Subject
            </label>
            <input
              id="setup-subject"
              type="text"
              list="subject-presets"
              value={session.subject ?? ''}
              onChange={(e) => onUpdateSession({ subject: e.target.value })}
              placeholder="Subject name"
              className="w-full h-11 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
            />
            <datalist id="subject-presets">
              {SUBJECT_PRESETS.map((subj) => (
                <option key={subj} value={subj} />
              ))}
            </datalist>
          </div>

          {/* Date */}
          <div>
            <label
              htmlFor="setup-date"
              className="block text-xs font-medium text-slate-600 mb-1.5"
            >
              Date
            </label>
            <input
              id="setup-date"
              type="date"
              value={session.date ?? ''}
              onChange={(e) => onUpdateSession({ date: e.target.value })}
              className="w-full h-11 px-3 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
            />
          </div>

          {/* Time */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="setup-time"
                className="block text-xs font-medium text-slate-600"
              >
                Time
              </label>
              <button
                type="button"
                onClick={() =>
                  onUpdateSession({
                    date: getCurrentDateIso(),
                    time: getCurrentTime24(),
                  })
                }
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-900 transition-colors"
                title="Set to current date and time"
              >
                <Clock className="w-3 h-3" aria-hidden="true" />
                Now
              </button>
            </div>
            <input
              id="setup-time"
              type="time"
              value={session.time ?? ''}
              onChange={(e) => onUpdateSession({ time: e.target.value })}
              className="w-full h-11 px-3 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
            />
          </div>

          {/* Max Number of Students */}
          <div>
            <label
              htmlFor="setup-max-students"
              className="block text-xs font-medium text-slate-600 mb-1.5"
            >
              Max Students
            </label>
            <input
              id="setup-max-students"
              type="number"
              inputMode="numeric"
              min={1}
              max={300}
              value={strengthInput ?? ''}
              onChange={(e) => handleStrengthChange(e.target.value)}
              onBlur={(e) => commitStrength(e.target.value)}
              className="w-full h-11 px-3 text-sm font-mono tabular-nums font-medium bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
