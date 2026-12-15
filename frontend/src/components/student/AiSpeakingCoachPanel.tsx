import { useEffect, useRef, useState } from 'react';
import { checkLocalQwenReady } from '../../utils/grammarAiModel';
import {
  SPEAKING_TOPICS,
  buildLessonSpeakingPreset,
  evaluateSpeaking,
  type SpeakingEvaluationResult,
  type SpeakingMode,
  type SpeakingTopicPreset,
} from '../../utils/speakingAiModel';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

interface SpeakingHistoryItem {
  id: string;
  topic: string;
  spokenText: string;
  overallScore: number;
  at: string;
}

export function AiSpeakingCoachPanel({
  lessonContext,
  onClose,
}: {
  lessonContext?: {
    courseTitle: string;
    unitTitle?: string;
    lessonTitle: string;
  } | null;
  onClose?: () => void;
}) {
  const lessonPreset = lessonContext ? buildLessonSpeakingPreset(lessonContext) : null;
  const topicOptions: SpeakingTopicPreset[] = lessonPreset ? [lessonPreset, ...SPEAKING_TOPICS] : SPEAKING_TOPICS;

  const [selectedTopicId, setSelectedTopicId] = useState(topicOptions[0].id);
  const [mode, setMode] = useState<SpeakingMode>('free_speak');
  const [sentenceIdx, setSentenceIdx] = useState(0);
  const [customTarget, setCustomTarget] = useState('');
  const [spokenText, setSpokenText] = useState('');
  const [listening, setListening] = useState(false);
  const [speechRate, setSpeechRate] = useState(1);
  const [evaluating, setEvaluating] = useState(false);
  const [qwenReady, setQwenReady] = useState<boolean | null>(null);
  const [error, setError] = useState('');
  const [result, setResult] = useState<SpeakingEvaluationResult | null>(null);
  const [history, setHistory] = useState<SpeakingHistoryItem[]>(() => {
    try {
      const raw = localStorage.getItem('educonnect_ai_speaking_history');
      return raw ? (JSON.parse(raw) as SpeakingHistoryItem[]) : [];
    } catch {
      return [];
    }
  });

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const startTimeRef = useRef<number>(Date.now());
  const durationSecRef = useRef<number>(8);

  const activeTopic = topicOptions.find(t => t.id === selectedTopicId) || topicOptions[0];
  const activeTarget =
    customTarget.trim() ||
    (mode === 'read_aloud'
      ? activeTopic.readAloudSentences[sentenceIdx % activeTopic.readAloudSentences.length]
      : activeTopic.freeSpeakPrompt);

  useEffect(() => {
    void checkLocalQwenReady().then(setQwenReady);
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (lessonPreset) {
      setSelectedTopicId(lessonPreset.id);
      setSentenceIdx(0);
      setCustomTarget('');
      setResult(null);
    }
  }, [lessonContext?.courseTitle, lessonContext?.lessonTitle]);

  const speakSample = (textToSpeak: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setError('Trình duyệt hiện tại không hỗ trợ đọc giọng mẫu (SpeechSynthesis).');
      return;
    }
    setError('');
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    utterance.lang = 'en-US';
    utterance.rate = speechRate;
    window.speechSynthesis.speak(utterance);
  };

  const toggleRecording = () => {
    if (listening) {
      durationSecRef.current = Math.max(2, Math.round((Date.now() - startTimeRef.current) / 1000));
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore stop errors
      }
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Recognition) {
      setError('Trình duyệt chưa hỗ trợ thu âm SpeechRecognition (hãy dùng Chrome hoặc Edge, hoặc gõ câu trả lời bên dưới để AI chấm).');
      return;
    }

    setError('');
    setResult(null);
    const recognition = new Recognition();
    recognition.lang = 'en-US';
    recognition.continuous = true;
    recognition.interimResults = true;
    startTimeRef.current = Date.now();
    const baseText = spokenText.trim() ? `${spokenText.trim()} ` : '';

    recognition.onresult = (event) => {
      let combined = '';
      for (let i = 0; i < event.results.length; i++) {
        combined += `${event.results[i][0]?.transcript || ''} `;
      }
      setSpokenText((baseText + combined).replace(/\s+/g, ' ').trim());
    };
    recognition.onerror = (evt) => {
      setListening(false);
      if (evt.error === 'not-allowed') {
        setError('Vui lòng cấp quyền Micro trên trình duyệt để luyện nói.');
      } else if (evt.error && evt.error !== 'no-speech' && evt.error !== 'aborted') {
        setError(`Không nhận diện được giọng nói (${evt.error}). Bạn có thể thử lại hoặc nhập trực tiếp.`);
      }
    };
    recognition.onend = () => {
      durationSecRef.current = Math.max(2, Math.round((Date.now() - startTimeRef.current) / 1000));
      setListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  };

  const handleEvaluate = async () => {
    if (!spokenText.trim()) {
      setError('Hãy bấm "Bắt đầu nói" (hoặc nhập câu tiếng Anh bạn muốn kiểm tra) trước khi chấm điểm.');
      return;
    }
    setError('');
    setEvaluating(true);
    try {
      const evalResult = await evaluateSpeaking({
        targetText: activeTarget,
        spokenText: spokenText.trim(),
        topic: activeTopic.title,
        mode,
        durationSeconds: durationSecRef.current,
      });
      setResult(evalResult);
      const nextItem: SpeakingHistoryItem = {
        id: `${Date.now()}`,
        topic: activeTopic.title,
        spokenText: spokenText.trim(),
        overallScore: evalResult.overallScore,
        at: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      };
      setHistory(prev => {
        const updated = [nextItem, ...prev].slice(0, 6);
        try {
          localStorage.setItem('educonnect_ai_speaking_history', JSON.stringify(updated));
        } catch {
          // Ignore storage quota errors
        }
        return updated;
      });
    } finally {
      setEvaluating(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCE9E7] bg-gradient-to-r from-[#267B75] to-[#1D625D] px-6 py-5 text-white">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider">
              AI Speaking Coach
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                qwenReady ? 'bg-emerald-400/25 text-emerald-100' : 'bg-white/15 text-teal-100'
              }`}
            >
              {qwenReady ? 'Qwen2.5-3B Sẵn sàng' : 'Chế độ chấm phát âm trực tiếp'}
            </span>
          </div>
          <h2 className="mt-2 text-[20px] font-extrabold">Luyện nói &amp; Sửa lỗi phát âm AI</h2>
          <p className="mt-1 text-[12.5px] text-teal-100">
            Nghe giọng mẫu chuẩn, thu âm giọng nói real-time và nhận đánh giá ngữ pháp, phát âm tức thì.
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/30 bg-white/15 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/25"
          >
            ✕ Đóng
          </button>
        )}
      </div>

      <div className="grid grid-cols-12 gap-5">
        <div className="col-span-12 space-y-4 lg:col-span-8">
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-xl border border-[#DCE9E7] bg-[#F8FAFC] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('free_speak');
                    setResult(null);
                  }}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    mode === 'free_speak' ? 'bg-[#267B75] text-white' : 'text-[#64748B] hover:text-[#1E293B]'
                  }`}
                >
                  Nói tự do &amp; Sửa lỗi AI
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('read_aloud');
                    setResult(null);
                  }}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    mode === 'read_aloud' ? 'bg-[#267B75] text-white' : 'text-[#64748B] hover:text-[#1E293B]'
                  }`}
                >
                  Luyện đọc theo câu mẫu
                </button>
              </div>

              <select
                value={selectedTopicId}
                onChange={e => {
                  setSelectedTopicId(e.target.value);
                  setSentenceIdx(0);
                  setCustomTarget('');
                  setResult(null);
                }}
                className="h-9 max-w-full rounded-xl border border-[#D7E0EA] bg-white px-3 text-xs font-semibold text-[#1E293B] outline-none focus:border-[#267B75]"
              >
                {topicOptions.map(t => (
                  <option key={t.id} value={t.id}>
                    {t.title} ({t.level})
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4 rounded-xl border border-[#DCE9E7] bg-[#F7FBFA] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#267B75]">
                  {mode === 'read_aloud' ? 'Câu mẫu luyện đọc' : 'Câu hỏi gợi ý'}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={speechRate}
                    onChange={e => setSpeechRate(Number(e.target.value))}
                    className="h-7 rounded-lg border border-[#CBD5E1] bg-white px-2 text-[11px] font-semibold text-[#334155]"
                    aria-label="Tốc độ đọc mẫu"
                  >
                    <option value={0.75}>0.75x (Chậm)</option>
                    <option value={1}>1.0x (Chuẩn)</option>
                    <option value={1.15}>1.15x (Nhanh)</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => speakSample(activeTarget)}
                    className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#267B75] px-3 text-[11px] font-semibold text-white transition hover:bg-[#1D625D]"
                  >
                    🔊 Nghe mẫu
                  </button>
                  {mode === 'read_aloud' && !customTarget.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setSentenceIdx(prev => prev + 1);
                        setSpokenText('');
                        setResult(null);
                      }}
                      className="inline-flex h-7 items-center rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[11px] font-semibold text-[#334155] hover:bg-slate-50"
                    >
                      Đổi câu khác ↻
                    </button>
                  )}
                </div>
              </div>

              <p className="mt-2.5 text-[15px] font-semibold leading-relaxed text-[#1E293B]">{activeTarget}</p>

              <input
                type="text"
                value={customTarget}
                onChange={e => setCustomTarget(e.target.value)}
                placeholder="Hoặc tự nhập câu tiếng Anh / đề bài riêng của bạn tại đây..."
                className="mt-3 h-9 w-full rounded-lg border border-[#D7E0EA] bg-white px-3 text-xs outline-none focus:border-[#267B75]"
              />
            </div>

            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#334155]">Giọng nói của bạn (Speech-to-Text)</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleRecording}
                    className={`inline-flex h-9 items-center gap-2 rounded-xl px-4 text-xs font-bold transition ${
                      listening
                        ? 'animate-pulse bg-red-600 text-white hover:bg-red-700'
                        : 'bg-[#267B75] text-white hover:bg-[#1D625D]'
                    }`}
                  >
                    {listening ? '⏹ Dừng ghi âm' : '🎙️ Bắt đầu nói'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSpokenText('');
                      setResult(null);
                      setError('');
                    }}
                    className="h-9 rounded-xl border border-[#E2E8F0] px-3 text-xs font-semibold text-[#64748B] hover:bg-slate-50"
                  >
                    Xóa
                  </button>
                </div>
              </div>

              <textarea
                rows={3}
                value={spokenText}
                onChange={e => setSpokenText(e.target.value)}
                placeholder='Bấm "Bắt đầu nói" rồi đọc to bằng tiếng Anh (hoặc gõ câu để kiểm tra)...'
                className="w-full rounded-xl border border-[#CBD5E1] p-3 text-[13px] text-[#1E293B] outline-none focus:border-[#267B75]"
              />

              {error && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={evaluating || !spokenText.trim()}
                  onClick={() => void handleEvaluate()}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#0F6352] px-5 text-xs font-bold text-white transition hover:bg-[#0B4D40] disabled:opacity-50"
                >
                  {evaluating ? 'Đang phân tích...' : '✨ Chấm điểm & Sửa lỗi AI'}
                </button>
              </div>
            </div>
          </div>

          {result && (
            <div className="space-y-4 rounded-2xl border border-[#DCE9E7] bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[15px] font-bold text-[#1E293B]">Kết quả đánh giá Speaking</h3>
                <span className="rounded-full bg-[#E7F2F0] px-3 py-1 text-[11px] font-semibold text-[#267B75]">
                  {result.source === 'qwen' ? 'Đánh giá bởi Qwen2.5-3B' : 'Phân tích phát âm tức thì'} · {result.wpm} từ/phút
                </span>
              </div>

              <div className="grid grid-cols-4 gap-3 max-sm:grid-cols-2">
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-center">
                  <div className="text-[24px] font-extrabold text-[#267B75]">{result.overallScore}/10</div>
                  <div className="mt-0.5 text-[11px] font-medium text-[#64748B]">Tổng điểm</div>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-center">
                  <div className="text-[24px] font-extrabold text-[#0F2742]">{result.pronunciationScore}/10</div>
                  <div className="mt-0.5 text-[11px] font-medium text-[#64748B]">Phát âm / Khớp từ</div>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-center">
                  <div className="text-[24px] font-extrabold text-[#9333EA]">{result.grammarScore}/10</div>
                  <div className="mt-0.5 text-[11px] font-medium text-[#64748B]">Ngữ pháp</div>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-center">
                  <div className="text-[24px] font-extrabold text-[#16A34A]">{result.fluencyScore}/10</div>
                  <div className="mt-0.5 text-[11px] font-medium text-[#64748B]">Độ trôi chảy</div>
                </div>
              </div>

              {mode === 'read_aloud' && result.wordMatches.length > 0 && (
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    So khớp từng từ ({result.matchPercent}%)
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.wordMatches.map((wm, idx) => (
                      <span
                        key={`${wm.word}-${idx}`}
                        className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                          wm.matched ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {wm.word}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {result.translationVi && (
                <div className="rounded-xl border border-[#DCE9E7] bg-[#F7FBFA] p-3.5 text-xs leading-relaxed text-[#1E293B]">
                  <strong className="text-[#267B75]">🇻🇳 Dịch nghĩa câu của bạn:</strong> {result.translationVi}
                </div>
              )}

              {result.correctedSentence && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 text-xs">
                  <div>
                    <p className="font-bold text-emerald-800">✅ Câu đã sửa đúng ngữ pháp</p>
                    <p className="mt-1 text-[13.5px] font-semibold text-[#1E293B]">{result.correctedSentence}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakSample(result.correctedSentence)}
                    className="rounded-lg bg-emerald-700 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-800"
                  >
                    🔊 Nghe câu chuẩn
                  </button>
                </div>
              )}

              <div className="rounded-xl border border-[#DCE9E7] bg-[#F7FBFA] p-3.5 text-xs leading-relaxed text-[#1E293B]">
                <strong className="text-[#267B75]">Nhận xét:</strong> {result.feedbackVi}
              </div>

              {result.errors.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#334155]">Điểm cần cải thiện</p>
                  {result.errors.map((errItem, idx) => (
                    <div key={idx} className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs">
                      <p className="font-bold text-amber-900">{errItem.issue}</p>
                      {errItem.correction && (
                        <p className="mt-1 text-emerald-800">
                          <strong>Gợi ý sửa:</strong> {errItem.correction}
                        </p>
                      )}
                      {errItem.explanationVi && <p className="mt-0.5 text-[#475569]">{errItem.explanationVi}</p>}
                    </div>
                  ))}
                </div>
              )}

              {result.betterSuggestion && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCE9E7] bg-[#E7F2F0]/50 p-3.5 text-xs">
                  <div>
                    <p className="font-bold text-[#267B75]">Câu nói tự nhiên gợi ý</p>
                    <p className="mt-1 font-medium text-[#1E293B]">{result.betterSuggestion}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakSample(result.betterSuggestion)}
                    className="rounded-lg bg-[#267B75] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#1D625D]"
                  >
                    🔊 Nghe câu gợi ý
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="col-span-12 space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
            <h3 className="text-sm font-bold text-[#1E293B]">Mẫu tham khảo</h3>
            <p className="mt-2 text-xs leading-relaxed text-[#475569]">{activeTopic.sampleAnswer}</p>
            <button
              type="button"
              onClick={() => speakSample(activeTopic.sampleAnswer)}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#DCE9E7] bg-[#F7FBFA] px-3 py-1.5 text-[11px] font-semibold text-[#267B75] hover:bg-[#E7F2F0]"
            >
              🔊 Nghe bài mẫu
            </button>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
            <h3 className="text-sm font-bold text-[#1E293B]">Lịch sử luyện nói gần đây</h3>
            {history.length === 0 ? (
              <p className="mt-2 text-xs text-[#94A3B8]">Chưa có lượt luyện nói nào. Hãy bấm Micro để bắt đầu!</p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {history.map(item => (
                  <div key={item.id} className="rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-semibold text-[#1E293B]">{item.topic}</span>
                      <span className="shrink-0 rounded-full bg-[#E7F2F0] px-2 py-0.5 text-[11px] font-bold text-[#267B75]">
                        {item.overallScore}/10
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] text-[#64748B]">{item.spokenText}</p>
                    <p className="mt-1 text-[10px] text-[#94A3B8]">Lúc {item.at}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
