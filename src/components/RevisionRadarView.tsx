import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Plus,
  RotateCcw,
  ShieldCheck,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import { RankedChapter, Subject } from '../types/jee';
import { formatDaysAgo } from '../utils/priorityEngine';

interface RevisionRadarViewProps {
  rankedChapters: RankedChapter[];
  totalRevisions: number;
  onMarkRevisedToday: (id: string) => void;
  onLogMistake: (id: string, note: string) => void;
  onResolveMistake: (id: string) => void;
  onOpenInLookup: (id: string) => void;
  onShowToast: (msg: string) => void;
}

const SUBJECT_FILTERS: Array<'All' | Subject> = [
  'All',
  'Physics',
  'Chemistry',
  'Mathematics',
];

export function RevisionRadarView({
  rankedChapters,
  totalRevisions,
  onMarkRevisedToday,
  onLogMistake,
  onResolveMistake,
  onOpenInLookup,
  onShowToast,
}: RevisionRadarViewProps) {
  const [subjectFilter, setSubjectFilter] = useState<'All' | Subject>('All');
  const [formOpen, setFormOpen] = useState(false);
  const [mistakeChapterId, setMistakeChapterId] = useState(rankedChapters[0]?.id ?? '');
  const [mistakeNote, setMistakeNote] = useState('');

  const overdueChapters = useMemo(
    () =>
      rankedChapters.filter(
        (c) =>
          c.status === 'Mastered' &&
          c.daysSinceRevision !== null &&
          c.daysSinceRevision >= 14
      ),
    [rankedChapters]
  );

  const boostedChapters = useMemo(
    () => rankedChapters.filter((c) => c.mistakes > 0),
    [rankedChapters]
  );

  const timelineChapters = useMemo(
    () =>
      rankedChapters
        .filter((c) => subjectFilter === 'All' || c.subject === subjectFilter)
        .filter((c) => c.status !== 'Not Started' || c.mistakes > 0)
        .sort((a, b) => b.revisionUrgency - a.revisionUrgency),
    [rankedChapters, subjectFilter]
  );

  function handleSubmitMistake(e: FormEvent) {
    e.preventDefault();
    const target = rankedChapters.find((c) => c.id === mistakeChapterId);
    if (!target) return;
    onLogMistake(target.id, mistakeNote.trim());
    setMistakeNote('');
    setFormOpen(false);
    onShowToast(`Priority boosted for ${target.name}`);
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Radar Banner */}
      <section className="bg-surface-lowest rounded-2xl p-4 sm:p-5 shadow-sm border border-outline-variant/40 flex items-center justify-between gap-4">
        <div className="flex flex-col gap-1 min-w-0">
          <span className="text-[11px] font-semibold tracking-wider uppercase text-primary">
            Spaced-Repetition Engine
          </span>
          <h1 className="text-[24px] sm:text-[28px] font-bold text-on-surface tracking-tight leading-tight">
            Revision Radar
          </h1>
          <p className="text-[13px] text-on-surface-variant">
            14-day retention alerts &amp; mock mistake priority boosts
          </p>
        </div>

        {/* Inline SVG Radar Graphic */}
        <div className="w-16 h-16 shrink-0 rounded-2xl bg-surface-low flex items-center justify-center">
          <svg
            className="w-14 h-14 text-primary"
            fill="none"
            viewBox="0 0 64 64"
            aria-hidden="true"
          >
            <circle
              cx="32"
              cy="32"
              r="26"
              stroke="currentColor"
              strokeOpacity="0.18"
              strokeWidth="1.5"
            />
            <circle
              cx="32"
              cy="32"
              r="17"
              stroke="currentColor"
              strokeOpacity="0.28"
              strokeWidth="1.5"
            />
            <circle
              cx="32"
              cy="32"
              r="8"
              stroke="currentColor"
              strokeOpacity="0.45"
              strokeWidth="1.5"
            />
            <path
              d="M32 32 L52 16"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth="2"
            />
            <circle cx="44" cy="22" fill="currentColor" r="3" />
            <circle className="text-error" cx="20" cy="40" fill="currentColor" r="2.5" />
          </svg>
        </div>
      </section>

      {/* 3-Column Summary KPI Strip */}
      <section className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="bg-error-container rounded-2xl p-3.5 flex flex-col justify-between gap-2 shadow-sm">
          <div className="flex items-center justify-between gap-1">
            <Clock className="w-4 h-4 text-on-error-container" />
            <span className="text-[11px] font-semibold text-on-error-container">
              14+ Days
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-mono text-[24px] font-bold text-on-error-container tabular-nums leading-none">
              {overdueChapters.length}
            </span>
            <span className="text-[11px] font-medium text-on-error-container opacity-90 mt-1">
              Mastered Due
            </span>
          </div>
        </div>

        <div className="bg-tertiary-fixed rounded-2xl p-3.5 flex flex-col justify-between gap-2 shadow-sm">
          <div className="flex items-center justify-between gap-1">
            <TrendingUp className="w-4 h-4 text-on-tertiary-fixed-variant" />
            <span className="text-[11px] font-semibold text-on-tertiary-fixed-variant">
              Boosted
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-mono text-[24px] font-bold text-on-tertiary-fixed tabular-nums leading-none">
              {boostedChapters.length}
            </span>
            <span className="text-[11px] font-medium text-on-tertiary-fixed-variant mt-1">
              Mock Mistakes
            </span>
          </div>
        </div>

        <div className="bg-secondary-container rounded-2xl p-3.5 flex flex-col justify-between gap-2 shadow-sm">
          <div className="flex items-center justify-between gap-1">
            <Award className="w-4 h-4 text-on-secondary-container" />
            <span className="text-[11px] font-semibold text-on-secondary-container">
              Logged
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-mono text-[24px] font-bold text-on-secondary-fixed tabular-nums leading-none">
              {totalRevisions}
            </span>
            <span className="text-[11px] font-medium text-on-secondary-container mt-1">
              Total Revisions
            </span>
          </div>
        </div>
      </section>

      {/* Overdue + Mock Mistake Boosted Split on Desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* Overdue for Revision */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-[18px] h-[18px] text-error" />
              <h2 className="text-[17px] font-bold text-on-surface">
                Overdue for Revision (14+ Days)
              </h2>
            </div>
            <span className="px-2.5 py-0.5 rounded-lg bg-error-container text-on-error-container font-mono text-[12px] font-semibold tabular-nums">
              {overdueChapters.length} due
            </span>
          </div>

          {overdueChapters.length === 0 ? (
            <div className="bg-secondary-container rounded-2xl p-4 flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6 text-on-secondary-container shrink-0" />
              <div className="flex flex-col">
                <span className="text-[14px] font-bold text-on-secondary-fixed">
                  All caught up!
                </span>
                <span className="text-[12px] text-on-secondary-container">
                  No mastered chapters are overdue for revision.
                </span>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {overdueChapters.map((ch) => (
                <div
                  key={ch.id}
                  className="bg-surface-lowest rounded-xl p-3.5 shadow-sm border border-outline-variant/40 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => onOpenInLookup(ch.id)}
                    className="flex flex-col gap-0.5 min-w-0 text-left"
                  >
                    <div className="flex items-center gap-2 text-[12px]">
                      <span className="font-mono font-semibold text-error tabular-nums">
                        {formatDaysAgo(ch.daysSinceRevision)}
                      </span>
                      <span aria-hidden="true" className="text-on-surface-variant">
                        ·
                      </span>
                      <span className="text-on-surface-variant">{ch.subject}</span>
                    </div>
                    <span className="text-[14px] font-semibold text-on-surface truncate hover:text-primary transition-colors">
                      {ch.name}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onMarkRevisedToday(ch.id);
                      onShowToast(`${ch.name} marked revised today`);
                    }}
                    className="min-h-[40px] shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary text-on-primary text-[12px] font-semibold shadow-sm active:scale-95 transition-transform whitespace-nowrap"
                  >
                    <Check className="w-4 h-4" />
                    <span>Mark Revised Today</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Mock Test Mistake Boosted */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Zap className="w-[18px] h-[18px] text-tertiary shrink-0" />
              <h2 className="text-[17px] font-bold text-on-surface truncate">
                Mock Test Mistake Boosted
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setFormOpen((o) => !o)}
              className="min-h-[38px] shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary text-on-primary text-[12px] font-semibold shadow-sm active:scale-95 transition-transform whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Log Mistake</span>
            </button>
          </div>

          {formOpen && (
            <form
              onSubmit={handleSubmitMistake}
              className="bg-surface-lowest rounded-2xl p-4 shadow-md border border-outline-variant/40 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-[14px] font-bold text-on-surface">
                  Log Mock Test Mistake
                </span>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  aria-label="Close mistake form"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-low"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="radar-mistake-chapter"
                  className="text-[12px] font-medium text-on-surface-variant"
                >
                  Chapter
                </label>
                <select
                  id="radar-mistake-chapter"
                  value={mistakeChapterId}
                  onChange={(e) => setMistakeChapterId(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl bg-surface-low px-3 py-2 text-[13px] text-on-surface border border-outline-variant/30 focus:outline-2 focus:outline-primary"
                >
                  {rankedChapters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.subject})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="radar-mistake-note"
                  className="text-[12px] font-medium text-on-surface-variant"
                >
                  Mistake Note (e.g. Sign error in Gauss Law)
                </label>
                <input
                  id="radar-mistake-note"
                  type="text"
                  required
                  value={mistakeNote}
                  onChange={(e) => setMistakeNote(e.target.value)}
                  placeholder="What went wrong?"
                  className="min-h-[42px] w-full rounded-xl bg-surface-low px-3 py-2 text-[13px] text-on-surface placeholder:text-outline border border-outline-variant/30 focus:outline-2 focus:outline-primary"
                />
              </div>

              <button
                type="submit"
                className="min-h-[42px] w-full py-2 rounded-xl bg-primary text-on-primary text-[13px] font-semibold shadow-sm"
              >
                Apply Priority Boost (+25)
              </button>
            </form>
          )}

          {boostedChapters.length === 0 ? (
            <div className="bg-surface-low rounded-2xl p-4 flex items-center gap-2.5 text-on-surface-variant">
              <ShieldCheck className="w-5 h-5 shrink-0" />
              <span className="text-[13px]">No active mock test mistake boosts.</span>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {boostedChapters.map((ch) => (
                <div
                  key={ch.id}
                  className="bg-surface-lowest rounded-xl p-3.5 shadow-sm border border-outline-variant/40 flex items-start justify-between gap-3"
                >
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex items-center gap-2 text-[12px]">
                      <span className="px-2 py-0.5 rounded-md bg-tertiary-fixed text-on-tertiary-fixed font-mono font-semibold tabular-nums">
                        +{ch.mistakes * 25} Boost
                      </span>
                      <span className="text-on-surface-variant">{ch.subject}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenInLookup(ch.id)}
                      className="text-left text-[14px] font-semibold text-on-surface truncate hover:text-primary transition-colors"
                    >
                      {ch.name}
                    </button>
                    <p className="text-[12px] text-on-surface-variant line-clamp-2">
                      {ch.mistakeNotes.length > 0
                        ? ch.mistakeNotes[ch.mistakeNotes.length - 1]
                        : 'Mock test error logged'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onResolveMistake(ch.id);
                      onShowToast(`Mistake resolved for ${ch.name}`);
                    }}
                    className="min-h-[38px] shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-low text-on-surface text-[12px] font-semibold hover:bg-secondary-container hover:text-on-secondary-container transition-colors"
                  >
                    <CheckCircle2 className="w-4 h-4 text-secondary" />
                    <span>Resolve</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Revision Timeline */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[17px] font-bold text-on-surface">Revision Timeline</h2>
          <span className="text-[12px] font-medium text-on-surface-variant">
            Sorted by urgency
          </span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {SUBJECT_FILTERS.map((subj) => {
            const active = subjectFilter === subj;
            return (
              <button
                key={subj}
                type="button"
                onClick={() => setSubjectFilter(subj)}
                className={`min-h-[38px] px-4 py-1.5 rounded-xl text-[12px] font-semibold shrink-0 transition-colors ${
                  active
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'bg-surface-low text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {subj}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {timelineChapters.map((ch) => {
            const urgencyTone =
              ch.revisionUrgency >= 75
                ? 'bg-error-container text-on-error-container'
                : ch.revisionUrgency >= 55
                ? 'bg-tertiary-fixed text-on-tertiary-fixed'
                : 'bg-secondary-container text-on-secondary-fixed';

            return (
              <div
                key={ch.id}
                className="bg-surface-lowest rounded-xl p-3.5 shadow-sm border border-outline-variant/40 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-xl ${urgencyTone} flex flex-col items-center justify-center shrink-0`}
                  >
                    <span className="font-mono text-[14px] font-bold tabular-nums leading-none">
                      {ch.revisionUrgency}
                    </span>
                    <span className="text-[9px] font-semibold uppercase opacity-80 mt-0.5">
                      URG
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenInLookup(ch.id)}
                    className="flex flex-col min-w-0 text-left"
                  >
                    <span className="text-[14px] font-semibold text-on-surface truncate hover:text-primary transition-colors">
                      {ch.name}
                    </span>
                    <div className="flex items-center gap-1.5 text-[12px] text-on-surface-variant mt-0.5">
                      <span>{ch.subject}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatDaysAgo(ch.daysSinceRevision)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{ch.weightage}%</span>
                    </div>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onMarkRevisedToday(ch.id);
                    onShowToast(`${ch.name} marked revised today`);
                  }}
                  aria-label={`Mark ${ch.name} revised today`}
                  className="w-11 h-11 rounded-xl bg-surface-low text-primary flex items-center justify-center shrink-0 hover:bg-primary-fixed active:scale-95 transition-all"
                >
                  <RotateCcw className="w-[18px] h-[18px]" />
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
