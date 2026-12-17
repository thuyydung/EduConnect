import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { EduConnectDemoVideoPlayer } from '../../components/common/EduConnectDemoVideoPlayer';
import { EduConnectLogo } from '../../components/common/EduConnectLogo';
import { BackButton } from '../../components/common/BackButton';
import { SidebarNavGroup, SidebarSubItem } from '../../components/common/SidebarNavGroup';
import { EduConnectSlideViewer } from '../../components/common/EduConnectSlideViewer';
import { EduConnectExerciseViewer, type ExerciseSubmitResult } from '../../components/common/EduConnectExerciseViewer';
import { LiveClassroom, type CallEndSummary } from '../../components/classroom/LiveClassroom';
import { FocusAiPreviewModal } from '../../components/classroom/FocusAiPreviewModal';
import { CallHistoryPanel, type CallHistoryEntry } from '../../components/classroom/CallHistoryPanel';
import { compareClassSessions, describeClassSession, isUpcomingClassroomSession, isWithinClassroomWindow, type ClassroomSession } from '../../components/classroom/classSession';
import { WeeklyCalendarGrid } from '../../components/schedule/WeeklyCalendarGrid';
import { SupportChatbot } from '../../components/common/SupportChatbot';
import { TelegramSettings } from '../../components/common/TelegramSettings';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest, uploadFile } from '../../services/apiClient';
import { expandCourseLessons, formatClassCode, formatVnd, getCourseFee, safeParseJson, type EduSlide, type EduExercise } from '../../types/curriculum';
import { usePageNavigation } from '../../hooks/usePageNavigation';
import { useAutoRefresh } from '../../hooks/useAutoRefresh';
import { DocumentAiSolverPanel } from '../../components/student/DocumentAiSolverPanel';
import { AiSpeakingCoachPanel } from '../../components/student/AiSpeakingCoachPanel';

interface StudentLessonItem {
  id: string;
  unitTitle: string;
  title: string;
  orderIndex: number;
  slidesJson: string;
  exercisesJson: string;
}

interface CatalogLessonOutline {
  id: string;
  unitTitle: string;
  title: string;
  orderIndex: number;
}

interface CatalogDemoLesson {
  id: string;
  unitTitle: string;
  title: string;
  slidesJson: string;
}

interface CatalogCourseItem {
  id: string;
  title: string;
  description?: string | null;
  thumbnailUrl?: string | null;
  levelName?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  teacherId: string;
  teacherName: string;
  totalSessions: number;
  lessonCount: number;
  totalSlotCount?: number;
  availableSlotCount: number;
  enrolledCount?: number;
  enrolled: boolean;
  lessonOutline: CatalogLessonOutline[];
  demoLessons?: CatalogDemoLesson[];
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

type Page = 'dashboard' | 'schedule' | 'buy_courses' | 'courses' | 'classroom' | 'ai_solver' | 'ai_speaking' | 'settings' | 'support' | 'records';

const navItems: { id: Page; label: string; icon: IconName }[] = [
  { id: 'dashboard', label: 'Trang tổng quan', icon: 'grid' },
  { id: 'courses', label: 'Khóa học của tôi', icon: 'book' },
  { id: 'schedule', label: 'Chọn lịch học', icon: 'calendar' },
  { id: 'buy_courses', label: 'Mua thêm khóa học', icon: 'plus' },
  { id: 'classroom', label: 'Phòng học 1:1', icon: 'video' },
  { id: 'ai_solver', label: 'AI Giải bài tập', icon: 'book' },
  { id: 'ai_speaking', label: 'Luyện nói AI', icon: 'video' },
  { id: 'settings', label: 'Cài đặt tài khoản', icon: 'settings' },
  { id: 'support', label: 'Yêu cầu hỗ trợ', icon: 'support' },
  { id: 'records', label: 'Thông báo & tiến độ', icon: 'bell' },
];

const pageTitles: Record<Page, string> = {
  dashboard: 'Trang tổng quan',
  schedule: 'Chọn lịch học',
  buy_courses: 'Mua thêm khóa học',
  courses: 'Khóa học của tôi',
  classroom: 'Phòng học 1:1',
  ai_solver: 'AI Quét & Giải bài tập',
  ai_speaking: 'Luyện nói AI',
  settings: 'Cài đặt tài khoản',
  support: 'Yêu cầu hỗ trợ',
  records: 'Thông báo & tiến độ',
};

function Button({ children, variant = 'primary', className = '', onClick }: { children: ReactNode; variant?: 'primary' | 'outline' | 'danger'; className?: string; onClick?: () => void }) {
  const styles = variant === 'primary' ? 'bg-[#036F65] text-white hover:bg-[#025A52]' : variant === 'danger' ? 'bg-[#EF4444] text-white hover:bg-red-600' : 'border border-[#E8E2D9] bg-white text-[#334155] hover:bg-slate-50';
  return <button onClick={onClick} className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-[13px] font-semibold transition-colors ${styles} ${className}`}>{children}</button>;
}

function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-2xl border border-[#ECE8E0] bg-white shadow-[0_2px_10px_rgba(20,20,20,0.03)] ${className}`}
    >
      {children}
    </div>
  );
}

