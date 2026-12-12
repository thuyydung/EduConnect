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

function buildSupplementalSlides(
  course: { id: string; title: string; teacherName: string },
  lessonId: string,
  unitTitle: string,
  lessonTitle: string,
  topic: string,
  idx: number,
): EduSlide[] {
  return [
    {
      id: `${course.id}-${lessonId}-s1-${idx}`,
      layout: 'TITLE_COVER',
      title: lessonTitle,
      subtitle: `${course.title} · ${topic}`,
      points: [`Giáo viên: ${course.teacherName}`, `Chủ đề: ${unitTitle}`, `Mục tiêu: Làm chủ ${topic}`],
    },
    {
      id: `${course.id}-${lessonId}-s2-${idx}`,
      layout: 'BULLET_POINTS',
      title: `Từ vựng & Cụm diễn đạt trọng tâm`,
      subtitle: topic,
      points: [
        'Collocations học thuật thường gặp trong giao tiếp & bài thi IELTS.',
        'Cụm từ nối (Linking devices): Furthermore, In contrast, As a result.',
        'Cách paraphrase từ khóa để tránh lặp từ trong Speaking & Writing.',
        'Phát âm chuẩn trọng âm từ và ngữ điệu tự nhiên theo ngữ cảnh.',
      ],
      note: 'Ghi chú lại 5–7 cụm từ mới vào sổ tay cá nhân trước khi thực hành.',
    },
    {
      id: `${course.id}-${lessonId}-s3-${idx}`,
      layout: 'BULLET_POINTS',
      title: `Cấu trúc câu & Công thức áp dụng`,
      subtitle: `${unitTitle} — Mẫu câu chuẩn Band cao`,
      points: [
        'Mở rộng ý bằng mệnh đề quan hệ (which, who, where) và mệnh đề trạng ngữ.',
        'Cấu trúc đưa ra quan điểm: From my perspective / It is undeniable that...',
        'Kết hợp ví dụ thực tế (For instance / A clear illustration of this is...).',
      ],
    },
    {
      id: `${course.id}-${lessonId}-s4-${idx}`,
      layout: 'BULLET_POINTS',
      title: `Ví dụ & Bài mẫu thực tế`,
      subtitle: `${topic} — Ứng dụng trong giao tiếp & bài thi`,
      points: [
        'Sample 1: "In modern society, mastering communication skills plays a pivotal role in career advancement."',
        'Sample 2: "From my perspective, combining daily practice with targeted feedback accelerates fluency."',
        'Luyện đọc to, ngắt nghỉ đúng cụm (chunking) và nhấn trọng âm từ khóa.',
      ],
    },
    {
      id: `${course.id}-${lessonId}-s5-${idx}`,
      layout: 'BULLET_POINTS',
      title: `Chiến lược làm bài & Lỗi thường gặp`,
      subtitle: 'Lưu ý thực chiến từ giáo viên',
      points: [
        'Tránh trả lời quá ngắn hoặc học thuộc lòng thiếu tự nhiên.',
        'Kiểm tra sự hòa hợp chủ ngữ - động từ và thì của động từ (Tense consistency).',
        'Phân bổ thời gian hợp lý: 30% lập dàn ý, 55% triển khai, 15% rà soát lỗi.',
      ],
    },
    {
      id: `${course.id}-${lessonId}-s6-${idx}`,
      layout: 'BULLET_POINTS',
      title: `Hoạt động phản xạ nhanh 1:1`,
      subtitle: 'Thực hành trực tiếp cùng giáo viên',
      points: [
        `Trả lời 3 câu hỏi tình huống xoay quanh chủ đề "${topic}" trong 45 giây/câu.`,
        'Tự nhận diện và sửa ngay 2 lỗi ngữ pháp hoặc phát âm phổ biến.',
        'Ghi âm câu trả lời mẫu để đối chiếu sự tiến bộ sau buổi học.',
      ],
    },
    {
      id: `${course.id}-${lessonId}-s7-${idx}`,
      layout: 'KEY_TAKEAWAY',
      title: `Tổng kết & Thực hành 1:1`,
      subtitle: lessonTitle,
      points: [
        `Tương tác phản xạ trực tiếp 1:1 cùng GV ${course.teacherName}.`,
        'Hoàn thành đủ bài tập Pre-class và Post-class để hệ thống chấm điểm tự động.',
        'Xem lại bản ghi bài học (Record) nếu cần ôn tập trước buổi kế tiếp.',
      ],
      note: 'Chuẩn bị 2 câu hỏi thắc mắc để trao đổi đầu buổi học tiếp theo.',
    },
  ];
}

