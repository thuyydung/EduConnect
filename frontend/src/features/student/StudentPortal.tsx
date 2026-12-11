import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { EduConnectLogo } from '../../components/common/EduConnectLogo';
import { BackButton } from '../../components/common/BackButton';
import { EduConnectSlideViewer } from '../../components/common/EduConnectSlideViewer';
import { EduConnectExerciseViewer } from '../../components/common/EduConnectExerciseViewer';
import { LiveClassroom, type CallEndSummary } from '../../components/classroom/LiveClassroom';
import { CallHistoryPanel, type CallHistoryEntry } from '../../components/classroom/CallHistoryPanel';
import { compareClassSessions, describeClassSession, isUpcomingClassroomSession, isWithinClassroomWindow, type ClassroomSession } from '../../components/classroom/classSession';
import { WeeklyCalendarGrid } from '../../components/schedule/WeeklyCalendarGrid';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest, uploadFile } from '../../services/apiClient';
import { safeParseJson, type EduSlide, type EduExercise } from '../../types/curriculum';
import { usePageNavigation } from '../../hooks/usePageNavigation';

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
  thumbnailUrl?: string;
  levelId?: string;
  levelName?: string;
  teacherId: string;
  teacherName: string;
  lessonCount: number;
  slotCount: number;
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
}

const JS_DAY_TO_VN = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const CANONICAL_DAY_TO_VN: Record<string, string> = { MONDAY: 'Thứ Hai', TUESDAY: 'Thứ Ba', WEDNESDAY: 'Thứ Tư', THURSDAY: 'Thứ Năm', FRIDAY: 'Thứ Sáu', SATURDAY: 'Thứ Bảy', SUNDAY: 'Chủ nhật' };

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

type Page = 'dashboard' | 'schedule' | 'courses' | 'classroom' | 'settings' | 'support' | 'records';

const navItems: { id: Page; label: string; icon: IconName }[] = [
  { id: 'dashboard', label: 'Trang tổng quan', icon: 'grid' },
  { id: 'courses', label: 'Khóa học của tôi', icon: 'book' },
  { id: 'schedule', label: 'Chọn lịch học', icon: 'calendar' },
  { id: 'classroom', label: 'Phòng học 1:1', icon: 'video' },
  { id: 'settings', label: 'Cài đặt tài khoản', icon: 'settings' },
  { id: 'support', label: 'Yêu cầu hỗ trợ', icon: 'support' },
  { id: 'records', label: 'Thông báo & tiến độ', icon: 'bell' },
];

