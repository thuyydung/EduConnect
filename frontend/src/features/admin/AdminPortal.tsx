import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { EduConnectLogo } from '../../components/common/EduConnectLogo'
import { EduConnectExerciseViewer } from '../../components/common/EduConnectExerciseViewer'
import { EduConnectSlideViewer } from '../../components/common/EduConnectSlideViewer'
import { useAuth } from '../../contexts/AuthContext'
import { apiRequest } from '../../services/apiClient'
import { safeParseJson, type CourseLevel, type EduExercise, type EduSlide } from '../../types/curriculum'
import { LevelCurriculumPanel } from './LevelCurriculumPanel'

type IconName = 'grid' | 'users' | 'teacher' | 'parents' | 'book' | 'logout' | 'bell' | 'search' | 'plus' | 'chevron' | 'arrow' | 'close' | 'upload' | 'check' | 'link' | 'clock' | 'file' | 'shield'
function Icon({ name, size = 20, className = '' }: { name: IconName; size?: number; className?: string }) {
  const paths: Record<IconName, ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
    users: <><circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 4v2"/></>,
    teacher: <><path d="m2 8 10-5 10 5-10 5-10-5Zm4 2v6c4 3 8 3 12 0v-6m4-2v8"/></>,
    parents: <><circle cx="8" cy="7" r="3"/><circle cx="17" cy="10" r="2.5"/><path d="M2 21v-4a6 6 0 0 1 12 0v4m1-6a5 5 0 0 1 7 5v1"/></>,
    book: <><path d="M12 5C8 2 4 3 2 4v15c3-1 7-1 10 2 3-3 7-3 10-2V4c-2-1-6-2-10 1Zm0 0v16"/></>,
    logout: <><path d="M10 4H4v16h6m4-12 4 4-4 4m-6-4h13"/></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></>,
    search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>,
    plus: <path d="M12 5v14M5 12h14"/>,
    chevron: <path d="m8 10 4 4 4-4"/>,
    arrow: <path d="m14 6-6 6 6 6M8 12h13"/>,
    close: <path d="m6 6 12 12M6 18 18 6"/>,
    upload: <><path d="M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
    link: <><path d="m10 13 4-4m-6 6-2 2a3.5 3.5 0 0 1-5-5l5-5a3.5 3.5 0 0 1 5 0m2 2 2-2a3.5 3.5 0 0 1 5 5l-5 5a3.5 3.5 0 0 1-5 0" transform="translate(1 1)"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    file: <><path d="M14 2H5v20h14V7l-5-5Zm0 0v6h5M8 13h8m-8 4h5"/></>,
    shield: <><path d="m12 2 8 3v6c0 6-8 11-8 11S4 17 4 11V5l8-3Z"/><path d="m8 11 3 3 5-5"/></>,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">{paths[name]}</svg>
}

type RoleLabel = 'Học viên' | 'Giáo viên' | 'Phụ huynh'
type BackendRole = 'STUDENT' | 'TEACHER' | 'PARENT'

const roles: RoleLabel[] = ['Học viên', 'Giáo viên', 'Phụ huynh']
const ROLE_TO_BACKEND: Record<RoleLabel, BackendRole> = {
  'Học viên': 'STUDENT',
  'Giáo viên': 'TEACHER',
  'Phụ huynh': 'PARENT',
}
const BACKEND_TO_ROLE: Record<BackendRole, RoleLabel> = {
  STUDENT: 'Học viên',
  TEACHER: 'Giáo viên',
  PARENT: 'Phụ huynh',
}

interface AdminUser {
  id: string
  fullName: string
  email: string
  phone?: string
  role: BackendRole
  active: boolean
  linkedNames: string[]
}

interface AdminCourse {
  id: string
  title: string
  description?: string
  levelId?: string
  levelName?: string
  teacherId: string
  teacherName: string
  slotCount: number
  lessonCount: number
}

interface AdminLessonItem {
  id: string
  unitTitle: string
  title: string
  lectureUrl?: string
  assignmentUrl?: string
  recordUrl?: string
  orderIndex: number
  slidesJson?: string
  exercisesJson?: string
}

interface AdminCourseDetail {
  id: string
  title: string
  description?: string
  levelId?: string
  levelName?: string
  teacherId: string
  teacherName: string
  teacherEmail: string
  slots: AdminScheduleSlot[]
  lessons: AdminLessonItem[]
}

type ScheduleStatus = 'AVAILABLE' | 'BOOKED' | 'COMPLETED' | 'CANCELLED'

