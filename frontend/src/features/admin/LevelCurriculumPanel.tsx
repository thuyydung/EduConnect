import { useEffect, useState, type FormEvent } from 'react';
import { EduConnectExerciseViewer } from '../../components/common/EduConnectExerciseViewer';
import { EduConnectSlideViewer } from '../../components/common/EduConnectSlideViewer';
import { apiRequest } from '../../services/apiClient';
import {
  safeParseJson,
  type CourseLevel,
  type EduExercise,
  type EduQuestion,
  type EduSlide,
  type ExercisePhase,
  type LevelLesson,
  type SlideLayout,
} from '../../types/curriculum';

interface LevelCurriculumPanelProps {
  levels: CourseLevel[];
  onLevelsChange: (next: CourseLevel[]) => void;
  onNotice: (msg: string) => void;
}

const fieldClass =
  'w-full rounded-lg border border-[#E8E3DA] bg-white px-3.5 py-2.5 text-sm text-[#1E293B] placeholder:text-[#64748B] focus:border-[#111111] focus:outline-[#111111]';
const primaryBtn =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#036F65] px-4 text-sm font-semibold text-white transition hover:bg-[#025A52] disabled:opacity-60';
const secondaryBtn =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[#E8E3DA] bg-white px-4 text-sm font-medium text-[#1E293B] hover:bg-slate-50';

export function LevelCurriculumPanel({
  levels,
  onLevelsChange,
  onNotice,
}: LevelCurriculumPanelProps) {
  const [selectedLevelId, setSelectedLevelId] = useState<string>('');
  const [levelLessons, setLevelLessons] = useState<LevelLesson[]>([]);
  const [loadingLessons, setLoadingLessons] = useState(false);

  // Create Level form (collapsed by default, opened only when needed)
  const [showCreateLevel, setShowCreateLevel] = useState(false);
  const [levelName, setLevelName] = useState('');
  const [targetRange, setTargetRange] = useState('');
  const [levelDesc, setLevelDesc] = useState('');
  const [savingLevel, setSavingLevel] = useState(false);

  // Create Level Lesson + Slides + Exercises form (collapsed by default)
  const [showLessonComposer, setShowLessonComposer] = useState(false);
  const [unitTitle, setUnitTitle] = useState('');
  const [lessonTitle, setLessonTitle] = useState('');
  const [activeTab, setActiveTab] = useState<'slides' | 'exercises'>('slides');
  const [savingLesson, setSavingLesson] = useState(false);

  // Slide builder state
  const [slides, setSlides] = useState<EduSlide[]>([]);
  const [slideLayout, setSlideLayout] = useState<SlideLayout>('TITLE_COVER');
  const [slideTitle, setSlideTitle] = useState('');
  const [slideSubtitle, setSlideSubtitle] = useState('');
  const [slidePointsText, setSlidePointsText] = useState('');
  const [slideNote, setSlideNote] = useState('');

  // Exercise builder state
  const [exercises, setExercises] = useState<EduExercise[]>([]);
  const [exPhase, setExPhase] = useState<ExercisePhase>('PRE_CLASS');
  const [exTitle, setExTitle] = useState('');
  const [qPrompt, setQPrompt] = useState('');
  const [qOptA, setQOptA] = useState('');
  const [qOptB, setQOptB] = useState('');
  const [qOptC, setQOptC] = useState('');
  const [qOptD, setQOptD] = useState('');
  const [qCorrect, setQCorrect] = useState(0);
  const [draftQuestions, setDraftQuestions] = useState<EduQuestion[]>([]);

  // Slide & Exercise Preview Modals
  const [curriculumTab, setCurriculumTab] = useState<'lessons' | 'exercises'>('lessons');
  const [previewSlides, setPreviewSlides] = useState<{
    title: string;
    slides: EduSlide[];
  } | null>(null);
  const [previewExercises, setPreviewExercises] = useState<{
    title: string;
    exercises: EduExercise[];
  } | null>(null);

  const selectedLevel = levels.find((l) => l.id === selectedLevelId) || null;

  useEffect(() => {
    if (!selectedLevelId && levels.length > 0) {
      setSelectedLevelId(levels[0].id);
    }
  }, [levels, selectedLevelId]);

  useEffect(() => {
    if (!selectedLevelId) {
      setLevelLessons([]);
      return;
    }
    let active = true;
    setLoadingLessons(true);
    apiRequest<LevelLesson[]>(`/admin/levels/${selectedLevelId}/lessons`)
      .then((data) => {
        if (active) setLevelLessons(data);
      })
      .catch((err) => {
        if (active) onNotice(err instanceof Error ? err.message : 'Không tải được giáo trình level.');
      })
      .finally(() => {
        if (active) setLoadingLessons(false);
      });
    return () => {
      active = false;
    };
  }, [selectedLevelId, onNotice]);

  const handleCreateLevel = async (e: FormEvent) => {
    e.preventDefault();
    setSavingLevel(true);
    try {
      const created = await apiRequest<CourseLevel>('/admin/levels', {
        method: 'POST',
        body: JSON.stringify({
          name: levelName,
          targetRange: targetRange.trim() || undefined,
          description: levelDesc.trim() || undefined,
        }),
      });
      onLevelsChange([...levels, created]);
      setSelectedLevelId(created.id);
      setLevelName('');
      setTargetRange('');
      setLevelDesc('');
      setShowCreateLevel(false);
      onNotice(`Đã tạo Level "${created.name}".`);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Không tạo được Level.');
    } finally {
      setSavingLevel(false);
    }
  };

  const handleAddSlide = () => {
    if (!slideTitle.trim()) {
      onNotice('Vui lòng nhập tiêu đề cho trang Slide.');
      return;
    }
    const points = slidePointsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const nextSlide: EduSlide = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      layout: slideLayout,
      title: slideTitle.trim(),
      subtitle: slideSubtitle.trim() || undefined,
      points,
      note: slideNote.trim() || undefined,
    };
    setSlides((prev) => [...prev, nextSlide]);
    setSlideTitle('');
    setSlideSubtitle('');
    setSlidePointsText('');
    setSlideNote('');
  };

  const handleAddQuestion = () => {
    if (!qPrompt.trim() || !qOptA.trim() || !qOptB.trim()) {
      onNotice('Vui lòng nhập câu hỏi và ít nhất 2 đáp án A, B.');
      return;
    }
    const q: EduQuestion = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      prompt: qPrompt.trim(),
      options: [qOptA.trim(), qOptB.trim(), qOptC.trim() || '--', qOptD.trim() || '--'],
      correctIndex: qCorrect,
    };
    setDraftQuestions((prev) => [...prev, q]);
    setQPrompt('');
    setQOptA('');
    setQOptB('');
    setQOptC('');
    setQOptD('');
    setQCorrect(0);
  };

  const handleSaveExercise = () => {
    if (!exTitle.trim() || draftQuestions.length === 0) {
      onNotice('Vui lòng nhập tên bài tập và thêm ít nhất 1 câu hỏi.');
      return;
    }
    const nextEx: EduExercise = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      phase: exPhase,
      title: exTitle.trim(),
      questions: draftQuestions,
    };
    setExercises((prev) => [...prev, nextEx]);
    setExTitle('');
    setDraftQuestions([]);
  };

  const handleSaveLevelLesson = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedLevelId) return;
    setSavingLesson(true);
    try {
      const created = await apiRequest<LevelLesson>(`/admin/levels/${selectedLevelId}/lessons`, {
        method: 'POST',
        body: JSON.stringify({
          unitTitle,
          title: lessonTitle,
          slidesJson: JSON.stringify(slides),
          exercisesJson: JSON.stringify(exercises),
        }),
      });
      setLevelLessons((prev) => [...prev, created]);
      onLevelsChange(
        levels.map((l) =>
          l.id === selectedLevelId ? { ...l, lessonCount: l.lessonCount + 1 } : l,
        ),
      );
      setUnitTitle('');
      setLessonTitle('');
      setSlides([]);
      setExercises([]);
      setShowLessonComposer(false);
      onNotice(`Đã lưu bài học "${created.title}" vào Level ${selectedLevel?.name}.`);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Không lưu được bài học.');
    } finally {
      setSavingLesson(false);
    }
  };

  const handleDeleteLesson = async (lessonId: string) => {
    if (!selectedLevelId) return;
    try {
      await apiRequest<void>(`/admin/levels/${selectedLevelId}/lessons/${lessonId}`, {
        method: 'DELETE',
      });
      setLevelLessons((prev) => prev.filter((l) => l.id !== lessonId));
      onLevelsChange(
        levels.map((l) =>
          l.id === selectedLevelId
            ? { ...l, lessonCount: Math.max(0, l.lessonCount - 1) }
            : l,
        ),
      );
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Không xóa được bài học.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[340px_1fr]">
        {/* Left column: Center Level selector & optional Add Level */}
        <div className="space-y-4">
          <div className="rounded-xl border border-[#E8E3DA] bg-[#EAF2FC]/60 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#111111]">
                Level của trung tâm ({levels.length})
              </h3>
            </div>
            {levels.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#64748B]">
                Chưa có Level nào.
              </p>
            ) : (
              <div className="space-y-2.5">
                {levels.map((lvl) => {
                  const active = lvl.id === selectedLevelId;
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => setSelectedLevelId(lvl.id)}
                      className={`flex w-full items-center justify-between rounded-xl border p-3.5 text-left transition ${
                        active
                          ? 'border-[#111111] bg-[#036F65] text-white shadow-sm'
                          : 'border-[#E8E3DA] bg-white text-[#1E293B] hover:border-[#111111]/50'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <p className={`text-sm font-bold ${active ? 'text-white' : 'text-[#111111]'}`}>
                          {lvl.name}
                        </p>
                        {lvl.targetRange && (
                          <p className={`mt-1 text-xs ${active ? 'text-teal-100' : 'text-[#64748B]'}`}>
                            {lvl.targetRange}
                          </p>
                        )}
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                          active
                            ? 'bg-white/20 text-white'
                            : 'bg-[#EAF2FC] text-[#111111]'
                        }`}
                      >
                        {lvl.lessonCount} bài
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowCreateLevel((v) => !v)}
              className="mt-3 flex min-h-10 w-full items-center justify-center rounded-xl border border-dashed border-[#111111]/40 bg-white/80 text-xs font-semibold text-[#111111] hover:bg-white"
            >
              {showCreateLevel ? 'Đóng biểu mẫu thêm Level' : '+ Thêm Level mới (khi cần)'}
            </button>
          </div>

          {showCreateLevel && (
            <form
              onSubmit={handleCreateLevel}
              className="space-y-4 rounded-xl border border-[#E8E3DA] bg-white p-5"
            >
              <div>
                <h2 className="text-base font-semibold text-[#1E293B]">Thêm Level mới</h2>
                <p className="mt-1 text-xs text-[#64748B]">
                  Bổ sung thêm cấp độ mới ngoài các level mặc định của trung tâm.
                </p>
              </div>
              <label className="block space-y-1.5 text-sm font-medium">
                <span>Tên Level *</span>
                <input
                  required
                  className={fieldClass}
                  value={levelName}
                  onChange={(e) => setLevelName(e.target.value)}
                  placeholder="Ví dụ: Pre-IELTS, Advanced..."
                />
              </label>
              <label className="block space-y-1.5 text-sm font-medium">
                <span>Đầu vào / Đầu ra</span>
                <input
                  className={fieldClass}
                  value={targetRange}
                  onChange={(e) => setTargetRange(e.target.value)}
                  placeholder="Ví dụ: Đầu vào: 3.0 - 3.5 | Đầu ra: 4.0 - 4.5"
                />
              </label>
              <label className="block space-y-1.5 text-sm font-medium">
                <span>Mô tả ngắn</span>
                <textarea
                  rows={2}
                  className={fieldClass}
                  value={levelDesc}
                  onChange={(e) => setLevelDesc(e.target.value)}
                  placeholder="Mô tả trọng tâm của level..."
                />
              </label>
              <button type="submit" disabled={savingLevel} className={`${primaryBtn} w-full`}>
                {savingLevel ? 'Đang tạo...' : 'Lưu Level mới'}
              </button>
            </form>
          )}
        </div>

        {/* Right column: Selected Level Curriculum & Slide/Exercise Builder */}
        <div className="space-y-6">
          {!selectedLevel ? (
            <div className="rounded-xl border border-[#E8E3DA] bg-white p-10 text-center text-sm text-[#64748B]">
              Chọn hoặc tạo một Level ở cột bên trái để soạn Slide bài giảng &amp; Bài tập chuẩn.
            </div>
          ) : (
            <>
              {showLessonComposer && (
              <form
                onSubmit={handleSaveLevelLesson}
                className="rounded-xl border border-[#E8E3DA] bg-white p-6 space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E3DA] pb-4">
                  <div>
                    <span className="rounded-full bg-[#EAF2FC] px-2.5 py-0.5 text-xs font-semibold text-[#111111]">
                      Level: {selectedLevel.name}
                    </span>
                    <h2 className="mt-2 text-lg font-bold text-[#1E293B]">
                      Soạn bài học chuẩn theo format EduConnect
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    {slides.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewSlides({
                            title: lessonTitle || 'Xem trước Slide EduConnect',
                            slides,
                          })
                        }
                        className={secondaryBtn}
                      >
                        Xem trước Slide ({slides.length})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowLessonComposer(false)}
                      className={secondaryBtn}
                      title="Đóng mục soạn bài học"
                    >
                      Đóng
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="space-y-1.5 text-sm font-medium">
                    <span>Tên Unit *</span>
                    <input
                      required
                      className={fieldClass}
                      value={unitTitle}
                      onChange={(e) => setUnitTitle(e.target.value)}
                      placeholder="Ví dụ: Unit 1: Relationships"
                    />
                  </label>
                  <label className="space-y-1.5 text-sm font-medium">
                    <span>Tên Bài học *</span>
                    <input
                      required
                      className={fieldClass}
                      value={lessonTitle}
                      onChange={(e) => setLessonTitle(e.target.value)}
                      placeholder="Ví dụ: Lesson 1: Reading"
                    />
                  </label>
                </div>

                <div className="flex gap-6 border-b border-[#E8E3DA]">
                  <button
                    type="button"
                    onClick={() => setActiveTab('slides')}
                    className={`border-b-2 pb-3 text-sm font-semibold ${
                      activeTab === 'slides'
                        ? 'border-[#111111] text-[#111111]'
                        : 'border-transparent text-[#64748B]'
                    }`}
                  >
                    Slide bài giảng EduConnect ({slides.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('exercises')}
                    className={`border-b-2 pb-3 text-sm font-semibold ${
                      activeTab === 'exercises'
                        ? 'border-[#111111] text-[#111111]'
                        : 'border-transparent text-[#64748B]'
                    }`}
                  >
                    Bài tập Pre-class / Post-class ({exercises.length})
                  </button>
                </div>

                {activeTab === 'slides' ? (
                  <div className="space-y-4 rounded-xl border border-[#E8E3DA] bg-[#F8F6F2] p-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <label className="space-y-1.5 text-sm font-medium">
                        <span>Bố cục Slide (Format EduConnect)</span>
                        <select
                          className={fieldClass}
                          value={slideLayout}
                          onChange={(e) => setSlideLayout(e.target.value as SlideLayout)}
                        >
                          <option value="TITLE_COVER">Trang bìa bài giảng (Title Cover)</option>
                          <option value="BULLET_POINTS">Nội dung liệt kê từng ý (Bullet Points)</option>
                          <option value="KEY_TAKEAWAY">Trọng tâm ghi nhớ (Key Takeaway)</option>
                        </select>
                      </label>
                      <label className="space-y-1.5 text-sm font-medium">
                        <span>Tiêu đề trang Slide</span>
                        <input
                          className={fieldClass}
                          value={slideTitle}
                          onChange={(e) => setSlideTitle(e.target.value)}
                          placeholder="Nhập tiêu đề trang slide"
                        />
                      </label>
                    </div>
                    <label className="block space-y-1.5 text-sm font-medium">
                      <span>Phụ đề / Mục tiêu trang (tùy chọn)</span>
                      <input
                        className={fieldClass}
                        value={slideSubtitle}
                        onChange={(e) => setSlideSubtitle(e.target.value)}
                        placeholder="Nhập phụ đề ngắn"
                      />
                    </label>
                    <label className="block space-y-1.5 text-sm font-medium">
                      <span>Các ý nội dung (mỗi dòng 1 ý)</span>
                      <textarea
                        rows={3}
                        className={fieldClass}
                        value={slidePointsText}
                        onChange={(e) => setSlidePointsText(e.target.value)}
                        placeholder="Nhập từng ý nội dung, nhấn Enter để xuống dòng..."
                      />
                    </label>
                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <label className="min-w-[220px] flex-1 space-y-1.5 text-sm font-medium">
                        <span>Ghi chú giảng viên (tùy chọn)</span>
                        <input
                          className={fieldClass}
                          value={slideNote}
                          onChange={(e) => setSlideNote(e.target.value)}
                          placeholder="Gợi ý giảng dạy cho giáo viên"
                        />
                      </label>
                      <button type="button" onClick={handleAddSlide} className={secondaryBtn}>
                        + Thêm trang Slide
                      </button>
                    </div>

                    {slides.length > 0 && (
                      <div className="space-y-2 border-t border-[#E8E3DA] pt-3">
                        {slides.map((s, idx) => (
                          <div
                            key={s.id}
                            className="flex items-center justify-between rounded-lg border border-[#E8E3DA] bg-white px-3.5 py-2.5 text-sm"
                          >
                            <span>
                              <strong className="text-[#111111]">Slide {idx + 1}:</strong> {s.title}{' '}
                              <span className="text-xs text-[#64748B]">({s.layout})</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => setSlides((prev) => prev.filter((x) => x.id !== s.id))}
                              className="text-xs font-medium text-red-600"
                            >
                              Xóa
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4 rounded-xl border border-[#E8E3DA] bg-[#F8F6F2] p-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <label className="space-y-1.5 text-sm font-medium">
                        <span>Giai đoạn bài tập</span>
                        <select
                          className={fieldClass}
                          value={exPhase}
                          onChange={(e) => setExPhase(e.target.value as ExercisePhase)}
                        >
                          <option value="PRE_CLASS">Pre-class Exercises (Trước buổi học)</option>
                          <option value="POST_CLASS">Post-class Exercises (Sau buổi học)</option>
                        </select>
                      </label>
                      <label className="space-y-1.5 text-sm font-medium">
                        <span>Tên bài tập</span>
                        <input
                          className={fieldClass}
                          value={exTitle}
                          onChange={(e) => setExTitle(e.target.value)}
                          placeholder="Ví dụ: Pre-class Reading Quiz"
                        />
                      </label>
                    </div>

                    <div className="rounded-lg border border-[#E8E3DA] bg-white p-4 space-y-3">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                        Thêm câu hỏi trắc nghiệm ({draftQuestions.length} câu đã thêm)
                      </p>
                      <input
                        className={fieldClass}
                        value={qPrompt}
                        onChange={(e) => setQPrompt(e.target.value)}
                        placeholder="Nhập nội dung câu hỏi..."
                      />
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <input className={fieldClass} value={qOptA} onChange={(e) => setQOptA(e.target.value)} placeholder="Đáp án A *" />
                        <input className={fieldClass} value={qOptB} onChange={(e) => setQOptB(e.target.value)} placeholder="Đáp án B *" />
                        <input className={fieldClass} value={qOptC} onChange={(e) => setQOptC(e.target.value)} placeholder="Đáp án C" />
                        <input className={fieldClass} value={qOptD} onChange={(e) => setQOptD(e.target.value)} placeholder="Đáp án D" />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <label className="flex items-center gap-2 text-sm font-medium">
                          <span>Đáp án đúng:</span>
                          <select
                            className="rounded-lg border border-[#E8E3DA] bg-white px-3 py-1.5 text-sm"
                            value={qCorrect}
                            onChange={(e) => setQCorrect(Number(e.target.value))}
                          >
                            <option value={0}>A</option>
                            <option value={1}>B</option>
                            <option value={2}>C</option>
                            <option value={3}>D</option>
                          </select>
                        </label>
                        <div className="flex gap-2">
                          <button type="button" onClick={handleAddQuestion} className={secondaryBtn}>
                            + Thêm câu hỏi
                          </button>
                          <button type="button" onClick={handleSaveExercise} className={primaryBtn}>
                            Lưu bộ bài tập này
                          </button>
                        </div>
                      </div>
                    </div>

                    {exercises.length > 0 && (
                      <div className="space-y-2 border-t border-[#E8E3DA] pt-3">
                        {exercises.map((ex) => (
                          <div
                            key={ex.id}
                            className="flex items-center justify-between rounded-lg border border-[#E8E3DA] bg-white px-3.5 py-2.5 text-sm"
                          >
                            <span>
                              <span className="mr-2 rounded bg-[#EAF2FC] px-2 py-0.5 text-xs font-semibold text-[#111111]">
                                {ex.phase === 'PRE_CLASS' ? 'Pre-class' : 'Post-class'}
                              </span>
                              <strong>{ex.title}</strong> ({ex.questions.length} câu hỏi)
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setExercises((prev) => prev.filter((x) => x.id !== ex.id))
                              }
                              className="text-xs font-medium text-red-600"
                            >
                              Xóa
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="flex justify-end">
                  <button type="submit" disabled={savingLesson} className={primaryBtn}>
                    {savingLesson ? 'Đang lưu...' : 'Lưu bài học vào Level'}
                  </button>
                </div>
              </form>
              )}

              <div className="overflow-hidden rounded-xl border border-[#E8E3DA] bg-white">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E3DA] bg-[#F8F6F2] px-6 pt-4">
                  <div className="flex items-center gap-2" role="tablist" aria-label="Giáo trình Level">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={curriculumTab === 'lessons'}
                      onClick={() => setCurriculumTab('lessons')}
                      className={`rounded-t-xl px-5 py-2.5 text-sm font-bold transition ${
                        curriculumTab === 'lessons'
                          ? 'bg-[#036F65] text-white'
                          : 'text-[#111111] hover:bg-[#EAF2FC]'
                      }`}
                    >
                      Bài học ({levelLessons.length})
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={curriculumTab === 'exercises'}
                      onClick={() => setCurriculumTab('exercises')}
                      className={`rounded-t-xl px-5 py-2.5 text-sm font-bold transition ${
                        curriculumTab === 'exercises'
                          ? 'bg-[#036F65] text-white'
                          : 'text-[#111111] hover:bg-[#EAF2FC]'
                      }`}
                    >
                      Bài tập
                    </button>
                  </div>
                  <div className="flex items-center gap-3 pb-2">
                    <span className="text-xs font-medium text-[#64748B]">
                      Level: {selectedLevel.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowLessonComposer((v) => !v)}
                      title={showLessonComposer ? 'Ẩn mục soạn bài học' : 'Mở mục soạn bài học'}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#036F65] px-3.5 text-xs font-semibold text-white transition hover:bg-[#025A52]"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        {showLessonComposer ? (
                          <path d="M18 6 6 18M6 6l12 12" />
                        ) : (
                          <path d="M12 5v14M5 12h14" />
                        )}
                      </svg>
                      {showLessonComposer ? 'Đóng soạn bài' : 'Soạn bài học'}
                    </button>
                  </div>
                </div>

                <div className="p-6">
                  {loadingLessons ? (
                    <p className="text-sm text-[#64748B]">Đang tải...</p>
                  ) : levelLessons.length === 0 ? (
                    <p className="text-sm text-[#64748B]">
                      Chưa có bài học nào trong Level này.
                    </p>
                  ) : curriculumTab === 'lessons' ? (
                    <div className="space-y-4">
                      {Array.from(new Set(levelLessons.map((l) => l.unitTitle))).map((unit) => (
                        <div
                          key={unit}
                          className="rounded-xl border border-[#E8E3DA] bg-[#F8F6F2] p-4"
                        >
                          <h4 className="mb-3 text-sm font-bold text-[#111111]">{unit}</h4>
                          <div className="space-y-2.5">
                            {levelLessons
                              .filter((l) => l.unitTitle === unit)
                              .map((lesson, idx) => {
                                const parsedSlides = safeParseJson<EduSlide[]>(
                                  lesson.slidesJson,
                                  [],
                                );
                                return (
                                  <div
                                    key={lesson.id}
                                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8E3DA] bg-white p-3.5"
                                  >
                                    <div>
                                      <p className="text-sm font-bold text-[#1E293B]">
                                        {idx + 1}. {lesson.title}
                                      </p>
                                      <p className="mt-1 text-xs text-[#64748B]">
                                        {parsedSlides.length} trang Slide EduConnect
                                      </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      {parsedSlides.length > 0 && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setPreviewSlides({
                                              title: lesson.title,
                                              slides: parsedSlides,
                                            })
                                          }
                                          className={primaryBtn}
                                        >
                                          Xem bài giảng (Slide)
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteLesson(lesson.id)}
                                        className="rounded-lg border border-[#E8E3DA] bg-white px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
                                      >
                                        Xóa
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {levelLessons.map((lesson) => {
                        const rawExercises = safeParseJson<EduExercise[]>(
                          lesson.exercisesJson,
                          [],
                        );
                        const parsedExercises: EduExercise[] = Array.isArray(rawExercises)
                          ? rawExercises.map((ex, idx) => {
                              const legacy = ex as unknown as {
                                prompt?: string;
                                question?: string;
                                options?: string[];
                                correctIndex?: number;
                              };
                              const hasQuestions = Array.isArray(ex?.questions);
                              const fallbackQuestions =
                                !hasQuestions && (legacy?.prompt || legacy?.question)
                                  ? [
                                      {
                                        id: ex?.id || `q-${lesson.id}-${idx}`,
                                        prompt: legacy.prompt || legacy.question || '',
                                        options: Array.isArray(legacy.options) ? legacy.options : [],
                                        correctIndex: typeof legacy.correctIndex === 'number' ? legacy.correctIndex : 0,
                                      },
                                    ]
                                  : [];
                              return {
                                id: ex?.id || `ex-${lesson.id}-${idx}`,
                                phase: ex?.phase === 'PRE_CLASS' ? 'PRE_CLASS' : 'POST_CLASS',
                                title: ex?.title || legacy?.question || `Bài tập ${idx + 1}`,
                                questions: hasQuestions ? ex.questions : fallbackQuestions,
                              };
                            })
                          : [];
                        return (
                          <div
                            key={lesson.id}
                            className="rounded-xl border border-[#E8E3DA] bg-[#F8F6F2] p-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div>
                                <p className="text-xs font-semibold text-[#111111]">
                                  {lesson.unitTitle}
                                </p>
                                <p className="text-sm font-bold text-[#1E293B]">{lesson.title}</p>
                              </div>
                              {parsedExercises.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPreviewExercises({
                                      title: lesson.title,
                                      exercises: parsedExercises,
                                    })
                                  }
                                  className={primaryBtn}
                                >
                                  Xem bài tập ({parsedExercises.length})
                                </button>
                              )}
                            </div>

                            {parsedExercises.length === 0 ? (
                              <p className="mt-2 text-xs text-[#94A3B8]">
                                Chưa có bài tập cho bài học này.
                              </p>
                            ) : (
                              <div className="mt-3 space-y-2">
                                {parsedExercises.map((ex) => (
                                  <div
                                    key={ex.id}
                                    className="flex items-center justify-between rounded-lg border border-[#E8E3DA] bg-white px-3.5 py-2.5 text-xs"
                                  >
                                    <span className="font-semibold text-[#1E293B]">
                                      {ex.phase === 'PRE_CLASS'
                                        ? 'Pre-class Exercises'
                                        : 'Post-class Exercises'}{' '}
                                      — {ex.title}
                                    </span>
                                    <span className="rounded-full bg-[#EAF2FC] px-2.5 py-0.5 font-semibold text-[#111111]">
                                      {Array.isArray(ex.questions) ? ex.questions.length : 0} câu hỏi
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {previewSlides && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/60 p-4">
          <div className="w-full max-w-4xl">
            <EduConnectSlideViewer
              courseOrLevelName={`Level: ${selectedLevel?.name || 'EduConnect'}`}
              lessonTitle={previewSlides.title}
              slides={previewSlides.slides}
              onClose={() => setPreviewSlides(null)}
            />
          </div>
        </div>
      )}

      {previewExercises && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/60 p-4">
          <div className="w-full max-w-4xl">
            <EduConnectExerciseViewer
              courseOrLevelName={`Level: ${selectedLevel?.name || 'EduConnect'}`}
              lessonTitle={previewExercises.title}
              exercises={previewExercises.exercises}
              showAnswers
              onClose={() => setPreviewExercises(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
