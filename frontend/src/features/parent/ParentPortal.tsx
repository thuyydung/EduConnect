import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { EduConnectLogo } from '../../components/common/EduConnectLogo';
import { BackButton } from '../../components/common/BackButton';
import { SupportChatbot } from '../../components/common/SupportChatbot';
import { TelegramSettings } from '../../components/common/TelegramSettings';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../services/apiClient';
import { usePageNavigation } from '../../hooks/usePageNavigation';
import { useAutoRefresh } from '../../hooks/useAutoRefresh';

interface ChildItem {
  id: string;
  fullName: string;
  email: string;
}

interface AttendanceItem {
  id: string;
  slotId: string;
  present: boolean;
  excused?: boolean;
  score?: number | null;
  notes?: string | null;
  sessionDate?: string | null;
  courseTitle?: string | null;
  recordedAt: string;
}

interface SubmissionItem {
  id: string;
  lessonId: string;
  lessonTitle: string;
  courseTitle: string;
  attemptNo: number;
  score: number | null;
  feedback: string | null;
  submittedAt: string;
}

interface SessionItem {
  id: string;
  courseId: string;
  lessonId: string | null;
  courseTitle: string;
  lessonTitle: string | null;
  date: string;
  startTime: string;
  endTime: string;
  status: string;
}

interface CourseProgress {
  id: string;
  title: string;
  levelName: string | null;
  teacherName: string;
  totalSessions: number;
  scheduledSessions: number;
  completedSessions: number;
}

interface ChildSummary {
  attendanceRecords: number;
  presentCount: number;
  attendanceRate: number;
  scheduledSessions: number;
  completedSessions: number;
  averageScore: number | null;
  gradedSubmissions: number;
}

