import { useState } from 'react';
import {
  ArrowRight,
  Bug,
  CheckCircle2,
  ChevronRight,
  Clock,
  ListOrdered,
  MessageSquare,
  Play,
  SlidersHorizontal,
} from 'lucide-react';
import {
  Chapter,
  ChapterStatus,
  ExamMode,
  RankedChapter,
  StudyHours,
} from '../types/jee';
import { getPriorityReasons } from '../utils/priorityEngine';

interface AutopilotViewProps {
  mode: ExamMode;
  hours: StudyHours;
  rankedChapters: RankedChapter[];
  allChapters: Chapter[];
  onSetMode: (mode: ExamMode) => void;
  onSetHours: (hours: StudyHours) => void;
  onUpdateStatus: (id: string, status: ChapterStatus) => void;
  onLogMistake: (id: string) => void;
  onOpenDetail: (id: string) => void;
  onStartFocus: (chapter: RankedChapter) => void;
  onAskDoubt: (chapterId: string) => void;
  onShowToast: (msg: string) => void;
}

const MODE_OPTIONS: Array<{ id: ExamMode; label: string }> = [
  { id: 'full', label: 'Full Prep 6+ Months' },
  { id: 'sprint', label: 'Revision Sprint 2–3 Months' },
  { id: 'crash', label: 'Final 30-Day Crash' },
];

const HOUR_OPTIONS: StudyHours[] = [1, 2, 4];