function Sidebar({ page, setPage, onLogout }: { page: Page; setPage: (page: Page) => void; onLogout?: () => void }) {
  return <aside className="fixed bottom-3 left-3 top-3 z-20 flex w-[236px] flex-col rounded-3xl border border-[#ECE8E0] bg-white px-4 py-6 shadow-[0_4px_16px_rgba(20,20,20,0.03)]">
    <div className="mb-8 px-2">
      <EduConnectLogo subtitle="Học viên" />
    </div>
    <nav className="flex-1 space-y-1.5 overflow-y-auto pr-1">
      <button
        onClick={() => setPage('dashboard')}
        className={`flex h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-[13px] font-semibold transition-colors ${page === 'dashboard' ? 'bg-[#FFE59A] text-[#111111]' : 'text-[#64748B] hover:bg-[#F8F6F2] hover:text-[#111111]'}`}
      >
        <Icon name="grid" size={18} />
        <span>Trang tổng quan</span>
        {page === 'dashboard' && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#036F65]" />}
      </button>

      <SidebarNavGroup
        icon={<Icon name="book" size={18} />}
        label="Học tập & Lớp học"
        active={page === 'courses' || page === 'schedule' || page === 'buy_courses' || page === 'classroom' || page === 'ai_solver' || page === 'ai_speaking'}
        defaultOpen
      >
        <SidebarSubItem label="Khóa học của tôi" active={page === 'courses'} onClick={() => setPage('courses')} />
        <SidebarSubItem label="Chọn lịch học" active={page === 'schedule'} onClick={() => setPage('schedule')} />
        <SidebarSubItem label="Mua thêm khóa học" active={page === 'buy_courses'} onClick={() => setPage('buy_courses')} />
        <SidebarSubItem label="Phòng học 1:1" active={page === 'classroom'} onClick={() => setPage('classroom')} />
        <SidebarSubItem label="AI Giải bài tập" active={page === 'ai_solver'} onClick={() => setPage('ai_solver')} />
        <SidebarSubItem label="Luyện nói AI" active={page === 'ai_speaking'} onClick={() => setPage('ai_speaking')} />
      </SidebarNavGroup>

      <SidebarNavGroup
        icon={<Icon name="bell" size={18} />}
        label="Theo dõi & Hỗ trợ"
        active={page === 'records' || page === 'support'}
        defaultOpen
      >
        <SidebarSubItem label="Thông báo & Tiến độ" active={page === 'records'} onClick={() => setPage('records')} />
        <SidebarSubItem label="Yêu cầu hỗ trợ" active={page === 'support'} onClick={() => setPage('support')} />
      </SidebarNavGroup>

      <button
        onClick={() => setPage('settings')}
        className={`flex h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-[13px] font-semibold transition-colors ${page === 'settings' ? 'bg-[#FFE59A] text-[#111111]' : 'text-[#64748B] hover:bg-[#F8F6F2] hover:text-[#111111]'}`}
      >
        <Icon name="settings" size={18} />
        <span>Cài đặt tài khoản</span>
        {page === 'settings' && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#036F65]" />}
      </button>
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
  canGoBack,
  notifications = [],
  onMarkAllRead,
}: {
  title: string;
  onBack: () => void;
  canGoBack: boolean;
  notifications?: StudentNotificationItem[];
  onMarkAllRead?: () => void;
}) {
  const { user } = useAuth();
  const [notifOpen, setNotifOpen] = useState(false);
  const unreadCount = notifications.filter(n => !n.read).length;

  return <div className="fixed left-[252px] right-0 top-0 z-10 bg-[#FAF8F5] px-4 pt-3"><header className="flex h-[76px] items-center justify-between rounded-2xl border border-[#ECE8E0] bg-white/95 px-7 shadow-[0_2px_10px_rgba(20,20,20,0.03)] backdrop-blur-xl">
    <div className="flex min-w-0 items-center gap-3.5">
      <BackButton onClick={onBack} disabled={!canGoBack} />
      <div className="min-w-0">
        <h1 className="truncate text-[19px] font-bold tracking-tight text-[#1E293B]">{title}</h1>
        <div className="flex items-center gap-1.5 truncate text-[12px] text-[#64748B]">
          <span>Dashboard</span>
          <span>&rsaquo;</span>
          <span className="truncate font-medium text-[#111111]">{title}</span>
        </div>
      </div>
    </div>
    <div className="relative flex items-center gap-5">
      <button
        type="button"
        onClick={() => setNotifOpen(v => !v)}
        className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#E8E3DA] text-[#64748B] hover:bg-slate-50"
        aria-label={`Thông báo (${unreadCount} chưa đọc)`}
      >
        <Icon name="bell" size={20} />
        <span className={`absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white px-1 text-[10px] font-bold text-white ${unreadCount > 0 ? 'bg-red-500' : 'bg-[#036F65]'}`}>
          {unreadCount}
        </span>
      </button>
      {notifOpen && (
        <div className="absolute right-0 top-14 z-40 w-96 max-w-[calc(100vw-32px)] overflow-hidden rounded-2xl border border-[#E8E3DA] bg-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-[#E8E3DA] bg-[#F8F6F2] px-4 py-3">
            <span className="text-xs font-bold text-[#1E293B]">
              Nhắc lịch học &amp; Thông báo ({notifications.length})
            </span>
            {unreadCount > 0 && onMarkAllRead && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="text-[11px] font-semibold text-[#111111] hover:underline"
              >
                Đánh dấu đã đọc
              </button>
            )}
          </div>
          <div className="max-h-80 divide-y divide-[#F3EFE9] overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="p-6 text-center text-xs text-[#64748B]">
                Chưa có nhắc nhở lịch học nào. Hệ thống sẽ tự động gửi nhắc nhở 15 phút trước giờ vào học.
              </p>
            ) : (
              notifications.map(n => (
                <div key={n.id} className={`p-4 text-xs ${n.read ? 'bg-white' : 'bg-[#EAF2FC]/60'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#111111]">{n.title}</span>
                    {!n.read && <span className="h-2 w-2 rounded-full bg-[#036F65]" />}
                  </div>
                  <p className="mt-1 whitespace-pre-line leading-5 text-[#334155]">{n.message}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
      <div className="h-8 w-px bg-[#E8E3DA]" />
      <button className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-[#DCE5EE] bg-[#EAF2FC] text-[13px] font-bold text-[#111111]">
          {user?.avatarUrl ? (
            <img src={user.avatarUrl} alt={user.fullName || 'Avatar'} className="h-full w-full object-cover" />
          ) : (
            (user?.fullName || 'H').charAt(0).toUpperCase()
          )}
        </span>
        <span className="text-left"><span className="block text-[13px] font-semibold text-[#1E293B]">{user?.fullName || 'Học viên'}</span><span className="block text-[11px] text-[#94A3B8]">{user?.email || 'Học viên'}</span></span>
        <Icon name="chevron" size={15} className="rotate-90 text-[#94A3B8]" />
      </button>
    </div>
  </header></div>;
}

function normalizeDayKey(day: string): string {
  const key = day.trim().toLowerCase();
  const map: Record<string, string> = {
    'thứ 2': 'Thứ Hai',
    'thứ hai': 'Thứ Hai',
    monday: 'Thứ Hai',
    'thứ 3': 'Thứ Ba',
    'thứ ba': 'Thứ Ba',
    tuesday: 'Thứ Ba',
    'thứ 4': 'Thứ Tư',
    'thứ tư': 'Thứ Tư',
    wednesday: 'Thứ Tư',
    'thứ 5': 'Thứ Năm',
    'thứ năm': 'Thứ Năm',
    thursday: 'Thứ Năm',
    'thứ 6': 'Thứ Sáu',
    'thứ sáu': 'Thứ Sáu',
    friday: 'Thứ Sáu',
    'thứ 7': 'Thứ Bảy',
    'thứ bảy': 'Thứ Bảy',
    saturday: 'Thứ Bảy',
    'chủ nhật': 'Chủ nhật',
    cn: 'Chủ nhật',
    sunday: 'Chủ nhật',
  };
  return map[key] || day;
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
  classSessions: ClassroomSession[] = [],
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

  const enrolledCourseIdSet = new Set(enrolledCourses.map(c => c.id));
  const actualAttendedCount = classSessions.filter(
    s =>
      (enrolledCourseIdSet.size === 0 || enrolledCourseIdSet.has(s.courseId)) &&
      (s.status === 'COMPLETED' || Boolean(s.callEndedAt) || Boolean(s.callStartedAt)),
  ).length;
  completed = Math.min(total, Math.max(completed, actualAttendedCount));
  const scheduled = Math.max(0, total - completed);
  return { total, completed, scheduled, unscheduled: 0 };
}

function Dashboard({
  studentName,
  setPage,
  onEnterClassroom,
  onEnterSession,
  mySlots,
  upcomingSessions = [],
  allSessions = [],
  enrolledCourses,
  onSendLeaveRequest,
}: {
  studentName: string;
  setPage: (page: Page) => void;
  onEnterClassroom: (slot: StudentScheduleSlot) => void;
  onEnterSession: (session: ClassroomSession) => void;
  mySlots: StudentScheduleSlot[];
  upcomingSessions?: ClassroomSession[];
  allSessions?: ClassroomSession[];
  enrolledCourses: StudentCourseItem[];
  onSendLeaveRequest: (
    slotIds: string[],
    reason: string,
    summary: string,
    items?: { slotId: string; date: string }[],
  ) => void;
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
  const nextRoomSession = upcomingSessions[0] ?? null;
  const canJoinNow = Boolean(nextRoomSession && isWithinClassroomWindow(nextRoomSession));
  const heroTitle = nextRoomSession?.courseTitle || nextClass?.courseTitle || 'Bạn chưa có lịch học được duyệt';
  const heroTeacher = nextRoomSession?.teacherName || nextClass?.teacherName || 'Chưa có';
  const heroDateText = nextRoomSession
    ? `${JS_DAY_TO_VN[new Date(`${nextRoomSession.sessionDate}T00:00:00+07:00`).getDay()]} (${nextRoomSession.sessionDate.split('-').reverse().join('/')})`
    : nextSession
      ? `${normalizeDayKey(nextClass?.dayOfWeek || '')} (${formatDateVi(nextSession.date)})`
      : 'Chưa có ngày học';
  const heroTimeText = nextRoomSession
    ? `${nextRoomSession.startTime.slice(0, 5)} – ${nextRoomSession.endTime.slice(0, 5)}`
    : nextClass
      ? `${nextClass.startTime.slice(0, 5)} – ${nextClass.endTime.slice(0, 5)}`
      : 'Chưa có khung giờ';
  const sessionStats = computeSessionStats(mySlots, enrolledCourses, now, allSessions);
  const heroCourse = enrolledCourses.find(
    c => (nextRoomSession?.courseId && c.id === nextRoomSession.courseId) || c.title === heroTitle,
  ) || enrolledCourses[0];
  const heroCourseSessions = heroCourse
    ? [...allSessions]
      .filter(s => s.courseId === heroCourse.id && s.status !== 'CANCELLED')
      .sort((a, b) => `${a.sessionDate} ${a.startTime}`.localeCompare(`${b.sessionDate} ${b.startTime}`))
    : [];
  const heroSessionIdx = nextRoomSession
    ? heroCourseSessions.findIndex(s => s.id === nextRoomSession.id)
    : -1;
  const heroTotalSessions = heroCourse?.totalSessions || sessionStats.total;
  const heroSessionNumber = heroSessionIdx >= 0
    ? heroSessionIdx + 1
    : (nextRoomSession || nextClass)
      ? Math.min(Math.max(1, sessionStats.completed + 1), Math.max(1, heroTotalSessions || 1))
      : 0;
  const heroLesson = heroCourse?.lessons.find(l => l.id === nextRoomSession?.lessonId)
    || (heroSessionNumber > 0 ? heroCourse?.lessons[heroSessionNumber - 1] : undefined);
  const heroLessonIndex = heroLesson && heroCourse
    ? heroCourse.lessons.findIndex(l => l.id === heroLesson.id)
    : heroSessionNumber > 0 ? heroSessionNumber - 1 : -1;
  const rawLessonTitle = nextRoomSession?.lessonTitle || heroLesson?.title || '';
  const heroLessonLabel = rawLessonTitle
    ? (/^(?:lesson|bài)\s*\d+/i.test(rawLessonTitle)
      ? rawLessonTitle
      : heroLessonIndex >= 0
        ? `Lesson ${heroLessonIndex + 1}: ${rawLessonTitle}`
        : rawLessonTitle)
    : heroSessionNumber > 0
      ? `Lesson ${heroSessionNumber}`
      : '';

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

  const [showFocusAiTest, setShowFocusAiTest] = useState(false);

  const teacherInitials = heroTeacher
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map(w => w[0]?.toUpperCase() || '')
    .join('') || 'GV';

  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-[22px] font-bold text-[#1E293B]">
        Xin chào, <span className="text-[#111111]">{studentName}</span>
      </h1>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setPage('ai_solver')}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-[#111111]/25 bg-white px-4 text-[12.5px] font-bold text-[#111111] transition hover:bg-[#EAF2FC]"
        >
          AI Quét &amp; Giải bài tập
        </button>
        <button
          type="button"
          onClick={() => setShowFocusAiTest(true)}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-[#111111]/25 bg-[#EAF2FC] px-4 text-[12.5px] font-bold text-[#111111] transition hover:bg-[#036F65] hover:text-white"
        >
          Test AI Tập trung (Camera)
        </button>
      </div>
    </div>
    {showFocusAiTest && <FocusAiPreviewModal onClose={() => setShowFocusAiTest(false)} />}

    <div className="grid grid-cols-[minmax(0,1.55fr)_330px] gap-5 max-xl:grid-cols-1">
      <div className="space-y-5">
        <section className="relative overflow-hidden rounded-2xl bg-[#036F65] p-6 text-white">
          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full bg-[#FFE59A] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#111111]">
                  <span className={`h-2 w-2 rounded-full ${canJoinNow ? 'animate-ping bg-emerald-600' : 'bg-[#036F65]'}`} />
                  {canJoinNow ? 'Đang đến giờ học 1:1' : 'Lớp học sắp diễn ra'}
                </span>
                {heroSessionNumber > 0 && (
                  <span className="inline-flex items-center rounded-full bg-white/15 px-3 py-1.5 text-[11.5px] font-bold text-[#FFE59A]">
                    Buổi {heroSessionNumber}{heroTotalSessions > 0 ? `/${heroTotalSessions}` : ''}
                  </span>
                )}
                {heroLessonLabel && (
                  <span className="inline-flex max-w-full items-center truncate rounded-full bg-[#B7E1D1] px-3 py-1.5 text-[11.5px] font-semibold text-[#111111]">
                    📖 {heroLessonLabel}
                  </span>
                )}
              </div>

              <h2 className="mt-4 text-2xl sm:text-[28px] font-extrabold leading-tight text-white">
                {heroTitle}
              </h2>

              <div className="mt-4 flex items-center gap-3.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FFB5C1] text-xs font-bold text-[#111111]">
                  {teacherInitials}
                </span>
                <div className="leading-tight">
                  <span className="block text-[11.5px] font-medium text-white/80">Giáo viên phụ trách</span>
                  <span className="mt-0.5 block text-[15px] font-bold text-white">{heroTeacher}</span>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                {nextRoomSession ? (
                  canJoinNow ? (
                    <button
                      type="button"
                      onClick={() => onEnterSession(nextRoomSession)}
                      className="inline-flex items-center gap-2 rounded-full bg-[#FFE59A] px-6 py-2.5 text-[13px] font-extrabold text-[#111111] transition hover:bg-[#FFD966]"
                    >
                      🎥 Vào học ngay <Icon name="arrow" size={16} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPage('classroom')}
                      title={`Phòng học mở trước giờ bắt đầu 15 phút (${heroTimeText})`}
                      className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[13px] font-bold text-[#111111] transition hover:bg-[#F3EFE9]"
                    >
                      🔒 Chưa đến giờ vào lớp
                    </button>
                  )
                ) : nextClass ? (
                  <button
                    type="button"
                    onClick={() => onEnterClassroom(nextClass)}
                    className="inline-flex items-center gap-2 rounded-full bg-[#FFE59A] px-5 py-2.5 text-[13px] font-bold text-[#111111] transition hover:bg-[#FFD966]"
                  >
                    Xem phòng học <Icon name="arrow" size={16} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPage('schedule')}
                    className="inline-flex items-center gap-2 rounded-full bg-[#FFE59A] px-5 py-2.5 text-[13px] font-bold text-[#111111] transition hover:bg-[#FFD966]"
                  >
                    📅 Chọn lịch học ngay
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setPage('classroom')}
                  className="rounded-full bg-white px-5 py-2.5 text-[13px] font-bold text-[#111111] transition hover:bg-[#F3EFE9]"
                >
                  Phòng học 1:1
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-black/20 p-5 text-white">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-white/80">
                    {canJoinNow ? 'Đang diễn ra' : 'Buổi học tiếp theo'}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${canJoinNow ? 'bg-[#B7E1D1] text-[#111111]' : 'bg-[#FFB5C1] text-[#111111]'
                      }`}
                  >
                    {canJoinNow ? 'Đang mở phòng' : 'Sắp diễn ra'}
                  </span>
                </div>

                <div className="mt-3.5 flex items-center gap-2.5">
                  <svg viewBox="0 0 24 24" className="h-7 w-7 shrink-0 text-[#FFE59A]" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 7v5l3 2" />
                  </svg>
                  <span className="text-2xl sm:text-[28px] font-extrabold leading-none tracking-tight text-white">
                    {heroTimeText}
                  </span>
                </div>

                <div className="mt-3 flex items-center gap-2 text-sm font-bold text-[#FFE59A]">
                  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-[#FFE59A]" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <path d="M16 2v4M8 2v4M3 10h18" />
                  </svg>
                  <span>{heroDateText}</span>
                </div>

                <p className="mt-3 text-[11.5px] text-white/80">
                  ⓘ Phòng học mở trước giờ bắt đầu 15 phút
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Session Stats Card ("BUỔI HỌC 1-1") */}
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[12px] font-bold uppercase tracking-wider text-[#64748B]">Buổi học 1-1</span>
            {enrolledCourses[0] && (
              <span className="rounded-full bg-[#FFE59A] px-2.5 py-0.5 text-[11px] font-semibold text-[#111111]">
                {enrolledCourses[0].title}
              </span>
            )}
          </div>
          <div className="grid grid-cols-4 gap-3 max-sm:grid-cols-2">
            <div className="rounded-xl border border-[#111111]/70 bg-[#FFE59A] p-4 text-center">
              <div className="text-[26px] font-bold text-[#111111]">{sessionStats.total}</div>
              <div className="mt-1 text-[11px] font-semibold text-[#111111]">Tổng số buổi</div>
            </div>
            <div className="rounded-xl border border-[#111111]/70 bg-[#A9D3FF] p-4 text-center">
              <div className="text-[26px] font-bold text-[#111111]">{sessionStats.completed}</div>
              <div className="mt-1 text-[11px] font-semibold text-[#111111]">Buổi đã hoàn thành</div>
            </div>
            <div className="rounded-xl border border-[#111111]/70 bg-[#B7E1D1] p-4 text-center">
              <div className="text-[26px] font-bold text-[#111111]">{sessionStats.scheduled}</div>
              <div className="mt-1 text-[11px] font-semibold text-[#111111]">Buổi đã lên lịch</div>
            </div>
            <div className="rounded-xl border border-[#111111]/70 bg-[#FFB5C1] p-4 text-center">
              <div className="text-[26px] font-bold text-[#111111]">{sessionStats.unscheduled}</div>
              <div className="mt-1 text-[11px] font-semibold text-[#111111]">Buổi chưa lên lịch</div>
            </div>
          </div>
        </Card>

        {/* Todo Exercises from Enrolled Course */}
        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-[15px] font-bold text-[#111111]">
              Danh sách bài tập cần làm ({enrolledExercises.length})
            </h3>
            <button onClick={() => setPage('courses')} className="text-[12px] font-semibold text-[#111111] hover:underline">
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
                <div key={item.lessonId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8E3DA] bg-[#F8F6F2] px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EAF2FC] text-[#111111]">
                      <Icon name="book" size={16} />
                    </span>
                    <div>
                      <p className="text-[13px] font-semibold text-[#1E293B]">{item.lessonTitle}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex rounded-full bg-[#EAF2FC] px-2 py-0.5 text-[10.5px] font-bold text-[#111111]">
                          {item.courseTitle}
                        </span>
                        <span className="inline-flex rounded-full bg-[#FDF3E7] px-2 py-0.5 text-[10.5px] font-bold text-[#8A4B08]">
                          {item.unitTitle}
                        </span>
                      </div>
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
                  className={`flex h-9 flex-col items-center justify-center rounded-lg text-[12px] ${selectedDay === d ? 'bg-[#036F65] font-bold text-white' : 'text-[#334155] hover:bg-teal-50'
                    }`}
                >
                  <span>{d}</span>
                  {hasClass && <span className={`mt-0.5 h-1 w-1 rounded-full ${selectedDay === d ? 'bg-white' : 'bg-[#036F65]'}`} />}
                </button>
              );
            })}
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex items-center gap-2 text-[13px] font-bold text-[#1E293B]">
            <Icon name="clock" size={17} className="text-[#111111]" />
            Lịch học ngày {formatDateVi(selectedDateObj)}
          </div>
          {daySlots.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D7E0EA] bg-[#F8F6F2] py-5 text-center text-[12px] text-[#94A3B8]">
              Chưa có lịch học ngày này
            </div>
          ) : (
            <div className="space-y-2">
              {daySlots.map(s => {
                const yyyy = selectedDateObj.getFullYear();
                const mm = String(selectedDateObj.getMonth() + 1).padStart(2, '0');
                const dd = String(selectedDateObj.getDate()).padStart(2, '0');
                const selectedIso = `${yyyy}-${mm}-${dd}`;
                const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
                const [eh, em] = s.endTime.split(':').map(Number);
                const endMin = (eh || 0) * 60 + (em || 0);
                const nowMin = now.getHours() * 60 + now.getMinutes();
                const matchedSess = allSessions.find(sess => sess.slotId === s.id && sess.sessionDate === selectedIso);
                const isDoneDay =
                  s.status === 'COMPLETED' ||
                  Boolean(matchedSess?.callEndedAt || matchedSess?.callStartedAt || matchedSess?.status === 'COMPLETED') ||
                  selectedDateObj < todayMidnight ||
                  (selectedDateObj.getTime() === todayMidnight.getTime() && nowMin >= endMin);

                return (
                  <div key={s.id} className="rounded-lg border border-[#E8E3DA] bg-[#F8F6F2] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex rounded-full bg-[#FDF3E7] px-2.5 py-0.5 text-[11.5px] font-bold text-[#8A4B08]">
                        {s.startTime.slice(0, 5)} – {s.endTime.slice(0, 5)}
                      </span>
                      {isDoneDay && (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          Đã học
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[13px] font-semibold text-[#1E293B]">{s.courseTitle}</p>
                    <p className="text-[11px] text-[#64748B]">GV: {s.teacherName}</p>
                  </div>
                );
              })}
            </div>
          )}
          <div className="mt-4">
            <button
              type="button"
              onClick={() => setLeaveModalOpen(true)}
              className="w-full rounded-lg border border-[#E8E3DA] bg-[#F3EFE9] py-2.5 text-[13px] font-semibold text-[#111111] transition hover:bg-[#E8E3DA]"
            >
              Xin nghỉ
            </button>
          </div>
        </Card>
      </div>
    </div>

    {/* Leave Request Modal ("Tạo yêu cầu xin nghỉ") */}
    {leaveModalOpen && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141414]/50 p-4">
        <div className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-[#E8E3DA] px-6 py-4">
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
              const sessionItems = matchedSessions.map(item => {
                const [dd, mm, yyyy] = item.dateStr.split('/');
                return { slotId: item.slot.id, date: `${yyyy}-${mm}-${dd}` };
              });
              const dateLabels = Array.from(new Set(matchedSessions.map(item => item.dateStr))).join(', ');
              const cleanReason = leaveReason.trim();
              const sessionNames = Array.from(
                new Set(matchedSessions.map(item => `${item.slot.courseTitle} (${item.slot.startTime} - ${item.slot.endTime})`)),
              ).join(', ');
              onSendLeaveRequest(
                fallbackSlotIds,
                cleanReason,
                `Bạn đã gửi phiếu xin nghỉ${dateLabels ? ` ngày ${dateLabels}` : ''}${sessionNames ? ` · ${sessionNames}` : ''} (Chờ Admin duyệt).`,
                sessionItems,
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
                  className="h-10 w-full rounded-lg border border-[#CBD5E1] px-3 text-xs outline-none focus:border-[#18181B]"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-[#334155]">Ngày kết thúc</span>
                <input
                  type="date"
                  value={leaveEnd}
                  min={leaveStart || undefined}
                  onChange={e => setLeaveEnd(e.target.value)}
                  className="h-10 w-full rounded-lg border border-[#CBD5E1] px-3 text-xs outline-none focus:border-[#18181B]"
                />
              </label>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#E8E3DA]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E8E3DA] bg-[#F8F6F2] text-[#475569]">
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
                      <tr key={item.key} className="border-b border-[#F3EFE9]">
                        <td className="px-3 py-2">
                          <input
                            type="checkbox"
                            checked={selectedLeaveDates.includes(item.key)}
                            onChange={e =>
                              setSelectedLeaveDates(prev =>
                                e.target.checked ? [...prev, item.key] : prev.filter(k => k !== item.key),
                              )
                            }
                            className="accent-[#141414]"
                          />
                        </td>
                        <td className="px-3 py-2 font-medium">{item.dateStr}</td>
                        <td className="px-3 py-2">{item.slot.startTime} - {item.slot.endTime}</td>
                        <td className="px-3 py-2">1:1</td>
                        <td className="px-3 py-2 font-medium">{item.slot.courseTitle}</td>
                        <td className="px-3 py-2">{item.slot.teacherName}</td>
                        <td className="px-3 py-2 text-[#111111]">Đã lên lịch</td>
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
                className="w-full rounded-lg border border-[#CBD5E1] p-3 text-xs outline-none focus:border-[#18181B]"
              />
            </label>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setLeaveModalOpen(false)}
                className="rounded-lg border border-[#E8E3DA] bg-[#F8F6F2] px-4 py-2 text-xs font-semibold text-[#475569] hover:bg-slate-100"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#036F65] px-5 py-2 text-xs font-semibold text-white hover:bg-[#025A52]"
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

function formatDayVi(day: string) {
  const map: Record<string, string> = {
    MONDAY: 'Thứ 2',
    TUESDAY: 'Thứ 3',
    WEDNESDAY: 'Thứ 4',
    THURSDAY: 'Thứ 5',
    FRIDAY: 'Thứ 6',
    SATURDAY: 'Thứ 7',
    SUNDAY: 'Chủ nhật',
  };
  return map[day.toUpperCase()] || day;
}

function groupSlotsByCourse(slots: StudentScheduleSlot[]) {
  return Array.from(
    slots.reduce((map, slot) => {
      const existing = map.get(slot.courseId);
      if (existing) existing.slots.push(slot);
      else {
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
}

function hasScheduleConflict(slotsToCheck: StudentScheduleSlot[], mySlots: StudentScheduleSlot[]) {
  return slotsToCheck.some(s =>
    mySlots.some(m => {
      if (formatDayVi(m.dayOfWeek) !== formatDayVi(s.dayOfWeek)) return false;
      const mStart = m.startTime.slice(0, 5);
      const mEnd = m.endTime.slice(0, 5);
      const sStart = s.startTime.slice(0, 5);
      const sEnd = s.endTime.slice(0, 5);
      return sStart < mEnd && mStart < sEnd;
    }),
  );
}

function Schedule({
  availableSlots,
  mySlots,
  pendingSlots,
  enrolledCourseIds,
  onBookCourse,
  onCancel,
  onGoToBuyCourses,
  busy,
}: {
  availableSlots: StudentScheduleSlot[];
  mySlots: StudentScheduleSlot[];
  pendingSlots: StudentScheduleSlot[];
  enrolledCourseIds: string[];
  onBookCourse: (courseTitle: string, slotIds: string[], paymentRef?: string, paymentAmount?: number) => Promise<void>;
  onCancel: (courseId: string, courseTitle: string) => Promise<void>;
  onGoToBuyCourses: () => void;
  busy: boolean;
}) {
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const ownedSet = new Set(enrolledCourseIds);
  const ownedAvailableSlots = availableSlots.filter(s => ownedSet.has(s.courseId));
  const groupedOwnedCourses = groupSlotsByCourse(ownedAvailableSlots);
  const selectedGroup = groupedOwnedCourses.find(g => g.courseId === selectedCourseId) || null;

  return (
    <div className="w-full space-y-5">
      <Card className="overflow-hidden border-[#E8E2D9]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E2D9] bg-[#F8F6F2] px-5 py-3.5">
          <div className="flex items-center gap-2 text-[14px] font-bold text-[#1E293B]">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF2FC] text-[#111111]">
              <Icon name="calendar" size={16} />
            </span>
            <span>Thời khóa biểu tuần của bạn</span>
            <span className="rounded-full bg-[#036F65] px-2.5 py-0.5 text-[11px] font-bold text-white">{mySlots.length}</span>
          </div>
          <span className="text-[11.5px] text-[#64748B]">Các buổi học cố định đã được duyệt sẽ hiển thị tại đây</span>
        </div>
        <WeeklyCalendarGrid
          slots={mySlots}
          renderFooter={(s) => (
            s.status === 'BOOKED' ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => onCancel(s.courseId, s.courseTitle)}
                className="w-full rounded-full border border-red-200 bg-white py-1 text-[11px] font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
              >
                Hủy khóa học
              </button>
            ) : null
          )}
        />
      </Card>

      {pendingSlots.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                <h3 className="text-[14px] font-bold text-amber-900">
                  Đang chờ Admin duyệt ({pendingSlots[0].courseTitle})
                </h3>
              </div>
              <p className="mt-1 text-[12px] text-amber-800">
                Lịch đã đăng ký: {pendingSlots.map(p => `${formatDayVi(p.dayOfWeek)} (${p.startTime} - ${p.endTime})`).join(' & ')}. Khi Admin duyệt xong, lịch sẽ hiển thị trên thời khóa biểu tuần của bạn.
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

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E3DA] px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-[15px] font-bold text-[#1E293B]">Chọn khung giờ cho khóa học của bạn</h3>
              <span className="rounded-full bg-[#EAF2FC] px-2.5 py-0.5 text-xs font-bold text-[#111111]">
                {groupedOwnedCourses.length} khóa khả dụng
              </span>
            </div>
            <p className="mt-0.5 text-[11.5px] text-[#64748B]">
              Chỉ hiển thị các khóa học bạn đã sở hữu còn khung giờ trống để xếp lịch (không phát sinh thanh toán).
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToBuyCourses}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#111111]/35 bg-[#EAF2FC]/60 px-4 py-1.5 text-[12px] font-bold text-[#111111] transition hover:bg-[#EAF2FC]"
          >
            <Icon name="plus" size={14} /> Mua thêm khóa học mới
          </button>
        </div>

        <div className="p-5">
          {groupedOwnedCourses.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8F6F2] px-6 py-8 text-center">
              <p className="text-[13.5px] font-semibold text-[#334155]">
                Các khóa học bạn đã mua đều đã được xếp lịch cố định.
              </p>
              <p className="mt-1 text-[12px] text-[#64748B]">
                Bạn có thể vào Phòng học 1:1 khi đến giờ, hoặc khám phá thêm khóa học mới ở mục Mua thêm khóa học.
              </p>
              <button
                type="button"
                onClick={onGoToBuyCourses}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#036F65] px-4 py-2 text-[12.5px] font-bold text-white transition hover:bg-[#025A52]"
              >
                Đi tới Mua thêm khóa học <Icon name="arrow" size={14} />
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {groupedOwnedCourses.map(group => {
                const selected = selectedCourseId === group.courseId;
                const conflict = hasScheduleConflict(group.slots, mySlots);
                return (
                  <label
                    key={group.courseId}
                    className={`flex cursor-pointer flex-col justify-between rounded-2xl border p-4 transition ${selected
                      ? 'border-[#111111] bg-[#EAF2FC]/45 ring-2 ring-[#111111]/20'
                      : 'border-[#E8E3DA] bg-white hover:border-[#111111]/50 hover:shadow-xs'
                      }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-2.5">
                          <input
                            type="radio"
                            name="owned-course-schedule"
                            checked={selected}
                            onChange={() => setSelectedCourseId(group.courseId)}
                            className="mt-1 h-4 w-4 shrink-0 accent-[#141414]"
                          />
                          <div className="min-w-0">
                            <p className="line-clamp-2 text-[14px] font-bold leading-snug text-[#1E293B]">
                              {group.courseTitle}
                            </p>
                            <p className="mt-0.5 text-[12px] text-[#64748B]">GV: {group.teacherName}</p>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#334155]">
                          {formatClassCode(group.courseId, group.slots[0]?.classCode)}
                        </span>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2 pl-6">
                        {group.slots.map(slot => (
                          <span
                            key={slot.id}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF3E7] px-3 py-1 text-[11.5px] font-semibold text-[#8A4B08]"
                          >
                            <Icon name="clock" size={12} className="shrink-0 text-[#C26D1F]" />
                            <span>{formatDayVi(slot.dayOfWeek)}</span>
                            <span>· {slot.startTime.slice(0, 5)}–{slot.endTime.slice(0, 5)}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[#EDF1F5] pt-2.5 pl-6">
                      <span className="rounded-full bg-[#EAF2FC] px-2.5 py-0.5 text-[11px] font-semibold text-[#111111]">
                        {group.slots.length} buổi / tuần
                      </span>
                      {conflict ? (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10.5px] font-semibold text-amber-800">
                          Trùng lịch hiện tại
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold text-emerald-700">Đã sở hữu</span>
                      )}
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        {groupedOwnedCourses.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8E3DA] bg-[#FAFDFC] px-6 py-3.5">
            <div className="text-[12.5px] text-[#475569]">
              {selectedGroup ? (
                <span>
                  Đã chọn lịch cho: <strong className="text-[#1E293B]">{selectedGroup.courseTitle}</strong>
                </span>
              ) : (
                <span>Chọn 1 khung giờ ở trên để xác nhận lịch học cố định.</span>
              )}
            </div>
            <button
              type="button"
              disabled={!selectedCourseId || busy}
              onClick={() => {
                if (!selectedGroup) return;
                void onBookCourse(selectedGroup.courseTitle, selectedGroup.slots.map(s => s.id));
              }}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#036F65] px-5 text-[13px] font-semibold text-white transition hover:bg-[#025A52] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? 'Đang lưu lịch...' : 'Xác nhận chọn lịch học'} <Icon name="arrow" size={15} />
            </button>
          </div>
        )}
      </Card>

      {demoCourseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-5xl">
            <EduConnectDemoVideoPlayer
              courseTitle={demoCourseModal.courseTitle}
              levelName={demoCourseModal.levelName}
              teacherName={demoCourseModal.teacherName}
              onClose={() => setDemoCourseModal(null)}
              onConsult={() => {
                const target = demoCourseModal;
                setDemoCourseModal(null);
                setSelectedCourseId(target.courseId);
                void handleStripePayment(target.courseTitle, target.slotIds, target.courseId);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function BuyCourses({
  studentName,
  availableSlots,
  mySlots,
  enrolledCourseIds,
  initialCourseFilter = '',
  onBookCourse,
  busy,
}: {
  studentName: string;
  availableSlots: StudentScheduleSlot[];
  mySlots: StudentScheduleSlot[];
  enrolledCourseIds: string[];
  initialCourseFilter?: string;
  onBookCourse: (courseTitle: string, slotIds: string[], paymentRef?: string, paymentAmount?: number) => Promise<void>;
  busy: boolean;
}) {
  const { user } = useAuth();
  const [courseFilter, setCourseFilter] = useState(initialCourseFilter);
  useEffect(() => {
    if (initialCourseFilter) setCourseFilter(initialCourseFilter);
  }, [initialCourseFilter]);
  const [teacherFilter, setTeacherFilter] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [creatingStripe, setCreatingStripe] = useState(false);
  const [stripeError, setStripeError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [demoCourseModal, setDemoCourseModal] = useState<{
    courseId: string;
    courseTitle: string;
    levelName: string;
    teacherName: string;
    slotIds: string[];
  } | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get('stripe_session_id');
    const cancelled = params.get('stripe_cancel');
    if (sessionId) {
      window.history.replaceState({}, '', window.location.pathname);
      const rawPending = localStorage.getItem('educonnect_pending_stripe_booking');
      localStorage.removeItem('educonnect_pending_stripe_booking');
      if (!rawPending) return;
      try {
        const pending = JSON.parse(rawPending) as { courseTitle: string; slotIds: string[]; amount: number };
        setCreatingStripe(true);
        apiRequest<{ paid: boolean; message?: string }>('/public/stripe/verify', {
          method: 'POST',
          body: JSON.stringify({ sessionId }),
        })
          .then(res => {
            if (!res.paid) throw new Error(res.message || 'Giao dịch Stripe chưa hoàn tất.');
            return onBookCourse(pending.courseTitle, pending.slotIds, sessionId, pending.amount);
          })
          .catch(err => {
            setStripeError(err instanceof Error ? err.message : 'Không xác minh được giao dịch Stripe.');
          })
          .finally(() => setCreatingStripe(false));
      } catch {
        setCreatingStripe(false);
      }
    } else if (cancelled) {
      window.history.replaceState({}, '', window.location.pathname);
      localStorage.removeItem('educonnect_pending_stripe_booking');
      setStripeError('Bạn đã hủy giao dịch thanh toán Stripe.');
    }
  }, [onBookCourse]);

  const handleStripePayment = async (courseTitle: string, slotIds: string[], courseId?: string) => {
    const amount = getCourseFee(courseTitle);
    setCreatingStripe(true);
    setStripeError('');
    try {
      localStorage.setItem(
        'educonnect_pending_stripe_booking',
        JSON.stringify({ courseTitle, slotIds, amount }),
      );
      const res = await apiRequest<{ sessionId: string; checkoutUrl: string }>('/public/stripe/create-session', {
        method: 'POST',
        body: JSON.stringify({
          courseId,
          courseTitle,
          fullName: studentName,
          email: user?.email || 'student@educonnect.vn',
          amount,
          originUrl: `${window.location.origin}/student`,
        }),
      });
      window.location.href = res.checkoutUrl;
    } catch (err) {
      localStorage.removeItem('educonnect_pending_stripe_booking');
      setStripeError(err instanceof Error ? err.message : 'Không tạo được phiên thanh toán Stripe.');
      setCreatingStripe(false);
    }
  };

  const ownedSet = new Set(enrolledCourseIds);
  const purchasableSlots = availableSlots.filter(s => !ownedSet.has(s.courseId));
  const courseOptions = Array.from(new Map(purchasableSlots.map(s => [s.courseId, s.courseTitle])).entries());
  const teacherOptions = Array.from(new Map(purchasableSlots.map(s => [s.teacherId, s.teacherName])).entries());

  const filteredAvailable = purchasableSlots.filter(
    s =>
      (!courseFilter || s.courseId === courseFilter) &&
      (!teacherFilter || s.teacherId === teacherFilter) &&
      (!searchQuery.trim() ||
        s.courseTitle.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
        s.teacherName.toLowerCase().includes(searchQuery.trim().toLowerCase())),
  );

  const groupedCourses = groupSlotsByCourse(filteredAvailable);
  const selectedGroup = groupedCourses.find(g => g.courseId === selectedCourseId) || null;

  return (
    <div className="w-full space-y-5">
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E8E3DA] px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-[15px] font-bold text-[#1E293B]">Mua thêm khóa học mới</h3>
              <span className="rounded-full bg-[#EAF2FC] px-2.5 py-0.5 text-xs font-bold text-[#111111]">
                {groupedCourses.length} khóa
              </span>
            </div>
            <p className="mt-0.5 text-[11.5px] text-[#64748B]">
              Chọn 1 khóa học mới kèm lịch học cố định hàng tuần và thanh toán qua Stripe.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="search"
              value={searchQuery}
              onChange={e => { setSearchQuery(e.target.value); setSelectedCourseId(''); }}
              placeholder="Tìm khóa học / giáo viên..."
              className="h-9.5 w-48 rounded-full border border-[#D7E0EA] bg-white px-3.5 text-[12.5px] text-[#334155] outline-none placeholder:text-[#94A3B8] focus:border-[#18181B]"
            />
            <select
              aria-label="Lọc theo khóa học"
              value={courseFilter}
              onChange={e => { setCourseFilter(e.target.value); setSelectedCourseId(''); }}
              className="h-9.5 min-w-[170px] rounded-full border border-[#D7E0EA] bg-white px-3.5 text-[12.5px] font-medium text-[#334155] outline-none focus:border-[#18181B]"
            >
              <option value="">Tất cả khóa học</option>
              {courseOptions.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
            </select>
            <select
              aria-label="Lọc theo giáo viên"
              value={teacherFilter}
              onChange={e => { setTeacherFilter(e.target.value); setSelectedCourseId(''); }}
              className="h-9.5 min-w-[155px] rounded-full border border-[#D7E0EA] bg-white px-3.5 text-[12.5px] font-medium text-[#334155] outline-none focus:border-[#18181B]"
            >
              <option value="">Tất cả giáo viên</option>
              {teacherOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </div>
        </div>

        <div className="p-5">
          {groupedCourses.length === 0 ? (
            <div className="flex min-h-28 items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8F6F2] px-5 text-[13px] text-[#64748B]">
              Hiện chưa có khóa học mới nào phù hợp với bộ lọc.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {groupedCourses.map(group => {
                const selected = selectedCourseId === group.courseId;
                const fee = getCourseFee(group.courseTitle);
                const conflict = hasScheduleConflict(group.slots, mySlots);
                const lower = group.courseTitle.toLowerCase();
                const badge = lower.includes('master')
                  ? { label: 'MASTER', bar: 'from-indigo-500 to-violet-500', pill: 'bg-indigo-50 text-indigo-700' }
                  : lower.includes('intensive')
                    ? { label: 'INTENSIVE', bar: 'from-teal-600 to-emerald-500', pill: 'bg-teal-50 text-[#111111]' }
                    : lower.includes('preparation')
                      ? { label: 'PREPARATION', bar: 'from-amber-500 to-orange-500', pill: 'bg-amber-50 text-amber-700' }
                      : lower.includes('foundation')
                        ? { label: 'FOUNDATION', bar: 'from-sky-500 to-cyan-500', pill: 'bg-sky-50 text-sky-700' }
                        : { label: '1:1 ONLINE', bar: 'from-[#A9D3FF] to-emerald-500', pill: 'bg-[#EAF2FC] text-[#111111]' };
                const teacherInitials = (group.teacherName || 'G')
                  .trim()
                  .split(/\s+/)
                  .filter(Boolean)
                  .slice(0, 2)
                  .map(w => w[0])
                  .join('')
                  .toUpperCase();

                return (
                  <article
                    key={group.courseId}
                    onClick={() => setSelectedCourseId(group.courseId)}
                    className={`group flex cursor-pointer flex-col overflow-hidden rounded-2xl border bg-white transition duration-200 ${selected
                      ? 'border-[#18181B] ring-2 ring-[#18181B]/25 shadow-[0_10px_24px_rgba(23,107,99,0.12)]'
                      : 'border-[#E8E2D9] hover:-translate-y-0.5 hover:border-[#18181B]/50 hover:shadow-[0_10px_22px_rgba(28,80,75,0.08)]'
                      }`}
                  >
                    <div className={`h-1.5 w-full bg-gradient-to-r ${badge.bar}`} />

                    <div className="flex flex-1 flex-col p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider ${badge.pill}`}>
                          {badge.label}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#475569]">
                          {formatClassCode(group.courseId, group.slots[0]?.classCode)}
                        </span>
                      </div>

                      <h4 className="mt-2.5 line-clamp-2 min-h-[42px] text-[15px] font-bold leading-snug text-[#1E293B] transition group-hover:text-[#111111]">
                        {group.courseTitle}
                      </h4>

                      <div className="mt-2.5 flex items-center gap-2">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EAF2FC] text-[10.5px] font-bold text-[#111111]">
                          {teacherInitials}
                        </span>
                        <span className="truncate text-[12px] font-medium text-[#475569]">
                          GV: <strong className="font-semibold text-[#1E293B]">{group.teacherName}</strong>
                        </span>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {group.slots.map(slot => (
                          <span
                            key={slot.id}
                            className="inline-flex items-center gap-1 rounded-full bg-[#FDF3E7] px-2.5 py-1 text-[11px] font-semibold text-[#8A4B08]"
                          >
                            <Icon name="clock" size={11} className="shrink-0 text-[#C26D1F]" />
                            <span>{formatDayVi(slot.dayOfWeek)}</span>
                            <span>· {slot.startTime.slice(0, 5)}–{slot.endTime.slice(0, 5)}</span>
                          </span>
                        ))}
                        {conflict && (
                          <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-1 text-[10.5px] font-semibold text-amber-800">
                            Trùng lịch hiện tại
                          </span>
                        )}
                      </div>

                      <div className="mt-auto pt-4">
                        <div className="flex items-center justify-between gap-2 border-t border-[#EDF1F5] pt-3">
                          <div>
                            <span className="block text-[15.5px] font-extrabold leading-none text-[#111111]">
                              {formatVnd(fee)}
                            </span>
                            <span className="mt-1 block text-[11px] font-medium text-[#64748B]">
                              {group.slots.length} buổi / tuần · Học 1:1
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                setDemoCourseModal({
                                  courseId: group.courseId,
                                  courseTitle: group.courseTitle,
                                  levelName: badge.label,
                                  teacherName: group.teacherName,
                                  slotIds: group.slots.map(s => s.id),
                                });
                              }}
                              className="shrink-0 rounded-xl border border-[#E8E2D9] bg-[#F8FBFA] px-3 py-2 text-[12px] font-semibold text-[#173D39] transition hover:bg-[#EAF2FC]"
                            >
                              Xem Demo
                            </button>
                            <button
                              type="button"
                              disabled={busy || creatingStripe}
                              onClick={e => {
                                e.stopPropagation();
                                setSelectedCourseId(group.courseId);
                                void handleStripePayment(group.courseTitle, group.slots.map(s => s.id), group.courseId);
                              }}
                              className={`shrink-0 rounded-xl px-3.5 py-2 text-[12px] font-bold transition disabled:opacity-50 ${selected
                                ? 'bg-[#635BFF] text-white shadow-xs hover:bg-[#5249EB]'
                                : 'bg-[#EAF2FC] text-[#111111] hover:bg-[#036F65] hover:text-white'
                                }`}
                            >
                              {selected ? 'Thanh toán →' : 'Đăng ký ngay'}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {stripeError && (
            <div className="mt-4 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
              <span>{stripeError}</span>
              <button type="button" onClick={() => setStripeError('')} className="font-bold">×</button>
            </div>
          )}
        </div>

        <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 border-t border-[#E8E3DA] bg-white/95 px-6 py-3.5 backdrop-blur-xs">
          <div className="text-[12.5px] text-[#475569]">
            {selectedGroup ? (
              <span>
                Đã chọn: <strong className="text-[#1E293B]">{selectedGroup.courseTitle}</strong> ·{' '}
                <strong className="text-emerald-700">{formatVnd(getCourseFee(selectedGroup.courseTitle))}</strong>
              </span>
            ) : (
              <span>Chọn 1 khóa học ở trên để thanh toán Stripe &amp; đăng ký lịch học cố định.</span>
            )}
          </div>
          <button
            type="button"
            disabled={!selectedCourseId || busy || creatingStripe}
            onClick={() => {
              const target = groupedCourses.find(g => g.courseId === selectedCourseId);
              if (!target) return;
              void handleStripePayment(target.courseTitle, target.slots.map(s => s.id), target.courseId);
            }}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#635BFF] px-5 text-[13px] font-semibold text-white shadow-xs transition-colors hover:bg-[#5249EB] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {creatingStripe || busy ? 'Đang chuyển Stripe...' : 'Thanh toán Stripe & Mua khóa học'} <Icon name="arrow" size={15} />
          </button>
        </div>
      </Card>

      {demoCourseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-5xl">
            <EduConnectDemoVideoPlayer
              courseTitle={demoCourseModal.courseTitle}
              levelName={demoCourseModal.levelName}
              teacherName={demoCourseModal.teacherName}
              onClose={() => setDemoCourseModal(null)}
              onConsult={() => {
                const target = demoCourseModal;
                setDemoCourseModal(null);
                setSelectedCourseId(target.courseId);
                void handleStripePayment(target.courseTitle, target.slotIds, target.courseId);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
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

function Courses({
  mySlots,
  availableSlots,
  sessions = [],
  setPage,
  initialCourses = [],
  onSelectCourseToBuy,
  openCourseRequest,
  onClearOpenRequest,
  onExerciseNotice,
}: {
  mySlots: StudentScheduleSlot[];
  availableSlots: StudentScheduleSlot[];
  sessions?: ClassroomSession[];
  setPage: (page: Page) => void;
  initialCourses?: StudentCourseItem[];
  onSelectCourseToBuy: (courseId: string) => void;
  openCourseRequest?: { courseId?: string; courseTitle?: string; tab: 'Bài học' | 'Bài tập' } | null;
  onClearOpenRequest?: () => void;
  onExerciseNotice?: (msg: string) => void;
}) {
  const [activeTab, setActiveTab] = useState<'mine' | 'catalog'>('mine');
  const [courses, setCourses] = useState<StudentCourseItem[]>(initialCourses);
  const [catalog, setCatalog] = useState<CatalogCourseItem[]>([]);
  const [catalogError, setCatalogError] = useState('');
  const [loading, setLoading] = useState(initialCourses.length === 0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'completed'>('all');
  const [levelFilter, setLevelFilter] = useState('');
  const [selectedCourse, setSelectedCourse] = useState<StudentCourseItem | null>(null);
  const [detailInitialTab, setDetailInitialTab] = useState<'Bài học' | 'Bài tập' | 'Báo cáo học tập'>('Bài học');
  const [previewCourse, setPreviewCourse] = useState<CatalogCourseItem | null>(null);
  const [previewTab, setPreviewTab] = useState<'demo' | 'info'>('demo');
  const [activeDemoIndex, setActiveDemoIndex] = useState(0);

  useEffect(() => {
    if (initialCourses.length > 0) {
      setCourses(initialCourses);
      setLoading(false);
    }
  }, [initialCourses]);

  const loadCourseData = (silent = false) => {
    if (!silent && courses.length === 0) setLoading(true);
    if (!silent) setCatalogError('');
    interface PublicCatalogCourse {
      id: string;
      title: string;
      description?: string | null;
      levelName?: string | null;
      totalSessions: number;
      startDate?: string | null;
      endDate?: string | null;
      teacherName: string;
      slotCount: number;
      lessonCount: number;
      demoLessons?: CatalogDemoLesson[];
    }
    let studentCatalogErr = '';
    let publicCatalogErr = '';
    return Promise.all([
      apiRequest<StudentCourseItem[]>('/student/courses').catch(() => [] as StudentCourseItem[]),
      apiRequest<CatalogCourseItem[]>('/student/courses/catalog').catch(err => {
        studentCatalogErr = err instanceof Error ? err.message : 'Lỗi tải /student/courses/catalog';
        return null;
      }),
      apiRequest<{ courses: PublicCatalogCourse[] }>('/public/catalog').catch(err => {
        publicCatalogErr = err instanceof Error ? err.message : 'Lỗi tải /public/catalog';
        return null;
      }),
    ])
      .then(([mineData, catalogData, publicData]) => {
        setCourses(mineData);
        const publicMap = new Map<string, PublicCatalogCourse>();
        (publicData?.courses || []).forEach(pc => publicMap.set(pc.id, pc));
        const enrolledIds = new Set([...mineData.filter(c => c.enrolled).map(c => c.id), ...mySlots.map(s => s.courseId)]);
        const availCountMap = new Map<string, number>();
        availableSlots.forEach(s => availCountMap.set(s.courseId, (availCountMap.get(s.courseId) ?? 0) + 1));

        if (catalogData && catalogData.length > 0) {
          setCatalog(
            catalogData.map(item => ({
              ...item,
              demoLessons: publicMap.get(item.id)?.demoLessons ?? item.demoLessons ?? [],
            })),
          );
        } else if (publicData?.courses && publicData.courses.length > 0) {
          setCatalog(
            publicData.courses.map(pc => ({
              id: pc.id,
              title: pc.title,
              description: pc.description ?? null,
              thumbnailUrl: null,
              levelName: pc.levelName ?? null,
              startDate: pc.startDate ?? null,
              endDate: pc.endDate ?? null,
              teacherId: '',
              teacherName: pc.teacherName,
              totalSessions: pc.totalSessions,
              lessonCount: Number(pc.lessonCount || 0),
              totalSlotCount: Number(pc.slotCount || 0),
              availableSlotCount: availCountMap.get(pc.id) ?? Number(pc.slotCount || 0),
              enrolledCount: 0,
              enrolled: enrolledIds.has(pc.id),
              lessonOutline: (pc.demoLessons || []).map((dl, idx) => ({
                id: dl.id,
                unitTitle: dl.unitTitle,
                title: dl.title,
                orderIndex: idx + 1,
              })),
              demoLessons: pc.demoLessons || [],
            })),
          );
        } else {
          if (studentCatalogErr || publicCatalogErr) {
            setCatalogError(publicCatalogErr || studentCatalogErr);
          }
          const map = new Map<string, CatalogCourseItem>();
          availableSlots.forEach(s => {
            const existing = map.get(s.courseId);
            if (existing) {
              existing.availableSlotCount += 1;
              existing.totalSlotCount = (existing.totalSlotCount ?? 0) + 1;
            } else {
              map.set(s.courseId, {
                id: s.courseId,
                title: s.courseTitle,
                description: null,
                thumbnailUrl: null,
                levelName: null,
                startDate: null,
                endDate: null,
                teacherId: s.teacherId,
                teacherName: s.teacherName,
                totalSessions: 36,
                lessonCount: 12,
                totalSlotCount: 1,
                availableSlotCount: 1,
                enrolledCount: 0,
                enrolled: enrolledIds.has(s.courseId),
                lessonOutline: [],
                demoLessons: [],
              });
            }
          });
          setCatalog(Array.from(map.values()));
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    void loadCourseData();
  }, []);

  useAutoRefresh(() => loadCourseData(true), 5000);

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
    const stats = computeSessionStats(courseSlots, [course], new Date(), sessions);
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
      (c.title || '').toLowerCase().includes(search.toLowerCase()) ||
      (c.teacherName || '').toLowerCase().includes(search.toLowerCase()) ||
      (c.levelName && c.levelName.toLowerCase().includes(search.toLowerCase()));
    if (!matchesSearch) return false;
    const { isCompleted } = getCourseProgress(c);
    if (statusFilter === 'completed') return isCompleted;
    if (statusFilter === 'active') return !isCompleted;
    return true;
  });

  useEffect(() => {
    if (!openCourseRequest) return;
    const pool = enrolledCourses.length > 0 ? enrolledCourses : mergedCourses;
    const matched =
      pool.find(c => openCourseRequest.courseId && c.id === openCourseRequest.courseId) ||
      pool.find(c => openCourseRequest.courseTitle && c.title.toLowerCase() === openCourseRequest.courseTitle.toLowerCase()) ||
      pool[0];
    if (matched) {
      setDetailInitialTab(openCourseRequest.tab);
      setSelectedCourse(matched);
      onClearOpenRequest?.();
    }
  }, [openCourseRequest, courses, mySlots]);

  if (selectedCourse) {
    return (
      <div>
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[22px] font-bold tracking-tight text-[#1E293B]">{selectedCourse.title}</h2>
            <div className="mt-1 flex items-center gap-1.5 text-[13px] text-[#64748B]">
              <button type="button" onClick={() => setSelectedCourse(null)} className="hover:text-[#111111]">
                Danh sách Khóa học
              </button>
              <span>&rsaquo;</span>
              <span className="font-medium text-[#1E293B]">{selectedCourse.title}</span>
            </div>
          </div>
          <BackButton onClick={() => setSelectedCourse(null)} label="Quay lại danh sách" />
        </div>
        <CourseDetail
          course={selectedCourse}
          courseSlots={mySlots.filter(s => s.courseId === selectedCourse.id)}
          courseSessions={sessions.filter(s => s.courseId === selectedCourse.id)}
          initialTab={detailInitialTab}
          onExerciseNotice={onExerciseNotice}
        />
      </div>
    );
  }

  const fallbackCatalog: CatalogCourseItem[] = courses.map(c => ({
    id: c.id,
    title: c.title,
    description: c.description ?? null,
    thumbnailUrl: c.thumbnailUrl ?? null,
    levelName: c.levelName ?? null,
    startDate: c.startDate ?? null,
    endDate: c.endDate ?? null,
    teacherId: c.teacherId,
    teacherName: c.teacherName,
    totalSessions: c.totalSessions || 36,
    lessonCount: c.lessonCount || c.lessons?.length || 12,
    totalSlotCount: c.slotCount || 2,
    availableSlotCount: availableSlots.filter(s => s.courseId === c.id).length || c.slotCount || 2,
    enrolledCount: 0,
    enrolled: Boolean(c.enrolled || approvedCourseIds.has(c.id)),
    lessonOutline: (c.lessons || []).map((l, idx) => ({
      id: l.id,
      unitTitle: l.unitTitle,
      title: l.title,
      orderIndex: l.orderIndex || idx + 1,
    })),
    demoLessons: [],
  }));
  const displayCatalog = catalog.length > 0 ? catalog : fallbackCatalog;
  const catalogLevels = Array.from(new Set(displayCatalog.map(c => c.levelName).filter(Boolean) as string[]));
  const filteredCatalog = displayCatalog.filter(c => {
    const q = search.trim().toLowerCase();
    const matchesSearch = !q || c.title.toLowerCase().includes(q) || c.teacherName.toLowerCase().includes(q) || (c.levelName && c.levelName.toLowerCase().includes(q));
    const matchesLevel = !levelFilter || c.levelName === levelFilter;
    return matchesSearch && matchesLevel;
  });

  return <div>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#EDF1F5] pb-4">
      <div className="flex items-center gap-2.5">
        <h2 className="text-[16px] font-bold text-[#1E293B]">Khóa học của bạn</h2>
        <span className="rounded-full bg-[#EAF2FC] px-2.5 py-0.5 text-[12px] font-bold text-[#111111]">
          {filtered.length} khóa học
        </span>
      </div>
      <button
        type="button"
        onClick={() => setPage('buy_courses')}
        className="inline-flex items-center gap-1.5 rounded-xl bg-[#036F65] px-4 py-2 text-[12.5px] font-bold text-white shadow-xs transition hover:bg-[#025A52]"
      >
        <Icon name="plus" size={15} /> Mua thêm khóa học
      </button>
    </div>

    <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-[#E8E2D9] bg-[#F8F6F2] p-3">
      <label className="relative min-w-[220px] flex-1">
        <Icon name="search" size={16} className="absolute left-3.5 top-3 text-[#94A3B8]" />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Tìm tên khóa học, giáo viên hoặc trình độ..."
          className="h-10 w-full rounded-xl border border-[#E8E3DA] bg-white pl-10 pr-4 text-[13px] outline-none transition placeholder:text-[#94A3B8] focus:border-[#111111]"
        />
      </label>
      <select
        value={statusFilter}
        onChange={e => setStatusFilter(e.target.value as 'all' | 'active' | 'completed')}
        aria-label="Trạng thái khóa học"
        className="h-10 min-w-[180px] rounded-xl border border-[#E8E3DA] bg-white px-3.5 text-[13px] font-medium text-[#334155] outline-none transition focus:border-[#111111]"
      >
        <option value="all">Tất cả trạng thái</option>
        <option value="active">Đang diễn ra</option>
        <option value="completed">Đã hoàn thành</option>
      </select>
      {(search || statusFilter !== 'all') ? (
        <button
          type="button"
          onClick={() => { setSearch(''); setStatusFilter('all'); }}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#036F65] px-4 text-[13px] font-semibold text-white transition hover:bg-[#025A52]"
        >
          Đặt lại lọc
        </button>
      ) : (
        <span className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#036F65] px-4 text-[13px] font-semibold text-white">
          Lọc
        </span>
      )}
    </div>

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
          Hãy vào mục Mua thêm khóa học để đăng ký khóa học mới và chờ Admin duyệt.
        </p>
        <div className="mt-4 flex justify-center">
          <Button onClick={() => setPage('buy_courses')}>
            <Icon name="plus" size={15} />Mua thêm khóa học
          </Button>
        </div>
      </Card>
    ) : (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {filtered.map(course => {
          const { total, isCompleted, pct } = getCourseProgress(course);
          return (
            <article
              key={course.id}
              onClick={() => setSelectedCourse(course)}
              className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#E8E2D9] bg-white transition duration-200 hover:-translate-y-0.5 hover:border-[#18181B]/40 hover:shadow-[0_10px_22px_rgba(38,123,117,0.1)]"
            >
              <div className="relative h-36 overflow-hidden bg-[#EAF2FC]">
                <img
                  src="/images/courses/ielts-course.png"
                  alt={course.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#141414]/25 via-transparent to-transparent" />
                <span className="absolute left-3 top-3 inline-flex items-center rounded-full bg-[#141414]/95 px-2.5 py-0.5 text-[10.5px] font-bold tracking-wide text-white shadow-sm backdrop-blur-xs">
                  {course.levelName || 'EDUCONNECT'}
                </span>
              </div>
              <div className="flex flex-1 flex-col p-4">
                <h3 className="line-clamp-1 text-[14.5px] font-bold text-[#1E293B] transition group-hover:text-[#111111]">
                  {course.title}
                </h3>
                <p className="mt-0.5 text-[11.5px] text-[#64748B]">
                  GV: <strong className="font-semibold text-[#334155]">{course.teacherName}</strong>
                </p>

                <div className="mt-3">
                  <div className="mb-1 flex items-center justify-between text-[11.5px]">
                    <span className="text-[#64748B]">Tiến độ ({total} buổi)</span>
                    <span className="font-bold text-[#111111]">{pct.toFixed(0)}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E8E3DA]">
                    <div
                      className="h-full rounded-full bg-[#036F65] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-[#EDF1F5] pt-3">
                  <span className="text-[11.5px] font-semibold text-[#1E293B]">
                    {course.lessonCount} bài học
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${isCompleted
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-[#EAF2FC] text-[#111111]'
                      }`}
                  >
                    {isCompleted ? 'Đã hoàn thành' : 'Đang diễn ra'}
                  </span>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    )}

    {previewCourse && (() => {
      const demoList = previewCourse.demoLessons && previewCourse.demoLessons.length > 0 ? previewCourse.demoLessons : [];
      const activeDemo = demoList[activeDemoIndex] || demoList[0] || null;
      const parsedDemoSlides = activeDemo ? safeParseJson<EduSlide[]>(activeDemo.slidesJson, []) : [];
      const fallbackDemoSlides: EduSlide[] = parsedDemoSlides.length > 0 ? parsedDemoSlides : [
        {
          id: `${previewCourse.id}-demo-s1`,
          layout: 'TITLE_COVER',
          title: `Giới thiệu ${previewCourse.title}`,
          subtitle: previewCourse.description || 'Khóa học 1:1 cá nhân hóa cùng giảng viên EduConnect.',
          points: [
            `Giảng viên phụ trách: ${previewCourse.teacherName}`,
            `Thời lượng: ${previewCourse.totalSessions} buổi học 1:1`,
            `Lộ trình ${Math.max(previewCourse.lessonCount, 12)} bài học có bài tập tương tác`,
          ],
        },
        {
          id: `${previewCourse.id}-demo-s2`,
          layout: 'BULLET_POINTS',
          title: 'Phương pháp học & Đánh giá',
          subtitle: 'Học trực tiếp 1:1 qua phòng học video, tương tác slide và chấm chữa chi tiết sau mỗi buổi.',
          points: [
            'Lịch học cố định linh hoạt theo khung giờ đã chọn',
            'Lưu lịch sử buổi học, ghi chú và kết quả bài tập',
            'Phụ huynh & học viên theo dõi tiến độ theo thời gian thực',
          ],
        },
      ];
      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-[#E8E2D9] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#EDF1F5] pb-4">
              <div>
                <span className="inline-block rounded-full bg-[#EAF2FC] px-3 py-1 text-[11px] font-bold text-[#111111]">
                  {previewCourse.levelName || 'EDUCONNECT'}
                </span>
                <h3 className="mt-2 text-[20px] font-bold text-[#1E293B]">{previewCourse.title}</h3>
                <p className="mt-1 text-[13px] text-[#64748B]">
                  Giáo viên: <strong className="text-[#1E293B]">{previewCourse.teacherName}</strong> · {previewCourse.totalSessions} buổi · {previewCourse.totalSlotCount ?? previewCourse.availableSlotCount} khung giờ ({previewCourse.availableSlotCount} ca trống) · {Math.max(previewCourse.lessonCount, 12)} bài học · {previewCourse.enrolledCount ?? 0} học viên
                </p>
                {(previewCourse.startDate || previewCourse.endDate) && (
                  <p className="mt-1 text-[12px] text-[#64748B]">
                    Thời gian: {previewCourse.startDate || '--'} → {previewCourse.endDate || '--'}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPreviewCourse(null)}
                className="rounded-xl border border-[#E8E3DA] px-3 py-1.5 text-xs font-semibold text-[#64748B] hover:bg-slate-50"
              >
                Đóng
              </button>
            </div>

            <div className="mt-4 inline-flex rounded-xl border border-[#E8E2D9] bg-[#F8F6F2] p-1">
              <button
                type="button"
                onClick={() => setPreviewTab('demo')}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${previewTab === 'demo' ? 'bg-[#036F65] text-white' : 'text-[#64748B] hover:text-[#1E293B]'}`}
              >
                Học thử Demo ({Math.max(demoList.length, 1)} bài)
              </button>
              <button
                type="button"
                onClick={() => setPreviewTab('info')}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${previewTab === 'info' ? 'bg-[#036F65] text-white' : 'text-[#64748B] hover:text-[#1E293B]'}`}
              >
                Lộ trình &amp; Thông tin
              </button>
            </div>

            {previewTab === 'demo' ? (
              <div className="mt-4 space-y-3">
                {demoList.length > 1 && (
                  <div className="flex flex-wrap gap-2">
                    {demoList.map((dl, idx) => (
                      <button
                        key={dl.id}
                        type="button"
                        onClick={() => setActiveDemoIndex(idx)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${activeDemoIndex === idx ? 'border-[#111111] bg-[#EAF2FC] text-[#111111]' : 'border-[#E8E3DA] bg-white text-[#64748B] hover:bg-slate-50'}`}
                      >
                        Bài thử {idx + 1}: {dl.title}
                      </button>
                    ))}
                  </div>
                )}
                <EduConnectSlideViewer
                  courseOrLevelName={previewCourse.title}
                  lessonTitle={activeDemo ? `${activeDemo.unitTitle} · ${activeDemo.title}` : 'Bài học thử Demo'}
                  slides={fallbackDemoSlides}
                />
              </div>
            ) : (
              <>
                <p className="mt-4 text-[13px] leading-relaxed text-[#475569]">
                  {previewCourse.description || 'Khóa học 1:1 theo lộ trình chuẩn EduConnect.'}
                </p>
                <div className="mt-5">
                  <h4 className="mb-2.5 text-[13px] font-bold text-[#1E293B]">
                    Lộ trình bài học ({previewCourse.lessonOutline.length} bài)
                  </h4>
                  {previewCourse.lessonOutline.length === 0 ? (
                    <p className="rounded-xl bg-[#F8F6F2] p-4 text-xs text-[#64748B]">Giáo trình đang được cập nhật.</p>
                  ) : (
                    <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                      {previewCourse.lessonOutline.map((l, idx) => (
                        <div key={l.id} className="flex items-center justify-between gap-3 rounded-xl border border-[#EDF1F5] bg-[#F8F6F2] px-3.5 py-2.5 text-xs">
                          <div>
                            <span className="font-semibold text-[#111111]">{l.unitTitle}</span>
                            <p className="font-medium text-[#1E293B]">{l.title}</p>
                          </div>
                          <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#64748B]">
                            Bài {idx + 1}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#EDF1F5] pt-4">
              <div>
                <span className="block text-[11px] font-semibold uppercase text-[#94A3B8]">Học phí tham khảo</span>
                <span className="text-[20px] font-bold text-[#111111]">{formatVnd(getCourseFee(previewCourse.title))}</span>
              </div>
              {previewCourse.enrolled ? (
                <Button
                  onClick={() => {
                    const found = enrolledCourses.find(ec => ec.id === previewCourse.id);
                    setPreviewCourse(null);
                    if (found) setSelectedCourse(found);
                    else setActiveTab('mine');
                  }}
                >
                  Vào học ngay
                </Button>
              ) : (
                <Button
                  onClick={() => {
                    const id = previewCourse.id;
                    setPreviewCourse(null);
                    onSelectCourseToBuy(id);
                  }}
                >
                  <Icon name="plus" size={15} />Mua khóa học &amp; Chọn lịch
                </Button>
              )}
            </div>
          </div>
        </div>
      );
    })()}
  </div>;
}

function CourseDetail({
  course,
  courseSlots,
  courseSessions = [],
  initialTab = 'Bài học',
  onExerciseNotice,
}: {
  course: StudentCourseItem;
  courseSlots: StudentScheduleSlot[];
  courseSessions?: ClassroomSession[];
  initialTab?: 'Bài học' | 'Bài tập' | 'Báo cáo học tập';
  onExerciseNotice?: (msg: string) => void;
}) {
  const tabs = ['Bài học', 'Bài tập', 'Báo cáo học tập'] as const;
  const [tab, setTab] = useState<(typeof tabs)[number]>(initialTab);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);
  const [lessonStatusFilter, setLessonStatusFilter] = useState<'all' | 'done' | 'todo'>('all');
  const [slideModal, setSlideModal] = useState<{ title: string; slides: EduSlide[] } | null>(null);
  const [exerciseModal, setExerciseModal] = useState<{
    lessonId: string;
    title: string;
    exercises: EduExercise[];
  } | null>(null);
  const [videoModal, setVideoModal] = useState<{
    lessonTitle: string;
    recordUrl: string;
    sessionDate?: string;
  } | null>(null);
  const [speakingModal, setSpeakingModal] = useState<{
    unitTitle?: string;
    lessonTitle: string;
  } | null>(null);
  const [resolvedVideoUrl, setResolvedVideoUrl] = useState('');

  useEffect(() => {
    let active = true;
    const path = videoModal?.recordUrl?.trim() || '';
    if (path && /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webm|mp4)$/i.test(path)) {
      const [ownerId, fileName] = path.split('/');
      apiRequest<{ signedUrl: string }>(`/files/${ownerId}/${fileName}/signed-url`)
        .then(res => { if (active) setResolvedVideoUrl(res.signedUrl); })
        .catch(() => { if (active) setResolvedVideoUrl(''); });
    } else {
      setResolvedVideoUrl(path);
    }
    return () => { active = false; };
  }, [videoModal]);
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

  const allLessons = expandCourseLessons(course, Array.isArray(course.lessons) ? course.lessons : []);
  const stats = computeSessionStats(courseSlots, [course], new Date(), courseSessions);
  const totalSessions = stats.total || course.totalSessions || 36;
  const completedLessonsCount =
    stats.completed >= totalSessions
      ? allLessons.length
      : Math.min(allLessons.length, Math.max(stats.completed, 0));

  const recordedCourseSessions = [...courseSessions]
    .filter(s => s.courseId === course.id && Boolean(s.recordingUrl && s.recordingUrl.trim()))
    .sort((a, b) => `${a.sessionDate || ''}T${a.startTime || ''}`.localeCompare(`${b.sessionDate || ''}T${b.startTime || ''}`));
  const lessonRecordingMap = new Map<string, ClassroomSession>();
  const usedRecordedIds = new Set<string>();
  allLessons.forEach(lesson => {
    const exact = [...recordedCourseSessions]
      .reverse()
      .find(
        s =>
          (s.lessonId && s.lessonId === lesson.id) ||
          (s.lessonTitle && s.lessonTitle.trim().toLowerCase() === lesson.title.trim().toLowerCase()),
      );
    if (exact) {
      lessonRecordingMap.set(lesson.id, exact);
      usedRecordedIds.add(exact.id);
    }
  });
  const unlinkedRecorded = recordedCourseSessions.filter(s => !usedRecordedIds.has(s.id));
  let unlinkedIdx = 0;
  allLessons.forEach((lesson, idx) => {
    if (idx < completedLessonsCount && !lessonRecordingMap.has(lesson.id) && unlinkedIdx < unlinkedRecorded.length) {
      lessonRecordingMap.set(lesson.id, unlinkedRecorded[unlinkedIdx]);
      unlinkedIdx += 1;
    }
  });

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
          onSubmitAnswers={async (answers, file) => {
            const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(exerciseModal.lessonId);
            if (!isUuid) {
              onExerciseNotice?.('Đã chấm điểm tự động bài thực hành (bài mở rộng)!');
              return;
            }
            const uploaded = file ? await uploadFile(file) : null;
            const submitted = await apiRequest<{ score: number | null }>(`/student/lessons/${exerciseModal.lessonId}/submissions`, {
              method: 'POST',
              body: JSON.stringify({ answersJson: JSON.stringify(answers), fileUrl: uploaded?.storagePath ?? null }),
            });
            if (typeof submitted.score !== 'number') {
              onExerciseNotice?.('Đã nộp bài tập! Giáo viên sẽ chấm điểm và gửi kết quả về cho Phụ huynh.');
              return;
            }
            onExerciseNotice?.(`Đã chấm điểm tự động: ${submitted.score}/10. Kết quả đã được gửi về cho Phụ huynh!`);
            const totalCount = exerciseModal.exercises.reduce((total, exercise) => total + exercise.questions.length, 0);
            return {
              score: submitted.score,
              correctCount: Math.round((submitted.score / 10) * totalCount),
              totalCount,
            };
          }}
          onClose={() => setExerciseModal(null)}
        />
      </div>
    );
  }

  return <div className="space-y-5">
    {/* Top Deep Emerald Course Banner */}
    <section className="rounded-2xl bg-[#036F65] p-6 text-white">
      <div className="grid grid-cols-1 items-center gap-5 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#FFE59A] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#111111]">
            <span className="h-2 w-2 rounded-full bg-[#036F65]" />
            {course.levelName || 'EduConnect 1:1'} · {totalSessions} buổi
          </span>
          <h3 className="mt-3.5 text-2xl sm:text-[28px] font-extrabold leading-tight text-white">{course.title}</h3>
          <p className="mt-2 text-[12.5px] text-white/85">
            Giáo viên phụ trách: <strong className="text-white">{course.teacherName}</strong> · {allLessons.length} bài học &amp; bài tập thực hành
          </p>
        </div>
        <div className="lg:col-span-4">
          <div className="grid grid-cols-2 gap-3 rounded-2xl bg-black/20 p-4 text-center">
            <div>
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-white/80">Tiến độ</p>
              <p className="mt-1 text-2xl font-extrabold text-[#FFE59A]">{sessionPct}%</p>
            </div>
            <div>
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-white/80">Điểm TB</p>
              <p className="mt-1 text-2xl font-extrabold text-white">{averageScore}</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <div className="grid grid-cols-[minmax(0,1.65fr)_310px] gap-5 max-xl:grid-cols-1">
      {/* Left: Nội dung khóa học */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-[18px] font-bold text-[#111111]">Nội dung khóa học</h3>
          <select
            value={lessonStatusFilter}
            onChange={e => setLessonStatusFilter(e.target.value as 'all' | 'done' | 'todo')}
            className="h-9 rounded-full border border-[#E8E2D9] bg-white px-4 text-[12px] font-semibold text-[#334155] outline-none focus:border-[#036F65]"
          >
            <option value="all">Trạng thái bài học</option>
            <option value="done">Đã hoàn thành</option>
            <option value="todo">Chưa học</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-[#E8E2D9] pb-3">
          {tabs.map(t => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-full px-4 py-2 text-[12.5px] font-bold transition ${tab === t
                ? 'bg-[#036F65] text-white shadow-xs'
                : 'bg-[#F8F6F2] text-[#475569] hover:bg-[#EAF2FC] hover:text-[#111111]'
                }`}
            >
              {t}
            </button>
          ))}
        </div>

        {tab === 'Bài học' && (
          <div className="space-y-4">
            {units.map(([unitName, unitItems]) => (
              <Card key={unitName} className="overflow-hidden border-[#E8E2D9]">
                <div className="flex h-12 items-center justify-between border-b border-[#E8E2D9] bg-[#F3FAF8] px-5">
                  <div className="flex items-center gap-2">
                    <Icon name="book" size={16} className="text-[#111111]" />
                    <span className="text-[14px] font-bold text-[#111111]">{unitName}</span>
                  </div>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#111111] shadow-2xs">{unitItems.length} bài</span>
                </div>
                <div className="divide-y divide-[#F3EFE9] p-4">
                  {unitItems.map(({ lesson, isDone }) => {
                    const slides = safeParseJson<EduSlide[]>(lesson.slidesJson, []);
                    const matchedRecordedSession = lessonRecordingMap.get(lesson.id);
                    return (
                      <div key={lesson.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-1">
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="text-[13px] font-bold text-[#1E293B]">{lesson.title}</h4>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${isDone
                                ? 'bg-[#EAF2FC] text-[#111111]'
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
                          {matchedRecordedSession?.recordingUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                setVideoModal({
                                  lessonTitle: lesson.title,
                                  recordUrl: matchedRecordedSession.recordingUrl || '',
                                  sessionDate: matchedRecordedSession.sessionDate,
                                })
                              }
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#036F65] px-3 text-[11px] font-semibold text-white transition hover:bg-[#025A52]"
                            >
                              <Icon name="video" size={13} />Xem lại Record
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
                          <button
                            type="button"
                            onClick={() => setSpeakingModal({ unitTitle: lesson.unitTitle, lessonTitle: lesson.title })}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#111111]/30 bg-[#EAF2FC] px-3 text-[11px] font-semibold text-[#111111] transition hover:bg-[#036F65] hover:text-white"
                          >
                            🎙️ Luyện nói AI
                          </button>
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
              const rawExercises = safeParseJson<EduExercise[]>(lesson.exercisesJson, []);
              const exercises = (Array.isArray(rawExercises) ? rawExercises : []).filter(
                (ex): ex is EduExercise => Boolean(ex && Array.isArray(ex.questions) && ex.questions.length > 0),
              );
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
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${isExDone ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                        }`}
                    >
                      {isExDone ? `Đã làm · ${result.score} điểm` : 'Chưa làm'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setExerciseModal({ lessonId: lesson.id, title: lesson.title, exercises })}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#036F65] px-3.5 text-[12px] font-semibold text-white transition hover:bg-[#025A52]"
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
              <div className="rounded-xl border border-[#E8E3DA] bg-[#F8F6F2] p-4">
                <p className="text-[11px] text-[#64748B]">Chuyên cần</p>
                <p className="mt-1 text-[20px] font-bold text-[#111111]">{stats.completed}/{totalSessions} buổi</p>
              </div>
              <div className="rounded-xl border border-[#E8E3DA] bg-[#F8F6F2] p-4">
                <p className="text-[11px] text-[#64748B]">Bài học đã qua</p>
                <p className="mt-1 text-[20px] font-bold text-[#111111]">{completedLessonsCount}/{allLessons.length}</p>
              </div>
              <div className="rounded-xl border border-[#E8E3DA] bg-[#F8F6F2] p-4">
                <p className="text-[11px] text-[#64748B]">Bài tập hoàn thành</p>
                <p className="mt-1 text-[20px] font-bold text-emerald-700">{completedExercisesTotal}/{allLessons.length}</p>
              </div>
            </div>
          </Card>
        )}
      </div>

      {/* Right Sidebar: Điểm bài tập & Tiến độ chung */}
      <div className="space-y-4">
        <Card className="border-[#E8E2D9] p-5">
          <div className="flex items-center gap-2 text-[14px] font-bold text-[#1E293B]">
            <span className="text-amber-500">&#9733;</span> Điểm bài tập
          </div>
          <div className="my-5 flex flex-col items-center justify-center">
            <div className="flex h-24 w-24 flex-col items-center justify-center rounded-2xl bg-[#036F65] text-white shadow-sm">
              <span className="text-[26px] font-extrabold leading-none text-[#FFE59A]">
                {averageScore}
              </span>
              <span className="mt-1 text-[11px] font-semibold text-white/85">Điểm</span>
            </div>
          </div>
        </Card>

        <Card className="border-[#E8E2D9] p-5">
          <div className="mb-4 flex items-center gap-2 text-[14px] font-bold text-[#1E293B]">
            <Icon name="clock" size={16} className="text-[#111111]" /> Tiến độ chung
          </div>
          <div className="space-y-4 text-[12px]">
            <div>
              <div className="mb-1 flex justify-between font-medium">
                <span className="text-[#334155]">{stats.completed}/{totalSessions} Buổi học đã hoàn thành</span>
                <span className="font-bold text-[#111111]">{sessionPct}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F3EFE9]">
                <div className="h-full rounded-full bg-[#036F65]" style={{ width: `${sessionPct}%` }} />
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between font-medium">
                <span className="text-[#334155]">{completedLessonsCount}/{allLessons.length} Bài học đã hoàn thành</span>
                <span className="font-bold text-[#111111]">{lessonPct.toFixed(0)}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F3EFE9]">
                <div className="h-full rounded-full bg-[#036F65]" style={{ width: `${lessonPct}%` }} />
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between font-medium">
                <span className="text-[#334155]">{completedExercisesTotal}/{allLessons.length} Bài tập đã hoàn thành</span>
                <span className="font-bold text-[#111111]">{exercisePct.toFixed(0)}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F3EFE9]">
                <div className="h-full rounded-full bg-[#036F65]" style={{ width: `${exercisePct}%` }} />
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>

    {/* Replay Real Session Recording Modal */}
    {videoModal && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141414]/75 p-4 backdrop-blur-sm">
        <div className="w-full max-w-4xl overflow-hidden rounded-2xl border border-[#E8E2D9] bg-white shadow-2xl">
          <div className="flex items-center justify-between gap-3 border-b border-[#EDF1F5] px-5 py-3.5">
            <div>
              <p className="text-[14px] font-bold text-[#1E293B]">
                {course.title} · {videoModal.lessonTitle}
              </p>
              <p className="text-[11.5px] text-[#64748B]">
                Giáo viên: {course.teacherName}
                {videoModal.sessionDate ? ` · Buổi học ngày ${videoModal.sessionDate}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setVideoModal(null)}
              className="rounded-lg border border-[#E8E3DA] px-3 py-1.5 text-xs font-semibold text-[#64748B] hover:bg-slate-50"
            >
              ✕ Đóng video
            </button>
          </div>
          <div className="bg-black p-4">
            {videoModal.recordUrl.startsWith('blob:') ||
              videoModal.recordUrl.endsWith('.webm') ||
              videoModal.recordUrl.endsWith('.mp4') ? (
              resolvedVideoUrl ? (
                <video src={resolvedVideoUrl} controls autoPlay className="mx-auto max-h-[480px] w-full rounded-lg" />
              ) : (
                <div className="py-12 text-center text-xs text-slate-300">Đang tải bản ghi buổi học...</div>
              )
            ) : (
              <div className="py-12 text-center text-sm text-white">
                <p className="mb-3">Record buổi học được lưu tại liên kết ngoài:</p>
                <a
                  href={resolvedVideoUrl || videoModal.recordUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block rounded-lg bg-[#036F65] px-4 py-2 text-xs font-semibold text-white hover:bg-[#025A52]"
                >
                  Mở video Record ↗
                </a>
              </div>
            )}
          </div>
        </div>
      </div>
    )}

    {/* Lesson AI Speaking Coach Modal */}
    {speakingModal && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141414]/75 p-4 backdrop-blur-sm">
        <div className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-3xl bg-[#FAF8F5] p-5 shadow-2xl">
          <AiSpeakingCoachPanel
            lessonContext={{
              courseTitle: course.title,
              unitTitle: speakingModal.unitTitle,
              lessonTitle: speakingModal.lessonTitle,
            }}
            onClose={() => setSpeakingModal(null)}
          />
        </div>
      </div>
    )}
  </div>;
}

function InputField({ label, placeholder, type = 'text', icon }: { label: string; placeholder: string; type?: string; icon?: IconName }) {
  return <label className="block"><span className="mb-2 block text-[12px] font-semibold text-[#334155]">{label}</span><span className="relative block">{icon && <Icon name={icon} size={16} className="absolute left-3.5 top-3.5 text-[#94A3B8]" />}<input type={type} placeholder={placeholder} className={`h-11 w-full rounded-lg border border-[#D7E0EA] bg-white px-3.5 text-[13px] outline-none placeholder:text-[#94A3B8] focus:border-[#18181B] focus:ring-2 focus:ring-teal-100 ${icon ? 'pl-10' : ''}`} /></span></label>;
}

async function compressAvatarToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Tệp ảnh không hợp lệ.'));
      img.onload = () => {
        const maxSide = 256;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Không thể xử lý ảnh.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

function Settings({ onNotice }: { onNotice?: (msg: string) => void }) {
  const { user, updateUser } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState((user as { phone?: string } | null)?.phone || '');
  const [avatarPreview, setAvatarPreview] = useState(user?.avatarUrl || '');
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  useEffect(() => {
    setAvatarPreview(user?.avatarUrl || '');
  }, [user?.avatarUrl]);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setStatusMsg({ type: 'err', text: 'Ảnh đại diện không được vượt quá 2 MB.' });
      return;
    }
    setSavingAvatar(true);
    try {
      const dataUrl = await compressAvatarToDataUrl(file);
      setAvatarPreview(dataUrl);
      const updated = await apiRequest<NonNullable<typeof user>>('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ avatarUrl: dataUrl }),
      });
      updateUser({ ...user, ...updated, avatarUrl: updated.avatarUrl || dataUrl });
      setStatusMsg({ type: 'ok', text: 'Đã lưu ảnh đại diện.' });
      onNotice?.('Đã lưu ảnh đại diện.');
    } catch (err) {
      setAvatarPreview(user?.avatarUrl || '');
      const msg = err instanceof Error ? err.message : 'Không thể lưu ảnh đại diện.';
      setStatusMsg({ type: 'err', text: msg });
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setStatusMsg({ type: 'err', text: 'Họ và tên không được để trống.' });
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await apiRequest<NonNullable<typeof user>>('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ fullName: fullName.trim(), phone: phone.trim() }),
      });
      updateUser({ ...user, ...updated });
      setStatusMsg({ type: 'ok', text: 'Đã lưu thông tin cá nhân.' });
      onNotice?.('Đã lưu thông tin cá nhân.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể lưu thông tin cá nhân.';
      setStatusMsg({ type: 'err', text: msg });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      setStatusMsg({ type: 'err', text: 'Mật khẩu mới tối thiểu 6 ký tự.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setStatusMsg({ type: 'err', text: 'Xác nhận mật khẩu không khớp.' });
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setStatusMsg({ type: 'ok', text: 'Đã kiểm tra hợp lệ. Liên hệ Quản trị viên để đồng bộ đổi mật khẩu hệ thống.' });
  };

  return (
    <div className="w-full space-y-5">
      {statusMsg && (
        <div
          role="status"
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-[13px] font-medium ${statusMsg.type === 'ok'
            ? 'border-teal-200 bg-[#EAF2FC] text-[#111111]'
            : 'border-red-200 bg-red-50 text-red-600'
            }`}
        >
          <span>{statusMsg.text}</span>
          <button type="button" onClick={() => setStatusMsg(null)} className="font-bold">×</button>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-4">
          <Card className="overflow-hidden border-[#E8E2D9]">
            <div className="h-20 bg-[#036F65]" />
            <div className="px-5 pb-5 text-center">
              <label className="group relative -mt-10 inline-flex cursor-pointer">
                <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-[#EAF2FC] text-2xl font-bold text-[#111111] shadow-md">
                  {avatarPreview ? (
                    <img src={avatarPreview} alt="Avatar" className="h-full w-full object-cover" />
                  ) : (
                    (user?.fullName || 'H').charAt(0).toUpperCase()
                  )}
                </div>
                <span className="absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#036F65] text-white shadow-sm transition group-hover:scale-105">
                  <Icon name="camera" size={13} />
                </span>
                <input type="file" accept="image/png,image/jpeg,image/webp" disabled={savingAvatar} className="hidden" onChange={handleAvatarChange} />
              </label>

              <h3 className="mt-2.5 text-[16px] font-bold text-[#1E293B]">{fullName || user?.fullName || 'Học viên'}</h3>
              <p className="mt-0.5 text-[12px] text-[#64748B]">{user?.email || 'student@educonnect.vn'}</p>

              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <span className="rounded-full bg-[#EAF2FC] px-3 py-1 text-[11px] font-semibold text-[#111111]">
                  Học viên EduConnect
                </span>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
                  Đang hoạt động
                </span>
              </div>
            </div>
          </Card>

          <TelegramSettings />
        </div>

        <div className="space-y-4 lg:col-span-8">
          <Card className="border-[#E8E2D9] p-5">
            <div className="mb-4 flex items-center gap-2.5 border-b border-[#EDF1F5] pb-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF2FC] text-[#111111]">
                <Icon name="user" size={16} />
              </span>
              <div>
                <h3 className="text-[15px] font-bold text-[#111111]">Thông tin cá nhân</h3>
                <p className="text-[11.5px] text-[#64748B]">Cập nhật họ tên và số điện thoại liên hệ.</p>
              </div>
            </div>
            <form onSubmit={handleSaveProfile} className="space-y-3.5">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <label className="block">
                  <span className="mb-1.5 block text-[12px] font-semibold text-[#334155]">Họ và tên</span>
                  <input
                    value={fullName}
                    onChange={e => setFullName(e.target.value)}
                    placeholder="Nhập họ và tên"
                    className="h-10 w-full rounded-xl border border-[#D7E0EA] bg-white px-3.5 text-[13px] outline-none focus:border-[#18181B] focus:ring-2 focus:ring-teal-100"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-[12px] font-semibold text-[#334155]">Email đăng nhập</span>
                  <input
                    value={user?.email || ''}
                    readOnly
                    className="h-10 w-full cursor-not-allowed rounded-xl border border-[#E8E3DA] bg-[#F8F6F2] px-3.5 text-[13px] text-[#64748B] outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-[12px] font-semibold text-[#334155]">Số điện thoại</span>
                  <input
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    placeholder="Nhập số điện thoại"
                    className="h-10 w-full rounded-xl border border-[#D7E0EA] bg-white px-3.5 text-[13px] outline-none focus:border-[#18181B] focus:ring-2 focus:ring-teal-100"
                  />
                </label>
              </div>
              <div className="flex justify-end">
                <button type="submit" className="inline-flex h-9 items-center justify-center rounded-full bg-gradient-to-r from-[#AED6FF] to-[#177A65] px-5 text-[12.5px] font-bold text-white shadow-xs transition hover:from-[#141414] hover:to-[#141414]">
                  Lưu thông tin
                </button>
              </div>
            </form>
          </Card>

          <Card className="border-[#E8E2D9] p-5">
            <div className="mb-4 flex items-center gap-2.5 border-b border-[#EDF1F5] pb-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF2FC] text-[#111111]">
                <Icon name="lock" size={16} />
              </span>
              <div>
                <h3 className="text-[15px] font-bold text-[#111111]">Bảo mật &amp; Mật khẩu</h3>
                <p className="text-[11.5px] text-[#64748B]">Thay đổi mật khẩu định kỳ để bảo vệ tài khoản.</p>
              </div>
            </div>
            <form onSubmit={handleChangePassword} className="space-y-3.5">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <label className="block">
                  <span className="mb-1.5 block text-[12px] font-semibold text-[#334155]">Mật khẩu hiện tại</span>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={e => setCurrentPassword(e.target.value)}
                    placeholder="••••••"
                    className="h-10 w-full rounded-xl border border-[#D7E0EA] bg-white px-3.5 text-[13px] outline-none focus:border-[#18181B] focus:ring-2 focus:ring-teal-100"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-[12px] font-semibold text-[#334155]">Mật khẩu mới</span>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    placeholder="Tối thiểu 6 ký tự"
                    className="h-10 w-full rounded-xl border border-[#D7E0EA] bg-white px-3.5 text-[13px] outline-none focus:border-[#18181B] focus:ring-2 focus:ring-teal-100"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-[12px] font-semibold text-[#334155]">Xác nhận mật khẩu</span>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    placeholder="Nhập lại mật khẩu mới"
                    className="h-10 w-full rounded-xl border border-[#D7E0EA] bg-white px-3.5 text-[13px] outline-none focus:border-[#18181B] focus:ring-2 focus:ring-teal-100"
                  />
                </label>
              </div>
              <div className="flex justify-end">
                <button type="submit" className="inline-flex h-9 items-center justify-center rounded-full border border-[#111111] bg-white px-5 text-[12.5px] font-bold text-[#111111] transition hover:bg-[#EAF2FC]">
                  Đổi mật khẩu
                </button>
              </div>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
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
  const quickTopics = [
    'Mình cần hỗ trợ đổi lịch học tuần này.',
    'Mình gặp sự cố âm thanh / camera trong Phòng học 1:1.',
    'Mình muốn hỏi thêm về bài tập và điểm số.',
    'Hướng dẫn mình kết nối thông báo Telegram.',
  ];

  return <div className="space-y-5">
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_320px]">
      <div className="flex h-[460px] flex-col overflow-hidden rounded-2xl border border-[#E8E2D9] bg-white shadow-[0_4px_18px_rgba(20,20,20,0.04)]">
        <div className="flex shrink-0 items-center justify-between border-b border-[#E8E2D9] bg-[#F3FAF8] px-5 py-3.5">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#111111] shadow-2xs">
              <Icon name="support" size={18} />
            </span>
            <div>
              <h3 className="text-[14px] font-bold text-[#111111]">Hộp thoại hỗ trợ</h3>
              <p className="text-[11px] text-[#64748B]">Tin nhắn được lưu trong tài khoản của bạn</p>
            </div>
          </div>
          <span className="rounded-full bg-[#036F65] px-2.5 py-0.5 text-[11px] font-bold text-white">{messages.length}</span>
        </div>

        {error && <p role="alert" className="px-5 pt-3 text-xs text-red-600">{error}</p>}

        <div className="flex flex-1 flex-col gap-3 overflow-y-auto bg-[#FAFCFE] p-5">
          {messages.length === 0 ? (
            <div className="m-auto text-center">
              <span className="mx-auto mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF2FC] text-[#111111]">
                <Icon name="support" size={22} />
              </span>
              <p className="text-xs font-semibold text-[#334155]">Chưa có tin nhắn nào</p>
              <p className="mt-1 text-[11.5px] text-[#94A3B8]">Nhập câu hỏi hoặc chọn chủ đề gợi ý bên phải để bắt đầu.</p>
            </div>
          ) : (
            messages.map(m => (
              <div
                key={m.id}
                className={`max-w-[80%] rounded-2xl px-4 py-3 text-[13px] shadow-2xs ${m.senderId === user?.id
                  ? 'self-end bg-[#036F65] text-white'
                  : 'self-start border border-[#E8E2D9] bg-white text-[#1E293B]'
                  }`}
              >
                <p className="leading-relaxed">{m.content}</p>
                <p className={`mt-1 text-[10px] ${m.senderId === user?.id ? 'text-emerald-100/80' : 'text-[#94A3B8]'}`}>
                  {new Date(m.createdAt).toLocaleString('vi-VN')}
                </p>
              </div>
            ))
          )}
        </div>

        <form onSubmit={send} className="shrink-0 border-t border-[#E8E2D9] bg-white p-3.5">
          <div className="flex items-end gap-2 rounded-2xl border border-[#D7E0EA] bg-[#FAFCFE] p-2 focus-within:border-[#036F65]">
            <textarea
              value={draft}
              onChange={e => setDraft(e.target.value)}
              rows={1}
              maxLength={4000}
              placeholder="Nhập nội dung cần hỗ trợ..."
              className="max-h-24 min-h-9 flex-1 resize-y bg-transparent px-2 py-2 text-[12.5px] outline-none placeholder:text-[#94A3B8]"
            />
            <button
              type="submit"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#AED6FF] to-[#177A65] px-4 text-xs font-bold text-white shadow-xs transition hover:from-[#141414] hover:to-[#141414]"
            >
              <Icon name="send" size={14} /> Gửi
            </button>
          </div>
        </form>
      </div>

      <div className="space-y-4">
        <Card className="border-[#E8E2D9] p-5">
          <h3 className="text-[14px] font-bold text-[#111111]">Chủ đề gợi ý nhanh</h3>
          <p className="mt-1 text-[11.5px] text-[#64748B]">Bấm để điền nhanh nội dung vào khung chat:</p>
          <div className="mt-3 space-y-2">
            {quickTopics.map(topic => (
              <button
                key={topic}
                type="button"
                onClick={() => setDraft(topic)}
                className="w-full rounded-xl border border-[#E8E2D9] bg-[#F8F6F2] px-3.5 py-2.5 text-left text-[12px] font-medium text-[#334155] transition hover:border-[#111111]/40 hover:bg-[#EAF2FC] hover:text-[#111111]"
              >
                {topic}
              </button>
            ))}
          </div>
        </Card>

        <Card className="border-[#E8E2D9] bg-[#F3FAF8] p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#111111]">Kênh hỗ trợ khẩn cấp</p>
          <p className="mt-1.5 text-[15px] font-extrabold text-[#111111]">Hotline: 0862 663 466</p>
          <p className="mt-1 text-[11.5px] text-[#475569]">Hỗ trợ kỹ thuật khi vào Phòng học 1:1 và xếp lịch nhanh.</p>
        </Card>
      </div>
    </div>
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
    callHistory: CallHistoryEntry[];
  }>({ attendance: [], sessions: [], submissions: [], notifications: [], leaveRequests: [], reviews: [], callHistory: [] });
  const [error, setError] = useState('');
  const [leaveTarget, setLeaveTarget] = useState<any | null>(null);
  const [leaveReason, setLeaveReason] = useState('');
  const [reviewTarget, setReviewTarget] = useState<any | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  const load = async () => {
    const [attendance, sessions, submissions, notifications, leaveRequests, reviews, callHistory] = await Promise.all([
      apiRequest<any[]>('/student/attendance'),
      apiRequest<any[]>('/student/sessions'),
      apiRequest<any[]>('/student/submissions'),
      apiRequest<any[]>('/student/notifications'),
      apiRequest<any[]>('/student/leave-requests'),
      apiRequest<any[]>('/student/reviews'),
      apiRequest<CallHistoryEntry[]>('/classroom/call-history').catch(() => [] as CallHistoryEntry[]),
    ]);
    setData({ attendance, sessions, submissions, notifications, leaveRequests, reviews, callHistory });
  };
  useEffect(() => { load().catch(e => setError(e instanceof Error ? e.message : 'Không tải được dữ liệu.')); }, []);
  useAutoRefresh(() => load().catch(() => undefined), 5000, true);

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
  const unreadCount = data.notifications.filter(n => !n.read).length;

  const sessionAttendanceItems = data.sessions
    .filter(s => Boolean(s.callStartedAt))
    .map(s => {
      const joined = new Date(s.callStartedAt);
      const timeText = Number.isNaN(joined.getTime())
        ? (s.startTime || '').slice(0, 5)
        : joined.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false });
      const dateText = Number.isNaN(joined.getTime())
        ? (s.sessionDate ? s.sessionDate.split('-').reverse().join('/') : '--')
        : joined.toLocaleDateString('vi-VN');
      return {
        id: `session-${s.id}`,
        courseTitle: s.courseTitle || 'Buổi học 1:1',
        classCode: formatClassCode(s.courseId),
        dateText,
        timeText,
        present: true,
      };
    });

  const sessionDateSet = new Set(sessionAttendanceItems.map(item => `${item.classCode}-${item.dateText}`));
  const manualAttendanceItems = data.attendance
    .map(a => {
      const recorded = new Date(a.recordedAt);
      const dateText = Number.isNaN(recorded.getTime()) ? '--' : recorded.toLocaleDateString('vi-VN');
      const timeText = Number.isNaN(recorded.getTime())
        ? '--:--'
        : recorded.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false });
      return {
        id: `att-${a.id}`,
        courseTitle: a.courseTitle || 'Điểm danh buổi học',
        classCode: a.courseId ? formatClassCode(a.courseId) : 'EC-CLASS',
        dateText,
        timeText,
        present: Boolean(a.present),
      };
    })
    .filter(item => !sessionDateSet.has(`${item.classCode}-${item.dateText}`));

  const attendanceEntries = [...sessionAttendanceItems, ...manualAttendanceItems];
  const presentCount = attendanceEntries.filter(a => a.present).length;
  const attendancePct = attendanceEntries.length ? `${Math.round((presentCount / attendanceEntries.length) * 100)}%` : '--%';
  const gradedSubs = data.submissions.filter(s => s.score != null);
  const avgScore = gradedSubs.length
    ? (gradedSubs.reduce((sum, s) => sum + Number(s.score), 0) / gradedSubs.length).toFixed(1)
    : '--';

  const RecordEmpty = ({ icon, text }: { icon: IconName; text: string }) => (
    <div className="flex flex-col items-center justify-center py-8 text-center">
      <span className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FAF8F5] text-[#94A3B8]">
        <Icon name={icon} size={20} />
      </span>
      <p className="text-xs font-medium text-[#64748B]">{text}</p>
    </div>
  );

  return <div className="space-y-5">
    {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>}

    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {[
        { label: 'Thông báo chưa đọc', value: `${unreadCount}`, sub: `Tổng ${data.notifications.length} thông báo`, icon: 'bell' as IconName, accent: 'text-[#111111]' },
        { label: 'Tỷ lệ chuyên cần', value: attendancePct, sub: `${presentCount}/${attendanceEntries.length} buổi có mặt`, icon: 'check' as IconName, accent: 'text-[#16A34A]' },
        { label: 'Buổi học ghi nhận', value: `${data.sessions.length}`, sub: `${data.leaveRequests.length} yêu cầu xin nghỉ`, icon: 'calendar' as IconName, accent: 'text-[#111111]' },
        { label: 'Điểm TB bài tập', value: avgScore, sub: `${data.submissions.length} lượt đã nộp`, icon: 'file' as IconName, accent: 'text-[#9333EA]' },
      ].map(kpi => (
        <div key={kpi.label} className="flex items-center justify-between rounded-2xl border border-[#E8E2D9] bg-white p-4 shadow-[0_4px_14px_rgba(20,20,20,0.04)] transition hover:border-[#036F65]/40">
          <div>
            <p className="text-[11.5px] font-semibold text-[#64748B]">{kpi.label}</p>
            <p className={`mt-1 text-[24px] font-extrabold tracking-tight ${kpi.accent}`}>{kpi.value}</p>
            <p className="mt-0.5 text-[11px] text-[#94A3B8]">{kpi.sub}</p>
          </div>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#EAF2FC] text-[#111111]">
            <Icon name={kpi.icon} size={20} />
          </span>
        </div>
      ))}
    </div>

    <div className="grid gap-5 xl:grid-cols-2">
      <Card className="overflow-hidden border-[#E8E2D9]">
        <div className="flex items-center justify-between border-b border-[#E8E2D9] bg-[#F3FAF8] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#111111] shadow-2xs"><Icon name="bell" size={16} /></span>
            <h2 className="text-[14px] font-bold text-[#111111]">Thông báo</h2>
          </div>
          <span className="rounded-full bg-[#036F65] px-2.5 py-0.5 text-[11px] font-bold text-white">{data.notifications.length}</span>
        </div>
        <div className="max-h-[420px] overflow-y-auto p-4">
          {data.notifications.length ? (
            <div className="divide-y divide-[#F3EFE9]">
              {data.notifications.map(n => (
                <div key={n.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div>
                    <p className="text-[13px] font-semibold text-[#1E293B]">{n.title}</p>
                    <p className="mt-0.5 text-xs text-[#64748B]">{n.message}</p>
                  </div>
                  {!n.read && (
                    <button onClick={() => markRead(n.id)} className="shrink-0 rounded-full bg-[#EAF2FC] px-3 py-1 text-[11px] font-bold text-[#111111] transition hover:bg-[#036F65] hover:text-white">
                      Đã đọc
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : <RecordEmpty icon="bell" text="Chưa có thông báo mới." />}
        </div>
      </Card>

      <Card className="overflow-hidden border-[#E8E2D9]">
        <div className="flex items-center justify-between border-b border-[#E8E2D9] bg-[#F3FAF8] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#111111] shadow-2xs"><Icon name="check" size={16} /></span>
            <h2 className="text-[14px] font-bold text-[#111111]">Chuyên cần</h2>
          </div>
          <span className="rounded-full bg-[#036F65] px-2.5 py-0.5 text-[11px] font-bold text-white">{attendanceEntries.length}</span>
        </div>
        <div className="max-h-[420px] overflow-y-auto p-4">
          {attendanceEntries.length ? (
            <div className="divide-y divide-[#F3EFE9]">
              {attendanceEntries.map(a => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[13px] first:pt-0 last:pb-0">
                  <div>
                    <p className="font-semibold text-[#1E293B]">{a.courseTitle}</p>
                    <p className="mt-0.5 text-[11.5px] text-[#64748B]">
                      Vào lớp lúc <strong className="text-[#334155]">{a.timeText}</strong> · Ngày <strong className="text-[#334155]">{a.dateText}</strong> · Mã lớp: <span className="font-mono font-semibold text-[#111111]">{a.classCode}</span>
                    </p>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${a.present ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>
                    {a.present ? 'Có mặt' : 'Vắng mặt'}
                  </span>
                </div>
              ))}
            </div>
          ) : <RecordEmpty icon="check" text="Chưa có dữ liệu điểm danh." />}
        </div>
      </Card>

      <Card className="overflow-hidden border-[#E8E2D9]">
        <div className="flex items-center justify-between border-b border-[#E8E2D9] bg-[#F3FAF8] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#111111] shadow-2xs"><Icon name="calendar" size={16} /></span>
            <h2 className="text-[14px] font-bold text-[#111111]">Buổi học sắp và đã diễn ra</h2>
          </div>
          <span className="rounded-full bg-[#036F65] px-2.5 py-0.5 text-[11px] font-bold text-white">{data.sessions.length}</span>
        </div>
        <div className="p-4">
          {data.sessions.length ? (
            <div className="divide-y divide-[#F3EFE9]">
              {data.sessions.map(s => (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[13px] first:pt-0 last:pb-0">
                  <div>
                    <p className="font-semibold text-[#1E293B]">{s.courseTitle}</p>
                    <p className="text-xs text-[#64748B]">{s.sessionDate} · {s.startTime} · <span className="font-semibold text-[#111111]">{s.status}</span></p>
                  </div>
                  <div className="flex gap-1.5">
                    {s.status === 'SCHEDULED' && (
                      <button onClick={() => { setLeaveTarget(s); setLeaveReason(''); }} className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100">Xin nghỉ</button>
                    )}
                    {s.status !== 'CANCELLED' && !reviewedSessionIds.has(s.id) && (
                      <button onClick={() => { setReviewTarget(s); setReviewRating(5); setReviewComment(''); }} className="rounded-lg border border-[#111111]/30 bg-[#EAF2FC] px-2.5 py-1 text-[11px] font-semibold text-[#111111] hover:bg-teal-100">Đánh giá</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : <RecordEmpty icon="calendar" text="Chưa có buổi học cụ thể." />}
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#EDF1F5] bg-[#F8F6F2] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF2FC] text-[#111111]"><Icon name="file" size={16} /></span>
            <h2 className="text-[14px] font-bold text-[#1E293B]">Bài đã nộp &amp; Điểm số</h2>
          </div>
          <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#111111] shadow-2xs">{data.submissions.length}</span>
        </div>
        <div className="p-4">
          {data.submissions.length ? (
            <div className="divide-y divide-[#F3EFE9]">
              {data.submissions.map(s => (
                <div key={s.id} className="flex items-center justify-between gap-3 py-2.5 text-[13px] first:pt-0 last:pb-0">
                  <div>
                    <p className="font-semibold text-[#1E293B]">Lần nộp #{s.attemptNo}</p>
                    {s.feedback && <p className="text-xs text-[#64748B]">{s.feedback}</p>}
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${s.score == null ? 'bg-amber-50 text-amber-700' : 'bg-[#EAF2FC] text-[#111111]'}`}>
                    {s.score == null ? 'Chờ chấm' : `Điểm ${s.score}`}
                  </span>
                </div>
              ))}
            </div>
          ) : <RecordEmpty icon="file" text="Chưa có bài nộp nào." />}
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#EDF1F5] bg-[#F8F6F2] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF2FC] text-[#111111]"><Icon name="clock" size={16} /></span>
            <h2 className="text-[14px] font-bold text-[#1E293B]">Yêu cầu xin nghỉ</h2>
          </div>
          <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#111111] shadow-2xs">{data.leaveRequests.length}</span>
        </div>
        <div className="p-4">
          {data.leaveRequests.length ? (
            <div className="divide-y divide-[#F3EFE9]">
              {data.leaveRequests.map(lr => (
                <div key={lr.id} className="py-2.5 text-[13px] first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#1E293B]">{lr.sessionDate} · {lr.courseTitle}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${lr.status === 'APPROVED' ? 'bg-emerald-50 text-emerald-700' : lr.status === 'REJECTED' ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-700'}`}>
                      {lr.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#64748B]">{lr.reason}{lr.reviewNote ? ` — Phản hồi: ${lr.reviewNote}` : ''}</p>
                </div>
              ))}
            </div>
          ) : <RecordEmpty icon="clock" text="Chưa có yêu cầu xin nghỉ nào." />}
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#EDF1F5] bg-[#F8F6F2] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF2FC] text-[#111111]"><Icon name="message" size={16} /></span>
            <h2 className="text-[14px] font-bold text-[#1E293B]">Đánh giá buổi học đã gửi</h2>
          </div>
          <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#111111] shadow-2xs">{data.reviews.length}</span>
        </div>
        <div className="p-4">
          {data.reviews.length ? (
            <div className="divide-y divide-[#F3EFE9]">
              {data.reviews.map(r => (
                <div key={r.id} className="py-2.5 text-[13px] first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#1E293B]">{r.sessionDate} · {r.courseTitle}</span>
                    <span className="text-amber-500">{'★'.repeat(r.rating)}</span>
                  </div>
                  {r.comment && <p className="mt-1 text-xs text-[#64748B]">{r.comment}</p>}
                </div>
              ))}
            </div>
          ) : <RecordEmpty icon="message" text="Chưa có đánh giá nào." />}
        </div>
      </Card>

      {demoCourseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-5xl">
            <EduConnectDemoVideoPlayer
              courseTitle={demoCourseModal.courseTitle}
              levelName={demoCourseModal.levelName}
              teacherName={demoCourseModal.teacherName}
              onClose={() => setDemoCourseModal(null)}
              onConsult={() => {
                const target = demoCourseModal;
                setDemoCourseModal(null);
                setSelectedCourseId(target.courseId);
                void handleStripePayment(target.courseTitle, target.slotIds, target.courseId);
              }}
            />
          </div>
        </div>
      )}
    </div>

    {leaveTarget && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
        <Card className="w-full max-w-md p-6">
          <h3 className="text-base font-bold">Xin nghỉ buổi học ({leaveTarget.sessionDate})</h3>
          <p className="mt-1 text-xs text-slate-500">{leaveTarget.courseTitle} · {leaveTarget.startTime}</p>
          <textarea rows={3} value={leaveReason} onChange={e => setLeaveReason(e.target.value)} placeholder="Nhập lý do xin nghỉ..." className="mt-3 w-full rounded-lg border border-slate-200 p-2.5 text-sm outline-none focus:border-[#18181B]" />
          <div className="mt-4 flex justify-end gap-2">
            <button onClick={() => setLeaveTarget(null)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium">Hủy</button>
            <button onClick={submitLeave} disabled={!leaveReason.trim()} className="rounded-lg bg-[#036F65] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">Gửi yêu cầu</button>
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
          <textarea rows={3} value={reviewComment} onChange={e => setReviewComment(e.target.value)} placeholder="Nhận xét về buổi học (không bắt buộc)..." className="mt-3 w-full rounded-lg border border-slate-200 p-2.5 text-sm outline-none focus:border-[#18181B]" />
          <div className="mt-4 flex justify-end gap-2">
            <button onClick={() => setReviewTarget(null)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium">Đóng</button>
            <button onClick={submitReview} className="rounded-lg bg-[#036F65] px-3 py-1.5 text-xs font-semibold text-white">Gửi đánh giá</button>
          </div>
        </Card>
      </div>
    )}
  </div>;
}

export default function StudentPortal({ onLogout }: { onLogout?: () => void }) {
  const { user } = useAuth();
  const initialStripePage: Page = (() => {
    const params = new URLSearchParams(window.location.search);
    return params.has('stripe_session_id') || params.has('stripe_cancel') ? 'buy_courses' : 'dashboard';
  })();
  const { page, navigate: setPage, goBack, reset: resetPage, canGoBack } = usePageNavigation<Page>(initialStripePage);
  const navigatePage = setPage;
  const [availableSlots, setAvailableSlots] = useState<StudentScheduleSlot[]>([]);
  const [mySlots, setMySlots] = useState<StudentScheduleSlot[]>([]);
  const [myCourses, setMyCourses] = useState<StudentCourseItem[]>([]);
  const [notifications, setNotifications] = useState<StudentNotificationItem[]>([]);
  const [activeRoomSlot, setActiveRoomSlot] = useState<StudentScheduleSlot | null>(null);
  const [sessions, setSessions] = useState<ClassroomSession[]>([]);
  const [activeRoomSession, setActiveRoomSession] = useState<ClassroomSession | null>(null);
  const [inCall, setInCall] = useState(false);
  const [callHistory, setCallHistory] = useState<CallHistoryEntry[]>([]);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [scheduleCourseFilter, setScheduleCourseFilter] = useState('');
  const [justEndedCall, setJustEndedCall] = useState<{ courseId?: string; courseTitle: string; durationSeconds: number } | null>(() => {
    try {
      const raw = localStorage.getItem('educonnect_last_completed_call');
      return raw ? (JSON.parse(raw) as { courseId?: string; courseTitle: string; durationSeconds: number }) : null;
    } catch {
      return null;
    }
  });
  const saveLastCompletedCall = (val: { courseId?: string; courseTitle: string; durationSeconds: number } | null) => {
    setJustEndedCall(val);
    try {
      if (val) localStorage.setItem('educonnect_last_completed_call', JSON.stringify(val));
      else localStorage.removeItem('educonnect_last_completed_call');
    } catch {
      // ignore storage errors
    }
  };
  const [openCourseRequest, setOpenCourseRequest] = useState<{ courseId?: string; courseTitle?: string; tab: 'Bài học' | 'Bài tập' } | null>(null);

  const loadSchedules = async (silent = false) => {
    try {
      const [avail, mine, coursesData, sessionData, history, notifsData] = await Promise.all([
        apiRequest<StudentScheduleSlot[]>('/student/schedules/available'),
        apiRequest<StudentScheduleSlot[]>('/student/schedules/mine'),
        apiRequest<StudentCourseItem[]>('/student/courses'),
        apiRequest<ClassroomSession[]>('/student/sessions'),
        apiRequest<CallHistoryEntry[]>('/classroom/call-history'),
        apiRequest<StudentNotificationItem[]>('/student/notifications').catch(() => [] as StudentNotificationItem[]),
      ]);
      setAvailableSlots(avail);
      setMySlots(mine);
      setMyCourses(coursesData);
      setSessions(sessionData);
      setCallHistory(history);
      setNotifications(notifsData);
    } catch (err) {
      if (!silent) {
        setNotice(err instanceof Error ? err.message : 'Không tải được thời khóa biểu.');
      }
    }
  };

  useEffect(() => {
    loadSchedules();
  }, []);

  useAutoRefresh(() => loadSchedules(true), 5000, !inCall);

  const handleMarkAllNotificationsRead = async () => {
    try {
      await apiRequest('/student/notifications/read-all', { method: 'PATCH' });
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    } catch {
      // Ignore errors
    }
  };

  const handleSendLeaveRequest = async (
    slotIds: string[],
    reason: string,
    summary: string,
    items?: { slotId: string; date: string }[],
  ) => {
    try {
      await apiRequest('/student/schedules/leave', {
        method: 'POST',
        body: JSON.stringify({ slotIds, items, reason }),
      });
      await loadSchedules();
      setNotice(summary);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không thể gửi phiếu xin nghỉ.');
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
      setNotice(
        paymentRef
          ? `Đã thanh toán Stripe & gửi yêu cầu đăng ký khóa "${courseTitle}" (${daysSummary})! Vui lòng chờ Admin duyệt.`
          : `Đã đăng ký lịch học cho khóa "${courseTitle}" (${daysSummary})!`,
      );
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

  const upcomingRoomSessions: ClassroomSession[] = (() => {
    const real = sessions.filter(s => isUpcomingClassroomSession(s)).sort(compareClassSessions);
    const seenKeys = new Set(real.map(s => `${s.slotId}-${s.sessionDate}`));
    const endedOrCompletedKeys = new Set(
      sessions
        .filter(s => s.status !== 'SCHEDULED' || Boolean(s.callEndedAt))
        .map(s => `${s.slotId}-${s.sessionDate}`),
    );
    const booked = approvedMySlots.filter(s => s.status === 'BOOKED');
    if (booked.length === 0) return real;
    const dayIndexMap: Record<string, number> = {
      SUNDAY: 0, 'CHỦ NHẬT': 0,
      MONDAY: 1, 'THỨ HAI': 1, 'THỨ 2': 1,
      TUESDAY: 2, 'THỨ BA': 2, 'THỨ 3': 2,
      WEDNESDAY: 3, 'THỨ TƯ': 3, 'THỨ 4': 3,
      THURSDAY: 4, 'THỨ NĂM': 4, 'THỨ 5': 4,
      FRIDAY: 5, 'THỨ SÁU': 5, 'THỨ 6': 5,
      SATURDAY: 6, 'THỨ BẢY': 6, 'THỨ 7': 6,
    };
    const generated: ClassroomSession[] = [];
    const today = new Date();
    for (let offset = 0; offset < 28 && real.length + generated.length < 8; offset++) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
      const dow = d.getDay();
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const dateStr = `${yyyy}-${mm}-${dd}`;
      for (const slot of booked) {
        const targetDow = dayIndexMap[(slot.dayOfWeek || '').trim().toUpperCase()];
        if (targetDow !== dow) continue;
        const key = `${slot.id}-${dateStr}`;
        if (seenKeys.has(key) || endedOrCompletedKeys.has(key)) continue;
        const candidate: ClassroomSession = {
          id: `${slot.id}-${dateStr}`,
          slotId: slot.id,
          courseId: slot.courseId,
          courseTitle: slot.courseTitle,
          teacherName: slot.teacherName,
          studentId: slot.studentId ?? undefined,
          studentName: slot.studentName ?? undefined,
          sessionDate: dateStr,
          startTime: slot.startTime.length === 5 ? `${slot.startTime}:00` : slot.startTime,
          endTime: slot.endTime.length === 5 ? `${slot.endTime}:00` : slot.endTime,
          status: 'SCHEDULED',
        };
        if (isUpcomingClassroomSession(candidate)) {
          generated.push(candidate);
        }
      }
    }
    return [...real, ...generated].sort(compareClassSessions).slice(0, 6);
  })();

  const currentRoomSession = activeRoomSession ?? upcomingRoomSessions[0] ?? null;
  const currentRoomSlot = approvedMySlots.find(s => s.id === currentRoomSession?.slotId)
    ?? activeRoomSlot
    ?? approvedMySlots.find(s => s.status === 'BOOKED')
    ?? null;

  const enterClassroom = (slot: StudentScheduleSlot) => {
    const session = sessions
      .filter(s => s.slotId === slot.id && isUpcomingClassroomSession(s))
      .sort(compareClassSessions)[0] ?? null;
    setActiveRoomSlot(slot);
    setActiveRoomSession(session);
    setInCall(true);
    setNotice('');
    navigatePage('classroom');
  };

  return <div className={`bg-[#FAF8F5] text-[#1E293B] ${page === 'classroom' && inCall ? 'h-screen overflow-hidden' : 'min-h-screen'}`}>
    <Sidebar page={page} setPage={(next) => { if (next === 'classroom') setInCall(false); navigatePage(next); }} onLogout={onLogout} />
    <Header
      title={pageTitles[page]}
      onBack={goBack}
      canGoBack={canGoBack}
      notifications={notifications}
      onMarkAllRead={handleMarkAllNotificationsRead}
    />
    <main className={`ml-[252px] ${page === 'classroom' && inCall ? 'h-screen overflow-hidden pt-[92px]' : 'h-screen overflow-hidden px-4 pb-3 pt-[100px]'}`}>
      <div className={page === 'classroom' && inCall ? 'h-full overflow-y-auto p-3' : 'h-full overflow-hidden rounded-3xl border border-[#E8E2D9] bg-gradient-to-b from-[#F4FAF8] via-[#F7FBF9] to-[#F1F7F5] shadow-[0_12px_32px_rgba(20,20,20,0.06)]'}>
        <div className={page === 'classroom' && inCall ? 'h-full' : 'h-full overflow-y-auto p-6'}>
          {notice && (
            <div role="status" className="mb-5 flex items-center justify-between gap-4 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-[13px] text-[#111111]">
              <span>{notice}</span>
              <button onClick={() => setNotice('')} className="font-semibold">×</button>
            </div>
          )}
          {page === 'dashboard' && (
            <Dashboard
              studentName={user?.fullName || 'Học viên'}
              setPage={setPage}
              onEnterClassroom={enterClassroom}
              onEnterSession={(session) => {
                setActiveRoomSession(session);
                setNotice('');
                setInCall(isWithinClassroomWindow(session));
                navigatePage('classroom');
              }}
              mySlots={approvedMySlots}
              upcomingSessions={upcomingRoomSessions}
              allSessions={sessions}
              enrolledCourses={myCourses.filter(c => c.enrolled)}
              onSendLeaveRequest={handleSendLeaveRequest}
            />
          )}
          {page === 'schedule' && (
            <Schedule
              availableSlots={availableSlots}
              mySlots={approvedMySlots}
              pendingSlots={pendingMySlots}
              enrolledCourseIds={myCourses.filter(c => c.enrolled).map(c => c.id)}
              onBookCourse={handleBookCourse}
              onCancel={handleCancelBooking}
              onGoToBuyCourses={() => navigatePage('buy_courses')}
              busy={busy}
            />
          )}
          {page === 'buy_courses' && (
            <BuyCourses
              studentName={user?.fullName || 'Học viên'}
              availableSlots={availableSlots}
              mySlots={approvedMySlots}
              enrolledCourseIds={myCourses.filter(c => c.enrolled).map(c => c.id)}
              initialCourseFilter={scheduleCourseFilter}
              onBookCourse={handleBookCourse}
              busy={busy}
            />
          )}
          {page === 'courses' && (
            <Courses
              mySlots={approvedMySlots}
              availableSlots={availableSlots}
              sessions={sessions}
              initialCourses={myCourses}
              setPage={setPage}
              onSelectCourseToBuy={(courseId) => { setScheduleCourseFilter(courseId); navigatePage('buy_courses'); }}
              openCourseRequest={openCourseRequest}
              onClearOpenRequest={() => setOpenCourseRequest(null)}
              onExerciseNotice={setNotice}
            />
          )}
          {page === 'classroom' && (
            inCall && (currentRoomSession || currentRoomSlot) ? (
              <LiveClassroom
                roomId={currentRoomSession?.id || currentRoomSlot?.id || ''}
                role="STUDENT"
                selfName={user?.fullName || 'Học viên'}
                peerName={currentRoomSession?.teacherName || currentRoomSlot?.teacherName || 'Giáo viên'}
                courseTitle={currentRoomSession?.courseTitle || currentRoomSlot?.courseTitle || 'Phòng học 1:1'}
                onLeave={(summary: CallEndSummary) => {
                  setInCall(false);
                  setActiveRoomSession(null);
                  setActiveRoomSlot(null);
                  saveLastCompletedCall({
                    courseId: currentRoomSession?.courseId || currentRoomSlot?.courseId,
                    courseTitle: currentRoomSession?.courseTitle || currentRoomSlot?.courseTitle || 'Buổi học 1:1',
                    durationSeconds: summary.durationSeconds,
                  });
                  Promise.all([
                    apiRequest<CallHistoryEntry[]>('/classroom/call-history'),
                    apiRequest<ClassroomSession[]>('/student/sessions'),
                  ]).then(([history, sessionData]) => { setCallHistory(history); setSessions(sessionData); }).catch(() => undefined);
                  setNotice('Đã kết thúc buổi học. Hãy chuyển sang làm bài tập để hệ thống chấm điểm & gửi về cho Phụ huynh!');
                }}
              />
            ) : (
              <div className="space-y-5">
                {justEndedCall && (
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-gradient-to-r from-[#FCE08B] to-[#F3FAF8] p-5 shadow-xs">
                    <div>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#036F65] px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-white">
                        Hoàn thành buổi học 1:1
                      </span>
                      <h3 className="mt-2 text-[16px] font-bold text-[#111111]">
                        {justEndedCall.courseTitle} ({String(Math.floor(justEndedCall.durationSeconds / 60)).padStart(2, '0')}:{String(justEndedCall.durationSeconds % 60).padStart(2, '0')})
                      </h3>
                      <p className="mt-1 text-[12.5px] text-[#475569]">
                        Bước tiếp theo: Làm bài tập thực hành của khóa học để chấm điểm &amp; tự động gửi kết quả về cho Phụ huynh.
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => saveLastCompletedCall(null)}
                        className="rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#475569] hover:bg-slate-50"
                      >
                        Ẩn
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenCourseRequest({
                            courseId: justEndedCall.courseId,
                            courseTitle: justEndedCall.courseTitle,
                            tab: 'Bài tập',
                          });
                          navigatePage('courses');
                        }}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#036F65] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#036F65]"
                      >
                        📝 Làm bài tập ngay <Icon name="arrow" size={14} />
                      </button>
                    </div>
                  </div>
                )}
                <CallHistoryPanel
                  role="STUDENT"
                  history={callHistory}
                  hasActiveSchedule={Boolean(currentRoomSession || currentRoomSlot)}
                  canStartCall={Boolean(currentRoomSession && isWithinClassroomWindow(currentRoomSession))}
                  callWindowMessage={
                    currentRoomSession
                      ? `Phòng học mở trước giờ bắt đầu 15 phút · ${describeClassSession(currentRoomSession)}`
                      : currentRoomSlot
                        ? 'Lịch cố định đã được ghi nhận. Nút sẽ sáng lên khi đến giờ buổi học.'
                        : undefined
                  }
                  activeCourseTitle={currentRoomSession?.courseTitle || currentRoomSlot?.courseTitle || 'Phòng học 1:1'}
                  activePeerName={currentRoomSession?.teacherName || currentRoomSlot?.teacherName || 'Giáo viên'}
                  activeScheduleText={
                    currentRoomSession
                      ? describeClassSession(currentRoomSession)
                      : currentRoomSlot
                        ? `${currentRoomSlot.dayOfWeek} · ${currentRoomSlot.startTime} - ${currentRoomSlot.endTime}`
                        : undefined
                  }
                  upcomingSessions={upcomingRoomSessions}
                  onJoinSession={(session) => {
                    setActiveRoomSession(session);
                    if (isWithinClassroomWindow(session)) {
                      setNotice('');
                      setInCall(true);
                    }
                  }}
                  onStartCall={() => {
                    if (currentRoomSession && isWithinClassroomWindow(currentRoomSession)) {
                      setNotice('');
                      setInCall(true);
                    }
                  }}
                  onGoToSchedule={() => navigatePage('schedule')}
                  onOpenExercise={(entry) => {
                    setOpenCourseRequest({ courseTitle: entry.courseTitle, tab: 'Bài tập' });
                    navigatePage('courses');
                  }}
                  onBackDashboard={() => resetPage('dashboard')}
                />
              </div>
            )
          )}
          {page === 'ai_solver' && <DocumentAiSolverPanel />}
          {page === 'ai_speaking' && <AiSpeakingCoachPanel />}
          {page === 'settings' && <Settings onNotice={setNotice} />}
          {page === 'support' && <Support />}
          {page === 'records' && <StudentRecords />}
        </div>
      </div>
    </main>
    {!(page === 'classroom' && inCall) && (
      <SupportChatbot
        userName={user?.fullName}
        mySlots={approvedMySlots}
        pendingSlots={pendingMySlots}
        upcomingSessions={upcomingRoomSessions}
        enrolledCourses={myCourses.filter(c => c.enrolled)}
        availableCourseCount={new Set(availableSlots.map(s => s.courseId)).size}
        onNavigate={(target) => navigatePage(target as Page)}
      />
    )}
  </div>;
}
