import { useEffect, useState } from 'react';
import { apiRequest } from '../../services/apiClient';
import { isWithinClassroomWindow, type ClassroomSession } from './classSession';

export interface CallHistoryEntry {
  id: string;
  roomId: string;
  courseTitle: string;
  lessonTitle?: string;
  peerName: string;
  durationSeconds: number;
  endedAt: string;
  recordUrl?: string;
}

function formatDuration(sec: number) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return (parts[0]?.[0] || 'G').toUpperCase();
}

export function CallHistoryPanel({
  role,
  history,
  activeCourseTitle,
  activePeerName,
  activeScheduleText,
  hasActiveSchedule = false,
  onStartCall,
  canStartCall = true,
  callWindowMessage,
  upcomingSessions = [],
  onJoinSession,
  onOpenExercise,
  onGoToSchedule,
  onBackDashboard,
}: {
  role: 'TEACHER' | 'STUDENT';
  history: CallHistoryEntry[];
  activeCourseTitle: string;
  activePeerName: string;
  activeScheduleText?: string;
  hasActiveSchedule?: boolean;
  onStartCall: () => void;
  canStartCall?: boolean;
  callWindowMessage?: string;
  upcomingSessions?: ClassroomSession[];
  onJoinSession?: (session: ClassroomSession) => void;
  onOpenExercise?: (entry: CallHistoryEntry) => void;
  onGoToSchedule?: () => void;
  onBackDashboard?: () => void;
}) {
  const [playingEntry, setPlayingEntry] = useState<CallHistoryEntry | null>(null);
  const [resolvedRecordUrl, setResolvedRecordUrl] = useState('');
  const [recordLoadError, setRecordLoadError] = useState(false);
  const [resolvingRecord, setResolvingRecord] = useState(false);
  const [showAllUpcoming, setShowAllUpcoming] = useState(false);
  useEffect(() => {
    let current = true;
    const path = playingEntry?.recordUrl;
    setRecordLoadError(false);
    if (path && /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webm|mp4)$/i.test(path)) {
      setResolvingRecord(true);
      setResolvedRecordUrl('');
      const [ownerId, fileName] = path.split('/');
      apiRequest<{ signedUrl: string }>(`/files/${ownerId}/${fileName}/signed-url`)
        .then(result => {
          if (current) {
            setResolvedRecordUrl(result.signedUrl);
            setResolvingRecord(false);
          }
        })
        .catch(() => {
          if (current) {
            setResolvedRecordUrl('');
            setRecordLoadError(true);
            setResolvingRecord(false);
          }
        });
    } else {
      setResolvingRecord(false);
      setResolvedRecordUrl(path || '');
    }
    return () => { current = false; };
  }, [playingEntry]);

