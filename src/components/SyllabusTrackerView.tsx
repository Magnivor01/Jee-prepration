import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  PieChart,
  Scale,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { ChapterStatus, RankedChapter, Subject, SyllabusMetrics } from '../types/jee';

interface SyllabusTrackerViewProps {
  rankedChapters: RankedChapter[];
  metrics: SyllabusMetrics;
  onUpdateStatus: (id: string, status: ChapterStatus) => void;
  onTogglePyq: (id: string) => void;
  onOpenInLookup: (id: string) => void;
}

type SortKey = 'priority' | 'weightage' | 'roi' | 'difficulty';

const SUBJECT_TABS: Array<'All' | Subject> = [
  'All',
  'Physics',
  'Chemistry',
  'Mathematics',
];

export function SyllabusTrackerView({
  rankedChapters,
  metrics,
  onUpdateStatus,
  onTogglePyq,
  onOpenInLookup,
}: SyllabusTrackerViewProps) {
  const [activeSubject, setActiveSubject] = useState<'All' | Subject>('All');
  const [sortBy, setSortBy] = useState<SortKey>('priority');
  const [hoveredSubject, setHoveredSubject] = useState<Subject | null>(null);

  const filteredChapters = useMemo(() => {
    const base =
      activeSubject === 'All'
        ? [...rankedChapters]
        : rankedChapters.filter((c) => c.subject === activeSubject);

    base.sort((a, b) => {
      if (sortBy === 'priority') return b.priorityScore - a.priorityScore;
      if (sortBy === 'weightage') return b.weightage - a.weightage;
      if (sortBy === 'roi') return b.roiValue - a.roiValue;
      return a.difficultyNum - b.difficultyNum;
    });

    return base;
  }, [rankedChapters, activeSubject, sortBy]);

  const onTrack = metrics.completionPct >= 65;
  const subjects: Subject[] = ['Physics', 'Chemistry', 'Mathematics'];
  const physPct = metrics.subjectStats.Physics.masteryPct;
  const chemPct = metrics.subjectStats.Chemistry.masteryPct;
  const mathPct = metrics.subjectStats.Mathematics.masteryPct;

  function getStatusClass(status: ChapterStatus) {
    if (status === 'Mastered') return 'bg-secondary-container text-on-secondary-container';
    if (status === 'Theory Done') return 'bg-primary-fixed text-on-primary-fixed-variant';
    return 'bg-surface-container text-on-surface-variant';
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Header Row */}
      <section className="flex items-center justify-between gap-3">
        <div className="flex flex-col min-w-0">
          <h1 className="text-[24px] sm:text-[28px] font-bold text-on-surface tracking-tight truncate leading-tight">
            Syllabus Tracker
          </h1>
          <p className="text-[13px] text-on-surface-variant truncate">
            3-Subject Mastery &amp; PYQ Readiness
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-semibold shrink-0 ${
            onTrack
              ? 'bg-secondary-container text-on-secondary-container'
              : 'bg-tertiary-fixed text-on-tertiary-fixed'
          }`}
        >
          {onTrack ? (
            <CheckCircle2 className="w-3.5 h-3.5" />
          ) : (
            <Zap className="w-3.5 h-3.5" />
          )}
          <span>{onTrack ? 'On Track' : 'Push Focus'}</span>
        </span>
      </section>

      {/* 4 KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-surface-lowest rounded-2xl p-4 shadow-sm border border-outline-variant/40 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
              Completion
            </span>
            <PieChart className="w-[18px] h-[18px] text-primary" />
          </div>
          <span className="font-mono text-[26px] font-bold text-on-surface tabular-nums leading-none">
            {metrics.completionPct}%
          </span>
          <div className="w-full h-1.5 bg-surface-container rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all duration-300"
              style={{ width: `${metrics.completionPct}%` }}
            />
          </div>
        </div>

        <div className="bg-surface-lowest rounded-2xl p-4 shadow-sm border border-outline-variant/40 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
              Est. Marks
            </span>
            <TrendingUp className="w-[18px] h-[18px] text-secondary" />
          </div>
          <div className="flex items-baseline gap-1">
            <span className="font-mono text-[26px] font-bold text-on-surface tabular-nums leading-none">
              {metrics.estimatedMarks}
            </span>
            <span className="font-mono text-[13px] text-on-surface-variant tabular-nums">
              / 300
            </span>
          </div>
          <span className="text-[11px] text-on-surface-variant">
            Theory + PYQ weighted
          </span>
        </div>

        <div className="bg-surface-lowest rounded-2xl p-4 shadow-sm border border-outline-variant/40 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
              PYQ Gap
            </span>
            <AlertTriangle className="w-[18px] h-[18px] text-tertiary" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono text-[26px] font-bold text-on-surface tabular-nums leading-none">
              {metrics.pyqGapCount}
            </span>
            <span className="text-[12px] text-on-surface-variant">chapters</span>
          </div>
          <span className="text-[11px] text-on-surface-variant">
            Pending PYQ practice
          </span>
        </div>

        <div className="bg-surface-lowest rounded-2xl p-4 shadow-sm border border-outline-variant/40 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
              Balance
            </span>
            <Scale className="w-[18px] h-[18px] text-primary" />
          </div>
          <span className="font-mono text-[22px] font-bold text-on-surface leading-none">
            {metrics.balanceLabel}
          </span>
          <span className="font-mono text-[12px] text-on-surface-variant tabular-nums">
            {physPct}% / {chemPct}% / {mathPct}%
          </span>
        </div>
      </section>

      {/* Subject Readiness Grouped Bar Chart */}
      <section className="bg-surface-lowest rounded-2xl p-4 sm:p-5 shadow-sm border border-outline-variant/40 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-col">
            <h2 className="text-[15px] font-bold text-on-surface">Subject Readiness</h2>
            <span className="text-[12px] text-on-surface-variant">
              Theory vs. PYQ Mastery (%)
            </span>
          </div>

          <div className="flex items-center gap-4 text-[12px] font-semibold">
            <span className="inline-flex items-center gap-1.5 text-on-surface">
              <span className="w-2.5 h-2.5 rounded-full bg-[#4f46e5]" />
              Theory %
            </span>
            <span className="inline-flex items-center gap-1.5 text-on-surface">
              <span className="w-2.5 h-2.5 rounded-full bg-[#006c49] dark:bg-[#4edea3]" />
              PYQ %
            </span>
          </div>
        </div>

        {/* Interactive Grouped SVG Bar Chart */}
        <div className="relative w-full">
          <div className="grid grid-cols-12 gap-2 items-end h-48 pt-4">
            {/* Y-axis labels */}
            <div className="col-span-2 sm:col-span-1 h-full flex flex-col justify-between text-right pr-2 font-mono text-[11px] text-on-surface-variant tabular-nums">
              <span>100%</span>
              <span>75%</span>
              <span>50%</span>
              <span>25%</span>
              <span>0%</span>
            </div>

            {/* Plot Area */}
            <div className="col-span-10 sm:col-span-11 h-full relative flex flex-col justify-end">
              {/* Grid lines */}
              <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                {[0, 1, 2, 3, 4].map((line) => (
                  <div
                    key={line}
                    className="w-full border-t border-outline-variant/40"
                  />
                ))}
              </div>

              {/* Bars */}
              <div className="relative z-10 grid grid-cols-3 gap-4 sm:gap-8 h-full items-end px-2 sm:px-6">
                {subjects.map((subj) => {
                  const stat = metrics.subjectStats[subj];
                  const isHovered = hoveredSubject === subj;
                  return (
                    <div
                      key={subj}
                      onMouseEnter={() => setHoveredSubject(subj)}
                      onMouseLeave={() => setHoveredSubject(null)}
                      onClick={() =>
                        setHoveredSubject((prev) => (prev === subj ? null : subj))
                      }
                      className="h-full flex flex-col justify-end items-center relative cursor-pointer group"
                    >
                      {isHovered && (
                        <div className="absolute -top-2 z-20 bg-inverse-surface text-inverse-on-surface px-2.5 py-1.5 rounded-lg shadow-lg text-[11px] font-mono whitespace-nowrap tabular-nums pointer-events-none">
                          {subj}: Theory {stat.theoryPct}% · PYQ {stat.pyqPct}%
                        </div>
                      )}

                      <div className="w-full max-w-[84px] h-full flex items-end justify-center gap-1.5 sm:gap-2">
                        <div
                          className="w-1/2 bg-[#4f46e5] rounded-t-md transition-all duration-300 group-hover:opacity-90"
                          style={{ height: `${Math.max(4, stat.theoryPct)}%` }}
                          title={`${subj} Theory: ${stat.theoryPct}%`}
                        />
                        <div
                          className="w-1/2 bg-[#006c49] dark:bg-[#4edea3] rounded-t-md transition-all duration-300 group-hover:opacity-90"
                          style={{ height: `${Math.max(4, stat.pyqPct)}%` }}
                          title={`${subj} PYQ: ${stat.pyqPct}%`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* X-axis Labels */}
          <div className="grid grid-cols-12 gap-2 mt-2">
            <div className="col-span-2 sm:col-span-1" />
            <div className="col-span-10 sm:col-span-11 grid grid-cols-3 gap-4 sm:gap-8 px-2 sm:px-6 text-center">
              {subjects.map((subj) => (
                <div key={subj} className="flex flex-col">
                  <span className="text-[12px] font-semibold text-on-surface">
                    {subj}
                  </span>
                  <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                    {metrics.subjectStats[subj].theoryPct}% /{' '}
                    {metrics.subjectStats[subj].pyqPct}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Filter & Sort Controls */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {SUBJECT_TABS.map((subj) => {
            const active = activeSubject === subj;
            return (
              <button
                key={subj}
                type="button"
                onClick={() => setActiveSubject(subj)}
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

        <div className="flex items-center justify-between gap-2 bg-surface-low rounded-xl px-3 py-1.5 shrink-0">
          <label
            htmlFor="syllabus-sort-select"
            className="text-[12px] font-medium text-on-surface-variant"
          >
            Sort by
          </label>
          <select
            id="syllabus-sort-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="bg-transparent text-[13px] font-semibold text-on-surface focus:outline-none cursor-pointer"
          >
            <option value="priority">Smart Priority</option>
            <option value="weightage">Weightage %</option>
            <option value="roi">ROI</option>
            <option value="difficulty">Difficulty (Easy First)</option>
          </select>
        </div>
      </section>

      {/* Chapter Cards List */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {filteredChapters.map((ch) => (
          <div
            key={ch.id}
            className="bg-surface-lowest rounded-2xl p-4 shadow-sm border border-outline-variant/40 flex flex-col gap-3"
          >
            <div className="flex items-start justify-between gap-2.5">
              <button
                type="button"
                onClick={() => onOpenInLookup(ch.id)}
                className="flex flex-col min-w-0 text-left group"
              >
                <span className="text-[11px] font-semibold text-on-surface-variant">
                  {ch.subject} · {ch.classLevel}
                </span>
                <span className="text-[15px] font-bold text-on-surface truncate group-hover:text-primary transition-colors inline-flex items-center gap-1">
                  <span className="truncate">{ch.name}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 shrink-0 transition-opacity" />
                </span>
              </button>

              <div className="flex items-center gap-1.5 shrink-0 font-mono text-[12px] font-semibold tabular-nums">
                <span className="px-2.5 py-1 rounded-lg bg-primary-fixed text-on-primary-fixed-variant">
                  P{ch.priorityScore}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-surface-low text-on-surface">
                  {ch.weightage}%
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <select
                aria-label={`Status for ${ch.name}`}
                value={ch.status}
                onChange={(e) =>
                  onUpdateStatus(ch.id, e.target.value as ChapterStatus)
                }
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-[12px] font-semibold cursor-pointer focus:outline-2 focus:outline-primary ${getStatusClass(
                  ch.status
                )}`}
              >
                <option value="Not Started">Not Started</option>
                <option value="Theory Done">Theory Done</option>
                <option value="Mastered">Mastered</option>
              </select>

              <label className="inline-flex items-center gap-2 cursor-pointer select-none min-h-[38px] px-2">
                <input
                  type="checkbox"
                  checked={ch.pyqsDone}
                  onChange={() => onTogglePyq(ch.id)}
                  className="w-4 h-4 accent-primary rounded cursor-pointer"
                />
                <span className="text-[12px] font-semibold text-on-surface-variant">
                  PYQ Solved
                </span>
              </label>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