interface AdminScheduleSlot {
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

const SCHEDULE_STATUS_LABEL: Record<ScheduleStatus, string> = {
  AVAILABLE: 'Còn trống',
  BOOKED: 'Đã đặt',
  COMPLETED: 'Hoàn thành',
  CANCELLED: 'Đã hủy',
}

const SCHEDULE_STATUS_CLASS: Record<ScheduleStatus, string> = {
  AVAILABLE: 'bg-sky-50 text-sky-700',
  BOOKED: 'bg-emerald-50 text-emerald-700',
  COMPLETED: 'bg-violet-50 text-violet-700',
  CANCELLED: 'bg-slate-100 text-slate-600',
}

const DAYS_OF_WEEK = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ nhật']

interface SlotDraft {
  id: number
  dayOfWeek: string
  startTime: string
  endTime: string
}

const fieldClass = 'w-full rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-3 text-sm text-[#1E293B] placeholder:text-[#64748B] focus:border-[#0B58A6] focus:outline-[#0B58A6]'
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#0B58A6] px-4 text-sm font-semibold text-white transition hover:bg-[#084783] disabled:cursor-not-allowed disabled:opacity-60'
const secondary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-4 text-sm font-medium hover:bg-slate-50'

function Field({ label, children, required = false }: { label: string; children: ReactNode; required?: boolean }) {
  return <label className="flex min-w-0 flex-col gap-2 text-sm font-medium">{<span>{label}{required && <span className="ml-1 text-red-500">*</span>}</span>}{children}</label>
}

function EmptyArt() {
  return <svg width="156" height="132" viewBox="0 0 156 132" fill="none" aria-hidden="true"><circle cx="78" cy="65" r="57" fill="#F1F6FC"/><circle cx="132" cy="30" r="4" fill="#D8E7F7"/><circle cx="22" cy="86" r="3" fill="#D8E7F7"/><rect x="37" y="30" width="76" height="83" rx="9" fill="white" stroke="#CCDDED" strokeWidth="1.5" transform="rotate(-8 37 30)"/><rect x="47" y="23" width="76" height="87" rx="9" fill="white" stroke="#B8D0EA" strokeWidth="1.5"/><rect x="60" y="37" width="49" height="8" rx="4" fill="#E7F0FA"/><circle cx="69" cy="64" r="7" fill="#B5D1EE"/><path d="M58 85a11 11 0 0 1 22 0" fill="#D7E7F7"/><path d="M88 61h20M88 69h14M60 96h48" stroke="#D8E5F3" strokeWidth="3" strokeLinecap="round"/><circle cx="113" cy="100" r="18" fill="#0B58A6"/><path d="M113 93v14m-7-7h14" stroke="white" strokeWidth="2" strokeLinecap="round"/></svg>
}

export default function AdminPortal({ onLogout }: { onLogout?: () => void }) {
  const { user: currentUser } = useAuth()
  const [view, setView] = useState<'overview' | 'users' | 'levels' | 'courses' | 'schedules'>('users')
  const [role, setRole] = useState<RoleLabel>('Học viên')
  const [modal, setModal] = useState(false)
  const [users, setUsers] = useState<AdminUser[]>([])
  const [levels, setLevels] = useState<CourseLevel[]>([])
  const [courses, setCourses] = useState<AdminCourse[]>([])
  const [schedules, setSchedules] = useState<AdminScheduleSlot[]>([])
  const [loading, setLoading] = useState(true)
  const [savingUser, setSavingUser] = useState(false)
  const [savingCourse, setSavingCourse] = useState(false)
  const [savingSchedule, setSavingSchedule] = useState(false)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [notice, setNotice] = useState('')
  const [notifications, setNotifications] = useState(false)
  const [contentTab, setContentTab] = useState('Bài giảng')

  // Schedule filter & quick-add state
  const [schedTeacherFilter, setSchedTeacherFilter] = useState('')
  const [schedDayFilter, setSchedDayFilter] = useState('')
  const [schedStatusFilter, setSchedStatusFilter] = useState('')
  const [schedCourseId, setSchedCourseId] = useState('')
  const [schedDay, setSchedDay] = useState('')
  const [schedStart, setSchedStart] = useState('')
  const [schedEnd, setSchedEnd] = useState('')
  const [schedNote, setSchedNote] = useState('')

  // User modal form state
  const [formRole, setFormRole] = useState<RoleLabel>('Học viên')
  const [active, setActive] = useState(true)
  const [linkedEmail, setLinkedEmail] = useState('')
  const [userError, setUserError] = useState('')

  // Course form state
  const [courseTitle, setCourseTitle] = useState('')
  const [courseDesc, setCourseDesc] = useState('')
  const [courseLevelId, setCourseLevelId] = useState('')
  const [teacherId, setTeacherId] = useState('')
  const [slots, setSlots] = useState<SlotDraft[]>([{ id: 0, dayOfWeek: '', startTime: '', endTime: '' }])
  const [unitTitle, setUnitTitle] = useState('')
  const [lectureUrl, setLectureUrl] = useState('')
  const [assignmentUrl, setAssignmentUrl] = useState('')
  const [recordUrl, setRecordUrl] = useState('')
  const [selectedCourse, setSelectedCourse] = useState<AdminCourseDetail | null>(null)
  const [loadingCourseDetail, setLoadingCourseDetail] = useState(false)
  const [slidePreview, setSlidePreview] = useState<{ courseTitle: string; lessonTitle: string; slides: EduSlide[] } | null>(null)
  const [exercisePreview, setExercisePreview] = useState<{ courseTitle: string; lessonTitle: string; exercises: EduExercise[] } | null>(null)
  const [courseDetailTab, setCourseDetailTab] = useState<'lessons' | 'exercises'>('lessons')

  const dialog = useRef<HTMLDialogElement>(null)
  const courseDialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (modal) dialog.current?.showModal(); else dialog.current?.close() }, [modal])
  useEffect(() => { if (selectedCourse) courseDialog.current?.showModal(); else courseDialog.current?.close() }, [selectedCourse])
  useEffect(() => { if (notice) { const timer = setTimeout(() => setNotice(''), 6000); return () => clearTimeout(timer) } }, [notice])

  useEffect(() => {
    let activeFetch = true
    async function loadAdminData() {
      setLoading(true)
      try {
        const [usersData, levelsData, coursesData, schedulesData] = await Promise.all([
          apiRequest<AdminUser[]>('/admin/users'),
          apiRequest<CourseLevel[]>('/admin/levels'),
          apiRequest<AdminCourse[]>('/admin/courses'),
          apiRequest<AdminScheduleSlot[]>('/admin/schedules'),
        ])
        if (activeFetch) {
          setUsers(usersData)
          setLevels(levelsData)
          setCourses(coursesData)
          setSchedules(schedulesData)
        }
      } catch (err) {
        if (activeFetch) {
          setNotice(err instanceof Error ? err.message : 'Không tải được dữ liệu quản trị.')
        }
      } finally {
        if (activeFetch) setLoading(false)
      }
    }
    loadAdminData()
    return () => { activeFetch = false }
  }, [])

  const openForm = () => {
    setFormRole(role)
    setActive(true)
    setLinkedEmail('')
    setUserError('')
    setModal(true)
  }

  const handleCreateUser = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formEl = e.currentTarget
    const data = new FormData(formEl)
    setUserError('')
    setSavingUser(true)
    try {
      const created = await apiRequest<AdminUser>('/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          fullName: String(data.get('name') || ''),
          email: String(data.get('email') || ''),
          phone: String(data.get('phone') || ''),
          role: ROLE_TO_BACKEND[formRole],
          password: String(data.get('password') || ''),
          active,
          linkedEmail: linkedEmail.trim() || undefined,
        }),
      })
      // Reload users so both sides of parent_student link stay in sync.
      const refreshed = await apiRequest<AdminUser[]>('/admin/users')
      setUsers(refreshed)
      setRole(BACKEND_TO_ROLE[created.role])
      setView('users')
      setModal(false)
      formEl.reset()
      setNotice(`Đã tạo tài khoản ${created.fullName} (${created.email}) vào Supabase.`)
    } catch (err) {
      setUserError(err instanceof Error ? err.message : 'Không tạo được tài khoản.')
    } finally {
      setSavingUser(false)
    }
  }

  const handleToggleStatus = async (userId: string) => {
    try {
      const updated = await apiRequest<AdminUser>(`/admin/users/${userId}/status`, { method: 'PATCH' })
      setUsers(prev => prev.map(u => (u.id === updated.id ? updated : u)))
      setNotice(`Đã ${updated.active ? 'kích hoạt' : 'tạm khóa'} tài khoản ${updated.fullName}.`)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không cập nhật được trạng thái.')
    }
  }

  const handleCreateCourse = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSavingCourse(true)
    try {
      const created = await apiRequest<AdminCourse>('/admin/courses', {
        method: 'POST',
        body: JSON.stringify({
          title: courseTitle,
          description: courseDesc,
          teacherId,
          levelId: courseLevelId || undefined,
          slots: slots.map(({ dayOfWeek, startTime, endTime }) => ({ dayOfWeek, startTime, endTime })),
          lesson: unitTitle.trim()
            ? {
                unitTitle: unitTitle.trim(),
                title: unitTitle.trim(),
                lectureUrl: lectureUrl.trim() || undefined,
                assignmentUrl: assignmentUrl.trim() || undefined,
                recordUrl: recordUrl.trim() || undefined,
              }
            : undefined,
        }),
      })
      const refreshedSchedules = await apiRequest<AdminScheduleSlot[]>('/admin/schedules')
      setCourses(prev => [created, ...prev])
      setSchedules(refreshedSchedules)
      setCourseTitle('')
      setCourseDesc('')
      setCourseLevelId('')
      setTeacherId('')
      setSlots([{ id: 0, dayOfWeek: '', startTime: '', endTime: '' }])
      setUnitTitle('')
      setLectureUrl('')
      setAssignmentUrl('')
      setRecordUrl('')
      setNotice(`Đã lưu khóa học "${created.title}" vào Supabase.`)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không tạo được khóa học.')
    } finally {
      setSavingCourse(false)
    }
  }

  const handleCreateScheduleSlot = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSavingSchedule(true)
    try {
      const created = await apiRequest<AdminScheduleSlot>('/admin/schedules', {
        method: 'POST',
        body: JSON.stringify({
          courseId: schedCourseId,
          dayOfWeek: schedDay,
          startTime: schedStart,
          endTime: schedEnd,
          note: schedNote.trim() || undefined,
        }),
      })
      setSchedules(prev => [created, ...prev])
      setCourses(prev => prev.map(c => (c.id === created.courseId ? { ...c, slotCount: c.slotCount + 1 } : c)))
      setSchedDay('')
      setSchedStart('')
      setSchedEnd('')
      setSchedNote('')
      setNotice(`Đã thêm khung giờ ${created.dayOfWeek} (${created.startTime} - ${created.endTime}) cho "${created.courseTitle}".`)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không thêm được khung giờ.')
    } finally {
      setSavingSchedule(false)
    }
  }

  const handleCancelSchedule = async (id: string) => {
    try {
      const updated = await apiRequest<AdminScheduleSlot>(`/admin/schedules/${id}/cancel`, { method: 'PATCH' })
      setSchedules(prev => prev.map(s => (s.id === updated.id ? updated : s)))
      setNotice(`Đã hủy khung giờ ${updated.dayOfWeek} (${updated.startTime} - ${updated.endTime}).`)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không hủy được khung giờ.')
    }
  }

  const handleDeleteSchedule = async (slot: AdminScheduleSlot) => {
    try {
      await apiRequest<void>(`/admin/schedules/${slot.id}`, { method: 'DELETE' })
      setSchedules(prev => prev.filter(s => s.id !== slot.id))
      setCourses(prev => prev.map(c => (c.id === slot.courseId ? { ...c, slotCount: Math.max(0, c.slotCount - 1) } : c)))
      setNotice(`Đã xóa khung giờ ${slot.dayOfWeek} (${slot.startTime} - ${slot.endTime}).`)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không xóa được khung giờ.')
    }
  }

  const handleOpenCourseDetail = async (courseId: string) => {
    setLoadingCourseDetail(true)
    try {
      const detail = await apiRequest<AdminCourseDetail>(`/admin/courses/${courseId}`)
      setSelectedCourse(detail)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không tải được chi tiết khóa học.')
    } finally {
      setLoadingCourseDetail(false)
    }
  }

  const roleUsers = users.filter(u => BACKEND_TO_ROLE[u.role] === role)
  const teachers = users.filter(u => u.role === 'TEACHER')
  const filtered = roleUsers.filter(
    u =>
      `${u.fullName} ${u.email}`.toLowerCase().includes(search.toLowerCase()) &&
      (!status || String(u.active) === status),
  )
  const filteredSchedules = schedules.filter(
    s =>
      (!schedTeacherFilter || s.teacherId === schedTeacherFilter) &&
      (!schedDayFilter || s.dayOfWeek === schedDayFilter) &&
      (!schedStatusFilter || s.status === schedStatusFilter),
  )

  const menu: { label: string; icon: IconName; key: 'overview' | 'users' | 'levels' | 'courses' | 'schedules'; role?: RoleLabel }[] = [
    { label: 'Tổng quan', icon: 'grid', key: 'overview' },
    ...roles.map((r, i) => ({ label: `Quản lý ${r}`, icon: (['users', 'teacher', 'parents'] as IconName[])[i], key: 'users' as const, role: r })),
    { label: 'Quản lý Level & Slide', icon: 'file', key: 'levels' },
    { label: 'Quản lý Khóa học', icon: 'book', key: 'courses' },
    { label: 'Quản lý Thời gian biểu', icon: 'clock', key: 'schedules' },
  ]

  return <div className="min-h-screen bg-[#F4F7FA] text-[#1E293B]">
    <aside className="fixed inset-y-0 left-0 z-20 flex w-[248px] flex-col border-r border-[#E2E8F0] bg-white max-lg:w-[80px]">
      <a href="#" onClick={e => { e.preventDefault(); setView('users') }} className="flex h-[88px] items-center px-7 max-lg:px-5" aria-label="EduConnect trang chủ"><span className="max-lg:hidden"><EduConnectLogo subtitle="Quản trị viên" /></span><span className="hidden max-lg:inline-flex"><EduConnectLogo compact /></span></a>
      <div className="mx-5 border-t border-[#E2E8F0]"/>
      <div className="px-7 pb-3 pt-7 text-[12px] font-semibold tracking-[1.5px] text-[#64748B] max-lg:hidden">KHÔNG GIAN QUẢN TRỊ</div>
      <nav className="space-y-2 px-4 pt-1">{menu.map(item => { const selected = view === item.key && (!item.role || role === item.role); return <button key={item.label} title={item.label} onClick={() => { setView(item.key); if (item.role) setRole(item.role) }} className={`flex min-h-[48px] w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium transition ${selected ? 'bg-[#EBF4FF] text-[#0B58A6]' : 'text-[#64748B] hover:bg-slate-50'}`}><Icon name={item.icon}/><span className="max-lg:hidden">{item.label}</span>{selected && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#0B58A6] max-lg:hidden"/>}</button> })}</nav>
      <div className="mt-auto p-4"><div className="mb-5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 max-lg:hidden"><span className="mb-3 flex size-8 items-center justify-center rounded-lg bg-white text-[#0B58A6]"><Icon name="shield" size={19}/></span><p className="text-sm font-semibold">Không gian quản trị</p><p className="mt-1 text-[12px] leading-5 text-[#64748B]">Quản lý tập trung.<br/>Kết nối hành trình học tập.</p></div><div className="mb-3 border-t border-[#E2E8F0]"/><button className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-[#EF4444] hover:bg-red-50" onClick={() => onLogout && onLogout()}><Icon name="logout"/><span className="max-lg:hidden">Đăng xuất</span></button></div>
    </aside>
    <div className="ml-[248px] max-lg:ml-[80px]">
      <header className="flex h-[88px] items-center justify-between border-b border-[#E2E8F0] bg-white px-9 max-md:px-5"><div className="flex items-center gap-2 text-sm text-[#64748B]"><span>Không gian quản trị</span><span className="px-2 text-slate-300">/</span><span className="font-medium text-[#1E293B]">{view === 'levels' ? 'Quản lý Level & Slide' : view === 'courses' ? 'Quản lý Khóa học' : view === 'schedules' ? 'Quản lý Thời gian biểu' : view === 'overview' ? 'Tổng quan' : `Quản lý ${role}`}</span></div><div className="flex items-center gap-6"><div className="relative"><button onClick={() => setNotifications(!notifications)} aria-label="Thông báo, 0 thông báo" aria-expanded={notifications} className="relative flex size-11 items-center justify-center text-[#64748B]"><Icon name="bell" size={22}/><span className="absolute right-0 top-0 rounded-full border-2 border-white bg-[#0B58A6] px-1 text-[12px] leading-4 text-white">0</span></button>{notifications && <div className="absolute right-0 top-14 z-30 w-64 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-lg"><p className="font-semibold">Thông báo</p><p className="mt-4 text-sm text-[#64748B]">Chưa có thông báo</p></div>}</div><div className="h-8 border-l border-[#E2E8F0]"/><div className="flex items-center gap-3"><div className="flex size-10 items-center justify-center rounded-full border border-[#E2E8F0] bg-[#EBF4FF] text-sm font-bold text-[#0B58A6]">{(currentUser?.fullName || 'A').charAt(0).toUpperCase()}</div><div className="max-sm:hidden"><p className="text-sm font-semibold">{currentUser?.fullName || 'Admin EduConnect'}</p><p className="mt-1 text-[12px] text-[#64748B]">{currentUser?.email || 'Quản trị viên'}</p></div></div></div></header>
      <main className="mx-auto max-w-[1600px] px-9 py-8 max-md:px-5">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4"><div><div className="mb-2 flex items-center gap-2 text-[12px] font-semibold tracking-[1.6px] text-[#0B58A6]"><span className="h-1 w-5 rounded bg-[#0B58A6]"/>QUẢN TRỊ HỆ THỐNG</div><h1 className="text-[28px] font-bold tracking-[-0.8px]">{view === 'levels' ? 'Quản lý Level & Giáo trình Slide' : view === 'courses' ? 'Tạo khóa học mới' : view === 'schedules' ? 'Quản lý Thời gian biểu' : view === 'overview' ? 'Tổng quan hệ thống' : `Quản lý ${role}`}</h1><p className="mt-2 text-sm text-[#64748B]">{view === 'levels' ? 'Thiết kế Level học, soạn Slide bài giảng theo format riêng của EduConnect và bộ bài tập Pre-class / Post-class.' : view === 'courses' ? 'Thiết lập khóa học, chọn Level có sẵn giáo trình và phân công giáo viên.' : view === 'schedules' ? 'Điều phối toàn bộ khung giờ dạy cố định, theo dõi trạng thái đặt lịch và xử lý trùng lịch.' : view === 'overview' ? 'Thống kê tổng hợp toàn bộ tài khoản và khóa học trong hệ thống.' : `Theo dõi số liệu và quản lý danh sách tài khoản ${role.toLowerCase()}.`}</p></div><span className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-[12px] font-medium text-[#64748B]"><span className="size-1.5 rounded-full bg-[#10B981]"/>Kết nối Supabase</span></div>
        {view === 'levels' ? (
          <LevelCurriculumPanel levels={levels} onLevelsChange={setLevels} onNotice={setNotice} />
        ) : view === 'schedules' ? <div className="space-y-6">
          <div className="grid grid-cols-3 gap-5 max-md:grid-cols-1">
            <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-white p-5">
              <div><p className="text-sm text-[#64748B]">Tổng số khung giờ</p><p className="mt-2 text-[30px] font-semibold leading-tight">{schedules.length}<span className="ml-2 text-[12px] font-normal text-[#64748B]">buổi</span></p></div>
              <span className="flex size-12 items-center justify-center rounded-xl bg-[#EBF4FF] text-[#0B58A6]"><Icon name="clock" size={24}/></span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-white p-5">
              <div><p className="text-sm text-[#64748B]">Đang mở / Đã đặt</p><p className="mt-2 text-[30px] font-semibold leading-tight text-emerald-700">{schedules.filter(s => s.status === 'BOOKED').length}<span className="ml-2 text-[12px] font-normal text-[#64748B]">đã đặt · {schedules.filter(s => s.status === 'AVAILABLE').length} trống</span></p></div>
              <span className="flex size-12 items-center justify-center rounded-xl bg-[#EAF6F1] text-[#288260]"><Icon name="check" size={24}/></span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-white p-5">
              <div><p className="text-sm text-[#64748B]">Hoàn thành / Đã hủy</p><p className="mt-2 text-[30px] font-semibold leading-tight">{schedules.filter(s => s.status === 'COMPLETED').length}<span className="ml-2 text-[12px] font-normal text-[#64748B]">xong · {schedules.filter(s => s.status === 'CANCELLED').length} hủy</span></p></div>
              <span className="flex size-12 items-center justify-center rounded-xl bg-[#F1EDFC] text-[#7955B4]"><Icon name="book" size={24}/></span>
            </div>
          </div>

          <form onSubmit={handleCreateScheduleSlot} className="rounded-xl border border-[#E2E8F0] bg-white p-6">
            <SectionTitle number="+" title="Thêm khung giờ cho khóa học" description="Chọn khóa học đã có để mở thêm khung giờ dạy cố định."/>
            <div className="mt-5 grid grid-cols-5 gap-4 max-lg:grid-cols-2 max-sm:grid-cols-1">
              <div className="col-span-2 max-lg:col-span-2 max-sm:col-span-1">
                <Field label="Khóa học" required>
                  <select required className={fieldClass} value={schedCourseId} onChange={e => setSchedCourseId(e.target.value)}>
                    <option value="" disabled>Chọn khóa học</option>
                    {courses.map(c => <option key={c.id} value={c.id}>{c.title} — {c.teacherName}</option>)}
                  </select>
                </Field>
              </div>
              <Field label="Ngày trong tuần" required>
                <select required className={fieldClass} value={schedDay} onChange={e => setSchedDay(e.target.value)}>
                  <option value="" disabled>Chọn thứ</option>
                  {DAYS_OF_WEEK.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </Field>
              <Field label="Giờ bắt đầu" required><input type="time" required className={fieldClass} value={schedStart} onChange={e => setSchedStart(e.target.value)}/></Field>
              <Field label="Giờ kết thúc" required><input type="time" required min={schedStart || undefined} className={fieldClass} value={schedEnd} onChange={e => setSchedEnd(e.target.value)}/></Field>
            </div>
            <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
              <div className="min-w-[240px] flex-1"><Field label="Ghi chú (tùy chọn)"><input className={fieldClass} value={schedNote} onChange={e => setSchedNote(e.target.value)} placeholder="Ví dụ: Lịch cố định buổi tối"/></Field></div>
              <button type="submit" disabled={savingSchedule || courses.length === 0} className={primary}><Icon name="plus" size={18}/>{savingSchedule ? 'Đang thêm...' : 'Thêm khung giờ'}</button>
            </div>
          </form>

          <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-6 py-4">
              <div className="flex items-center gap-2.5"><h2 className="text-base font-semibold">Thời gian biểu toàn hệ thống</h2><span className="rounded-md bg-[#EBF4FF] px-2.5 py-0.5 text-xs font-semibold text-[#0B58A6]">{filteredSchedules.length}</span></div>
              <div className="flex flex-wrap gap-3">
                <select className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm" value={schedTeacherFilter} onChange={e => setSchedTeacherFilter(e.target.value)}>
                  <option value="">Tất cả giáo viên</option>
                  {teachers.map(t => <option key={t.id} value={t.id}>{t.fullName}</option>)}
                </select>
                <select className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm" value={schedDayFilter} onChange={e => setSchedDayFilter(e.target.value)}>
                  <option value="">Tất cả các thứ</option>
                  {DAYS_OF_WEEK.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
                <select className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm" value={schedStatusFilter} onChange={e => setSchedStatusFilter(e.target.value)}>
                  <option value="">Tất cả trạng thái</option>
                  <option value="AVAILABLE">Còn trống</option>
                  <option value="BOOKED">Đã đặt</option>
                  <option value="COMPLETED">Hoàn thành</option>
                  <option value="CANCELLED">Đã hủy</option>
                </select>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#64748B]">
                  <tr><th className="px-6 py-3.5 font-medium">Khóa học</th><th className="px-4 py-3.5 font-medium">Giáo viên</th><th className="px-4 py-3.5 font-medium">Học viên</th><th className="px-4 py-3.5 font-medium">Thứ</th><th className="px-4 py-3.5 font-medium">Khung giờ</th><th className="px-4 py-3.5 font-medium">Trạng thái</th><th className="px-4 py-3.5 font-medium">Thao tác</th></tr>
                </thead>
                <tbody>
                  {filteredSchedules.map(s => (
                    <tr key={s.id} className="border-b border-[#E2E8F0] hover:bg-slate-50/70">
                      <td className="px-6 py-3.5 font-medium">{s.courseTitle}</td>
                      <td className="px-4 py-3.5">{s.teacherName}</td>
                      <td className="px-4 py-3.5">{s.studentName || <span className="text-[#94A3B8]">Chưa có</span>}</td>
                      <td className="px-4 py-3.5">{s.dayOfWeek}</td>
                      <td className="px-4 py-3.5 font-mono text-xs">{s.startTime} - {s.endTime}</td>
                      <td className="px-4 py-3.5"><span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${SCHEDULE_STATUS_CLASS[s.status]}`}>{SCHEDULE_STATUS_LABEL[s.status]}</span></td>
                      <td className="px-4 py-3.5">
                        <div className="flex gap-2">
                          {(s.status === 'AVAILABLE' || s.status === 'BOOKED') && (
                            <button type="button" onClick={() => handleCancelSchedule(s.id)} className="rounded-md border border-[#E2E8F0] px-2.5 py-1 text-xs font-medium text-amber-700 hover:bg-amber-50">Hủy lịch</button>
                          )}
                          {(s.status === 'AVAILABLE' || s.status === 'CANCELLED') && (
                            <button type="button" onClick={() => handleDeleteSchedule(s)} className="rounded-md border border-[#E2E8F0] px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50">Xóa</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {filteredSchedules.length === 0 && <div className="px-6 py-12 text-center text-sm text-[#64748B]">Chưa có khung giờ nào phù hợp bộ lọc.</div>}
          </section>
        </div> : view !== 'courses' ? <>
          {view === 'overview' ? (
            <div className="mb-7 grid grid-cols-3 gap-5 max-md:grid-cols-1">
              {roles.map((r, i) => {
                const list = users.filter(u => BACKEND_TO_ROLE[u.role] === r)
                const activeCount = list.filter(u => u.active).length
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => { setView('users'); setRole(r); setSearch(''); setStatus('') }}
                    className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-white p-5 text-left transition hover:border-[#B8D0EA]"
                  >
                    <div>
                      <p className="text-sm text-[#64748B]">Tổng số {r.toLowerCase()}</p>
                      <p className="mt-2 text-[30px] font-semibold leading-tight">
                        {list.length}
                        <span className="ml-2 text-[12px] font-normal text-[#64748B]">tài khoản</span>
                      </p>
                      <p className="mt-1 text-xs text-emerald-700">{activeCount} đang kích hoạt</p>
                    </div>
                    <span className={`flex size-12 items-center justify-center rounded-xl ${i === 0 ? 'bg-[#EBF4FF] text-[#0B58A6]' : i === 1 ? 'bg-[#F1EDFC] text-[#7955B4]' : 'bg-[#EAF6F1] text-[#288260]'}`}>
                      <Icon name={(['users', 'teacher', 'parents'] as IconName[])[i]} size={24}/>
                    </span>
                  </button>
                )
              })}
            </div>
          ) : (
            <div className="mb-7 grid grid-cols-3 gap-5 max-md:grid-cols-1">
              <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-white p-5">
                <div>
                  <p className="text-sm text-[#64748B]">Tổng số {role.toLowerCase()}</p>
                  <p className="mt-2 text-[30px] font-semibold leading-tight">
                    {roleUsers.length}
                    <span className="ml-2 text-[12px] font-normal text-[#64748B]">tài khoản</span>
                  </p>
                </div>
                <span className="flex size-12 items-center justify-center rounded-xl bg-[#EBF4FF] text-[#0B58A6]">
                  <Icon name={role === 'Học viên' ? 'users' : role === 'Giáo viên' ? 'teacher' : 'parents'} size={24}/>
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-white p-5">
                <div>
                  <p className="text-sm text-[#64748B]">Đang kích hoạt</p>
                  <p className="mt-2 text-[30px] font-semibold leading-tight text-emerald-700">
                    {roleUsers.filter(u => u.active).length}
                    <span className="ml-2 text-[12px] font-normal text-[#64748B]">
                      · {roleUsers.filter(u => !u.active).length} tạm khóa
                    </span>
                  </p>
                </div>
                <span className="flex size-12 items-center justify-center rounded-xl bg-[#EAF6F1] text-[#288260]">
                  <Icon name="check" size={24}/>
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-white p-5">
                <div>
                  <p className="text-sm text-[#64748B]">
                    {role === 'Học viên'
                      ? 'Đã liên kết phụ huynh'
                      : role === 'Giáo viên'
                        ? 'Khóa học đang phụ trách'
                        : 'Đã liên kết học viên'}
                  </p>
                  <p className="mt-2 text-[30px] font-semibold leading-tight">
                    {role === 'Giáo viên'
                      ? courses.length
                      : roleUsers.filter(u => u.linkedNames.length > 0).length}
                    <span className="ml-2 text-[12px] font-normal text-[#64748B]">
                      {role === 'Giáo viên' ? 'khóa học' : role.toLowerCase()}
                    </span>
                  </p>
                </div>
                <span className="flex size-12 items-center justify-center rounded-xl bg-[#F1EDFC] text-[#7955B4]">
                  <Icon name={role === 'Giáo viên' ? 'book' : 'link'} size={24}/>
                </span>
              </div>
            </div>
          )}
          {view === 'overview' ? <section className="rounded-xl border border-[#E2E8F0] bg-white p-8"><h2 className="text-lg font-semibold">Không gian quản lý</h2><p className="mt-2 text-sm text-[#64748B]">Hiện có {users.length} tài khoản ({users.filter(u => u.active).length} đang kích hoạt) và {courses.length} khóa học trong hệ thống.</p><div className="mt-6 flex flex-wrap gap-3"><button className={primary} onClick={() => setView('users')}>Quản lý người dùng</button><button className={secondary} onClick={() => setView('courses')}>Quản lý khóa học · {courses.length}</button></div></section> : <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-6 py-4"><div className="flex items-center gap-2.5"><h2 className="text-base font-semibold text-[#1E293B]">Danh sách {role}</h2><span className="rounded-md bg-[#EBF4FF] px-2.5 py-0.5 text-xs font-semibold text-[#0B58A6]">{roleUsers.length}</span></div><span className="text-[12px] text-[#64748B]">Quản lý tài khoản &amp; phân quyền {role.toLowerCase()}</span></div>
            <div className="flex flex-wrap items-center gap-3 p-6">
              <div className="relative min-w-[220px] flex-1">
                <Icon name="search" className="absolute left-3.5 top-3 text-[#64748B]"/>
                <input className={`${fieldClass} pl-11`} aria-label="Tìm kiếm theo tên hoặc email" placeholder={`Tìm kiếm ${role.toLowerCase()} theo tên hoặc email...`} value={search} onChange={e => setSearch(e.target.value)}/>
              </div>
              <select className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-3 text-sm text-[#1E293B] focus:border-[#0B58A6] focus:outline-[#0B58A6] sm:w-[190px]" aria-label="Lọc theo trạng thái" value={status} onChange={e => setStatus(e.target.value)}>
                <option value="">Tất cả trạng thái</option>
                <option value="true">Đang kích hoạt</option>
                <option value="false">Tạm khóa</option>
              </select>
              <button className={primary} onClick={openForm}><Icon name="plus" size={18}/>Thêm {role.toLowerCase()}</button>
            </div>
            <div className="overflow-x-auto"><table className="w-full min-w-[940px] border-collapse text-left text-[12px]"><thead className="border-y border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]"><tr>{['ID', 'Họ và tên', 'Email', 'Số điện thoại', 'Vai trò', ...(role !== 'Giáo viên' ? ['Liên kết Phụ huynh / Học viên'] : []), 'Trạng thái', 'Thao tác'].map(h => <th key={h} className="px-4 py-4 font-medium first:pl-6">{h}</th>)}</tr></thead><tbody>{filtered.map(u => <tr key={u.id} className="border-b border-[#E2E8F0] text-sm hover:bg-slate-50/70"><td className="p-4 pl-6 font-mono text-xs text-[#64748B]">{u.id.slice(0, 8)}</td><td className="p-4 font-medium">{u.fullName}</td><td className="p-4">{u.email}</td><td className="p-4">{u.phone || '--'}</td><td className="p-4">{BACKEND_TO_ROLE[u.role]}</td>{role !== 'Giáo viên' && <td className="p-4">{u.linkedNames.length > 0 ? u.linkedNames.join(', ') : '--'}</td>}<td className="p-4"><span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${u.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{u.active ? 'Kích hoạt' : 'Tạm khóa'}</span></td><td className="p-4"><button type="button" onClick={() => handleToggleStatus(u.id)} className="rounded-md border border-[#E2E8F0] px-2.5 py-1 text-xs font-medium text-[#0B58A6] hover:bg-[#EBF4FF]">{u.active ? 'Tạm khóa' : 'Kích hoạt'}</button></td></tr>)}</tbody></table></div>
            {!loading && filtered.length === 0 && <div className="flex min-h-[333px] flex-col items-center justify-center px-5 pb-8 pt-5"><EmptyArt/><h2 className="mt-3 text-base font-semibold">{search || status ? `Không tìm thấy ${role.toLowerCase()}` : `Chưa có dữ liệu ${role.toLowerCase()}`}</h2><p className="mt-2 max-w-[380px] text-center text-sm leading-6 text-[#64748B]">{search || status ? 'Thử thay đổi từ khóa hoặc trạng thái tìm kiếm.' : `Danh sách tài khoản ${role.toLowerCase()} sẽ xuất hiện tại đây.`}</p><button onClick={openForm} className="mt-4 flex min-h-11 items-center gap-2 text-sm font-semibold text-[#0B58A6]"><Icon name="plus" size={17}/>Thêm {role.toLowerCase()} đầu tiên</button></div>}
            <div className="flex min-h-[68px] items-center justify-between gap-3 border-t border-[#E2E8F0] px-6 text-[12px] text-[#64748B]"><span>{loading ? 'Đang tải dữ liệu...' : `Hiển thị ${filtered.length} / ${roleUsers.length} ${role.toLowerCase()}`}</span></div>
          </section>}
          <div className="mt-5 flex items-center gap-2 text-[12px] text-[#64748B]"><Icon name="shield" size={15}/>Thông tin tài khoản được đồng bộ trực tiếp với Supabase PostgreSQL.</div>
        </> : <div className="space-y-6">
          <form onSubmit={handleCreateCourse} className="space-y-6">
            <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
              <SectionTitle number="01" title="Thông tin khóa học" description="Thiết lập thông tin cơ bản và lịch học cố định."/>
              <div className="mt-6 grid grid-cols-3 gap-5 max-md:grid-cols-1">
                <Field label="Tên khóa học" required><input required value={courseTitle} onChange={e => setCourseTitle(e.target.value)} className={fieldClass} placeholder="Nhập tên khóa học"/></Field>
                <Field label="Level khóa học">
                  <select className={fieldClass} value={courseLevelId} onChange={e => setCourseLevelId(e.target.value)}>
                    <option value="">Chọn Level (tự động nạp Slide &amp; Bài tập)</option>
                    {levels.map(l => <option key={l.id} value={l.id}>{l.name}{l.targetRange ? ` — ${l.targetRange}` : ''} ({l.lessonCount} bài)</option>)}
                  </select>
                </Field>
                <Field label="Giáo viên phụ trách" required>
                  <select required className={fieldClass} value={teacherId} onChange={e => setTeacherId(e.target.value)}>
                    <option value="" disabled>Chọn Giáo viên phụ trách</option>
                    {teachers.map(u => <option key={u.id} value={u.id}>{u.fullName} ({u.email})</option>)}
                  </select>
                  {teachers.length === 0 && <span className="text-[12px] font-normal text-[#64748B]">Chưa có giáo viên. Thêm tài khoản giáo viên để tiếp tục.</span>}
                </Field>
                <div className="col-span-full"><Field label="Mô tả khóa học"><textarea value={courseDesc} onChange={e => setCourseDesc(e.target.value)} className={fieldClass} rows={3} placeholder="Nhập mô tả, mục tiêu và thông tin về khóa học..."/></Field></div>
              </div>
              <div className="mt-6 border-t border-[#E2E8F0] pt-5">
                <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold"><Icon name="clock" size={18}/>Khung giờ học cố định</h3>
                {slots.map((slot, index) => (
                  <div key={slot.id} className="mb-3 grid grid-cols-[1fr_1fr_1fr_44px] items-end gap-3 max-sm:grid-cols-2">
                    <Field label="Ngày trong tuần">
                      <select required className={fieldClass} value={slot.dayOfWeek} onChange={e => setSlots(prev => prev.map(s => s.id === slot.id ? { ...s, dayOfWeek: e.target.value } : s))}>
                        <option value="" disabled>Chọn thứ</option>
                        {['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ nhật'].map(d => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </Field>
                    <Field label="Giờ bắt đầu"><input type="time" required className={fieldClass} value={slot.startTime} onChange={e => setSlots(prev => prev.map(s => s.id === slot.id ? { ...s, startTime: e.target.value } : s))}/></Field>
                    <Field label="Giờ kết thúc"><input type="time" required min={slot.startTime || undefined} className={fieldClass} value={slot.endTime} onChange={e => setSlots(prev => prev.map(s => s.id === slot.id ? { ...s, endTime: e.target.value } : s))}/></Field>
                    <button type="button" disabled={slots.length === 1} onClick={() => setSlots(slots.filter(s => s.id !== slot.id))} className={`${secondary} px-0 disabled:opacity-30`} aria-label={`Xóa khung giờ ${index + 1}`}><Icon name="close" size={17}/></button>
                  </div>
                ))}
                <button type="button" className="mt-1 flex min-h-11 items-center gap-2 text-sm font-semibold text-[#0B58A6]" onClick={() => setSlots([...slots, { id: Math.max(...slots.map(s => s.id)) + 1, dayOfWeek: '', startTime: '', endTime: '' }])}><Icon name="plus" size={17}/>Thêm khung giờ</button>
              </div>
            </section>
            <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
              <SectionTitle number="02" title="Nội dung khóa học đầu tiên (tùy chọn)" description="Thêm bài học, tài liệu và đường dẫn cho học viên."/>
              <div className="mb-5 mt-5 flex gap-7 border-b border-[#E2E8F0]" role="tablist" aria-label="Loại nội dung">{['Bài giảng', 'Bài tập', 'Record buổi học'].map(t => <button key={t} type="button" role="tab" aria-selected={contentTab === t} onClick={() => setContentTab(t)} className={`min-h-12 border-b-2 text-sm font-semibold ${t === contentTab ? 'border-[#0B58A6] text-[#0B58A6]' : 'border-transparent text-[#64748B]'}`}>{t}</button>)}</div>
              <Field label="Tên Unit / Bài học"><input value={unitTitle} onChange={e => setUnitTitle(e.target.value)} className={fieldClass} placeholder="Nhập tên Unit hoặc bài học"/></Field>
              <div className="mt-4">
                {contentTab === 'Bài giảng' && <Field label="Link Bài giảng (PDF / Slide / Video)"><input type="url" value={lectureUrl} onChange={e => setLectureUrl(e.target.value)} className={fieldClass} placeholder="https://..."/></Field>}
                {contentTab === 'Bài tập' && <Field label="Link / Tài liệu Bài tập"><input type="url" value={assignmentUrl} onChange={e => setAssignmentUrl(e.target.value)} className={fieldClass} placeholder="https://..."/></Field>}
                {contentTab === 'Record buổi học' && <Field label="Link Record buổi học"><input type="url" value={recordUrl} onChange={e => setRecordUrl(e.target.value)} className={fieldClass} placeholder="https://..."/></Field>}
              </div>
            </section>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <span className="text-[12px] text-[#64748B]">Dữ liệu sẽ được lưu trực tiếp vào Supabase PostgreSQL</span>
              <button className={primary} type="submit" disabled={savingCourse}><Icon name="check" size={18}/>{savingCourse ? 'Đang lưu...' : 'Lưu & Tạo khóa học'}</button>
            </div>
          </form>

          {courses.length > 0 && (
            <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
              <div className="border-b border-[#E2E8F0] px-6 py-4"><h2 className="text-base font-semibold">Danh sách khóa học đã tạo ({courses.length})</h2></div>
              <div className="overflow-x-auto"><table className="w-full min-w-[740px] border-collapse text-left text-sm"><thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#64748B]"><tr><th className="px-6 py-3 font-medium">Tên khóa học</th><th className="px-4 py-3 font-medium">Level</th><th className="px-4 py-3 font-medium">Giáo viên</th><th className="px-4 py-3 font-medium">Số khung giờ</th><th className="px-4 py-3 font-medium">Số bài học</th><th className="px-4 py-3 font-medium">Thao tác</th></tr></thead><tbody>{courses.map(c => <tr key={c.id} className="border-b border-[#E2E8F0] hover:bg-slate-50/70"><td className="px-6 py-3.5 font-medium">{c.title}</td><td className="px-4 py-3.5">{c.levelName ? <span className="rounded-full bg-[#EBF4FF] px-2.5 py-0.5 text-xs font-semibold text-[#0B58A6]">{c.levelName}</span> : <span className="text-[#94A3B8]">--</span>}</td><td className="px-4 py-3.5">{c.teacherName}</td><td className="px-4 py-3.5">{c.slotCount}</td><td className="px-4 py-3.5">{c.lessonCount}</td><td className="px-4 py-3.5"><button type="button" disabled={loadingCourseDetail} onClick={() => handleOpenCourseDetail(c.id)} className="rounded-md border border-[#E2E8F0] px-3 py-1.5 text-xs font-medium text-[#0B58A6] hover:bg-[#EBF4FF]">Xem chi tiết</button></td></tr>)}</tbody></table></div>
            </section>
          )}
        </div>}
        <footer className="mt-9 flex justify-between border-t border-[#E2E8F0] pt-5 text-[12px] text-[#64748B]"><span>EduConnect · Hệ thống quản lý học tập</span><span>Backend Spring Boot · Supabase PostgreSQL</span></footer>
      </main>
    </div>
    <dialog ref={dialog} onCancel={() => setModal(false)} onClick={e => { if (e.target === dialog.current) setModal(false) }} className="fixed inset-0 m-auto max-h-[90vh] w-[640px] max-w-[calc(100%-32px)] overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-0 text-[#1E293B] shadow-2xl backdrop:bg-[#152b46]/40">
      <form onSubmit={handleCreateUser}>
        <div className="flex items-start justify-between border-b border-[#E2E8F0] p-6"><div><h2 className="text-xl font-bold">Thêm {formRole.toLowerCase()} mới</h2><p className="mt-2 text-sm text-[#64748B]">{formRole === 'Giáo viên' ? 'Tạo tài khoản giáo viên mới trong hệ thống.' : 'Tạo tài khoản và liên kết người dùng trong hệ thống.'}</p></div><button type="button" className="flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-slate-50" onClick={() => setModal(false)} aria-label="Đóng biểu mẫu"><Icon name="close"/></button></div>
        <div className="grid grid-cols-2 gap-5 p-6 max-sm:grid-cols-1">
          <div className="col-span-full"><Field label="Họ và tên" required><input name="name" required className={fieldClass} placeholder="Nhập họ và tên" autoFocus/></Field></div>
          <Field label="Email" required><input name="email" type="email" required className={fieldClass} placeholder="Nhập địa chỉ email"/></Field>
          <Field label="Số điện thoại"><input name="phone" type="tel" className={fieldClass} placeholder="Nhập số điện thoại"/></Field>
          <div className="col-span-full"><Field label="Vai trò" required><select className={fieldClass} value={formRole} onChange={e => { const nextRole = e.target.value as RoleLabel; setFormRole(nextRole); if (nextRole === 'Giáo viên') setLinkedEmail('') }}>{roles.map(r => <option key={r} value={r}>{r}</option>)}</select></Field></div>
          {formRole !== 'Giáo viên' && (
            <div className="col-span-full">
              <Field label="Liên kết tài khoản (tùy chọn)">
                <input list="linked-users" value={linkedEmail} onChange={e => setLinkedEmail(e.target.value)} className={fieldClass} placeholder={formRole === 'Phụ huynh' ? 'Chọn hoặc nhập email Học viên' : 'Chọn hoặc nhập email Phụ huynh'}/>
                <datalist id="linked-users">{users.filter(u => BACKEND_TO_ROLE[u.role] === (formRole === 'Phụ huynh' ? 'Học viên' : 'Phụ huynh')).map(u => <option key={u.id} value={u.email}>{u.fullName}</option>)}</datalist>
              </Field>
            </div>
          )}
          <div className="col-span-full"><Field label="Mật khẩu mặc định" required><input name="password" type="password" minLength={6} required className={fieldClass} placeholder="Nhập mật khẩu (ít nhất 6 ký tự)" autoComplete="new-password"/></Field></div>
          <div className="col-span-full flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4"><div><p className="text-sm font-semibold">Kích hoạt</p><p className="mt-1 text-[12px] text-[#64748B]">Trạng thái hoạt động của tài khoản</p></div><button type="button" role="switch" aria-checked={active} aria-label="Kích hoạt tài khoản" onClick={() => setActive(!active)} className="flex size-11 items-center justify-center"><span className={`flex h-6 w-10 items-center rounded-full p-1 ${active ? 'bg-[#0B58A6]' : 'bg-slate-400'}`}><span className={`size-4 rounded-full bg-white transition-transform ${active ? 'translate-x-4' : ''}`}/></span></button></div>
          {userError && <div className="col-span-full rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">{userError}</div>}
        </div>
        <div className="flex justify-end gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4"><button type="button" className={secondary} onClick={() => setModal(false)}>Hủy</button><button type="submit" disabled={savingUser} className={primary}>{savingUser ? 'Đang lưu...' : 'Lưu tài khoản'}</button></div>
      </form>
    </dialog>
    <dialog ref={courseDialog} onCancel={() => setSelectedCourse(null)} onClick={e => { if (e.target === courseDialog.current) setSelectedCourse(null) }} className="fixed inset-0 m-auto max-h-[90vh] w-[720px] max-w-[calc(100%-32px)] overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-0 text-[#1E293B] shadow-2xl backdrop:bg-[#152b46]/40">
      {selectedCourse && (
        <div>
          <div className="flex items-start justify-between border-b border-[#E2E8F0] p-6">
            <div>
              <span className="inline-block rounded-full bg-[#EBF4FF] px-2.5 py-0.5 text-xs font-semibold text-[#0B58A6]">Chi tiết khóa học</span>
              <h2 className="mt-2 text-xl font-bold">{selectedCourse.title}</h2>
              <p className="mt-1 text-sm text-[#64748B]">Giáo viên phụ trách: <strong className="font-medium text-[#1E293B]">{selectedCourse.teacherName}</strong> ({selectedCourse.teacherEmail})</p>
            </div>
            <button type="button" className="flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-slate-50" onClick={() => setSelectedCourse(null)} aria-label="Đóng chi tiết khóa học"><Icon name="close"/></button>
          </div>
          <div className="space-y-6 p-6">
            <div>
              <h3 className="text-sm font-semibold text-[#1E293B]">Mô tả khóa học</h3>
              <p className="mt-1.5 text-sm leading-6 text-[#64748B]">{selectedCourse.description || 'Chưa có mô tả cho khóa học này.'}</p>
            </div>
            <div>
              <h3 className="mb-3 text-sm font-semibold text-[#1E293B]">Khung giờ học cố định ({selectedCourse.slots.length})</h3>
              {selectedCourse.slots.length === 0 ? (
                <p className="text-sm text-[#64748B]">Chưa có khung giờ nào.</p>
              ) : (
                <div className="overflow-hidden rounded-lg border border-[#E2E8F0]">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#64748B]">
                      <tr><th className="px-4 py-2.5 font-medium">Thứ</th><th className="px-4 py-2.5 font-medium">Khung giờ</th><th className="px-4 py-2.5 font-medium">Học viên</th><th className="px-4 py-2.5 font-medium">Trạng thái</th></tr>
                    </thead>
                    <tbody>
                      {selectedCourse.slots.map(s => (
                        <tr key={s.id} className="border-b border-[#E2E8F0] last:border-b-0">
                          <td className="px-4 py-2.5 font-medium">{s.dayOfWeek}</td>
                          <td className="px-4 py-2.5 font-mono text-xs">{s.startTime} - {s.endTime}</td>
                          <td className="px-4 py-2.5">{s.studentName || <span className="text-[#94A3B8]">Chưa có</span>}</td>
                          <td className="px-4 py-2.5"><span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${SCHEDULE_STATUS_CLASS[s.status]}`}>{SCHEDULE_STATUS_LABEL[s.status]}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div>
              <div className="mb-4 flex items-center gap-2 border-b border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setCourseDetailTab('lessons')}
                  className={`rounded-t-xl px-4 py-2 text-sm font-bold transition ${courseDetailTab === 'lessons' ? 'bg-[#0B58A6] text-white' : 'text-[#0B58A6] hover:bg-[#EBF4FF]'}`}
                >
                  Bài học ({selectedCourse.lessons.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCourseDetailTab('exercises')}
                  className={`rounded-t-xl px-4 py-2 text-sm font-bold transition ${courseDetailTab === 'exercises' ? 'bg-[#0B58A6] text-white' : 'text-[#0B58A6] hover:bg-[#EBF4FF]'}`}
                >
                  Bài tập
                </button>
              </div>
              {selectedCourse.lessons.length === 0 ? (
                <p className="text-sm text-[#64748B]">Chưa có bài học nào.</p>
              ) : courseDetailTab === 'lessons' ? (
                <div className="space-y-2.5">
                  {selectedCourse.lessons.map((l, idx) => {
                    const parsedSlides = safeParseJson<EduSlide[]>(l.slidesJson, [])
                    return (
                      <div key={l.id} className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-[#1E293B]">{idx + 1}. {l.unitTitle} — {l.title}</p>
                          {parsedSlides.length > 0 && (
                            <button type="button" onClick={() => setSlidePreview({ courseTitle: selectedCourse.levelName ? `${selectedCourse.title} · ${selectedCourse.levelName}` : selectedCourse.title, lessonTitle: l.title, slides: parsedSlides })} className="rounded-md bg-[#0B58A6] px-2.5 py-1 text-xs font-semibold text-white">Xem bài giảng (Slide · {parsedSlides.length})</button>
                          )}
                        </div>
                        <div className="mt-2 flex flex-wrap gap-3 text-xs">
                          {l.lectureUrl && <a href={l.lectureUrl} target="_blank" rel="noreferrer" className="font-medium text-[#0B58A6] underline">Link bài giảng</a>}
                          {l.recordUrl && <a href={l.recordUrl} target="_blank" rel="noreferrer" className="font-medium text-[#0B58A6] underline">Record buổi học</a>}
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {selectedCourse.lessons.map((l, idx) => {
                    const parsedExercises = safeParseJson<EduExercise[]>(l.exercisesJson, [])
                    return (
                      <div key={l.id} className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-[#1E293B]">{idx + 1}. {l.unitTitle} — {l.title}</p>
                          {parsedExercises.length > 0 && (
                            <button type="button" onClick={() => setExercisePreview({ courseTitle: selectedCourse.levelName ? `${selectedCourse.title} · ${selectedCourse.levelName}` : selectedCourse.title, lessonTitle: l.title, exercises: parsedExercises })} className="rounded-md bg-[#0B58A6] px-2.5 py-1 text-xs font-semibold text-white">Xem bài tập ({parsedExercises.length})</button>
                          )}
                        </div>
                        <div className="mt-2 flex flex-wrap gap-2 text-xs">
                          {parsedExercises.map(ex => (
                            <span key={ex.id} className="rounded bg-[#EBF4FF] px-2 py-0.5 font-medium text-[#0B58A6]">
                              {ex.phase === 'PRE_CLASS' ? 'Pre-class' : 'Post-class'}: {ex.title} ({ex.questions.length} câu)
                            </span>
                          ))}
                          {l.assignmentUrl && <a href={l.assignmentUrl} target="_blank" rel="noreferrer" className="font-medium text-[#0B58A6] underline">Link bài tập</a>}
                          {parsedExercises.length === 0 && !l.assignmentUrl && <span className="text-[#94A3B8]">Chưa có bài tập</span>}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
          <div className="flex justify-end border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
            <button type="button" className={secondary} onClick={() => setSelectedCourse(null)}>Đóng</button>
          </div>
        </div>
      )}
    </dialog>
    {slidePreview && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2742]/60 p-4">
        <div className="w-full max-w-4xl">
          <EduConnectSlideViewer
            courseOrLevelName={slidePreview.courseTitle}
            lessonTitle={slidePreview.lessonTitle}
            slides={slidePreview.slides}
            onClose={() => setSlidePreview(null)}
          />
        </div>
      </div>
    )}
    {exercisePreview && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2742]/60 p-4">
        <div className="w-full max-w-4xl">
          <EduConnectExerciseViewer
            courseOrLevelName={exercisePreview.courseTitle}
            lessonTitle={exercisePreview.lessonTitle}
            exercises={exercisePreview.exercises}
            onClose={() => setExercisePreview(null)}
          />
        </div>
      </div>
    )}
    {notice && <div role="status" className="fixed bottom-6 right-6 z-50 flex max-w-[440px] items-start gap-3 rounded-xl border border-[#C7DBEF] bg-white p-4 text-sm shadow-lg"><Icon name="check" className="shrink-0 text-[#0B58A6]"/><span>{notice}</span><button aria-label="Đóng thông báo" onClick={() => setNotice('')} className="-my-2 flex size-9 shrink-0 items-center justify-center"><Icon name="close" size={16}/></button></div>}
  </div>
}

function SectionTitle({ number, title, description }: { number: string; title: string; description: string }) { return <div className="flex items-center gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#EBF4FF] text-sm font-semibold text-[#0B58A6]">{number}</span><div><h2 className="text-base font-semibold">{title}</h2><p className="mt-1 text-sm text-[#64748B]">{description}</p></div></div> }