function formatTimeShort(t: string) {
  return t.replace(/(\d{2}:\d{2}):\d{2}/g, '$1').trim();
}

  const nextSession = upcomingSessions[0];
  const scheduleParts = (activeScheduleText || '').split('·').map(s => s.trim()).filter(Boolean);
  const heroDate = nextSession?.sessionDate || (scheduleParts.length >= 2 ? scheduleParts[0] : '');
  const heroTime = nextSession
    ? `${formatTimeShort(nextSession.startTime)} – ${formatTimeShort(nextSession.endTime)}`
    : formatTimeShort(scheduleParts.length >= 2 ? scheduleParts.slice(1).join(' · ').replace('-', '–') : activeScheduleText || '');

  return (
    <div className="w-full space-y-6">
      <section className="rounded-2xl bg-[#036F65] p-6 sm:p-7 text-white">
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#FFE59A] px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-[#111111]">
              <span className={`h-2 w-2 rounded-full ${canStartCall && hasActiveSchedule ? 'animate-ping bg-emerald-600' : 'bg-[#036F65]'}`} />
              {canStartCall && hasActiveSchedule ? 'Đang đến giờ học 1:1' : 'Phòng học 1:1 trực tuyến'}
            </span>

            <h2 className="mt-4 text-3xl sm:text-[32px] font-extrabold leading-tight text-white">
              {hasActiveSchedule
                ? activeCourseTitle
                : role === 'TEACHER'
                  ? 'Chưa có lịch dạy nào được đặt'
                  : 'Chưa có lịch học nào được đặt'}
            </h2>

            {hasActiveSchedule ? (
              <div className="mt-4 flex items-center gap-3.5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#FFB5C1] text-sm font-bold text-[#111111]">
                  {getInitials(activePeerName || 'G')}
                </span>
                <div className="leading-tight">
                  <span className="block text-xs text-white/80">
                    {role === 'TEACHER' ? 'Học viên phụ trách' : 'Giáo viên phụ trách'}
                  </span>
                  <span className="mt-0.5 block text-base font-bold text-white">
                    {activePeerName}
                  </span>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-sm text-white/85">
                {role === 'TEACHER'
                  ? 'Vui lòng mở khung giờ dạy và chờ học viên đặt lịch để bắt đầu phòng dạy 1:1.'
                  : 'Vui lòng chọn và đặt lịch học trước khi vào phòng học 1:1.'}
              </p>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-3">
              {hasActiveSchedule ? (
                <button
                  type="button"
                  onClick={onStartCall}
                  disabled={!canStartCall}
                  title={!canStartCall ? callWindowMessage : undefined}
                  className={`inline-flex items-center gap-2 rounded-full px-6 py-3 text-[13px] font-bold transition ${
                    canStartCall
                      ? 'bg-emerald-400 text-[#093229] shadow-[0_0_24px_rgba(52,211,153,0.7)] ring-4 ring-emerald-300/40 hover:bg-emerald-300'
                      : 'cursor-not-allowed bg-white/90 text-[#475569]'
                  }`}
                >
                  {canStartCall ? (role === 'TEACHER' ? '🎥 Vào phòng dạy ngay' : '🎥 Vào học ngay') : '🔒 Chưa đến giờ vào lớp'}
                </button>
              ) : (
                onGoToSchedule && (
                  <button
                    type="button"
                    onClick={onGoToSchedule}
                    className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-[13px] font-bold text-[#111111] shadow-xs transition hover:bg-emerald-50"
                  >
                    {role === 'TEACHER' ? '📅 Đăng ký lịch dạy' : '📅 Chọn lịch học ngay'}
                  </button>
                )
              )}

              {onBackDashboard && (
                <button
                  type="button"
                  onClick={onBackDashboard}
                  className="rounded-full bg-white px-6 py-3 text-[13px] font-bold text-[#1E293B] shadow-xs transition hover:bg-slate-100"
                >
                  Về trang tổng quan
                </button>
              )}
            </div>
          </div>

          {hasActiveSchedule && (heroTime || heroDate) && (
            <div className="lg:col-span-5 lg:pl-4">
              <div className="rounded-2xl bg-black/15 p-5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                    {canStartCall ? 'Đang diễn ra' : 'Buổi học tiếp theo'}
                  </span>
                  <span
                    className={`rounded-full px-3 py-0.5 text-xs font-bold ${
                      canStartCall ? 'bg-emerald-400 text-[#093229]' : 'bg-amber-300/20 text-amber-200'
                    }`}
                  >
                    {canStartCall ? 'Đang mở phòng' : 'Sắp diễn ra'}
                  </span>
                </div>

                <div className="mt-3.5 flex items-center gap-3">
                  <svg viewBox="0 0 24 24" className="h-8 w-8 shrink-0 text-amber-300" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 7v5l3 2" />
                  </svg>
                  <span className="text-4xl font-extrabold leading-none tracking-tight text-white">
                    {heroTime}
                  </span>
                </div>

                {heroDate && (
                  <div className="mt-3 flex items-center gap-2 text-base font-bold text-amber-200">
                    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-amber-300" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="4" width="18" height="18" rx="2" />
                      <path d="M16 2v4M8 2v4M3 10h18" />
                    </svg>
                    <span>{heroDate}</span>
                  </div>
                )}

                <div className="mt-3 flex items-center gap-1.5 border-t border-white/10 pt-3 text-[12.5px] font-medium text-emerald-100/90">
                  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-emerald-200" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 16v-4M12 8h.01" />
                  </svg>
                  <span>Phòng học mở trước giờ bắt đầu 15 phút</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {upcomingSessions.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-[#E8E2D9] bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E3DA] px-6 py-4">
            <div className="flex items-center gap-2.5">
              <h3 className="text-[15px] font-bold text-[#1E293B]">Lịch các buổi học 1:1</h3>
              <span className="rounded-md bg-[#EAF2FC] px-2.5 py-0.5 text-xs font-semibold text-[#111111]">
                {upcomingSessions.length}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[11.5px] text-[#64748B]">Nút vào lớp tự động sáng lên trước giờ học 15 phút</span>
              {upcomingSessions.length > 3 && (
                <button
                  type="button"
                  onClick={() => setShowAllUpcoming(v => !v)}
                  className="rounded-lg border border-[#D7E0EA] px-2.5 py-1 text-[11.5px] font-semibold text-[#111111] transition hover:bg-[#F3F8F7]"
                >
                  {showAllUpcoming ? 'Thu gọn' : `Xem thêm (${upcomingSessions.length - 3})`}
                </button>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 p-5 md:grid-cols-3">
            {(showAllUpcoming ? upcomingSessions : upcomingSessions.slice(0, 3)).map((s, idx) => {
              const ready = isWithinClassroomWindow(s);
              return (
                <div
                  key={s.id}
                  className={`flex items-center justify-between gap-3 rounded-xl border p-4 transition ${
                    ready
                      ? 'border-emerald-300 bg-emerald-50/60 shadow-xs'
                      : 'border-[#E5ECEB] bg-[#FAFDFC] hover:border-[#111111]/35 hover:bg-white'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#EAF2FC] px-2.5 py-0.5 text-[11px] font-bold text-[#111111]">
                        Buổi {idx + 1}
                      </span>
                      <p className="truncate text-sm font-bold text-[#1E293B]">{s.courseTitle}</p>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF3E7] px-2.5 py-0.5 font-bold text-[#8A4B08]">
                        <span>🕒</span>
                        <span>{s.sessionDate} · {s.startTime.slice(0, 5)} – {s.endTime.slice(0, 5)}</span>
                      </span>
                      {(s.teacherName || s.studentName) && (
                        <span>{role === 'TEACHER' ? `HV: ${s.studentName || ''}` : `GV: ${s.teacherName || ''}`}</span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!ready}
                    onClick={() => (onJoinSession ? onJoinSession(s) : onStartCall())}
                    className={`shrink-0 rounded-xl px-4 py-2 text-xs font-bold transition ${
                      ready
                        ? 'bg-[#036F65] text-white shadow-[0_0_18px_rgba(23,107,99,0.45)] ring-2 ring-emerald-400 hover:bg-[#12564F]'
                        : 'cursor-not-allowed bg-[#E8ECEB] text-[#64748B]'
                    }`}
                  >
                    {ready ? '🎥 Vào học ngay' : 'Chưa đến giờ'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {playingEntry && (
        <section className="overflow-hidden rounded-2xl border border-[#E8E3DA] bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-[#E8E3DA] px-6 py-4">
            <div>
              <h3 className="text-sm font-bold text-[#1E293B]">Đang xem lại Record: {playingEntry.courseTitle}</h3>
              <p className="mt-0.5 text-xs text-[#64748B]">
                {playingEntry.lessonTitle || 'Buổi học 1:1'} · Thời lượng {formatDuration(playingEntry.durationSeconds)} · {playingEntry.endedAt}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPlayingEntry(null)}
              className="rounded-lg border border-[#E8E3DA] px-3 py-1.5 text-xs font-semibold text-[#64748B] hover:bg-slate-50"
            >
              ✕ Đóng video
            </button>
          </div>
          <div className="bg-black p-4">
            {playingEntry.recordUrl ? (
              playingEntry.recordUrl.startsWith('blob:') || playingEntry.recordUrl.endsWith('.webm') || playingEntry.recordUrl.endsWith('.mp4') ? (
                resolvingRecord ? (
                  <div className="py-12 text-center text-xs text-slate-300">Đang tải video ghi hình...</div>
                ) : recordLoadError || !resolvedRecordUrl ? (
                  <div className="py-12 text-center text-xs text-amber-200">
                    Không thể tải tệp ghi hình của buổi học này (tệp không tồn tại trên bộ nhớ đám mây hoặc đã hết hạn).
                  </div>
                ) : (
                  <video src={resolvedRecordUrl} controls autoPlay className="mx-auto max-h-[420px] w-full rounded-lg" />
                )
              ) : (
                <div className="py-12 text-center text-sm text-white">
                  <p className="mb-3">Record buổi học được lưu tại liên kết ngoài:</p>
                  <a
                    href={resolvedRecordUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block rounded-lg bg-[#036F65] px-4 py-2 text-xs font-semibold text-white hover:bg-[#025A52]"
                  >
                    Mở video Record ↗
                  </a>
                </div>
              )
            ) : (
              <div className="py-12 text-center text-xs text-slate-300">
                Buổi học này chưa bật ghi hình (hãy bấm nút <strong>⏺ Ghi hình</strong> trong lúc gọi để lưu video xem lại).
              </div>
            )}
          </div>
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border border-[#E8E3DA] bg-white">
        <div className="flex items-center justify-between border-b border-[#E8E3DA] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <h3 className="text-base font-bold text-[#1E293B]">Lịch sử buổi học &amp; Record</h3>
            <span className="rounded-md bg-[#EAF2FC] px-2.5 py-0.5 text-xs font-semibold text-[#111111]">
              {history.length}
            </span>
          </div>
          <span className="text-xs text-[#64748B]">Tự động lưu sau khi kết thúc cuộc gọi</span>
        </div>

        {history.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-[#64748B]">
            Chưa có lịch sử cuộc gọi nào. Khi bạn tham gia phòng học và bấm <strong>Kết thúc</strong>, lịch sử buổi học &amp; video ghi hình sẽ xuất hiện tại đây.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead className="border-b border-[#E8E3DA] bg-[#F8F6F2] text-xs text-[#64748B]">
                <tr>
                  <th className="px-6 py-3.5 font-medium">Khóa học / Bài học</th>
                  <th className="px-4 py-3.5 font-medium">{role === 'TEACHER' ? 'Học viên' : 'Giáo viên'}</th>
                  <th className="px-4 py-3.5 font-medium">Thời lượng</th>
                  <th className="px-4 py-3.5 font-medium">Thời gian kết thúc</th>
                  <th className="px-4 py-3.5 font-medium">Xem lại Record</th>
                </tr>
              </thead>
              <tbody>
                {history.map((item) => (
                  <tr key={item.id} className="border-b border-[#E8E3DA] hover:bg-slate-50/70">
                    <td className="px-6 py-3.5">
                      <p className="font-semibold text-[#1E293B]">{item.courseTitle}</p>
                      <p className="mt-0.5 text-xs text-[#64748B]">{item.lessonTitle || 'Buổi học trực tuyến 1:1'}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex rounded-full bg-[#EAF2FC] px-2.5 py-0.5 text-xs font-bold text-[#111111]">
                        {item.peerName}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex rounded-full bg-[#FDF3E7] px-2.5 py-0.5 font-mono text-xs font-bold text-[#8A4B08]">
                        {formatDuration(item.durationSeconds)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-[#475569]">
                      {Number.isNaN(Date.parse(item.endedAt))
                        ? item.endedAt
                        : new Date(item.endedAt).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {item.recordUrl ? (
                          <button
                            type="button"
                            onClick={() => setPlayingEntry(item)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#EAF2FC] px-3 py-1.5 text-xs font-semibold text-[#111111] hover:bg-teal-100"
                          >
                            ▶ Xem lại Record
                          </button>
                        ) : (
                          <span className="text-xs text-[#94A3B8]">Không có bản ghi</span>
                        )}
                        {onOpenExercise && (
                          <button
                            type="button"
                            onClick={() => onOpenExercise(item)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#036F65] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#111111]"
                          >
                            📝 Làm bài tập
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