const pageTitles: Record<Page, string> = {
  dashboard: 'Trang tổng quan',
  schedule: 'Chọn lịch học',
  courses: 'Khóa học của tôi',
  classroom: 'Phòng học 1:1',
  settings: 'Cài đặt tài khoản',
  support: 'Yêu cầu hỗ trợ',
  records: 'Thông báo & tiến độ',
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

function Header({ title, onBack, canGoBack }: { title: string; onBack: () => void; canGoBack: boolean }) {
  const { user } = useAuth();
  return <header className="fixed left-[244px] right-0 top-0 z-10 flex h-[72px] items-center justify-between border-b border-[#E2E8F0] bg-white px-7">
    <div className="flex min-w-0 items-center gap-3"><BackButton onClick={onBack} disabled={!canGoBack} /><h1 className="truncate text-[20px] font-bold tracking-tight text-[#1E293B]">{title}</h1></div>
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

function Dashboard({
  setPage,
  onEnterClassroom,
  mySlots,
  availableCount,
}: {
  setPage: (page: Page) => void;
  onEnterClassroom: (slot: StudentScheduleSlot) => void;
  mySlots: StudentScheduleSlot[];
  availableCount: number;
}) {
  const bookedSlots = mySlots.filter(s => s.status === 'BOOKED');
  const completedSlots = mySlots.filter(s => s.status === 'COMPLETED');
  const nextClass = bookedSlots[0];
  const now = new Date();
  const [selectedDay, setSelectedDay] = useState(now.getDate());
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const firstDayOffset = (new Date(now.getFullYear(), now.getMonth(), 1).getDay() + 6) % 7;
  const activeWeekdays = new Set(bookedSlots.map(s => CANONICAL_DAY_TO_VN[s.dayOfWeek.toUpperCase()] || s.dayOfWeek));
  const selectedDayName = JS_DAY_TO_VN[new Date(now.getFullYear(), now.getMonth(), selectedDay).getDay()];
  const daySlots = bookedSlots.filter(s => (CANONICAL_DAY_TO_VN[s.dayOfWeek.toUpperCase()] || s.dayOfWeek) === selectedDayName);

  const stats = [
    ['Tổng số buổi của tôi', String(mySlots.length), 'calendar'],
    ['Buổi đã hoàn thành', String(completedSlots.length), 'check'],
    ['Buổi đã lên lịch', String(bookedSlots.length), 'clock'],
    ['Khung giờ còn trống', String(availableCount), 'plus'],
  ] as const;
  return <div className="grid grid-cols-[minmax(0,1.55fr)_330px] gap-5 max-xl:grid-cols-1">
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-2xl bg-[#0B58A6] px-7 py-6 text-white shadow-[0_8px_28px_rgba(11,88,166,0.15)]">
        <div className="absolute -right-12 -top-20 h-52 w-52 rounded-full border-[28px] border-white/5" />
        <div className="absolute -bottom-20 right-32 h-40 w-40 rounded-full bg-white/[0.04]" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider"><span className="h-1.5 w-1.5 rounded-full bg-[#78C6FF]" />Lớp học sắp tới</div>
            <h2 className="text-[22px] font-bold">{nextClass ? nextClass.courseTitle : 'Bạn chưa đặt lịch học nào'}</h2>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-[12px] text-blue-100">
              <span className="flex items-center gap-2"><Icon name="user" size={16} />{nextClass ? nextClass.teacherName : 'Chưa có giáo viên'}</span>
              <span className="flex items-center gap-2"><Icon name="calendar" size={16} />{nextClass ? nextClass.dayOfWeek : 'Chưa có ngày học'}</span>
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
      <section>
        <div className="mb-3 flex items-end justify-between"><div><h2 className="text-[16px] font-bold text-[#1E293B]">Buổi học 1-1</h2><p className="mt-1 text-[12px] text-[#64748B]">Tổng quan các buổi học cá nhân</p></div></div>
        <div className="grid grid-cols-4 gap-3 max-sm:grid-cols-2">
          {stats.map(([label, value, icon], index) => <Card key={label} className="p-4">
            <div className={`mb-4 flex h-9 w-9 items-center justify-center rounded-lg ${index === 0 ? 'bg-blue-50 text-[#0B58A6]' : index === 1 ? 'bg-emerald-50 text-emerald-600' : index === 2 ? 'bg-violet-50 text-violet-600' : 'bg-amber-50 text-amber-600'}`}><Icon name={icon} size={17} /></div>
            <div className="text-[25px] font-bold text-[#1E293B]">{value}</div><div className="mt-1 text-[11px] font-medium leading-tight text-[#64748B]">{label}</div>
          </Card>)}
        </div>
      </section>
      <Card className="p-6">
        <div className="mb-4 flex items-center justify-between"><h3 className="text-[14px] font-bold text-[#1E293B]">Lịch học cố định của tôi ({bookedSlots.length})</h3><button onClick={() => setPage('schedule')} className="text-[12px] font-semibold text-[#0B58A6] hover:underline">Quản lý lịch học</button></div>
        {bookedSlots.length === 0 ? (
          <div className="flex min-h-[140px] flex-col items-center justify-center text-center">
            <p className="text-[13px] font-medium text-[#64748B]">Bạn chưa có lịch học cố định nào</p>
            <p className="mt-1 text-[12px] text-[#94A3B8]">Vào mục Chọn lịch học để đặt khung giờ phù hợp.</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {bookedSlots.map(s => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
                <div>
                  <p className="text-[13px] font-semibold text-[#1E293B]">{s.courseTitle}</p>
                  <p className="mt-0.5 text-[12px] text-[#64748B]">Giáo viên: {s.teacherName} · {s.dayOfWeek} ({s.startTime} - {s.endTime})</p>
                </div>
                <Button variant="outline" onClick={() => onEnterClassroom(s)} className="h-9 text-[12px]">Vào lớp</Button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
    <div className="space-y-4">
      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between"><div><h2 className="text-[15px] font-bold text-[#1E293B]">Thời khóa biểu</h2><p className="mt-0.5 text-[11px] text-[#94A3B8]">Tháng {now.getMonth() + 1} / {now.getFullYear()}</p></div></div>
        <div className="grid grid-cols-7 text-center text-[10px] font-semibold uppercase text-[#94A3B8]">{['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(d => <div key={d} className="pb-2">{d}</div>)}</div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {Array.from({ length: firstDayOffset }).map((_, i) => <div key={`b-${i}`} />)}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const d = i + 1;
            const dName = JS_DAY_TO_VN[new Date(now.getFullYear(), now.getMonth(), d).getDay()];
            const hasClass = activeWeekdays.has(dName);
            return (
              <button key={d} onClick={() => setSelectedDay(d)} className={`flex h-9 flex-col items-center justify-center rounded-lg text-[12px] ${selectedDay === d ? 'bg-[#0B58A6] font-bold text-white' : 'text-[#334155] hover:bg-blue-50'}`}>
                <span>{d}</span>
                {hasClass && <span className={`mt-0.5 h-1 w-1 rounded-full ${selectedDay === d ? 'bg-white' : 'bg-[#0B58A6]'}`} />}
              </button>
            );
          })}
        </div>
      </Card>
      <Card className="p-5">
        <div className="mb-3 flex items-center gap-2 text-[13px] font-bold text-[#1E293B]"><Icon name="clock" size={17} className="text-[#0B58A6]" />Lịch {selectedDayName} ({String(selectedDay).padStart(2, '0')}/{String(now.getMonth() + 1).padStart(2, '0')})</div>
        {daySlots.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#D7E0EA] bg-[#F8FAFC] py-5 text-center text-[12px] text-[#94A3B8]">Chưa có lịch</div>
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
      </Card>
    </div>
  </div>;
}

function Schedule({
  availableSlots,
  mySlots,
  onBook,
  onCancel,
  busy,
}: {
  availableSlots: StudentScheduleSlot[];
  mySlots: StudentScheduleSlot[];
  onBook: (slotId: string) => Promise<void>;
  onCancel: (slotId: string) => Promise<void>;
  busy: boolean;
}) {
  const [courseFilter, setCourseFilter] = useState('');
  const [teacherFilter, setTeacherFilter] = useState('');
  const [selectedSlotId, setSelectedSlotId] = useState('');

  const courseOptions = Array.from(new Map(availableSlots.map(s => [s.courseId, s.courseTitle])).entries());
  const teacherOptions = Array.from(new Map(availableSlots.map(s => [s.teacherId, s.teacherName])).entries());

  const filteredAvailable = availableSlots.filter(
    s =>
      (!courseFilter || s.courseId === courseFilter) &&
      (!teacherFilter || s.teacherId === teacherFilter),
  );

  return <div className="mx-auto max-w-[910px]">
    <div className="mb-5"><h2 className="text-[18px] font-bold text-[#1E293B]">Đăng ký lịch học cố định</h2><p className="mt-1 text-[12px] text-[#64748B]">Chọn khóa học, giáo viên và khung giờ còn trống từ Admin / Giáo viên.</p></div>
    <Card className="mb-5 overflow-hidden">
      <div className="flex items-center gap-2 border-b border-[#E2E8F0] px-5 py-4 text-[14px] font-bold text-[#1E293B]"><Icon name="calendar" size={18} className="text-[#0B58A6]" />Thời khóa biểu tuần của bạn ({mySlots.length})</div>
      <WeeklyCalendarGrid
        slots={mySlots}
        renderFooter={(s) => (
          s.status === 'BOOKED' ? (
            <div className="flex justify-end">
              <button type="button" disabled={busy} onClick={() => onCancel(s.id)} className="rounded-md border border-red-200 bg-white px-2.5 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50 disabled:opacity-50">
                Hủy lịch
              </button>
            </div>
          ) : null
        )}
      />
    </Card>
    <Card className="p-6">
      <div className="grid grid-cols-2 gap-5 max-sm:grid-cols-1">
        <label className="block"><span className="mb-2 block text-[12px] font-semibold text-[#334155]">Lọc theo khóa học</span><select value={courseFilter} onChange={e => { setCourseFilter(e.target.value); setSelectedSlotId(''); }} className="h-11 w-full rounded-lg border border-[#D7E0EA] bg-white px-3.5 text-[13px] text-[#334155] outline-none focus:border-[#0B58A6]"><option value="">Tất cả khóa học</option>{courseOptions.map(([id, title]) => <option key={id} value={id}>{title}</option>)}</select></label>
        <label className="block"><span className="mb-2 block text-[12px] font-semibold text-[#334155]">Lọc theo giáo viên</span><select value={teacherFilter} onChange={e => { setTeacherFilter(e.target.value); setSelectedSlotId(''); }} className="h-11 w-full rounded-lg border border-[#D7E0EA] bg-white px-3.5 text-[13px] text-[#334155] outline-none focus:border-[#0B58A6]"><option value="">Tất cả giáo viên</option>{teacherOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      </div>
      <div className="my-6 h-px bg-[#EDF1F5]" />
      <div>
        <div className="mb-2 text-[12px] font-semibold text-[#334155]">Khung giờ cố định còn trống ({filteredAvailable.length})</div>
        <p className="mb-4 text-[11px] text-[#94A3B8]">Chọn 1 khung giờ bên dưới rồi bấm xác nhận để đồng bộ lịch với Giáo viên và Admin.</p>
        {filteredAvailable.length === 0 ? (
          <div className="flex min-h-24 items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-5 text-[13px] text-[#64748B]">
            Hiện chưa có khung giờ trống nào phù hợp.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredAvailable.map(slot => (
              <label key={slot.id} className={`flex min-h-16 cursor-pointer items-center gap-4 rounded-xl border px-5 py-3 transition ${selectedSlotId === slot.id ? 'border-[#0B58A6] bg-[#EBF4FF]/50' : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#0B58A6]/50'}`}>
                <input type="radio" name="time" checked={selectedSlotId === slot.id} onChange={() => setSelectedSlotId(slot.id)} className="h-4 w-4 accent-[#0B58A6]" />
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-[#0B58A6] shadow-sm"><Icon name="clock" size={18} /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-[#1E293B]">{slot.courseTitle}</p>
                  <p className="mt-0.5 text-[12px] text-[#64748B]">GV: {slot.teacherName} · {slot.dayOfWeek} ({slot.startTime} - {slot.endTime})</p>
                </div>
                <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-medium text-sky-700">Còn trống</span>
              </label>
            ))}
          </div>
        )}
      </div>
      <div className="mt-6 flex justify-end">
        <button
          type="button"
          disabled={!selectedSlotId || busy}
          onClick={() => selectedSlotId && onBook(selectedSlotId).then(() => setSelectedSlotId(''))}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#0B58A6] px-6 text-[13px] font-semibold text-white transition-colors hover:bg-[#084a8d] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? 'Đang xử lý...' : 'Xác nhận đăng ký lịch học'} <Icon name="arrow" size={16} />
        </button>
      </div>
    </Card>
  </div>;
}

function Courses({ setPage }: { setPage: (page: Page) => void }) {
  const [courses, setCourses] = useState<StudentCourseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCourse, setSelectedCourse] = useState<StudentCourseItem | null>(null);

  useEffect(() => {
    apiRequest<StudentCourseItem[]>('/student/courses')
      .then(data => setCourses(data))
      .catch(() => setCourses([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = courses.filter(c =>
    c.title.toLowerCase().includes(search.toLowerCase()) ||
    c.teacherName.toLowerCase().includes(search.toLowerCase()) ||
    (c.levelName && c.levelName.toLowerCase().includes(search.toLowerCase()))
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
            : 'Toàn bộ khóa học được đồng bộ theo chương trình chuẩn từ EduConnect.'}
        </p>
      </div>
      {selectedCourse && <Button variant="outline" onClick={() => setSelectedCourse(null)}>← Quay lại danh sách</Button>}
    </div>
    {selectedCourse ? (
      <CourseDetail course={selectedCourse} setPage={setPage} />
    ) : (
      <CourseList
        courses={filtered}
        loading={loading}
        search={search}
        onSearchChange={setSearch}
        onSelectCourse={setSelectedCourse}
      />
    )}
  </div>;
}

function CourseList({
  courses,
  loading,
  search,
  onSearchChange,
  onSelectCourse,
}: {
  courses: StudentCourseItem[];
  loading: boolean;
  search: string;
  onSearchChange: (v: string) => void;
  onSelectCourse: (c: StudentCourseItem) => void;
}) {
  return <>
    <div className="mb-4 flex gap-3">
      <label className="relative block flex-1">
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
      <Card className="p-8 text-center text-[13px] text-[#64748B]">Không tìm thấy khóa học nào phù hợp.</Card>
    ) : (
      <div className="space-y-4">
        {courses.map(course => (
          <Card key={course.id} className="overflow-hidden transition hover:border-[#0B58A6]/40 hover:shadow-sm">
            <div className="grid grid-cols-[200px_1fr] max-sm:grid-cols-1">
              <div className="flex min-h-[190px] items-center justify-center overflow-hidden bg-gradient-to-br from-[#EAF3FC] to-[#F5F9FD]">
                {course.thumbnailUrl ? (
                  <img
                    src={course.thumbnailUrl}
                    alt={course.title}
                    className="h-full min-h-[190px] w-full object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-[#0B58A6] shadow-sm">
                    <Icon name="book" size={28} />
                  </div>
                )}
              </div>
              <div className="flex flex-col p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      {course.levelName && (
                        <span className="rounded-full bg-[#EBF4FF] px-2.5 py-0.5 text-[11px] font-bold text-[#0B58A6]">
                          {course.levelName}
                        </span>
                      )}
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                        Đang hoạt động
                      </span>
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
                  <Button onClick={() => onSelectCourse(course)}>
                    Xem bài giảng &amp; bài tập <Icon name="arrow" size={15} />
                  </Button>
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
  const [exerciseModal, setExerciseModal] = useState<{ lessonId: string; title: string; exercises: EduExercise[] } | null>(null);

  // Group lessons by unit
  const unitMap = new Map<string, StudentLessonItem[]>();
  course.lessons.forEach(l => {
    const list = unitMap.get(l.unitTitle) || [];
    list.push(l);
    unitMap.set(l.unitTitle, list);
  });
  const units = Array.from(unitMap.entries());

  return <div className="space-y-5">
    <Card className="flex h-13 items-end gap-2 rounded-xl px-4">
      {tabs.map(t => (
        <button
          key={t}
          onClick={() => setTab(t)}
          className={`h-12 border-b-2 px-4 text-[13px] font-semibold transition ${tab === t ? 'border-[#0B58A6] text-[#0B58A6]' : 'border-transparent text-[#64748B]'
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
                  const exercises = safeParseJson<EduExercise[]>(lesson.exercisesJson, []);
                  return (
                    <div key={lesson.id} className="flex flex-wrap items-center justify-between gap-4 py-3.5 first:pt-1 last:pb-1">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EBF4FF] text-[#0B58A6]">
                          <Icon name="play" size={17} />
                        </span>
                        <div>
                          <h4 className="text-[13px] font-bold text-[#1E293B]">{lesson.title}</h4>
                          <p className="mt-0.5 text-[11px] text-[#64748B]">
                            {slides.length} trang slide · {exercises.length} bộ bài tập
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {slides.length > 0 && (
                          <Button
                            variant="outline"
                            onClick={() => setSlideModal({ title: lesson.title, slides })}
                            className="h-9 text-[11px]"
                          >
                            <Icon name="book" size={14} />Xem Slide ({slides.length})
                          </Button>
                        )}
                        {exercises.length > 0 && (
                          <Button
                            onClick={() => setExerciseModal({ lessonId: lesson.id, title: lesson.title, exercises })}
                            className="h-9 text-[11px]"
                          >
                            <Icon name="file" size={14} />Làm bài tập ({exercises.length})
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
                    {exercises.reduce((acc, ex) => acc + (Array.isArray(ex.questions) ? ex.questions.length : 0), 0)} câu hỏi trắc nghiệm
                  </p>
                </div>
                <Button onClick={() => setExerciseModal({ lessonId: lesson.id, title: lesson.title, exercises })}>
                  <Icon name="file" size={15} />Làm bài tập
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
    )}

    {slideModal && (
      <EduConnectSlideViewer
        courseOrLevelName={course.title}
        lessonTitle={slideModal.title}
        slides={slideModal.slides}
        onClose={() => setSlideModal(null)}
      />
    )}

    {exerciseModal && (
      <EduConnectExerciseViewer
        courseOrLevelName={course.title}
        lessonTitle={exerciseModal.title}
        exercises={exerciseModal.exercises}
        onClose={() => setExerciseModal(null)}
        onSubmitAnswers={async (answers, file) => {
          const uploaded = file ? await uploadFile(file) : undefined;
          await apiRequest(`/student/lessons/${exerciseModal.lessonId}/submissions`, {
            method: 'POST', body: JSON.stringify({ answersJson: JSON.stringify(answers), fileUrl: uploaded?.storagePath }),
          });
        }}
      />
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
  const { user } = useAuth();
  const [messages, setMessages] = useState<{ id: string; senderId: string; content: string; createdAt: string }[]>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const load = async () => setMessages(await apiRequest<{ id: string; senderId: string; content: string; createdAt: string }[]>('/student/support/messages'));
  useEffect(() => { load().catch(e => setError(e instanceof Error ? e.message : 'Không tải được tin nhắn.')); }, []);
  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (!draft.trim()) return;
    try { await apiRequest('/student/support/messages', { method: 'POST', body: JSON.stringify({ content: draft.trim() }) }); setDraft(''); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Không gửi được tin nhắn.'); }
  };
  return <div className="mx-auto flex h-[calc(100vh-120px)] min-h-[570px] max-w-[920px] flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white">
    <div className="flex shrink-0 items-center gap-3 border-b border-[#E2E8F0] px-5 py-4"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EBF4FF] text-[#0B58A6]"><Icon name="support" size={19} /></span><div><h2 className="text-[14px] font-bold text-[#1E293B]">Trung tâm hỗ trợ</h2><p className="text-[10px] text-[#64748B]">Tin nhắn được lưu trong tài khoản của bạn.</p></div></div>
    {error && <p role="alert" className="px-5 pt-3 text-xs text-red-600">{error}</p>}
    <div className="flex flex-1 flex-col gap-3 overflow-y-auto bg-[#FAFCFE] p-5">{messages.length === 0 ? <p className="m-auto text-xs text-[#94A3B8]">Chưa có tin nhắn. Gửi tin nhắn để bắt đầu.</p> : messages.map(m => <div key={m.id} className={`max-w-[80%] rounded-xl px-4 py-3 text-sm ${m.senderId === user?.id ? 'self-end bg-blue-50 text-slate-700' : 'bg-white text-slate-700'}`}>{m.content}<p className="mt-1 text-[10px] text-slate-400">{new Date(m.createdAt).toLocaleString('vi-VN')}</p></div>)}</div>
    <form onSubmit={send} className="shrink-0 border-t border-[#E2E8F0] p-4"><div className="flex items-end gap-2 rounded-xl border border-[#D7E0EA] bg-white p-2"><textarea value={draft} onChange={e => setDraft(e.target.value)} rows={1} maxLength={4000} placeholder="Nhập nội dung cần hỗ trợ..." className="max-h-24 min-h-9 flex-1 resize-y py-2 text-[12px] outline-none placeholder:text-[#94A3B8]" /><Button className="h-9 px-3"><Icon name="send" size={16} />Gửi</Button></div></form>
  </div>;
}

function StudentRecords() {
  const [data, setData] = useState<{
    attendance: any[];
    sessions: any[];
    submissions: any[];
    notifications: any[];
    leaveRequests: any[];
    reviews: any[];
  }>({ attendance: [], sessions: [], submissions: [], notifications: [], leaveRequests: [], reviews: [] });
  const [error, setError] = useState('');
  const [leaveTarget, setLeaveTarget] = useState<any | null>(null);
  const [leaveReason, setLeaveReason] = useState('');
  const [reviewTarget, setReviewTarget] = useState<any | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  const load = async () => {
    const [attendance, sessions, submissions, notifications, leaveRequests, reviews] = await Promise.all([
      apiRequest<any[]>('/student/attendance'),
      apiRequest<any[]>('/student/sessions'),
      apiRequest<any[]>('/student/submissions'),
      apiRequest<any[]>('/student/notifications'),
      apiRequest<any[]>('/student/leave-requests'),
      apiRequest<any[]>('/student/reviews'),
    ]);
    setData({ attendance, sessions, submissions, notifications, leaveRequests, reviews });
  };
  useEffect(() => { load().catch(e => setError(e instanceof Error ? e.message : 'Không tải được dữ liệu.')); }, []);

  const markRead = async (id: string) => {
    try { await apiRequest(`/student/notifications/${id}/read`, { method: 'PATCH' }); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Không cập nhật được thông báo.'); }
  };

  const submitLeave = async () => {
    if (!leaveTarget || !leaveReason.trim()) return;
    try {
      await apiRequest(`/student/sessions/${leaveTarget.id}/leave-request`, {
        method: 'POST',
        body: JSON.stringify({ reason: leaveReason.trim() }),
      });
      setLeaveTarget(null);
      setLeaveReason('');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không gửi được yêu cầu xin nghỉ.');
    }
  };

  const submitReview = async () => {
    if (!reviewTarget) return;
    try {
      await apiRequest(`/student/sessions/${reviewTarget.id}/review`, {
        method: 'POST',
        body: JSON.stringify({ rating: reviewRating, comment: reviewComment.trim() || null }),
      });
      setReviewTarget(null);
      setReviewRating(5);
      setReviewComment('');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không gửi được đánh giá.');
    }
  };

  const reviewedSessionIds = new Set(data.reviews.map(r => r.classSessionId));

  return <div className="grid gap-5 xl:grid-cols-2">{error && <p role="alert" className="xl:col-span-2 text-sm text-red-600">{error}</p>}
    <Card className="p-5"><h2 className="mb-4 font-bold">Thông báo</h2>{data.notifications.length ? data.notifications.map(n => <div key={n.id} className="flex items-start justify-between gap-3 border-t py-3"><div><p className="text-sm font-semibold">{n.title}</p><p className="text-xs text-slate-600">{n.message}</p></div>{!n.read && <button onClick={() => markRead(n.id)} className="text-xs font-semibold text-blue-700">Đã đọc</button>}</div>) : <p className="text-sm text-slate-500">Chưa có thông báo.</p>}</Card>
    <Card className="p-5"><h2 className="mb-4 font-bold">Chuyên cần</h2>{data.attendance.length ? data.attendance.map(a => <p key={a.id} className="border-t py-2 text-sm">{new Date(a.recordedAt).toLocaleDateString('vi-VN')} · {a.present ? 'Có mặt' : 'Vắng'}</p>) : <p className="text-sm text-slate-500">Chưa có dữ liệu điểm danh.</p>}</Card>
    <Card className="p-5"><h2 className="mb-4 font-bold">Buổi học sắp và đã diễn ra</h2>{data.sessions.length ? data.sessions.map(s => (
      <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 border-t py-2.5 text-sm">
        <span>{s.sessionDate} · {s.courseTitle} · {s.startTime} · <strong>{s.status}</strong></span>
        <div className="flex gap-2">
          {s.status === 'SCHEDULED' && (
            <button onClick={() => { setLeaveTarget(s); setLeaveReason(''); }} className="rounded border border-amber-300 px-2 py-0.5 text-xs font-medium text-amber-800 hover:bg-amber-50">Xin nghỉ</button>
          )}
          {s.status !== 'CANCELLED' && !reviewedSessionIds.has(s.id) && (
            <button onClick={() => { setReviewTarget(s); setReviewRating(5); setReviewComment(''); }} className="rounded border border-blue-300 px-2 py-0.5 text-xs font-medium text-[#0B58A6] hover:bg-blue-50">Đánh giá</button>
          )}
        </div>
      </div>
    )) : <p className="text-sm text-slate-500">Chưa có buổi học cụ thể.</p>}</Card>
    <Card className="p-5"><h2 className="mb-4 font-bold">Bài đã nộp</h2>{data.submissions.length ? data.submissions.map(s => <p key={s.id} className="border-t py-2 text-sm">Lần nộp {s.attemptNo} · {s.score == null ? 'Chờ chấm' : `Điểm ${s.score}`} · {s.feedback || ''}</p>) : <p className="text-sm text-slate-500">Chưa có bài nộp.</p>}</Card>
    <Card className="p-5"><h2 className="mb-4 font-bold">Yêu cầu xin nghỉ</h2>{data.leaveRequests.length ? data.leaveRequests.map(lr => <div key={lr.id} className="border-t py-2 text-sm"><span className="font-medium">{lr.sessionDate} · {lr.courseTitle}</span> · <span className="text-xs font-semibold text-blue-700">{lr.status}</span><p className="text-xs text-slate-600">{lr.reason}{lr.reviewNote ? ` — Phản hồi: ${lr.reviewNote}` : ''}</p></div>) : <p className="text-sm text-slate-500">Chưa có yêu cầu xin nghỉ nào.</p>}</Card>
    <Card className="p-5"><h2 className="mb-4 font-bold">Đánh giá buổi học đã gửi</h2>{data.reviews.length ? data.reviews.map(r => <div key={r.id} className="border-t py-2 text-sm"><span className="font-medium">{r.sessionDate} · {r.courseTitle}</span> · <span className="text-amber-600">{'★'.repeat(r.rating)}</span>{r.comment ? <p className="text-xs text-slate-600">{r.comment}</p> : null}</div>) : <p className="text-sm text-slate-500">Chưa có đánh giá nào.</p>}</Card>

    {leaveTarget && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
        <Card className="w-full max-w-md p-6">
          <h3 className="text-base font-bold">Xin nghỉ buổi học ({leaveTarget.sessionDate})</h3>
          <p className="mt-1 text-xs text-slate-500">{leaveTarget.courseTitle} · {leaveTarget.startTime}</p>
          <textarea rows={3} value={leaveReason} onChange={e => setLeaveReason(e.target.value)} placeholder="Nhập lý do xin nghỉ..." className="mt-3 w-full rounded-lg border border-slate-200 p-2.5 text-sm outline-none focus:border-[#0B58A6]" />
          <div className="mt-4 flex justify-end gap-2">
            <button onClick={() => setLeaveTarget(null)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium">Hủy</button>
            <button onClick={submitLeave} disabled={!leaveReason.trim()} className="rounded-lg bg-[#0B58A6] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">Gửi yêu cầu</button>
          </div>
        </Card>
      </div>
    )}

    {reviewTarget && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
        <Card className="w-full max-w-md p-6">
          <h3 className="text-base font-bold">Đánh giá buổi học ({reviewTarget.sessionDate})</h3>
          <p className="mt-1 text-xs text-slate-500">{reviewTarget.courseTitle}</p>
          <div className="mt-3 flex items-center gap-2">
            {[1, 2, 3, 4, 5].map(star => (
              <button key={star} type="button" onClick={() => setReviewRating(star)} className={`text-2xl ${star <= reviewRating ? 'text-amber-500' : 'text-slate-300'}`}>★</button>
            ))}
          </div>
          <textarea rows={3} value={reviewComment} onChange={e => setReviewComment(e.target.value)} placeholder="Nhận xét về buổi học (không bắt buộc)..." className="mt-3 w-full rounded-lg border border-slate-200 p-2.5 text-sm outline-none focus:border-[#0B58A6]" />
          <div className="mt-4 flex justify-end gap-2">
            <button onClick={() => setReviewTarget(null)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium">Đóng</button>
            <button onClick={submitReview} className="rounded-lg bg-[#0B58A6] px-3 py-1.5 text-xs font-semibold text-white">Gửi đánh giá</button>
          </div>
        </Card>
      </div>
    )}
  </div>;
}

export default function StudentPortal({ onLogout }: { onLogout?: () => void }) {
  const { user } = useAuth();
  const { page, navigate: navigatePage, goBack, reset: resetPage, canGoBack } = usePageNavigation<Page>('dashboard');
  const [availableSlots, setAvailableSlots] = useState<StudentScheduleSlot[]>([]);
  const [mySlots, setMySlots] = useState<StudentScheduleSlot[]>([]);
  const [sessions, setSessions] = useState<ClassroomSession[]>([]);
  const [activeRoomSession, setActiveRoomSession] = useState<ClassroomSession | null>(null);
  const [inCall, setInCall] = useState(false);
  const [callHistory, setCallHistory] = useState<CallHistoryEntry[]>([]);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const loadSchedules = async () => {
    try {
      const [avail, mine, classSessions, history] = await Promise.all([
        apiRequest<StudentScheduleSlot[]>('/student/schedules/available'),
        apiRequest<StudentScheduleSlot[]>('/student/schedules/mine'),
        apiRequest<ClassroomSession[]>('/student/sessions'),
        apiRequest<CallHistoryEntry[]>('/classroom/call-history'),
      ]);
      setAvailableSlots(avail);
      setMySlots(mine);
      setSessions(classSessions);
      setCallHistory(history);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không tải được thời khóa biểu.');
    }
  };

  useEffect(() => {
    loadSchedules();
  }, []);

  const handleBookSlot = async (slotId: string) => {
    setBusy(true);
    setNotice('');
    try {
      const booked = await apiRequest<StudentScheduleSlot>(`/student/schedules/${slotId}/book`, { method: 'POST' });
      setAvailableSlots(prev => prev.filter(s => s.id !== booked.id));
      setMySlots(prev => [booked, ...prev]);
      setSessions(await apiRequest<ClassroomSession[]>('/student/sessions'));
      setNotice(`Đã đặt lịch học "${booked.courseTitle}" (${booked.dayOfWeek}, ${booked.startTime} - ${booked.endTime}) thành công!`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không đặt được lịch học.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelBooking = async (slotId: string) => {
    setBusy(true);
    setNotice('');
    try {
      const released = await apiRequest<StudentScheduleSlot>(`/student/schedules/${slotId}/cancel`, { method: 'PATCH' });
      setMySlots(prev => prev.filter(s => s.id !== released.id));
      setAvailableSlots(prev => [released, ...prev]);
      setSessions(await apiRequest<ClassroomSession[]>('/student/sessions'));
      setNotice(`Đã hủy lịch "${released.courseTitle}" (${released.dayOfWeek}).`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không hủy được lịch học.');
    } finally {
      setBusy(false);
    }
  };

  const currentRoomSession = activeRoomSession ?? sessions.filter(isUpcomingClassroomSession).sort(compareClassSessions)[0] ?? null;
  const currentRoomSlot = currentRoomSession
    ? mySlots.find(s => s.id === currentRoomSession.slotId) ?? null
    : null;

  const enterClassroom = (slot: StudentScheduleSlot) => {
    const session = sessions.filter(s => s.slotId === slot.id && isUpcomingClassroomSession(s)).sort(compareClassSessions)[0];
    setActiveRoomSession(session ?? null);
    setInCall(Boolean(session && isWithinClassroomWindow(session)));
    if (!session) setNotice('Lịch này chưa có buổi học cụ thể trong thời hạn khóa học. Vui lòng liên hệ giáo viên hoặc quản trị viên.');
    else if (!isWithinClassroomWindow(session)) setNotice(`Phòng học mở trước giờ bắt đầu 15 phút. Buổi học: ${describeClassSession(session)}.`);
    navigatePage('classroom');
  };

  return <div className={`bg-[#F4F7FA] text-[#1E293B] ${page === 'classroom' && inCall ? 'h-screen overflow-hidden' : 'min-h-screen'}`}>
    <Sidebar page={page} setPage={(next) => { if (next === 'classroom') setInCall(false); navigatePage(next); }} onLogout={onLogout} />
    <Header title={pageTitles[page]} onBack={goBack} canGoBack={canGoBack} />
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
            setPage={navigatePage}
            onEnterClassroom={enterClassroom}
            mySlots={mySlots}
            availableCount={availableSlots.length}
          />
        )}
        {page === 'schedule' && <Schedule availableSlots={availableSlots} mySlots={mySlots} onBook={handleBookSlot} onCancel={handleCancelBooking} busy={busy} />}
        {page === 'courses' && <Courses setPage={navigatePage} />}
        {page === 'classroom' && (
          inCall && currentRoomSession ? (
            <LiveClassroom
              roomId={currentRoomSession.id}
              role="STUDENT"
              selfName={user?.fullName || 'Học viên'}
              peerName={currentRoomSession.teacherName || currentRoomSlot?.teacherName || 'Giáo viên'}
              courseTitle={currentRoomSession.courseTitle || currentRoomSlot?.courseTitle || 'Phòng học 1:1'}
              onLeave={(summary: CallEndSummary) => {
                void summary;
                setInCall(false);
                apiRequest<CallHistoryEntry[]>('/classroom/call-history').then(setCallHistory).catch(() => undefined);
                setNotice('Đã kết thúc buổi học. Lịch sử và bản ghi được đồng bộ theo buổi học.');
              }}
            />
          ) : (
            <CallHistoryPanel
              role="STUDENT"
              history={callHistory}
              hasActiveSchedule={Boolean(currentRoomSession)}
              canStartCall={Boolean(currentRoomSession && isWithinClassroomWindow(currentRoomSession))}
              callWindowMessage={currentRoomSession ? `Phòng học mở trước giờ bắt đầu 15 phút · ${describeClassSession(currentRoomSession)}` : undefined}
              activeCourseTitle={currentRoomSession?.courseTitle || currentRoomSlot?.courseTitle || 'Phòng học 1:1'}
              activePeerName={currentRoomSession?.teacherName || currentRoomSlot?.teacherName || 'Giáo viên'}
              activeScheduleText={currentRoomSession ? describeClassSession(currentRoomSession) : undefined}
              onStartCall={() => { if (currentRoomSession && isWithinClassroomWindow(currentRoomSession)) setInCall(true); }}
              onGoToSchedule={() => navigatePage('schedule')}
              onBackDashboard={() => resetPage('dashboard')}
            />
          )
        )}
        {page === 'settings' && <Settings />}
        {page === 'support' && <Support />}
        {page === 'records' && <StudentRecords />}
      </div>
    </main>
    {page !== 'support' && page !== 'classroom' && <button onClick={() => navigatePage('support')} className="fixed bottom-6 right-6 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-[#4F46E5] text-white shadow-[0_10px_30px_rgba(79,70,229,0.35)] transition-transform hover:-translate-y-0.5" aria-label="Mở chat hỗ trợ"><Icon name="message" size={23} /></button>}
  </div>;
}
