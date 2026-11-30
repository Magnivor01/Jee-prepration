import { ArrowUpRight, X } from 'lucide-react';
import { Chapter, ChapterStatus, RankedChapter } from '../types/jee';

interface ChapterDetailModalProps {
  chapter: RankedChapter | null;
  allChapters: Chapter[];
  onClose: () => void;
  onUpdateStatus: (id: string, status: ChapterStatus) => void;
  onTogglePyq: (id: string) => void;
  onOpenInLookup: (id: string) => void;
}

export function ChapterDetailModal({
  chapter,
  allChapters,
  onClose,
  onUpdateStatus,
  onTogglePyq,
  onOpenInLookup,
}: ChapterDetailModalProps) {
  if (!chapter) return null;

  const chapterMap = new Map(allChapters.map((c) => [c.id, c]));
  const statuses: ChapterStatus[] = ['Not Started', 'Theory Done', 'Mastered'];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-surface-lowest rounded-2xl p-5 shadow-xl border border-outline-variant/40 flex flex-col gap-4 max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center gap-2 text-[12px] font-medium text-on-surface-variant">
              <span className="text-primary font-semibold">{chapter.subject}</span>
              <span aria-hidden="true">·</span>
              <span>{chapter.classLevel}</span>
            </div>
            <h3
              id="detail-modal-title"
              className="text-[18px] font-bold text-on-surface leading-snug"
            >
              {chapter.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chapter details"
            className="w-10 h-10 rounded-lg bg-surface-low flex items-center justify-center text-on-surface-variant hover:text-on-surface shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Key metrics */}
        <div className="grid grid-cols-3 gap-2.5 bg-surface-low rounded-xl p-3">
          <div className="flex flex-col">
            <span className="text-[11px] font-medium text-on-surface-variant">Priority</span>
            <span className="font-mono text-[16px] font-semibold text-primary tabular-nums">
              {chapter.priorityScore}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-[11px] font-medium text-on-surface-variant">Est. Effort</span>
            <span className="font-mono text-[16px] font-semibold text-on-surface tabular-nums">
              {chapter.effortHours} hrs
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-[11px] font-medium text-on-surface-variant">NCERT</span>
            <span className="font-mono text-[15px] font-semibold text-on-surface">
              {chapter.ncert}
            </span>
          </div>
        </div>

        {/* Status selector */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[12px] font-semibold text-on-surface-variant">
            Syllabus Status
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {statuses.map((st) => {
              const active = chapter.status === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => onUpdateStatus(chapter.id, st)}
                  className={`min-h-[40px] px-2 py-2 rounded-lg text-[12px] font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {st}
                </button>
              );
            })}
          </div>
        </div>

        {/* PYQ toggle */}
        <div className="flex items-center justify-between bg-surface-low rounded-xl p-3">
          <div className="flex flex-col">
            <span className="text-[13px] font-semibold text-on-surface">PYQs Solved</span>
            <span className="text-[12px] text-on-surface-variant">
              Last 5 years JEE Main
            </span>
          </div>
          <button
            type="button"
            onClick={() => onTogglePyq(chapter.id)}
            className={`min-h-[38px] px-4 py-1.5 rounded-lg text-[12px] font-semibold transition-colors ${
              chapter.pyqsDone
                ? 'bg-secondary-container text-on-secondary-container'
                : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {chapter.pyqsDone ? 'Solved' : 'Pending'}
          </button>
        </div>

        {/* Prerequisites */}
        <div className="flex flex-col gap-1">
          <span className="text-[12px] font-semibold text-on-surface-variant">
            Prerequisites
          </span>
          {chapter.prerequisites.length === 0 ? (
            <p className="text-[13px] text-on-surface-variant">
              No prerequisites required.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {chapter.prerequisites.map((pid) => {
                const p = chapterMap.get(pid);
                if (!p) return null;
                return (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenInLookup(pid);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-surface-low text-on-surface text-[12px] font-medium hover:bg-primary-fixed hover:text-on-primary-fixed-variant transition-colors"
                  >
                    {p.name} ({p.status})
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenInLookup(chapter.id);
          }}
          className="w-full min-h-[44px] rounded-xl bg-primary-fixed text-on-primary-fixed-variant text-[13px] font-semibold flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity"
        >
          <span>Open Formulas & Readiness Advisor</span>
          <ArrowUpRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
