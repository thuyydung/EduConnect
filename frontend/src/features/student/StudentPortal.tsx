import { useEffect, useState, type ReactNode } from 'react';
import { EduConnectDemoVideoPlayer } from '../../components/common/EduConnectDemoVideoPlayer';
import { EduConnectLogo } from '../../components/common/EduConnectLogo';
import { EduConnectSlideViewer } from '../../components/common/EduConnectSlideViewer';
import { EduConnectExerciseViewer, type ExerciseSubmitResult } from '../../components/common/EduConnectExerciseViewer';
import { LiveClassroom, type CallEndSummary } from '../../components/classroom/LiveClassroom';
import { CallHistoryPanel, loadCallHistory, saveCallHistory, type CallHistoryEntry } from '../../components/classroom/CallHistoryPanel';
import { WeeklyCalendarGrid } from '../../components/schedule/WeeklyCalendarGrid';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../services/apiClient';
import { expandCourseLessons, formatClassCode, formatVnd, getCourseFee, safeParseJson, type EduSlide, type EduExercise } from '../../types/curriculum';

interface StudentLessonItem {
  id: string;
  unitTitle: string;
  title: string;
  orderIndex: number;
  slidesJson: string;
  exercisesJson: string;
}

interface StudentCourseItem {
  id: string;
  title: string;
  description?: string;
  levelId?: string;
  levelName?: string;
  teacherId: string;
  teacherName: string;
  lessonCount: number;
  slotCount: number;
  totalSessions?: number;
  startDate?: string | null;
  endDate?: string | null;
  enrolled: boolean;
  mySlotCount: number;
  lessons: StudentLessonItem[];
}

type ScheduleStatus = 'AVAILABLE' | 'BOOKED' | 'COMPLETED' | 'CANCELLED';

interface StudentScheduleSlot {
  id: string;
  courseId: string;
  courseTitle: string;
  teacherId: string;
  teacherName: string;
  studentId?: string;
  studentName?: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  note?: string;
  status: ScheduleStatus;
  approvalStatus?: string | null;
  classCode?: string | null;
  leaveRequested?: boolean;
  leaveReason?: string | null;
  reminded15m?: boolean;
}

interface StudentNotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

const JS_DAY_TO_VN = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

type IconName =
  | 'grid'
  | 'book'
  | 'calendar'
  | 'settings'
  | 'support'
  | 'help'
  | 'logout'
  | 'bell'
  | 'chevron'
  | 'search'
  | 'arrow'
  | 'clock'
  | 'user'
  | 'video'
  | 'mic'
  | 'camera'
  | 'paperclip'
  | 'send'
  | 'message'
  | 'file'
  | 'upload'
  | 'play'
  | 'check'
  | 'plus'
  | 'lock';

function Icon({ name, size = 20, className = '' }: { name: IconName; size?: number; className?: string }) {
  const paths: Record<IconName, ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" /><rect x="14" y="14" width="7" height="7" rx="2" /></>,
    book: <><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1.03 1.56V21h-4v-.08A1.7 1.7 0 0 0 9 19.37a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.63 15 1.7 1.7 0 0 0 3.08 14H3v-4h.08A1.7 1.7 0 0 0 4.63 9a1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.63 1.7 1.7 0 0 0 10 3.08V3h4v.08A1.7 1.7 0 0 0 15 4.63a1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.37 9 1.7 1.7 0 0 0 20.92 10H21v4h-.08A1.7 1.7 0 0 0 19.4 15Z" /></>,
    support: <><path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4Z" /><path d="M8 9h8M8 13h5" /></>,
    help: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9a2.6 2.6 0 1 1 4.1 2.12c-.9.63-1.6 1.12-1.6 2.38M12 17h.01" /></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    video: <><rect x="3" y="6" width="13" height="12" rx="2" /><path d="m16 10 5-3v10l-5-3Z" /></>,
    mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" /></>,
    camera: <><path d="M15 7h3l3 3v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3l1-2h6Z" /><circle cx="12" cy="13" r="3" /></>,
    paperclip: <path d="m21.4 11.6-8.5 8.5a6 6 0 0 1-8.5-8.5l9-9a4 4 0 0 1 5.7 5.7l-9 9a2 2 0 0 1-2.8-2.8l8.4-8.4" />,
    send: <><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></>,
    message: <><path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4Z" /></>,
    file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><path d="M14 2v6h6M8 13h8M8 17h5" /></>,
    upload: <><path d="M12 16V4m-5 5 5-5 5 5" /><path d="M4 17v3h16v-3" /></>,
    play: <path d="m9 7 8 5-8 5Z" />,
    check: <path d="m5 12 4 4L19 6" />,
    plus: <path d="M12 5v14M5 12h14" />,
    lock: <><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
  };
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

type Page = 'dashboard' | 'schedule' | 'courses' | 'classroom' | 'settings' | 'support';

const navItems: { id: Page; label: string; icon: IconName }[] = [
  { id: 'dashboard', label: 'Trang tổng quan', icon: 'grid' },
  { id: 'courses', label: 'Khóa học của tôi', icon: 'book' },
  { id: 'schedule', label: 'Chọn lịch học', icon: 'calendar' },
  { id: 'classroom', label: 'Phòng học 1:1', icon: 'video' },
  { id: 'settings', label: 'Cài đặt tài khoản', icon: 'settings' },
  { id: 'support', label: 'Yêu cầu hỗ trợ', icon: 'support' },
];

const pageTitles: Record<Page, string> = {
  dashboard: 'Trang tổng quan',
  schedule: 'Chọn lịch học cố định',
  courses: 'Khóa học & Chi tiết bài học',
  classroom: 'Phòng học 1:1',
  settings: 'Cài đặt tài khoản',
  support: 'Trung tâm hỗ trợ',
};

function Button({ children, variant = 'primary', className = '', onClick }: { children: ReactNode; variant?: 'primary' | 'outline' | 'danger'; className?: string; onClick?: () => void }) {
  const styles = variant === 'primary' ? 'bg-[#0B58A6] text-white hover:bg-[#084a8d]' : variant === 'danger' ? 'bg-[#EF4444] text-white hover:bg-red-600' : 'border border-[#D7E0EA] bg-white text-[#334155] hover:bg-slate-50';
  return <button onClick={onClick} className={`inline-flex h-10 items-center justify-center gap-2 rounded-lg px-4 text-[13px] font-semibold transition-colors ${styles} ${className}`}>{children}</button>;
}

function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-[#E2E8F0] bg-white ${className}`}>{children}</div>;
}