export function AutopilotView({
  mode,
  hours,
  rankedChapters,
  allChapters,
  onSetMode,
  onSetHours,
  onUpdateStatus,
  onLogMistake,
  onOpenDetail,
  onStartFocus,
  onAskDoubt,
  onShowToast,
}: AutopilotViewProps) {
  const [mistakePromptOpen, setMistakePromptOpen] = useState(false);

  const hero = rankedChapters[0];
  const queue = rankedChapters.slice(1, 6);

  if (!hero) return null;

  const reasons = getPriorityReasons(hero, allChapters);
  const expectedQs = (hero.weightage / 3).toFixed(1);
  const nextStatus: ChapterStatus =
    hero.status === 'Theory Done' ? 'Mastered' : 'Theory Done';

  return (
    <div className="flex flex-col gap-5">
      {/* Top Controls: Exam Mode & Time Filter */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 text-on-surface-variant">
            <SlidersHorizontal className="w-4 h-4 text-primary" />
            <span className="text-[12px] font-semibold tracking-wide">Exam Mode</span>
          </div>
          <span className="text-[12px] font-semibold text-on-secondary-container bg-secondary-container px-2.5 py-1 rounded-lg">
            Priority Engine Active
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          {/* Exam Mode Selector */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {MODE_OPTIONS.map((opt) => {
              const active = mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSetMode(opt.id)}
                  className={`min-h-[40px] shrink-0 px-3.5 py-2 rounded-xl text-[12px] font-semibold transition-all whitespace-nowrap ${
                    active
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'bg-surface-low text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Today's Study Plan Time Filter */}
          <div className="flex items-center justify-between gap-3 bg-surface-low rounded-xl px-3 py-2 shrink-0">
            <div className="flex items-center gap-1.5 text-on-surface">
              <Clock className="w-4 h-4 text-on-surface-variant" />
              <span className="text-[12px] font-semibold whitespace-nowrap">
                Today&apos;s Plan
              </span>
            </div>
            <div className="flex items-center gap-1">
              {HOUR_OPTIONS.map((h) => {
                const active = hours === h;
                return (
                  <button
                    key={h}
                    type="button"
                    onClick={() => onSetHours(h)}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg font-mono text-[12px] font-medium transition-all whitespace-nowrap tabular-nums ${
                      active
                        ? 'bg-primary text-on-primary shadow-sm'
                        : 'bg-surface-lowest text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {h} {h === 1 ? 'hr' : 'hrs'}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Split on Desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* #1 Recommended Next Hero Card */}
        <section
          aria-labelledby="hero-chapter-title"
          className="lg:col-span-7 relative rounded-2xl bg-surface-lowest p-5 shadow-sm border border-outline-variant/40 overflow-hidden"
        >
          <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-secondary/5 pointer-events-none" />
          <div className="relative flex flex-col gap-4">
            {/* Top Header Row */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1.5 min-w-0">
                <div className="flex items-center gap-2 text-[12px] font-medium text-on-surface-variant flex-wrap">
                  <span className="font-semibold text-primary">#1 Recommended Next</span>
                  <span aria-hidden="true">·</span>
                  <span>{hero.subject}</span>
                  <span aria-hidden="true">·</span>
                  <span>{hero.classLevel}</span>
                </div>
                <h1
                  id="hero-chapter-title"
                  className="text-[22px] sm:text-[26px] font-bold text-on-surface tracking-tight leading-tight text-balance"
                >
                  {hero.name}
                </h1>
              </div>

              <div className="flex flex-col items-center justify-center bg-primary text-on-primary rounded-xl px-3.5 py-2 shrink-0 shadow-sm">
                <span className="font-mono text-[24px] font-bold leading-none tabular-nums">
                  {hero.priorityScore}
                </span>
                <span className="text-[10px] font-semibold tracking-wider uppercase opacity-90 mt-1">
                  Priority
                </span>
              </div>
            </div>

            {/* Key Metrics Strip */}
            <div className="grid grid-cols-3 gap-2.5 bg-surface-low rounded-xl p-3">
              <div className="flex flex-col">
                <span className="text-[11px] font-medium text-on-surface-variant">
                  Expected / Shift
                </span>
                <span className="font-mono text-[14px] font-semibold text-on-surface tabular-nums mt-0.5">
                  {expectedQs} Qs
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-[11px] font-medium text-on-surface-variant">
                  Weightage
                </span>
                <span className="font-mono text-[14px] font-semibold text-on-surface tabular-nums mt-0.5">
                  {hero.weightage}%
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-[11px] font-medium text-on-surface-variant">
                  ROI &amp; Status
                </span>
                <span className="font-mono text-[14px] font-semibold text-secondary mt-0.5 truncate">
                  {hero.roiValue >= 1.7 ? 'High ROI' : 'Med ROI'}
                </span>
              </div>
            </div>

            {/* Bulleted Reasons */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-on-surface-variant">
                Why Autopilot Picked This
              </span>
              <ul className="flex flex-col gap-1.5 text-[13px] text-on-surface">
                {reasons.map((reason, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <ArrowRight className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Quick Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onStartFocus(hero)}
                className="flex-1 min-w-[120px] min-h-[44px] bg-primary text-on-primary rounded-xl px-4 py-2.5 text-[14px] font-semibold flex items-center justify-center gap-1.5 shadow-sm hover:opacity-95 active:scale-[0.98] transition-all whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Start</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onUpdateStatus(hero.id, nextStatus);
                  onShowToast(`${hero.name} marked ${nextStatus}`);
                }}
                className="flex-1 min-w-[155px] min-h-[44px] bg-secondary-container text-on-secondary-container rounded-xl px-4 py-2.5 text-[14px] font-semibold flex items-center justify-center gap-1.5 hover:opacity-95 active:scale-[0.98] transition-all whitespace-nowrap"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {hero.status === 'Theory Done' ? 'Mark Mastered' : 'Mark Theory Done'}
                </span>
              </button>

              <div className="w-full grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onLogMistake(hero.id);
                    setMistakePromptOpen(true);
                    window.setTimeout(() => setMistakePromptOpen(false), 1800);
                    onShowToast(`Logged mock mistake for ${hero.name}`);
                  }}
                  className="min-h-[42px] bg-surface-container text-on-surface rounded-xl px-3 py-2 text-[13px] font-semibold flex items-center justify-center gap-1.5 hover:bg-surface-high active:scale-[0.98] transition-all whitespace-nowrap"
                >
                  <Bug className="w-4 h-4 text-error shrink-0" />
                  <span className="truncate">
                    Log Mistake{hero.mistakes > 0 ? ` (${hero.mistakes})` : ''}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onAskDoubt(hero.id)}
                  className="min-h-[42px] bg-primary-fixed text-on-primary-fixed-variant rounded-xl px-3 py-2 text-[13px] font-semibold flex items-center justify-center gap-1.5 hover:opacity-90 active:scale-[0.98] transition-all whitespace-nowrap"
                >
                  <MessageSquare className="w-4 h-4 shrink-0" />
                  <span>Ask Doubt</span>
                </button>
              </div>

              {mistakePromptOpen && (
                <p className="w-full text-center text-[12px] font-medium text-tertiary">
                  Priority boosted — view details in the Revision tab.
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Next 5 Queue */}
        <section className="lg:col-span-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ListOrdered className="w-[18px] h-[18px] text-primary" />
              <h2 className="text-[17px] font-bold text-on-surface">Next 5 Queue</h2>
            </div>
            <span className="text-[12px] font-medium text-on-surface-variant">
              Fits {hours} {hours === 1 ? 'hr' : 'hrs'} plan
            </span>
          </div>

          <div className="flex flex-col gap-2.5">
            {queue.map((ch, idx) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => onOpenDetail(ch.id)}
                className="w-full text-left bg-surface-lowest rounded-xl p-3.5 shadow-sm border border-outline-variant/40 flex items-center justify-between gap-3 hover:border-primary/40 active:scale-[0.99] transition-all min-h-[68px]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-[13px] font-semibold text-on-surface-variant w-6 shrink-0 tabular-nums">
                    #{idx + 2}
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="text-[14px] font-semibold text-on-surface truncate">
                      {ch.name}
                    </span>
                    <div className="flex items-center gap-1.5 text-[12px] text-on-surface-variant mt-0.5 truncate">
                      <span>{ch.subject}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-secondary">
                        {ch.roiValue >= 1.7 ? 'High ROI' : 'Std ROI'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{ch.status}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-mono text-[13px] font-semibold bg-primary-fixed text-on-primary-fixed-variant px-2.5 py-1 rounded-lg tabular-nums">
                    {ch.priorityScore}
                  </span>
                  <ChevronRight className="w-4 h-4 text-on-surface-variant" />
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
