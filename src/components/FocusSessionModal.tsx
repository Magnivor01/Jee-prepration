import { useEffect, useState } from 'react';
import { CheckCircle2, Pause, Play, RotateCcw, X } from 'lucide-react';
import { ChapterStatus, RankedChapter, StudyHours } from '../types/jee';

interface FocusSessionModalProps {
  chapter: RankedChapter | null;
  plannedHours: StudyHours;
  onClose: () => void;
  onCompleteStatus: (id: string, status: ChapterStatus) => void;
  onTogglePyq: (id: string) => void;
  onShowToast: (msg: string) => void;
}

export function FocusSessionModal({
  chapter,
  plannedHours,
  onClose,
  onCompleteStatus,
  onTogglePyq,
  onShowToast,
}: FocusSessionModalProps) {
  const defaultMinutes = plannedHours === 1 ? 25 : plannedHours === 2 ? 45 : 60;
  const [secondsLeft, setSecondsLeft] = useState(defaultMinutes * 60);
  const [running, setRunning] = useState(true);

  useEffect(() => {
    setSecondsLeft((plannedHours === 1 ? 25 : plannedHours === 2 ? 45 : 60) * 60);
    setRunning(true);
  }, [chapter?.id, plannedHours]);

  useEffect(() => {
    if (!chapter || !running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [chapter, running]);

  if (!chapter) return null;

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="focus-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-surface-lowest rounded-2xl p-5 shadow-xl border border-outline-variant/40 flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-[12px] font-semibold text-primary">
              Active Focus Session · {chapter.subject}
            </span>
            <h3 id="focus-modal-title" className="text-[18px] font-bold text-on-surface truncate">
              {chapter.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close focus timer"
            className="w-10 h-10 rounded-lg bg-surface-low flex items-center justify-center text-on-surface-variant"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bg-surface-low rounded-2xl p-6 flex flex-col items-center gap-3">
          <span className="font-mono text-[44px] font-bold tracking-tight text-on-surface tabular-nums leading-none">
            {mins}:{secs}
          </span>
          <span className="text-[12px] text-on-surface-variant">
            {chapter.topics[0]}
          </span>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-primary text-on-primary text-[13px] font-semibold flex items-center gap-1.5"
            >
              {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{running ? 'Pause' : 'Resume'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSecondsLeft(defaultMinutes * 60);
                setRunning(false);
              }}
              className="min-h-[40px] px-3 py-2 rounded-lg bg-surface-container text-on-surface text-[13px] font-semibold flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              const nextStatus: ChapterStatus =
                chapter.status === 'Theory Done' ? 'Mastered' : 'Theory Done';
              onCompleteStatus(chapter.id, nextStatus);
              onShowToast(`${chapter.name} marked ${nextStatus}`);
              onClose();
            }}
            className="min-h-[42px] px-3 py-2 rounded-lg bg-secondary-container text-on-secondary-container text-[12px] font-semibold flex items-center justify-center gap-1.5"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {chapter.status === 'Theory Done' ? 'Mark Mastered' : 'Mark Theory Done'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!chapter.pyqsDone) {
                onTogglePyq(chapter.id);
              }
              onShowToast(`PYQs logged for ${chapter.name}`);
              onClose();
            }}
            className="min-h-[42px] px-3 py-2 rounded-lg bg-primary-fixed text-on-primary-fixed-variant text-[12px] font-semibold"
          >
            Mark PYQs Solved
          </button>
        </div>
      </div>
    </div>
  );
}
