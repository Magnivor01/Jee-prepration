import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { AutopilotView } from './components/AutopilotView';
import { BottomNav } from './components/BottomNav';
import { ChapterDetailModal } from './components/ChapterDetailModal';
import { CloudSyncModal } from './components/CloudSyncModal';
import { DoubtTutorView } from './components/DoubtTutorView';
import { FocusSessionModal } from './components/FocusSessionModal';
import { Header } from './components/Header';
import { LookupView } from './components/LookupView';
import { RevisionRadarView } from './components/RevisionRadarView';
import { StudyProfileModal } from './components/StudyProfileModal';
import { SyllabusTrackerView } from './components/SyllabusTrackerView';
import { useStudyStore } from './hooks/useStudyStore';
import { RankedChapter, TabId } from './types/jee';
import { computeStudyStreak, computeSyllabusMetrics, rankChapters } from './utils/priorityEngine';

export default function App() {
  const {
    state,
    storageBlocked,
    toastMessage,
    showToast,
    setMode,
    setHours,
    toggleTheme,
    setSyncUrl,
    updateChapterStatus,
    togglePyq,
    logMistake,
    resolveMistake,
    markRevisedToday,
    updateLastRevised,
    updateNotes,
    importFullState,
    resetProgress,
    restoreSampleProgress,
  } = useStudyStore();

  const [activeTab, setActiveTab] = useState<TabId>('autopilot');
  const [lookupChapterId, setLookupChapterId] = useState<string>('electro');
  const [doubtChapterId, setDoubtChapterId] = useState<string | null>(null);
  const [detailModalChapterId, setDetailModalChapterId] = useState<string | null>(null);
  const [focusChapter, setFocusChapter] = useState<RankedChapter | null>(null);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  const rankedChapters = useMemo(
    () => rankChapters(state.chapters, state.mode, state.hours),
    [state.chapters, state.mode, state.hours]
  );

  const metrics = useMemo(
    () => computeSyllabusMetrics(state.chapters),
    [state.chapters]
  );

  const overdueCount = useMemo(
    () =>
      rankedChapters.filter(
        (c) =>
          c.status === 'Mastered' &&
          c.daysSinceRevision !== null &&
          c.daysSinceRevision >= 14
      ).length,
    [rankedChapters]
  );

  const { streak: studyStreak, revisedToday } = useMemo(
    () => computeStudyStreak(state.activeRevisionDates),
    [state.activeRevisionDates]
  );

  const detailChapter = useMemo(
    () => rankedChapters.find((c) => c.id === detailModalChapterId) ?? null,
    [rankedChapters, detailModalChapterId]
  );

  function openInLookup(chapterId: string) {
    setLookupChapterId(chapterId);
    setActiveTab('lookup');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openDoubtTutor(chapterId: string) {
    setDoubtChapterId(chapterId);
    setActiveTab('doubts');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleSelectTab(tab: TabId) {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      <Header
        theme={state.theme}
        mode={state.mode}
        activeTab={activeTab}
        studyStreak={studyStreak}
        revisedToday={revisedToday}
        onToggleTheme={() => {
          toggleTheme();
          showToast(
            state.theme === 'dark' ? 'Light mode enabled' : 'Dark mode enabled'
          );
        }}
        onOpenSync={() => setSyncModalOpen(true)}
        onOpenProfile={() => setProfileModalOpen(true)}
        onNavigateTab={handleSelectTab}
      />

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-20 pb-24 lg:pb-12 flex flex-col gap-5">
        {storageBlocked && (
          <div className="rounded-xl bg-error-container text-on-error-container p-4 flex items-start gap-2.5 shadow-sm">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="flex flex-col gap-0.5">
              <span className="text-[14px] font-bold">Local Storage Restricted</span>
              <p className="text-[12px] opacity-90">
                Your browser is blocking localStorage. Changes work for this session; use
                Cloud Sync or Export JSON to save your progress.
              </p>
            </div>
          </div>
        )}

        {activeTab === 'autopilot' && (
          <AutopilotView
            mode={state.mode}
            hours={state.hours}
            rankedChapters={rankedChapters}
            allChapters={state.chapters}
            onSetMode={setMode}
            onSetHours={setHours}
            onUpdateStatus={updateChapterStatus}
            onLogMistake={(id) => logMistake(id)}
            onOpenDetail={(id) => setDetailModalChapterId(id)}
            onStartFocus={(ch) => setFocusChapter(ch)}
            onAskDoubt={openDoubtTutor}
            onShowToast={showToast}
          />
        )}

        {activeTab === 'lookup' && (
          <LookupView
            selectedId={lookupChapterId}
            rankedChapters={rankedChapters}
            allChapters={state.chapters}
            onSelectChapter={setLookupChapterId}
            onUpdateStatus={updateChapterStatus}
            onTogglePyq={togglePyq}
            onUpdateLastRevised={updateLastRevised}
            onLogMistake={(id) => logMistake(id)}
            onUpdateNotes={updateNotes}
            onAskDoubt={openDoubtTutor}
          />
        )}

        {activeTab === 'revision' && (
          <RevisionRadarView
            rankedChapters={rankedChapters}
            totalRevisions={state.totalRevisions}
            onMarkRevisedToday={markRevisedToday}
            onLogMistake={logMistake}
            onResolveMistake={resolveMistake}
            onOpenInLookup={openInLookup}
            onShowToast={showToast}
          />
        )}

        {activeTab === 'syllabus' && (
          <SyllabusTrackerView
            rankedChapters={rankedChapters}
            metrics={metrics}
            onUpdateStatus={updateChapterStatus}
            onTogglePyq={togglePyq}
            onOpenInLookup={openInLookup}
          />
        )}

        {activeTab === 'doubts' && (
          <DoubtTutorView
            chapters={state.chapters}
            examMode={state.mode}
            initialChapterId={doubtChapterId}
            onShowToast={showToast}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        overdueCount={overdueCount}
        onSelectTab={handleSelectTab}
      />

      {/* Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-inverse-surface text-inverse-on-surface px-4 py-2.5 rounded-full shadow-lg text-[13px] font-semibold flex items-center gap-2 whitespace-nowrap"
        >
          <CheckCircle2 className="w-4 h-4 text-secondary" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Modals */}
      <ChapterDetailModal
        chapter={detailChapter}
        allChapters={state.chapters}
        onClose={() => setDetailModalChapterId(null)}
        onUpdateStatus={updateChapterStatus}
        onTogglePyq={togglePyq}
        onOpenInLookup={openInLookup}
      />

      <FocusSessionModal
        chapter={focusChapter}
        plannedHours={state.hours}
        onClose={() => setFocusChapter(null)}
        onCompleteStatus={updateChapterStatus}
        onTogglePyq={togglePyq}
        onShowToast={showToast}
      />

      <CloudSyncModal
        open={syncModalOpen}
        state={state}
        onClose={() => setSyncModalOpen(false)}
        onSetSyncUrl={setSyncUrl}
        onImportState={importFullState}
        onResetProgress={resetProgress}
        onRestoreDemo={restoreSampleProgress}
        onShowToast={showToast}
      />

      <StudyProfileModal
        open={profileModalOpen}
        mode={state.mode}
        metrics={metrics}
        totalRevisions={state.totalRevisions}
        overdueCount={overdueCount}
        studyStreak={studyStreak}
        revisedToday={revisedToday}
        onClose={() => setProfileModalOpen(false)}
        onOpenSync={() => setSyncModalOpen(true)}
        onNavigateTab={handleSelectTab}
      />
    </div>
  );
}
