export type SlideLayout = 'TITLE_COVER' | 'BULLET_POINTS' | 'KEY_TAKEAWAY';

export interface EduSlide {
  id: string;
  layout: SlideLayout;
  title: string;
  subtitle?: string;
  points: string[];
  note?: string;
}

export type ExercisePhase = 'PRE_CLASS' | 'POST_CLASS';

export interface EduQuestion {
  id: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
}

export interface EduExercise {
  id: string;
  phase: ExercisePhase;
  title: string;
  questions: EduQuestion[];
}

export interface CourseLevel {
  id: string;
  name: string;
  targetRange?: string | null;
  description?: string | null;
  lessonCount: number;
}

export interface LevelLesson {
  id: string;
  unitTitle: string;
  title: string;
  orderIndex: number;
  slidesJson: string;
  exercisesJson: string;
}

export function safeParseJson<T>(raw: string | undefined | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
