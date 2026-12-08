import { useEffect, useState, type ReactNode } from 'react';
import { EduConnectLogo } from '../../components/common/EduConnectLogo';
import { EduConnectSlideViewer } from '../../components/common/EduConnectSlideViewer';
import { EduConnectExerciseViewer } from '../../components/common/EduConnectExerciseViewer';
import { LiveClassroom, type CallEndSummary } from '../../components/classroom/LiveClassroom';
import { CallHistoryPanel, loadCallHistory, saveCallHistory, type CallHistoryEntry } from '../../components/classroom/CallHistoryPanel';
import { WeeklyCalendarGrid } from '../../components/schedule/WeeklyCalendarGrid';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../services/apiClient';
import { safeParseJson, type EduSlide, type EduExercise } from '../../types/curriculum';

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

function Header({ title }: { title: string }) {
  const { user } = useAuth();
  return <header className="fixed left-[244px] right-0 top-0 z-10 flex h-[72px] items-center justify-between border-b border-[#E2E8F0] bg-white px-7">
    <div><h1 className="text-[20px] font-bold tracking-tight text-[#1E293B]">{title}</h1><p className="mt-0.5 text-[12px] text-[#94A3B8]">Không gian học tập dành cho học viên</p></div>
    <div className="flex items-center gap-5">
      <button className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2E8F0] text-[#64748B] hover:bg-slate-50" aria-label="Thông báo"><Icon name="bell" size={20} /><span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-[#0B58A6] px-1 text-[10px] font-bold text-white">0</span></button>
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
  onSendLeaveRequest: (summary: string) => void;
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
              onSendLeaveRequest(
                `Đã gửi yêu cầu xin nghỉ (${selectedLeaveDates.length || leaveSessions.length} buổi): "${leaveReason.trim()}".`,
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
  availableSlots,
  mySlots,
  pendingSlots,
  onBookCourse,
  onCancel,
  busy,
}: {
  availableSlots: StudentScheduleSlot[];
  mySlots: StudentScheduleSlot[];
  pendingSlots: StudentScheduleSlot[];
  onBookCourse: (courseTitle: string, slotIds: string[]) => Promise<void>;
  onCancel: (courseId: string, courseTitle: string) => Promise<void>;
  busy: boolean;
}) {
  const [courseFilter, setCourseFilter] = useState('');
  const [teacherFilter, setTeacherFilter] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState('');

  const activeUnfinishedSlot = [...mySlots, ...pendingSlots].find(s => s.status === 'BOOKED');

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
                    <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                      {group.slots.length} buổi / tuần
                    </span>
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
          disabled={!selectedCourseId || busy || Boolean(activeUnfinishedSlot)}
          onClick={() => {
            const target = groupedCourses.find(g => g.courseId === selectedCourseId);
            if (!target) return;
            onBookCourse(target.courseTitle, target.slots.map(s => s.id)).then(() => setSelectedCourseId(''));
          }}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#0B58A6] px-6 text-[13px] font-semibold text-white transition-colors hover:bg-[#084a8d] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? 'Đang xử lý...' : 'Xác nhận đăng ký khóa & lịch học'} <Icon name="arrow" size={16} />
        </button>
      </div>
    </Card>
  </div>;
}