function buildSupplementalExercises(
  course: { id: string; title: string },
  lessonId: string,
  lessonTitle: string,
  topic: string,
  idx: number,
): EduExercise[] {
  return [
    {
      id: `${course.id}-${lessonId}-pre-${idx}`,
      phase: 'PRE_CLASS',
      title: `Pre-class Warm-up: ${lessonTitle}`,
      questions: [
        {
          id: `${course.id}-${lessonId}-pq1-${idx}`,
          prompt: `Trọng tâm chính của "${lessonTitle}" là gì?`,
          options: [
            topic,
            'Chỉ đọc lướt không cần ghi chú từ vựng',
            'Bỏ qua phần thực hành nói 1:1 với giáo viên',
            'Chỉ học ngữ pháp rời rạc không theo ngữ cảnh',
          ],
          correctIndex: 0,
        },
        {
          id: `${course.id}-${lessonId}-pq2-${idx}`,
          prompt: 'Từ nối nào phù hợp nhất để bổ sung thêm một luận điểm đồng tình?',
          options: [
            'However',
            'Furthermore',
            'On the contrary',
            'Despite',
          ],
          correctIndex: 1,
        },
        {
          id: `${course.id}-${lessonId}-pq3-${idx}`,
          prompt: 'Kỹ thuật Paraphrase hiệu quả trong IELTS giúp cải thiện tiêu chí nào?',
          options: [
            'Lexical Resource (Vốn từ vựng)',
            'Chỉ tăng tốc độ viết tay',
            'Giảm số lượng câu hỏi trong đề',
            'Không ảnh hưởng đến điểm số',
          ],
          correctIndex: 0,
        },
      ],
    },
    {
      id: `${course.id}-${lessonId}-post-${idx}`,
      phase: 'POST_CLASS',
      title: `Post-class Practice: ${lessonTitle}`,
      questions: [
        {
          id: `${course.id}-${lessonId}-oq1-${idx}`,
          prompt: 'Cấu trúc nào phù hợp để đưa ra ví dụ minh họa cho luận điểm?',
          options: [
            'In conclusion, ...',
            'A clear illustration of this is ...',
            'To be honest, I forget ...',
            'Regardless of ...',
          ],
          correctIndex: 1,
        },
        {
          id: `${course.id}-${lessonId}-oq2-${idx}`,
          prompt: 'Để tránh lỗi mất điểm đáng tiếc sau khi hoàn thành bài viết/nói, bạn nên dành 15% thời gian cuối để làm gì?',
          options: [
            'Xóa toàn bộ bài làm viết lại từ đầu',
            'Rà soát thì động từ, số ít/số nhiều và lỗi chính tả',
            'Đọc thêm đề bài của môn khác',
            'Nộp bài ngay không cần kiểm tra',
          ],
          correctIndex: 1,
        },
        {
          id: `${course.id}-${lessonId}-oq3-${idx}`,
          prompt: 'Sau mỗi buổi học tại EduConnect, học viên nên làm gì để giữ vững tiến độ?',
          options: [
            'Chờ đến cuối khóa mới mở lại slide',
            'Ôn lại 5 slide trọng tâm và hoàn thành bài tập Post-class ngay',
            'Bỏ qua góp ý sửa lỗi của giáo viên',
            'Chỉ tham gia lớp mà không cần luyện tập thêm',
          ],
          correctIndex: 1,
        },
      ],
    },
  ];
}

export function expandCourseLessons<T extends ExpandableLesson>(
  course: { id: string; title: string; teacherName: string },
  lessons: T[],
): T[] {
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

  const enrichedBase: T[] = lessons.map((lesson, idx) => {
    const tpl = templates[idx % templates.length];
    const parsedSlides = safeParseJson<EduSlide[]>(lesson.slidesJson, []);
    const existingSlides = Array.isArray(parsedSlides) ? parsedSlides : [];
    const parsedExercises = safeParseJson<EduExercise[]>(lesson.exercisesJson, []);
    const existingExercises = Array.isArray(parsedExercises) ? parsedExercises : [];
    const extraSlides = buildSupplementalSlides(course, lesson.id, lesson.unitTitle || tpl.unit, lesson.title || tpl.title, tpl.topic, idx);
    const extraExercises = buildSupplementalExercises(course, lesson.id, lesson.title || tpl.title, tpl.topic, idx);

    const mergedSlides = existingSlides.length >= 7
      ? existingSlides
      : [...existingSlides, ...extraSlides.slice(existingSlides.length)];
    const mergedExercises = existingExercises.length >= 2
      ? existingExercises
      : [...existingExercises, ...extraExercises.slice(existingExercises.length)];

    return {
      ...lesson,
      slidesJson: JSON.stringify(mergedSlides),
      exercisesJson: JSON.stringify(mergedExercises),
    } as T;
  });

  for (let i = enrichedBase.length; i < templates.length; i++) {
    const tpl = templates[i];
    const lessonId = `gen-lesson-${i + 1}`;
    const slides = buildSupplementalSlides(course, lessonId, tpl.unit, tpl.title, tpl.topic, i);
    const exercises = buildSupplementalExercises(course, lessonId, tpl.title, tpl.topic, i);
    enrichedBase.push({
      id: `${course.id}-${lessonId}`,
      unitTitle: tpl.unit,
      title: tpl.title,
      orderIndex: i + 1,
      slidesJson: JSON.stringify(slides),
      exercisesJson: JSON.stringify(exercises),
    } as T);
  }
  return enrichedBase;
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
