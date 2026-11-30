export type Subject = 'Physics' | 'Chemistry' | 'Mathematics';

export type ChapterStatus = 'Not Started' | 'Theory Done' | 'Mastered';

export type ExamMode = 'full' | 'sprint' | 'crash';

export type StudyHours = 1 | 2 | 4;

export type TabId = 'autopilot' | 'lookup' | 'revision' | 'syllabus' | 'doubts';

export type NcertReliance = 'Low' | 'Medium' | 'High' | 'Very High';

export type DifficultyLevel = 'Easy' | 'Easy–Mod' | 'Moderate' | 'Hard';

export interface FormulaItem {
  label: string;
  expr: string;
}

export interface Chapter {
  id: string;
  name: string;
  subject: Subject;
  classLevel: 'Class 11' | 'Class 12';
  weightage: number;
  questionsRange: string;
  effortHours: number;
  difficultyNum: 1 | 2 | 3 | 4 | 5;
  difficultyLabel: DifficultyLevel;
  ncert: NcertReliance;
  numericalRisk: string;
  prerequisites: string[];
  topics: string[];
  formulas: FormulaItem[];
  status: ChapterStatus;
  pyqsDone: boolean;
  lastRevised: string; // YYYY-MM-DD or ''
  mistakes: number;
  mistakeNotes: string[];
  notes: string;
}

export interface StudyState {
  mode: ExamMode;
  hours: StudyHours;
  theme: 'light' | 'dark';
  syncUrl: string;
  totalRevisions: number;
  activeRevisionDates: string[];
  chapters: Chapter[];
}

export interface RankedChapter extends Chapter {
  priorityScore: number;
  roiValue: number;
  roiLabel: 'Highest' | 'Very High' | 'High' | 'Moderate';
  daysSinceRevision: number | null;
  revisionUrgency: number;
}

export interface VerdictResult {
  title: string;
  reason: string;
  tone: 'primary' | 'secondary' | 'tertiary' | 'neutral';
  iconName: 'verified' | 'prereq' | 'pyq' | 'rocket' | 'schedule';
}

export interface SubjectStats {
  total: number;
  theorySum: number;
  pyqCount: number;
  theoryPct: number;
  pyqPct: number;
  masteryPct: number;
}

export interface SyllabusMetrics {
  completionPct: number;
  estimatedMarks: number;
  pyqGapCount: number;
  balanceLabel: 'Balanced' | 'Moderate' | 'Skewed';
  subjectStats: Record<Subject, SubjectStats>;
}
