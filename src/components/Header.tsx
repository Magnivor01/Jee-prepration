import { CloudUpload, Flame, Moon, Sun, User, Zap } from 'lucide-react';
import { ExamMode, TabId } from '../types/jee';

interface HeaderProps {
  theme: 'light' | 'dark';
  mode: ExamMode;
  activeTab: TabId;
  studyStreak: number;
  revisedToday: boolean;
  onToggleTheme: () => void;
  onOpenSync: () => void;
  onOpenProfile: () => void;
  onNavigateTab: (tab: TabId) => void;
}

const MODE_LABELS: Record<ExamMode, string> = {
  full: 'Full Prep',
  sprint: 'Revision Sprint',
  crash: '30-Day Crash',
};

export function Header({
  theme,
  mode,
  activeTab,
  studyStreak,
  revisedToday,
  onToggleTheme,
  onOpenSync,
  onOpenProfile,
  onNavigateTab,
}: HeaderProps) {
  const isDark = theme === 'dark';

  return (
    <header className="fixed top-0 inset-x-0 z-40 bg-surface/85 backdrop-blur-xl pt-safe border-b border-outline-variant/40">
      <div className="max-w-5xl mx-auto h-16 px-4 sm:px-6 flex items-center justify-between gap-2 sm:gap-3">
        {/* Brand Zone */}
        <button
          type="button"
          onClick={() => onNavigateTab('autopilot')}
          className="flex items-center gap-2.5 min-w-0 text-left focus-visible:outline-2 focus-visible:outline-primary rounded-lg"
        >
          <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center shrink-0 shadow-sm">
            <Zap className="w-[18px] h-[18px] text-on-primary fill-current" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-[17px] font-bold tracking-tight text-on-surface truncate leading-tight">
              JEE Autopilot
            </span>
            <span className="text-[11px] font-medium text-on-surface-variant truncate leading-tight">
              JEE Main · {MODE_LABELS[mode]}
            </span>
          </div>
        </button>

        {/* Desktop inline tab links (hidden on mobile/tablet, bottom bar handles those) */}
        <nav
          aria-label="Primary"
          className="hidden lg:flex items-center gap-1 bg-surface-low p-1 rounded-xl border border-outline-variant/30"
        >
          {(
            [
              { id: 'autopilot', label: 'Autopilot' },
              { id: 'lookup', label: 'Lookup' },
              { id: 'revision', label: 'Revision' },
              { id: 'syllabus', label: 'Syllabus' },
              { id: 'doubts', label: 'Doubts' },
            ] as const
          ).map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigateTab(item.id)}
                className={`px-3.5 py-1.5 rounded-lg text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-surface-lowest text-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Study Streak Counter */}
          <button
            type="button"
            onClick={onOpenProfile}
            title={
              studyStreak > 0
                ? revisedToday
                  ? `${studyStreak}-day study streak — active revision logged today`
                  : `${studyStreak}-day study streak — revise a chapter today to extend`
                : 'No active study streak yet — revise a chapter today to start'
            }
            aria-label={`Study streak: ${studyStreak} consecutive ${studyStreak === 1 ? 'day' : 'days'}${revisedToday ? ', revised today' : ''}`}
            className={`h-10 px-2.5 sm:px-3 rounded-lg flex items-center justify-center gap-1.5 transition-all active:scale-[0.97] whitespace-nowrap shrink-0 ${
              studyStreak > 0
                ? 'bg-tertiary-fixed text-on-tertiary-fixed hover:opacity-90'
                : 'bg-surface-low text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <Flame
              className={`w-4 h-4 shrink-0 ${
                studyStreak > 0
                  ? 'text-tertiary fill-current'
                  : 'text-on-surface-variant'
              }`}
            />
            <span className="font-mono text-[13px] font-bold tabular-nums leading-none">
              {studyStreak}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="h-10 px-2.5 sm:px-3 rounded-lg flex items-center justify-center gap-1.5 bg-primary text-on-primary text-[12px] font-semibold shadow-sm hover:opacity-95 active:scale-[0.97] transition-all whitespace-nowrap shrink-0"
          >
            {isDark ? (
              <Sun className="w-4 h-4 text-amber-300" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
            <span className="hidden sm:inline">{isDark ? 'Light' : 'Dark All'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSync}
            aria-label="Cloud Sync and Backup"
            className="w-10 h-10 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-low transition-colors"
          >
            <CloudUpload className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={onOpenProfile}
            aria-label="Study Readiness Summary"
            className="w-10 h-10 rounded-lg bg-primary-fixed text-on-primary-fixed-variant flex items-center justify-center hover:opacity-90 transition-opacity"
          >
            <User className="w-[18px] h-[18px]" />
          </button>
        </div>
      </div>
    </header>
  );
}
