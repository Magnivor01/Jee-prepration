import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BellPlus,
  CheckCircle2,
  Flame,
  FunctionSquare,
  GitBranch,
  HelpCircle,
  MessageSquare,
  Rocket,
  Search,
  SlidersHorizontal,
  Verified,
  X,
} from 'lucide-react';
import { Chapter, ChapterStatus, RankedChapter } from '../types/jee';
import { computeVerdict } from '../utils/priorityEngine';

interface LookupViewProps {
  selectedId: string;
  rankedChapters: RankedChapter[];
  allChapters: Chapter[];
  onSelectChapter: (id: string) => void;
  onUpdateStatus: (id: string, status: ChapterStatus) => void;
  onTogglePyq: (id: string) => void;
  onUpdateLastRevised: (id: string, dateStr: string) => void;
  onLogMistake: (id: string) => void;
  onUpdateNotes: (id: string, notes: string) => void;
  onAskDoubt: (chapterId: string) => void;
}

const QUICK_JUMPS = [
  { id: 'electro', label: 'Electrostatics' },
  { id: 'chem_bond', label: 'Chemical Bonding' },
  { id: 'calc_def', label: 'Definite Integration' },
  { id: 'coord', label: 'Coordination' },
];

export function LookupView({
  selectedId,
  rankedChapters,
  allChapters,
  onSelectChapter,
  onUpdateStatus,
  onTogglePyq,
  onUpdateLastRevised,
  onLogMistake,
  onUpdateNotes,
  onAskDoubt,
}: LookupViewProps) {
  const [query, setQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const savedTimerRef = useRef<number | null>(null);

  const chapterMap = useMemo(
    () => new Map(rankedChapters.map((c) => [c.id, c])),
    [rankedChapters]
  );

  const chapter = chapterMap.get(selectedId) ?? rankedChapters[0];

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return rankedChapters.filter(
      (ch) =>
        ch.name.toLowerCase().includes(q) ||
        ch.subject.toLowerCase().includes(q) ||
        ch.topics.some((t) => t.toLowerCase().includes(q))
    );
  }, [query, rankedChapters]);

  function triggerSaved() {
    setSavedFlag(true);
    if (savedTimerRef.current !== null) {
      window.clearTimeout(savedTimerRef.current);
    }
    savedTimerRef.current = window.setTimeout(() => setSavedFlag(false), 1500);
  }

  if (!chapter) return null;

  const verdict = computeVerdict(chapter, allChapters);

  const verdictStyles = {
    primary: 'bg-primary-fixed text-on-primary-fixed-variant',
    secondary: 'bg-secondary-container text-on-secondary-container',
    tertiary: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
    neutral: 'bg-surface-container text-on-surface-variant',
  }[verdict.tone];

  const VerdictIcon = {
    verified: Verified,
    prereq: GitBranch,
    pyq: HelpCircle,
    rocket: Rocket,
    schedule: AlertTriangle,
  }[verdict.iconName];

  const allPrereqsDone = chapter.prerequisites.every(
    (pid) => chapterMap.get(pid)?.status === 'Mastered'
  );

  return (
    <div className="flex flex-col gap-5">
      {/* Search & Quick Jump */}
      <section className="flex flex-col gap-2.5">
        <div className="relative w-full">
          <div className="flex items-center gap-2.5 bg-surface-lowest rounded-xl px-4 py-2.5 shadow-sm border border-outline-variant/40 focus-within:border-primary">
            <Search className="w-5 h-5 text-primary shrink-0" />
            <input
              type="text"
              autoComplete="off"
              value={query}
              onFocus={() => {
                if (query.trim()) setDropdownOpen(true);
              }}
              onChange={(e) => {
                setQuery(e.target.value);
                setDropdownOpen(e.target.value.trim().length > 0);
              }}
              placeholder="Search chapter or high-yield topic (e.g. Gauss Law, VSEPR)..."
              className="w-full bg-transparent text-[14px] text-on-surface placeholder:text-outline focus:outline-none min-w-0"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setDropdownOpen(false);
                }}
                aria-label="Clear search"
                className="w-8 h-8 rounded-lg bg-surface-low text-on-surface-variant flex items-center justify-center shrink-0 hover:bg-surface-container"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {dropdownOpen && (
            <div className="absolute left-0 right-0 top-full mt-1.5 bg-surface-lowest rounded-xl shadow-xl border border-outline-variant/40 z-30 max-h-72 overflow-y-auto p-1.5 flex flex-col gap-1">
              {matches.length === 0 ? (
                <div className="p-3 text-[13px] text-on-surface-variant">
                  No matching NTA syllabus chapter found.
                </div>
              ) : (
                matches.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      onSelectChapter(ch.id);
                      setQuery('');
                      setDropdownOpen(false);
                    }}
                    className="w-full text-left p-2.5 rounded-lg hover:bg-surface-low flex items-center justify-between gap-3 transition-colors"
                  >
                    <div className="flex flex-col min-w-0">
                      <span className="text-[14px] font-semibold text-on-surface truncate">
                        {ch.name}
                      </span>
                      <span className="text-[12px] text-on-surface-variant truncate">
                        {ch.subject} · {ch.topics[0]}
                      </span>
                    </div>
                    <span className="font-mono text-[12px] font-semibold text-primary shrink-0 tabular-nums">
                      {ch.weightage}%
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Quick Jump Buttons */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          <span className="text-[12px] font-medium text-on-surface-variant shrink-0">
            Quick Jump:
          </span>
          {QUICK_JUMPS.map((item) => {
            const active = chapter.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectChapter(item.id)}
                className={`min-h-[36px] shrink-0 px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-primary-fixed text-on-primary-fixed-variant'
                    : 'bg-surface-low text-on-surface-variant hover:bg-primary-fixed hover:text-on-primary-fixed-variant'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Chapter Title & Weightage Hero */}
      <section className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex items-center gap-2 text-[12px] font-medium text-on-surface-variant">
            <span className="font-semibold text-primary">{chapter.subject}</span>
            <span aria-hidden="true">·</span>
            <span>{chapter.classLevel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Priority {chapter.priorityScore}</span>
          </div>
          <h1 className="text-[24px] sm:text-[28px] font-bold text-on-surface tracking-tight leading-tight text-balance">
            {chapter.name}
          </h1>
        </div>

        <div className="flex flex-col items-end shrink-0 bg-surface-lowest rounded-xl px-3.5 py-2 shadow-sm border border-outline-variant/40">
          <span className="text-[11px] font-medium text-on-surface-variant">Weightage</span>
          <span className="font-mono text-[22px] font-bold text-primary tabular-nums leading-tight">
            {chapter.weightage}%
          </span>
        </div>
      </section>

      {/* Personalized Verdict Banner */}
      <section
        className={`rounded-2xl p-4 shadow-sm flex items-start gap-3 transition-colors ${verdictStyles}`}
      >
        <div className="w-10 h-10 rounded-xl bg-surface-lowest/85 flex items-center justify-center shrink-0">
          <VerdictIcon className="w-5 h-5" />
        </div>
        <div className="flex flex-col gap-0.5 min-w-0 flex-1">
          <span className="text-[11px] font-semibold uppercase tracking-wide opacity-80">
            Should I do this right now?
          </span>
          <span className="text-[17px] font-bold leading-snug">{verdict.title}</span>
          <p className="text-[13px] opacity-90 leading-relaxed">{verdict.reason}</p>
        </div>
      </section>

      {/* Two-column body on Desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Prerequisites, Metadata, High-Yield Topics, Key Formula Sheet */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          {/* Clickable Prerequisites */}
          <section className="bg-surface-lowest rounded-2xl p-4 shadow-sm border border-outline-variant/40 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-on-surface-variant flex items-center gap-1.5">
                <GitBranch className="w-4 h-4 text-primary" />
                Prerequisites (Tap to jump)
              </span>
              <span
                className={`text-[12px] font-semibold ${
                  chapter.prerequisites.length === 0
                    ? 'text-on-surface-variant'
                    : allPrereqsDone
                    ? 'text-secondary'
                    : 'text-tertiary'
                }`}
              >
                {chapter.prerequisites.length === 0
                  ? 'Standalone'
                  : allPrereqsDone
                  ? 'All clear'
                  : 'Pending'}
              </span>
            </div>

            {chapter.prerequisites.length === 0 ? (
              <p className="text-[13px] text-on-surface-variant">
                No prerequisites needed — safe to start directly.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {chapter.prerequisites.map((pid) => {
                  const p = chapterMap.get(pid);
                  if (!p) return null;
                  const isDone = p.status === 'Mastered';
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => onSelectChapter(pid)}
                      className={`min-h-[36px] px-3 py-1.5 rounded-lg text-[12px] font-semibold flex items-center gap-1.5 transition-colors ${
                        isDone
                          ? 'bg-secondary-container text-on-secondary-container'
                          : 'bg-tertiary-fixed text-on-tertiary-fixed-variant'
                      }`}
                    >
                      {isDone ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowRight className="w-3.5 h-3.5" />
                      )}
                      <span>{p.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Metadata Chips Grid */}
          <section className="grid grid-cols-2 gap-2.5">
            <div className="bg-surface-lowest rounded-xl p-3 shadow-sm border border-outline-variant/40 flex flex-col gap-0.5">
              <span className="text-[11px] font-medium text-on-surface-variant">
                Expected Qs / Shift
              </span>
              <span className="font-mono text-[14px] font-semibold text-on-surface tabular-nums">
                {chapter.questionsRange}
              </span>
            </div>
            <div className="bg-surface-lowest rounded-xl p-3 shadow-sm border border-outline-variant/40 flex flex-col gap-0.5">
              <span className="text-[11px] font-medium text-on-surface-variant">
                Effort-to-Marks ROI
              </span>
              <span className="font-mono text-[14px] font-semibold text-secondary">
                {chapter.roiLabel}
              </span>
            </div>
            <div className="bg-surface-lowest rounded-xl p-3 shadow-sm border border-outline-variant/40 flex flex-col gap-0.5">
              <span className="text-[11px] font-medium text-on-surface-variant">
                Difficulty
              </span>
              <span className="font-mono text-[14px] font-semibold text-on-surface">
                {chapter.difficultyLabel}
              </span>
            </div>
            <div className="bg-surface-lowest rounded-xl p-3 shadow-sm border border-outline-variant/40 flex flex-col gap-0.5">
              <span className="text-[11px] font-medium text-on-surface-variant">
                NCERT Reliance
              </span>
              <span className="font-mono text-[14px] font-semibold text-on-surface">
                {chapter.ncert}
              </span>
            </div>
            <div className="col-span-2 bg-surface-low rounded-xl p-3 flex items-center justify-between gap-3">
              <span className="text-[12px] font-semibold text-on-surface-variant flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-tertiary" />
                Section B Numerical Risk
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-tertiary-fixed text-on-tertiary-fixed-variant text-[12px] font-semibold">
                {chapter.numericalRisk}
              </span>
            </div>
          </section>

          {/* High-Yield Exam Topics */}
          <section className="bg-surface-lowest rounded-2xl p-4 shadow-sm border border-outline-variant/40 flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-bold text-on-surface flex items-center gap-1.5">
                <Flame className="w-[18px] h-[18px] text-primary" />
                Top High-Yield Topics
              </h2>
              <span className="text-[12px] font-medium text-on-surface-variant">
                NTA 2020–25
              </span>
            </div>
            <ul className="flex flex-col gap-1.5">
              {chapter.topics.map((topic, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 bg-surface-low rounded-xl p-2.5"
                >
                  <span className="font-mono text-[12px] font-semibold text-primary shrink-0 tabular-nums mt-0.5">
                    0{idx + 1}
                  </span>
                  <span className="text-[13px] text-on-surface">{topic}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Key Formula Sheet */}
          <section className="flex flex-col gap-2">
            <h2 className="text-[16px] font-bold text-on-surface flex items-center gap-1.5">
              <FunctionSquare className="w-[18px] h-[18px] text-primary" />
              Key Formula Sheet
            </h2>
            <div className="flex flex-col gap-2">
              {chapter.formulas.map((f, idx) => (
                <div
                  key={idx}
                  className="bg-surface-lowest rounded-xl p-3 shadow-sm border border-outline-variant/40 flex flex-col gap-1.5"
                >
                  <span className="text-[12px] font-medium text-on-surface-variant">
                    {f.label}
                  </span>
                  <code className="font-mono text-[13px] sm:text-[14px] text-primary bg-surface-low rounded-lg px-3 py-2 overflow-x-auto">
                    {f.expr}
                  </code>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right Column: Inline Progress & Notes */}
        <section className="lg:col-span-5 bg-surface-lowest rounded-2xl p-4 shadow-sm border border-outline-variant/40 flex flex-col gap-4 lg:sticky lg:top-20">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-bold text-on-surface flex items-center gap-1.5">
              <SlidersHorizontal className="w-[18px] h-[18px] text-primary" />
              Your Progress &amp; Notes
            </h2>
            {savedFlag && (
              <span className="px-2.5 py-1 rounded-lg bg-secondary-container text-on-secondary-container text-[11px] font-semibold">
                Saved
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="lookup-status-select"
                className="text-[12px] font-medium text-on-surface-variant"
              >
                Chapter Status
              </label>
              <select
                id="lookup-status-select"
                value={chapter.status}
                onChange={(e) => {
                  onUpdateStatus(chapter.id, e.target.value as ChapterStatus);
                  triggerSaved();
                }}
                className="min-h-[42px] w-full bg-surface-low text-on-surface text-[13px] font-medium rounded-xl px-3 py-2 border border-outline-variant/30 focus:outline-2 focus:outline-primary"
              >
                <option value="Not Started">Not Started</option>
                <option value="Theory Done">Theory Done</option>
                <option value="Mastered">Mastered</option>
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="lookup-last-revised"
                className="text-[12px] font-medium text-on-surface-variant"
              >
                Last Revised
              </label>
              <input
                id="lookup-last-revised"
                type="date"
                value={chapter.lastRevised}
                onChange={(e) => {
                  onUpdateLastRevised(chapter.id, e.target.value);
                  triggerSaved();
                }}
                className="min-h-[42px] w-full bg-surface-low text-on-surface font-mono text-[12px] rounded-xl px-2.5 py-2 border border-outline-variant/30 focus:outline-2 focus:outline-primary"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 bg-surface-low rounded-xl p-3">
            <label className="flex items-center gap-2.5 cursor-pointer select-none min-h-[36px]">
              <input
                type="checkbox"
                checked={chapter.pyqsDone}
                onChange={() => {
                  onTogglePyq(chapter.id);
                  triggerSaved();
                }}
                className="w-4 h-4 accent-primary rounded cursor-pointer"
              />
              <span className="text-[13px] font-semibold text-on-surface">
                PYQs Solved (Last 5 Yrs)
              </span>
            </label>

            <button
              type="button"
              onClick={() => {
                onLogMistake(chapter.id);
                triggerSaved();
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-error-container text-on-error-container text-[12px] font-semibold flex items-center gap-1.5 hover:opacity-90 shrink-0 tabular-nums"
            >
              <BellPlus className="w-3.5 h-3.5" />
              <span>Log Mistake ({chapter.mistakes})</span>
            </button>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="lookup-weak-notes"
              className="text-[12px] font-medium text-on-surface-variant"
            >
              Weak-Spot Notes
            </label>
            <textarea
              id="lookup-weak-notes"
              rows={4}
              value={chapter.notes}
              onChange={(e) => {
                onUpdateNotes(chapter.id, e.target.value);
                triggerSaved();
              }}
              placeholder="Jot down silly mistakes, tricky sign conventions, or exceptions..."
              className="w-full bg-surface-low text-on-surface text-[13px] rounded-xl p-3 placeholder:text-outline border border-outline-variant/30 focus:outline-2 focus:outline-primary resize-none"
            />
          </div>

          <button
            type="button"
            onClick={() => onAskDoubt(chapter.id)}
            className="min-h-[44px] w-full rounded-xl bg-primary text-on-primary text-[13px] font-semibold flex items-center justify-center gap-2 shadow-sm hover:opacity-95 active:scale-[0.98] transition-all"
          >
            <MessageSquare className="w-4 h-4" />
            <span>Ask JEE Tutor About {chapter.name}</span>
          </button>
        </section>
      </div>
    </div>
  );
}
