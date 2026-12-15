export type SpeakingMode = 'read_aloud' | 'free_speak';

export interface WordMatchItem {
  word: string;
  matched: boolean;
}

export interface SpeakingErrorItem {
  issue: string;
  correction: string;
  explanationVi: string;
}

export interface SpeakingEvaluationResult {
  overallScore: number;
  pronunciationScore: number;
  grammarScore: number;
  fluencyScore: number;
  wpm: number;
  matchPercent: number;
  wordMatches: WordMatchItem[];
  translationVi: string;
  correctedSentence: string;
  feedbackVi: string;
  errors: SpeakingErrorItem[];
  betterSuggestion: string;
  source: 'qwen' | 'local';
}

export interface SpeakingTopicPreset {
  id: string;
  title: string;
  level: string;
  readAloudSentences: string[];
  freeSpeakPrompt: string;
  sampleAnswer: string;
}

const LOCAL_QWEN_URL =
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_LOCAL_QWEN_URL ||
  'http://127.0.0.1:8765';

export const SPEAKING_TOPICS: SpeakingTopicPreset[] = [
  {
    id: 'greetings',
    title: 'Everyday Greetings & Self-Introduction',
    level: 'Introduction · CEFR A1-A2',
    readAloudSentences: [
      'Good morning! My name is Minh, and I am very excited to practice English with you today.',
      'I usually wake up at seven o clock, have a quick breakfast, and review my vocabulary.',
      'Could you please repeat that sentence more slowly so I can pronounce it clearly?',
    ],
    freeSpeakPrompt: 'Tell me about your daily routine and what you enjoy doing in your free time.',
    sampleAnswer:
      'In the morning, I usually get up early, have breakfast with my family, and study English for thirty minutes. In my free time, I enjoy listening to music and watching short English videos.',
  },
  {
    id: 'hobbies',
    title: 'Hobbies, Travel & Lifestyle',
    level: 'Foundation · CEFR B1',
    readAloudSentences: [
      'Traveling to new places helps me broaden my horizons and learn about different cultures.',
      'Although I have a busy schedule during the week, I always make time for reading books.',
      'I prefer studying in a quiet environment because it allows me to stay focused for longer.',
    ],
    freeSpeakPrompt: 'Describe a place you would like to visit and explain why it interests you.',
    sampleAnswer:
      'I would love to visit Da Nang because it has beautiful beaches, friendly people, and delicious local food. Spending a weekend there would be a great way to relax after work.',
  },
  {
    id: 'ielts_part1',
    title: 'IELTS Speaking Part 1 & 2 Fluency',
    level: 'Intensive · CEFR B2+',
    readAloudSentences: [
      'A clear illustration of this is how technology has transformed the way students learn languages online.',
      'From my perspective, consistent daily practice matters far more than memorizing long lists of words.',
      'Whenever I encounter an unfamiliar expression, I try to guess its meaning from the surrounding context.',
    ],
    freeSpeakPrompt: 'Do you think learning one-on-one online is more effective than studying in a large class? Why?',
    sampleAnswer:
      'Yes, I believe one-on-one online lessons are much more effective because the teacher can tailor the pace to my needs and give immediate feedback on my pronunciation and grammar.',
  },
];

function normalizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9'\s]/g, ' ')
    .split(/\s+/)
    .map(w => w.trim())
    .filter(Boolean);
}

