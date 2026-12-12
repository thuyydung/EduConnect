import type { ReactNode } from 'react';

export type CalendarSlotStatus = 'AVAILABLE' | 'BOOKED' | 'COMPLETED' | 'CANCELLED';

export interface CalendarSlotItem {
  id: string;
  courseTitle: string;
  teacherName: string;
  studentName?: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  status: CalendarSlotStatus;
}

const WEEK_DAYS = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ nhật'];
const SHORT_DAY_LABEL: Record<string, string> = {
  'Thứ Hai': 'Thứ 2',
  'Thứ Ba': 'Thứ 3',
  'Thứ Tư': 'Thứ 4',
  'Thứ Năm': 'Thứ 5',
  'Thứ Sáu': 'Thứ 6',
  'Thứ Bảy': 'Thứ 7',
  'Chủ nhật': 'Chủ nhật',
};

const JS_TODAY_VN = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'][new Date().getDay()];

const STATUS_BADGE: Record<CalendarSlotStatus, { label: string; badge: string; card: string }> = {
  AVAILABLE: {
    label: 'Còn trống',
    badge: 'bg-teal-100 text-teal-800',
    card: 'border-teal-200 bg-[#F2F8F7]',
  },
  BOOKED: {
    label: 'Đã đặt',
    badge: 'bg-emerald-100 text-emerald-800',
    card: 'border-emerald-200 bg-[#F1FBF6]',
  },
  COMPLETED: {
    label: 'Hoàn thành',
    badge: 'bg-violet-100 text-violet-800',
    card: 'border-violet-200 bg-[#F7F4FF]',
  },
  CANCELLED: {
    label: 'Đã hủy',
    badge: 'bg-slate-200 text-slate-600',
    card: 'border-slate-200 bg-slate-50 opacity-80',
  },
};

const DAY_ALIASES: Record<string, string> = {
  monday: 'Thứ Hai',
  tuesday: 'Thứ Ba',
  wednesday: 'Thứ Tư',
  thursday: 'Thứ Năm',
  friday: 'Thứ Sáu',
  saturday: 'Thứ Bảy',
  sunday: 'Chủ nhật',
  'thứ hai': 'Thứ Hai',
  'thứ 2': 'Thứ Hai',
  'thứ ba': 'Thứ Ba',
  'thứ 3': 'Thứ Ba',
  'thứ tư': 'Thứ Tư',
  'thứ 4': 'Thứ Tư',
  'thứ năm': 'Thứ Năm',
  'thứ 5': 'Thứ Năm',
  'thứ sáu': 'Thứ Sáu',
  'thứ 6': 'Thứ Sáu',
  'thứ bảy': 'Thứ Bảy',
  'thứ 7': 'Thứ Bảy',
  'chủ nhật': 'Chủ nhật',
  cn: 'Chủ nhật',
};

function normalizeDay(day: string): string {
  const key = day.trim().toLowerCase();
  return DAY_ALIASES[key] ?? day.trim();
}

export function WeeklyCalendarGrid<T extends CalendarSlotItem>({
  slots,
  emptyText = 'Trống',
  renderFooter,
}: {
  slots: T[];
  emptyText?: string;
  renderFooter?: (slot: T) => ReactNode;
}) {
  return (
    <div className="overflow-x-auto">
      <div className="grid min-w-[780px] grid-cols-7 divide-x divide-[#E2E8F0] border-t border-[#E2E8F0] xl:min-w-0">
        {WEEK_DAYS.map((day) => {
          const daySlots = slots
            .filter((s) => normalizeDay(s.dayOfWeek) === day)
            .sort((a, b) => a.startTime.localeCompare(b.startTime));
          const isToday = day === JS_TODAY_VN;

          return (
            <div key={day} className="flex min-h-[260px] flex-col bg-white">
              <div
                className={`flex items-center justify-between border-b border-[#E2E8F0] px-3 py-3 ${
                  isToday ? 'bg-[#E7F2F0]' : 'bg-[#F8FAFC]'
                }`}
              >
                <span className={`text-xs font-bold ${isToday ? 'text-[#267B75]' : 'text-[#334155]'}`}>
                  {SHORT_DAY_LABEL[day]}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    daySlots.length > 0 ? 'bg-white text-[#267B75] shadow-2xs' : 'text-[#94A3B8]'
                  }`}
                >
                  {daySlots.length}
                </span>
              </div>

              <div className="flex-1 space-y-2.5 p-2.5">
                {daySlots.length === 0 ? (
                  <div className="flex h-full min-h-[180px] items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] bg-[#FAFCFF] text-[11px] text-[#94A3B8]">
                    {emptyText}
                  </div>
                ) : (
                  daySlots.map((slot) => {
                    const style = STATUS_BADGE[slot.status];
                    return (
                      <div
                        key={slot.id}
                        className={`rounded-xl border p-2.5 shadow-2xs transition hover:shadow-sm ${style.card}`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono text-[11px] font-bold text-[#267B75]">
                            {slot.startTime} - {slot.endTime}
                          </span>
                          <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${style.badge}`}>
                            {style.label}
                          </span>
                        </div>
                        <p className="mt-1.5 line-clamp-2 text-xs font-bold text-[#1E293B]">{slot.courseTitle}</p>
                        <p className="mt-1 truncate text-[11px] text-[#475569]">GV: {slot.teacherName}</p>
                        <p className="truncate text-[11px] text-[#64748B]">
                          HV: {slot.studentName || <span className="italic text-[#94A3B8]">Chưa có</span>}
                        </p>
                        {renderFooter && <div className="mt-2 border-t border-black/5 pt-2">{renderFooter(slot)}</div>}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