function Courses({ setPage }: { setPage: (page: Page) => void }) {
  const [courses, setCourses] = useState<StudentCourseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [courseTab, setCourseTab] = useState<'enrolled' | 'all'>('enrolled');
  const [selectedCourse, setSelectedCourse] = useState<StudentCourseItem | null>(null);

  useEffect(() => {
    apiRequest<StudentCourseItem[]>('/student/courses')
      .then(data => {
        setCourses(data);
        if (!data.some(c => c.enrolled)) {
          setCourseTab('all');
        }
      })
      .catch(() => setCourses([]))
      .finally(() => setLoading(false));
  }, []);

  const enrolledCount = courses.filter(c => c.enrolled).length;

  const filtered = courses.filter(c =>
    (courseTab === 'all' || c.enrolled) &&
    (c.title.toLowerCase().includes(search.toLowerCase()) ||
      c.teacherName.toLowerCase().includes(search.toLowerCase()) ||
      (c.levelName && c.levelName.toLowerCase().includes(search.toLowerCase())))
  );

  return <div>
    <div className="mb-5 flex items-center justify-between">
      <div>
        <h2 className="text-[18px] font-bold text-[#1E293B]">
          {selectedCourse ? selectedCourse.title : 'Khóa học của tôi'}
        </h2>
        <p className="mt-1 text-[12px] text-[#64748B]">
          {selectedCourse
            ? (selectedCourse.description || `Giáo viên phụ trách: ${selectedCourse.teacherName} · Level: ${selectedCourse.levelName || 'EduConnect'}`)
            : 'Theo dõi các khóa học bạn đã đăng ký và khám phá chương trình học từ EduConnect.'}
        </p>
      </div>
      {selectedCourse && <Button variant="outline" onClick={() => setSelectedCourse(null)}>← Quay lại danh sách</Button>}
    </div>
    {selectedCourse ? (
      <CourseDetail course={selectedCourse} setPage={setPage} />
    ) : (
      <CourseList
        courses={filtered}
        enrolledCount={enrolledCount}
        totalCount={courses.length}
        courseTab={courseTab}
        onTabChange={setCourseTab}
        loading={loading}
        search={search}
        onSearchChange={setSearch}
        onSelectCourse={setSelectedCourse}
        onGoSchedule={() => setPage('schedule')}
      />
    )}
  </div>;
}

