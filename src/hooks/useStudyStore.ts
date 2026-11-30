import { useCallback, useEffect, useRef, useState } from 'react';
import { createDefaultChapters, createDefaultState, getLocalIsoDate } from '../data/syllabus';
import { ChapterStatus, ExamMode, StudyHours, StudyState } from '../types/jee';

const STORAGE_KEY = 'jee_autopilot_state_v2';
const THEME_KEY = 'jee_autopilot_theme';

function safeGet(key: string): { value: string | null; blocked: boolean } {
  try {
    return { value: localStorage.getItem(key), blocked: false };
  } catch {
    return { value: null, blocked: true };
  }
}

function safeSet(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function addActiveDate(dates: string[], dateStr: string): string[] {
  if (!dateStr || dates.includes(dateStr)) return dates;
  return [...dates, dateStr];
}

function loadInitialState(): { state: StudyState; blocked: boolean } {
  const defaults = createDefaultState();
  const saved = safeGet(STORAGE_KEY);
  const savedTheme = safeGet(THEME_KEY);
  let blocked = saved.blocked || savedTheme.blocked;

  let merged = defaults;
  if (saved.value) {
    try {
      const parsed = JSON.parse(saved.value) as Partial<StudyState>;
      if (parsed && Array.isArray(parsed.chapters) && parsed.chapters.length > 0) {
        merged = {
          ...defaults,
          ...parsed,
          activeRevisionDates: Array.isArray(parsed.activeRevisionDates)
            ? parsed.activeRevisionDates
            : defaults.activeRevisionDates,
        };
      }
    } catch {
      // Keep default state on corrupt JSON
    }
  } else {
    if (!safeSet(STORAGE_KEY, JSON.stringify(defaults))) {
      blocked = true;
    }
  }

  if (savedTheme.value === 'dark' || savedTheme.value === 'light') {
    merged = { ...merged, theme: savedTheme.value };
  }

  return { state: merged, blocked };
}

export function useStudyStore() {
  const initialRef = useRef<{ state: StudyState; blocked: boolean } | null>(null);
  if (!initialRef.current) {
    initialRef.current = loadInitialState();
  }

  const [state, setState] = useState<StudyState>(initialRef.current.state);
  const [storageBlocked, setStorageBlocked] = useState<boolean>(initialRef.current.blocked);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2400);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.theme === 'dark');
  }, [state.theme]);

  const persist = useCallback((next: StudyState) => {
    const ok = safeSet(STORAGE_KEY, JSON.stringify(next));
    if (!ok) setStorageBlocked(true);
  }, []);

  const updateState = useCallback(
    (updater: (prev: StudyState) => StudyState) => {
      setState((prev) => {
        const next = updater(prev);
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const setMode = useCallback(
    (mode: ExamMode) => {
      updateState((prev) => ({ ...prev, mode }));
    },
    [updateState]
  );

  const setHours = useCallback(
    (hours: StudyHours) => {
      updateState((prev) => ({ ...prev, hours }));
    },
    [updateState]
  );

  const toggleTheme = useCallback(() => {
    updateState((prev) => {
      const nextTheme = prev.theme === 'dark' ? 'light' : 'dark';
      safeSet(THEME_KEY, nextTheme);
      return { ...prev, theme: nextTheme };
    });
  }, [updateState]);

  const setSyncUrl = useCallback(
    (syncUrl: string) => {
      updateState((prev) => ({ ...prev, syncUrl }));
    },
    [updateState]
  );

  const updateChapterStatus = useCallback(
    (id: string, status: ChapterStatus) => {
      const today = getLocalIsoDate(0);
      updateState((prev) => ({
        ...prev,
        activeRevisionDates:
          status !== 'Not Started'
            ? addActiveDate(prev.activeRevisionDates, today)
            : prev.activeRevisionDates,
        chapters: prev.chapters.map((ch) =>
          ch.id === id
            ? {
                ...ch,
                status,
                lastRevised:
                  status !== 'Not Started' && !ch.lastRevised ? today : ch.lastRevised,
              }
            : ch
        ),
      }));
    },
    [updateState]
  );

  const togglePyq = useCallback(
    (id: string) => {
      const today = getLocalIsoDate(0);
      updateState((prev) => {
        const target = prev.chapters.find((c) => c.id === id);
        const markingSolved = target ? !target.pyqsDone : false;
        return {
          ...prev,
          activeRevisionDates: markingSolved
            ? addActiveDate(prev.activeRevisionDates, today)
            : prev.activeRevisionDates,
          chapters: prev.chapters.map((ch) =>
            ch.id === id ? { ...ch, pyqsDone: !ch.pyqsDone } : ch
          ),
        };
      });
    },
    [updateState]
  );

  const logMistake = useCallback(
    (id: string, note?: string) => {
      updateState((prev) => ({
        ...prev,
        chapters: prev.chapters.map((ch) => {
          if (ch.id !== id) return ch;
          const trimmed = note?.trim();
          const nextNotes = trimmed ? [...ch.mistakeNotes, trimmed] : ch.mistakeNotes;
          return {
            ...ch,
            mistakes: ch.mistakes + 1,
            mistakeNotes: nextNotes,
          };
        }),
      }));
    },
    [updateState]
  );

  const resolveMistake = useCallback(
    (id: string) => {
      updateState((prev) => ({
        ...prev,
        chapters: prev.chapters.map((ch) =>
          ch.id === id ? { ...ch, mistakes: 0, mistakeNotes: [] } : ch
        ),
      }));
    },
    [updateState]
  );

  const markRevisedToday = useCallback(
    (id: string) => {
      const today = getLocalIsoDate(0);
      updateState((prev) => ({
        ...prev,
        totalRevisions: prev.totalRevisions + 1,
        activeRevisionDates: addActiveDate(prev.activeRevisionDates, today),
        chapters: prev.chapters.map((ch) =>
          ch.id === id ? { ...ch, lastRevised: today } : ch
        ),
      }));
    },
    [updateState]
  );

  const updateLastRevised = useCallback(
    (id: string, dateStr: string) => {
      updateState((prev) => ({
        ...prev,
        activeRevisionDates: dateStr
          ? addActiveDate(prev.activeRevisionDates, dateStr)
          : prev.activeRevisionDates,
        chapters: prev.chapters.map((ch) =>
          ch.id === id ? { ...ch, lastRevised: dateStr } : ch
        ),
      }));
    },
    [updateState]
  );

  const updateNotes = useCallback(
    (id: string, notes: string) => {
      updateState((prev) => ({
        ...prev,
        chapters: prev.chapters.map((ch) => (ch.id === id ? { ...ch, notes } : ch)),
      }));
    },
    [updateState]
  );

  const importFullState = useCallback(
    (incoming: Partial<StudyState>) => {
      if (!incoming || !Array.isArray(incoming.chapters) || incoming.chapters.length === 0) {
        return false;
      }
      updateState((prev) => ({
        ...prev,
        ...incoming,
        activeRevisionDates: Array.isArray(incoming.activeRevisionDates)
          ? incoming.activeRevisionDates
          : prev.activeRevisionDates,
        chapters: incoming.chapters!,
      }));
      return true;
    },
    [updateState]
  );

  const resetProgress = useCallback(() => {
    updateState((prev) => ({
      ...prev,
      totalRevisions: 0,
      activeRevisionDates: [],
      chapters: createDefaultChapters().map((c) => ({
        ...c,
        status: 'Not Started',
        pyqsDone: false,
        lastRevised: '',
        mistakes: 0,
        mistakeNotes: [],
        notes: '',
      })),
    }));
  }, [updateState]);

  const restoreSampleProgress = useCallback(() => {
    const defaults = createDefaultState();
    updateState((prev) => ({
      ...defaults,
      theme: prev.theme,
      syncUrl: prev.syncUrl,
    }));
  }, [updateState]);

  return {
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
  };
}
