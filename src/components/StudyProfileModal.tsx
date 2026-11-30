import { Award, CheckCircle2, CloudUpload, Flame, X } from 'lucide-react';
import { ExamMode, SyllabusMetrics, TabId } from '../types/jee';

interface StudyProfileModalProps {
  open: boolean;
  mode: ExamMode;
  metrics: SyllabusMetrics;
  totalRevisions: number;
  overdueCount: number;
  studyStreak: number;
  revisedToday: boolean;
  onClose: () => void;
  onOpenSync: () => void;
  onNavigateTab: (tab: TabId) => void;
}

const MODE_LABELS: Record<ExamMode, string> = {
  full: 'Full Prep (6+ Months)',
  sprint: 'Revision Sprint (2–3 Months)',
  crash: 'Final 30-Day Crash',
};

export function StudyProfileModal({
  open,
  mode,
  metrics,
  totalRevisions,
  overdueCount,
  studyStreak,
  revisedToday,
  onClose,
  onOpenSync,
  onNavigateTab,
}: StudyProfileModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-surface-lowest rounded-2xl p-5 shadow-xl border border-outline-variant/40 flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-primary">
              Candidate Readiness
            </span>
            <h3 id="profile-modal-title" className="text-[18px] font-bold text-on-surface">
              JEE Main Study Profile
            </h3>
            <span className="text-[12px] text-on-surface-variant mt-0.5">
              {MODE_LABELS[mode]}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile summary"
            className="w-10 h-10 rounded-lg bg-surface-low flex items-center justify-center text-on-surface-variant hover:text-on-surface"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Study Streak Banner */}
        <div className="bg-tertiary-fixed text-on-tertiary-fixed rounded-xl p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-surface-lowest/80 flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5 text-tertiary fill-current" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-[13px] font-bold leading-tight">
                {studyStreak} {studyStreak === 1 ? 'Day' : 'Days'} Study Streak
              </span>
              <span className="text-[11px] text-on-tertiary-fixed-variant mt-0.5">
                {revisedToday
                  ? 'Active revision logged today'
                  : 'Revise a chapter today to extend streak'}
              </span>
            </div>
          </div>
          <span className="font-mono text-[22px] font-bold tabular-nums shrink-0">
            {studyStreak}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="bg-surface-low rounded-xl p-3 flex flex-col gap-0.5">
            <span className="text-[11px] text-on-surface-variant">Projected Score</span>
            <span className="font-mono text-[20px] font-bold text-primary tabular-nums">
              {metrics.estimatedMarks} / 300
            </span>
          </div>
          <div className="bg-surface-low rounded-xl p-3 flex flex-col gap-0.5">
            <span className="text-[11px] text-on-surface-variant">Syllabus Done</span>
            <span className="font-mono text-[20px] font-bold text-on-surface tabular-nums">
              {metrics.completionPct}%
            </span>
          </div>
          <div className="bg-surface-low rounded-xl p-3 flex flex-col gap-0.5">
            <span className="text-[11px] text-on-surface-variant flex items-center gap-1">
              <Award className="w-3.5 h-3.5 text-secondary" />
              Revisions Logged
            </span>
            <span className="font-mono text-[18px] font-bold text-on-surface tabular-nums">
              {totalRevisions}
            </span>
          </div>
          <div className="bg-surface-low rounded-xl p-3 flex flex-col gap-0.5">
            <span className="text-[11px] text-on-surface-variant flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-tertiary" />
              Overdue Chapters
            </span>
            <span className="font-mono text-[18px] font-bold text-on-surface tabular-nums">
              {overdueCount}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigateTab('revision');
            }}
            className="min-h-[42px] w-full rounded-xl bg-primary-fixed text-on-primary-fixed-variant text-[13px] font-semibold flex items-center justify-center gap-1.5"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Open Revision Radar</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSync();
            }}
            className="min-h-[42px] w-full rounded-xl bg-surface-container text-on-surface text-[13px] font-semibold flex items-center justify-center gap-1.5"
          >
            <CloudUpload className="w-4 h-4" />
            <span>Cloud Sync &amp; JSON Backup</span>
          </button>
        </div>
      </div>
    </div>
  );
}