function CourseList({
  courses,
  enrolledCount,
  totalCount,
  courseTab,
  onTabChange,
  loading,
  search,
  onSearchChange,
  onSelectCourse,
  onGoSchedule,
}: {
  courses: StudentCourseItem[];
  enrolledCount: number;
  totalCount: number;
  courseTab: 'enrolled' | 'all';
  onTabChange: (t: 'enrolled' | 'all') => void;
  loading: boolean;
  search: string;
  onSearchChange: (v: string) => void;
  onSelectCourse: (c: StudentCourseItem) => void;
  onGoSchedule: () => void;
}) {
  return <>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div className="inline-flex rounded-xl border border-[#D7E0EA] bg-white p-1 text-[12px] font-semibold">
        <button
          type="button"
          onClick={() => onTabChange('enrolled')}
          className={`rounded-lg px-3.5 py-2 transition ${courseTab === 'enrolled' ? 'bg-[#0B58A6] text-white' : 'text-[#64748B] hover:text-[#1E293B]'}`}
        >
          Đã đăng ký ({enrolledCount})
        </button>
        <button
          type="button"
          onClick={() => onTabChange('all')}
          className={`rounded-lg px-3.5 py-2 transition ${courseTab === 'all' ? 'bg-[#0B58A6] text-white' : 'text-[#64748B] hover:text-[#1E293B]'}`}
        >
          Tất cả khóa học ({totalCount})
        </button>
      </div>
      <label className="relative block min-w-[240px] flex-1">
        <Icon name="search" size={18} className="absolute left-3.5 top-3 text-[#94A3B8]" />
        <input
          value={search}
          onChange={e => onSearchChange(e.target.value)}
          placeholder="Tìm kiếm khóa học theo tên, giáo viên, level..."
          className="h-11 w-full rounded-xl border border-[#D7E0EA] bg-white pl-10 pr-4 text-[13px] outline-none placeholder:text-[#94A3B8] focus:border-[#0B58A6]"
        />
      </label>
    </div>
    {loading ? (
      <Card className="p-8 text-center text-[13px] text-[#64748B]">Đang tải danh sách khóa học...</Card>
    ) : courses.length === 0 ? (
      <Card className="p-8 text-center">
        <p className="text-[13px] font-medium text-[#64748B]">
          {courseTab === 'enrolled' ? 'Bạn chưa đăng ký khóa học nào.' : 'Không tìm thấy khóa học nào phù hợp.'}
        </p>
        {courseTab === 'enrolled' && (
          <div className="mt-4 flex justify-center gap-2">
            <Button onClick={onGoSchedule}><Icon name="calendar" size={15} />Chọn lịch học ngay</Button>
            <Button variant="outline" onClick={() => onTabChange('all')}>Xem tất cả khóa học</Button>
          </div>
        )}
      </Card>
    ) : (
      <div className="space-y-4">
        {courses.map(course => (
          <Card key={course.id} className="overflow-hidden transition hover:border-[#0B58A6]/40 hover:shadow-sm">
            <div className="grid grid-cols-[200px_1fr] max-sm:grid-cols-1">
              <div className="flex min-h-[190px] items-center justify-center bg-gradient-to-br from-[#EAF3FC] to-[#F5F9FD]">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-[#0B58A6] shadow-sm">
                  <Icon name="book" size={28} />
                </div>
              </div>
              <div className="flex flex-col p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      {course.levelName && (
                        <span className="rounded-full bg-[#EBF4FF] px-2.5 py-0.5 text-[11px] font-bold text-[#0B58A6]">
                          {course.levelName}
                        </span>
                      )}
                      {course.enrolled ? (
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                          Đã đăng ký ({course.mySlotCount} lịch học)
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-[#64748B]">
                          Chưa đăng ký lịch
                        </span>
                      )}
                    </div>
                    <h3 className="mt-2.5 text-[17px] font-bold text-[#1E293B]">{course.title}</h3>
                    <p className="mt-1 text-[12px] text-[#64748B]">
                      Giáo viên: <strong className="font-semibold text-[#1E293B]">{course.teacherName}</strong>
                    </p>
                    <p className="mt-1.5 text-[12px] text-[#64748B] line-clamp-2">
                      {course.description || 'Chương trình đào tạo tiếng Anh chuẩn EduConnect.'}
                    </p>
                  </div>
                </div>
                <div className="mt-auto pt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#F1F5F9]">
                  <div className="flex items-center gap-3 text-[12px] text-[#64748B]">
                    <span className="inline-flex items-center gap-1 font-medium text-[#475569]">
                      <Icon name="file" size={13} className="text-[#0B58A6]" />{course.lessonCount} bài học
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-[#475569]">
                      <Icon name="clock" size={13} className="text-[#0B58A6]" />{course.slotCount} khung giờ
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {!course.enrolled && (
                      <Button variant="outline" onClick={onGoSchedule}>
                        <Icon name="calendar" size={15} />Đăng ký lịch
                      </Button>
                    )}
                    <Button onClick={() => onSelectCourse(course)}>
                      Xem bài giảng &amp; bài tập <Icon name="arrow" size={15} />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>
    )}
  </>;
}

function CourseDetail({ course, setPage }: { course: StudentCourseItem; setPage: (page: Page) => void }) {
  const tabs = ['Bài học & Slide', 'Bài tập thực hành'];
  const [tab, setTab] = useState('Bài học & Slide');
  const [slideModal, setSlideModal] = useState<{ title: string; slides: EduSlide[] } | null>(null);
  const [exerciseModal, setExerciseModal] = useState<{ title: string; exercises: EduExercise[] } | null>(null);

  // Group lessons by unit
  const unitMap = new Map<string, StudentLessonItem[]>();
  course.lessons.forEach(l => {
    const list = unitMap.get(l.unitTitle) || [];
    list.push(l);
    unitMap.set(l.unitTitle, list);
  });
  const units = Array.from(unitMap.entries());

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
          onClose={() => setExerciseModal(null)}
        />
      </div>
    );
  }

  return <div className="space-y-5">
    <Card className="flex h-13 items-end gap-2 rounded-xl px-4">
      {tabs.map(t => (
        <button
          key={t}
          onClick={() => {
            setTab(t);
            setSlideModal(null);
            setExerciseModal(null);
          }}
          className={`h-12 border-b-2 px-4 text-[13px] font-semibold transition ${
            tab === t ? 'border-[#0B58A6] text-[#0B58A6]' : 'border-transparent text-[#64748B]'
          }`}
        >
          {t}
        </button>
      ))}
    </Card>

    {tab === 'Bài học & Slide' ? (
      <div className="space-y-4">
        {units.length === 0 ? (
          <Card className="p-10 text-center text-sm text-[#64748B]">
            Khóa học này chưa có bài học.
          </Card>
        ) : (
          units.map(([unitName, unitLessons]) => (
            <Card key={unitName} className="overflow-hidden">
              <div className="flex h-14 items-center justify-between border-b border-[#EDF1F5] bg-[#F8FAFC] px-5">
                <div className="flex items-center gap-2">
                  <Icon name="book" size={17} className="text-[#0B58A6]" />
                  <span className="text-[14px] font-bold text-[#1E293B]">{unitName}</span>
                </div>
                <span className="text-[12px] font-medium text-[#64748B]">{unitLessons.length} bài học</span>
              </div>
              <div className="divide-y divide-[#F1F5F9] p-4">
                {unitLessons.map(lesson => {
                  const slides = safeParseJson<EduSlide[]>(lesson.slidesJson, []);
                  return (
                    <div key={lesson.id} className="flex flex-wrap items-center justify-between gap-4 py-3.5 first:pt-1 last:pb-1">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EBF4FF] text-[#0B58A6]">
                          <Icon name="play" size={17} />
                        </span>
                        <div>
                          <h4 className="text-[13px] font-bold text-[#1E293B]">{lesson.title}</h4>
                          <p className="mt-0.5 text-[11px] text-[#64748B]">
                            {slides.length} trang slide bài giảng
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {slides.length > 0 && (
                          <Button
                            onClick={() => setSlideModal({ title: lesson.title, slides })}
                            className="h-9 text-[11px]"
                          >
                            <Icon name="book" size={14} />Mở Slide ({slides.length})
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          onClick={() => setPage('schedule')}
                          className="h-9 text-[11px]"
                        >
                          <Icon name="calendar" size={14} />Đặt lịch học
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          ))
        )}
      </div>
    ) : (
      <div className="space-y-4">
        {course.lessons.map(lesson => {
          const exercises = safeParseJson<EduExercise[]>(lesson.exercisesJson, []);
          if (exercises.length === 0) return null;
          return (
            <Card key={lesson.id} className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-semibold text-[#0B58A6]">{lesson.unitTitle}</span>
                  <h4 className="mt-1 text-[14px] font-bold text-[#1E293B]">{lesson.title}</h4>
                  <p className="mt-0.5 text-[11px] text-[#64748B]">
                    {exercises.reduce((acc, ex) => acc + ex.questions.length, 0)} câu hỏi trắc nghiệm
                  </p>
                </div>
                <Button onClick={() => setExerciseModal({ title: lesson.title, exercises })}>
                  <Icon name="file" size={15} />Làm bài tập
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
    )}
  </div>;
}

function InputField({ label, placeholder, type = 'text', icon }: { label: string; placeholder: string; type?: string; icon?: IconName }) {
  return <label className="block"><span className="mb-2 block text-[12px] font-semibold text-[#334155]">{label}</span><span className="relative block">{icon && <Icon name={icon} size={16} className="absolute left-3.5 top-3.5 text-[#94A3B8]" />}<input type={type} placeholder={placeholder} className={`h-11 w-full rounded-lg border border-[#D7E0EA] bg-white px-3.5 text-[13px] outline-none placeholder:text-[#94A3B8] focus:border-[#0B58A6] focus:ring-2 focus:ring-blue-100 ${icon ? 'pl-10' : ''}`} /></span></label>;
}

function Settings() {
  return <div className="mx-auto max-w-[870px]">
    <div className="mb-5"><h2 className="text-[18px] font-bold text-[#1E293B]">Thông tin tài khoản</h2><p className="mt-1 text-[12px] text-[#64748B]">Cập nhật thông tin cá nhân và bảo mật tài khoản.</p></div>
    <Card className="p-6">
      <div className="mb-6 flex items-center gap-5 border-b border-[#EDF1F5] pb-6"><button className="group relative flex h-20 w-20 items-center justify-center rounded-full border-2 border-dashed border-[#BCD0E4] bg-[#F4F7FA] text-[#94A3B8]"><Icon name="user" size={28} /><span className="absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full bg-[#0B58A6] text-white shadow-sm"><Icon name="camera" size={13} /></span></button><div><h3 className="text-[13px] font-semibold text-[#1E293B]">Ảnh đại diện</h3><p className="mt-1 text-[11px] text-[#94A3B8]">Tải lên ảnh đại diện của bạn</p><button className="mt-2 text-[11px] font-semibold text-[#0B58A6]">Chọn ảnh</button></div></div>
      <div className="grid grid-cols-2 gap-5"><InputField label="Họ và tên" placeholder="Họ và tên" icon="user" /><InputField label="Email" placeholder="Email" type="email" /><InputField label="Số điện thoại" placeholder="Số điện thoại" /><div /><InputField label="Mật khẩu mới" placeholder="Mật khẩu mới" type="password" icon="lock" /><InputField label="Xác nhận mật khẩu" placeholder="Xác nhận mật khẩu" type="password" icon="lock" /></div>
      <div className="mt-6 flex justify-end"><Button className="h-11 px-6">Lưu thay đổi</Button></div>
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
  const [activeRoomSlot, setActiveRoomSlot] = useState<StudentScheduleSlot | null>(null);
  const [inCall, setInCall] = useState(false);
  const [callHistory, setCallHistory] = useState<CallHistoryEntry[]>(() =>
    loadCallHistory(user?.id || 'student'),
  );
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const loadSchedules = async () => {
    try {
      const [avail, mine, coursesData] = await Promise.all([
        apiRequest<StudentScheduleSlot[]>('/student/schedules/available'),
        apiRequest<StudentScheduleSlot[]>('/student/schedules/mine'),
        apiRequest<StudentCourseItem[]>('/student/courses'),
      ]);
      setAvailableSlots(avail);
      setMySlots(mine);
      setMyCourses(coursesData);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không tải được thời khóa biểu.');
    }
  };

  useEffect(() => {
    loadSchedules();
  }, []);

  const handleBookCourse = async (courseTitle: string, slotIds: string[]) => {
    if (slotIds.length === 0) return;
    setBusy(true);
    setNotice('');
    try {
      const bookedSlots: StudentScheduleSlot[] = [];
      for (const slotId of slotIds) {
        const booked = await apiRequest<StudentScheduleSlot>(`/student/schedules/${slotId}/book`, { method: 'POST' });
        bookedSlots.push(booked);
      }
      const bookedIds = new Set(bookedSlots.map(b => b.id));
      setAvailableSlots(prev => prev.filter(s => !bookedIds.has(s.id)));
      setMySlots(prev => [...bookedSlots, ...prev]);
      const daysSummary = bookedSlots.map(b => `${b.dayOfWeek} (${b.startTime} - ${b.endTime})`).join(' & ');
      setNotice(`Đã gửi yêu cầu đăng ký khóa "${courseTitle}" (${daysSummary})! Vui lòng chờ Admin duyệt để hiển thị trên lịch học.`);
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
    <Header title={pageTitles[page]} />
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
            onSendLeaveRequest={(msg) => setNotice(msg)}
          />
        )}
        {page === 'schedule' && <Schedule availableSlots={availableSlots} mySlots={approvedMySlots} pendingSlots={pendingMySlots} onBookCourse={handleBookCourse} onCancel={handleCancelBooking} busy={busy} />}
        {page === 'courses' && <Courses setPage={setPage} />}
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
        {page === 'settings' && <Settings />}
        {page === 'support' && <Support />}
      </div>
    </main>
    {page !== 'support' && page !== 'classroom' && <button onClick={() => setPage('support')} className="fixed bottom-6 right-6 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-[#4F46E5] text-white shadow-[0_10px_30px_rgba(79,70,229,0.35)] transition-transform hover:-translate-y-0.5" aria-label="Mở chat hỗ trợ"><Icon name="message" size={23} /></button>}
  </div>;
}
