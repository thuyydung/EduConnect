import { useState } from 'react';
import type { EduExercise } from '../../types/curriculum';
import { EduConnectLogo } from './EduConnectLogo';

interface EduConnectExerciseViewerProps {
  courseOrLevelName: string;
  lessonTitle: string;
  exercises: EduExercise[];
  onClose?: () => void;
  showAnswers?: boolean;
  onSubmitAnswers?: (answers: Record<string, number>, file?: File) => Promise<void> | void;
}

const OPTION_LABELS = ['A', 'B', 'C', 'D'];

export function EduConnectExerciseViewer({
  courseOrLevelName,
  lessonTitle,
  exercises,
  onClose,
  showAnswers = false,
  onSubmitAnswers,
}: EduConnectExerciseViewerProps) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');
  const [attachment, setAttachment] = useState<File | undefined>();
  const totalQuestions = exercises.reduce((sum, exercise) => sum + exercise.questions.length, 0);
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
        {exercises.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#64748B]">
            Bài học này chưa có bộ bài tập nào.
          </p>
        ) : (
          exercises.map((ex) => (
            <div
              key={ex.id}
              className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      ex.phase === 'PRE_CLASS'
                        ? 'bg-[#EBF4FF] text-[#0B58A6]'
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
                {ex.questions.map((q, qIdx) => (
                  <div
                    key={q.id}
                    className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3"
                  >
                    <p className="text-sm font-semibold text-[#1E293B]">
                      Câu {qIdx + 1}: {q.prompt}
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {q.options.map((opt, optIdx) => {
                        const isCorrect = showAnswers && optIdx === q.correctIndex;
                        const selected = answers[q.id] === optIdx;
                        return (
                          <button
                            type="button"
                            key={optIdx}
                            role={onSubmitAnswers ? 'button' : undefined}
                            onClick={() => onSubmitAnswers && setAnswers(prev => ({ ...prev, [q.id]: optIdx }))}
                            className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-xs ${
                              isCorrect ? 'border-emerald-300 bg-emerald-50 font-semibold text-emerald-800' : selected ? 'border-blue-400 bg-blue-50 font-semibold text-blue-800' : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]'
                            }`}
                          >
                            <span
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                                isCorrect
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {OPTION_LABELS[optIdx]}
                            </span>
                            <span>{opt}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
        ))}
        {onSubmitAnswers && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4"><label className="text-xs text-slate-600">Tệp đính kèm (tối đa 20 MB)<input type="file" accept="image/jpeg,image/png,image/webp,application/pdf,audio/webm,audio/mp4,audio/mpeg,video/webm,video/mp4" onChange={e => setAttachment(e.target.files?.[0])} className="ml-2 max-w-64 text-xs" /></label><span role="status" className="text-sm text-slate-600">{notice}</span><button type="button" disabled={submitting || totalQuestions === 0 || Object.keys(answers).length < totalQuestions} onClick={async () => { setSubmitting(true); setNotice(''); try { await onSubmitAnswers(answers, attachment); setNotice('Đã nộp bài thành công.'); } catch (e) { setNotice(e instanceof Error ? e.message : 'Không nộp được bài.'); } finally { setSubmitting(false); } }} className="rounded-lg bg-[#0B58A6] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{submitting ? 'Đang nộp...' : 'Nộp bài'}</button></div>}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
