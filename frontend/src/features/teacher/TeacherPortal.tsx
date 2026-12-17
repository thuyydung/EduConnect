import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { EduConnectLogo } from '../../components/common/EduConnectLogo'
import { BackButton } from '../../components/common/BackButton'
import { SidebarNavGroup, SidebarSubItem } from '../../components/common/SidebarNavGroup'
import { EduConnectSlideViewer } from '../../components/common/EduConnectSlideViewer'
import { AttendancePanel, GradingPanel } from './AssessmentPanels'
import { LiveClassroom, type CallEndSummary } from '../../components/classroom/LiveClassroom'
import { FocusAiPreviewModal } from '../../components/classroom/FocusAiPreviewModal'
import { CallHistoryPanel, type CallHistoryEntry } from '../../components/classroom/CallHistoryPanel'
import { compareClassSessions, describeClassSession, isUpcomingClassroomSession, isWithinClassroomWindow, type ClassroomSession } from '../../components/classroom/classSession'
import { WeeklyCalendarGrid } from '../../components/schedule/WeeklyCalendarGrid'
import { SupportChatbot } from '../../components/common/SupportChatbot'
import { useAuth } from '../../contexts/AuthContext'
import { apiRequest } from '../../services/apiClient'
import { safeParseJson, type EduSlide } from '../../types/curriculum'
import { usePageNavigation } from '../../hooks/usePageNavigation'
import { useAutoRefresh } from '../../hooks/useAutoRefresh'

interface TeacherLessonItem {
  id: string
  unitTitle: string
  title: string
  orderIndex: number
  slidesJson: string
  exercisesJson: string
}

interface TeacherCourse {
  id: string
  title: string
  description?: string
  levelName?: string
  totalSessions?: number
  startDate?: string
  endDate?: string
  lessons?: TeacherLessonItem[]
}

interface TeacherStudentItem {
  studentId: string
  studentName: string
  studentEmail: string
  studentPhone?: string
  courseId: string
  courseTitle: string
  scheduleInfo: string
  status: string
  bookedAt: string
}

interface TeacherSessionItem {
  id: string
  slotId: string
  courseId: string
  studentId: string
  studentName: string
  courseTitle: string
  sessionDate: string
  startTime: string
  endTime: string
  status: string
}

type ScheduleStatus = 'AVAILABLE' | 'BOOKED' | 'COMPLETED' | 'CANCELLED'

interface TeacherScheduleSlot {
  id: string
  courseId: string
  courseTitle: string
  teacherId: string
  teacherName: string
  studentId?: string
  studentName?: string
  dayOfWeek: string
  startTime: string
  endTime: string
  note?: string
  status: ScheduleStatus
}

const DAYS_OF_WEEK = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ nhật']
const JS_DAY_TO_VN = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy']

const DAY_ALIAS: Record<string, string> = {
  MONDAY: 'Thứ Hai', 'THỨ 2': 'Thứ Hai', 'THỨ HAI': 'Thứ Hai',
  TUESDAY: 'Thứ Ba', 'THỨ 3': 'Thứ Ba', 'THỨ BA': 'Thứ Ba',
  WEDNESDAY: 'Thứ Tư', 'THỨ 4': 'Thứ Tư', 'THỨ TƯ': 'Thứ Tư',
  THURSDAY: 'Thứ Năm', 'THỨ 5': 'Thứ Năm', 'THỨ NĂM': 'Thứ Năm',
  FRIDAY: 'Thứ Sáu', 'THỨ 6': 'Thứ Sáu', 'THỨ SÁU': 'Thứ Sáu',
  SATURDAY: 'Thứ Bảy', 'THỨ 7': 'Thứ Bảy', 'THỨ BẢY': 'Thứ Bảy',
  SUNDAY: 'Chủ nhật', 'CHỦ NHẬT': 'Chủ nhật', CN: 'Chủ nhật',
}
const normalizeDayVn = (d: string) => DAY_ALIAS[(d || '').trim().toUpperCase()] || d

const STATUS_LABEL: Record<ScheduleStatus, string> = {
  AVAILABLE: 'Còn trống',
  BOOKED: 'Đã có học viên',
  COMPLETED: 'Hoàn thành',
  CANCELLED: 'Đã hủy',
}

const STATUS_CLASS: Record<ScheduleStatus, string> = {
  AVAILABLE: 'bg-sky-50 text-sky-700',
  BOOKED: 'bg-emerald-50 text-emerald-700',
  COMPLETED: 'bg-violet-50 text-violet-700',
  CANCELLED: 'bg-slate-100 text-slate-600',
}

function Icon({ name, size = 20, className = '' }: { name: string; size?: number; className?: string }) {
  const paths: Record<string, ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 11h18" /></>,
    plus: <path d="M12 5v14M5 12h14" />,
    users: <><circle cx="9" cy="8" r="3" /><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6M18 15a5 5 0 0 1 3 5" /></>,
    book: <><path d="M12 5v16M12 5C8 2 3 3 2 4v15c3-2 7-1 10 2 3-3 7-4 10-2V4c-3-2-7-1-10 1Z" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></>,
    arrow: <path d="M5 12h14m-5-5 5 5-5 5" />,
    chevron: <path d="m9 5 7 7-7 7" />,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    video: <><rect x="3" y="5" width="12" height="14" rx="2" /><path d="m15 10 6-4v12l-6-4" /></>,
    user: <><circle cx="12" cy="8" r="3.5" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></>,
    logout: <><path d="M9 4H4v16h5M10 12h11m-4-4 4 4-4 4" /></>,
    search: <><circle cx="10" cy="10" r="6" /><path d="m15 15 5 5" /></>,
    file: <><path d="M14 3H5v18h14V8l-5-5Z M14 3v5h5M8 12h8M8 16h5" /></>,
    upload: <><path d="M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5" /></>,
    mic: <><rect x="9" y="2" width="6" height="13" rx="3" /><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8" /></>,
    record: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="3" /></>,
    send: <><path d="m3 3 19 9-19 9 4-9-4-9Zm4 9h15" /></>,
    shield: <><path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z" /><path d="m8 12 3 3 5-6" /></>,
    help: <><circle cx="12" cy="12" r="9" /><path d="M9 9a3 3 0 1 1 4 3v2M12 17h.01" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    trash: <><path d="M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14" /></>,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">{paths[name] || paths.file}</svg>
}

const nav = [
  { label: 'Trang tổng quan', icon: 'grid' },
  { label: 'Đăng ký lịch dạy', icon: 'calendar' },
  { label: 'Lịch dạy của tôi', icon: 'clock' },
  { label: 'Quản lý học viên', icon: 'users' },
  { label: 'Điểm danh', icon: 'check' },
  { label: 'Phòng dạy 1:1', icon: 'video' },
  { label: 'Bài giảng & Slide', icon: 'book' },
  { label: 'Bài tập & Điểm số', icon: 'file' },
  { label: 'Đánh giá buổi học', icon: 'bell' },
  { label: 'Cài đặt tài khoản', icon: 'user' },
]

const field = 'w-full rounded-xl border border-[#E8E2D9] bg-white px-3.5 py-3 text-sm text-slate-600 placeholder:text-slate-500 focus:border-[#111111] outline-none'
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#036F65] px-5 text-sm font-bold text-white shadow-xs hover:bg-[#025A52] transition-all disabled:opacity-60'

function Empty({ title, description, icon = 'calendar' }: { title: string; description?: string; icon?: string }) {
  return <div className="flex flex-col items-center justify-center px-5 py-10 text-center"><div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E8E3DA] bg-[#EAF2FC] text-[#111111]"><Icon name={icon} size={25} /></div><p className="text-sm font-medium text-slate-600">{title}</p>{description && <p className="mt-2 max-w-72 text-sm leading-6 text-slate-500">{description}</p>}</div>
}

function Card({ children, className = '' }: { children: ReactNode; className?: string }) { return <section className={`rounded-2xl border border-[#E8E3DA] bg-white shadow-[0_2px_10px_rgba(17,17,17,0.03)] ${className}`}>{children}</section> }
function Heading({ greeting, action }: { title?: string; subtitle?: string; greeting?: string; action?: ReactNode }) {
  if (!action && !greeting) return null
  return <div className="mb-5 flex flex-wrap items-center justify-between gap-3">{greeting ? <h1 className="text-[22px] font-bold text-[#1E293B]">Xin chào, <span className="text-[#111111]">{greeting}</span></h1> : <span />}{action}</div>
}

