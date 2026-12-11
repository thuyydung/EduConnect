import { useEffect, useState } from 'react';
import { apiRequest } from '../../services/apiClient';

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
  onGoToSchedule?: () => void;
  onBackDashboard?: () => void;
}) {
  const [playingEntry, setPlayingEntry] = useState<CallHistoryEntry | null>(null);
  const [resolvedRecordUrl, setResolvedRecordUrl] = useState('');
  useEffect(() => {
    let current = true;
    const path = playingEntry?.recordUrl;
    if (path && /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webm|mp4)$/i.test(path)) {
      const [ownerId, fileName] = path.split('/');
      apiRequest<{ signedUrl: string }>(`/files/${ownerId}/${fileName}/signed-url`)
        .then(result => { if (current) setResolvedRecordUrl(result.signedUrl); })
        .catch(() => { if (current) setResolvedRecordUrl(''); });
    } else setResolvedRecordUrl(path || '');
    return () => { current = false; };
  }, [playingEntry]);

  return (
    <div className="mx-auto max-w-[1040px] space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#0B58A6] px-7 py-6 text-white shadow-[0_8px_28px_rgba(11,88,166,0.15)]">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider">
            <span className="h-1.5 w-1.5 rounded-full bg-[#78C6FF]" />
            Phòng học 1:1 trực tuyến
          </span>
          <h2 className="mt-3 text-xl font-bold">
            {hasActiveSchedule
              ? activeCourseTitle
              : role === 'TEACHER'
                ? 'Chưa có lịch dạy nào được đặt'
                : 'Chưa có lịch học nào được đặt'}
          </h2>
          <p className="mt-1 text-xs text-blue-100">
            {hasActiveSchedule
              ? `${role === 'TEACHER' ? 'Học viên' : 'Giáo viên'}: ${activePeerName}${activeScheduleText ? ` · ${activeScheduleText}` : ''}`
              : role === 'TEACHER'
                ? 'Vui lòng mở khung giờ dạy và chờ học viên đặt lịch để bắt đầu phòng dạy 1:1.'
                : 'Vui lòng chọn và đặt lịch học trước khi vào phòng học 1:1.'}
          </p>
          {!canStartCall && hasActiveSchedule && callWindowMessage && <p className="mt-2 text-xs text-blue-100/80">{callWindowMessage}</p>}
        </div>
        <div className="flex flex-wrap gap-2.5">
          {onBackDashboard && (
            <button
              type="button"
              onClick={onBackDashboard}
              className="rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              Về trang tổng quan
            </button>
          )}
          {hasActiveSchedule ? (
            <button
              type="button"
              onClick={onStartCall}
              disabled={!canStartCall}
              title={!canStartCall ? callWindowMessage : undefined}
              className="rounded-xl bg-white px-5 py-2.5 text-xs font-bold text-[#0B58A6] transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {canStartCall ? (role === 'TEACHER' ? '🎥 Vào phòng dạy ngay' : '🎥 Vào phòng học ngay') : 'Chưa đến giờ vào lớp'}
            </button>
          ) : (
            onGoToSchedule && (
              <button
                type="button"
                onClick={onGoToSchedule}
                className="rounded-xl bg-white px-5 py-2.5 text-xs font-bold text-[#0B58A6] transition hover:bg-blue-50"
              >
                {role === 'TEACHER' ? '📅 Đăng ký lịch dạy' : '📅 Chọn lịch học ngay'}
              </button>
            )
          )}
        </div>
      </section>

      {playingEntry && (
        <section className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
            <div>
              <h3 className="text-sm font-bold text-[#1E293B]">Đang xem lại Record: {playingEntry.courseTitle}</h3>
              <p className="mt-0.5 text-xs text-[#64748B]">
                {playingEntry.lessonTitle || 'Buổi học 1:1'} · Thời lượng {formatDuration(playingEntry.durationSeconds)} · {playingEntry.endedAt}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPlayingEntry(null)}
              className="rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold text-[#64748B] hover:bg-slate-50"
            >
              ✕ Đóng video
            </button>
          </div>
          <div className="bg-black p-4">
            {playingEntry.recordUrl ? (
              playingEntry.recordUrl.startsWith('blob:') || playingEntry.recordUrl.endsWith('.webm') || playingEntry.recordUrl.endsWith('.mp4') ? (
                <video src={resolvedRecordUrl} controls autoPlay className="mx-auto max-h-[420px] w-full rounded-lg" />
              ) : (
                <div className="py-12 text-center text-sm text-white">
                  <p className="mb-3">Record buổi học được lưu tại liên kết ngoài:</p>
                  <a
                    href={resolvedRecordUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block rounded-lg bg-[#0B58A6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#084681]"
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

      <section className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <h3 className="text-base font-bold text-[#1E293B]">Lịch sử buổi học &amp; Record</h3>
            <span className="rounded-md bg-[#EBF4FF] px-2.5 py-0.5 text-xs font-semibold text-[#0B58A6]">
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
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#64748B]">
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
                  <tr key={item.id} className="border-b border-[#E2E8F0] hover:bg-slate-50/70">
                    <td className="px-6 py-3.5">
                      <p className="font-semibold text-[#1E293B]">{item.courseTitle}</p>
                      <p className="mt-0.5 text-xs text-[#64748B]">{item.lessonTitle || 'Buổi học trực tuyến 1:1'}</p>
                    </td>
                    <td className="px-4 py-3.5">{item.peerName}</td>
                    <td className="px-4 py-3.5 font-mono text-xs">{formatDuration(item.durationSeconds)}</td>
                    <td className="px-4 py-3.5 text-xs text-[#64748B]">{item.endedAt}</td>
                    <td className="px-4 py-3.5">
                      {item.recordUrl ? (
                        <button
                          type="button"
                          onClick={() => setPlayingEntry(item)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#EBF4FF] px-3 py-1.5 text-xs font-semibold text-[#0B58A6] hover:bg-blue-100"
                        >
                          ▶ Xem lại Record
                        </button>
                      ) : (
                        <span className="text-xs text-[#94A3B8]">Không có bản ghi</span>
                      )}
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
