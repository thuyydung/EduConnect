import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { EduConnectLogo } from '../../components/common/EduConnectLogo'
import { BackButton } from '../../components/common/BackButton'
import { SidebarNavGroup, SidebarSubItem } from '../../components/common/SidebarNavGroup'
import { EduConnectSlideViewer } from '../../components/common/EduConnectSlideViewer'
import { EduConnectExerciseViewer } from '../../components/common/EduConnectExerciseViewer'
import { LiveClassroom, type CallEndSummary } from '../../components/classroom/LiveClassroom'
import { FocusAiPreviewModal } from '../../components/classroom/FocusAiPreviewModal'
import { CallHistoryPanel, type CallHistoryEntry } from '../../components/classroom/CallHistoryPanel'
import { compareClassSessions, describeClassSession, isUpcomingClassroomSession, isWithinClassroomWindow, type ClassroomSession } from '../../components/classroom/classSession'
import { WeeklyCalendarGrid } from '../../components/schedule/WeeklyCalendarGrid'
import { SupportChatbot } from '../../components/common/SupportChatbot'
import { useAuth } from '../../contexts/AuthContext'
import { apiRequest } from '../../services/apiClient'
import { safeParseJson, type EduSlide, type EduExercise } from '../../types/curriculum'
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
  { label: 'Bài giảng & Điểm số', icon: 'book' },
]

const field = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-600 placeholder:text-slate-500'
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#267B75] px-5 text-sm font-semibold text-white hover:bg-[#1D625D] transition-colors disabled:opacity-60'

