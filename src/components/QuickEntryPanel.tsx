import { useMemo, useState } from 'react';
import { AlertCircle, Check, Eraser, X } from 'lucide-react';
import { parseQuickEntry } from '../utils/quickParser';

interface QuickEntryPanelProps {
  maxStudents: number;
  roster: Record<number, string>;
  onMarkRolls: (rollNos: number[], present: boolean) => void;
}

export function QuickEntryPanel({
  maxStudents,
  roster,
  onMarkRolls,
}: QuickEntryPanelProps) {
  const [inputText, setInputText] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const parsed = useMemo(
    () => parseQuickEntry(inputText, maxStudents, roster),
    [inputText, maxStudents, roster]
  );

  const handleApply = (present: boolean) => {
    if (parsed.matches.length === 0) return;
    const rolls = parsed.matches.map((m) => m.rollNo);
    onMarkRolls(rolls, present);
    setFeedback(
      `Marked ${rolls.length} student${rolls.length === 1 ? '' : 's'} ${
        present ? 'Present' : 'Absent'
      } in the register.`
    );
    setInputText('');
  };

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <div>
        <label
          htmlFor="quick-entry-textarea"
          className="block text-sm font-semibold text-slate-900"
        >
          Type or Paste Roll Numbers / Student Names
        </label>
        <p className="mt-1 text-xs text-slate-500">
          Supports comma or newline lists, ranges like{' '}
          <span className="font-mono text-slate-700">1, 5, 12-15</span>, and
          student names from your section roster (Roll 1 to {maxStudents}).
        </p>

        <textarea
          id="quick-entry-textarea"
          rows={5}
          value={inputText}
          onChange={(e) => {
            setInputText(e.target.value);
            if (feedback) setFeedback(null);
          }}
          placeholder={`Example:\n1, 5, 12-15, 22\nAarav Sharma`}
          className="mt-3 w-full p-3.5 text-sm font-mono bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400 resize-y"
        />
      </div>

      {/* Live Parsed Preview */}
      {inputText.trim() !== '' && (
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800 tabular-nums">
              Detected {parsed.matches.length} valid student
              {parsed.matches.length === 1 ? '' : 's'}
            </span>
            {(parsed.outOfRange.length > 0 || parsed.unmatched.length > 0) && (
              <span className="text-xs text-amber-700 font-medium">
                {parsed.outOfRange.length + parsed.unmatched.length} ignored
              </span>
            )}
          </div>

          {parsed.matches.length > 0 && (
            <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
              {parsed.matches.map((item) => (
                <span
                  key={item.rollNo}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs bg-white border border-slate-200 rounded-md text-slate-800 tabular-nums"
                >
                  <span className="font-mono font-semibold text-slate-900">
                    #{item.rollNo}
                  </span>
                  {item.studentName ? (
                    <span className="text-slate-600">{item.studentName}</span>
                  ) : null}
                </span>
              ))}
            </div>
          )}

          {parsed.outOfRange.length > 0 && (
            <p className="flex items-start gap-1.5 text-xs text-amber-800">
              <AlertCircle
                className="w-3.5 h-3.5 mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <span>
                Out of range (1–{maxStudents}):{' '}
                <span className="font-mono">{parsed.outOfRange.join(', ')}</span>
              </span>
            </p>
          )}

          {parsed.unmatched.length > 0 && (
            <p className="flex items-start gap-1.5 text-xs text-amber-800">
              <AlertCircle
                className="w-3.5 h-3.5 mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <span>
                Could not match to roll no or roster name:{' '}
                <span className="font-medium">
                  {parsed.unmatched.join(', ')}
                </span>
              </span>
            </p>
          )}
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="flex items-center gap-2 px-4 py-3 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl"
        >
          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          disabled={parsed.matches.length === 0}
          onClick={() => handleApply(true)}
          className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 min-h-[44px] text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2"
        >
          <Check className="w-4 h-4" aria-hidden="true" />
          Mark Present
          {parsed.matches.length > 0 ? ` (${parsed.matches.length})` : ''}
        </button>

        <button
          type="button"
          disabled={parsed.matches.length === 0}
          onClick={() => handleApply(false)}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] text-sm font-medium text-red-800 bg-red-50 hover:bg-red-100 border border-red-200 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700"
        >
          <X className="w-4 h-4" aria-hidden="true" />
          Mark Absent
          {parsed.matches.length > 0 ? ` (${parsed.matches.length})` : ''}
        </button>

        {inputText && (
          <button
            type="button"
            onClick={() => {
              setInputText('');
              setFeedback(null);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
          >
            <Eraser className="w-4 h-4" aria-hidden="true" />
            Clear
          </button>
        )}
      </div>
    </div>
  );
}
