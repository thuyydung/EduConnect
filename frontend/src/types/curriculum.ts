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

export interface ExpandableLesson {
  id: string;
  unitTitle: string;
  title: string;
  orderIndex: number;
  slidesJson?: string;
  exercisesJson?: string;
  lectureUrl?: string;
  recordUrl?: string;
  assignmentUrl?: string;
}

export function expandCourseLessons<T extends ExpandableLesson>(
  course: { id: string; title: string; teacherName: string },
  lessons: T[],
): T[] {
  const base = [...lessons];
  const templates = [
    { unit: 'Unit 1: Foundation & Fluency', title: 'Lesson 1: Reading & Vocabulary Basics', topic: 'Core Vocabulary & Pronunciation' },
    { unit: 'Unit 1: Foundation & Fluency', title: 'Lesson 2: Listening & Speaking Starter', topic: 'Everyday Speaking Reflex' },
    { unit: 'Unit 2: Daily Communication', title: 'Lesson 3: Speaking Part 1 Fluency', topic: 'Personal Topics & Follow-up' },
    { unit: 'Unit 2: Daily Communication', title: 'Lesson 4: Reading Skimming & Scanning', topic: 'Keywords & Paraphrasing' },
    { unit: 'Unit 3: Grammar & Sentence Structure', title: 'Lesson 5: Complex Sentences in Context', topic: 'Relative Clauses & Linking' },
    { unit: 'Unit 3: Grammar & Sentence Structure', title: 'Lesson 6: Writing Task 1 Overview', topic: 'Describing Trends & Data' },
    { unit: 'Unit 4: Academic Skills', title: 'Lesson 7: Listening Note Completion', topic: 'Predicting Answers & Distractors' },
    { unit: 'Unit 4: Academic Skills', title: 'Lesson 8: Speaking Part 2 Cue Card', topic: '2-Minute Story Structure' },
    { unit: 'Unit 5: Critical Thinking', title: 'Lesson 9: Reading True / False / Not Given', topic: 'Fact Verification Strategy' },
    { unit: 'Unit 5: Critical Thinking', title: 'Lesson 10: Writing Task 2 PEEL Body', topic: 'Argumentation & Examples' },
    { unit: 'Unit 6: Review & Practice Test', title: 'Lesson 11: Speaking Part 3 Discussion', topic: 'Academic Opinion & Hedging' },
    { unit: 'Unit 6: Review & Practice Test', title: 'Lesson 12: Final Mock Test & Review', topic: '4-Skill Assessment' },
  ];

  for (let i = base.length; i < templates.length; i++) {
    const tpl = templates[i];
    const slides: EduSlide[] = [
      {
        id: `${course.id}-gen-s1-${i}`,
        layout: 'TITLE_COVER',
        title: `${tpl.title}`,
        subtitle: `${course.title} · ${tpl.topic}`,
        points: [`Giáo viên: ${course.teacherName}`, `Chủ đề: ${tpl.unit}`],
      },
      {
        id: `${course.id}-gen-s2-${i}`,
        layout: 'BULLET_POINTS',
        title: `Trọng tâm kiến thức: ${tpl.topic}`,
        subtitle: tpl.unit,
        points: [
          `Nắm vững từ vựng & cấu trúc câu chủ chốt của ${tpl.title}.`,
          `Thực hành tương tác 1:1 trực tiếp với GV ${course.teacherName}.`,
          'Hoàn thành bài tập củng cố sau buổi học để ghi nhận tiến độ.',
        ],
      },
    ];
    const exercises: EduExercise[] = [
      {
        id: `${course.id}-gen-ex-${i}`,
        phase: 'POST_CLASS',
        title: `Bài tập: ${tpl.title}`,
        questions: [
          {
            id: `${course.id}-q1-${i}`,
            prompt: `Trọng tâm chính của "${tpl.title}" là gì?`,
            options: [
              tpl.topic,
              'Chỉ học thuộc lòng danh sách từ rời rạc',
              'Bỏ qua phần thực hành nói 1:1',
              'Không cần ôn tập sau buổi học',
            ],
            correctIndex: 0,
          },
          {
            id: `${course.id}-q2-${i}`,
            prompt: 'Sau mỗi buổi học tại EduConnect, học viên nên làm gì để giữ tiến độ?',
            options: [
              'Chờ đến cuối khóa mới xem lại',
              'Ôn slide và hoàn thành bài tập thực hành ngay sau buổi học',
              'Bỏ qua nhận xét của giáo viên',
              'Không cần làm bài tập về nhà',
            ],
            correctIndex: 1,
          },
        ],
      },
    ];
    base.push({
      id: `${course.id}-gen-lesson-${i + 1}`,
      unitTitle: tpl.unit,
      title: tpl.title,
      orderIndex: i + 1,
      slidesJson: JSON.stringify(slides),
      exercisesJson: JSON.stringify(exercises),
    } as T);
  }
  return base;
}

export function getCourseFee(titleOrLevel?: string | null): number {
  const lower = (titleOrLevel || '').toLowerCase();
  if (lower.includes('master')) return 8500000;
  if (lower.includes('intensive')) return 7200000;
  if (lower.includes('preparation')) return 6300000;
  if (lower.includes('foundation')) return 5400000;
  if (lower.includes('introduction')) return 4500000;
  return 5400000;
}

export function formatVnd(amount: number): string {
  return `${amount.toLocaleString('vi-VN')} đ`;
}

export function formatClassCode(courseId: string, classCode?: string | null): string {
  if (classCode && classCode.trim()) return classCode.trim();
  const short = (courseId || '0001').replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase() || '0001';
  return `EC.2026.${short}`;
}