interface ParentNotification {
  id: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

type IconName =
  | 'chart'
  | 'book'
  | 'settings'
  | 'logout'
  | 'bell'
  | 'calendar'
  | 'search'
  | 'users'
  | 'arrow'
  | 'check'
  | 'clock'
  | 'message'
  | 'close'
  | 'camera'
  | 'lock'
  | 'user';

function Icon({ name, className = '' }: { name: IconName; className?: string }) {
  const paths: Record<IconName, React.ReactNode> = {
    chart: <><path d="M4 4v16h16M8 15v-4m5 4V7m5 8v-6" /></>,
    book: <><rect x="5" y="3" width="15" height="18" rx="2" /><path d="M5 17h15M9 7h7M9 11h5" /></>,
    settings: <><path d="m9 3-1 3-3 1 1 3-2 2 2 2-1 3 3 1 1 3h6l1-3 3-1-1-3 2-2-2-2 1-3-3-1-1-3Z" /><circle cx="12" cy="12" r="3" /></>,
    logout: <><path d="M10 4H5v16h5m5-12 4 4-4 4m-6-4h10" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M7 3v4m10-4v4M3 11h18" /></>,
    search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></>,
    users: <><circle cx="10" cy="8" r="3" /><path d="M4 21v-3a6 6 0 0 1 12 0v3m1-16a3 3 0 0 1 0 6m2 4a5 5 0 0 1 2 4" /></>,
    arrow: <path d="M5 12h14m-5-5 5 5-5 5" />,
    check: <><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    message: <><path d="M21 14a3 3 0 0 1-3 3H9l-6 4V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3Z" /><path d="M7 8h10M7 12h6" /></>,
    close: <path d="m6 6 12 12M6 18 18 6" />,
    camera: <><path d="M15 7h3l3 3v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3l1-2h6Z" /><circle cx="12" cy="13" r="3.5" /></>,
    lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 20a8 8 0 0 1 16 0" /></>,
  };
  return (
    <svg className={`h-5 w-5 shrink-0 ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

const nav = [
  { title: 'Thống kê chất lượng', icon: 'chart' },
  { title: 'Bảng điểm bài tập', icon: 'book' },
  { title: 'Cài đặt tài khoản', icon: 'settings' },
] as const;

const card = 'rounded-2xl border border-[#E8E2D9] bg-white shadow-[0_6px_20px_rgba(28,80,75,0.04)]';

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

function inDateRange(isoDate: string, from: string, to: string): boolean {
  const day = isoDate.slice(0, 10);
  if (from && day < from) return false;
  if (to && day > to) return false;
  return true;
}

export default function ParentPortal({ onLogout }: { onLogout?: () => void }) {
  const { user, updateUser } = useAuth();
  const { page, navigate: navigatePage, goBack, canGoBack } = usePageNavigation(0);

  const [children, setChildren] = useState<ChildItem[]>([]);
  const [childId, setChildId] = useState('');
  const [courses, setCourses] = useState<CourseProgress[]>([]);
  const [attendance, setAttendance] = useState<AttendanceItem[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [summary, setSummary] = useState<ChildSummary | null>(null);
  const [notificationsList, setNotificationsList] = useState<ParentNotification[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [backendError, setBackendError] = useState('');

  // Filters
  const [courseFilter, setCourseFilter] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');
  const [gradeStatus, setGradeStatus] = useState<'all' | 'graded' | 'pending'>('all');
  const [selectedSubmission, setSelectedSubmission] = useState<SubmissionItem | null>(null);

  // Settings state
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState('');
  const [avatarPreview, setAvatarPreview] = useState(user?.avatarUrl || '');
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const logoutDialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    setFullName(user?.fullName || '');
    setAvatarPreview(user?.avatarUrl || '');
  }, [user?.fullName, user?.avatarUrl]);

  const prevParentSyncRef = useRef<{ unread: number; graded: number } | null>(null);
  const [liveToast, setLiveToast] = useState('');

  useEffect(() => {
    if (!liveToast) return;
    const t = window.setTimeout(() => setLiveToast(''), 5000);
    return () => window.clearTimeout(t);
  }, [liveToast]);

  const loadNotifications = useCallback(async () => {
    try {
      const items = await apiRequest<ParentNotification[]>('/parent/notifications');
      setNotificationsList(items);
      const unread = items.filter(n => !n.read).length;
      if (prevParentSyncRef.current && unread > prevParentSyncRef.current.unread) {
        const latest = items.find(n => !n.read);
        if (latest) setLiveToast(`🔔 ${latest.title}: ${latest.message}`);
      }
      prevParentSyncRef.current = {
        unread,
        graded: prevParentSyncRef.current?.graded ?? 0,
      };
    } catch {
      // Keep quiet on background notification poll
    }
  }, []);

  useEffect(() => {
    apiRequest<ChildItem[]>('/parent/children')
      .then(items => {
        setChildren(items);
        setChildId(prev => prev || items[0]?.id || '');
      })
      .catch(err => setBackendError(err instanceof Error ? err.message : 'Không tải được danh sách học viên liên kết.'));
    void loadNotifications();
  }, [loadNotifications]);

  const loadChildData = useCallback(async (targetChildId: string, silent = false) => {
    if (!targetChildId) return;
    try {
      const [cRes, aRes, sRes, sessRes, sumRes] = await Promise.all([
        apiRequest<CourseProgress[]>(`/parent/children/${targetChildId}/courses`),
        apiRequest<AttendanceItem[]>(`/parent/children/${targetChildId}/attendance`),
        apiRequest<SubmissionItem[]>(`/parent/children/${targetChildId}/submissions`),
        apiRequest<SessionItem[]>(`/parent/children/${targetChildId}/sessions`),
        apiRequest<ChildSummary>(`/parent/children/${targetChildId}/summary`),
      ]);
      setCourses(cRes);
      setAttendance(aRes);
      setSubmissions(sRes);
      setSessions(sessRes);
      setSummary(sumRes);
      setBackendError('');
      const gradedCount = sRes.filter(s => s.score != null).length;
      if (silent && prevParentSyncRef.current && gradedCount > prevParentSyncRef.current.graded) {
        setLiveToast('🔔 Giáo viên vừa chấm điểm bài tập mới cho con!');
      }
      prevParentSyncRef.current = {
        unread: prevParentSyncRef.current?.unread ?? 0,
        graded: gradedCount,
      };
    } catch (err) {
      if (!silent) {
        setBackendError(err instanceof Error ? err.message : 'Không tải được dữ liệu học tập của học viên.');
      }
    }
  }, []);

  useEffect(() => {
    void loadChildData(childId);
  }, [childId, loadChildData]);

  useAutoRefresh(async () => {
    await Promise.all([
      childId ? loadChildData(childId, true) : Promise.resolve(),
      loadNotifications(),
    ]);
  }, 3000, true);

  const markNotificationRead = async (id: string) => {
    try {
      await apiRequest<void>(`/parent/notifications/${id}/read`, { method: 'PATCH' });
      setNotificationsList(prev => prev.map(n => (n.id === id ? { ...n, read: true } : n)));
    } catch {
      // ignore
    }
  };

  const selectedChild = children.find(c => c.id === childId) || null;
  const unreadCount = notificationsList.filter(n => !n.read).length;

  // Filtered datasets
  const filteredCourses = courseFilter ? courses.filter(c => c.id === courseFilter || c.title === courseFilter) : courses;
  const selectedCourseTitle = courses.find(c => c.id === courseFilter)?.title || '';

  const filteredAttendance = attendance.filter(a => inDateRange(a.recordedAt, from, to));
  const filteredSubmissions = submissions.filter(s => {
    if (selectedCourseTitle && s.courseTitle !== selectedCourseTitle) return false;
    if (!inDateRange(s.submittedAt, from, to)) return false;
    if (gradeStatus === 'graded' && s.score == null) return false;
    if (gradeStatus === 'pending' && s.score != null) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      if (!s.lessonTitle.toLowerCase().includes(q) && !s.courseTitle.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const filteredSessions = sessions.filter(s => {
    if (courseFilter && s.courseId !== courseFilter) return false;
    if (!inDateRange(s.date, from, to)) return false;
    return true;
  });

  const upcomingSessions = filteredSessions.filter(s => s.status === 'SCHEDULED').slice(0, 6);

  // KPI calculations (live from filtered data, falling back to backend ChildSummary when unfiltered)
  const isUnfiltered = !courseFilter && !from && !to;
  const presentCount = filteredAttendance.filter(a => a.present).length;
  const attendancePct = isUnfiltered && summary
    ? `${Math.round(summary.attendanceRate)}%`
    : filteredAttendance.length
      ? `${Math.round((presentCount / filteredAttendance.length) * 100)}%`
      : '--%';

  const totalSessionsSum = filteredCourses.reduce((sum, c) => sum + (c.totalSessions || 0), 0);
  const completedSum = filteredCourses.reduce((sum, c) => sum + (c.completedSessions || 0), 0);
  const progressPct = totalSessionsSum > 0 ? `${Math.round((completedSum / totalSessionsSum) * 100)}%` : '--%';

  const gradedFiltered = filteredSubmissions.filter(s => s.score != null);
  const gradedSessionScores = filteredAttendance.filter(a => a.score != null).map(a => Number(a.score));
  const combinedScores = [...gradedFiltered.map(s => Number(s.score)), ...gradedSessionScores];
  const avgScoreText = isUnfiltered && summary && summary.averageScore != null
    ? Number(summary.averageScore).toFixed(1)
    : combinedScores.length
      ? (combinedScores.reduce((sum, sc) => sum + sc, 0) / combinedScores.length).toFixed(1)
      : '--';

  const completedText = isUnfiltered && summary ? String(summary.completedSessions) : String(completedSum);
  const scheduledText = isUnfiltered && summary
    ? String(summary.scheduledSessions)
    : String(filteredCourses.reduce((sum, c) => sum + (c.scheduledSessions || 0), 0));

  const feedbackItems = [
    ...filteredSubmissions
      .filter(s => s.feedback && s.feedback.trim().length > 0)
      .map(s => ({
        id: `sub-${s.id}`,
        lessonTitle: s.lessonTitle,
        courseTitle: s.courseTitle,
        score: s.score,
        feedback: s.feedback || '',
        createdAt: s.submittedAt,
      })),
    ...filteredAttendance
      .filter(a => (a.notes && a.notes.trim().length > 0) || a.score != null)
      .map(a => ({
        id: `att-${a.id}`,
        lessonTitle: a.sessionDate ? `Buổi học ${a.sessionDate}` : 'Nhận xét buổi học 1:1',
        courseTitle: a.courseTitle || 'Lớp học 1:1',
        score: a.score ?? null,
        feedback: a.notes?.trim() || (a.score != null ? `Điểm đánh giá buổi học: ${Number(a.score).toFixed(1)}/10` : ''),
        createdAt: a.recordedAt,
      })),
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const chartSubmissions = [...gradedFiltered].reverse().slice(-8);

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
      updateUser({ ...user!, ...updated, avatarUrl: updated.avatarUrl || dataUrl });
      setStatusMsg({ type: 'ok', text: 'Đã lưu ảnh đại diện.' });
    } catch (err) {
      setAvatarPreview(user?.avatarUrl || '');
      setStatusMsg({ type: 'err', text: err instanceof Error ? err.message : 'Không thể lưu ảnh đại diện.' });
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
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
      updateUser({ ...user!, ...updated });
      setStatusMsg({ type: 'ok', text: 'Đã cập nhật thông tin tài khoản.' });
    } catch (err) {
      setStatusMsg({ type: 'err', text: err instanceof Error ? err.message : 'Không thể lưu thông tin tài khoản.' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      setStatusMsg({ type: 'err', text: 'Mật khẩu mới tối thiểu 8 ký tự.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setStatusMsg({ type: 'err', text: 'Xác nhận mật khẩu không khớp.' });
      return;
    }
    setChangingPassword(true);
    try {
      await apiRequest<void>('/auth/password', {
        method: 'PATCH',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setStatusMsg({ type: 'ok', text: 'Đổi mật khẩu thành công.' });
    } catch (err) {
      setStatusMsg({ type: 'err', text: err instanceof Error ? err.message : 'Không đổi được mật khẩu.' });
    } finally {
      setChangingPassword(false);
    }
  };

  const pageTitle = page === 0 ? 'Thống kê chất lượng học viên' : page === 1 ? 'Bảng điểm bài tập từng buổi' : 'Cài đặt tài khoản';
  const parentInitial = (user?.fullName || 'P').trim().charAt(0).toUpperCase();

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F3EFE9] font-sans text-[#1E293B]">
      {/* Desktop Sidebar */}
      <aside className="fixed bottom-3 left-3 top-3 z-30 hidden w-[236px] flex-col rounded-3xl border border-[#E8E2D9] bg-white shadow-[0_8px_24px_rgba(28,80,75,0.06)] md:flex">
        <a
          href="#"
          onClick={event => { event.preventDefault(); navigatePage(0); }}
          aria-label="EduConnect - trang tổng quan phụ huynh"
          className="flex h-[88px] items-center px-7 focus-visible:ring-2"
        >
          <EduConnectLogo subtitle="Phụ huynh" />
        </a>

        <div className="px-4 pt-3">
          <nav className="space-y-1.5">
            {nav.map((item, i) => (
              <button
                key={item.title}
                onClick={() => { navigatePage(i); setStatusMsg(null); }}
                aria-current={page === i ? 'page' : undefined}
                className={`flex h-11 w-full items-center gap-3 rounded-xl px-3.5 text-left text-[13px] font-semibold transition ${
                  page === i ? 'bg-[#EAF2FC] text-[#111111]' : 'text-[#64748B] hover:bg-slate-50 hover:text-[#1E293B]'
                }`}
              >
                <Icon name={item.icon} />
                <span className="truncate">{item.title}</span>
                {page === i && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#111111]" />}
              </button>
            ))}
          </nav>
        </div>

        <div className="mx-4 mt-auto mb-5 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={() => logoutDialog.current?.showModal()}
            className="flex h-10 w-full items-center gap-3 rounded-xl px-3.5 text-[13px] font-semibold text-red-600 transition hover:bg-red-50"
          >
            <Icon name="logout" />
            <span>Đăng xuất</span>
          </button>
          <p className="mt-3 px-3.5 text-[11px] text-[#94A3B8]">Đồng hành cùng sự tiến bộ của con</p>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex h-screen flex-col overflow-hidden md:ml-[252px]">
        <div className="sticky top-0 z-20 bg-[#F3EFE9] px-4 pt-3">
          <header className="flex min-h-[76px] flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E8E2D9] bg-white/95 px-6 py-3 shadow-[0_8px_24px_rgba(28,80,75,0.05)] backdrop-blur-xl lg:px-8">
            <div className="flex min-w-0 items-center gap-3.5">
              <BackButton onClick={goBack} disabled={!canGoBack} />
              <div className="min-w-0">
                <h1 className="truncate text-[18px] font-bold tracking-tight text-[#1E293B]">{pageTitle}</h1>
                <div className="flex items-center gap-1.5 truncate text-[12px] text-[#64748B]">
                  <span>Dashboard</span>
                  <span>&rsaquo;</span>
                  <span className="truncate font-medium text-[#111111]">{nav[page].title}</span>
                </div>
              </div>
            </div>

            <div className="relative flex items-center gap-4">
              <button
                type="button"
                aria-label={`Thông báo, ${unreadCount} chưa đọc`}
                aria-expanded={notifOpen}
                onClick={() => setNotifOpen(v => !v)}
                className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#E8E3DA] bg-white text-[#475569] transition hover:bg-slate-50"
              >
                <Icon name="bell" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-white bg-[#036F65] px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              <div className="h-8 w-px bg-slate-200" />

              <button
                type="button"
                onClick={() => navigatePage(2)}
                className="flex items-center gap-2.5 text-left"
              >
                <span className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-[#DCE5EE] bg-[#EAF2FC] text-[13px] font-bold text-[#111111]">
                  {user?.avatarUrl ? (
                    <img src={user.avatarUrl} alt={user.fullName} className="h-full w-full object-cover" />
                  ) : (
                    parentInitial
                  )}
                </span>
                <div className="hidden sm:block">
                  <p className="text-[13px] font-semibold text-[#1E293B]">{user?.fullName || 'Phụ huynh'}</p>
                  <p className="text-[11px] text-[#64748B]">{user?.email || 'Tài khoản phụ huynh'}</p>
                </div>
              </button>

              {notifOpen && (
                <div className={`${card} absolute right-0 top-14 z-40 w-80 overflow-hidden shadow-xl`}>
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <h2 className="text-[13px] font-bold text-[#1E293B]">Thông báo ({notificationsList.length})</h2>
                    <button type="button" onClick={() => setNotifOpen(false)} className="text-xs text-[#64748B] hover:text-[#1E293B]">Đóng</button>
                  </div>
                  <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                    {notificationsList.length === 0 ? (
                      <p className="p-5 text-center text-xs text-[#64748B]">Chưa có thông báo mới.</p>
                    ) : (
                      notificationsList.map(n => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => void markNotificationRead(n.id)}
                          className={`block w-full px-4 py-3 text-left text-xs transition hover:bg-slate-50 ${n.read ? 'opacity-70' : 'bg-[#F3FAF8]'}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#111111]">{n.title}</span>
                            {!n.read && <span className="h-2 w-2 rounded-full bg-[#111111]" />}
                          </div>
                          <p className="mt-1 text-[#334155]">{n.message}</p>
                          <p className="mt-1 text-[10px] text-[#94A3B8]">{new Date(n.createdAt).toLocaleString('vi-VN')}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </header>
        </div>

        {/* Mobile Nav */}
        <nav className="flex gap-2 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2.5 md:hidden">
          {nav.map((item, i) => (
            <button
              key={item.title}
              onClick={() => navigatePage(i)}
              className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold ${page === i ? 'bg-[#EAF2FC] text-[#111111]' : 'text-slate-600'}`}
            >
              {item.title}
            </button>
          ))}
        </nav>

        {/* Scrollable Content */}
        <main className="mx-auto min-h-0 w-full max-w-[1536px] flex-1 overflow-hidden px-4 pb-4 pt-3">
          <div className="h-full overflow-y-auto rounded-3xl border border-[#E8E2D9] bg-white p-6 shadow-[0_8px_24px_rgba(28,80,75,0.04)]">
            {backendError && (
              <div role="alert" className="mb-5 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                <span>{backendError}</span>
                <button type="button" onClick={() => setBackendError('')} className="font-bold">×</button>
              </div>
            )}
            {liveToast && (
              <div role="status" className="mb-5 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
                <span>{liveToast}</span>
                <button type="button" onClick={() => setLiveToast('')} className="font-bold">×</button>
              </div>
            )}

            {page === 0 && (
              <div className="space-y-6">
                {/* Hero Banner */}
                <section className="rounded-2xl bg-[#036F65] p-6 text-white">
                  <div className="grid grid-cols-1 items-center gap-5 lg:grid-cols-12">
                    <div className="lg:col-span-7">
                      <span className="inline-flex items-center gap-2 rounded-full bg-[#FFE59A] px-3 py-1 text-[10.5px] font-bold uppercase tracking-wider text-[#111111]">
                        <span className="h-2 w-2 rounded-full bg-[#036F65]" />
                        Theo dõi học tập 1:1
                      </span>
                      <h2 className="mt-3 text-2xl font-extrabold text-white">
                        {selectedChild ? `Học viên: ${selectedChild.fullName}` : 'Chưa liên kết học viên'}
                      </h2>
                      <p className="mt-1 text-xs text-white/85">
                        {selectedChild
                          ? `${selectedChild.email} · Dữ liệu đồng bộ trực tiếp từ hệ thống lớp học, điểm danh và bài tập.`
                          : 'Vui lòng liên hệ Quản trị viên để liên kết tài khoản học viên của con bạn.'}
                      </p>

                      {children.length > 0 && (
                        <div className="mt-4 flex flex-wrap items-center gap-3">
                          <label className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-semibold text-white">
                            <span>Chọn học viên:</span>
                            <select
                              value={childId}
                              onChange={e => { setChildId(e.target.value); setCourseFilter(''); }}
                              className="rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-[#111111] outline-none"
                            >
                              {children.map(c => (
                                <option key={c.id} value={c.id}>{c.fullName}</option>
                              ))}
                            </select>
                          </label>
                          <button
                            type="button"
                            onClick={() => navigatePage(1)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#111111] transition hover:bg-emerald-50"
                          >
                            Xem bảng điểm chi tiết <Icon name="arrow" className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-3 lg:col-span-5">
                      <div className="rounded-2xl bg-black/15 p-3.5 text-center">
                        <p className="text-[11px] font-semibold text-emerald-100/80">Chuyên cần</p>
                        <p className="mt-1 text-2xl font-extrabold text-white">{attendancePct}</p>
                      </div>
                      <div className="rounded-2xl bg-black/15 p-3.5 text-center">
                        <p className="text-[11px] font-semibold text-emerald-100/80">Điểm TB</p>
                        <p className="mt-1 text-2xl font-extrabold text-amber-300">{avgScoreText}</p>
                      </div>
                      <div className="rounded-2xl bg-black/15 p-3.5 text-center">
                        <p className="text-[11px] font-semibold text-emerald-100/80">Buổi sắp tới</p>
                        <p className="mt-1 text-2xl font-extrabold text-white">{scheduledText}</p>
                      </div>
                    </div>
                  </div>
                </section>

                {/* Filter Bar */}
                <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-[#E8E3DA] bg-[#FAFDFC] p-4">
                  <label className="min-w-[200px] flex-1">
                    <span className="mb-1.5 block text-[11.5px] font-semibold text-[#475569]">Lọc theo khóa học</span>
                    <select
                      value={courseFilter}
                      onChange={e => setCourseFilter(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#D7E0EA] bg-white px-3 text-[12.5px] font-medium text-[#1E293B] outline-none focus:border-[#111111]"
                    >
                      <option value="">Tất cả khóa học ({courses.length})</option>
                      {courses.map(c => (
                        <option key={c.id} value={c.id}>{c.title}</option>
                      ))}
                    </select>
                  </label>
                  <label className="w-44">
                    <span className="mb-1.5 block text-[11.5px] font-semibold text-[#475569]">Từ ngày</span>
                    <input
                      type="date"
                      value={from}
                      onChange={e => setFrom(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#D7E0EA] bg-white px-3 text-[12.5px] text-[#1E293B] outline-none focus:border-[#111111]"
                    />
                  </label>
                  <label className="w-44">
                    <span className="mb-1.5 block text-[11.5px] font-semibold text-[#475569]">Đến ngày</span>
                    <input
                      type="date"
                      value={to}
                      onChange={e => setTo(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#D7E0EA] bg-white px-3 text-[12.5px] text-[#1E293B] outline-none focus:border-[#111111]"
                    />
                  </label>
                  {(courseFilter || from || to) && (
                    <button
                      type="button"
                      onClick={() => { setCourseFilter(''); setFrom(''); setTo(''); }}
                      className="h-10 rounded-xl border border-[#D7E0EA] bg-white px-4 text-[12.5px] font-semibold text-[#111111] transition hover:bg-[#EAF2FC]"
                    >
                      Đặt lại bộ lọc
                    </button>
                  )}
                </div>

                {/* 4 KPI Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    { title: 'Tỷ lệ chuyên cần', value: attendancePct, sub: `${presentCount}/${filteredAttendance.length} buổi có mặt`, icon: 'users' as IconName, tone: 'bg-teal-50 text-[#111111]' },
                    { title: 'Tiến độ khóa học', value: progressPct, sub: `${completedSum}/${totalSessionsSum} buổi hoàn thành`, icon: 'chart' as IconName, tone: 'bg-violet-50 text-violet-700' },
                    { title: 'Điểm bài tập TB', value: avgScoreText, sub: `${gradedFiltered.length} bài đã chấm điểm`, icon: 'book' as IconName, tone: 'bg-amber-50 text-amber-700' },
                    { title: 'Buổi đã hoàn thành', value: completedText, sub: `${scheduledText} buổi đang lên lịch`, icon: 'check' as IconName, tone: 'bg-emerald-50 text-emerald-700' },
                  ].map(kpi => (
                    <div key={kpi.title} className={`${card} p-5`}>
                      <div className="flex items-center justify-between">
                        <span className="text-[12.5px] font-semibold text-[#64748B]">{kpi.title}</span>
                        <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${kpi.tone}`}>
                          <Icon name={kpi.icon} className="h-4.5 w-4.5" />
                        </span>
                      </div>
                      <p className="mt-3 text-3xl font-extrabold text-[#1E293B]">{kpi.value}</p>
                      <p className="mt-1 text-[11.5px] text-[#64748B]">{kpi.sub}</p>
                    </div>
                  ))}
                </div>

                {/* Main 2-Col Analytics */}
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                  {/* Left: Score Chart + Enrolled Courses */}
                  <div className="space-y-5 lg:col-span-7">
                    <section className={`${card} p-5`}>
                      <div className="mb-4 flex items-center justify-between">
                        <div>
                          <h3 className="text-[15px] font-bold text-[#1E293B]">Biểu đồ điểm số bài tập</h3>
                          <p className="text-[11.5px] text-[#64748B]">Thang điểm 0 – 10 qua các bài đã chấm gần đây</p>
                        </div>
                        <span className="rounded-full bg-[#EAF2FC] px-2.5 py-0.5 text-xs font-bold text-[#111111]">
                          {chartSubmissions.length} bài
                        </span>
                      </div>

                      {chartSubmissions.length === 0 ? (
                        <div className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-[#DCE4EE] bg-[#F8F6F2] text-center">
                          <Icon name="chart" className="h-7 w-7 text-[#94A3B8]" />
                          <p className="mt-2 text-xs font-semibold text-[#475569]">Chưa có bài tập nào được chấm điểm</p>
                          <p className="mt-0.5 text-[11px] text-[#94A3B8]">Biểu đồ sẽ hiển thị tự động ngay khi giáo viên chấm bài.</p>
                        </div>
                      ) : (
                        <div className="flex h-48 items-end gap-3 rounded-xl border border-[#EDF1F5] bg-[#FAFDFC] px-4 pb-4 pt-6">
                          {chartSubmissions.map(sub => {
                            const score = Number(sub.score || 0);
                            const pct = Math.max(8, Math.min(100, (score / 10) * 100));
                            return (
                              <div key={sub.id} className="flex flex-1 flex-col items-center gap-1.5">
                                <span className="text-[11px] font-extrabold text-[#111111]">{score.toFixed(1)}</span>
                                <div className="flex h-28 w-full max-w-[44px] items-end rounded-lg bg-[#EAF2FC]/70 p-1">
                                  <div
                                    style={{ height: `${pct}%` }}
                                    className="w-full rounded-md bg-gradient-to-t from-[#A9D3FF] to-emerald-500 transition-all"
                                    title={`${sub.lessonTitle}: ${score}/10`}
                                  />
                                </div>
                                <span className="line-clamp-1 max-w-[70px] text-center text-[10px] font-medium text-[#64748B]">
                                  {sub.lessonTitle}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>

                    <section className={`${card} overflow-hidden`}>
                      <div className="flex items-center justify-between border-b border-[#E8E3DA] px-5 py-3.5">
                        <h3 className="text-[15px] font-bold text-[#1E293B]">Khóa học của học viên</h3>
                        <span className="rounded-full bg-[#EAF2FC] px-2.5 py-0.5 text-xs font-bold text-[#111111]">
                          {filteredCourses.length} khóa
                        </span>
                      </div>
                      <div className="divide-y divide-[#F3EFE9] p-4">
                        {filteredCourses.length === 0 ? (
                          <p className="py-6 text-center text-xs text-[#64748B]">Học viên chưa ghi danh khóa học nào.</p>
                        ) : (
                          filteredCourses.map(c => {
                            const pct = c.totalSessions > 0 ? Math.min(100, Math.round((c.completedSessions / c.totalSessions) * 100)) : 0;
                            return (
                              <div key={c.id} className="py-3 first:pt-1 last:pb-1">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div>
                                    <p className="text-[13.5px] font-bold text-[#1E293B]">{c.title}</p>
                                    <p className="mt-0.5 text-[11.5px] text-[#64748B]">
                                      GV: {c.teacherName} · {c.levelName || '1:1 Online'}
                                    </p>
                                  </div>
                                  <span className="rounded-full bg-[#EAF2FC] px-2.5 py-0.5 text-[11px] font-bold text-[#111111]">
                                    {c.completedSessions}/{c.totalSessions} buổi ({pct}%)
                                  </span>
                                </div>
                                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#EAF2FC]">
                                  <div className="h-full rounded-full bg-[#111111]" style={{ width: `${pct}%` }} />
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </section>
                  </div>

                  {/* Right: Upcoming Sessions + Teacher Feedback */}
                  <div className="space-y-5 lg:col-span-5">
                    <section className={`${card} overflow-hidden`}>
                      <div className="flex items-center justify-between border-b border-[#E8E3DA] px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <Icon name="calendar" className="h-4.5 w-4.5 text-[#111111]" />
                          <h3 className="text-[15px] font-bold text-[#1E293B]">Lịch học sắp tới</h3>
                        </div>
                        <span className="rounded-full bg-[#EAF2FC] px-2.5 py-0.5 text-xs font-bold text-[#111111]">
                          {upcomingSessions.length}
                        </span>
                      </div>
                      <div className="divide-y divide-[#F3EFE9] px-5 py-2">
                        {upcomingSessions.length === 0 ? (
                          <p className="py-6 text-center text-xs text-[#64748B]">Chưa có buổi học sắp tới.</p>
                        ) : (
                          upcomingSessions.map(s => (
                            <div key={s.id} className="flex items-center justify-between gap-3 py-3">
                              <div className="min-w-0">
                                <p className="truncate text-[13px] font-bold text-[#1E293B]">{s.courseTitle}</p>
                                {s.lessonTitle && <p className="truncate text-[11px] text-[#64748B]">{s.lessonTitle}</p>}
                              </div>
                              <span className="shrink-0 rounded-full bg-[#FDF3E7] px-2.5 py-1 text-[11px] font-bold text-[#8A4B08]">
                                {s.date} · {s.startTime.slice(0, 5)}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </section>

                    <section className={`${card} overflow-hidden`}>
                      <div className="flex items-center justify-between border-b border-[#E8E3DA] px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <Icon name="message" className="h-4.5 w-4.5 text-[#111111]" />
                          <h3 className="text-[15px] font-bold text-[#1E293B]">Nhận xét từ giáo viên</h3>
                        </div>
                        <span className="rounded-full bg-[#EAF2FC] px-2.5 py-0.5 text-xs font-bold text-[#111111]">
                          {feedbackItems.length}
                        </span>
                      </div>
                      <div className="divide-y divide-[#F3EFE9] px-5 py-2">
                        {feedbackItems.length === 0 ? (
                          <p className="py-6 text-center text-xs text-[#64748B]">Chưa có nhận xét nào từ giáo viên.</p>
                        ) : (
                          feedbackItems.slice(0, 5).map(item => (
                            <div key={item.id} className="py-3">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[12.5px] font-bold text-[#1E293B]">{item.lessonTitle}</span>
                                {item.score != null && (
                                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                                    {Number(item.score).toFixed(1)} đ
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-[11px] text-[#64748B]">{item.courseTitle}</p>
                              <p className="mt-1.5 rounded-xl bg-[#F8F6F2] p-2.5 text-xs leading-relaxed text-[#334155]">
                                “{item.feedback}”
                              </p>
                            </div>
                          ))
                        )}
                      </div>
                    </section>
                  </div>
                </div>
              </div>
            )}

            {page === 1 && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-[16px] font-bold text-[#1E293B]">
                      Danh sách điểm bài tập ({filteredSubmissions.length})
                    </h2>
                    <p className="text-xs text-[#64748B]">
                      {selectedChild ? `Học viên: ${selectedChild.fullName}` : 'Chọn học viên để xem bảng điểm'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <label className="relative">
                      <Icon name="search" className="absolute left-3 top-2.5 h-4 w-4 text-[#94A3B8]" />
                      <input
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        placeholder="Tìm bài học, khóa học..."
                        className="h-9.5 w-52 rounded-xl border border-[#D7E0EA] bg-white pl-9 pr-3 text-xs outline-none focus:border-[#111111]"
                      />
                    </label>
                    <select
                      value={gradeStatus}
                      onChange={e => setGradeStatus(e.target.value as 'all' | 'graded' | 'pending')}
                      className="h-9.5 rounded-xl border border-[#D7E0EA] bg-white px-3 text-xs font-medium text-[#334155] outline-none focus:border-[#111111]"
                    >
                      <option value="all">Tất cả trạng thái</option>
                      <option value="graded">Đã chấm điểm</option>
                      <option value="pending">Chờ chấm</option>
                    </select>
                  </div>
                </div>

                <div className={`${card} overflow-hidden`}>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[780px] text-left text-xs">
                      <thead className="border-b border-[#E8E3DA] bg-[#FAFDFC] text-[#475569]">
                        <tr>
                          <th className="px-4 py-3.5 font-semibold">Ngày nộp</th>
                          <th className="px-4 py-3.5 font-semibold">Khóa học / Bài học</th>
                          <th className="px-4 py-3.5 font-semibold">Lần nộp</th>
                          <th className="px-4 py-3.5 font-semibold">Trạng thái</th>
                          <th className="px-4 py-3.5 font-semibold">Điểm số</th>
                          <th className="px-4 py-3.5 font-semibold">Nhận xét</th>
                          <th className="px-4 py-3.5 text-right font-semibold">Chi tiết</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F3EFE9]">
                        {filteredSubmissions.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="px-4 py-12 text-center text-xs text-[#64748B]">
                              Chưa có bài nộp nào phù hợp với bộ lọc.
                            </td>
                          </tr>
                        ) : (
                          filteredSubmissions.map(s => (
                            <tr key={s.id} className="hover:bg-[#FAFDFC]">
                              <td className="px-4 py-3.5">
                                <span className="inline-flex rounded-full bg-[#FDF3E7] px-2.5 py-0.5 text-[11px] font-bold text-[#8A4B08]">
                                  {new Date(s.submittedAt).toLocaleDateString('vi-VN')}
                                </span>
                              </td>
                              <td className="px-4 py-3.5">
                                <p className="font-bold text-[#1E293B]">{s.courseTitle}</p>
                                <p className="text-[11px] text-[#64748B]">{s.lessonTitle}</p>
                              </td>
                              <td className="px-4 py-3.5">Lần {s.attemptNo}</td>
                              <td className="px-4 py-3.5">
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                    s.score == null ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'
                                  }`}
                                >
                                  {s.score == null ? 'Chờ chấm' : 'Đã chấm'}
                                </span>
                              </td>
                              <td className="px-4 py-3.5">
                                {s.score == null ? (
                                  <span className="text-slate-400">—</span>
                                ) : (
                                  <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11.5px] font-extrabold ${
                                    Number(s.score) >= 8
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : Number(s.score) >= 5
                                        ? 'bg-[#FDF3E7] text-[#8A4B08]'
                                        : 'bg-rose-50 text-rose-700'
                                  }`}>
                                    {Number(s.score).toFixed(1)}
                                  </span>
                                )}
                              </td>
                              <td className="max-w-[240px] truncate px-4 py-3.5 text-[#475569]">
                                {s.feedback || '—'}
                              </td>
                              <td className="px-4 py-3.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => setSelectedSubmission(s)}
                                  className="rounded-lg bg-[#EAF2FC] px-3 py-1 text-[11px] font-bold text-[#111111] transition hover:bg-[#036F65] hover:text-white"
                                >
                                  Xem
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {page === 2 && (
              <div className="space-y-4">
                {statusMsg && (
                  <div
                    role="status"
                    className={`flex items-center justify-between rounded-xl border px-4 py-3 text-xs font-medium ${
                      statusMsg.type === 'ok'
                        ? 'border-teal-200 bg-[#EAF2FC] text-[#111111]'
                        : 'border-red-200 bg-red-50 text-red-600'
                    }`}
                  >
                    <span>{statusMsg.text}</span>
                    <button type="button" onClick={() => setStatusMsg(null)} className="font-bold">×</button>
                  </div>
                )}

                <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
                  <div className="space-y-4 lg:col-span-4">
                    <div className={`${card} overflow-hidden`}>
                      <div className="h-20 bg-gradient-to-r from-[#A9D3FF] to-[#176B63]" />
                      <div className="px-5 pb-5 text-center">
                        <label className="group relative -mt-10 inline-flex cursor-pointer">
                          <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-[#EAF2FC] text-2xl font-bold text-[#111111] shadow-md">
                            {avatarPreview ? (
                              <img src={avatarPreview} alt="Avatar" className="h-full w-full object-cover" />
                            ) : (
                              parentInitial
                            )}
                          </div>
                          <span className="absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#036F65] text-white shadow-sm">
                            <Icon name="camera" className="h-3.5 w-3.5" />
                          </span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            disabled={savingAvatar}
                            className="hidden"
                            onChange={handleAvatarChange}
                          />
                        </label>
                        <h3 className="mt-2.5 text-[16px] font-bold text-[#1E293B]">{fullName || user?.fullName || 'Phụ huynh'}</h3>
                        <p className="text-xs text-[#64748B]">{user?.email}</p>
                        <span className="mt-3 inline-block rounded-full bg-[#EAF2FC] px-3 py-1 text-[11px] font-semibold text-[#111111]">
                          Phụ huynh EduConnect
                        </span>
                      </div>
                    </div>

                    <div className={`${card} p-5`}>
                      <h3 className="text-[14px] font-bold text-[#1E293B]">Học viên đang liên kết ({children.length})</h3>
                      <div className="mt-3 space-y-2">
                        {children.length === 0 ? (
                          <p className="text-xs text-[#64748B]">Chưa có học viên nào được liên kết.</p>
                        ) : (
                          children.map(c => (
                            <div key={c.id} className="flex items-center justify-between rounded-xl bg-[#F8F6F2] px-3 py-2 text-xs">
                              <div>
                                <p className="font-bold text-[#1E293B]">{c.fullName}</p>
                                <p className="text-[11px] text-[#64748B]">{c.email}</p>
                              </div>
                              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">Đang liên kết</span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4 lg:col-span-8">
                    <div className={`${card} p-5`}>
                      <div className="mb-4 flex items-center gap-2.5 border-b border-[#EDF1F5] pb-3">
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF2FC] text-[#111111]">
                          <Icon name="user" className="h-4 w-4" />
                        </span>
                        <div>
                          <h3 className="text-[15px] font-bold text-[#1E293B]">Thông tin tài khoản</h3>
                          <p className="text-[11.5px] text-[#64748B]">Cập nhật họ tên và số điện thoại liên hệ.</p>
                        </div>
                      </div>
                      <form onSubmit={handleSaveProfile} className="space-y-3.5">
                        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                          <label className="block">
                            <span className="mb-1.5 block text-xs font-semibold text-[#334155]">Họ và tên</span>
                            <input
                              value={fullName}
                              onChange={e => setFullName(e.target.value)}
                              className="h-10 w-full rounded-xl border border-[#D7E0EA] px-3 text-xs outline-none focus:border-[#111111]"
                            />
                          </label>
                          <label className="block">
                            <span className="mb-1.5 block text-xs font-semibold text-[#334155]">Email</span>
                            <input
                              value={user?.email || ''}
                              readOnly
                              className="h-10 w-full cursor-not-allowed rounded-xl border border-[#E8E3DA] bg-[#F8F6F2] px-3 text-xs text-[#64748B]"
                            />
                          </label>
                          <label className="block">
                            <span className="mb-1.5 block text-xs font-semibold text-[#334155]">Số điện thoại</span>
                            <input
                              value={phone}
                              onChange={e => setPhone(e.target.value)}
                              placeholder="Nhập số điện thoại"
                              className="h-10 w-full rounded-xl border border-[#D7E0EA] px-3 text-xs outline-none focus:border-[#111111]"
                            />
                          </label>
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={savingProfile}
                            className="h-9 rounded-xl bg-[#036F65] px-5 text-xs font-bold text-white transition hover:bg-[#111111] disabled:opacity-50"
                          >
                            {savingProfile ? 'Đang lưu...' : 'Lưu thông tin'}
                          </button>
                        </div>
                      </form>
                    </div>

                    <div className={`${card} p-5`}>
                      <div className="mb-4 flex items-center gap-2.5 border-b border-[#EDF1F5] pb-3">
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF2FC] text-[#111111]">
                          <Icon name="lock" className="h-4 w-4" />
                        </span>
                        <div>
                          <h3 className="text-[15px] font-bold text-[#1E293B]">Bảo mật &amp; Mật khẩu</h3>
                          <p className="text-[11.5px] text-[#64748B]">Đổi mật khẩu đăng nhập tài khoản phụ huynh.</p>
                        </div>
                      </div>
                      <form onSubmit={handleChangePassword} className="space-y-3.5">
                        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                          <label className="block">
                            <span className="mb-1.5 block text-xs font-semibold text-[#334155]">Mật khẩu hiện tại</span>
                            <input
                              type="password"
                              value={currentPassword}
                              onChange={e => setCurrentPassword(e.target.value)}
                              className="h-10 w-full rounded-xl border border-[#D7E0EA] px-3 text-xs outline-none focus:border-[#111111]"
                            />
                          </label>
                          <label className="block">
                            <span className="mb-1.5 block text-xs font-semibold text-[#334155]">Mật khẩu mới</span>
                            <input
                              type="password"
                              minLength={8}
                              value={newPassword}
                              onChange={e => setNewPassword(e.target.value)}
                              placeholder="Tối thiểu 8 ký tự"
                              className="h-10 w-full rounded-xl border border-[#D7E0EA] px-3 text-xs outline-none focus:border-[#111111]"
                            />
                          </label>
                          <label className="block">
                            <span className="mb-1.5 block text-xs font-semibold text-[#334155]">Xác nhận mật khẩu</span>
                            <input
                              type="password"
                              value={confirmPassword}
                              onChange={e => setConfirmPassword(e.target.value)}
                              className="h-10 w-full rounded-xl border border-[#D7E0EA] px-3 text-xs outline-none focus:border-[#111111]"
                            />
                          </label>
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={changingPassword}
                            className="h-9 rounded-xl border border-[#111111] px-5 text-xs font-bold text-[#111111] transition hover:bg-[#EAF2FC] disabled:opacity-50"
                          >
                            {changingPassword ? 'Đang cập nhật...' : 'Đổi mật khẩu'}
                          </button>
                        </div>
                      </form>
                    </div>

                    <TelegramSettings />
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Submission Detail Modal */}
      {selectedSubmission && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className={`${card} w-full max-w-lg p-6 shadow-2xl`}>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#1E293B]">Chi tiết bài tập</h3>
                <p className="text-xs text-[#64748B]">{selectedSubmission.courseTitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSubmission(null)}
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100"
              >
                <Icon name="close" className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <div className="flex justify-between rounded-xl bg-[#F8F6F2] px-3.5 py-2.5">
                <span className="text-[#64748B]">Bài học</span>
                <span className="font-bold text-[#1E293B]">{selectedSubmission.lessonTitle}</span>
              </div>
              <div className="flex justify-between rounded-xl bg-[#F8F6F2] px-3.5 py-2.5">
                <span className="text-[#64748B]">Ngày nộp</span>
                <span className="font-semibold text-[#1E293B]">{new Date(selectedSubmission.submittedAt).toLocaleString('vi-VN')}</span>
              </div>
              <div className="flex justify-between rounded-xl bg-[#F8F6F2] px-3.5 py-2.5">
                <span className="text-[#64748B]">Điểm số</span>
                <span className="font-extrabold text-[#111111]">
                  {selectedSubmission.score == null ? 'Chưa chấm' : `${Number(selectedSubmission.score).toFixed(1)} / 10`}
                </span>
              </div>
              <div className="rounded-xl bg-[#F8F6F2] p-3.5">
                <span className="block font-semibold text-[#64748B]">Nhận xét của giáo viên</span>
                <p className="mt-1.5 leading-relaxed text-[#1E293B]">
                  {selectedSubmission.feedback || 'Giáo viên chưa để lại nhận xét.'}
                </p>
              </div>
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedSubmission(null)}
                className="rounded-xl bg-[#036F65] px-4 py-2 text-xs font-bold text-white hover:bg-[#111111]"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Logout Dialog */}
      <dialog
        ref={logoutDialog}
        aria-labelledby="logout-title"
        className="fixed inset-0 m-auto w-[calc(100%-32px)] max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl backdrop:bg-slate-900/35"
      >
        <h2 id="logout-title" className="text-base font-bold text-[#1E293B]">Đăng xuất tài khoản phụ huynh?</h2>
        <p className="my-3 text-xs leading-relaxed text-[#64748B]">
          Bạn sẽ quay về màn hình đăng nhập EduConnect.
        </p>
        <div className="flex justify-end gap-2.5">
          <button
            type="button"
            autoFocus
            onClick={() => logoutDialog.current?.close()}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-[#475569] hover:bg-slate-50"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={() => {
              logoutDialog.current?.close();
              onLogout?.();
            }}
            className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
          >
            Đăng xuất
          </button>
        </div>
      </dialog>

      <SupportChatbot
        variant="PARENT"
        userName={user?.fullName}
        childName={selectedChild?.fullName}
        averageScore={avgScoreText}
        attendanceRate={attendancePct}
        upcomingSessions={sessions
          .filter(s => s.status === 'SCHEDULED')
          .map(s => ({
            id: s.id,
            slotId: '',
            courseId: s.courseId,
            courseTitle: s.courseTitle,
            lessonId: s.lessonId,
            lessonTitle: s.lessonTitle,
            sessionDate: s.date,
            startTime: s.startTime,
            endTime: s.endTime,
            status: s.status,
          }))}
        enrolledCourses={courses.map(c => ({
          id: c.id,
          title: c.title,
          teacherName: c.teacherName,
          completedLessons: c.completedSessions,
          totalSessions: c.totalSessions,
        }))}
        onNavigate={target => {
          if (target === 'overview') navigatePage(0);
          else if (target === 'submissions') navigatePage(1);
          else if (target === 'settings') navigatePage(2);
        }}
      />
    </div>
  );
}