export function computePronunciationMatch(targetText: string, spokenText: string): {
  wordMatches: WordMatchItem[];
  matchPercent: number;
} {
  const rawTokens = targetText.trim().split(/\s+/).filter(Boolean);
  const spokenSet = new Set(normalizeWords(spokenText));
  if (rawTokens.length === 0) {
    return { wordMatches: [], matchPercent: spokenText.trim() ? 80 : 0 };
  }
  const wordMatches = rawTokens.map(token => {
    const clean = token.toLowerCase().replace(/[^a-z0-9']/g, '');
    return {
      word: token,
      matched: clean ? spokenSet.has(clean) : true,
    };
  });
  const matchedCount = wordMatches.filter(w => w.matched).length;
  const matchPercent = Math.round((matchedCount / wordMatches.length) * 100);
  return { wordMatches, matchPercent };
}

function buildLocalFallbackEvaluation(
  targetText: string,
  spokenText: string,
  mode: SpeakingMode,
  durationSeconds: number,
): SpeakingEvaluationResult {
  const words = normalizeWords(spokenText);
  const mins = Math.max(durationSeconds / 60, 0.08);
  const wpm = Math.min(220, Math.round(words.length / mins));
  const { wordMatches, matchPercent } = computePronunciationMatch(targetText, spokenText);

  const errors: SpeakingErrorItem[] = [];
  let correctedSentence = spokenText.trim();
  if (/\bwant\s+to\s+(school|work|bed|class|university|hospital|market|church)\b/i.test(correctedSentence)) {
    correctedSentence = correctedSentence.replace(
      /\bwant\s+to\s+(school|work|bed|class|university|hospital|market|church)\b/gi,
      'want to go to $1',
    );
    errors.push({
      issue: 'Thiếu động từ sau "want to" (want to + danh từ nơi chốn)',
      correction: correctedSentence,
      explanationVi: 'Sau "want to" cần có động từ nguyên mẫu (ví dụ: "want to go to school"), không nối thẳng với danh từ nơi chốn.',
    });
  }
  if (/\bi\s+is\b|\bhe\s+are\b|\bshe\s+are\b/i.test(spokenText)) {
    correctedSentence = correctedSentence
      .replace(/\bi\s+is\b/gi, 'I am')
      .replace(/\bhe\s+are\b/gi, 'he is')
      .replace(/\bshe\s+are\b/gi, 'she is');
    errors.push({
      issue: 'Chưa hòa hợp chủ ngữ - động từ (Subject-Verb Agreement)',
      correction: 'I am / He is / She is',
      explanationVi: 'Chú ý chia đúng động từ to-be theo chủ ngữ khi nói.',
    });
  }
  if (mode === 'read_aloud') {
    const missed = wordMatches.filter(w => !w.matched).map(w => w.word).slice(0, 5);
    if (missed.length > 0) {
      errors.push({
        issue: `Thiếu hoặc phát âm chưa rõ từ: ${missed.join(', ')}`,
        correction: targetText,
        explanationVi: 'Hãy bấm "Nghe mẫu" ở tốc độ 0.75x và nhấn rõ các âm cuối của những từ này.',
      });
    }
  } else if (words.length < 6 && errors.length === 0) {
    errors.push({
      issue: 'Câu nói hơi ngắn',
      correction: 'Hãy mở rộng thêm ý (ví dụ: "because..." hoặc thời gian/nơi chốn).',
      explanationVi: 'Trong Speaking, câu đầy đủ chủ-vị và có thêm lý do sẽ tự nhiên và đạt điểm cao hơn.',
    });
  }

  const pronunciationScore =
    mode === 'read_aloud'
      ? Number(Math.max(4, Math.min(10, 3.5 + (matchPercent / 100) * 6.5)).toFixed(1))
      : Number(Math.max(6.5, Math.min(9.5, 6.8 + Math.min(words.length, 25) * 0.09)).toFixed(1));
  const fluencyScore = Number(
    Math.max(5, Math.min(9.8, wpm >= 90 && wpm <= 165 ? 8.6 : wpm >= 60 ? 7.6 : 6.2)).toFixed(1),
  );
  const grammarScore = Number(Math.max(5.0, 8.8 - errors.length * 1.4).toFixed(1));
  const overallScore = Number(((pronunciationScore + fluencyScore + grammarScore) / 3).toFixed(1));

  const feedbackVi =
    mode === 'read_aloud'
      ? `Bạn đọc khớp ${matchPercent}% từ khóa của câu mẫu với tốc độ ${wpm} từ/phút.`
      : errors.length > 0
        ? `Câu bạn nói có ${errors.length} điểm cần chỉnh ngữ pháp để chính xác hơn.`
        : `Bạn đã nói ${words.length} từ với tốc độ ${wpm} từ/phút. Cấu trúc câu rõ ràng!`;

  return {
    overallScore,
    pronunciationScore,
    grammarScore,
    fluencyScore,
    wpm,
    matchPercent,
    wordMatches,
    translationVi: 'Đang dùng chế độ phân tích nhanh (hãy đảm bảo server Qwen2.5-3B đang chạy để dịch nghĩa tự động đầy đủ).',
    correctedSentence,
    feedbackVi,
    errors,
    betterSuggestion: mode === 'read_aloud' ? targetText : correctedSentence,
    source: 'local',
  };
}

export async function evaluateSpeaking(params: {
  targetText: string;
  spokenText: string;
  topic: string;
  mode: SpeakingMode;
  durationSeconds: number;
}): Promise<SpeakingEvaluationResult> {
  const { targetText, spokenText, topic, mode, durationSeconds } = params;
  const localBase = buildLocalFallbackEvaluation(targetText, spokenText, mode, durationSeconds);

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 60000);
    const res = await fetch('/local-ai/speaking', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetText: mode === 'read_aloud' ? targetText : '', spokenText, topic, mode }),
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    if (!res.ok) return localBase;
    const data = (await res.json()) as Partial<SpeakingEvaluationResult>;
    return {
      ...localBase,
      overallScore: typeof data.overallScore === 'number' ? data.overallScore : localBase.overallScore,
      pronunciationScore:
        mode === 'read_aloud'
          ? localBase.pronunciationScore
          : typeof data.pronunciationScore === 'number'
            ? data.pronunciationScore
            : localBase.pronunciationScore,
      grammarScore: typeof data.grammarScore === 'number' ? data.grammarScore : localBase.grammarScore,
      fluencyScore: typeof data.fluencyScore === 'number' ? data.fluencyScore : localBase.fluencyScore,
      translationVi: data.translationVi || localBase.translationVi,
      correctedSentence: data.correctedSentence || localBase.correctedSentence,
      feedbackVi: data.feedbackVi || localBase.feedbackVi,
      errors: Array.isArray(data.errors) && data.errors.length > 0 ? data.errors : localBase.errors,
      betterSuggestion: data.betterSuggestion || localBase.betterSuggestion,
      source: 'qwen',
    };
  } catch {
    return localBase;
  }
}

export function buildLessonSpeakingPreset(lessonContext: {
  courseTitle: string;
  unitTitle?: string;
  lessonTitle: string;
}): SpeakingTopicPreset {
  return {
    id: `lesson-${lessonContext.lessonTitle}`,
    title: `${lessonContext.unitTitle ? `${lessonContext.unitTitle} · ` : ''}${lessonContext.lessonTitle}`,
    level: lessonContext.courseTitle,
    readAloudSentences: [
      `Today I am practicing ${lessonContext.lessonTitle} in ${lessonContext.courseTitle}.`,
      'Studying one-on-one with my teacher helps me improve my pronunciation and confidence every day.',
      'Could you give me feedback on how naturally I expressed my main idea in this lesson?',
    ],
    freeSpeakPrompt: `In 2–3 English sentences, summarize what you learned or practiced in "${lessonContext.lessonTitle}".`,
    sampleAnswer: `In ${lessonContext.lessonTitle}, I practiced useful vocabulary and sentence structures so I can speak English more clearly and naturally.`,
  };
}
