import { useMemo, useState } from 'react';
import type { EduExercise } from '../../types/curriculum';
import { EduConnectLogo } from './EduConnectLogo';

export interface ExerciseSubmitResult {
  score: number;
  correctCount: number;
  totalCount: number;
}

interface EduConnectExerciseViewerProps {
  courseOrLevelName: string;
  lessonTitle: string;
  exercises: EduExercise[];
  onClose?: () => void;
  readOnly?: boolean;
  showAnswers?: boolean;
  initialResult?: ExerciseSubmitResult | null;
  onSubmit?: (result: ExerciseSubmitResult) => void;
  onSubmitAnswers?: (answers: Record<string, number>, file?: File) => Promise<ExerciseSubmitResult | void> | ExerciseSubmitResult | void;
}

const OPTION_LABELS = ['A', 'B', 'C', 'D'];

export function EduConnectExerciseViewer({
  courseOrLevelName,
  lessonTitle,
  exercises,
  onClose,
  readOnly = false,
  showAnswers: showAnswersProp = false,
  initialResult = null,
  onSubmit,
  onSubmitAnswers,
}: EduConnectExerciseViewerProps) {
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [submittedResult, setSubmittedResult] = useState<ExerciseSubmitResult | null>(initialResult);
  const [attachment, setAttachment] = useState<File>();
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');

  const safeExercises = useMemo(
    () =>
      (Array.isArray(exercises) ? exercises : []).filter(
        (ex): ex is EduExercise => Boolean(ex && Array.isArray(ex.questions) && ex.questions.length > 0),
      ),
    [exercises],
  );

  const allQuestions = useMemo(
    () => safeExercises.flatMap((ex) => ex.questions.filter(Boolean)),
    [safeExercises],
  );
  const totalCount = allQuestions.length;
  const answeredCount = allQuestions.filter((q) => selectedAnswers[q.id] !== undefined).length;
  const hasAnswerKey = allQuestions.every((q) => typeof q.correctIndex === 'number');
  const showAnswers = showAnswersProp || readOnly || (submittedResult !== null && hasAnswerKey);

  const handleSelect = (questionId: string, optIdx: number) => {
    if (readOnly || showAnswersProp || submittedResult !== null) return;
    setSelectedAnswers((prev) => ({ ...prev, [questionId]: optIdx }));
  };

  const handleSubmit = async () => {
    if (totalCount === 0 || answeredCount < totalCount) return;
    const correctCount = allQuestions.reduce(
      (acc, q) => (selectedAnswers[q.id] === q.correctIndex ? acc + 1 : acc),
      0,
    );
    const score = Number(((correctCount / totalCount) * 10).toFixed(1));
    const result = { score, correctCount, totalCount };
    setSubmitting(true);
    setNotice('');
    try {
      const serverResult = await onSubmitAnswers?.(selectedAnswers, attachment);
      const finalResult = serverResult || result;
      setSubmittedResult(finalResult);
      onSubmit?.(finalResult);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Không nộp được bài.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetry = () => {
    setSelectedAnswers({});
    setSubmittedResult(null);
    setAttachment(undefined);
    setNotice('');
  };

  return (
    <div className="max-h-[85vh] overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white shadow-xl">
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
        <div className="flex items-center gap-4">
          <EduConnectLogo subtitle={courseOrLevelName} />
          <span className="h-6 border-l border-[#E2E8F0]" />
          <span className="text-sm font-semibold text-[#1E293B]">{lessonTitle}</span>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#64748B] hover:bg-slate-50"
          >
            Đóng
          </button>
        )}
      </div>

      <div className="space-y-6 p-6">
        {submittedResult && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                Đã nộp bài thành công
              </p>
              <p className="mt-1 text-lg font-bold text-emerald-900">
                Điểm của bạn: {submittedResult.score} / 10 điểm{' '}
                <span className="text-sm font-medium text-emerald-700">
                  (Đúng {submittedResult.correctCount}/{submittedResult.totalCount} câu)
                </span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRetry}
                className="rounded-lg border border-emerald-300 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                Làm lại
              </button>
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg bg-[#267B75] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D625D]"
                >
                  Quay lại danh sách
                </button>
              )}
            </div>
          </div>
        )}

        {exercises.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#64748B]">
            Bài học này chưa có bộ bài tập nào.
          </p>
        ) : (
          exercises.map((ex) => (
            <div
              key={ex.id}
              className="space-y-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      ex.phase === 'PRE_CLASS'
                        ? 'bg-[#E7F2F0] text-[#267B75]'
                        : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {ex.phase === 'PRE_CLASS' ? 'Pre-class Exercises' : 'Post-class Exercises'}
                  </span>
                  <h3 className="text-base font-bold text-[#1E293B]">{ex.title}</h3>
                </div>
                <span className="text-xs font-medium text-[#64748B]">
                  {ex.questions.length} câu hỏi
                </span>
              </div>

              <div className="space-y-4">
                {ex.questions.map((q, qIdx) => {
                  const chosen = selectedAnswers[q.id];
                  return (
                    <div
                      key={q.id}
                      className="space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-4"
                    >
                      <p className="text-sm font-semibold text-[#1E293B]">
                        Câu {qIdx + 1}: {q.prompt}
                      </p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {q.options.map((opt, optIdx) => {
                          const isSelected = chosen === optIdx;
                          const isCorrect = optIdx === q.correctIndex;

                          let boxClass =
                            'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#267B75]/50 hover:bg-[#E7F2F0]/40';
                          let badgeClass = 'bg-slate-200 text-slate-700';

                          if (showAnswers) {
                            if (isCorrect) {
                              boxClass =
                                'border-emerald-300 bg-emerald-50 font-semibold text-emerald-800';
                              badgeClass = 'bg-emerald-600 text-white';
                            } else if (isSelected && !isCorrect) {
                              boxClass =
                                'border-red-300 bg-red-50 font-semibold text-red-700';
                              badgeClass = 'bg-red-600 text-white';
                            } else {
                              boxClass = 'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]';
                            }
                          } else if (isSelected) {
                            boxClass =
                              'border-[#267B75] bg-[#E7F2F0] font-semibold text-[#267B75]';
                            badgeClass = 'bg-[#267B75] text-white';
                          }

                          return (
                            <button
                              key={optIdx}
                              type="button"
                              disabled={readOnly || showAnswersProp || submittedResult !== null}
                              onClick={() => handleSelect(q.id, optIdx)}
                              className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left text-xs transition ${boxClass} disabled:cursor-default`}
                            >
                              <span
                                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${badgeClass}`}
                              >
                                {OPTION_LABELS[optIdx]}
                              </span>
                              <span>{opt}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}

        {!readOnly && !showAnswersProp && totalCount > 0 && !submittedResult && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-[#64748B]">
                Đã chọn <strong>{answeredCount}/{totalCount}</strong> câu hỏi
                {answeredCount < totalCount && ' — Chọn đủ tất cả câu để nộp bài'}
              </span>
              {onSubmitAnswers && <label className="text-xs text-[#64748B]">Tệp đính kèm (tối đa 20 MB)
                <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf,audio/webm,audio/mp4,audio/mpeg,video/webm,video/mp4" onChange={e => setAttachment(e.target.files?.[0])} className="ml-2 max-w-64 text-xs" />
              </label>}
              {notice && <span role="status" className="text-xs text-red-600">{notice}</span>}
            </div>
            <button
              type="button"
              disabled={submitting || answeredCount < totalCount}
              onClick={handleSubmit}
              className="rounded-lg bg-[#267B75] px-6 py-2.5 text-xs font-bold text-white transition hover:bg-[#1D625D] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? 'Đang nộp...' : 'Nộp bài'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
