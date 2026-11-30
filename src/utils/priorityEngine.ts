import { getLocalIsoDate } from '../data/syllabus';
import {
  Chapter,
  ExamMode,
  RankedChapter,
  StudyHours,
  Subject,
  SubjectStats,
  SyllabusMetrics,
  VerdictResult,
} from '../types/jee';

export function computeStudyStreak(activeRevisionDates: string[]): {
  streak: number;
  revisedToday: boolean;
} {
  const dateSet = new Set(activeRevisionDates.filter(Boolean));
  const today = getLocalIsoDate(0);
  const yesterday = getLocalIsoDate(-1);

  const revisedToday = dateSet.has(today);
  let offset = revisedToday ? 0 : dateSet.has(yesterday) ? -1 : null;

  if (offset === null) {
    return { streak: 0, revisedToday: false };
  }

  let streak = 0;
  while (dateSet.has(getLocalIsoDate(offset))) {
    streak += 1;
    offset -= 1;
  }

  return { streak, revisedToday };
}

export function daysSinceRevised(lastRevised: string): number | null {
  if (!lastRevised) return null;
  const parts = lastRevised.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const revised = new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
  const now = new Date();
  now.setHours(12, 0, 0, 0);
  const diff = Math.round((now.getTime() - revised.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(0, diff);
}

export function formatDaysAgo(days: number | null): string {
  if (days === null) return 'Not revised';
  if (days === 0) return 'Today';
  return `${days}d ago`;
}

export function calcPriorityScore(
  ch: Chapter,
  allChapters: Chapter[],
  mode: ExamMode,
  hours: StudyHours
): number {
  const map = new Map(allChapters.map((c) => [c.id, c]));
  let score = ch.weightage * 7.5;

  if (ch.status === 'Not Started') score += 18;
  else if (ch.status === 'Theory Done') score += 10;
  else score -= 35;

  if (!ch.pyqsDone) score += 12;
  else score -= 10;

  const roi = ch.weightage / Math.max(1, ch.effortHours);
  score += roi * 8;

  if (ch.ncert === 'High' || ch.ncert === 'Very High') {
    score += mode === 'crash' ? 14 : mode === 'sprint' ? 9 : 5;
  }

  if (mode === 'crash' && ch.effortHours <= 3) score += 10;
  if (mode === 'sprint' && ch.status === 'Theory Done') score += 8;

  const unfinishedPrereqs = ch.prerequisites.filter((pid) => {
    const p = map.get(pid);
    return p && p.status === 'Not Started';
  });
  if (unfinishedPrereqs.length > 0) score -= 22;

  const unlocksOthers = allChapters.some(
    (other) => other.prerequisites.includes(ch.id) && other.status !== 'Mastered'
  );
  if (unlocksOthers && ch.status === 'Not Started') score += 16;

  score += Math.min(ch.mistakes * 6, 18);

  if (hours === 1 && ch.effortHours > 4) score -= 6;
  if (hours === 4 && ch.effortHours >= 4) score += 4;

  return Math.max(10, Math.min(99, Math.round(score)));
}

export function calcRevisionUrgency(ch: Chapter): number {
  const days = daysSinceRevised(ch.lastRevised);
  let urgency = ch.weightage * 4;
  if (days !== null) {
    urgency += Math.min(days * 2.4, 42);
  } else if (ch.status !== 'Not Started') {
    urgency += 20;
  }
  if (ch.status === 'Mastered' && days !== null && days >= 14) {
    urgency += 15;
  }
  urgency += Math.min(ch.mistakes * 25, 50);
  if (!ch.pyqsDone && ch.status !== 'Not Started') {
    urgency += 10;
  }
  return Math.max(12, Math.min(99, Math.round(urgency)));
}

export function rankChapters(
  chapters: Chapter[],
  mode: ExamMode,
  hours: StudyHours
): RankedChapter[] {
  return chapters
    .map((ch) => {
      const roiValue = ch.weightage / Math.max(1, ch.effortHours);
      const roiLabel: RankedChapter['roiLabel'] =
        roiValue >= 2.0
          ? 'Highest'
          : roiValue >= 1.65
          ? 'Very High'
          : roiValue >= 1.3
          ? 'High'
          : 'Moderate';

      return {
        ...ch,
        priorityScore: calcPriorityScore(ch, chapters, mode, hours),
        roiValue,
        roiLabel,
        daysSinceRevision: daysSinceRevised(ch.lastRevised),
        revisionUrgency: calcRevisionUrgency(ch),
      };
    })
    .sort((a, b) => b.priorityScore - a.priorityScore);
}

export function getPriorityReasons(ch: Chapter, allChapters: Chapter[]): string[] {
  const reasons: string[] = [];
  const expectedQs = (ch.weightage / 3).toFixed(1);
  reasons.push(`High exam yield: ${ch.weightage}% weightage (~${expectedQs} Qs/shift).`);

  if (ch.status === 'Not Started') {
    reasons.push('Unstarted chapter with strong score-boosting potential.');
  } else if (ch.status === 'Theory Done') {
    reasons.push('Theory complete — solve PYQs now to lock in marks.');
  } else {
    reasons.push('Mastered chapter ready for spaced-repetition polish.');
  }

  const unlocks = allChapters.filter(
    (other) => other.prerequisites.includes(ch.id) && other.status !== 'Mastered'
  );
  if (unlocks.length > 0) {
    reasons.push(`Prerequisite boost: unlocks ${unlocks.map((u) => u.name).join(', ')}.`);
  }

  if (ch.ncert === 'High' || ch.ncert === 'Very High') {
    reasons.push('High NCERT reliance: fast, predictable questions.');
  }

  if (ch.mistakes > 0) {
    reasons.push(`${ch.mistakes} logged mock mistake(s) need targeted review.`);
  }

  return reasons.slice(0, 3);
}

export function computeVerdict(ch: Chapter, allChapters: Chapter[]): VerdictResult {
  const map = new Map(allChapters.map((c) => [c.id, c]));
  const incompletePrereqId = ch.prerequisites.find((pid) => {
    const p = map.get(pid);
    return p && p.status !== 'Mastered';
  });

  if (ch.status === 'Mastered') {
    return {
      title: 'Mastered — Revise',
      reason: 'Keep it sharp with a quick 15-min formula & mistake-log scan.',
      tone: 'primary',
      iconName: 'verified',
    };
  }

  if (incompletePrereqId) {
    const prereqName = map.get(incompletePrereqId)?.name ?? incompletePrereqId;
    return {
      title: 'Finish Prerequisite First',
      reason: `Complete "${prereqName}" first so this chapter clicks effortlessly.`,
      tone: 'tertiary',
      iconName: 'prereq',
    };
  }

  if (ch.status === 'Theory Done' && !ch.pyqsDone) {
    return {
      title: 'Solve PYQs First',
      reason: 'Theory is underway — jump straight into the last 5 years of JEE Main PYQs now.',
      tone: 'tertiary',
      iconName: 'pyq',
    };
  }

  const roi = ch.weightage / Math.max(1, ch.effortHours);
  if (roi >= 1.5) {
    return {
      title: 'Do Now — High ROI',
      reason: `Prerequisites are clear and ${ch.questionsRange} per shift makes this a top score booster.`,
      tone: 'secondary',
      iconName: 'rocket',
    };
  }

  return {
    title: 'Schedule in Deep Block',
    reason: 'Best tackled during a 4-hour deep-work block after higher-ROI quick wins.',
    tone: 'neutral',
    iconName: 'schedule',
  };
}

export function computeSyllabusMetrics(chapters: Chapter[]): SyllabusMetrics {
  const subjects: Subject[] = ['Physics', 'Chemistry', 'Mathematics'];
  const raw: Record<Subject, { total: number; theorySum: number; pyqCount: number }> = {
    Physics: { total: 0, theorySum: 0, pyqCount: 0 },
    Chemistry: { total: 0, theorySum: 0, pyqCount: 0 },
    Mathematics: { total: 0, theorySum: 0, pyqCount: 0 },
  };

  let completedScore = 0;
  let marksSecured = 0;
  let pyqGapCount = 0;
  const totalWeightage = chapters.reduce((acc, c) => acc + c.weightage, 0) || 1;

  for (const ch of chapters) {
    const bucket = raw[ch.subject];
    bucket.total += 1;

    let theoryFactor = 0;
    if (ch.status === 'Theory Done') {
      theoryFactor = 0.6;
      completedScore += 0.5;
      bucket.theorySum += 0.6;
    } else if (ch.status === 'Mastered') {
      theoryFactor = 1.0;
      completedScore += 1.0;
      bucket.theorySum += 1.0;
    }

    const pyqFactor = ch.pyqsDone ? 1.0 : 0.0;
    if (ch.pyqsDone) {
      bucket.pyqCount += 1;
    } else {
      pyqGapCount += 1;
    }

    const chapterMastery = theoryFactor * 0.6 + pyqFactor * 0.4;
    marksSecured += (ch.weightage / totalWeightage) * 300 * chapterMastery;
  }

  const subjectStats = {} as Record<Subject, SubjectStats>;
  const masteryPcts: number[] = [];

  for (const subj of subjects) {
    const s = raw[subj];
    const denom = Math.max(1, s.total);
    const theoryPct = Math.round((s.theorySum / denom) * 100);
    const pyqPct = Math.round((s.pyqCount / denom) * 100);
    const masteryPct = Math.round(((s.theorySum * 0.6 + s.pyqCount * 0.4) / denom) * 100);
    masteryPcts.push(masteryPct);
    subjectStats[subj] = {
      total: s.total,
      theorySum: s.theorySum,
      pyqCount: s.pyqCount,
      theoryPct,
      pyqPct,
      masteryPct,
    };
  }

  const spread = Math.max(...masteryPcts) - Math.min(...masteryPcts);
  const balanceLabel: SyllabusMetrics['balanceLabel'] =
    spread <= 15 ? 'Balanced' : spread <= 30 ? 'Moderate' : 'Skewed';

  return {
    completionPct: Math.round((completedScore / Math.max(1, chapters.length)) * 100),
    estimatedMarks: Math.round(marksSecured),
    pyqGapCount,
    balanceLabel,
    subjectStats,
  };
}