function TeacherSettings() {
  const { user, updateUser } = useAuth()
  const userPhone = (user as { phone?: string } | null)?.phone || ''
  const [fullName, setFullName] = useState(user?.fullName || '')
  const [phone, setPhone] = useState(userPhone)
  const [avatarPreview, setAvatarPreview] = useState(user?.avatarUrl || '')
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingAvatar, setSavingAvatar] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  useEffect(() => {
    setFullName(user?.fullName || '')
    setPhone(userPhone)
    setAvatarPreview(user?.avatarUrl || '')
  }, [user?.fullName, userPhone, user?.avatarUrl])

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > 2 * 1024 * 1024) {
      setStatusMsg({ type: 'err', text: 'Ảnh đại diện không được vượt quá 2 MB.' })
      return
    }
    setSavingAvatar(true)
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result || ''))
        reader.onerror = () => reject(new Error('Không đọc được ảnh.'))
        reader.readAsDataURL(file)
      })
      const updated = await apiRequest<NonNullable<typeof user>>('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ avatarUrl: dataUrl }),
      })
      updateUser({ ...user!, ...updated, avatarUrl: updated.avatarUrl || dataUrl })
      setStatusMsg({ type: 'ok', text: 'Đã cập nhật ảnh đại diện.' })
    } catch (err) {
      setStatusMsg({ type: 'err', text: err instanceof Error ? err.message : 'Không thể lưu ảnh đại diện.' })
    } finally {
      setSavingAvatar(false)
    }
  }

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault()
    if (!fullName.trim()) {
      setStatusMsg({ type: 'err', text: 'Họ và tên không được để trống.' })
      return
    }
    setSavingProfile(true)
    try {
      const updated = await apiRequest<NonNullable<typeof user>>('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ fullName: fullName.trim(), phone: phone.trim() }),
      })
      updateUser({ ...user!, ...updated })
      setStatusMsg({ type: 'ok', text: 'Đã cập nhật thông tin giáo viên.' })
    } catch (err) {
      setStatusMsg({ type: 'err', text: err instanceof Error ? err.message : 'Không thể lưu thông tin tài khoản.' })
    } finally {
      setSavingProfile(false)
    }
  }

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault()
    if (newPassword.length < 8) {
      setStatusMsg({ type: 'err', text: 'Mật khẩu mới tối thiểu 8 ký tự.' })
      return
    }
    if (newPassword !== confirmPassword) {
      setStatusMsg({ type: 'err', text: 'Xác nhận mật khẩu không khớp.' })
      return
    }
    setChangingPassword(true)
    try {
      await apiRequest<void>('/auth/password', {
        method: 'PATCH',
        body: JSON.stringify({ currentPassword, newPassword }),
      })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setStatusMsg({ type: 'ok', text: 'Đổi mật khẩu thành công.' })
    } catch (err) {
      setStatusMsg({ type: 'err', text: err instanceof Error ? err.message : 'Không đổi được mật khẩu.' })
    } finally {
      setChangingPassword(false)
    }
  }

  return (
    <div className="space-y-5">
      {statusMsg && (
        <div
          role="status"
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-xs font-semibold ${statusMsg.type === 'ok'
            ? 'border-teal-200 bg-[#EAF2FC] text-[#111111]'
            : 'border-red-200 bg-red-50 text-red-600'
            }`}
        >
          <span>{statusMsg.text}</span>
          <button type="button" onClick={() => setStatusMsg(null)} className="font-bold">×</button>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <Card className="overflow-hidden">
            <div className="h-20 bg-[#036F65]" />
            <div className="px-5 pb-5 text-center">
              <label className="group relative -mt-10 inline-flex cursor-pointer">
                <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-[#EAF2FC] text-2xl font-bold text-[#111111] shadow-md">
                  {avatarPreview ? (
                    <img src={avatarPreview} alt="Avatar" className="h-full w-full object-cover" />
                  ) : (
                    (user?.fullName || 'G').charAt(0).toUpperCase()
                  )}
                </div>
                <span className="absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#036F65] text-white shadow-sm">
                  <Icon name="user" size={13} />
                </span>
                <input type="file" accept="image/png,image/jpeg,image/webp" disabled={savingAvatar} className="hidden" onChange={handleAvatarChange} />
              </label>
              <h3 className="mt-2.5 text-[16px] font-bold text-[#1E293B]">{fullName || user?.fullName || 'Giáo viên'}</h3>
              <p className="text-xs text-[#64748B]">{user?.email}</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <span className="rounded-full bg-[#EAF2FC] px-3 py-1 text-[11px] font-semibold text-[#111111]">
                  Giáo viên EduConnect
                </span>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
                  Đang hoạt động
                </span>
              </div>
            </div>
          </Card>
        </div>

        <div className="space-y-5 lg:col-span-8">
          <Card className="p-5">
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
                  <span className="mb-1.5 block text-xs font-semibold text-[#334155]">Họ và tên</span>
                  <input value={fullName} onChange={e => setFullName(e.target.value)} className={field} />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-[#334155]">Email</span>
                  <input value={user?.email || ''} readOnly className={`${field} cursor-not-allowed bg-[#F8F6F2] text-slate-500`} />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-[#334155]">Số điện thoại</span>
                  <input value={phone} onChange={e => setPhone(e.target.value)} placeholder="Nhập số điện thoại" className={field} />
                </label>
              </div>
              <div className="flex justify-end">
                <button type="submit" disabled={savingProfile} className={primary}>
                  {savingProfile ? 'Đang lưu...' : 'Lưu thông tin'}
                </button>
              </div>
            </form>
          </Card>

          <Card className="p-5">
            <div className="mb-4 flex items-center gap-2.5 border-b border-[#EDF1F5] pb-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF2FC] text-[#111111]">
                <Icon name="shield" size={16} />
              </span>
              <div>
                <h3 className="text-[15px] font-bold text-[#111111]">Bảo mật &amp; Mật khẩu</h3>
                <p className="text-[11.5px] text-[#64748B]">Đổi mật khẩu đăng nhập tài khoản giáo viên.</p>
              </div>
            </div>
            <form onSubmit={handleChangePassword} className="space-y-3.5">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-[#334155]">Mật khẩu hiện tại</span>
                  <input type="password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} className={field} />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-[#334155]">Mật khẩu mới</span>
                  <input type="password" minLength={8} value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="Tối thiểu 8 ký tự" className={field} />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-[#334155]">Xác nhận mật khẩu</span>
                  <input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} className={field} />
                </label>
              </div>
              <div className="flex justify-end">
                <button type="submit" disabled={changingPassword} className="inline-flex min-h-10 items-center justify-center rounded-full border border-[#111111] bg-white px-5 text-xs font-bold text-[#111111] transition hover:bg-[#EAF2FC] disabled:opacity-50">
                  {changingPassword ? 'Đang cập nhật...' : 'Đổi mật khẩu'}
                </button>
              </div>
            </form>
          </Card>
        </div>
      </div>
    </div>
  )
}

function TeacherPortal({ onLogout }: { onLogout?: () => void }) {
  const { user: currentUser } = useAuth()
  const { page, navigate: navigatePage, goBack, canGoBack } = usePageNavigation(0)
  const [notice, setNotice] = useState('')
  const [courses, setCourses] = useState<TeacherCourse[]>([])
  const [schedules, setSchedules] = useState<TeacherScheduleSlot[]>([])
  const [teacherStudents, setTeacherStudents] = useState<TeacherStudentItem[]>([])
  const [selectedStudentFilter, setSelectedStudentFilter] = useState('')
  const [selectedCourseFilter, setSelectedCourseFilter] = useState('')
  const [searchStudent, setSearchStudent] = useState('')
  const [attendanceSessionId, setAttendanceSessionId] = useState('')
  const [markedAttendanceKeys, setMarkedAttendanceKeys] = useState<Set<string>>(() => new Set())
  const [viewingSlides, setViewingSlides] = useState<{ courseTitle: string; lessonTitle: string; slides: EduSlide[] } | null>(null)
  const [savingSlot, setSavingSlot] = useState(false)

  // Schedule registration form
  const [courseId, setCourseId] = useState('')
  const [dayOfWeek, setDayOfWeek] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [note, setNote] = useState('')

  const [month, setMonth] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const [selected, setSelected] = useState(new Date().getDate())
  const [activeRoomSlot, setActiveRoomSlot] = useState<TeacherScheduleSlot | null>(null)
  const [sessions, setSessions] = useState<ClassroomSession[]>([])
  const [activeRoomSession, setActiveRoomSession] = useState<ClassroomSession | null>(null)
  const [inCall, setInCall] = useState(false)
  const [showCreateSlot, setShowCreateSlot] = useState(false)
  const [showFocusAiTest, setShowFocusAiTest] = useState(false)
  const [teacherSessions, setTeacherSessions] = useState<TeacherSessionItem[]>([])
  const [callHistory, setCallHistory] = useState<CallHistoryEntry[]>([])
  useEffect(() => {
    apiRequest<CallHistoryEntry[]>('/classroom/call-history').then(setCallHistory).catch(() => { })
  }, [])

  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const offset = (month.getDay() + 6) % 7

  const loadTeacherData = async (silent = false) => {
    try {
      const [courseRes, scheduleRes, studentRes, sessionRes, historyRes] = await Promise.allSettled([
        apiRequest<TeacherCourse[]>('/teacher/courses'),
        apiRequest<TeacherScheduleSlot[]>('/teacher/schedules'),
        apiRequest<TeacherStudentItem[]>('/teacher/students'),
        apiRequest<ClassroomSession[]>('/teacher/sessions'),
        apiRequest<CallHistoryEntry[]>('/classroom/call-history'),
      ])
      if (courseRes.status === 'fulfilled') setCourses(courseRes.value)
      if (scheduleRes.status === 'fulfilled') setSchedules(scheduleRes.value)
      if (studentRes.status === 'fulfilled') setTeacherStudents(studentRes.value)
      if (sessionRes.status === 'fulfilled') {
        setSessions(sessionRes.value)
        setTeacherSessions(sessionRes.value as unknown as TeacherSessionItem[])
      }
      if (historyRes.status === 'fulfilled') setCallHistory(historyRes.value)
      if (!silent) {
        const firstFailed = [courseRes, scheduleRes, studentRes, sessionRes].find(r => r.status === 'rejected')
        if (firstFailed && firstFailed.status === 'rejected') {
          setNotice(firstFailed.reason instanceof Error ? firstFailed.reason.message : 'Một số dữ liệu chưa tải được (hãy thử restart Backend).')
        }
      }
    } catch (err) {
      if (!silent) setNotice(err instanceof Error ? err.message : 'Không tải được dữ liệu giảng dạy.')
    }
  }

  useEffect(() => {
    void loadTeacherData()
  }, [])

  useAutoRefresh(() => loadTeacherData(true), 5000, !inCall)

  function navigate(index: number) { navigatePage(index); setNotice('') }
  function handleBack() { goBack(); setNotice(''); if (page === 5) setInCall(false) }
  function changeMonth(delta: number) { setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1)); setSelected(1) }
  function enterTeacherSession(slot?: TeacherScheduleSlot | null) {
    if (!slot) return
    setActiveRoomSlot(slot)
    setInCall(true)
    navigate(5)
  }

  async function handleCreateSchedule(e: FormEvent) {
    e.preventDefault()
    setSavingSlot(true)
    setNotice('')
    try {
      const created = await apiRequest<TeacherScheduleSlot>('/teacher/schedules', {
        method: 'POST',
        body: JSON.stringify({ courseId, dayOfWeek, startTime, endTime, note: note.trim() || undefined }),
      })
      setSchedules(prev => [created, ...prev])
      setDayOfWeek('')
      setStartTime('')
      setEndTime('')
      setNote('')
      setShowCreateSlot(false)
      setNotice(`Đã đăng ký khung giờ ${created.dayOfWeek} (${created.startTime} - ${created.endTime}).`)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không đăng ký được lịch dạy.')
    } finally {
      setSavingSlot(false)
    }
  }

  async function handleCompleteSlot(id: string) {
    try {
      const updated = await apiRequest<TeacherScheduleSlot>(`/teacher/schedules/${id}/complete`, { method: 'PATCH' })
      setSchedules(prev => prev.map(s => (s.id === updated.id ? updated : s)))
      setNotice(`Đã đánh dấu hoàn thành buổi học ${updated.courseTitle}.`)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không cập nhật được trạng thái.')
    }
  }

  async function handleDeleteSlot(id: string) {
    try {
      await apiRequest<void>(`/teacher/schedules/${id}`, { method: 'DELETE' })
      setSchedules(prev => prev.filter(s => s.id !== id))
      setNotice('Đã xóa khung giờ trống.')
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không xóa được khung giờ.')
    }
  }

  const getSlotDayIndex = (raw: string): number => {
    const k = raw.trim().toUpperCase()
    if (k === 'SUNDAY' || k === 'CHỦ NHẬT' || k === 'CN') return 0
    if (k === 'MONDAY' || k === 'THỨ 2' || k === 'THỨ HAI') return 1
    if (k === 'TUESDAY' || k === 'THỨ 3' || k === 'THỨ BA') return 2
    if (k === 'WEDNESDAY' || k === 'THỨ 4' || k === 'THỨ TƯ') return 3
    if (k === 'THURSDAY' || k === 'THỨ 5' || k === 'THỨ NĂM') return 4
    if (k === 'FRIDAY' || k === 'THỨ 6' || k === 'THỨ SÁU') return 5
    if (k === 'SATURDAY' || k === 'THỨ 7' || k === 'THỨ BẢY') return 6
    return -1
  }
  const toMinutes = (hhmm: string): number => {
    const [h, m] = hhmm.split(':').map(Number)
    return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0)
  }
  const nowLocal = new Date()
  const todayStr = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`
  const endedTodaySlotIds = new Set(
    sessions
      .filter(s => s.sessionDate === todayStr && (s.status !== 'SCHEDULED' || Boolean(s.callEndedAt)))
      .map(s => s.slotId),
  )

  const minutesUntilSlot = (slot: TeacherScheduleSlot): number => {
    const now = new Date()
    const nowDay = now.getDay()
    const nowMin = now.getHours() * 60 + now.getMinutes()
    const targetDay = getSlotDayIndex(slot.dayOfWeek)
    const startMin = toMinutes(slot.startTime)
    const endMin = toMinutes(slot.endTime)
    if (targetDay < 0) return Number.MAX_SAFE_INTEGER
    const dayDiff = (targetDay - nowDay + 7) % 7
    if (dayDiff === 0 && nowMin <= endMin && !endedTodaySlotIds.has(slot.id)) return startMin - nowMin
    const daysAhead = dayDiff === 0 ? 7 : dayDiff
    return daysAhead * 1440 + (startMin - nowMin)
  }

  const bookedSlots = schedules
    .filter(s => s.status === 'BOOKED')
    .sort((a, b) => minutesUntilSlot(a) - minutesUntilSlot(b))
  const completedSlots = schedules.filter(s => s.status === 'COMPLETED')
  const nextBookedSlot = bookedSlots[0]
  const nextClassSession = sessions
    .filter(isUpcomingClassroomSession)
    .sort(compareClassSessions)[0] ?? null
  const nextBannerSlot = (nextClassSession ? schedules.find(s => s.id === nextClassSession.slotId) : undefined) ?? nextBookedSlot
  const activeWeekdays = new Set(schedules.filter(s => s.status !== 'CANCELLED').map(s => normalizeDayVn(s.dayOfWeek)))
  const selectedDateObj = new Date(month.getFullYear(), month.getMonth(), selected)
  const selectedIso = `${selectedDateObj.getFullYear()}-${String(selectedDateObj.getMonth() + 1).padStart(2, '0')}-${String(selectedDateObj.getDate()).padStart(2, '0')}`
  const selectedDayName = JS_DAY_TO_VN[selectedDateObj.getDay()]
  const selectedDaySlots = schedules.filter(s => {
    if (normalizeDayVn(s.dayOfWeek) !== selectedDayName || s.status === 'CANCELLED') return false
    const matched = sessions.find(sess => sess.slotId === s.id && sess.sessionDate === selectedIso)
    return matched?.status !== 'CANCELLED'
  })

  const calendar = <Card className="overflow-hidden">
    <div className="flex items-center justify-between border-b border-[#E8E2D9] bg-[#F3FAF8] px-5 py-4"><h2 className="font-bold text-[#111111]">Lịch dạy của tôi</h2><span className="rounded-xl bg-white p-2 text-[#111111] shadow-2xs"><Icon name="calendar" size={18} /></span></div>
    <div className="p-5">
      <div className="mb-5 flex items-center justify-between">
        <button aria-label="Tháng trước" className="flex h-11 w-9 items-center justify-center rounded-lg hover:bg-[#EAF2FC]" onClick={() => changeMonth(-1)}><Icon name="chevron" size={16} className="rotate-180" /></button>
        <span className="text-sm font-semibold">Tháng {month.getMonth() + 1}, {month.getFullYear()}</span>
        <button aria-label="Tháng sau" className="flex h-11 w-9 items-center justify-center rounded-lg hover:bg-[#EAF2FC]" onClick={() => changeMonth(1)}><Icon name="chevron" size={16} /></button>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(d => <span key={d} className="pb-3 text-xs font-medium text-slate-500">{d}</span>)}
        {Array.from({ length: offset }, (_, i) => <span key={`blank${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const dayNum = i + 1
          const dayName = JS_DAY_TO_VN[new Date(month.getFullYear(), month.getMonth(), dayNum).getDay()]
          const hasSlot = activeWeekdays.has(dayName)
          return (
            <button key={i} onClick={() => setSelected(dayNum)} aria-pressed={selected === dayNum} className={`relative mx-auto flex h-10 w-full max-w-10 flex-col items-center justify-center rounded-lg text-sm transition ${selected === dayNum ? 'bg-[#036F65] font-bold text-white shadow-xs' : 'text-slate-600 hover:bg-[#EAF2FC]'}`}>
              <span>{dayNum}</span>
              {hasSlot && <span className={`mt-0.5 h-1 w-1 rounded-full ${selected === dayNum ? 'bg-amber-300' : 'bg-[#111111]'}`} />}
            </button>
          )
        })}
      </div>
      <div className="mt-5 flex items-center gap-2 border-t border-[#EDF1F5] pt-4 text-xs text-slate-500"><span className="h-2 w-2 rounded-full bg-[#111111]" />Ngày có lịch dạy<span className="ml-auto font-semibold text-[#111111]">{selectedDayName}</span></div>
    </div>
    <div className="border-t border-[#E8E2D9] bg-[#F8FBF9] px-5 pb-5 pt-5">
      <div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-semibold">Lịch {selectedDayName} ({String(selected).padStart(2, '0')}/{String(month.getMonth() + 1).padStart(2, '0')})</h3><span className="rounded-full bg-[#EAF2FC] px-2.5 py-0.5 text-xs font-bold text-[#111111]">{selectedDaySlots.length} buổi</span></div>
      {selectedDaySlots.length === 0 ? <Empty title="Chưa có buổi dạy nào trong ngày" icon="clock" /> : (
        <div className="space-y-2.5">
          {selectedDaySlots.map(s => (
            <div key={s.id} className="rounded-xl border border-[#E8E2D9] bg-white p-3 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#111111]">{s.startTime} - {s.endTime}</span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_CLASS[s.status]}`}>{STATUS_LABEL[s.status]}</span>
              </div>
              <p className="mt-1 text-sm font-medium text-[#1E293B]">{s.courseTitle}</p>
              <p className="mt-0.5 text-xs text-slate-500">{s.studentName ? `Học viên: ${s.studentName}` : 'Chưa có học viên đặt'}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  </Card>

  const nextSession = nextBookedSlot
  return <div className={`bg-[#F3EFE9] text-[#1E293B] ${page === 5 && inCall ? 'h-screen overflow-hidden' : 'min-h-screen'}`}>
    <aside className="fixed bottom-3 left-3 top-3 z-30 flex w-[236px] flex-col rounded-3xl border border-[#E8E2D9] bg-white/95 shadow-[0_12px_32px_rgba(20,20,20,0.07)] backdrop-blur-xs max-lg:w-20"><a href="#" onClick={e => { e.preventDefault(); navigate(0) }} className="flex h-[88px] items-center px-7 max-lg:px-5" aria-label="EduConnect - Trang tổng quan"><span className="max-lg:hidden"><EduConnectLogo subtitle="Giáo viên" /></span><span className="hidden max-lg:inline-flex"><EduConnectLogo compact /></span></a><div className="px-4 pt-2 max-lg:px-2"><nav className="space-y-1.5 overflow-y-auto pr-1">
      <button
        type="button"
        onClick={() => navigate(0)}
        className={`flex h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-[13px] font-semibold transition-colors ${page === 0 ? 'bg-[#EAF2FC] text-[#111111]' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}
      >
        <Icon name="home" size={18} />
        <span className="max-lg:hidden">Trang tổng quan</span>
        {page === 0 && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#111111] max-lg:hidden" />}
      </button>

      <SidebarNavGroup
        icon={<Icon name="calendar" size={18} />}
        label="Lịch dạy & Lớp 1:1"
        active={page === 1 || page === 2 || page === 5}
        defaultOpen
      >
        <SidebarSubItem label="Đăng ký lịch dạy" active={page === 1} onClick={() => navigate(1)} />
        <SidebarSubItem label="Lịch dạy của tôi" active={page === 2} onClick={() => navigate(2)} />
        <SidebarSubItem label="Phòng dạy 1:1" active={page === 5} onClick={() => navigate(5)} />
      </SidebarNavGroup>

      <SidebarNavGroup
        icon={<Icon name="users" size={18} />}
        label="Học viên & Lớp"
        active={page === 3 || page === 4 || page === 8}
        defaultOpen
      >
        <SidebarSubItem label="Quản lý học viên" active={page === 3} onClick={() => navigate(3)} />
        <SidebarSubItem label="Điểm danh" active={page === 4} onClick={() => navigate(4)} />
        <SidebarSubItem label="Đánh giá buổi học" active={page === 8} onClick={() => navigate(8)} />
      </SidebarNavGroup>

      <SidebarNavGroup
        icon={<Icon name="book" size={18} />}
        label="Giáo trình & Điểm"
        active={page === 6 || page === 7}
        defaultOpen
      >
        <SidebarSubItem label="Bài giảng & Slide" active={page === 6} onClick={() => navigate(6)} />
        <SidebarSubItem label="Bài tập & Điểm số" active={page === 7} onClick={() => navigate(7)} />
      </SidebarNavGroup>

      <button
        type="button"
        onClick={() => navigate(9)}
        className={`flex h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-[13px] font-semibold transition-colors ${page === 9 ? 'bg-[#EAF2FC] text-[#111111]' : 'text-[#64748B] hover:bg-slate-50 hover:text-[#1E293B]'
          }`}
      >
        <Icon name="user" size={18} />
        <span className="max-lg:hidden">Cài đặt tài khoản</span>
        {page === 9 && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#111111] max-lg:hidden" />}
      </button>
    </nav></div><div className="mt-auto p-5 max-lg:p-2"><button onClick={() => onLogout && onLogout()} className="flex min-h-12 w-full items-center gap-3 border-t border-slate-100 px-3 pt-3 text-sm font-medium text-red-500"><Icon name="logout" /><span className="max-lg:hidden">Đăng xuất</span></button></div></aside>
    <div className="ml-[252px] flex h-screen flex-col overflow-hidden max-lg:ml-[96px]"><header className="mx-4 mt-3 flex h-[76px] shrink-0 items-center justify-between rounded-2xl border border-[#E8E2D9] bg-white/95 px-7 shadow-[0_8px_24px_rgba(20,20,20,0.06)] backdrop-blur-xl max-sm:mx-2 max-sm:px-4"><div className="flex min-w-0 items-center gap-3.5"><BackButton onClick={handleBack} disabled={!canGoBack} /><div className="min-w-0"><h1 className="truncate text-[19px] font-bold tracking-tight text-slate-800">{page === 5 ? 'Phòng dạy 1:1' : nav[page].label}</h1><div className="flex items-center gap-1.5 truncate text-[12px] text-[#64748B]"><span>Dashboard</span><span>&rsaquo;</span><span className="truncate font-medium text-[#111111]">{page === 5 ? 'Phòng dạy 1:1' : nav[page].label}</span></div></div></div><div className="flex items-center gap-5"><button onClick={() => setNotice('Bạn chưa có thông báo mới.')} aria-label="Thông báo: 0" className="relative flex h-11 w-11 items-center justify-center text-slate-500"><Icon name="bell" size={22} /><span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full border-2 border-white bg-[#036F65] text-xs text-white">0</span></button><div className="flex items-center gap-3 border-l border-slate-200 pl-5"><div className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-[#EAF2FC] text-sm font-bold text-[#111111]">{(currentUser?.fullName || 'G').charAt(0).toUpperCase()}</div><div className="max-sm:hidden"><p className="text-sm font-semibold">{currentUser?.fullName || 'Giáo viên'}</p><p className="mt-1 text-xs text-slate-500">{currentUser?.email || 'Giáo viên'}</p></div></div></div></header>
      <main className={`mx-auto min-h-0 w-full max-w-[1600px] flex-1 overflow-hidden ${page === 5 && inCall ? 'p-3' : 'px-4 pb-3 pt-4'}`}>
        <div className={page === 5 && inCall ? 'h-full overflow-y-auto' : 'h-full overflow-hidden rounded-3xl border border-[#E8E3DA] bg-[#F3EFE9] shadow-[0_4px_16px_rgba(17,17,17,0.03)]'}>
          <div className={page === 5 && inCall ? 'h-full' : 'h-full overflow-y-auto p-6'}>
            {notice && <div role="status" className="mb-5 flex items-center justify-between gap-4 rounded-xl border border-[#A9D3FF] bg-[#EAF2FC] px-4 py-3 text-sm text-[#111111]">{notice}<button className="min-h-11 min-w-11 font-semibold" aria-label="Đóng thông báo" onClick={() => setNotice('')}>×</button></div>}
            {(page === 0 || page === 2) && <><Heading greeting={currentUser?.fullName || 'Giáo viên'} action={<div className="flex flex-wrap items-center gap-2.5"><button type="button" onClick={() => setShowFocusAiTest(true)} className="flex min-h-11 items-center gap-2 rounded-full border border-[#E8E3DA] bg-white px-4 text-sm font-bold text-[#111111] shadow-2xs transition hover:bg-[#FFE59A]">Test AI Tập trung</button><button className={primary} onClick={() => navigate(1)}><Icon name="plus" size={18} />Đăng ký lịch dạy</button></div>} /><div className="grid grid-cols-[minmax(0,1fr)_338px] items-start gap-6 max-xl:grid-cols-1"><div className="space-y-6"><section className="rounded-2xl bg-[#036F65] p-6 text-white"><div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12"><div className="min-w-0 lg:col-span-7"><span className="inline-flex items-center gap-2 rounded-full bg-[#FFE59A] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#111111]"><span className={`h-2 w-2 rounded-full ${(nextClassSession || nextBookedSlot) ? 'bg-emerald-600' : 'bg-[#036F65]'}`} />Buổi dạy 1:1 tiếp theo</span><h2 className="mt-4 text-2xl sm:text-[28px] font-extrabold leading-tight text-white">{nextClassSession?.studentName || nextBookedSlot?.studentName || 'Chưa có học viên đặt lịch'}</h2><p className="mt-2 text-sm text-white/85">{nextClassSession?.courseTitle || nextBookedSlot?.courseTitle || 'Các khung giờ bạn mở sẽ xuất hiện để học viên đặt'}</p><div className="mt-5 flex flex-wrap items-center gap-3"><button onClick={() => { enterTeacherSession(nextBannerSlot) }} disabled={!nextBannerSlot} className="inline-flex items-center gap-2 rounded-full bg-[#FFE59A] px-5 py-2.5 text-[13px] font-bold text-[#111111] transition hover:bg-[#FFD966] disabled:cursor-not-allowed disabled:opacity-50"><Icon name="video" size={16} />Vào lớp dạy<Icon name="arrow" size={15} /></button><button type="button" onClick={() => navigate(5)} className="rounded-full bg-white px-5 py-2.5 text-[13px] font-bold text-[#111111] transition hover:bg-[#F3EFE9]">Phòng dạy 1:1</button></div></div><div className="lg:col-span-5"><div className="rounded-2xl bg-black/20 p-5 text-white"><div className="flex items-center justify-between gap-2"><span className="text-[11px] font-bold uppercase tracking-wider text-white/80">Lịch dạy tiếp theo</span><span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${(nextClassSession || nextBookedSlot) ? 'bg-[#B7E1D1] text-[#111111]' : 'bg-[#FFB5C1] text-[#111111]'}`}>{(nextClassSession || nextBookedSlot) ? 'Đã có lịch' : 'Chưa có lịch'}</span></div><div className="mt-3.5 flex items-center gap-2.5"><Icon name="clock" size={26} className="shrink-0 text-[#FFE59A]" /><span className="text-2xl font-extrabold leading-none tracking-tight text-white">{nextClassSession ? `${nextClassSession.startTime.slice(0, 5)} – ${nextClassSession.endTime.slice(0, 5)}` : (nextBookedSlot ? `${nextBookedSlot.startTime.slice(0, 5)} – ${nextBookedSlot.endTime.slice(0, 5)}` : 'Chưa có giờ')}</span></div><div className="mt-3 flex items-center gap-2 text-sm font-bold text-[#FFE59A]"><Icon name="calendar" size={16} className="shrink-0 text-[#FFE59A]" /><span>{nextClassSession ? nextClassSession.sessionDate : (nextBookedSlot ? nextBookedSlot.dayOfWeek : 'Chưa có ngày')}</span></div><p className="mt-3 text-[11.5px] text-white/80">Không gian kết nối, khơi nguồn tri thức.</p></div></div></div></section><div className="grid grid-cols-3 gap-4 max-sm:grid-cols-1">{[{ label: 'Tổng khung giờ mở', value: schedules.length, unit: 'khung giờ', bg: 'bg-[#FFE59A]' }, { label: 'Đã có học viên đặt', value: bookedSlots.length, unit: 'buổi dạy', bg: 'bg-[#FFB5C1]' }, { label: 'Buổi đã hoàn thành', value: completedSlots.length, unit: 'buổi dạy', bg: 'bg-[#A9D3FF]' }].map(s => <div key={s.label} className={`rounded-2xl border border-[#111111]/70 ${s.bg} p-5 text-[#111111]`}><p className="text-xs font-semibold text-[#111111]/80">{s.label}</p><p className="mt-1.5 text-3xl font-extrabold text-[#111111]">{s.value} <span className="text-xs font-medium text-[#111111]/75">{s.unit}</span></p></div>)}</div><Card><div className="flex items-center justify-between border-b border-[#E8E3DA] bg-[#F8F6F2] px-6 py-4"><h2 className="font-bold text-[#111111]">Lịch dạy sắp tới ({bookedSlots.length})</h2><button onClick={() => navigate(1)} className="flex min-h-10 items-center gap-2 text-sm font-bold text-[#036F65] hover:underline">Quản lý khung giờ<Icon name="arrow" size={16} /></button></div>{bookedSlots.length === 0 ? <><Empty title="Chưa có lịch dạy nào được học viên đặt" description="Đăng ký khung giờ trống hoặc chờ học viên chọn lịch của bạn." /><div className="flex justify-center pb-6"><button onClick={() => navigate(1)} className="flex min-h-11 items-center gap-2 rounded-full border border-[#E8E3DA] bg-white px-5 text-sm font-bold text-[#111111] hover:bg-[#FFE59A]"><Icon name="plus" size={17} />Đăng ký lịch ngay</button></div></> : <div className="divide-y divide-[#EFECE6]">{bookedSlots.map(s => <div key={s.id} className="flex flex-wrap items-center justify-between gap-4 px-6 py-4"><div><p className="font-semibold text-[#111111]">{s.courseTitle}</p><div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500"><span className="inline-flex items-center rounded-full bg-[#B7E1D1] px-2.5 py-0.5 text-[11px] font-bold text-[#111111]">HV: {s.studentName}</span><span className="inline-flex items-center rounded-full bg-[#FFE59A] px-2.5 py-0.5 text-[11px] font-bold text-[#111111]">{s.dayOfWeek} · {s.startTime.slice(0, 5)} – {s.endTime.slice(0, 5)}</span></div></div><button onClick={() => { enterTeacherSession(s) }} className="rounded-full bg-[#036F65] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#025A52]">Vào lớp 1:1</button></div>)}</div>}</Card></div><div className="space-y-5">{calendar}<div className="flex items-start gap-3 rounded-2xl border border-[#111111]/70 bg-[#FFE59A] p-4"><span className="mt-0.5 text-[#111111]"><Icon name="shield" size={20} /></span><div><p className="text-sm font-bold text-[#111111]">Dạy học cùng educonnect</p><p className="mt-1 text-sm leading-6 text-[#111111]/80">Kiểm tra micro và camera trước khi bắt đầu buổi dạy để có trải nghiệm tốt nhất.</p></div></div></div></div></>}
            {page === 1 && <><Heading title="Đăng ký lịch dạy" subtitle="Chủ động sắp xếp thời gian, kết nối với học viên." />{showCreateSlot && <Card className="mb-6 p-6"><div className="mb-6 flex items-center justify-between"><h2 className="font-semibold">Thông tin lịch dạy</h2><button type="button" onClick={() => setShowCreateSlot(false)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-600 hover:bg-slate-50"><Icon name="close" size={14} />Đóng</button></div><form onSubmit={handleCreateSchedule}><div className="grid grid-cols-2 gap-5 max-sm:grid-cols-1"><label className="space-y-2 text-sm font-medium">Khóa học / Môn dạy<select required className={`${field} mt-2`} value={courseId} onChange={e => setCourseId(e.target.value)}><option value="" disabled>Chọn khóa học phụ trách</option>{courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label><label className="text-sm font-medium">Ngày / Thứ<select required className={`${field} mt-2`} value={dayOfWeek} onChange={e => setDayOfWeek(e.target.value)}><option value="" disabled>Chọn thứ</option>{DAYS_OF_WEEK.map(d => <option key={d} value={d}>{d}</option>)}</select></label><label className="text-sm font-medium">Từ giờ<input aria-label="Từ giờ" type="time" required value={startTime} onChange={e => setStartTime(e.target.value)} className={`${field} mt-2`} /></label><label className="text-sm font-medium">Đến giờ<input aria-label="Đến giờ" type="time" required min={startTime || undefined} value={endTime} onChange={e => setEndTime(e.target.value)} className={`${field} mt-2`} /></label><label className="col-span-full text-sm font-medium">Ghi chú<textarea value={note} onChange={e => setNote(e.target.value)} className={`${field} mt-2 resize-none`} rows={3} placeholder="Nhập ghi chú cho lịch dạy..." /></label></div><div className="mt-5 flex items-center justify-between">{courses.length === 0 && <span className="text-xs text-amber-700">Bạn chưa được Admin phân công khóa học nào.</span>}<button disabled={savingSlot || courses.length === 0} className={`${primary} ml-auto`}><Icon name="plus" size={18} />{savingSlot ? 'Đang lưu...' : 'Đăng ký lịch dạy'}</button></div></form></Card>}<Card className="overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-6"><h2 className="font-semibold">Thời khóa biểu dạy của tôi <span className="ml-2 text-sm text-slate-500">({schedules.length} khung giờ)</span></h2><button type="button" onClick={() => setShowCreateSlot(v => !v)} className={primary}><Icon name={showCreateSlot ? 'close' : 'plus'} size={17} />{showCreateSlot ? 'Đóng' : 'Đăng ký lịch dạy'}</button></div><WeeklyCalendarGrid slots={schedules} renderFooter={(s) => <div className="flex items-center justify-end gap-1.5">{s.status === 'BOOKED' && <><button type="button" onClick={() => { enterTeacherSession(s) }} className="rounded-md bg-[#036F65] px-2 py-1 text-[11px] font-semibold text-white hover:bg-[#025A52]">Vào lớp</button><button type="button" title="Đánh dấu hoàn thành" onClick={() => handleCompleteSlot(s.id)} className="flex size-7 items-center justify-center rounded-md border border-slate-200 bg-white text-emerald-600 hover:bg-emerald-50"><Icon name="check" size={14} /></button></>}{(s.status === 'AVAILABLE' || s.status === 'CANCELLED') && <button type="button" title="Xóa khung giờ" onClick={() => handleDeleteSlot(s.id)} className="flex size-7 items-center justify-center rounded-md border border-slate-200 bg-white text-red-600 hover:bg-red-50"><Icon name="trash" size={14} /></button>}</div>} /></Card></>}
            {(page === 3 || page === 4 || page === 6 || page === 7) && (() => {
              const query = searchStudent.trim().toLowerCase()
              const emails = new Map(teacherStudents.map(st => [st.studentId, st.studentEmail]))
              const matchesFilter = (row: { courseId: string; studentId: string; studentName: string }) =>
                (!selectedCourseFilter || row.courseId === selectedCourseFilter) &&
                (!selectedStudentFilter || row.studentId === selectedStudentFilter) &&
                (!query || row.studentName.toLowerCase().includes(query) || emails.get(row.studentId)?.toLowerCase().includes(query) === true)
              const filteredStudents = teacherStudents.filter(matchesFilter)

              const filteredCourses = selectedCourseFilter
                ? courses.filter(c => c.id === selectedCourseFilter)
                : courses

              return <>
                <Card className="mb-6 p-4">
                  <div className="grid grid-cols-3 gap-4 max-sm:grid-cols-1">
                    <select
                      aria-label="Chọn khóa học"
                      className={field}
                      value={selectedCourseFilter}
                      onChange={e => setSelectedCourseFilter(e.target.value)}
                    >
                      <option value="">Tất cả khóa học</option>
                      {courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                    </select>
                    <select
                      aria-label="Chọn học viên"
                      className={field}
                      value={selectedStudentFilter}
                      onChange={e => setSelectedStudentFilter(e.target.value)}
                    >
                      <option value="">Tất cả học viên</option>
                      {Array.from(new Map(teacherStudents.map(st => [st.studentId, st.studentName])).entries()).map(([id, name]) => (
                        <option key={id} value={id}>{name}</option>
                      ))}
                    </select>
                    <div className="relative">
                      <Icon name="search" className="absolute left-3 top-3.5 text-slate-400" size={18} />
                      <input
                        aria-label="Tìm kiếm học viên"
                        className={`${field} pl-10`}
                        placeholder="Tìm kiếm theo tên hoặc email..."
                        value={searchStudent}
                        onChange={e => setSearchStudent(e.target.value)}
                      />
                    </div>
                  </div>
                </Card>

                {page === 3 && (() => {
                  const uniqueStudentCount = new Set(filteredStudents.map(s => s.studentId)).size
                  const uniqueCourseCount = new Set(filteredStudents.map(s => s.courseId)).size
                  return (
                    <div className="space-y-6">
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <Card className="p-5">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-xs font-semibold text-slate-500">Học viên đang phụ trách</p>
                              <p className="mt-1 text-2xl font-extrabold text-[#111111]">{uniqueStudentCount}</p>
                            </div>
                            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF2FC] text-[#111111]">
                              <Icon name="users" size={18} />
                            </span>
                          </div>
                        </Card>
                        <Card className="p-5">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-xs font-semibold text-slate-500">Khóa học đang dạy</p>
                              <p className="mt-1 text-2xl font-extrabold text-[#111111]">{uniqueCourseCount}</p>
                            </div>
                            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF2FC] text-[#111111]">
                              <Icon name="book" size={18} />
                            </span>
                          </div>
                        </Card>
                        <Card className="p-5">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-xs font-semibold text-slate-500">Lịch học cố định</p>
                              <p className="mt-1 text-2xl font-extrabold text-[#16A34A]">{filteredStudents.length}</p>
                            </div>
                            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF2FC] text-[#111111]">
                              <Icon name="calendar" size={18} />
                            </span>
                          </div>
                        </Card>
                      </div>

                      <Card className="overflow-hidden">
                        <div className="flex items-center justify-between border-b border-[#E8E2D9] bg-[#F3FAF8] px-5 py-4">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#111111] shadow-2xs">
                              <Icon name="users" size={16} />
                            </span>
                            <h2 className="text-[14px] font-bold text-[#111111]">Danh sách học viên phụ trách</h2>
                          </div>
                          <span className="rounded-full bg-[#036F65] px-2.5 py-0.5 text-[11px] font-bold text-white">{filteredStudents.length}</span>
                        </div>
                        <div className="max-h-[480px] divide-y divide-[#EDF1F5] overflow-y-auto p-4">
                          {filteredStudents.length === 0 ? (
                            <Empty title="Chưa có học viên nào phù hợp" icon="users" />
                          ) : (
                            filteredStudents.map((st, idx) => (
                              <div key={`${st.studentId}-${st.courseId}-${idx}`} className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
                                <div className="flex items-center gap-3">
                                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EAF2FC] text-xs font-bold text-[#111111]">
                                    {(st.studentName || 'H').charAt(0).toUpperCase()}
                                  </span>
                                  <div>
                                    <p className="text-sm font-bold text-[#1E293B]">{st.studentName}</p>
                                    <p className="text-[11.5px] text-slate-500">{st.studentEmail}</p>
                                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                      <span className="inline-flex rounded-full bg-[#EAF2FC] px-2.5 py-0.5 text-[11px] font-bold text-[#111111]">
                                        {st.courseTitle}
                                      </span>
                                      <span className="inline-flex rounded-full bg-[#FDF3E7] px-2.5 py-0.5 text-[11px] font-bold text-[#8A4B08]">
                                        {st.scheduleInfo}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const matched = schedules.find(
                                      s => s.status === 'BOOKED' && s.courseId === st.courseId && s.studentId === st.studentId,
                                    )
                                    const matchedSession = sessions
                                      .filter(cs => (matched ? cs.slotId === matched.id : cs.courseId === st.courseId && cs.studentId === st.studentId) && isUpcomingClassroomSession(cs))
                                      .sort(compareClassSessions)[0] ?? null
                                    if (matched) setActiveRoomSlot(matched)
                                    setActiveRoomSession(matchedSession)
                                    navigate(5)
                                  }}
                                  className="rounded-full bg-[#EAF2FC] px-4 py-2 text-xs font-bold text-[#111111] transition hover:bg-[#036F65] hover:text-white"
                                >
                                  Vào lớp 1:1
                                </button>
                              </div>
                            ))
                          )}
                        </div>
                      </Card>
                    </div>
                  )
                })()}

                {page === 4 && (() => {
                  const filteredSessions = teacherSessions.filter(matchesFilter)
                  const eligibleCount = filteredSessions.filter(s =>
                    s.status === 'COMPLETED' || (s.status === 'SCHEDULED' && Date.parse(`${s.sessionDate}T${s.startTime}+07:00`) <= Date.now()),
                  ).length
                  return (
                    <div className="space-y-6">
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <Card className="p-5">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-xs font-semibold text-slate-500">Tổng buổi phụ trách</p>
                              <p className="mt-1 text-2xl font-extrabold text-[#111111]">{filteredSessions.length}</p>
                            </div>
                            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF2FC] text-[#111111]">
                              <Icon name="calendar" size={18} />
                            </span>
                          </div>
                        </Card>
                        <Card className="p-5">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-xs font-semibold text-slate-500">Có thể điểm danh</p>
                              <p className="mt-1 text-2xl font-extrabold text-[#111111]">{eligibleCount}</p>
                            </div>
                            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF2FC] text-[#111111]">
                              <Icon name="check" size={18} />
                            </span>
                          </div>
                        </Card>
                        <Card className="p-5">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-xs font-semibold text-slate-500">Đã hoàn thành</p>
                              <p className="mt-1 text-2xl font-extrabold text-[#16A34A]">
                                {filteredSessions.filter(s => s.status === 'COMPLETED').length}
                              </p>
                            </div>
                            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF2FC] text-[#111111]">
                              <Icon name="clock" size={18} />
                            </span>
                          </div>
                        </Card>
                      </div>

                      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
                        <AttendancePanel
                          sessions={filteredSessions}
                          selectedSessionId={attendanceSessionId}
                          onSelectSessionId={setAttendanceSessionId}
                          onAttendanceKeysChange={setMarkedAttendanceKeys}
                        />
                        <Card className="overflow-hidden">
                          <div className="flex items-center justify-between border-b border-[#E8E2D9] bg-[#F3FAF8] px-5 py-4">
                            <div className="flex items-center gap-2.5">
                              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#111111] shadow-2xs">
                                <Icon name="calendar" size={16} />
                              </span>
                              <h2 className="text-[14px] font-bold text-[#111111]">Danh sách buổi học phụ trách</h2>
                            </div>
                            <span className="rounded-full bg-[#036F65] px-2.5 py-0.5 text-[11px] font-bold text-white">{filteredSessions.length}</span>
                          </div>
                          <div className="max-h-[480px] divide-y divide-[#EDF1F5] overflow-y-auto p-4">
                            {filteredSessions.length === 0 ? (
                              <Empty title="Chưa có buổi học phù hợp" icon="calendar" />
                            ) : (
                              filteredSessions.map(sess => {
                                const canMark = sess.status === 'COMPLETED' || (sess.status === 'SCHEDULED'
                                  && Date.parse(`${sess.sessionDate}T${sess.startTime}+07:00`) <= Date.now())
                                const isMarked = markedAttendanceKeys.has(`${sess.id}-${sess.studentId}`)
                                const selected = attendanceSessionId === sess.id
                                return (
                                  <button
                                    key={sess.id}
                                    type="button"
                                    disabled={!canMark}
                                    onClick={() => setAttendanceSessionId(sess.id)}
                                    className={`flex w-full flex-wrap items-center justify-between gap-3 rounded-xl px-3 py-3 text-left transition ${selected ? 'bg-[#EAF2FC]' : canMark ? 'hover:bg-[#F8FBF9]' : 'opacity-65 cursor-not-allowed'
                                      }`}
                                  >
                                    <div>
                                      <p className="text-xs font-bold text-[#1E293B]">{sess.studentName} · {sess.courseTitle}</p>
                                      <p className="mt-0.5 text-[11.5px] text-slate-500">
                                        {sess.sessionDate} · {sess.startTime.slice(0, 5)} – {sess.endTime.slice(0, 5)}
                                      </p>
                                    </div>
                                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${sess.status === 'CANCELLED'
                                      ? 'bg-red-50 text-red-600'
                                      : isMarked
                                        ? 'bg-[#B7E1D1] text-[#111111]'
                                        : sess.status === 'COMPLETED'
                                          ? 'bg-emerald-50 text-emerald-700'
                                          : canMark
                                            ? 'bg-[#036F65] text-white'
                                            : 'bg-slate-100 text-slate-500'
                                      }`}>
                                      {sess.status === 'CANCELLED'
                                        ? 'Đã hủy'
                                        : isMarked
                                          ? 'Đã điểm danh'
                                          : sess.status === 'COMPLETED'
                                            ? 'Hoàn thành'
                                            : canMark
                                              ? 'Điểm danh ngay'
                                              : 'Chưa đến giờ'}
                                    </span>
                                  </button>
                                )
                              })
                            )}
                          </div>
                        </Card>
                      </div>
                    </div>
                  )
                })()}

                {page === 6 && (() => {
                  return (
                    <div className="space-y-6">
                      <Card className="overflow-hidden">
                        <div className="flex items-center justify-between border-b border-[#E8E2D9] bg-[#F3FAF8] px-5 py-4">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#111111] shadow-2xs">
                              <Icon name="book" size={16} />
                            </span>
                            <h2 className="text-[14px] font-bold text-[#111111]">Giáo trình &amp; Slide bài giảng</h2>
                          </div>
                          <span className="rounded-full bg-[#036F65] px-2.5 py-0.5 text-[11px] font-bold text-white">{filteredCourses.length} khóa</span>
                        </div>
                        <div className="grid grid-cols-1 gap-4 p-5 lg:grid-cols-2">
                          {filteredCourses.length === 0 ? (
                            <div className="col-span-full flex min-h-32 flex-col items-center justify-center rounded-xl border border-dashed border-[#CBE0DC] bg-[#F3FAF8]/60 text-sm text-slate-500">
                              <Icon name="file" size={28} />
                              <p className="mt-2">Bạn chưa được Admin phân công khóa học nào.</p>
                            </div>
                          ) : (
                            filteredCourses.map(course => (
                              <div key={course.id} className="rounded-2xl border border-[#E8E2D9] bg-white p-4 shadow-2xs">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <h4 className="text-sm font-bold text-[#1E293B]">{course.title}</h4>
                                      {course.levelName && (
                                        <span className="rounded-full bg-[#EAF2FC] px-2.5 py-0.5 text-[11px] font-bold text-[#111111]">
                                          {course.levelName}
                                        </span>
                                      )}
                                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                                        {course.totalSessions ?? 36} buổi
                                      </span>
                                    </div>
                                    <p className="mt-1 text-xs text-slate-500">
                                      {course.lessons?.length || 0} bài học chuẩn nạp từ Level
                                      {(course.startDate || course.endDate) && ` · Thời gian: ${course.startDate || '--'} → ${course.endDate || '--'}`}
                                    </p>
                                  </div>
                                </div>
                                {course.lessons && course.lessons.length > 0 && (
                                  <div className="mt-3 divide-y divide-[#EDF1F5] border-t border-[#EDF1F5] pt-2">
                                    {course.lessons.map(lesson => {
                                      const slides = safeParseJson<EduSlide[]>(lesson.slidesJson, [])
                                      const exercises = safeParseJson<unknown[]>(lesson.exercisesJson, [])
                                      return (
                                        <div key={lesson.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                                          <div className="min-w-0 flex-1 pr-2">
                                            <span className="font-semibold text-[#111111]">{lesson.unitTitle}: </span>
                                            <span className="font-medium text-[#1E293B]">{lesson.title}</span>
                                            <span className="ml-2 text-slate-400">
                                              ({slides.length} slide{exercises.length > 0 ? ` · ${exercises.length} phần bài tập` : ''})
                                            </span>
                                          </div>
                                          {slides.length > 0 && (
                                            <button
                                              type="button"
                                              onClick={() => setViewingSlides({ courseTitle: course.title, lessonTitle: lesson.title, slides })}
                                              className="shrink-0 rounded-full bg-[#036F65] px-3.5 py-1.5 text-[11px] font-bold text-white shadow-2xs transition hover:bg-[#111111]"
                                            >
                                              Xem Slide
                                            </button>
                                          )}
                                        </div>
                                      )
                                    })}
                                  </div>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      </Card>
                    </div >
                  )
                })()}

                {page === 7 && (() => {
                  const exerciseLessons = filteredCourses.flatMap(course =>
                    (course.lessons ?? [])
                      .map(l => ({
                        courseTitle: course.title,
                        lesson: l,
                        exerciseCount: safeParseJson<unknown[]>(l.exercisesJson, []).length,
                      }))
                      .filter(item => item.exerciseCount > 0),
                  )
                  return (
                    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
                      <GradingPanel
                        matchesFilter={matchesFilter}
                        lessons={courses.flatMap(course => course.lessons ?? [])}
                      />
                      <Card className="overflow-hidden">
                        <div className="flex items-center justify-between border-b border-[#E8E2D9] bg-[#F3FAF8] px-5 py-4">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#111111] shadow-2xs">
                              <Icon name="file" size={16} />
                            </span>
                            <h2 className="text-[14px] font-bold text-[#111111]">Danh sách bài tập theo giáo trình</h2>
                          </div>
                          <span className="rounded-full bg-[#036F65] px-2.5 py-0.5 text-[11px] font-bold text-white">{exerciseLessons.length}</span>
                        </div>
                        <div className="max-h-[460px] divide-y divide-[#EDF1F5] overflow-y-auto p-4">
                          {exerciseLessons.length === 0 ? (
                            <Empty title="Chưa có bài tập nào trong khóa học" icon="file" />
                          ) : (
                            exerciseLessons.map(item => (
                              <div key={item.lesson.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-xs font-bold text-[#1E293B]">{item.lesson.title}</p>
                                  <p className="mt-0.5 text-[11px] text-slate-500">
                                    {item.courseTitle} · {item.lesson.unitTitle}
                                  </p>
                                </div>
                                <span className="rounded-full bg-[#EAF2FC] px-2.5 py-0.5 text-[11px] font-bold text-[#111111]">
                                  {item.exerciseCount} phần bài tập
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      </Card>
                    </div>
                  )
                })()}
              </>
            })()}
            {page === 8 && <TeacherLeaveAndReviewsPanel sessions={teacherSessions} />}
            {page === 9 && <TeacherSettings />}
            {page === 5 && (() => {
              const upcomingTeacherSessions = sessions
                .filter(isUpcomingClassroomSession)
                .sort(compareClassSessions)
              const currentSession = activeRoomSession ?? upcomingTeacherSessions[0] ?? null
              const roomSlot = activeRoomSlot ?? nextBookedSlot ?? null
              const canEnterRoom = Boolean(currentSession && isWithinClassroomWindow(currentSession))
              return inCall && currentSession ? (
                <LiveClassroom
                  roomId={currentSession.id}
                  role="TEACHER"
                  selfName={currentUser?.fullName || 'Giáo viên'}
                  peerName={currentSession.studentName || roomSlot?.studentName || 'Học viên'}
                  courseTitle={currentSession.courseTitle || roomSlot?.courseTitle || 'Phòng dạy 1:1'}
                  onLeave={(summary: CallEndSummary) => {
                    const entry: CallHistoryEntry = {
                      id: `${Date.now()}`,
                      roomId: currentSession.id,
                      courseTitle: currentSession.courseTitle || roomSlot?.courseTitle || 'Phòng dạy 1:1',
                      lessonTitle: describeClassSession(currentSession),
                      peerName: currentSession.studentName || roomSlot?.studentName || 'Học viên',
                      durationSeconds: summary.durationSeconds,
                      endedAt: new Date().toLocaleString('vi-VN'),
                      recordUrl: summary.recordUrl,
                    };
                    setCallHistory(prev => [entry, ...prev.filter(item => item.roomId !== entry.roomId)]);
                    Promise.all([
                      apiRequest<CallHistoryEntry[]>('/classroom/call-history'),
                      apiRequest<ClassroomSession[]>('/teacher/sessions'),
                    ]).then(([hist, sess]) => {
                      setCallHistory(hist);
                      setSessions(sess);
                      setTeacherSessions(sess as unknown as TeacherSessionItem[]);
                    }).catch(() => { });
                    setInCall(false);
                    setActiveRoomSession(null);
                    setActiveRoomSlot(null);
                  }}
                />
              ) : (
                <CallHistoryPanel
                  role="TEACHER"
                  history={callHistory}
                  hasActiveSchedule={Boolean(currentSession || roomSlot)}
                  activeCourseTitle={currentSession?.courseTitle || roomSlot?.courseTitle || 'Phòng dạy 1:1'}
                  activePeerName={currentSession?.studentName || roomSlot?.studentName || 'Học viên'}
                  activeScheduleText={
                    currentSession
                      ? describeClassSession(currentSession)
                      : roomSlot
                        ? `${roomSlot.dayOfWeek} · ${roomSlot.startTime} - ${roomSlot.endTime}`
                        : undefined
                  }
                  canStartCall={canEnterRoom}
                  callWindowMessage={
                    currentSession
                      ? `Phòng dạy mở trước giờ bắt đầu 15 phút (${describeClassSession(currentSession)}).`
                      : 'Chưa có buổi dạy nào trong khung giờ mở phòng.'
                  }
                  upcomingSessions={upcomingTeacherSessions}
                  onJoinSession={(session) => {
                    setActiveRoomSession(session)
                    if (isWithinClassroomWindow(session)) setInCall(true)
                  }}
                  onStartCall={() => { if (canEnterRoom) setInCall(true) }}
                  onGoToSchedule={() => navigate(1)}
                  onBackDashboard={() => navigate(0)}
                />
              )
            })()}
          </div>
        </div></main></div >

    {showFocusAiTest && <FocusAiPreviewModal onClose={() => setShowFocusAiTest(false)} />
    }
    {
      viewingSlides && (
        <EduConnectSlideViewer
          courseOrLevelName={viewingSlides.courseTitle}
          lessonTitle={viewingSlides.lessonTitle}
          slides={viewingSlides.slides}
          onClose={() => setViewingSlides(null)}
        />
      )
    }
    {
      !(page === 5 && inCall) && (
        <SupportChatbot
          variant="TEACHER"
          userName={currentUser?.fullName}
          mySlots={schedules
            .filter(s => s.status === 'BOOKED')
            .map(s => ({
              id: s.id,
              courseTitle: s.courseTitle,
              teacherName: currentUser?.fullName || 'Giáo viên',
              dayOfWeek: s.dayOfWeek,
              startTime: s.startTime,
              endTime: s.endTime,
            }))}
          upcomingSessions={sessions
            .filter(isUpcomingClassroomSession)
            .sort(compareClassSessions)}
          enrolledCourses={courses.map(c => ({
            id: c.id,
            title: c.title,
            teacherName: currentUser?.fullName || 'Giáo viên',
            totalSessions: c.totalSessions,
          }))}
          onNavigate={(target) => {
            if (target === 'schedule') navigate(1)
            else if (target === 'classroom') navigate(5)
            else if (target === 'reviews') navigate(4)
          }}
        />
      )
    }
  </div >
}

function TeacherLeaveAndReviewsPanel({ sessions }: { sessions: TeacherSessionItem[] }) {
  const [reviews, setReviews] = useState<any[]>([])
  const [marks, setMarks] = useState<{ id: string; sessionId: string; studentId: string; present: boolean; excused: boolean; score: number | null; notes: string | null }[]>([])
  const [ratingFilter, setRatingFilter] = useState<'ALL' | '5' | '4' | 'LOW'>('ALL')
  const [selectedSessionId, setSelectedSessionId] = useState('')
  const [remarkText, setRemarkText] = useState('')
  const [remarkScore, setRemarkScore] = useState('')
  const [savingRemark, setSavingRemark] = useState(false)
  const [remarkMsg, setRemarkMsg] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([
      apiRequest<any[]>('/teacher/reviews'),
      apiRequest<{ id: string; sessionId: string; studentId: string; present: boolean; excused: boolean; score: number | null; notes: string | null }[]>('/teacher/attendance'),
    ])
      .then(([rv, mk]) => {
        setReviews(rv)
        setMarks(mk)
      })
      .catch(e => setError(e instanceof Error ? e.message : 'Không tải được dữ liệu đánh giá buổi học.'))
  }, [])

  const eligibleSessions = sessions.filter(
    s => s.status === 'COMPLETED' || (s.status === 'SCHEDULED' && Date.parse(`${s.sessionDate}T${s.startTime}+07:00`) <= Date.now()),
  )
  const currentSession = eligibleSessions.find(s => s.id === selectedSessionId) ?? eligibleSessions[0] ?? null
  const markMap = new Map(marks.map(m => [`${m.sessionId}-${m.studentId}`, m]))
  const currentMark = currentSession ? markMap.get(`${currentSession.id}-${currentSession.studentId}`) : undefined

  useEffect(() => {
    setRemarkText(currentMark?.notes ?? '')
    setRemarkScore(currentMark?.score != null ? String(currentMark.score) : '')
    setRemarkMsg('')
  }, [currentSession?.id, currentMark?.notes, currentMark?.score])

  const handleSaveRemark = async (e: FormEvent) => {
    e.preventDefault()
    if (!currentSession || savingRemark) return
    setSavingRemark(true)
    setError('')
    setRemarkMsg('')
    try {
      const present = currentMark ? currentMark.present : true
      const excused = currentMark ? currentMark.excused : false
      const saved = await apiRequest<{ id: string; sessionId: string; studentId: string; present: boolean; excused: boolean; score: number | null; notes: string | null }>(
        `/teacher/sessions/${currentSession.id}/attendance`,
        {
          method: 'POST',
          body: JSON.stringify({
            studentId: currentSession.studentId,
            present,
            excused,
            score: present && remarkScore !== '' ? Number(remarkScore) : null,
            notes: remarkText.trim() || null,
          }),
        },
      )
      setMarks(prev => [saved, ...prev.filter(m => m.id !== saved.id)])
      setRemarkMsg('Đã lưu nhận xét buổi học lên hệ thống.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không lưu được nhận xét.')
    } finally {
      setSavingRemark(false)
    }
  }

  const fiveStarCount = reviews.filter(r => Number(r.rating) === 5).length
  const avgRating = reviews.length
    ? (reviews.reduce((s, r) => s + Number(r.rating || 0), 0) / reviews.length).toFixed(1)
    : '--'
  const remarkedMarks = marks.filter(m => m.notes && m.notes.trim().length > 0)

  const filteredReviews = reviews.filter(r => {
    if (ratingFilter === 'ALL') return true
    if (ratingFilter === '5') return Number(r.rating) === 5
    if (ratingFilter === '4') return Number(r.rating) === 4
    return Number(r.rating) <= 3
  })

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">Nhận xét đã lưu</p>
              <p className="mt-1 text-2xl font-extrabold text-[#111111]">{remarkedMarks.length}</p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF2FC] text-[#111111]">
              <Icon name="edit" size={18} />
            </span>
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">Đánh giá 5 sao</p>
              <p className="mt-1 text-2xl font-extrabold text-[#16A34A]">{fiveStarCount}</p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Icon name="check" size={18} />
            </span>
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">Đánh giá trung bình</p>
              <p className="mt-1 text-2xl font-extrabold text-[#111111]">
                {avgRating} <span className="text-base text-amber-500">★</span>
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FDF3E7] text-[#8A4B08]">
              <Icon name="clock" size={18} />
            </span>
          </div>
        </Card>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-600">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E2D9] bg-[#F3FAF8] px-5 py-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#111111] shadow-2xs">
                <Icon name="edit" size={16} />
              </span>
              <h3 className="text-[14px] font-bold text-[#111111]">Điền nhận xét buổi học</h3>
            </div>
            <span className="rounded-full bg-[#036F65] px-2.5 py-0.5 text-[11px] font-bold text-white">{remarkedMarks.length}</span>
          </div>
          <div className="space-y-4 p-5">
            {eligibleSessions.length === 0 ? (
              <Empty title="Chưa có buổi học nào đã bắt đầu để nhận xét" icon="calendar" />
            ) : (
              <form onSubmit={handleSaveRemark} className="space-y-4">
                <label className="block text-xs font-semibold text-slate-600">
                  Chọn buổi học
                  <select
                    className={`${field} mt-1.5`}
                    value={currentSession?.id || ''}
                    onChange={e => setSelectedSessionId(e.target.value)}
                  >
                    {eligibleSessions.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.sessionDate} · {s.startTime.slice(0, 5)} · {s.studentName} · {s.courseTitle}
                      </option>
                    ))}
                  </select>
                </label>

                {currentSession && (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl bg-[#F8FBF9] px-3.5 py-2.5 text-xs">
                    <span className="inline-flex rounded-full bg-[#EAF2FC] px-2.5 py-0.5 font-bold text-[#111111]">
                      {currentSession.studentName}
                    </span>
                    <span className="inline-flex rounded-full bg-[#FDF3E7] px-2.5 py-0.5 font-bold text-[#8A4B08]">
                      {currentSession.sessionDate} · {currentSession.startTime.slice(0, 5)} – {currentSession.endTime.slice(0, 5)}
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="block text-xs font-semibold text-slate-600 sm:col-span-1">
                    Điểm buổi học (0–10)
                    <input
                      type="number"
                      min="0"
                      max="10"
                      step="0.5"
                      value={remarkScore}
                      onChange={e => setRemarkScore(e.target.value)}
                      placeholder="VD: 9.0"
                      className={`${field} mt-1.5`}
                    />
                  </label>
                  <label className="block text-xs font-semibold text-slate-600 sm:col-span-2">
                    Nhận xét gửi học viên &amp; phụ huynh
                    <textarea
                      rows={3}
                      value={remarkText}
                      onChange={e => setRemarkText(e.target.value)}
                      placeholder="Nhập nhận xét về mức độ tập trung, phát âm, bài tập..."
                      className={`${field} mt-1.5 resize-none`}
                    />
                  </label>
                </div>

                {remarkMsg && (
                  <p className="rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700">
                    {remarkMsg}
                  </p>
                )}

                <div className="flex justify-end">
                  <button type="submit" disabled={savingRemark || !currentSession} className={primary}>
                    {savingRemark ? 'Đang lưu...' : 'Lưu nhận xét'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E2D9] bg-[#F3FAF8] px-5 py-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#111111] shadow-2xs">
                <Icon name="bell" size={16} />
              </span>
              <h3 className="text-[14px] font-bold text-[#111111]">Đánh giá sau buổi học</h3>
            </div>
            <span className="rounded-full bg-[#036F65] px-2.5 py-0.5 text-[11px] font-bold text-white">{filteredReviews.length}</span>
          </div>
          <div className="flex flex-wrap gap-1.5 border-b border-[#EDF1F5] px-5 py-3">
            {([
              ['ALL', 'Tất cả'],
              ['5', '5 ★'],
              ['4', '4 ★'],
              ['LOW', '≤ 3 ★'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setRatingFilter(key)}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${ratingFilter === key ? 'bg-[#036F65] text-white' : 'bg-[#F8F6F2] text-slate-600 hover:bg-[#EAF2FC]'
                  }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="max-h-[460px] divide-y divide-[#EDF1F5] overflow-y-auto p-5">
            {filteredReviews.length === 0 ? (
              <Empty title="Chưa có đánh giá nào từ học viên" icon="bell" />
            ) : (
              filteredReviews.map(r => (
                <div key={r.id} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EAF2FC] text-xs font-bold text-[#111111]">
                        {(r.studentName || 'H').charAt(0).toUpperCase()}
                      </span>
                      <div>
                        <p className="text-sm font-bold text-[#1E293B]">{r.studentName}</p>
                        <p className="text-[11px] text-slate-500">{r.courseTitle} · {r.sessionDate}</p>
                      </div>
                    </div>
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-600">
                      {'★'.repeat(r.rating)} ({r.rating}/5)
                    </span>
                  </div>
                  {r.comment && (
                    <p className="mt-2 rounded-lg bg-[#F8FBF9] px-3 py-2 text-xs leading-relaxed text-slate-700">
                      “{r.comment}”
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}

export default TeacherPortal