function Empty({ title, description, icon = 'calendar' }: { title: string; description?: string; icon?: string }) {
  return <div className="flex flex-col items-center justify-center px-5 py-10 text-center"><div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200 bg-[#F8FAFC] text-slate-400"><Icon name={icon} size={25} /></div><p className="text-sm font-medium text-slate-600">{title}</p>{description && <p className="mt-2 max-w-72 text-sm leading-6 text-slate-500">{description}</p>}</div>
}

function Card({ children, className = '' }: { children: ReactNode; className?: string }) { return <section className={`rounded-2xl border border-[#E2E8F0] bg-white ${className}`}>{children}</section> }
function Heading({ action }: { title?: string; subtitle?: string; action?: ReactNode }) {
  if (!action) return null
  return <div className="mb-5 flex justify-end">{action}</div>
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
  const [attendance, setAttendance] = useState('')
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
        const firstFailed = [courseRes, scheduleRes, studentRes].find(r => r.status === 'rejected')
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
  const minutesUntilSlot = (slot: TeacherScheduleSlot): number => {
    const now = new Date()
    const nowDay = now.getDay()
    const nowMin = now.getHours() * 60 + now.getMinutes()
    const targetDay = getSlotDayIndex(slot.dayOfWeek)
    const startMin = toMinutes(slot.startTime)
    const endMin = toMinutes(slot.endTime)
    if (targetDay < 0) return Number.MAX_SAFE_INTEGER
    const dayDiff = (targetDay - nowDay + 7) % 7
    if (dayDiff === 0 && nowMin <= endMin) return startMin - nowMin
    const daysAhead = dayDiff === 0 ? 7 : dayDiff
    return daysAhead * 1440 + (startMin - nowMin)
  }

  const bookedSlots = schedules
    .filter(s => s.status === 'BOOKED')
    .sort((a, b) => minutesUntilSlot(a) - minutesUntilSlot(b))
  const completedSlots = schedules.filter(s => s.status === 'COMPLETED')
  const nextBookedSlot = bookedSlots[0]
  const nowIso = new Date()
  const nextClassSession = teacherSessions
    .filter(s => s.status === 'SCHEDULED' || s.status === 'IN_PROGRESS')
    .filter(s => {
      const endHHmm = s.endTime.slice(0, 5)
      return new Date(`${s.sessionDate}T${endHHmm}:00+07:00`).getTime() >= nowIso.getTime()
    })
    .sort((a, b) => `${a.sessionDate} ${a.startTime}`.localeCompare(`${b.sessionDate} ${b.startTime}`))[0] ?? null
  const nextBannerSlot = (nextClassSession ? schedules.find(s => s.id === nextClassSession.slotId) : undefined) ?? nextBookedSlot
  const activeWeekdays = new Set(schedules.filter(s => s.status !== 'CANCELLED').map(s => s.dayOfWeek))
  const selectedDayName = JS_DAY_TO_VN[new Date(month.getFullYear(), month.getMonth(), selected).getDay()]
  const selectedDaySlots = schedules.filter(s => s.dayOfWeek === selectedDayName && s.status !== 'CANCELLED')

  const calendar = <Card className="overflow-hidden">
    <div className="flex items-center justify-between border-b border-slate-100 px-5 py-5"><h2 className="font-semibold">Lịch dạy của tôi</h2><span className="rounded-md bg-blue-50 p-2 text-[#0B58A6]"><Icon name="calendar" size={18} /></span></div>
    <div className="p-5">
      <div className="mb-5 flex items-center justify-between">
        <button aria-label="Tháng trước" className="flex h-11 w-9 items-center justify-center rounded-lg hover:bg-slate-50" onClick={() => changeMonth(-1)}><Icon name="chevron" size={16} className="rotate-180" /></button>
        <span className="text-sm font-semibold">Tháng {month.getMonth() + 1}, {month.getFullYear()}</span>
        <button aria-label="Tháng sau" className="flex h-11 w-9 items-center justify-center rounded-lg hover:bg-slate-50" onClick={() => changeMonth(1)}><Icon name="chevron" size={16} /></button>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(d => <span key={d} className="pb-3 text-xs font-medium text-slate-500">{d}</span>)}
        {Array.from({ length: offset }, (_, i) => <span key={`blank${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const dayNum = i + 1
          const dayName = JS_DAY_TO_VN[new Date(month.getFullYear(), month.getMonth(), dayNum).getDay()]
          const hasSlot = activeWeekdays.has(dayName)
          return (
            <button key={i} onClick={() => setSelected(dayNum)} aria-pressed={selected === dayNum} className={`relative mx-auto flex h-10 w-full max-w-10 flex-col items-center justify-center rounded-lg text-sm ${selected === dayNum ? 'bg-[#0B58A6] font-semibold text-white' : 'text-slate-600 hover:bg-blue-50'}`}>
              <span>{dayNum}</span>
              {hasSlot && <span className={`mt-0.5 h-1 w-1 rounded-full ${selected === dayNum ? 'bg-white' : 'bg-[#0B58A6]'}`} />}
            </button>
          )
        })}
      </div>
      <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500"><span className="h-2 w-2 rounded-full bg-[#0B58A6]" />Ngày có lịch dạy<span className="ml-auto">{selectedDayName}</span></div>
    </div>
    <div className="border-t border-slate-200 px-5 pb-5 pt-5">
      <div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-semibold">Lịch {selectedDayName} ({String(selected).padStart(2, '0')}/{String(month.getMonth() + 1).padStart(2, '0')})</h3><span className="rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-500">{selectedDaySlots.length} buổi</span></div>
      {selectedDaySlots.length === 0 ? <Empty title="Chưa có buổi dạy nào trong ngày" icon="clock" /> : (
        <div className="space-y-2.5">
          {selectedDaySlots.map(s => (
            <div key={s.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#0B58A6]">{s.startTime} - {s.endTime}</span>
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
  return <div className={`bg-[#F4F7FA] text-[#1E293B] ${page === 5 && inCall ? 'h-screen overflow-hidden' : 'min-h-screen'}`}>
    <aside className="fixed bottom-3 left-3 top-3 z-30 flex w-[236px] flex-col rounded-3xl border border-[#DCE9E7] bg-white shadow-[0_8px_24px_rgba(28,80,75,0.06)] max-lg:w-20"><a href="#" onClick={e => { e.preventDefault(); navigate(0) }} className="flex h-[88px] items-center px-7 max-lg:px-5" aria-label="EduConnect - Trang tổng quan"><span className="max-lg:hidden"><EduConnectLogo subtitle="Giáo viên" /></span><span className="hidden max-lg:inline-flex"><EduConnectLogo compact /></span></a><div className="px-5 pt-7 max-lg:px-2"><p className="mb-4 px-3 text-xs font-semibold tracking-widest text-slate-500 max-lg:hidden">KHÔNG GIAN GIẢNG DẠY</p><nav className="space-y-1.5 overflow-y-auto pr-1">
      <button
        type="button"
        onClick={() => navigate(0)}
        className={`flex h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-[13px] font-semibold transition-colors ${page === 0 ? 'bg-[#E7F2F0] text-[#267B75]' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}
      >
        <Icon name="home" size={18} />
        <span className="max-lg:hidden">Trang tổng quan</span>
        {page === 0 && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#267B75] max-lg:hidden" />}
      </button>

      <SidebarNavGroup
        icon={<Icon name="calendar" size={18} />}
        label="Giảng dạy & Lịch dạy"
        active={page === 1 || page === 2 || page === 5}
        defaultOpen
      >
        <SidebarSubItem label="Đăng ký lịch dạy" active={page === 1} onClick={() => navigate(1)} />
        <SidebarSubItem label="Lịch dạy của tôi" active={page === 2} onClick={() => navigate(2)} />
        <SidebarSubItem label="Phòng dạy 1:1" active={page === 5} onClick={() => navigate(5)} />
      </SidebarNavGroup>

      <SidebarNavGroup
        icon={<Icon name="users" size={18} />}
        label="Học viên & Bài giảng"
        active={page === 3 || page === 4}
        defaultOpen
      >
        <SidebarSubItem label="Quản lý học viên" active={page === 3} onClick={() => navigate(3)} />
        <SidebarSubItem label="Bài giảng & Điểm số" active={page === 4} onClick={() => navigate(4)} />
      </SidebarNavGroup>
    </nav></div><div className="mt-auto p-5 max-lg:p-2"><div className="mb-5 rounded-xl border border-teal-100 bg-[#F2F8F7] p-4 max-lg:hidden"><span className="text-[#267B75]"><Icon name="help" size={23} /></span><p className="mt-3 text-sm font-semibold">Bạn cần hỗ trợ?</p><p className="mt-1 text-sm leading-5 text-slate-500">Luôn sẵn sàng đồng hành cùng bạn.</p><button onClick={() => setNotice('Vui lòng liên hệ quản trị viên của nền tảng để được hỗ trợ.')} className="mt-3 flex min-h-11 items-center gap-2 text-sm font-semibold text-[#267B75]">Trung tâm trợ giúp <Icon name="arrow" size={16} /></button></div><button onClick={() => onLogout && onLogout()} className="flex min-h-12 w-full items-center gap-3 border-t border-slate-100 px-3 pt-3 text-sm font-medium text-red-500"><Icon name="logout" /><span className="max-lg:hidden">Đăng xuất</span></button></div></aside>
    <div className={`ml-[252px] max-lg:ml-[96px] ${page === 5 && inCall ? 'flex h-screen flex-col overflow-hidden' : ''}`}><header className="sticky top-3 z-20 mx-4 flex h-[76px] shrink-0 items-center justify-between rounded-2xl border border-[#DCE9E7] bg-white/95 px-7 shadow-[0_8px_24px_rgba(28,80,75,0.05)] backdrop-blur-xl max-sm:mx-2 max-sm:px-4"><div className="flex min-w-0 items-center gap-3.5"><BackButton onClick={handleBack} disabled={!canGoBack} /><div className="min-w-0"><h1 className="truncate text-[19px] font-bold tracking-tight text-slate-800">{page === 5 ? 'Phòng dạy 1:1' : nav[page].label}</h1><div className="flex items-center gap-1.5 truncate text-[12px] text-[#64748B]"><span>Dashboard</span><span>&rsaquo;</span><span className="truncate font-medium text-[#267B75]">{page === 5 ? 'Phòng dạy 1:1' : nav[page].label}</span></div></div></div><div className="flex items-center gap-5"><button onClick={() => setNotice('Bạn chưa có thông báo mới.')} aria-label="Thông báo: 0" className="relative flex h-11 w-11 items-center justify-center text-slate-500"><Icon name="bell" size={22} /><span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full border-2 border-white bg-[#267B75] text-xs text-white">0</span></button><div className="flex items-center gap-3 border-l border-slate-200 pl-5"><div className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-[#E7F2F0] text-sm font-bold text-[#267B75]">{(currentUser?.fullName || 'G').charAt(0).toUpperCase()}</div><div className="max-sm:hidden"><p className="text-sm font-semibold">{currentUser?.fullName || 'Giáo viên'}</p><p className="mt-1 text-xs text-slate-500">{currentUser?.email || 'Giáo viên'}</p></div></div></div></header>
      <main className={`mx-auto w-full max-w-[1600px] ${page === 5 && inCall ? 'min-h-0 flex-1 overflow-hidden p-3' : 'px-4 pb-6 pt-5'}`}>
        <div className={page === 5 && inCall ? 'h-full' : 'min-h-[calc(100vh-116px)] rounded-3xl border border-[#DCE9E7] bg-white p-6 shadow-[0_8px_24px_rgba(28,80,75,0.04)]'}>
          {notice && <div role="status" className="mb-5 flex items-center justify-between gap-4 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-[#267B75]">{notice}<button className="min-h-11 min-w-11 font-semibold" aria-label="Đóng thông báo" onClick={() => setNotice('')}>×</button></div>}
          {(page === 0 || page === 2) && <><Heading title={page === 0 ? 'Trang tổng quan' : 'Lịch dạy của tôi'} subtitle="Sẵn sàng cho những giờ học đầy cảm hứng cùng học viên." action={<div className="flex flex-wrap items-center gap-2.5"><button type="button" onClick={() => setShowFocusAiTest(true)} className="flex min-h-11 items-center gap-2 rounded-lg border border-[#267B75]/30 bg-[#E7F2F0] px-4 text-sm font-semibold text-[#267B75] hover:bg-[#267B75] hover:text-white">Test AI Tập trung</button><button className={primary} onClick={() => navigate(1)}><Icon name="plus" size={18} />Đăng ký lịch dạy</button></div>} /><div className="grid grid-cols-[minmax(0,1fr)_338px] items-start gap-6 max-xl:grid-cols-1"><div className="space-y-6"><section className="relative overflow-hidden rounded-2xl bg-[#267B75] p-7 text-white"><svg className="pointer-events-none absolute -right-10 -top-14 h-80 w-80 text-white/5" viewBox="0 0 300 300" fill="none" aria-hidden="true"><circle cx="200" cy="100" r="130" stroke="currentColor" strokeWidth="35" /><circle cx="200" cy="100" r="190" stroke="currentColor" strokeWidth="20" /></svg><div className="relative"><div className="mb-7 flex items-center justify-between"><span className="flex items-center gap-2 text-xs font-semibold tracking-wider"><span className="h-2 w-2 rounded-full bg-teal-200" />BUỔI DẠY 1:1 TIẾP THEO</span><span className="rounded-full border border-white/25 px-3 py-1.5 text-xs">{(nextClassSession || nextBookedSlot) ? 'Đã có lịch' : 'Chưa có lịch'}</span></div><h2 className="text-2xl font-semibold tracking-tight">{nextClassSession?.studentName || nextBookedSlot?.studentName || 'Chưa có học viên đặt lịch'}</h2><p className="mt-2 text-sm text-teal-100">{nextClassSession?.courseTitle || nextBookedSlot?.courseTitle || 'Các khung giờ bạn mở sẽ xuất hiện để học viên đặt'}</p><div className="my-6 flex items-center gap-2 text-sm text-teal-100"><Icon name="calendar" size={17} />{nextClassSession ? `${nextClassSession.sessionDate} · ${nextClassSession.startTime} - ${nextClassSession.endTime}` : (nextBookedSlot ? `${nextBookedSlot.dayOfWeek} · ${nextBookedSlot.startTime} - ${nextBookedSlot.endTime}` : 'Chưa có khung giờ được đặt')}</div><div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/20 pt-5"><span className="text-sm text-teal-100">Không gian kết nối, khơi nguồn tri thức.</span><button onClick={() => { enterTeacherSession(nextBannerSlot) }} disabled={!nextBannerSlot} className="flex min-h-11 items-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-[#267B75] disabled:cursor-not-allowed disabled:opacity-50"><Icon name="video" size={17} />Vào lớp dạy<Icon name="arrow" size={16} /></button></div></div></section><div className="grid grid-cols-3 gap-4 max-sm:grid-cols-1">{[{ label: 'Tổng khung giờ mở', value: schedules.length, icon: 'calendar', unit: 'khung giờ' }, { label: 'Đã có học viên đặt', value: bookedSlots.length, icon: 'users', unit: 'buổi dạy' }, { label: 'Buổi đã hoàn thành', value: completedSlots.length, icon: 'clock', unit: 'buổi dạy' }].map(s => <Card key={s.label} className="p-5"><div className="mb-4 flex items-center justify-between"><span className="rounded-lg bg-teal-50 p-2 text-[#267B75]"><Icon name={s.icon} size={19} /></span><span className="text-xs text-slate-500">Đồng bộ Supabase</span></div><p className="text-sm text-slate-500">{s.label}</p><p className="mt-2 text-3xl font-semibold">{s.value} <span className="text-xs font-normal text-slate-500">{s.unit}</span></p></Card>)}</div><Card><div className="flex items-center justify-between border-b border-slate-100 px-6 py-5"><h2 className="font-semibold">Lịch dạy sắp tới ({bookedSlots.length})</h2><button onClick={() => navigate(1)} className="flex min-h-11 items-center gap-2 text-sm font-medium text-[#267B75]">Quản lý khung giờ<Icon name="arrow" size={16} /></button></div>{bookedSlots.length === 0 ? <><Empty title="Chưa có lịch dạy nào được học viên đặt" description="Đăng ký khung giờ trống hoặc chờ học viên chọn lịch của bạn." /><div className="flex justify-center pb-6"><button onClick={() => navigate(1)} className="flex min-h-11 items-center gap-2 rounded-lg border border-teal-200 px-4 text-sm font-semibold text-[#267B75]"><Icon name="plus" size={17} />Đăng ký lịch ngay</button></div></> : <div className="divide-y divide-slate-100">{bookedSlots.map(s => <div key={s.id} className="flex flex-wrap items-center justify-between gap-4 px-6 py-4"><div><p className="font-semibold text-[#1E293B]">{s.courseTitle}</p><p className="mt-1 text-xs text-slate-500">Học viên: <strong className="text-slate-700">{s.studentName}</strong> · {s.dayOfWeek} ({s.startTime} - {s.endTime})</p></div><button onClick={() => { enterTeacherSession(s) }} className="rounded-lg bg-[#E7F2F0] px-3.5 py-2 text-xs font-semibold text-[#267B75] hover:bg-teal-100">Vào lớp 1:1</button></div>)}</div>}</Card></div><div className="space-y-5">{calendar}<div className="flex items-start gap-3 rounded-xl border border-teal-100 bg-[#E7F2F0] p-4"><span className="mt-0.5 text-[#267B75]"><Icon name="shield" size={20} /></span><div><p className="text-sm font-semibold text-[#267B75]">Dạy học cùng EduConnect</p><p className="mt-1 text-sm leading-6 text-slate-600">Kiểm tra micro và camera trước khi bắt đầu buổi dạy để có trải nghiệm tốt nhất.</p></div></div></div></div></>}
          {page === 1 && <><Heading title="Đăng ký lịch dạy" subtitle="Chủ động sắp xếp thời gian, kết nối với học viên." />{showCreateSlot && <Card className="mb-6 p-6"><div className="mb-6 flex items-center justify-between"><h2 className="font-semibold">Thông tin lịch dạy</h2><button type="button" onClick={() => setShowCreateSlot(false)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-600 hover:bg-slate-50"><Icon name="close" size={14} />Đóng</button></div><form onSubmit={handleCreateSchedule}><div className="grid grid-cols-2 gap-5 max-sm:grid-cols-1"><label className="space-y-2 text-sm font-medium">Khóa học / Môn dạy<select required className={`${field} mt-2`} value={courseId} onChange={e => setCourseId(e.target.value)}><option value="" disabled>Chọn khóa học phụ trách</option>{courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label><label className="text-sm font-medium">Ngày / Thứ<select required className={`${field} mt-2`} value={dayOfWeek} onChange={e => setDayOfWeek(e.target.value)}><option value="" disabled>Chọn thứ</option>{DAYS_OF_WEEK.map(d => <option key={d} value={d}>{d}</option>)}</select></label><label className="text-sm font-medium">Từ giờ<input aria-label="Từ giờ" type="time" required value={startTime} onChange={e => setStartTime(e.target.value)} className={`${field} mt-2`} /></label><label className="text-sm font-medium">Đến giờ<input aria-label="Đến giờ" type="time" required min={startTime || undefined} value={endTime} onChange={e => setEndTime(e.target.value)} className={`${field} mt-2`} /></label><label className="col-span-full text-sm font-medium">Ghi chú<textarea value={note} onChange={e => setNote(e.target.value)} className={`${field} mt-2 resize-none`} rows={3} placeholder="Nhập ghi chú cho lịch dạy..." /></label></div><div className="mt-5 flex items-center justify-between">{courses.length === 0 && <span className="text-xs text-amber-700">Bạn chưa được Admin phân công khóa học nào.</span>}<button disabled={savingSlot || courses.length === 0} className={`${primary} ml-auto`}><Icon name="plus" size={18} />{savingSlot ? 'Đang lưu...' : 'Đăng ký lịch dạy'}</button></div></form></Card>}<Card className="overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-6"><h2 className="font-semibold">Thời khóa biểu dạy của tôi <span className="ml-2 text-sm text-slate-500">({schedules.length} khung giờ)</span></h2><button type="button" onClick={() => setShowCreateSlot(v => !v)} className={primary}><Icon name={showCreateSlot ? 'close' : 'plus'} size={17} />{showCreateSlot ? 'Đóng' : 'Đăng ký lịch dạy'}</button></div><WeeklyCalendarGrid slots={schedules} renderFooter={(s) => <div className="flex items-center justify-end gap-1.5">{s.status === 'BOOKED' && <><button type="button" onClick={() => { enterTeacherSession(s) }} className="rounded-md bg-[#267B75] px-2 py-1 text-[11px] font-semibold text-white hover:bg-[#1D625D]">Vào lớp</button><button type="button" title="Đánh dấu hoàn thành" onClick={() => handleCompleteSlot(s.id)} className="flex size-7 items-center justify-center rounded-md border border-slate-200 bg-white text-emerald-600 hover:bg-emerald-50"><Icon name="check" size={14} /></button></>}{(s.status === 'AVAILABLE' || s.status === 'CANCELLED') && <button type="button" title="Xóa khung giờ" onClick={() => handleDeleteSlot(s.id)} className="flex size-7 items-center justify-center rounded-md border border-slate-200 bg-white text-red-600 hover:bg-red-50"><Icon name="trash" size={14} /></button>}</div>} /></Card></>}
          {(page === 3 || page === 4) && (() => {
            const filteredStudents = teacherStudents.filter(st =>
              (!selectedCourseFilter || st.courseId === selectedCourseFilter) &&
              (!selectedStudentFilter || st.studentId === selectedStudentFilter) &&
              (!searchStudent || st.studentName.toLowerCase().includes(searchStudent.toLowerCase()) || st.studentEmail.toLowerCase().includes(searchStudent.toLowerCase()))
            )

            return <>
              <Heading
                title={page === 3 ? 'Quản lý học viên' : 'Bài giảng & Điểm số'}
                subtitle="Theo dõi thông tin học viên thực tế từ các lịch học đã đặt trên Supabase."
              />
              <Card className="mb-6 p-5">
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
              <div className="grid grid-cols-[minmax(0,1fr)_320px] gap-6 max-xl:grid-cols-1">
                <div className="space-y-6">
                  <Card className="overflow-hidden">
                    <div className="border-b border-slate-200 p-5 font-semibold">
                      Danh sách học viên theo lịch học <span className="ml-2 text-sm text-slate-500">({filteredStudents.length})</span>
                    </div>
                    <div className="overflow-auto">
                      <table className="w-full min-w-[650px] text-left text-sm">
                        <thead className="bg-slate-50 text-slate-500">
                          <tr>
                            {['Học viên', 'Khóa học', 'Khung giờ học', 'Trạng thái', 'Thao tác'].map(h => (
                              <th className="px-4 py-4 font-medium" key={h}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {filteredStudents.length === 0 ? (
                            <tr>
                              <td colSpan={5}>
                                <Empty
                                  title="Chưa có học viên đặt lịch"
                                  description="Khi học viên đặt khung giờ của bạn, thông tin học viên sẽ xuất hiện tại đây."
                                  icon="users"
                                />
                              </td>
                            </tr>
                          ) : (
                            filteredStudents.map(st => (
                              <tr key={`${st.studentId}-${st.courseId}`} className="border-b border-slate-100 hover:bg-slate-50/70">
                                <td className="px-4 py-3.5">
                                  <p className="font-semibold text-[#1E293B]">{st.studentName}</p>
                                  <p className="text-xs text-slate-500">{st.studentEmail}</p>
                                </td>
                                <td className="px-4 py-3.5 font-medium">{st.courseTitle}</td>
                                <td className="px-4 py-3.5 text-xs text-slate-600">{st.scheduleInfo}</td>
                                <td className="px-4 py-3.5">
                                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                                    {st.status === 'BOOKED' ? 'Đã đặt' : st.status === 'COMPLETED' ? 'Hoàn thành' : st.status}
                                  </span>
                                </td>
                                <td className="px-4 py-3.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const matched = schedules.find(s => s.courseId === st.courseId && s.studentId === st.studentId)
                                      const matchedSession = sessions
                                        .filter(cs => (matched ? cs.slotId === matched.id : cs.courseId === st.courseId && cs.studentId === st.studentId) && isUpcomingClassroomSession(cs))
                                        .sort(compareClassSessions)[0] ?? null
                                      if (matched) setActiveRoomSlot(matched)
                                      setActiveRoomSession(matchedSession)
                                      setInCall(Boolean(matchedSession && isWithinClassroomWindow(matchedSession)))
                                      navigate(5)
                                    }}
                                    className="rounded-lg bg-[#EBF4FF] px-3 py-1.5 text-xs font-semibold text-[#0B58A6] hover:bg-blue-100"
                                  >
                                    Vào lớp 1:1
                                  </button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </Card>

                  <Card>
                    <h2 className="flex items-center gap-2 border-b border-slate-200 p-5 font-semibold">
                      <Icon name="book" size={19} />Xem giáo trình &amp; Slide bài giảng các khóa phụ trách
                    </h2>
                    <div className="p-5 space-y-4">
                      {courses.length === 0 ? (
                        <div className="flex min-h-32 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-sm text-slate-500">
                          <Icon name="file" size={28} />
                          <p className="mt-2">Bạn chưa được Admin phân công khóa học nào.</p>
                        </div>
                      ) : (
                        courses.map(course => (
                          <div key={course.id} className="rounded-xl border border-slate-200 p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <h4 className="text-sm font-bold text-[#1E293B]">{course.title}</h4>
                                  {course.levelName && (
                                    <span className="rounded-full bg-[#EBF4FF] px-2 py-0.5 text-[11px] font-semibold text-[#0B58A6]">
                                      {course.levelName}
                                    </span>
                                  )}
                                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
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
                              <div className="mt-3 divide-y divide-slate-100 border-t border-slate-100 pt-2">
                                {course.lessons.map(lesson => {
                                  const slides = safeParseJson<EduSlide[]>(lesson.slidesJson, [])
                                  return (
                                    <div key={lesson.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                                      <div>
                                        <span className="font-semibold text-slate-700">{lesson.unitTitle}: </span>
                                        <span>{lesson.title}</span>
                                        <span className="ml-2 text-slate-400">({slides.length} trang slide)</span>
                                      </div>
                                      {slides.length > 0 && (
                                        <button
                                          type="button"
                                          onClick={() => setViewingSlides({ courseTitle: course.title, lessonTitle: lesson.title, slides })}
                                          className="rounded-md bg-[#0B58A6] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#084783]"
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
                </div>

                <Card className="self-start p-5">
                  <h2 className="border-b border-slate-100 pb-4 font-semibold leading-6">Điểm danh &amp; Ghi chú buổi dạy</h2>
                  <form
                    className="mt-4 space-y-4"
                    onSubmit={e => {
                      e.preventDefault()
                      setNotice('Đã lưu thông tin điểm danh và nhận xét cho buổi học.')
                    }}
                  >
                    <fieldset>
                      <legend className="mb-2 text-sm font-medium">Trạng thái điểm danh</legend>
                      <div className="flex gap-6">
                        {['Có mặt', 'Vắng có phép', 'Vắng không phép'].map(t => (
                          <label key={t} className="flex min-h-9 items-center gap-2 text-xs">
                            <input
                              type="radio"
                              name="attendance"
                              checked={attendance === t}
                              onChange={() => setAttendance(t)}
                              className="h-4 w-4 accent-[#0B58A6]"
                            />
                            {t}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                    <label className="block text-xs font-medium text-slate-600">
                      Đánh giá năng lực buổi học (1 - 10)
                      <input
                        type="number"
                        min="0"
                        max="10"
                        step="0.5"
                        placeholder="Ví dụ: 8.5"
                        className={`${field} mt-1.5`}
                      />
                    </label>
                    <label className="block text-xs font-medium text-slate-600">
                      Nhận xét tiến bộ &amp; dặn dò học viên
                      <textarea
                        rows={4}
                        className={`${field} mt-1.5 resize-none`}
                        placeholder="Ghi chú về phát âm, ngữ pháp hoặc bài tập về nhà..."
                      />
                    </label>
                    <button className={`${primary} w-full`}>Lưu ghi chú buổi học</button>
                  </form>
                </Card>
              </div>
              <TeacherLeaveAndReviewsPanel />
            </>
          })()}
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
                  setCallHistory(prev => [entry, ...prev]);
                  Promise.all([
                    apiRequest<CallHistoryEntry[]>('/classroom/call-history'),
                    apiRequest<ClassroomSession[]>('/teacher/sessions'),
                  ]).then(([hist, sess]) => {
                    setCallHistory(hist);
                    setSessions(sess);
                  }).catch(() => { });
                  setInCall(false);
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
        </div></main></div >

    {showFocusAiTest && <FocusAiPreviewModal onClose={() => setShowFocusAiTest(false)} />}
    {viewingSlides && (
      <EduConnectSlideViewer
        courseOrLevelName={viewingSlides.courseTitle}
        lessonTitle={viewingSlides.lessonTitle}
        slides={viewingSlides.slides}
        onClose={() => setViewingSlides(null)}
      />
    )
    }
    {!(page === 5 && inCall) && (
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
    )}
  </div >
}

function TeacherLeaveAndReviewsPanel() {
  const [leaveRequests, setLeaveRequests] = useState<any[]>([])
  const [reviews, setReviews] = useState<any[]>([])
  const [error, setError] = useState('')

  const load = async () => {
    const [lr, rv] = await Promise.all([
      apiRequest<any[]>('/teacher/leave-requests'),
      apiRequest<any[]>('/teacher/reviews'),
    ])
    setLeaveRequests(lr)
    setReviews(rv)
  }

  useEffect(() => {
    load().catch(e => setError(e instanceof Error ? e.message : 'Không tải được yêu cầu nghỉ & đánh giá.'))
  }, [])

  const reviewLeave = async (id: string, approved: boolean) => {
    try {
      await apiRequest(`/teacher/leave-requests/${id}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ approved, reviewNote: approved ? 'Đã duyệt nghỉ' : 'Không đủ điều kiện nghỉ' }),
      })
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không xử lý được yêu cầu.')
    }
  }

  return (
    <div className="mt-6 grid grid-cols-2 gap-6 max-lg:grid-cols-1">
      {error && <p className="col-span-full text-sm text-red-600">{error}</p>}
      <Card className="p-6">
        <h3 className="mb-4 font-semibold">Yêu cầu xin nghỉ từ học viên ({leaveRequests.length})</h3>
        {leaveRequests.length === 0 ? (
          <p className="text-sm text-slate-500">Chưa có yêu cầu xin nghỉ nào.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {leaveRequests.map(lr => (
              <div key={lr.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-semibold">{lr.studentName} · {lr.sessionDate}</p>
                  <p className="text-xs text-slate-600">{lr.courseTitle} — {lr.reason}</p>
                  <span className="text-xs font-semibold text-blue-700">{lr.status}</span>
                </div>
                {lr.status === 'PENDING' && (
                  <div className="flex gap-2">
                    <button type="button" onClick={() => reviewLeave(lr.id, true)} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white">Duyệt</button>
                    <button type="button" onClick={() => reviewLeave(lr.id, false)} className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600">Từ chối</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
      <Card className="p-6">
        <h3 className="mb-4 font-semibold">Đánh giá sau buổi học ({reviews.length})</h3>
        {reviews.length === 0 ? (
          <p className="text-sm text-slate-500">Chưa có đánh giá nào từ học viên.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {reviews.map(r => (
              <div key={r.id} className="py-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{r.studentName} · {r.sessionDate}</span>
                  <span className="text-amber-500">{'★'.repeat(r.rating)}</span>
                </div>
                <p className="text-xs text-slate-500">{r.courseTitle}</p>
                {r.comment && <p className="mt-1 text-xs text-slate-700">{r.comment}</p>}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}

export default TeacherPortal