function Sidebar({ page, setPage, onLogout }: { page: Page; setPage: (page: Page) => void; onLogout?: () => void }) {
  return <aside className="fixed inset-y-0 left-0 z-20 flex w-[244px] flex-col border-r border-[#E2E8F0] bg-white px-4 py-6">
    <div className="mb-8 px-2">
      <EduConnectLogo subtitle="Học viên" />
    </div>
    <nav className="space-y-1.5">
      {navItems.map(item => {
        const active = page === item.id;
        return <button key={item.id} onClick={() => setPage(item.id)} className={`flex h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[13px] font-semibold transition-colors ${active ? 'bg-[#EBF4FF] text-[#0B58A6]' : 'text-[#64748B] hover:bg-slate-50 hover:text-[#1E293B]'}`}>
          <Icon name={item.icon} size={19} /><span>{item.label}</span>{active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#0B58A6]" />}
        </button>;
      })}
    </nav>
    <div className="mt-auto space-y-1.5 border-t border-[#EDF1F5] pt-4">
      <button onClick={() => setPage('support')} className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-[13px] font-semibold text-[#64748B] hover:bg-slate-50"><Icon name="help" size={19} />Trợ giúp</button>
      <button onClick={onLogout} className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-[13px] font-semibold text-[#EF4444] hover:bg-red-50"><Icon name="logout" size={19} />Đăng xuất</button>
    </div>
  </aside>;
}

function Header({
  title,
  onBack,
  notifications,
  onMarkAllRead,
}: {
  title: string;
  onBack?: () => void;
  notifications: StudentNotificationItem[];
  onMarkAllRead: () => void;
}) {
  const { user } = useAuth();
  const [notifOpen, setNotifOpen] = useState(false);
  const unreadCount = notifications.filter(n => !n.read).length;

  return <header className="fixed left-[244px] right-0 top-0 z-10 flex h-[72px] items-center justify-between border-b border-[#E2E8F0] bg-white px-7">
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={() => (onBack ? onBack() : window.history.back())}
        aria-label="Quay lại"
        title="Quay lại"
        className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#475569] transition hover:bg-slate-50 hover:text-[#0B58A6]"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5m6-6-6 6 6 6" /></svg>
      </button>
      <h1 className="text-[20px] font-bold tracking-tight text-[#1E293B]">{title}</h1>
    </div>
    <div className="relative flex items-center gap-5">
      <button
        type="button"
        onClick={() => setNotifOpen(v => !v)}
        className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2E8F0] text-[#64748B] hover:bg-slate-50"
        aria-label={`Thông báo (${unreadCount} chưa đọc)`}
      >
        <Icon name="bell" size={20} />
        <span className={`absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white px-1 text-[10px] font-bold text-white ${unreadCount > 0 ? 'bg-red-500' : 'bg-[#0B58A6]'}`}>
          {unreadCount}
        </span>
      </button>
      {notifOpen && (
        <div className="absolute right-0 top-14 z-40 w-96 max-w-[calc(100vw-32px)] overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
            <span className="text-xs font-bold text-[#1E293B]">
              Nhắc lịch học &amp; Thông báo ({notifications.length})
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="text-[11px] font-semibold text-[#0B58A6] hover:underline"
              >
                Đánh dấu đã đọc
              </button>
            )}
          </div>
          <div className="max-h-80 divide-y divide-[#F1F5F9] overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="p-6 text-center text-xs text-[#64748B]">
                Chưa có nhắc nhở lịch học nào. Hệ thống sẽ tự động gửi nhắc nhở 15 phút trước giờ vào học.
              </p>
            ) : (
              notifications.map(n => (
                <div key={n.id} className={`p-4 text-xs ${n.read ? 'bg-white' : 'bg-[#EBF4FF]/60'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0B58A6]">{n.title}</span>
                    {!n.read && <span className="h-2 w-2 rounded-full bg-[#0B58A6]" />}
                  </div>
                  <p className="mt-1 leading-5 text-[#334155]">{n.message}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
      <div className="h-8 w-px bg-[#E2E8F0]" />
      <button className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#DCE5EE] bg-[#EBF4FF] text-[13px] font-bold text-[#0B58A6]">{(user?.fullName || 'H').charAt(0).toUpperCase()}</span>
        <span className="text-left"><span className="block text-[13px] font-semibold text-[#1E293B]">{user?.fullName || 'Học viên'}</span><span className="block text-[11px] text-[#94A3B8]">{user?.email || 'Học viên'}</span></span>
        <Icon name="chevron" size={15} className="rotate-90 text-[#94A3B8]" />
      </button>
    </div>
  </header>;
}

function normalizeDayKey(day: string): string {
  const map: Record<string, string> = {
    'Thứ 2': 'Thứ Hai',
    'Thứ 3': 'Thứ Ba',
    'Thứ 4': 'Thứ Tư',
    'Thứ 5': 'Thứ Năm',
    'Thứ 6': 'Thứ Sáu',
    'Thứ 7': 'Thứ Bảy',
    'Chủ Nhật': 'Chủ nhật',
  };
  return map[day] || day;
}

function formatDateVi(d: Date): string {
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

function getNextSessionDate(slots: StudentScheduleSlot[], fromDate: Date): { slot: StudentScheduleSlot; date: Date } | null {
  if (slots.length === 0) return null;
  const slotDaySet = new Map<string, StudentScheduleSlot>();
  slots.forEach(s => slotDaySet.set(normalizeDayKey(s.dayOfWeek), s));

  for (let offset = 0; offset < 14; offset++) {
    const candidate = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate() + offset);
    const dayName = JS_DAY_TO_VN[candidate.getDay()];
    const match = slotDaySet.get(dayName);
    if (match) {
      if (offset === 0) {
        const [eh, em] = match.endTime.split(':').map(Number);
        const endMinutes = (eh || 0) * 60 + (em || 0);
        const nowMinutes = fromDate.getHours() * 60 + fromDate.getMinutes();
        if (nowMinutes >= endMinutes) continue;
      }
      return { slot: match, date: candidate };
    }
  }
  return { slot: slots[0], date: fromDate };
}

function computeSessionStats(
  mySlots: StudentScheduleSlot[],
  enrolledCourses: StudentCourseItem[],
  now: Date,
) {
  const bookedSlots = mySlots.filter(s => s.status === 'BOOKED');
  const completedSlots = mySlots.filter(s => s.status === 'COMPLETED');
  const activeCourse = enrolledCourses[0];

  if (!activeCourse && bookedSlots.length === 0 && completedSlots.length === 0) {
    return { total: 0, completed: 0, scheduled: 0, unscheduled: 0 };
  }

  const total = activeCourse?.totalSessions || 36;
  if (bookedSlots.length === 0 && completedSlots.length > 0) {
    return { total, completed: total, scheduled: 0, unscheduled: 0 };
  }

  const weekdaySlots = new Map<string, StudentScheduleSlot>();
  bookedSlots.forEach(s => weekdaySlots.set(normalizeDayKey(s.dayOfWeek), s));

  let completed = 0;
  if (activeCourse?.startDate && weekdaySlots.size > 0) {
    const [sy, sm, sd] = activeCourse.startDate.split('-').map(Number);
    if (sy && sm && sd) {
      const cursor = new Date(sy, sm - 1, sd);
      const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const nowMinutes = now.getHours() * 60 + now.getMinutes();

      while (cursor <= todayMidnight && completed < total) {
        const dayName = JS_DAY_TO_VN[cursor.getDay()];
        const slot = weekdaySlots.get(dayName);
        if (slot) {
          if (cursor < todayMidnight) {
            completed += 1;
          } else {
            const [eh, em] = slot.endTime.split(':').map(Number);
            const endMinutes = (eh || 0) * 60 + (em || 0);
            if (nowMinutes >= endMinutes) {
              completed += 1;
            }
          }
        }
        cursor.setDate(cursor.getDate() + 1);
      }
    }
  }

  const scheduled = Math.max(0, total - completed);
  return { total, completed, scheduled, unscheduled: 0 };
}

function Dashboard({
  studentName,
  setPage,
  onEnterClassroom,
  mySlots,
  enrolledCourses,
  onSendLeaveRequest,
}: {
  studentName: string;
  setPage: (page: Page) => void;
  onEnterClassroom: (slot: StudentScheduleSlot) => void;
  mySlots: StudentScheduleSlot[];
  enrolledCourses: StudentCourseItem[];
  onSendLeaveRequest: (slotIds: string[], reason: string, summary: string) => void;
}) {
  const bookedSlots = mySlots.filter(s => s.status === 'BOOKED');
  const now = new Date();
  const [calMonth, setCalMonth] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const [selectedDay, setSelectedDay] = useState(now.getDate());
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [leaveStart, setLeaveStart] = useState('');
  const [leaveEnd, setLeaveEnd] = useState('');
  const [leaveReason, setLeaveReason] = useState('');
  const [selectedLeaveDates, setSelectedLeaveDates] = useState<string[]>([]);
  const [activeExercise, setActiveExercise] = useState<{
    courseTitle: string;
    lessonTitle: string;
    exercises: EduExercise[];
  } | null>(null);

  const daysInMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 0).getDate();
  const firstDayOffset = (new Date(calMonth.getFullYear(), calMonth.getMonth(), 1).getDay() + 6) % 7;
  const activeWeekdays = new Set(bookedSlots.map(s => normalizeDayKey(s.dayOfWeek)));
  const selectedDateObj = new Date(calMonth.getFullYear(), calMonth.getMonth(), Math.min(selectedDay, daysInMonth));
  const selectedDayName = JS_DAY_TO_VN[selectedDateObj.getDay()];
  const daySlots = bookedSlots.filter(s => normalizeDayKey(s.dayOfWeek) === selectedDayName);

  const nextSession = getNextSessionDate(bookedSlots, now);
  const nextClass = nextSession?.slot;
  const sessionStats = computeSessionStats(mySlots, enrolledCourses, now);

  // Exercises from enrolled courses only
  const enrolledExercises = enrolledCourses.flatMap(course =>
    course.lessons
      .map(lesson => ({
        courseTitle: course.title,
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        unitTitle: lesson.unitTitle,
        exercises: safeParseJson<EduExercise[]>(lesson.exercisesJson, []),
      }))
      .filter(item => item.exercises.length > 0),
  );

  // Sessions matching leave date range
  const leaveSessions = (() => {
    if (!leaveStart || !leaveEnd || bookedSlots.length === 0) return [];
    const [sy, sm, sd] = leaveStart.split('-').map(Number);
    const [ey, em, ed] = leaveEnd.split('-').map(Number);
    if (!sy || !sm || !sd || !ey || !em || !ed) return [];
    const start = new Date(sy, sm - 1, sd);
    const end = new Date(ey, em - 1, ed);
    if (end < start) return [];

    const slotByDay = new Map<string, StudentScheduleSlot>();
    bookedSlots.forEach(s => slotByDay.set(normalizeDayKey(s.dayOfWeek), s));

    const results: { key: string; dateStr: string; slot: StudentScheduleSlot }[] = [];
    const cursor = new Date(start);
    let guard = 0;
    while (cursor <= end && guard < 60) {
      const dayName = JS_DAY_TO_VN[cursor.getDay()];
      const match = slotByDay.get(dayName);
      if (match) {
        const dateStr = formatDateVi(cursor);
        results.push({ key: `${dateStr}-${match.id}`, dateStr, slot: match });
      }
      cursor.setDate(cursor.getDate() + 1);
      guard += 1;
    }
    return results;
  })();

  if (activeExercise) {
    return (
      <EduConnectExerciseViewer
        courseOrLevelName={activeExercise.courseTitle}
        lessonTitle={activeExercise.lessonTitle}
        exercises={activeExercise.exercises}
        onClose={() => setActiveExercise(null)}
      />
    );
  }

  return <div className="space-y-5">
    <h1 className="text-[22px] font-bold text-[#1E293B]">
      Xin chào, <span className="text-[#0B58A6]">{studentName}</span>
    </h1>

    <div className="grid grid-cols-[minmax(0,1.55fr)_330px] gap-5 max-xl:grid-cols-1">
      <div className="space-y-5">
        <section className="relative overflow-hidden rounded-2xl bg-[#0B58A6] px-7 py-6 text-white shadow-[0_8px_28px_rgba(11,88,166,0.15)]">
          <div className="absolute -right-12 -top-20 h-52 w-52 rounded-full border-[28px] border-white/5" />
          <div className="absolute -bottom-20 right-32 h-40 w-40 rounded-full bg-white/[0.04]" />
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider">
                <span className="h-1.5 w-1.5 rounded-full bg-[#78C6FF]" />Lớp học sắp diễn ra
              </div>
              <h2 className="text-[22px] font-bold">{nextClass ? nextClass.courseTitle : 'Bạn chưa có lịch học được duyệt'}</h2>
              <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-[12px] text-blue-100">
                <span className="flex items-center gap-2"><Icon name="user" size={16} />Giáo viên: {nextClass ? nextClass.teacherName : 'Chưa có'}</span>
                <span className="flex items-center gap-2"><Icon name="calendar" size={16} />{nextSession ? `${nextClass?.dayOfWeek} (${formatDateVi(nextSession.date)})` : 'Chưa có ngày học'}</span>
                <span className="flex items-center gap-2"><Icon name="clock" size={16} />{nextClass ? `${nextClass.startTime} - ${nextClass.endTime}` : 'Chưa có khung giờ'}</span>
              </div>
            </div>
            {nextClass ? (
              <Button variant="outline" onClick={() => onEnterClassroom(nextClass)} className="relative border-white/30 bg-white !text-[#0B58A6] hover:bg-blue-50">Vào lớp học <Icon name="arrow" size={16} /></Button>
            ) : (
              <Button variant="outline" onClick={() => setPage('schedule')} className="relative border-white/30 bg-white !text-[#0B58A6] hover:bg-blue-50">Chọn lịch học ngay <Icon name="arrow" size={16} /></Button>
            )}
          </div>
        </section>

        {/* Session Stats Card ("BUỔI HỌC 1-1") */}
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[12px] font-bold uppercase tracking-wider text-[#64748B]">Buổi học 1-1</span>
            {enrolledCourses[0] && (
              <span className="rounded-full bg-[#EBF4FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#0B58A6]">
                {enrolledCourses[0].title}
              </span>
            )}
          </div>
          <div className="grid grid-cols-4 gap-3 max-sm:grid-cols-2">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-center">
              <div className="text-[26px] font-bold text-[#0B58A6]">{sessionStats.total}</div>
              <div className="mt-1 text-[11px] font-medium text-[#64748B]">Tổng số buổi</div>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-center">
              <div className="text-[26px] font-bold text-[#0F2742]">{sessionStats.completed}</div>
              <div className="mt-1 text-[11px] font-medium text-[#64748B]">Buổi đã hoàn thành</div>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-center">
              <div className="text-[26px] font-bold text-[#9333EA]">{sessionStats.scheduled}</div>
              <div className="mt-1 text-[11px] font-medium text-[#64748B]">Buổi đã lên lịch</div>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-center">
              <div className="text-[26px] font-bold text-[#16A34A]">{sessionStats.unscheduled}</div>
              <div className="mt-1 text-[11px] font-medium text-[#64748B]">Buổi chưa lên lịch</div>
            </div>
          </div>
        </Card>

        {/* Todo Exercises from Enrolled Course */}
        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-[15px] font-bold text-[#0B58A6]">
              Danh sách bài tập cần làm ({enrolledExercises.length})
            </h3>
            <button onClick={() => setPage('courses')} className="text-[12px] font-semibold text-[#0B58A6] hover:underline">
              Xem khóa học của tôi
            </button>
          </div>
          {enrolledExercises.length === 0 ? (
            <div className="flex min-h-[110px] flex-col items-center justify-center text-center">
              <p className="text-[13px] font-medium text-[#64748B]">
                {enrolledCourses.length === 0
                  ? 'Bạn chưa có khóa học nào được duyệt.'
                  : 'Khóa học hiện tại chưa có bài tập nào.'}
              </p>
              {enrolledCourses.length === 0 && (
                <p className="mt-1 text-[12px] text-[#94A3B8]">Đăng ký lịch học và chờ Admin duyệt để nhận bài tập.</p>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {enrolledExercises.map(item => (
                <div key={item.lessonId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EBF4FF] text-[#0B58A6]">
                      <Icon name="book" size={16} />
                    </span>
                    <div>
                      <p className="text-[13px] font-semibold text-[#1E293B]">{item.lessonTitle}</p>
                      <p className="text-[11px] text-[#64748B]">{item.courseTitle} · {item.unitTitle}</p>
                    </div>
                  </div>
                  <Button
                    onClick={() =>
                      setActiveExercise({
                        courseTitle: item.courseTitle,
                        lessonTitle: item.lessonTitle,
                        exercises: item.exercises,
                      })
                    }
                    className="h-9 px-4 text-[12px]"
                  >
                    Làm bài
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Right Column: Calendar + Daily Schedule + Xin nghỉ */}
      <div className="space-y-4">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[15px] font-bold text-[#1E293B]">Thời khóa biểu</h2>
            <div className="flex items-center gap-2 text-[12px] font-semibold text-[#334155]">
              <button
                type="button"
                onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1))}
                className="rounded px-1.5 py-0.5 hover:bg-slate-100"
                aria-label="Tháng trước"
              >
                &lsaquo;
              </button>
              <span>Tháng {calMonth.getMonth() + 1} / {calMonth.getFullYear()}</span>
              <button
                type="button"
                onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1))}
                className="rounded px-1.5 py-0.5 hover:bg-slate-100"
                aria-label="Tháng sau"
              >
                &rsaquo;
              </button>
            </div>
          </div>
          <div className="grid grid-cols-7 text-center text-[10px] font-semibold uppercase text-[#94A3B8]">
            {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(d => <div key={d} className="pb-2">{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {Array.from({ length: firstDayOffset }).map((_, i) => <div key={`b-${i}`} />)}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const d = i + 1;
              const dName = JS_DAY_TO_VN[new Date(calMonth.getFullYear(), calMonth.getMonth(), d).getDay()];
              const hasClass = activeWeekdays.has(dName);
              return (
                <button
                  key={d}
                  onClick={() => setSelectedDay(d)}
                  className={`flex h-9 flex-col items-center justify-center rounded-lg text-[12px] ${
                    selectedDay === d ? 'bg-[#0B58A6] font-bold text-white' : 'text-[#334155] hover:bg-blue-50'
                  }`}
                >
                  <span>{d}</span>
                  {hasClass && <span className={`mt-0.5 h-1 w-1 rounded-full ${selectedDay === d ? 'bg-white' : 'bg-[#0B58A6]'}`} />}
                </button>
              );
            })}
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex items-center gap-2 text-[13px] font-bold text-[#1E293B]">
            <Icon name="clock" size={17} className="text-[#0B58A6]" />
            Lịch học ngày {formatDateVi(selectedDateObj)}
          </div>
          {daySlots.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D7E0EA] bg-[#F8FAFC] py-5 text-center text-[12px] text-[#94A3B8]">
              Chưa có lịch học ngày này
            </div>
          ) : (
            <div className="space-y-2">
              {daySlots.map(s => (
                <div key={s.id} className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <p className="text-[12px] font-bold text-[#0B58A6]">{s.startTime} - {s.endTime}</p>
                  <p className="mt-0.5 text-[13px] font-semibold text-[#1E293B]">{s.courseTitle}</p>
                  <p className="text-[11px] text-[#64748B]">GV: {s.teacherName}</p>
                </div>
              ))}
            </div>
          )}
          <div className="mt-4">
            <button
              type="button"
              onClick={() => setLeaveModalOpen(true)}
              className="w-full rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] py-2.5 text-[13px] font-semibold text-[#0B58A6] transition hover:bg-[#E2E8F0]"
            >
              Xin nghỉ
            </button>
          </div>
        </Card>
      </div>
    </div>

    {/* Leave Request Modal ("Tạo yêu cầu xin nghỉ") */}
    {leaveModalOpen && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2742]/50 p-4">
        <div className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
            <h3 className="text-[17px] font-bold text-[#1E293B]">Tạo yêu cầu xin nghỉ</h3>
            <button
              type="button"
              onClick={() => setLeaveModalOpen(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Đóng"
            >
              ×
            </button>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!leaveReason.trim()) return;
              const matchedSessions = leaveSessions.filter(
                item => selectedLeaveDates.length === 0 || selectedLeaveDates.includes(item.key),
              );
              const chosenSlotIds = Array.from(new Set(matchedSessions.map(item => item.slot.id)));
              const fallbackSlotIds = chosenSlotIds.length > 0 ? chosenSlotIds : bookedSlots.map(s => s.id);
              const dateLabels = Array.from(new Set(matchedSessions.map(item => item.dateStr))).join(', ');
              const fullReason = dateLabels
                ? `Ngày ${dateLabels}: ${leaveReason.trim()}`
                : leaveReason.trim();
              onSendLeaveRequest(
                fallbackSlotIds,
                fullReason,
                `Đã gửi yêu cầu xin nghỉ (${matchedSessions.length || fallbackSlotIds.length} buổi): "${fullReason}".`,
              );
              setLeaveModalOpen(false);
              setLeaveReason('');
              setSelectedLeaveDates([]);
            }}
            className="space-y-4 p-6"
          >
            <div className="grid grid-cols-2 gap-4 max-sm:grid-cols-1">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-[#334155]">Ngày bắt đầu</span>
                <input
                  type="date"
                  value={leaveStart}
                  onChange={e => setLeaveStart(e.target.value)}
                  className="h-10 w-full rounded-lg border border-[#CBD5E1] px-3 text-xs outline-none focus:border-[#0B58A6]"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-[#334155]">Ngày kết thúc</span>
                <input
                  type="date"
                  value={leaveEnd}
                  min={leaveStart || undefined}
                  onChange={e => setLeaveEnd(e.target.value)}
                  className="h-10 w-full rounded-lg border border-[#CBD5E1] px-3 text-xs outline-none focus:border-[#0B58A6]"
                />
              </label>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                  <tr>
                    <th className="px-3 py-2.5" />
                    <th className="px-3 py-2.5 font-semibold">Ngày học</th>
                    <th className="px-3 py-2.5 font-semibold">Giờ học</th>
                    <th className="px-3 py-2.5 font-semibold">Loại buổi học</th>
                    <th className="px-3 py-2.5 font-semibold">Tên buổi học</th>
                    <th className="px-3 py-2.5 font-semibold">Giáo viên</th>
                    <th className="px-3 py-2.5 font-semibold">Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {leaveSessions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-[#94A3B8]">
                        Không có dữ liệu
                      </td>
                    </tr>
                  ) : (
                    leaveSessions.map(item => (
                      <tr key={item.key} className="border-b border-[#F1F5F9]">
                        <td className="px-3 py-2">
                          <input
                            type="checkbox"
                            checked={selectedLeaveDates.includes(item.key)}
                            onChange={e =>
                              setSelectedLeaveDates(prev =>
                                e.target.checked ? [...prev, item.key] : prev.filter(k => k !== item.key),
                              )
                            }
                            className="accent-[#0B58A6]"
                          />
                        </td>
                        <td className="px-3 py-2 font-medium">{item.dateStr}</td>
                        <td className="px-3 py-2">{item.slot.startTime} - {item.slot.endTime}</td>
                        <td className="px-3 py-2">1:1</td>
                        <td className="px-3 py-2 font-medium">{item.slot.courseTitle}</td>
                        <td className="px-3 py-2">{item.slot.teacherName}</td>
                        <td className="px-3 py-2 text-[#0B58A6]">Đã lên lịch</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#334155]">
                Nhập lý do xin nghỉ <span className="text-red-500">*</span>
              </span>
              <textarea
                required
                rows={3}
                value={leaveReason}
                onChange={e => setLeaveReason(e.target.value)}
                placeholder="Nhập lý do xin nghỉ..."
                className="w-full rounded-lg border border-[#CBD5E1] p-3 text-xs outline-none focus:border-[#0B58A6]"
              />
            </label>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setLeaveModalOpen(false)}
                className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2 text-xs font-semibold text-[#475569] hover:bg-slate-100"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0B58A6] px-5 py-2 text-xs font-semibold text-white hover:bg-[#084681]"
              >
                Gửi yêu cầu
              </button>
            </div>
          </form>
        </div>
      </div>
    )}
  </div>;
}

function Schedule({
  studentName,
  availableSlots,
  mySlots,
  pendingSlots,
  onBookCourse,
  onCancel,
  busy,
}: {
  studentName: string;
  availableSlots: StudentScheduleSlot[];
  mySlots: StudentScheduleSlot[];
  pendingSlots: StudentScheduleSlot[];
  onBookCourse: (courseTitle: string, slotIds: string[], paymentRef?: string, paymentAmount?: number) => Promise<void>;
  onCancel: (courseId: string, courseTitle: string) => Promise<void>;
  busy: boolean;
}) {
  const [courseFilter, setCourseFilter] = useState('');
  const [teacherFilter, setTeacherFilter] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [momoModal, setMomoModal] = useState<{
    paymentId: string;
    courseTitle: string;
    slotIds: string[];
    amount: number;
    confirmUrl: string;
    status: 'PENDING' | 'PAID';
  } | null>(null);
  const [creatingMomo, setCreatingMomo] = useState(false);

  const activeUnfinishedSlot = [...mySlots, ...pendingSlots].find(s => s.status === 'BOOKED');

  // Poll MoMo payment status when QR modal is open
  useEffect(() => {
    if (!momoModal || momoModal.status === 'PAID') return;
    let cancelled = false;
    const timer = window.setInterval(async () => {
      try {
        const res = await apiRequest<{ status: string }>(`/public/momo/status/${momoModal.paymentId}`);
        if (!cancelled && res.status === 'PAID') {
          setMomoModal(prev => (prev ? { ...prev, status: 'PAID' } : null));
        }
      } catch {
        // Ignore transient polling errors
      }
    }, 2000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [momoModal]);

  // Auto-complete booking once MoMo payment is confirmed
  useEffect(() => {
    if (!momoModal || momoModal.status !== 'PAID') return;
    const timeout = window.setTimeout(() => {
      const target = momoModal;
      setMomoModal(null);
      setSelectedCourseId('');
      void onBookCourse(target.courseTitle, target.slotIds, target.paymentId, target.amount);
    }, 1100);
    return () => window.clearTimeout(timeout);
  }, [momoModal, onBookCourse]);

  const handleOpenMomoPayment = async (courseTitle: string, slotIds: string[]) => {
    const amount = getCourseFee(courseTitle);
    setCreatingMomo(true);
    try {
      const created = await apiRequest<{
        paymentId: string;
        amount: number;
        confirmUrl: string;
      }>('/public/momo/create', {
        method: 'POST',
        body: JSON.stringify({ courseTitle, amount, studentName }),
      });
      setMomoModal({
        paymentId: created.paymentId,
        courseTitle,
        slotIds,
        amount: created.amount,
        confirmUrl: created.confirmUrl,
        status: 'PENDING',
      });
    } catch {
      const fallbackId = `MOMO-${Date.now().toString().slice(-6)}`;
      setMomoModal({
        paymentId: fallbackId,
        courseTitle,
        slotIds,
        amount,
        confirmUrl: `${window.location.origin}/api/public/momo/confirm/${fallbackId}`,
        status: 'PENDING',
      });
    } finally {
      setCreatingMomo(false);
    }
  };

  const handleSimulateMomoPaid = async () => {
    if (!momoModal) return;
    try {
      await apiRequest(`/public/momo/confirm/${momoModal.paymentId}`, { method: 'POST' });
    } catch {
      // Allow local simulation even if backend restart is pending
    }
    setMomoModal(prev => (prev ? { ...prev, status: 'PAID' } : null));
  };

  const courseOptions = Array.from(new Map(availableSlots.map(s => [s.courseId, s.courseTitle])).entries());
  const teacherOptions = Array.from(new Map(availableSlots.map(s => [s.teacherId, s.teacherName])).entries());

  const filteredAvailable = availableSlots.filter(
    s =>
      (!courseFilter || s.courseId === courseFilter) &&
      (!teacherFilter || s.teacherId === teacherFilter),
  );

  const groupedCourses = Array.from(
    filteredAvailable.reduce((map, slot) => {
      const existing = map.get(slot.courseId);
      if (existing) {
        existing.slots.push(slot);
      } else {
        map.set(slot.courseId, {
          courseId: slot.courseId,
          courseTitle: slot.courseTitle,
          teacherName: slot.teacherName,
          slots: [slot],
        });
      }
      return map;
    }, new Map<string, { courseId: string; courseTitle: string; teacherName: string; slots: StudentScheduleSlot[] }>()),
  ).map(([, group]) => group);

  return <div className="mx-auto max-w-[910px]">
    <div className="mb-5"><h2 className="text-[18px] font-bold text-[#1E293B]">Đăng ký lịch học cố định</h2><p className="mt-1 text-[12px] text-[#64748B]">Chọn khóa học, giáo viên và khung giờ còn trống từ Admin / Giáo viên.</p></div>
    <Card className="mb-5 overflow-hidden">
      <div className="flex items-center gap-2 border-b border-[#E2E8F0] px-5 py-4 text-[14px] font-bold text-[#1E293B]"><Icon name="calendar" size={18} className="text-[#0B58A6]" />Thời khóa biểu tuần của bạn ({mySlots.length})</div>
      <WeeklyCalendarGrid
        slots={mySlots}
        renderFooter={(s) => (
          s.status === 'BOOKED' ? (
            <div className="flex justify-end">
              <button type="button" disabled={busy} onClick={() => onCancel(s.courseId, s.courseTitle)} className="rounded-md border border-red-200 bg-white px-2.5 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50 disabled:opacity-50">
                Hủy khóa học
              </button>
            </div>
          ) : null
        )}
      />
    </Card>
    {pendingSlots.length > 0 && (
      <Card className="mb-5 border-amber-200 bg-amber-50/70 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              <h3 className="text-[14px] font-bold text-amber-900">
                Đang chờ Admin duyệt ({pendingSlots[0].courseTitle})
              </h3>
            </div>
            <p className="mt-1 text-[12px] text-amber-800">
              Lịch đã đăng ký: {pendingSlots.map(p => `${p.dayOfWeek} (${p.startTime} - ${p.endTime})`).join(' & ')}. Khi Admin duyệt xong, lịch sẽ hiển thị trên thời khóa biểu tuần của bạn.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => onCancel(pendingSlots[0].courseId, pendingSlots[0].courseTitle)}
            className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
          >
            Hủy yêu cầu
          </button>
        </div>
      </Card>
    )}
    <Card className="p-6">
      {activeUnfinishedSlot && (
        <div className="mb-5 rounded-xl border border-blue-200 bg-[#EBF4FF] px-4 py-3 text-[12px] text-[#0F2742]">
          <strong className="text-[#0B58A6]">Khóa học tiếp theo đang bị khóa:</strong> Bạn đang trong lộ trình khóa{' '}
          <strong>&ldquo;{activeUnfinishedSlot.courseTitle}&rdquo;</strong>. Bạn cần học xong và đạt (Pass) khóa hiện tại trước khi đăng ký khóa học tiếp theo.
        </div>
      )}
      <div className="grid grid-cols-2 gap-5 max-sm:grid-cols-1">
        <label className="block"><span className="mb-2 block text-[12px] font-semibold text-[#334155]">Lọc theo khóa học</span><select value={courseFilter} onChange={e => { setCourseFilter(e.target.value); setSelectedCourseId(''); }} className="h-11 w-full rounded-lg border border-[#D7E0EA] bg-white px-3.5 text-[13px] text-[#334155] outline-none focus:border-[#0B58A6]"><option value="">Tất cả khóa học</option>{courseOptions.map(([id, title]) => <option key={id} value={id}>{title}</option>)}</select></label>
        <label className="block"><span className="mb-2 block text-[12px] font-semibold text-[#334155]">Lọc theo giáo viên</span><select value={teacherFilter} onChange={e => { setTeacherFilter(e.target.value); setSelectedCourseId(''); }} className="h-11 w-full rounded-lg border border-[#D7E0EA] bg-white px-3.5 text-[13px] text-[#334155] outline-none focus:border-[#0B58A6]"><option value="">Tất cả giáo viên</option>{teacherOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      </div>
      <div className="my-6 h-px bg-[#EDF1F5]" />
      <div>
        <div className="mb-2 text-[12px] font-semibold text-[#334155]">
          Khóa học &amp; lịch học cố định ({groupedCourses.length} khóa)
        </div>
        <p className="mb-4 text-[11px] text-[#94A3B8]">Chọn 1 khóa học bên dưới để đăng ký trọn bộ lịch học cố định hàng tuần của khóa đó (gồm tất cả các buổi trong tuần như bên Admin).</p>
        {groupedCourses.length === 0 ? (
          <div className="flex min-h-24 items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-5 text-[13px] text-[#64748B]">
            Hiện chưa có khóa học nào còn lịch trống phù hợp.
          </div>
        ) : (
          <div className="space-y-4">
            {groupedCourses.map(group => {
              const selected = selectedCourseId === group.courseId;
              return (
                <label
                  key={group.courseId}
                  className={`block cursor-pointer rounded-xl border p-4 transition ${
                    selected
                      ? 'border-[#0B58A6] bg-[#EBF4FF]/60 shadow-sm'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#0B58A6]/50'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="course-schedule"
                        disabled={Boolean(activeUnfinishedSlot)}
                        checked={selected}
                        onChange={() => setSelectedCourseId(group.courseId)}
                        className="h-4 w-4 accent-[#0B58A6] disabled:cursor-not-allowed"
                      />
                      <div>
                        <p className="text-[14px] font-bold text-[#1E293B]">{group.courseTitle}</p>
                        <p className="mt-0.5 text-[12px] text-[#64748B]">GV: {group.teacherName}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#334155]">
                        {formatClassCode(group.courseId, group.slots[0]?.classCode)}
                      </span>
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                        {formatVnd(getCourseFee(group.courseTitle))}
                      </span>
                      <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                        {group.slots.length} buổi / tuần
                      </span>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-2.5 pl-7 sm:grid-cols-2">
                    {group.slots.map(slot => (
                      <div
                        key={slot.id}
                        className={`flex items-center gap-2.5 rounded-lg border px-3.5 py-2 ${
                          selected
                            ? 'border-[#0B58A6]/40 bg-white'
                            : 'border-[#E2E8F0] bg-white'
                        }`}
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#F1F5F9] text-[#0B58A6]">
                          <Icon name="clock" size={14} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[12px] font-semibold text-[#1E293B]">{slot.dayOfWeek}</p>
                          <p className="text-[11px] text-[#64748B]">{slot.startTime} - {slot.endTime}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </label>
              );
            })}
          </div>
        )}
      </div>
      <div className="mt-6 flex justify-end">
        <button
          type="button"
          disabled={!selectedCourseId || busy || creatingMomo || Boolean(activeUnfinishedSlot)}
          onClick={() => {
            const target = groupedCourses.find(g => g.courseId === selectedCourseId);
            if (!target) return;
            void handleOpenMomoPayment(target.courseTitle, target.slots.map(s => s.id));
          }}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#A50064] px-6 text-[13px] font-semibold text-white transition-colors hover:bg-[#8A0053] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {creatingMomo || busy ? 'Đang xử lý...' : 'Thanh toán MoMo & Đăng ký khóa học'} <Icon name="arrow" size={16} />
        </button>
      </div>
    </Card>

    {/* MoMo QR Payment Modal */}
    {momoModal && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2742]/65 p-4 backdrop-blur-sm">
        <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
          <div className="flex items-center justify-between bg-[#A50064] px-6 py-4 text-white">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-pink-200">
                Cổng thanh toán ví MoMo
              </p>
              <h3 className="mt-0.5 text-base font-bold">Quét mã QR để thanh toán</h3>
            </div>
            <button
              type="button"
              onClick={() => setMomoModal(null)}
              className="rounded-lg bg-white/15 px-2.5 py-1 text-xs font-semibold hover:bg-white/25"
            >
              Đóng
            </button>
          </div>

          <div className="p-6 text-center">
            {momoModal.status === 'PAID' ? (
              <div className="py-8">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-2xl font-bold text-emerald-700">
                  ✓
                </div>
                <h4 className="mt-4 text-lg font-bold text-emerald-700">
                  Thanh toán MoMo thành công!
                </h4>
                <p className="mt-1.5 text-xs text-[#64748B]">
                  Đang gửi yêu cầu đăng ký khóa học sang Admin để duyệt...
                </p>
              </div>
            ) : (
              <>
                <div className="rounded-xl border border-pink-100 bg-pink-50/60 p-3.5 text-left text-xs">
                  <p className="font-semibold text-[#1E293B]">{momoModal.courseTitle}</p>
                  <div className="mt-1.5 flex items-center justify-between">
                    <span className="text-[#64748B]">Mã giao dịch: <strong>{momoModal.paymentId}</strong></span>
                    <span className="text-base font-bold text-[#A50064]">{formatVnd(momoModal.amount)}</span>
                  </div>
                </div>

                <div className="my-5 flex flex-col items-center">
                  <div className="rounded-2xl border-2 border-[#A50064]/30 bg-white p-3 shadow-sm">
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=210x210&data=${encodeURIComponent(momoModal.confirmUrl)}`}
                      alt="Mã QR thanh toán MoMo"
                      className="h-[210px] w-[210px]"
                    />
                  </div>
                  <p className="mt-3 text-xs text-[#475569]">
                    Dùng camera điện thoại hoặc ứng dụng quét mã QR trên để xác nhận thanh toán.
                  </p>
                  <p className="mt-1 text-[11px] text-[#94A3B8]">
                    Đang chờ xác nhận tự động từ điện thoại...
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleSimulateMomoPaid}
                  className="w-full rounded-xl bg-[#A50064] py-2.5 text-xs font-bold text-white transition hover:bg-[#8A0053]"
                >
                  Xác nhận đã thanh toán (Giả lập quét mã)
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    )}
  </div>;
}

function buildExpandedCourseLessons(course: StudentCourseItem): StudentLessonItem[] {
  const base = [...course.lessons];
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

  for (let i = base.length; i < templates.length; i++) {
    const tpl = templates[i];
    const slides: EduSlide[] = [
      {
        id: `${course.id}-gen-s1-${i}`,
        layout: 'TITLE_COVER',
        title: `${tpl.title}`,
        subtitle: `${course.title} · ${tpl.topic}`,
        points: [`Giáo viên: ${course.teacherName}`, `Chủ đề: ${tpl.unit}`],
      },
      {
        id: `${course.id}-gen-s2-${i}`,
        layout: 'BULLET_POINTS',
        title: `Trọng tâm kiến thức: ${tpl.topic}`,
        subtitle: tpl.unit,
        points: [
          `Nắm vững từ vựng & cấu trúc câu chủ chốt của ${tpl.title}.`,
          `Thực hành tương tác 1:1 trực tiếp với GV ${course.teacherName}.`,
          'Hoàn thành bài tập củng cố sau buổi học để ghi nhận tiến độ.',
        ],
      },
    ];
    const exercises: EduExercise[] = [
      {
        id: `${course.id}-gen-ex-${i}`,
        phase: 'POST_CLASS',
        title: `Bài tập: ${tpl.title}`,
        questions: [
          {
            id: `${course.id}-q1-${i}`,
            prompt: `Trọng tâm chính của "${tpl.title}" là gì?`,
            options: [
              tpl.topic,
              'Chỉ học thuộc lòng danh sách từ rời rạc',
              'Bỏ qua phần thực hành nói 1:1',
              'Không cần ôn tập sau buổi học',
            ],
            correctIndex: 0,
          },
          {
            id: `${course.id}-q2-${i}`,
            prompt: 'Sau mỗi buổi học tại EduConnect, học viên nên làm gì để giữ tiến độ?',
            options: [
              'Chờ đến cuối khóa mới xem lại',
              'Ôn slide và hoàn thành bài tập thực hành ngay sau buổi học',
              'Bỏ qua nhận xét của giáo viên',
              'Không cần làm bài tập về nhà',
            ],
            correctIndex: 1,
          },
        ],
      },
    ];
    base.push({
      id: `${course.id}-gen-lesson-${i + 1}`,
      unitTitle: tpl.unit,
      title: tpl.title,
      orderIndex: i + 1,
      slidesJson: JSON.stringify(slides),
      exercisesJson: JSON.stringify(exercises),
    });
  }
  return base;
}

function Courses({ mySlots, setPage }: { mySlots: StudentScheduleSlot[]; setPage: (page: Page) => void }) {
  const [courses, setCourses] = useState<StudentCourseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'completed'>('all');
  const [selectedCourse, setSelectedCourse] = useState<StudentCourseItem | null>(null);

  useEffect(() => {
    apiRequest<StudentCourseItem[]>('/student/courses')
      .then(data => setCourses(data))
      .catch(() => setCourses([]))
      .finally(() => setLoading(false));
  }, []);

  const approvedCourseIds = new Set(mySlots.map(s => s.courseId));
  const mergedCourses: StudentCourseItem[] = [...courses];
  mySlots.forEach(slot => {
    if (!mergedCourses.some(c => c.id === slot.courseId)) {
      mergedCourses.push({
        id: slot.courseId,
        title: slot.courseTitle,
        teacherId: slot.teacherId,
        teacherName: slot.teacherName,
        lessonCount: 12,
        slotCount: mySlots.filter(s => s.courseId === slot.courseId).length,
        totalSessions: 36,
        enrolled: true,
        mySlotCount: mySlots.filter(s => s.courseId === slot.courseId).length,
        lessons: [],
      });
    }
  });
  const enrolledCourses = mergedCourses.filter(c => c.enrolled || approvedCourseIds.has(c.id));

  const getCourseProgress = (course: StudentCourseItem) => {
    const courseSlots = mySlots.filter(s => s.courseId === course.id);
    const stats = computeSessionStats(courseSlots, [course], new Date());
    const total = stats.total || course.totalSessions || 36;
    const isCompleted =
      courseSlots.length > 0 &&
      courseSlots.every(s => s.status === 'COMPLETED') ||
      stats.completed >= total;
    const pct = total > 0 ? Math.min(100, (stats.completed / total) * 100) : 0;
    return { stats, total, isCompleted, pct };
  };

  const filtered = enrolledCourses.filter(c => {
    const matchesSearch =
      c.title.toLowerCase().includes(search.toLowerCase()) ||
      c.teacherName.toLowerCase().includes(search.toLowerCase()) ||
      (c.levelName && c.levelName.toLowerCase().includes(search.toLowerCase()));
    if (!matchesSearch) return false;
    const { isCompleted } = getCourseProgress(c);
    if (statusFilter === 'completed') return isCompleted;
    if (statusFilter === 'active') return !isCompleted;
    return true;
  });

  if (selectedCourse) {
    return (
      <div>
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[18px] font-bold text-[#1E293B]">{selectedCourse.title}</h2>
            <p className="mt-0.5 text-[12px] text-[#64748B]">
              Giáo viên phụ trách: {selectedCourse.teacherName} · {selectedCourse.totalSessions || 36} buổi
            </p>
          </div>
          <Button variant="outline" onClick={() => setSelectedCourse(null)}>
            ← Quay lại danh sách
          </Button>
        </div>
        <CourseDetail
          course={selectedCourse}
          courseSlots={mySlots.filter(s => s.courseId === selectedCourse.id)}
        />
      </div>
    );
  }

  return <div>
    <div className="mb-5">
      <h2 className="text-[20px] font-bold text-[#1E293B]">Khóa học của tôi</h2>
    </div>

    <Card className="mb-6 p-4">
      <div className="grid grid-cols-[1fr_220px] gap-4 max-md:grid-cols-1">
        <div>
          <span className="mb-1.5 block text-[11px] font-semibold text-[#64748B]">Tìm kiếm</span>
          <label className="relative block">
            <Icon name="search" size={16} className="absolute left-3.5 top-3 text-[#94A3B8]" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Tìm kiếm khóa học..."
              className="h-10 w-full rounded-lg border border-[#D7E0EA] bg-white pl-10 pr-4 text-[13px] outline-none placeholder:text-[#94A3B8] focus:border-[#0B58A6]"
            />
          </label>
        </div>
        <div>
          <span className="mb-1.5 block text-[11px] font-semibold text-[#64748B]">Trạng thái khóa học</span>
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as 'all' | 'active' | 'completed')}
            className="h-10 w-full rounded-lg border border-[#D7E0EA] bg-white px-3 text-[13px] text-[#334155] outline-none focus:border-[#0B58A6]"
          >
            <option value="all">Tất cả khóa học</option>
            <option value="active">Đang diễn ra</option>
            <option value="completed">Đã hoàn thành</option>
          </select>
        </div>
      </div>
    </Card>

    {loading ? (
      <Card className="p-8 text-center text-[13px] text-[#64748B]">Đang tải khóa học của bạn...</Card>
    ) : filtered.length === 0 ? (
      <Card className="p-10 text-center">
        <p className="text-[14px] font-semibold text-[#1E293B]">
          {enrolledCourses.length === 0
            ? 'Bạn chưa có khóa học nào đã được Admin duyệt.'
            : 'Không tìm thấy khóa học phù hợp.'}
        </p>
        <p className="mt-1.5 text-[12px] text-[#64748B]">
          Hãy vào mục Chọn lịch học để đăng ký khóa học cố định và chờ Admin duyệt.
        </p>
        <div className="mt-4 flex justify-center">
          <Button onClick={() => setPage('schedule')}>
            <Icon name="calendar" size={15} />Chọn lịch học ngay
          </Button>
        </div>
      </Card>
    ) : (
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map(course => {
          const { total, isCompleted, pct } = getCourseProgress(course);
          return (
            <Card key={course.id} className="overflow-hidden transition hover:shadow-md">
              <div className="relative flex h-32 items-center bg-gradient-to-br from-[#2B7DE9] via-[#1C6DD0] to-[#0B58A6] p-5 text-white">
                <h3 className="line-clamp-2 text-[20px] font-bold leading-snug drop-shadow-sm">
                  {course.title} ({total} buổi)
                </h3>
              </div>
              <div className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-[14px] font-bold text-[#1E293B]">{course.title}</p>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      isCompleted
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-[#EBF4FF] text-[#0B58A6]'
                    }`}
                  >
                    {isCompleted ? 'Đã hoàn thành' : 'Đang diễn ra'}
                  </span>
                </div>

                <div className="mt-4">
                  <div className="mb-1.5 flex items-center justify-between text-[12px]">
                    <span className="text-[#64748B]">Tiến độ bài học</span>
                    <span className="font-bold text-[#0B58A6]">{pct.toFixed(2)}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                    <div
                      className="h-full rounded-full bg-[#0B58A6] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedCourse(course)}
                  className="mt-5 flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#0B58A6] text-[13px] font-semibold text-white transition hover:bg-[#084681]"
                >
                  Xem chi tiết khoá học
                </button>
              </div>
            </Card>
          );
        })}
      </div>
    )}
  </div>;
}

function CourseDetail({
  course,
  courseSlots,
}: {
  course: StudentCourseItem;
  courseSlots: StudentScheduleSlot[];
}) {
  const tabs = ['Bài học', 'Bài tập', 'Báo cáo học tập'] as const;
  const [tab, setTab] = useState<(typeof tabs)[number]>('Bài học');
  const [lessonStatusFilter, setLessonStatusFilter] = useState<'all' | 'done' | 'todo'>('all');
  const [slideModal, setSlideModal] = useState<{ title: string; slides: EduSlide[] } | null>(null);
  const [exerciseModal, setExerciseModal] = useState<{
    lessonId: string;
    title: string;
    exercises: EduExercise[];
  } | null>(null);
  const [videoModal, setVideoModal] = useState<{ lessonTitle: string } | null>(null);
  const storageKey = `educonnect_ex_results_${course.id}`;
  const [exerciseResults, setExerciseResults] = useState<Record<string, ExerciseSubmitResult>>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as Record<string, ExerciseSubmitResult>) : {};
    } catch {
      return {};
    }
  });

  const handleExerciseSubmit = (lessonId: string, result: ExerciseSubmitResult) => {
    setExerciseResults(prev => {
      const next = { ...prev, [lessonId]: result };
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const allLessons = expandCourseLessons(course, course.lessons);
  const stats = computeSessionStats(courseSlots, [course], new Date());
  const totalSessions = stats.total || course.totalSessions || 36;
  const completedLessonsCount =
    stats.completed >= totalSessions
      ? allLessons.length
      : Math.min(allLessons.length, Math.max(stats.completed, 0));

  // Group lessons by unit
  const unitMap = new Map<string, { lesson: StudentLessonItem; isDone: boolean }[]>();
  allLessons.forEach((l, idx) => {
    const isDone = idx < completedLessonsCount;
    if (lessonStatusFilter === 'done' && !isDone) return;
    if (lessonStatusFilter === 'todo' && isDone) return;
    const list = unitMap.get(l.unitTitle) || [];
    list.push({ lesson: l, isDone });
    unitMap.set(l.unitTitle, list);
  });
  const units = Array.from(unitMap.entries());

  const completedExercisesTotal = allLessons.filter(l => Boolean(exerciseResults[l.id])).length;
  const submittedScores = allLessons
    .map(l => exerciseResults[l.id]?.score)
    .filter((s): s is number => typeof s === 'number');
  const averageScore =
    submittedScores.length > 0
      ? (submittedScores.reduce((sum, s) => sum + s, 0) / submittedScores.length).toFixed(1)
      : '--';
  const sessionPct = totalSessions > 0 ? Math.min(100, Math.round((stats.completed / totalSessions) * 100)) : 0;
  const lessonPct = allLessons.length > 0 ? Math.min(100, (completedLessonsCount / allLessons.length) * 100) : 0;
  const exercisePct = allLessons.length > 0 ? Math.min(100, (completedExercisesTotal / allLessons.length) * 100) : 0;

  // Dedicated full view for Slide
  if (slideModal) {
    return (
      <div className="space-y-4">
        <EduConnectSlideViewer
          courseOrLevelName={course.title}
          lessonTitle={slideModal.title}
          slides={slideModal.slides}
          onClose={() => setSlideModal(null)}
        />
      </div>
    );
  }

  // Dedicated full view for Exercise
  if (exerciseModal) {
    return (
      <div className="space-y-4">
        <EduConnectExerciseViewer
          courseOrLevelName={course.title}
          lessonTitle={exerciseModal.title}
          exercises={exerciseModal.exercises}
          initialResult={exerciseResults[exerciseModal.lessonId] ?? null}
          onSubmit={(res) => handleExerciseSubmit(exerciseModal.lessonId, res)}
          onClose={() => setExerciseModal(null)}
        />
      </div>
    );
  }

  return <div className="space-y-5">
    {/* Top Blue Course Banner */}
    <div className="rounded-2xl bg-gradient-to-r from-[#2B7DE9] via-[#1C6DD0] to-[#0B58A6] px-7 py-6 text-white shadow-sm">
      <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold">
        {course.levelName || 'EduConnect 1:1'} · {totalSessions} buổi
      </span>
      <h3 className="mt-2 text-[22px] font-bold">{course.title}</h3>
      <p className="mt-1 text-[12px] text-blue-100">
        Giáo viên: {course.teacherName} · {allLessons.length} bài học &amp; bài tập thực hành
      </p>
    </div>

    <div className="grid grid-cols-[minmax(0,1.65fr)_310px] gap-5 max-xl:grid-cols-1">
      {/* Left: Nội dung khóa học */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-[18px] font-bold text-[#0B58A6]">Nội dung khóa học</h3>
          <select
            value={lessonStatusFilter}
            onChange={e => setLessonStatusFilter(e.target.value as 'all' | 'done' | 'todo')}
            className="h-9 rounded-lg border border-[#D7E0EA] bg-white px-3 text-[12px] text-[#334155] outline-none focus:border-[#0B58A6]"
          >
            <option value="all">Trạng thái bài học</option>
            <option value="done">Đã hoàn thành</option>
            <option value="todo">Chưa học</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-[#E2E8F0] pb-2">
          {tabs.map(t => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-lg px-4 py-2 text-[13px] font-semibold transition ${
                tab === t
                  ? 'bg-[#0B58A6] text-white'
                  : 'text-[#475569] hover:bg-slate-100'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {tab === 'Bài học' && (
          <div className="space-y-4">
            {units.map(([unitName, unitItems]) => (
              <Card key={unitName} className="overflow-hidden">
                <div className="flex h-12 items-center justify-between border-b border-[#EDF1F5] bg-[#F8FAFC] px-5">
                  <div className="flex items-center gap-2">
                    <Icon name="book" size={16} className="text-[#0B58A6]" />
                    <span className="text-[14px] font-bold text-[#0B58A6]">{unitName}</span>
                  </div>
                  <span className="text-[12px] font-medium text-[#64748B]">{unitItems.length} bài</span>
                </div>
                <div className="divide-y divide-[#F1F5F9] p-4">
                  {unitItems.map(({ lesson, isDone }) => {
                    const slides = safeParseJson<EduSlide[]>(lesson.slidesJson, []);
                    return (
                      <div key={lesson.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-1">
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="text-[13px] font-bold text-[#1E293B]">{lesson.title}</h4>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                isDone
                                  ? 'bg-[#EBF4FF] text-[#0B58A6]'
                                  : 'bg-slate-100 text-[#64748B]'
                              }`}
                            >
                              {isDone ? 'Đã học' : 'Chưa học'}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-[#64748B]">
                            Lớp 1:1 · {slides.length} trang slide · {isDone ? 'Đã hoàn thành' : 'Theo lịch sắp tới'}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {isDone && (
                            <button
                              type="button"
                              onClick={() => setVideoModal({ lessonTitle: lesson.title })}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#0B58A6] px-3 text-[11px] font-semibold text-white transition hover:bg-[#084681]"
                            >
                              <Icon name="video" size={13} />Xem Video
                            </button>
                          )}
                          {slides.length > 0 && (
                            <Button
                              variant="outline"
                              onClick={() => setSlideModal({ title: lesson.title, slides })}
                              className="h-8 px-3 text-[11px]"
                            >
                              <Icon name="book" size={13} />Slide
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            ))}
          </div>
        )}

        {tab === 'Bài tập' && (
          <div className="space-y-3">
            {allLessons.map((lesson) => {
              const exercises = safeParseJson<EduExercise[]>(lesson.exercisesJson, []);
              if (exercises.length === 0) return null;
              const result = exerciseResults[lesson.id];
              const isExDone = Boolean(result);
              if (lessonStatusFilter === 'done' && !isExDone) return null;
              if (lessonStatusFilter === 'todo' && isExDone) return null;
              return (
                <Card key={lesson.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h4 className="text-[13px] font-bold text-[#1E293B]">{lesson.title}</h4>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                        isExDone ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {isExDone ? `Đã làm · ${result.score} điểm` : 'Chưa làm'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setExerciseModal({ lessonId: lesson.id, title: lesson.title, exercises })}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0B58A6] px-3.5 text-[12px] font-semibold text-white transition hover:bg-[#084681]"
                    title="Làm bài tập"
                  >
                    <Icon name="file" size={14} />{isExDone ? 'Xem lại / Làm lại' : 'Làm bài'}
                  </button>
                </Card>
              );
            })}
          </div>
        )}

        {tab === 'Báo cáo học tập' && (
          <Card className="p-5">
            <h4 className="text-[14px] font-bold text-[#1E293B]">Tổng hợp kết quả học tập</h4>
            <p className="mt-1 text-[12px] text-[#64748B]">
              Khóa học {course.title} · Giáo viên: {course.teacherName}
            </p>
            <div className="mt-4 grid grid-cols-3 gap-3 max-sm:grid-cols-1">
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <p className="text-[11px] text-[#64748B]">Chuyên cần</p>
                <p className="mt-1 text-[20px] font-bold text-[#0B58A6]">{stats.completed}/{totalSessions} buổi</p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <p className="text-[11px] text-[#64748B]">Bài học đã qua</p>
                <p className="mt-1 text-[20px] font-bold text-[#0F2742]">{completedLessonsCount}/{allLessons.length}</p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <p className="text-[11px] text-[#64748B]">Bài tập hoàn thành</p>
                <p className="mt-1 text-[20px] font-bold text-emerald-700">{completedExercisesTotal}/{allLessons.length}</p>
              </div>
            </div>
          </Card>
        )}
      </div>

      {/* Right Sidebar: Điểm bài tập & Tiến độ chung */}
      <div className="space-y-4">
        <Card className="p-5">
          <div className="flex items-center gap-2 text-[14px] font-bold text-[#1E293B]">
            <span className="text-[#0B58A6]">&#9734;</span> Điểm bài tập
          </div>
          <div className="my-5 flex flex-col items-center justify-center">
            <div className="flex h-24 w-24 flex-col items-center justify-center rounded-2xl bg-[#0B58A6] text-white shadow-md">
              <span className="text-[24px] font-bold leading-none">
                {averageScore}
              </span>
              <span className="mt-1 text-[11px] text-blue-100">Điểm</span>
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-4 flex items-center gap-2 text-[14px] font-bold text-[#1E293B]">
            <Icon name="clock" size={16} className="text-[#0B58A6]" /> Tiến độ chung
          </div>
          <div className="space-y-4 text-[12px]">
            <div>
              <div className="mb-1 flex justify-between font-medium">
                <span className="text-[#334155]">{stats.completed}/{totalSessions} Buổi học đã hoàn thành</span>
                <span className="font-bold text-[#0B58A6]">{sessionPct}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                <div className="h-full rounded-full bg-[#0B58A6]" style={{ width: `${sessionPct}%` }} />
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between font-medium">
                <span className="text-[#334155]">{completedLessonsCount}/{allLessons.length} Bài học đã hoàn thành</span>
                <span className="font-bold text-[#0B58A6]">{lessonPct.toFixed(0)}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                <div className="h-full rounded-full bg-[#0B58A6]" style={{ width: `${lessonPct}%` }} />
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between font-medium">
                <span className="text-[#334155]">{completedExercisesTotal}/{allLessons.length} Bài tập đã hoàn thành</span>
                <span className="font-bold text-[#0B58A6]">{exercisePct.toFixed(0)}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                <div className="h-full rounded-full bg-[#0B58A6]" style={{ width: `${exercisePct}%` }} />
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>

    {/* Replay Lesson Video Modal */}
    {videoModal && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2742]/75 p-4 backdrop-blur-sm">
        <div className="w-full max-w-5xl">
          <EduConnectDemoVideoPlayer
            courseTitle={`${course.title} · ${videoModal.lessonTitle}`}
            levelName={course.levelName}
            teacherName={course.teacherName}
            onClose={() => setVideoModal(null)}
          />
        </div>
      </div>
    )}
  </div>;
}

function InputField({ label, placeholder, type = 'text', icon }: { label: string; placeholder: string; type?: string; icon?: IconName }) {
  return <label className="block"><span className="mb-2 block text-[12px] font-semibold text-[#334155]">{label}</span><span className="relative block">{icon && <Icon name={icon} size={16} className="absolute left-3.5 top-3.5 text-[#94A3B8]" />}<input type={type} placeholder={placeholder} className={`h-11 w-full rounded-lg border border-[#D7E0EA] bg-white px-3.5 text-[13px] outline-none placeholder:text-[#94A3B8] focus:border-[#0B58A6] focus:ring-2 focus:ring-blue-100 ${icon ? 'pl-10' : ''}`} /></span></label>;
}

function Settings({ onNotice }: { onNotice: (msg: string) => void }) {
  const [telegramChatId, setTelegramChatId] = useState('');
  const [botConfigured, setBotConfigured] = useState(false);
  const [savingTg, setSavingTg] = useState(false);
  const [testingTg, setTestingTg] = useState(false);

  useEffect(() => {
    apiRequest<{ telegramChatId: string; botConfigured: boolean }>('/student/telegram')
      .then(data => {
        setTelegramChatId(data.telegramChatId || '');
        setBotConfigured(Boolean(data.botConfigured));
      })
      .catch(() => {});
  }, []);

  const handleSaveTelegram = async () => {
    setSavingTg(true);
    try {
      await apiRequest('/student/telegram', {
        method: 'PUT',
        body: JSON.stringify({ telegramChatId }),
      });
      onNotice('Đã lưu Telegram Chat ID! Hệ thống sẽ tự động nhắc lịch học trước 15 phút.');
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Không lưu được Telegram Chat ID.');
    } finally {
      setSavingTg(false);
    }
  };

  const handleTestTelegram = async () => {
    setTestingTg(true);
    try {
      const res = await apiRequest<{ sent: boolean; message: string }>('/student/telegram/test', {
        method: 'POST',
      });
      onNotice(res.message);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Không gửi được tin nhắn test Telegram.');
    } finally {
      setTestingTg(false);
    }
  };

  return <div className="mx-auto max-w-[870px] space-y-6">
    <div>
      <div className="mb-4"><h2 className="text-[18px] font-bold text-[#1E293B]">Thông tin tài khoản</h2><p className="mt-1 text-[12px] text-[#64748B]">Cập nhật thông tin cá nhân và bảo mật tài khoản.</p></div>
      <Card className="p-6">
        <div className="mb-6 flex items-center gap-5 border-b border-[#EDF1F5] pb-6"><button className="group relative flex h-20 w-20 items-center justify-center rounded-full border-2 border-dashed border-[#BCD0E4] bg-[#F4F7FA] text-[#94A3B8]"><Icon name="user" size={28} /><span className="absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full bg-[#0B58A6] text-white shadow-sm"><Icon name="camera" size={13} /></span></button><div><h3 className="text-[13px] font-semibold text-[#1E293B]">Ảnh đại diện</h3><p className="mt-1 text-[11px] text-[#94A3B8]">Tải lên ảnh đại diện của bạn</p><button className="mt-2 text-[11px] font-semibold text-[#0B58A6]">Chọn ảnh</button></div></div>
        <div className="grid grid-cols-2 gap-5"><InputField label="Họ và tên" placeholder="Họ và tên" icon="user" /><InputField label="Email" placeholder="Email" type="email" /><InputField label="Số điện thoại" placeholder="Số điện thoại" /><div /><InputField label="Mật khẩu mới" placeholder="Mật khẩu mới" type="password" icon="lock" /><InputField label="Xác nhận mật khẩu" placeholder="Xác nhận mật khẩu" type="password" icon="lock" /></div>
        <div className="mt-6 flex justify-end"><Button className="h-11 px-6">Lưu thay đổi</Button></div>
      </Card>
    </div>

    <Card className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EDF1F5] pb-4">
        <div>
          <h3 className="text-[15px] font-bold text-[#1E293B]">
            Nhắc lịch học tự động qua Telegram (Miễn phí)
          </h3>
          <p className="mt-1 text-[12px] text-[#64748B]">
            Nhận tin nhắn tự động về điện thoại 15 phút trước khi lớp 1:1 bắt đầu.
          </p>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
            botConfigured ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
          }`}
        >
          {botConfigured ? 'Bot đã sẵn sàng' : 'Chưa cấu hình Bot Token'}
        </span>
      </div>

      <div className="mt-4 space-y-3 text-[12px] text-[#475569]">
        <div className="rounded-xl border border-blue-100 bg-[#EBF4FF]/60 p-3.5 leading-6">
          <p><strong>Cách lấy Telegram Chat ID của bạn:</strong></p>
          <p>1. Mở Telegram trên điện thoại, tìm <strong>@userinfobot</strong> rồi bấm <strong>Start</strong> để xem số <strong>Id</strong> của bạn.</p>
          <p>2. Nhắn <strong>/start</strong> với Bot nhắc lịch của trung tâm, rồi dán Chat ID vào ô bên dưới và bấm <strong>Lưu Chat ID</strong>.</p>
        </div>

        <div className="flex flex-wrap items-end gap-3 pt-1">
          <label className="min-w-[240px] flex-1 block">
            <span className="mb-1.5 block text-[12px] font-semibold text-[#334155]">Telegram Chat ID</span>
            <input
              value={telegramChatId}
              onChange={e => setTelegramChatId(e.target.value)}
              placeholder="Ví dụ: 123456789"
              className="h-11 w-full rounded-lg border border-[#D7E0EA] bg-white px-3.5 text-[13px] outline-none focus:border-[#0B58A6]"
            />
          </label>
          <button
            type="button"
            onClick={handleSaveTelegram}
            disabled={savingTg}
            className="h-11 rounded-xl bg-[#0B58A6] px-5 text-[13px] font-semibold text-white transition hover:bg-[#084681] disabled:opacity-50"
          >
            {savingTg ? 'Đang lưu...' : 'Lưu Chat ID'}
          </button>
          <button
            type="button"
            onClick={handleTestTelegram}
            disabled={testingTg || !telegramChatId.trim()}
            className="h-11 rounded-xl border border-[#D7E0EA] bg-white px-5 text-[13px] font-semibold text-[#1E293B] transition hover:bg-slate-50 disabled:opacity-50"
          >
            {testingTg ? 'Đang gửi...' : 'Gửi tin nhắn test'}
          </button>
        </div>
      </div>
    </Card>
  </div>;
}

function Support() {
  return <div className="mx-auto flex h-[calc(100vh-120px)] min-h-[570px] max-w-[920px] flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white">
    <div className="flex h-17 shrink-0 items-center gap-3 border-b border-[#E2E8F0] px-5"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EBF4FF] text-[#0B58A6]"><Icon name="support" size={19} /></span><div><h2 className="text-[14px] font-bold text-[#1E293B]">Trung tâm hỗ trợ</h2><p className="mt-0.5 flex items-center gap-1.5 text-[10px] text-[#64748B]"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Kênh hỗ trợ học viên</p></div></div>
    <div className="flex flex-1 flex-col items-center justify-center bg-[#FAFCFE] text-center"><div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#EEF2F7] text-[#94A3B8]"><Icon name="message" size={25} /></div><h3 className="text-[13px] font-semibold text-[#334155]">Chưa có tin nhắn với trung tâm hỗ trợ</h3><p className="mt-1 text-[11px] text-[#94A3B8]">Gửi tin nhắn để bắt đầu cuộc trò chuyện.</p></div>
    <div className="shrink-0 border-t border-[#E2E8F0] p-4"><div className="flex items-end gap-2 rounded-xl border border-[#D7E0EA] bg-white p-2"><button className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#64748B] hover:bg-slate-100" aria-label="Đính kèm tệp"><Icon name="paperclip" size={19} /></button><textarea rows={1} placeholder="Nhập nội dung cần hỗ trợ..." className="max-h-24 min-h-9 flex-1 resize-none py-2 text-[12px] outline-none placeholder:text-[#94A3B8]" /><Button className="h-9 px-3"><Icon name="send" size={16} />Gửi</Button></div></div>
  </div>;
}

export default function StudentPortal({ onLogout }: { onLogout?: () => void }) {
  const { user } = useAuth();
  const [page, setPage] = useState<Page>('dashboard');
  const [availableSlots, setAvailableSlots] = useState<StudentScheduleSlot[]>([]);
  const [mySlots, setMySlots] = useState<StudentScheduleSlot[]>([]);
  const [myCourses, setMyCourses] = useState<StudentCourseItem[]>([]);
  const [notifications, setNotifications] = useState<StudentNotificationItem[]>([]);
  const [activeRoomSlot, setActiveRoomSlot] = useState<StudentScheduleSlot | null>(null);
  const [inCall, setInCall] = useState(false);
  const [callHistory, setCallHistory] = useState<CallHistoryEntry[]>(() =>
    loadCallHistory(user?.id || 'student'),
  );
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const loadSchedules = async () => {
    try {
      const [avail, mine, coursesData, notifsData] = await Promise.all([
        apiRequest<StudentScheduleSlot[]>('/student/schedules/available'),
        apiRequest<StudentScheduleSlot[]>('/student/schedules/mine'),
        apiRequest<StudentCourseItem[]>('/student/courses'),
        apiRequest<StudentNotificationItem[]>('/student/notifications').catch(() => [] as StudentNotificationItem[]),
      ]);
      setAvailableSlots(avail);
      setMySlots(mine);
      setMyCourses(coursesData);
      setNotifications(notifsData);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không tải được thời khóa biểu.');
    }
  };

  useEffect(() => {
    loadSchedules();
    const timer = window.setInterval(() => {
      apiRequest<StudentNotificationItem[]>('/student/notifications')
        .then(setNotifications)
        .catch(() => {});
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const handleMarkAllNotificationsRead = async () => {
    try {
      await apiRequest('/student/notifications/read-all', { method: 'PATCH' });
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    } catch {
      // Ignore errors
    }
  };

  const handleSendLeaveRequest = async (slotIds: string[], reason: string, summary: string) => {
    try {
      await apiRequest('/student/schedules/leave', {
        method: 'POST',
        body: JSON.stringify({ slotIds, reason }),
      });
      await loadSchedules();
      setNotice(summary);
    } catch {
      setNotice(summary);
    }
  };

  const handleBookCourse = async (
    courseTitle: string,
    slotIds: string[],
    paymentRef?: string,
    paymentAmount?: number,
  ) => {
    if (slotIds.length === 0) return;
    setBusy(true);
    setNotice('');
    try {
      const bookedSlots: StudentScheduleSlot[] = [];
      for (const slotId of slotIds) {
        const booked = await apiRequest<StudentScheduleSlot>(`/student/schedules/${slotId}/book`, {
          method: 'POST',
          body: JSON.stringify({ paymentRef, paymentAmount }),
        });
        bookedSlots.push(booked);
      }
      const bookedIds = new Set(bookedSlots.map(b => b.id));
      setAvailableSlots(prev => prev.filter(s => !bookedIds.has(s.id)));
      setMySlots(prev => [...bookedSlots, ...prev]);
      const daysSummary = bookedSlots.map(b => `${b.dayOfWeek} (${b.startTime} - ${b.endTime})`).join(' & ');
      setNotice(`Đã thanh toán MoMo & gửi yêu cầu đăng ký khóa "${courseTitle}" (${daysSummary})! Vui lòng chờ Admin duyệt.`);
    } catch (err) {
      await loadSchedules();
      setNotice(err instanceof Error ? err.message : 'Không đặt được lịch học.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelBooking = async (courseId: string, courseTitle: string) => {
    const courseBookedSlots = mySlots.filter(s => s.courseId === courseId && s.status === 'BOOKED');
    if (courseBookedSlots.length === 0) return;
    setBusy(true);
    setNotice('');
    try {
      const releasedList: StudentScheduleSlot[] = [];
      for (const slot of courseBookedSlots) {
        const released = await apiRequest<StudentScheduleSlot>(`/student/schedules/${slot.id}/cancel`, { method: 'PATCH' });
        releasedList.push(released);
      }
      const releasedIds = new Set(releasedList.map(r => r.id));
      setMySlots(prev => prev.filter(s => !releasedIds.has(s.id)));
      setAvailableSlots(prev => [...releasedList, ...prev]);
      setNotice(`Đã hủy trọn bộ lịch học khóa "${courseTitle}" (${releasedList.length} buổi).`);
    } catch (err) {
      await loadSchedules();
      setNotice(err instanceof Error ? err.message : 'Không hủy được lịch học.');
    } finally {
      setBusy(false);
    }
  };

  const approvedMySlots = mySlots.filter(s => s.status !== 'BOOKED' || s.approvalStatus !== 'PENDING');
  const pendingMySlots = mySlots.filter(s => s.status === 'BOOKED' && s.approvalStatus === 'PENDING');
  const currentRoomSlot = activeRoomSlot ?? approvedMySlots.find(s => s.status === 'BOOKED') ?? null;

  return <div className={`bg-[#F4F7FA] text-[#1E293B] ${page === 'classroom' && inCall ? 'h-screen overflow-hidden' : 'min-h-screen'}`}>
    <Sidebar page={page} setPage={(next) => { if (next === 'classroom') setInCall(false); setPage(next); }} onLogout={onLogout} />
    <Header
      title={pageTitles[page]}
      onBack={() => (page !== 'dashboard' ? setPage('dashboard') : window.history.back())}
      notifications={notifications}
      onMarkAllRead={handleMarkAllNotificationsRead}
    />
    <main className={`ml-[244px] pt-[72px] ${page === 'classroom' && inCall ? 'h-screen overflow-hidden' : 'min-h-screen'}`}>
      <div className={page === 'classroom' && inCall ? 'h-full p-3' : 'p-6'}>
        {notice && (
          <div role="status" className="mb-5 flex items-center justify-between gap-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-[13px] text-[#0B58A6]">
            <span>{notice}</span>
            <button onClick={() => setNotice('')} className="font-semibold">×</button>
          </div>
        )}
        {page === 'dashboard' && (
          <Dashboard
            studentName={user?.fullName || 'Học viên'}
            setPage={setPage}
            onEnterClassroom={(slot) => { setActiveRoomSlot(slot); setInCall(true); setPage('classroom'); }}
            mySlots={approvedMySlots}
            enrolledCourses={myCourses.filter(c => c.enrolled)}
            onSendLeaveRequest={handleSendLeaveRequest}
          />
        )}
        {page === 'schedule' && <Schedule studentName={user?.fullName || 'Học viên'} availableSlots={availableSlots} mySlots={approvedMySlots} pendingSlots={pendingMySlots} onBookCourse={handleBookCourse} onCancel={handleCancelBooking} busy={busy} />}
        {page === 'courses' && <Courses mySlots={approvedMySlots} setPage={setPage} />}
        {page === 'classroom' && (
          inCall ? (
            <LiveClassroom
              roomId={currentRoomSlot?.id || 'demo-room'}
              role="STUDENT"
              selfName={user?.fullName || 'Học viên'}
              peerName={currentRoomSlot?.teacherName || 'Giáo viên'}
              courseTitle={currentRoomSlot?.courseTitle || 'Phòng học 1:1'}
              onLeave={(summary: CallEndSummary) => {
                const entry: CallHistoryEntry = {
                  id: `${Date.now()}`,
                  roomId: currentRoomSlot?.id || 'demo-room',
                  courseTitle: currentRoomSlot?.courseTitle || 'Phòng học 1:1',
                  lessonTitle: currentRoomSlot
                    ? `${currentRoomSlot.dayOfWeek} (${currentRoomSlot.startTime} - ${currentRoomSlot.endTime})`
                    : 'Buổi học trực tuyến 1:1',
                  peerName: currentRoomSlot?.teacherName || 'Giáo viên',
                  durationSeconds: summary.durationSeconds,
                  endedAt: new Date().toLocaleString('vi-VN'),
                  recordUrl: summary.recordUrl,
                };
                setCallHistory(saveCallHistory(user?.id || 'student', entry));
                setInCall(false);
                setNotice('Đã kết thúc buổi học và lưu vào lịch sử!');
              }}
            />
          ) : (
            <CallHistoryPanel
              role="STUDENT"
              history={callHistory}
              activeCourseTitle={currentRoomSlot?.courseTitle || 'Phòng học 1:1'}
              activePeerName={currentRoomSlot?.teacherName || 'Giáo viên'}
              onStartCall={() => setInCall(true)}
              onBackDashboard={() => setPage('dashboard')}
            />
          )
        )}
        {page === 'settings' && <Settings onNotice={setNotice} />}
        {page === 'support' && <Support />}
      </div>
    </main>
    {page !== 'support' && page !== 'classroom' && <button onClick={() => setPage('support')} className="fixed bottom-6 right-6 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-[#4F46E5] text-white shadow-[0_10px_30px_rgba(79,70,229,0.35)] transition-transform hover:-translate-y-0.5" aria-label="Mở chat hỗ trợ"><Icon name="message" size={23} /></button>}
  </div>;
}
