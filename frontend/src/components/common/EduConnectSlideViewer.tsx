import { useState } from 'react';
import type { EduSlide } from '../../types/curriculum';
import { EduConnectLogo } from './EduConnectLogo';

interface EduConnectSlideViewerProps {
  courseOrLevelName: string;
  lessonTitle: string;
  slides: EduSlide[];
  onClose?: () => void;
}

export function EduConnectSlideViewer({
  courseOrLevelName,
  lessonTitle,
  slides,
  onClose,
}: EduConnectSlideViewerProps) {
  const [index, setIndex] = useState(0);
  const current = slides[index];

  if (!current) {
    return (
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center">
        <p className="text-sm text-[#64748B]">Bài học này chưa có trang Slide EduConnect nào.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[900px] overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white font-sans antialiased shadow-xl">
      <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
        <div className="flex items-center gap-4">
          <EduConnectLogo subtitle={courseOrLevelName} />
          <span className="h-6 border-l border-[#E2E8F0]" />
          <span className="text-sm font-semibold text-[#1E293B]">{lessonTitle}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="rounded-full bg-[#E7F2F0] px-3 py-1 text-xs font-semibold text-[#267B75]">
            Slide {index + 1} / {slides.length}
          </span>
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
      </div>

      <div className="bg-[#F1F5F9]/60 p-6">
        {current.layout === 'TITLE_COVER' && (
          <div className="flex h-[440px] w-full flex-col justify-center overflow-y-auto rounded-2xl bg-gradient-to-br from-[#267B75] to-[#184E4A] p-10 text-white shadow-sm">
            <span className="mb-4 inline-flex w-fit rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider">
              EduConnect Curriculum Slide
            </span>
            <h2 className="text-3xl font-bold tracking-tight">{current.title}</h2>
            {current.subtitle && (
              <p className="mt-3 max-w-2xl text-base text-teal-100">{current.subtitle}</p>
            )}
            {current.points.length > 0 && (
              <ul className="mt-6 space-y-2 border-t border-white/20 pt-5 text-sm text-teal-50">
                {current.points.map((pt, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-teal-300" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {current.layout === 'BULLET_POINTS' && (
          <div className="flex h-[440px] w-full flex-col justify-between overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-8 shadow-sm">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#267B75]">
                Nội dung bài giảng
              </span>
              <h2 className="mt-2 text-2xl font-bold text-[#0F2742]">{current.title}</h2>
              {current.subtitle && (
                <p className="mt-1 text-sm text-[#64748B]">{current.subtitle}</p>
              )}
              <ul className="mt-6 space-y-3">
                {current.points.map((pt, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4 text-sm text-[#1E293B]"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E7F2F0] text-xs font-bold text-[#267B75]">
                      {i + 1}
                    </span>
                    <span className="leading-6">{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
            {current.note && (
              <div className="mt-5 shrink-0 rounded-xl border border-teal-100 bg-[#E7F2F0] px-4 py-3 text-xs text-[#267B75]">
                <strong>Ghi chú giảng viên:</strong> {current.note}
              </div>
            )}
          </div>
        )}

        {current.layout === 'KEY_TAKEAWAY' && (
          <div className="flex h-[440px] w-full flex-col justify-center overflow-y-auto rounded-2xl border-2 border-[#267B75] bg-[#F2F8F7] p-10 shadow-sm">
            <span className="inline-flex w-fit rounded-full bg-[#267B75] px-3 py-1 text-xs font-semibold text-white">
              Trọng tâm ghi nhớ · EduConnect
            </span>
            <h2 className="mt-4 text-2xl font-bold text-[#0F2742]">{current.title}</h2>
            {current.subtitle && (
              <p className="mt-2 text-sm text-[#475569]">{current.subtitle}</p>
            )}
            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {current.points.map((pt, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-teal-200 bg-white p-4 text-sm font-medium text-[#1E293B]"
                >
                  {pt}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
        <button
          type="button"
          disabled={index === 0}
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-medium text-[#1E293B] disabled:opacity-40"
        >
          ← Slide trước
        </button>
        <div className="flex gap-1.5">
          {slides.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-label={`Slide ${i + 1}`}
              onClick={() => setIndex(i)}
              className={`h-2.5 rounded-full transition-all ${
                i === index ? 'w-6 bg-[#267B75]' : 'w-2.5 bg-slate-300'
              }`}
            />
          ))}
        </div>
        <button
          type="button"
          disabled={index >= slides.length - 1}
          onClick={() => setIndex((i) => Math.min(slides.length - 1, i + 1))}
          className="rounded-lg bg-[#267B75] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
        >
          Slide tiếp →
        </button>
      </div>
    </div>
  );
}
