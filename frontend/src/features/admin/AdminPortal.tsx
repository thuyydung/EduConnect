import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { EduConnectLogo } from '../../components/common/EduConnectLogo'
import { BackButton } from '../../components/common/BackButton'
import { SidebarNavGroup, SidebarSubItem } from '../../components/common/SidebarNavGroup'
import { EduConnectExerciseViewer } from '../../components/common/EduConnectExerciseViewer'
import { EduConnectSlideViewer } from '../../components/common/EduConnectSlideViewer'
import { WeeklyCalendarGrid } from '../../components/schedule/WeeklyCalendarGrid'
import { useAuth } from '../../contexts/AuthContext'
import { apiRequest } from '../../services/apiClient'
import { useAutoRefresh } from '../../hooks/useAutoRefresh'
import { expandCourseLessons, formatClassCode, formatVnd, getCourseFee, safeParseJson, type CourseLevel, type EduExercise, type EduSlide, type ExpandableLesson, type LevelLesson } from '../../types/curriculum'
import { AdminOverviewPanel } from './AdminOverviewPanel'
import { LevelCurriculumPanel } from './LevelCurriculumPanel'

type IconName = 'grid' | 'users' | 'teacher' | 'parents' | 'book' | 'logout' | 'bell' | 'search' | 'plus' | 'chevron' | 'arrow' | 'close' | 'upload' | 'check' | 'link' | 'clock' | 'file' | 'shield' | 'edit' | 'lock' | 'unlock' | 'eye' | 'trash'
function Icon({ name, size = 20, className = '' }: { name: IconName; size?: number; className?: string }) {
  const paths: Record<IconName, ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
    users: <><circle cx="9" cy="8" r="3" /><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 4v2" /></>,
    teacher: <><path d="m2 8 10-5 10 5-10 5-10-5Zm4 2v6c4 3 8 3 12 0v-6m4-2v8" /></>,
    parents: <><circle cx="8" cy="7" r="3" /><circle cx="17" cy="10" r="2.5" /><path d="M2 21v-4a6 6 0 0 1 12 0v4m1-6a5 5 0 0 1 7 5v1" /></>,
    book: <><path d="M12 5C8 2 4 3 2 4v15c3-1 7-1 10 2 3-3 7-3 10-2V4c-2-1-6-2-10 1Zm0 0v16" /></>,
    logout: <><path d="M10 4H4v16h6m4-12 4 4-4 4m-6-4h13" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></>,
    search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></>,
    plus: <path d="M12 5v14M5 12h14" />,
    chevron: <path d="m8 10 4 4 4-4" />,
    arrow: <path d="m14 6-6 6 6 6M8 12h13" />,
    close: <path d="m6 6 12 12M6 18 18 6" />,
    upload: <><path d="M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    link: <><path d="m10 13 4-4m-6 6-2 2a3.5 3.5 0 0 1-5-5l5-5a3.5 3.5 0 0 1 5 0m2 2 2-2a3.5 3.5 0 0 1 5 5l-5 5a3.5 3.5 0 0 1-5 0" transform="translate(1 1)" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    file: <><path d="M14 2H5v20h14V7l-5-5Zm0 0v6h5M8 13h8m-8 4h5" /></>,
    shield: <><path d="m12 2 8 3v6c0 6-8 11-8 11S4 17 4 11V5l8-3Z" /><path d="m8 11 3 3 5-5" /></>,
    edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></>,
    lock: <><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
    unlock: <><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 7.4-2" /></>,
    eye: <><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" /><circle cx="12" cy="12" r="2.5" /></>,
    trash: <><path d="M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14" /></>,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">{paths[name]}</svg>
}

type RoleLabel = 'Học viên' | 'Giáo viên' | 'Phụ huynh'
type AdminView = 'overview' | 'users' | 'levels' | 'courses' | 'schedules' | 'approvals' | 'attendance' | 'leaves'
type AdminLocation = { view: AdminView; role: RoleLabel }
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
  linkedEmails: string[]
  telegramChatId?: string | null
}

interface AdminCourse {
  id: string
  title: string
  description?: string
  thumbnailUrl?: string
  levelId?: string
  levelName?: string
  totalSessions: number
  startDate?: string
  endDate?: string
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
  totalSessions: number
  startDate?: string
  endDate?: string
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
  approvalStatus?: string | null
  paymentRef?: string | null
  paymentAmount?: number | null
  classCode?: string | null
  leaveRequested?: boolean
  leaveReason?: string | null
  reminded15m?: boolean
}

const SCHEDULE_STATUS_LABEL: Record<ScheduleStatus, string> = {
  AVAILABLE: 'Còn trống',
  BOOKED: 'Đã đặt',
  COMPLETED: 'Hoàn thành',
  CANCELLED: 'Đã hủy',
}

const SCHEDULE_STATUS_CLASS: Record<ScheduleStatus, string> = {
  AVAILABLE: 'bg-teal-50 text-teal-700',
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

const fieldClass = 'w-full rounded-xl border border-[#E8E3DA] bg-white px-3.5 py-3 text-sm text-[#1E293B] placeholder:text-[#64748B] focus:border-[#111111] focus:outline-[#111111]'
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#036F65] px-4 text-sm font-semibold text-white transition hover:bg-[#025A52] disabled:cursor-not-allowed disabled:opacity-60'
const secondary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#E8E3DA] bg-white px-4 text-sm font-medium hover:bg-slate-50'

function Field({ label, children, required = false }: { label: string; children: ReactNode; required?: boolean }) {
  return <label className="flex min-w-0 flex-col gap-2 text-sm font-medium">{<span>{label}{required && <span className="ml-1 text-red-500">*</span>}</span>}{children}</label>
}

function EmptyArt() {
  return <svg width="156" height="132" viewBox="0 0 156 132" fill="none" aria-hidden="true"><circle cx="78" cy="65" r="57" fill="#F0F7F6" /><circle cx="132" cy="30" r="4" fill="#CBE0DD" /><circle cx="22" cy="86" r="3" fill="#CBE0DD" /><rect x="37" y="30" width="76" height="83" rx="9" fill="white" stroke="#CCDDED" strokeWidth="1.5" transform="rotate(-8 37 30)" /><rect x="47" y="23" width="76" height="87" rx="9" fill="white" stroke="#B7D7D3" strokeWidth="1.5" /><rect x="60" y="37" width="49" height="8" rx="4" fill="#FFE59A" /><circle cx="69" cy="64" r="7" fill="#B7D7D3" /><path d="M58 85a11 11 0 0 1 22 0" fill="#CBE0DD" /><path d="M88 61h20M88 69h14M60 96h48" stroke="#D7E8E5" strokeWidth="3" strokeLinecap="round" /><circle cx="113" cy="100" r="18" fill="#111111" /><path d="M113 93v14m-7-7h14" stroke="white" strokeWidth="2" strokeLinecap="round" /></svg>
}

export default function AdminPortal({ onLogout }: { onLogout?: () => void }) {
  const { user: currentUser } = useAuth()
  const [view, setView] = useState<AdminView>('users')
  const [selectedApprovalKey, setSelectedApprovalKey] = useState<string | null>(null)
  const [attendanceTab, setAttendanceTab] = useState<'first' | 'active' | 'leave'>('active')
  const [attendanceSearch, setAttendanceSearch] = useState('')
  const [otherIssueIds, setOtherIssueIds] = useState<string[]>([])
  const [role, setRole] = useState<RoleLabel>('Học viên')
  const initialLocation = useRef<AdminLocation>({ view: 'users', role: 'Học viên' })
  const currentLocation = useRef<AdminLocation>(initialLocation.current)
  const pageHistory = useRef<AdminLocation[]>([])
  function navigateAdmin(nextView: AdminView, nextRole: RoleLabel = currentLocation.current.role) {
    const next = { view: nextView, role: nextRole }
    if (currentLocation.current.view === next.view && currentLocation.current.role === next.role) return
    pageHistory.current.push(currentLocation.current)
    currentLocation.current = next
    setView(next.view)
    setRole(next.role)
  }
  function goBack() {
    const previous = pageHistory.current.pop() ?? initialLocation.current
    if (currentLocation.current.view === previous.view && currentLocation.current.role === previous.role) return
    currentLocation.current = previous
    setView(previous.view)
    setRole(previous.role)
  }
  const canGoBack = pageHistory.current.length > 0 || view !== initialLocation.current.view || role !== initialLocation.current.role
  const [modal, setModal] = useState(false)
  const [users, setUsers] = useState<AdminUser[]>([])
  const [levels, setLevels] = useState<CourseLevel[]>([])
  const [courses, setCourses] = useState<AdminCourse[]>([])
  const [schedules, setSchedules] = useState<AdminScheduleSlot[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [savingUser, setSavingUser] = useState(false)
  const [savingCourse, setSavingCourse] = useState(false)
  const [savingSchedule, setSavingSchedule] = useState(false)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [courseSearch, setCourseSearch] = useState('')
  const [courseLevelFilter, setCourseLevelFilter] = useState('')
  const [courseStatusFilter, setCourseStatusFilter] = useState('')
  const [notice, setNotice] = useState('')
  const [notifications, setNotifications] = useState(false)
  const [contentTab, setContentTab] = useState('Bài giảng')

  // Schedule filter & quick-add state
  const [schedTeacherFilter, setSchedTeacherFilter] = useState('')
  const [schedStudentFilter, setSchedStudentFilter] = useState('')
  const [schedDayFilter, setSchedDayFilter] = useState('')
  const [schedStatusFilter, setSchedStatusFilter] = useState('')
  const [schedViewMode, setSchedViewMode] = useState<'calendar' | 'table'>('calendar')
  const [showCreateSchedule, setShowCreateSchedule] = useState(false)
  const [schedCourseId, setSchedCourseId] = useState('')
  const [schedStudentId, setSchedStudentId] = useState('')
  const [schedDay, setSchedDay] = useState('')
  const [schedStart, setSchedStart] = useState('')
  const [schedEnd, setSchedEnd] = useState('')
  const [schedNote, setSchedNote] = useState('')
  const [courseOrders, setCourseOrders] = useState<{
    id: string
    courseId: string | null
    courseTitle: string
    fullName: string
    email: string
    phone: string | null
    note: string | null
    amount: number
    paymentRef: string | null
    status: string
    provisionedEmail: string | null
    provisionedPassword: string | null
    createdAt: string
  }[]>([])
  const [orderBusyId, setOrderBusyId] = useState<string | null>(null)
  const [adminLeaveRequests, setAdminLeaveRequests] = useState<{
    id: string
    classSessionId: string
    courseTitle: string
    sessionDate: string
    startTime: string
    endTime: string
    studentId: string
    studentName: string
    reason: string
    status: string
    reviewNote: string | null
    createdAt: string
    reviewedAt: string | null
  }[]>([])
  const [leaveBusyId, setLeaveBusyId] = useState<string | null>(null)
  const [leaveStatusFilter, setLeaveStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL')

  // User modal form state
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null)
  const [formName, setFormName] = useState('')
  const [formEmail, setFormEmail] = useState('')
  const [formPhone, setFormPhone] = useState('')
  const [formPassword, setFormPassword] = useState('')
  const [formRole, setFormRole] = useState<RoleLabel>('Học viên')
  const [active, setActive] = useState(true)
  const [linkedEmail, setLinkedEmail] = useState('')
  const [formTelegramChatId, setFormTelegramChatId] = useState('')
  const [userError, setUserError] = useState('')

  // Course form state
  const [showCreateCourse, setShowCreateCourse] = useState(false)
  const [courseTitle, setCourseTitle] = useState('')
  const [courseDesc, setCourseDesc] = useState('')
  const [courseLevelId, setCourseLevelId] = useState('')
  const [courseTotalSessions, setCourseTotalSessions] = useState(36)
  const [courseStartDate, setCourseStartDate] = useState('')
  const [courseEndDate, setCourseEndDate] = useState('')
  const [selectedLevelLessons, setSelectedLevelLessons] = useState<LevelLesson[]>([])
  const [loadingLevelPreview, setLoadingLevelPreview] = useState(false)
  const [courseLevelTab, setCourseLevelTab] = useState<'lessons' | 'exercises'>('lessons')
  const [teacherId, setTeacherId] = useState('')
  const [slots, setSlots] = useState<SlotDraft[]>([{ id: 0, dayOfWeek: '', startTime: '', endTime: '' }])
  const [unitTitle, setUnitTitle] = useState('')
  const [lectureUrl, setLectureUrl] = useState('')
  const [assignmentUrl, setAssignmentUrl] = useState('')
  const [recordUrl, setRecordUrl] = useState('')
  const [selectedCourse, setSelectedCourse] = useState<AdminCourseDetail | null>(null)
  const [loadingCourseDetail, setLoadingCourseDetail] = useState(false)
  const [editingCourse, setEditingCourse] = useState<AdminCourse | null>(null)
  const [editCourseTitle, setEditCourseTitle] = useState('')
  const [editCourseDesc, setEditCourseDesc] = useState('')
  const [editCourseTeacherId, setEditCourseTeacherId] = useState('')
  const [editCourseLevelId, setEditCourseLevelId] = useState('')
  const [editCourseTotalSessions, setEditCourseTotalSessions] = useState(36)
  const [editCourseStartDate, setEditCourseStartDate] = useState('')
  const [editCourseEndDate, setEditCourseEndDate] = useState('')
  const [editCourseSlots, setEditCourseSlots] = useState<{ key: string; id?: string; dayOfWeek: string; startTime: string; endTime: string; status?: ScheduleStatus }[]>([])
  const [savingEditCourse, setSavingEditCourse] = useState(false)
  const [editCourseError, setEditCourseError] = useState('')
  const [slidePreview, setSlidePreview] = useState<{ courseTitle: string; lessonTitle: string; slides: EduSlide[] } | null>(null)
  const [exercisePreview, setExercisePreview] = useState<{ courseTitle: string; lessonTitle: string; exercises: EduExercise[] } | null>(null)
  const [courseDetailTab, setCourseDetailTab] = useState<'lessons' | 'exercises'>('lessons')

  const dialog = useRef<HTMLDialogElement>(null)
  const courseDialog = useRef<HTMLDialogElement>(null)
  const editCourseDialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (modal) dialog.current?.showModal(); else dialog.current?.close() }, [modal])
  useEffect(() => { if (selectedCourse) courseDialog.current?.showModal(); else courseDialog.current?.close() }, [selectedCourse])
  useEffect(() => { if (editingCourse) editCourseDialog.current?.showModal(); else editCourseDialog.current?.close() }, [editingCourse])
  useEffect(() => { if (notice) { const timer = setTimeout(() => setNotice(''), 6000); return () => clearTimeout(timer) } }, [notice])

  const prevPendingRef = useRef<{ orders: number; leaves: number; schedules: number } | null>(null)

  const loadAdminData = async (silent = false) => {
    if (!silent) {
      setLoading(true)
      setLoadError('')
    }
    try {
      const [usersData, levelsData, coursesData, schedulesData, ordersData, leavesData] = await Promise.all([
        apiRequest<AdminUser[]>('/admin/users'),
        apiRequest<CourseLevel[]>('/admin/levels'),
        apiRequest<AdminCourse[]>('/admin/courses'),
        apiRequest<AdminScheduleSlot[]>('/admin/schedules'),
        apiRequest<typeof courseOrders>('/admin/orders').catch(() => [] as typeof courseOrders),
        apiRequest<typeof adminLeaveRequests>('/admin/leave-requests').catch(() => [] as typeof adminLeaveRequests),
      ])
      setUsers(usersData)
      setLevels(levelsData)
      setCourses(coursesData)
      setSchedules(schedulesData)
      setCourseOrders(ordersData)
      setAdminLeaveRequests(leavesData)

      const nextPendingOrders = ordersData.filter(o => o.status === 'PENDING').length
      const nextPendingLeaves = leavesData.filter(l => l.status === 'PENDING').length
      const nextPendingSchedules = schedulesData.filter(s => s.status === 'BOOKED' && s.approvalStatus === 'PENDING').length
      if (silent && prevPendingRef.current) {
        const alerts: string[] = []
        if (nextPendingLeaves > prevPendingRef.current.leaves) {
          alerts.push(`${nextPendingLeaves - prevPendingRef.current.leaves} đơn xin nghỉ mới`)
        }
        if (nextPendingOrders > prevPendingRef.current.orders) {
          alerts.push(`${nextPendingOrders - prevPendingRef.current.orders} đơn mua khóa học mới`)
        }
        if (nextPendingSchedules > prevPendingRef.current.schedules) {
          alerts.push(`${nextPendingSchedules - prevPendingRef.current.schedules} yêu cầu duyệt lịch mới`)
        }
        if (alerts.length > 0) {
          setNotice(`🔔 Có ${alerts.join(', ')} chờ duyệt!`)
        }
      }
      prevPendingRef.current = {
        orders: nextPendingOrders,
        leaves: nextPendingLeaves,
        schedules: nextPendingSchedules,
      }
    } catch (err) {
      if (!silent) {
        setLoadError(err instanceof Error ? err.message : 'Không kết nối được tới Backend. Hãy kiểm tra Backend đã chạy chưa.')
      }
    } finally {
      if (!silent) {
        setLoading(false)
      }
    }
  }

  useEffect(() => {
    if (!courseLevelId) {
      setSelectedLevelLessons([])
      return
    }
    let active = true
    setLoadingLevelPreview(true)
    apiRequest<LevelLesson[]>(`/admin/levels/${courseLevelId}/lessons`)
      .then(data => { if (active) setSelectedLevelLessons(data) })
      .catch(() => { if (active) setSelectedLevelLessons([]) })
      .finally(() => { if (active) setLoadingLevelPreview(false) })
    return () => { active = false }
  }, [courseLevelId])

  useEffect(() => {
    loadAdminData()
  }, [])

  useAutoRefresh(() => loadAdminData(true), 3000, true)

  const handleApproveCourseOrder = async (orderId: string) => {
    setOrderBusyId(orderId)
    try {
      const updated = await apiRequest<(typeof courseOrders)[number]>(`/admin/orders/${orderId}/approve`, { method: 'POST' })
      setCourseOrders(prev => prev.map(o => (o.id === orderId ? updated : o)))
      await loadAdminData()
      setNotice(`Đã duyệt đơn & cấp tài khoản cho ${updated.fullName}: ${updated.provisionedEmail} · Mật khẩu: ${updated.provisionedPassword}`)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không duyệt được đơn mua khóa học.')
    } finally {
      setOrderBusyId(null)
    }
  }

  const handleRejectCourseOrder = async (orderId: string) => {
    setOrderBusyId(orderId)
    try {
      const updated = await apiRequest<(typeof courseOrders)[number]>(`/admin/orders/${orderId}/reject`, { method: 'POST' })
      setCourseOrders(prev => prev.map(o => (o.id === orderId ? updated : o)))
      setNotice(`Đã từ chối đơn của ${updated.fullName}.`)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không từ chối được đơn.')
    } finally {
      setOrderBusyId(null)
    }
  }

  const handleResendOrderEmail = async (orderId: string) => {
    setOrderBusyId(orderId)
    try {
      const res = await apiRequest<{ sent: boolean; message: string }>(`/admin/orders/${orderId}/resend-email`, { method: 'POST' })
      setNotice(res.message)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không gửi lại được email.')
    } finally {
      setOrderBusyId(null)
    }
  }

  const openForm = () => {
    setEditingUser(null)
    setFormName('')
    setFormEmail('')
    setFormPhone('')
    setFormPassword('')
    setFormRole(role)
    setActive(true)
    setLinkedEmail('')
    setUserError('')
    setModal(true)
  }

  const openEditForm = (u: AdminUser) => {
    setEditingUser(u)
    setFormName(u.fullName)
    setFormEmail(u.email)
    setFormPhone(u.phone || '')
    setFormPassword('')
    setFormRole(BACKEND_TO_ROLE[u.role])
    setActive(u.active)
    setLinkedEmail(u.linkedEmails?.[0] || '')
    setFormTelegramChatId(u.telegramChatId || '')
    setUserError('')
    setModal(true)
  }

  const handleSaveUser = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setUserError('')
    setSavingUser(true)
    try {
      const saved = editingUser
        ? await apiRequest<AdminUser>(`/admin/users/${editingUser.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            fullName: formName,
            phone: formPhone,
            active,
            linkedEmail: formRole === 'Giáo viên' ? '' : linkedEmail.trim(),
            telegramChatId: formTelegramChatId.trim(),
          }),
        })
        : await apiRequest<AdminUser>('/admin/users', {
          method: 'POST',
          body: JSON.stringify({
            fullName: formName,
            email: formEmail,
            phone: formPhone,
            role: ROLE_TO_BACKEND[formRole],
            password: formPassword,
            active,
            linkedEmail: formRole === 'Giáo viên' ? undefined : linkedEmail.trim() || undefined,
          }),
        })

      // Reload users so both sides of parent_student link stay in sync.
      const refreshed = await apiRequest<AdminUser[]>('/admin/users')
      setUsers(refreshed)
      navigateAdmin('users', BACKEND_TO_ROLE[saved.role])
      setModal(false)
      setEditingUser(null)
      setNotice(
        editingUser
          ? `Đã cập nhật thông tin cho ${saved.fullName}.`
          : `Đã tạo tài khoản ${saved.fullName} (${saved.email}).`,
      )
    } catch (err) {
      setUserError(err instanceof Error ? err.message : 'Không lưu được tài khoản.')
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
          totalSessions: courseTotalSessions || 36,
          startDate: courseStartDate || undefined,
          endDate: courseEndDate || undefined,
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
      setCourseTotalSessions(36)
      setCourseStartDate('')
      setCourseEndDate('')
      setTeacherId('')
      setSlots([{ id: 0, dayOfWeek: '', startTime: '', endTime: '' }])
      setUnitTitle('')
      setLectureUrl('')
      setAssignmentUrl('')
      setRecordUrl('')
      setShowCreateCourse(false)
      setNotice(`Đã lưu khóa học "${created.title}".`)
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
          studentId: schedStudentId || undefined,
          note: schedNote.trim() || undefined,
        }),
      })
      setSchedules(prev => [created, ...prev])
      setCourses(prev => prev.map(c => (c.id === created.courseId ? { ...c, slotCount: c.slotCount + 1 } : c)))
      setSchedStudentId('')
      setSchedDay('')
      setSchedStart('')
      setSchedEnd('')
      setSchedNote('')
      setShowCreateSchedule(false)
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
      setSelectedCourse(prev => prev ? { ...prev, slots: prev.slots.map(s => (s.id === updated.id ? updated : s)) } : prev)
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

  const normalizeDayLabel = (day: string) => {
    const map: Record<string, string> = {
      'Thứ 2': 'Thứ Hai',
      'Thứ 3': 'Thứ Ba',
      'Thứ 4': 'Thứ Tư',
      'Thứ 5': 'Thứ Năm',
      'Thứ 6': 'Thứ Sáu',
      'Thứ 7': 'Thứ Bảy',
    }
    return map[day] || day
  }

  const openEditCourseModal = (course: AdminCourse) => {
    setEditingCourse(course)
    setEditCourseTitle(course.title)
    setEditCourseDesc(course.description || '')
    setEditCourseTeacherId(course.teacherId)
    setEditCourseLevelId(course.levelId || '')
    setEditCourseTotalSessions(course.totalSessions || 36)
    setEditCourseStartDate(course.startDate || '')
    setEditCourseEndDate(course.endDate || '')
    const courseSlots = schedules
      .filter(s => s.courseId === course.id)
      .map(s => ({
        key: s.id,
        id: s.id,
        dayOfWeek: normalizeDayLabel(s.dayOfWeek),
        startTime: s.startTime,
        endTime: s.endTime,
        status: s.status,
      }))
    setEditCourseSlots(courseSlots)
    setEditCourseError('')
  }

  const handleUpdateCourse = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!editingCourse) return
    setSavingEditCourse(true)
    setEditCourseError('')
    try {
      const updated = await apiRequest<AdminCourse>(`/admin/courses/${editingCourse.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: editCourseTitle,
          description: editCourseDesc,
          teacherId: editCourseTeacherId,
          levelId: editCourseLevelId || null,
          totalSessions: editCourseTotalSessions || 36,
          startDate: editCourseStartDate || null,
          endDate: editCourseEndDate || null,
          slots: editCourseSlots.map(s => ({
            id: s.id || null,
            dayOfWeek: s.dayOfWeek,
            startTime: s.startTime,
            endTime: s.endTime,
          })),
        }),
      })
      const refreshedSchedules = await apiRequest<AdminScheduleSlot[]>('/admin/schedules')
      setCourses(prev => prev.map(c => (c.id === updated.id ? updated : c)))
      setSchedules(refreshedSchedules)
      setEditingCourse(null)
      setNotice(`Đã cập nhật khóa học "${updated.title}".`)
    } catch (err) {
      setEditCourseError(err instanceof Error ? err.message : 'Không cập nhật được khóa học.')
    } finally {
      setSavingEditCourse(false)
    }
  }

  const handleDeleteCourse = async (course: AdminCourseDetail) => {
    try {
      await apiRequest<void>(`/admin/courses/${course.id}`, { method: 'DELETE' })
      setCourses(prev => prev.filter(c => c.id !== course.id))
      setSchedules(prev => prev.filter(s => s.courseId !== course.id))
      setSelectedCourse(null)
      setNotice(`Đã xóa khóa học "${course.title}".`)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không xóa được khóa học.')
    }
  }

  const handleAssignStudent = async (slotId: string, studentId: string) => {
    try {
      const updated = await apiRequest<AdminScheduleSlot>(`/admin/schedules/${slotId}/assign`, {
        method: 'PATCH',
        body: JSON.stringify({ studentId: studentId || null }),
      })
      setSchedules(prev => prev.map(s => (s.id === updated.id ? updated : s)))
      setSelectedCourse(prev => prev ? { ...prev, slots: prev.slots.map(s => (s.id === updated.id ? updated : s)) } : prev)
      setNotice(
        updated.studentName
          ? `Đã gán học viên ${updated.studentName} vào khung giờ ${updated.dayOfWeek} (${updated.startTime}).`
          : `Đã gỡ học viên khỏi khung giờ ${updated.dayOfWeek} (${updated.startTime}).`,
      )
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không gán được học viên.')
    }
  }

  const handleApproveGroup = async (groupSlots: AdminScheduleSlot[]) => {
    try {
      const updatedList: AdminScheduleSlot[] = []
      for (const slot of groupSlots) {
        const updated = await apiRequest<AdminScheduleSlot>(`/admin/schedules/${slot.id}/approve`, { method: 'PATCH' })
        updatedList.push(updated)
      }
      const updatedMap = new Map(updatedList.map(u => [u.id, u]))
      setSchedules(prev => prev.map(s => updatedMap.get(s.id) ?? s))
      setNotice(`Đã duyệt lịch học khóa "${groupSlots[0].courseTitle}" cho học viên ${groupSlots[0].studentName || ''}.`)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không duyệt được lịch học.')
    }
  }

  const handleRejectGroup = async (groupSlots: AdminScheduleSlot[]) => {
    try {
      const updatedList: AdminScheduleSlot[] = []
      for (const slot of groupSlots) {
        const updated = await apiRequest<AdminScheduleSlot>(`/admin/schedules/${slot.id}/reject`, { method: 'PATCH' })
        updatedList.push(updated)
      }
      const updatedMap = new Map(updatedList.map(u => [u.id, u]))
      setSchedules(prev => prev.map(s => updatedMap.get(s.id) ?? s))
      setNotice(`Đã từ chối yêu cầu đăng ký khóa "${groupSlots[0].courseTitle}".`)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không từ chối được yêu cầu.')
    }
  }

  const handleSendManualReminder = async (slot: AdminScheduleSlot) => {
    try {
      const updated = await apiRequest<AdminScheduleSlot>(`/admin/schedules/${slot.id}/remind`, { method: 'POST' })
      setSchedules(prev => prev.map(s => (s.id === updated.id ? updated : s)))
      setNotice(`Đã tạo nhắc lịch cho ${slot.studentName || ''} và phụ huynh theo cài đặt thông báo. Tin Telegram sẽ được gửi đến các tài khoản đã kết nối.`)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không gửi được nhắc lịch.')
    }
  }

  const handleCompleteCourseSlots = async (targetSlot: AdminScheduleSlot) => {
    const related = schedules.filter(
      s => s.courseId === targetSlot.courseId && s.studentId && s.studentId === targetSlot.studentId && s.status === 'BOOKED',
    )
    const toComplete = related.length > 0 ? related : [targetSlot]
    try {
      const updatedList: AdminScheduleSlot[] = []
      for (const slot of toComplete) {
        const updated = await apiRequest<AdminScheduleSlot>(`/admin/schedules/${slot.id}/complete`, { method: 'PATCH' })
        updatedList.push(updated)
      }
      const updatedMap = new Map(updatedList.map(u => [u.id, u]))
      setSchedules(prev => prev.map(s => updatedMap.get(s.id) ?? s))
      setNotice(`Đã xác nhận học viên ${targetSlot.studentName || ''} hoàn thành (Pass) khóa "${targetSlot.courseTitle}".`)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không cập nhật được trạng thái Pass.')
    }
  }

  const roleUsers = users.filter(u => BACKEND_TO_ROLE[u.role] === role)
  const teachers = users.filter(u => u.role === 'TEACHER')
  const students = users.filter(u => u.role === 'STUDENT')
  const filtered = roleUsers.filter(
    u =>
      `${u.fullName} ${u.email}`.toLowerCase().includes(search.toLowerCase()) &&
      (!status || String(u.active) === status),
  )
  const filteredCourses = courses.filter(course => {
    const query = courseSearch.trim().toLocaleLowerCase('vi')
    const matchesQuery = !query || `${course.id} ${course.title} ${course.description || ''} ${course.teacherName} ${course.levelName || ''}`.toLocaleLowerCase('vi').includes(query)
    const matchesLevel = !courseLevelFilter || course.levelName === courseLevelFilter
    const hasSchedule = course.slotCount > 0
    const matchesStatus = !courseStatusFilter || (courseStatusFilter === 'scheduled' ? hasSchedule : !hasSchedule)
    return matchesQuery && matchesLevel && matchesStatus
  })
  const pendingApprovalGroups = Array.from(
    schedules
      .filter(s => s.status === 'BOOKED' && s.approvalStatus === 'PENDING' && s.studentId)
      .reduce((map, s) => {
        const key = `${s.studentId}::${s.courseId}`
        const list = map.get(key) || []
        list.push(s)
        map.set(key, list)
        return map
      }, new Map<string, AdminScheduleSlot[]>()),
  ).map(([key, slots]) => ({ key, slots }))

  const filteredSchedules = schedules.filter(
    s =>
      (!schedTeacherFilter || s.teacherId === schedTeacherFilter) &&
      (!schedStudentFilter || s.studentId === schedStudentFilter) &&
      (!schedDayFilter || s.dayOfWeek === schedDayFilter) &&
      (!schedStatusFilter || s.status === schedStatusFilter),
  )

  const allEnrollmentGroups = Array.from(
    schedules
      .filter(s => (s.status === 'BOOKED' || s.status === 'COMPLETED') && s.studentId)
      .reduce((map, s) => {
        const key = `${s.studentId}::${s.courseId}`
        const list = map.get(key) || []
        list.push(s)
        map.set(key, list)
        return map
      }, new Map<string, AdminScheduleSlot[]>()),
  )
    .map(([key, slots]) => ({ key, slots }))
    .sort((a, b) => {
      const aPending = a.slots.some(s => s.status === 'BOOKED' && s.approvalStatus === 'PENDING') ? 0 : 1
      const bPending = b.slots.some(s => s.status === 'BOOKED' && s.approvalStatus === 'PENDING') ? 0 : 1
      return aPending - bPending
    })

  const pendingLeavesCount = adminLeaveRequests.filter(l => l.status === 'PENDING').length
  const pendingOrdersCount = courseOrders.filter(o => o.status === 'PENDING').length
  const totalAdminAlerts = pendingApprovalGroups.length + pendingOrdersCount + pendingLeavesCount
  const menu: { label: string; icon: IconName; key: AdminView; role?: RoleLabel; badge?: number }[] = [
    { label: 'Tổng quan', icon: 'grid', key: 'overview' },
    ...roles.map((r, i) => ({ label: `Quản lý ${r}`, icon: (['users', 'teacher', 'parents'] as IconName[])[i], key: 'users' as const, role: r })),
    { label: 'Duyệt khóa học', icon: 'check', key: 'approvals', badge: pendingApprovalGroups.length },
    { label: 'Duyệt đơn xin nghỉ', icon: 'bell', key: 'leaves', badge: pendingLeavesCount },
    { label: 'Điểm danh chủ động', icon: 'shield', key: 'attendance' },
    { label: 'Level & Slide', icon: 'file', key: 'levels' },
    { label: 'Khóa học', icon: 'book', key: 'courses' },
    { label: 'Thời gian biểu', icon: 'clock', key: 'schedules' },
  ]
  const pageTitle = view === 'levels'
    ? 'Quản lý Level & Giáo trình Slide'
    : view === 'courses'
      ? 'Quản lý Khóa học'
      : view === 'schedules'
        ? 'Quản lý Thời gian biểu'
        : view === 'overview'
          ? 'Tổng quan hệ thống'
          : `Quản lý ${role}`

  return <div className="min-h-screen bg-[#F3EFE9] text-[#1E293B]">
    <aside className="fixed bottom-3 left-3 top-3 z-20 flex w-[240px] flex-col rounded-3xl border border-[#E8E2D9] bg-white shadow-[0_8px_24px_rgba(28,80,75,0.06)] max-lg:w-[80px]">
      <a href="#" onClick={e => { e.preventDefault(); navigateAdmin('users', role) }} className="flex h-[72px] shrink-0 items-center px-6 max-lg:px-5" aria-label="EduConnect trang chủ"><span className="max-lg:hidden"><EduConnectLogo subtitle="Quản trị viên" /></span><span className="hidden max-lg:inline-flex"><EduConnectLogo compact /></span></a>
      <div className="mx-5 border-t border-[#E8E3DA]" />
      <nav className="flex-1 space-y-1.5 overflow-y-auto px-4 pt-3">
        <button
          type="button"
          title="Tổng quan"
          onClick={() => { navigateAdmin('overview', role); setSelectedApprovalKey(null) }}
          className={`flex h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-[13px] font-semibold transition ${view === 'overview' ? 'bg-[#EAF2FC] text-[#111111]' : 'text-[#64748B] hover:bg-slate-50 hover:text-[#1E293B]'}`}
        >
          <Icon name="grid" size={18} />
          <span className="max-lg:hidden">Tổng quan</span>
          {view === 'overview' && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#111111] max-lg:hidden" />}
        </button>

        <SidebarNavGroup
          icon={<Icon name="users" size={18} />}
          label="Quản lý Người dùng"
          active={view === 'users'}
          defaultOpen
        >
          {roles.map(r => (
            <SidebarSubItem
              key={r}
              label={r}
              active={view === 'users' && role === r}
              onClick={() => { navigateAdmin('users', r); setSelectedApprovalKey(null) }}
            />
          ))}
        </SidebarNavGroup>

        <SidebarNavGroup
          icon={<Icon name="shield" size={18} />}
          label="Vận hành & Duyệt"
          active={view === 'approvals' || view === 'leaves' || view === 'attendance'}
          badge={totalAdminAlerts}
          defaultOpen
        >
          <SidebarSubItem
            label="Duyệt khóa học"
            active={view === 'approvals'}
            badge={pendingApprovalGroups.length + pendingOrdersCount}
            onClick={() => { navigateAdmin('approvals', role); setSelectedApprovalKey(null) }}
          />
          <SidebarSubItem
            label="Duyệt đơn xin nghỉ"
            active={view === 'leaves'}
            badge={pendingLeavesCount}
            onClick={() => { navigateAdmin('leaves', role); setSelectedApprovalKey(null) }}
          />
          <SidebarSubItem
            label="Điểm danh chủ động"
            active={view === 'attendance'}
            onClick={() => { navigateAdmin('attendance', role); setSelectedApprovalKey(null) }}
          />
        </SidebarNavGroup>

        <SidebarNavGroup
          icon={<Icon name="book" size={18} />}
          label="Đào tạo & Lịch"
          active={view === 'levels' || view === 'courses' || view === 'schedules'}
          defaultOpen
        >
          <SidebarSubItem
            label="Level & Slide"
            active={view === 'levels'}
            onClick={() => { navigateAdmin('levels', role); setSelectedApprovalKey(null) }}
          />
          <SidebarSubItem
            label="Khóa học"
            active={view === 'courses'}
            onClick={() => { navigateAdmin('courses', role); setSelectedApprovalKey(null) }}
          />
          <SidebarSubItem
            label="Thời gian biểu"
            active={view === 'schedules'}
            onClick={() => { navigateAdmin('schedules', role); setSelectedApprovalKey(null) }}
          />
        </SidebarNavGroup>
      </nav>
      <div className="mt-auto shrink-0 p-4 pt-2"><div className="mb-2 border-t border-[#E8E3DA]" /><button className="flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-[#EF4444] hover:bg-red-50" onClick={() => onLogout && onLogout()}><Icon name="logout" /><span className="max-lg:hidden">Đăng xuất</span></button></div>
    </aside>
    <div className="ml-[256px] flex h-screen flex-col overflow-hidden max-lg:ml-[96px]">
      <div className="sticky top-0 z-20 bg-[#F3EFE9] px-4 pt-3 max-md:px-3 max-md:pt-2">
        <header className="flex h-[76px] items-center justify-between rounded-2xl border border-[#E8E2D9] bg-white/95 px-7 shadow-[0_8px_24px_rgba(28,80,75,0.05)] backdrop-blur-xl max-md:h-[68px] max-md:px-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <BackButton onClick={goBack} disabled={!canGoBack} />
            <div className="min-w-0">
              <h1 className="truncate text-[19px] font-bold tracking-tight text-[#1E293B]">{view === 'leaves' ? 'Duyệt & Quản lý đơn xin nghỉ' : view === 'attendance' ? 'Điểm danh chủ động' : view === 'approvals' ? 'Duyệt khóa học học viên' : view === 'levels' ? 'Quản lý Level & Giáo trình Slide' : view === 'courses' ? 'Quản lý Khóa học' : view === 'schedules' ? 'Quản lý Thời gian biểu' : view === 'overview' ? 'Tổng quan hệ thống' : `Quản lý ${role}`}</h1>
              <div className="flex items-center gap-1.5 truncate text-[12px] text-[#64748B]">
                <span>Dashboard</span>
                <span>&rsaquo;</span>
                <span className="truncate font-medium text-[#111111]">{view === 'leaves' ? 'Duyệt đơn xin nghỉ' : view === 'attendance' ? 'Điểm danh chủ động' : view === 'approvals' ? 'Duyệt khóa học' : view === 'levels' ? 'Level & Slide' : view === 'courses' ? 'Danh sách Khóa học' : view === 'schedules' ? 'Thời gian biểu' : view === 'overview' ? 'Tổng quan' : `Quản lý ${role}`}</span>
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3 sm:gap-4">
            {loadError && <span className="hidden items-center gap-2 rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-[11.5px] font-medium text-red-700 sm:inline-flex"><span className="size-2 rounded-full bg-red-500" />Mất kết nối máy chủ</span>}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifications(!notifications)}
                aria-label={`Thông báo, ${totalAdminAlerts} thông báo`}
                aria-expanded={notifications}
                className="relative flex size-10 items-center justify-center rounded-xl text-[#64748B] transition hover:bg-[#F2F8F7] hover:text-[#111111]"
              >
                <Icon name="bell" size={21} />
                <span className={`absolute right-0 top-0 rounded-full border-2 border-white px-1 text-[12px] leading-4 text-white ${totalAdminAlerts > 0 ? 'bg-rose-600' : 'bg-[#036F65]'}`}>
                  {totalAdminAlerts}
                </span>
              </button>
              {notifications && (
                <div className="absolute right-0 top-12 z-30 w-72 rounded-xl border border-[#E2E8E7] bg-white p-4 shadow-lg">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-[#111111]">Thông báo chờ duyệt</p>
                    <span className="rounded-full bg-[#EAF2FC] px-2 py-0.5 text-xs font-bold text-[#036F65]">{totalAdminAlerts}</span>
                  </div>
                  {totalAdminAlerts === 0 ? (
                    <p className="mt-4 text-sm text-[#64748B]">Chưa có thông báo mới</p>
                  ) : (
                    <div className="mt-3 space-y-2">
                      {pendingLeavesCount > 0 && (
                        <button
                          type="button"
                          onClick={() => { setNotifications(false); navigateAdmin('leaves', role); setSelectedApprovalKey(null) }}
                          className="flex w-full items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-left text-xs font-semibold text-amber-900 hover:bg-amber-100"
                        >
                          <span>Đơn xin nghỉ chờ duyệt</span>
                          <span className="rounded-full bg-amber-600 px-2 py-0.5 text-white">{pendingLeavesCount}</span>
                        </button>
                      )}
                      {pendingOrdersCount > 0 && (
                        <button
                          type="button"
                          onClick={() => { setNotifications(false); navigateAdmin('approvals', role); setSelectedApprovalKey(null) }}
                          className="flex w-full items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-left text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                        >
                          <span>Đơn mua khóa học mới</span>
                          <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-white">{pendingOrdersCount}</span>
                        </button>
                      )}
                      {pendingApprovalGroups.length > 0 && (
                        <button
                          type="button"
                          onClick={() => { setNotifications(false); navigateAdmin('approvals', role); setSelectedApprovalKey(null) }}
                          className="flex w-full items-center justify-between rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-left text-xs font-semibold text-sky-900 hover:bg-sky-100"
                        >
                          <span>Đăng ký lịch học chờ duyệt</span>
                          <span className="rounded-full bg-sky-600 px-2 py-0.5 text-white">{pendingApprovalGroups.length}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="h-8 border-l border-[#E8E3DA]" />
            <div className="flex items-center gap-3"><div className="flex size-10 items-center justify-center rounded-full border border-[#CFE3E0] bg-[#EAF2FC] text-sm font-bold text-[#111111]">{(currentUser?.fullName || 'A').charAt(0).toUpperCase()}</div><div className="max-sm:hidden"><p className="text-sm font-semibold">{currentUser?.fullName || 'Admin EduConnect'}</p><p className="mt-0.5 text-[12px] text-[#64748B]">{currentUser?.email || 'Quản trị viên'}</p></div></div>
          </div>
        </header>
      </div>
      <main className="mx-auto min-h-0 w-full max-w-[1600px] flex-1 overflow-hidden px-4 pb-4 pt-3">
        <div className="flex h-full flex-col overflow-hidden rounded-3xl border border-[#E8E2D9] bg-white p-6 shadow-[0_8px_24px_rgba(28,80,75,0.04)]">
          {loadError && (
            <div className="mb-5 flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-5 py-3.5 text-sm text-red-700">
              <span>Không tải được dữ liệu từ Backend ({loadError}). Hãy chắc chắn Backend đang chạy ở cổng 8080.</span>
              <button type="button" onClick={() => void loadAdminData()} className="rounded-lg border border-red-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100">Thử tải lại</button>
            </div>
          )}
          {(view === 'attendance' || view === 'leaves') ? (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              {(() => {
                const bookedWithStudents = schedules.filter(
                  s => (s.status === 'BOOKED' || s.status === 'COMPLETED') && s.studentId && s.approvalStatus !== 'PENDING',
                )
                const groupedMap = new Map<string, { primary: AdminScheduleSlot; slots: AdminScheduleSlot[] }>()
                for (const s of bookedWithStudents) {
                  const key = `${s.studentId}-${s.courseId}`
                  const existing = groupedMap.get(key)
                  if (existing) {
                    existing.slots.push(s)
                  } else {
                    groupedMap.set(key, { primary: s, slots: [s] })
                  }
                }
                const groupedAll = Array.from(groupedMap.values())
                const leaveRows = groupedAll.filter(g => g.slots.some(s => s.leaveRequested))
                const tabRows =
                  attendanceTab === 'leave'
                    ? leaveRows
                    : attendanceTab === 'first'
                      ? groupedAll.slice(0, Math.min(groupedAll.length, 5))
                      : groupedAll
                const rows = tabRows.filter(g => {
                  const s = g.primary
                  const code = formatClassCode(s.courseId, s.classCode).toLowerCase()
                  const q = attendanceSearch.toLowerCase().trim()
                  if (!q) return true
                  return (
                    (s.studentName || '').toLowerCase().includes(q) ||
                    code.includes(q) ||
                    s.courseTitle.toLowerCase().includes(q) ||
                    s.teacherName.toLowerCase().includes(q)
                  )
                })

                return (
                  <div className="flex min-h-0 flex-1 flex-col space-y-4 overflow-hidden">
                    <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8E3DA] bg-white p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setAttendanceTab('first')}
                          className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${attendanceTab === 'first' ? 'bg-[#1E293B] text-white' : 'bg-[#F3EFE9] text-[#475569] hover:bg-slate-200'
                            }`}
                        >
                          BUỔI HỌC ĐẦU ({Math.min(groupedAll.length, 5)})
                        </button>
                        <button
                          type="button"
                          onClick={() => setAttendanceTab('active')}
                          className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${attendanceTab === 'active' ? 'bg-[#1E293B] text-white' : 'bg-[#F3EFE9] text-[#475569] hover:bg-slate-200'
                            }`}
                        >
                          ĐANG HỌC CHỦ ĐỘNG ({groupedAll.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setAttendanceTab('leave')}
                          className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${attendanceTab === 'leave' ? 'bg-[#1E293B] text-white' : 'bg-[#F3EFE9] text-[#475569] hover:bg-slate-200'
                            }`}
                        >
                          XIN NGHỈ ({adminLeaveRequests.length})
                        </button>
                      </div>
                      <label className="relative block min-w-[260px]">
                        <Icon name="search" size={16} className="absolute left-3 top-2.5 text-[#94A3B8]" />
                        <input
                          value={attendanceSearch}
                          onChange={e => setAttendanceSearch(e.target.value)}
                          placeholder="Tìm kiếm theo Học viên, Classcode..."
                          className="h-9 w-full rounded-lg border border-[#D7E0EA] bg-white pl-9 pr-3 text-xs outline-none focus:border-[#111111]"
                        />
                      </label>
                    </div>

                    {view === 'leaves' || attendanceTab === 'leave' ? (
                      <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-[#E8E3DA] bg-white">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E3DA] bg-[#FAFDFC] px-5 py-3.5">
                          <div className="flex items-center gap-2">
                            <h2 className="text-sm font-bold text-[#111111]">Duyệt &amp; Quản lý đơn xin nghỉ học viên</h2>
                            <span className="rounded-full bg-[#FDF3E7] px-2.5 py-0.5 text-[11px] font-bold text-[#8A4B08]">
                              {adminLeaveRequests.filter(l => l.status === 'PENDING').length} chờ duyệt
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {([
                              ['ALL', 'Tất cả'],
                              ['PENDING', 'Chờ duyệt'],
                              ['APPROVED', 'Đã duyệt'],
                              ['REJECTED', 'Từ chối'],
                            ] as const).map(([key, label]) => (
                              <button
                                key={key}
                                type="button"
                                onClick={() => setLeaveStatusFilter(key)}
                                className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${leaveStatusFilter === key ? 'bg-[#036F65] text-white' : 'bg-[#F3EFE9] text-slate-600 hover:bg-[#EAF2FC]'
                                  }`}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="min-h-0 flex-1 overflow-auto">
                          <table className="w-full min-w-[880px] border-collapse text-left text-xs">
                            <thead className="sticky top-0 z-10 bg-[#0F172A] text-white">
                              <tr>
                                <th className="px-4 py-3 font-semibold">Học viên</th>
                                <th className="px-4 py-3 font-semibold">Khóa học</th>
                                <th className="px-4 py-3 font-semibold">Buổi học xin nghỉ</th>
                                <th className="px-4 py-3 font-semibold">Lý do</th>
                                <th className="px-4 py-3 font-semibold">Trạng thái</th>
                                <th className="px-4 py-3 text-right font-semibold">Quản lý / Duyệt</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E8E3DA]">
                              {adminLeaveRequests
                                .filter(lr => leaveStatusFilter === 'ALL' || lr.status === leaveStatusFilter)
                                .filter(lr => {
                                  const q = attendanceSearch.trim().toLowerCase()
                                  if (!q) return true
                                  return lr.studentName.toLowerCase().includes(q) || lr.courseTitle.toLowerCase().includes(q) || lr.reason.toLowerCase().includes(q)
                                })
                                .map(lr => {
                                  const statusLabel = lr.status === 'APPROVED' ? 'Đã duyệt' : lr.status === 'REJECTED' ? 'Đã từ chối' : 'Chờ duyệt'
                                  const statusCls = lr.status === 'APPROVED'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : lr.status === 'REJECTED'
                                      ? 'bg-rose-50 text-rose-700'
                                      : 'bg-[#FDF3E7] text-[#8A4B08]'
                                  return (
                                    <tr key={lr.id} className="hover:bg-slate-50/80">
                                      <td className="px-4 py-3.5 font-bold text-[#1E293B]">{lr.studentName}</td>
                                      <td className="px-4 py-3.5">
                                        <span className="inline-flex rounded-full bg-[#EAF2FC] px-2.5 py-0.5 text-[11px] font-bold text-[#111111]">
                                          {lr.courseTitle}
                                        </span>
                                      </td>
                                      <td className="px-4 py-3.5">
                                        <span className="inline-flex rounded-full bg-[#FDF3E7] px-2.5 py-0.5 text-[11px] font-bold text-[#8A4B08]">
                                          {lr.sessionDate} · {lr.startTime.slice(0, 5)} – {lr.endTime.slice(0, 5)}
                                        </span>
                                      </td>
                                      <td className="max-w-[260px] px-4 py-3.5 text-slate-600">{lr.reason}</td>
                                      <td className="px-4 py-3.5">
                                        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusCls}`}>
                                          {statusLabel}
                                        </span>
                                      </td>
                                      <td className="px-4 py-3.5 text-right">
                                        {lr.status === 'PENDING' ? (
                                          <div className="inline-flex items-center gap-2">
                                            <button
                                              type="button"
                                              disabled={leaveBusyId === lr.id}
                                              onClick={async () => {
                                                setLeaveBusyId(lr.id)
                                                try {
                                                  const updated = await apiRequest<typeof lr>(`/admin/leave-requests/${lr.id}/review`, {
                                                    method: 'PATCH',
                                                    body: JSON.stringify({ approved: true }),
                                                  })
                                                  setAdminLeaveRequests(prev => prev.map(item => (item.id === lr.id ? updated : item)))
                                                  setNotice(`Đã duyệt đơn xin nghỉ của ${lr.studentName}.`)
                                                } catch (err) {
                                                  setNotice(err instanceof Error ? err.message : 'Không duyệt được đơn xin nghỉ.')
                                                } finally {
                                                  setLeaveBusyId(null)
                                                }
                                              }}
                                              className="rounded-full bg-[#036F65] px-3.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#111111] disabled:opacity-50"
                                            >
                                              Duyệt đơn
                                            </button>
                                            <button
                                              type="button"
                                              disabled={leaveBusyId === lr.id}
                                              onClick={async () => {
                                                setLeaveBusyId(lr.id)
                                                try {
                                                  const updated = await apiRequest<typeof lr>(`/admin/leave-requests/${lr.id}/review`, {
                                                    method: 'PATCH',
                                                    body: JSON.stringify({ approved: false }),
                                                  })
                                                  setAdminLeaveRequests(prev => prev.map(item => (item.id === lr.id ? updated : item)))
                                                  setNotice(`Đã từ chối đơn xin nghỉ của ${lr.studentName}.`)
                                                } catch (err) {
                                                  setNotice(err instanceof Error ? err.message : 'Không từ chối được đơn xin nghỉ.')
                                                } finally {
                                                  setLeaveBusyId(null)
                                                }
                                              }}
                                              className="rounded-full border border-rose-200 bg-white px-3.5 py-1.5 text-[11px] font-bold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                                            >
                                              Từ chối
                                            </button>
                                          </div>
                                        ) : (
                                          <span className="text-[11px] text-slate-400">
                                            {lr.reviewedAt ? new Date(lr.reviewedAt).toLocaleDateString('vi-VN') : 'Đã xử lý'}
                                          </span>
                                        )}
                                      </td>
                                    </tr>
                                  )
                                })}
                              {adminLeaveRequests.filter(lr => leaveStatusFilter === 'ALL' || lr.status === leaveStatusFilter).length === 0 && (
                                <tr>
                                  <td colSpan={6} className="px-6 py-10 text-center text-sm text-[#64748B]">
                                    Chưa có đơn xin nghỉ nào phù hợp.
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </section>
                    ) : (
                      <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-[#E8E3DA] bg-white">
                        <div className="min-h-0 flex-1 overflow-auto">
                          <table className="w-full min-w-[980px] border-collapse text-left text-xs">
                            <thead className="sticky top-0 z-10 bg-[#0F172A] text-white">
                              <tr>
                                <th className="px-4 py-3 font-semibold">Học viên</th>
                                <th className="px-4 py-3 font-semibold">Classcode</th>
                                <th className="px-4 py-3 font-semibold">Thời gian</th>
                                <th className="px-4 py-3 font-semibold">Giáo viên</th>
                                <th className="px-4 py-3 font-semibold">Môn học</th>
                                <th className="px-3 py-3 text-center font-semibold">Sĩ số</th>
                                <th className="px-3 py-3 text-center font-semibold">Nghỉ ĐX</th>
                                <th className="px-3 py-3 text-center font-semibold">Khác</th>
                                <th className="px-4 py-3 text-center font-semibold">Hành động</th>
                              </tr>
                            </thead>
                            <tbody>
                              {rows.length === 0 ? (
                                <tr>
                                  <td colSpan={9} className="px-6 py-10 text-center text-sm text-[#64748B]">
                                    Chưa có dữ liệu điểm danh học viên nào.
                                  </td>
                                </tr>
                              ) : (
                                rows.map(g => {
                                  const s = g.primary
                                  const student = users.find(u => u.id === s.studentId)
                                  const sid = (s.studentId || '').slice(0, 6).toUpperCase()
                                  const code = formatClassCode(s.courseId, s.classCode)
                                  const otherChecked = otherIssueIds.includes(s.id)
                                  const hasLeave = g.slots.some(sl => sl.leaveRequested)
                                  const leaveReason = g.slots.find(sl => sl.leaveReason)?.leaveReason || ''
                                  return (
                                    <tr key={`${s.studentId}-${s.courseId}`} className="border-b border-[#E8E3DA] hover:bg-slate-50/80">
                                      <td className="px-4 py-3">
                                        <p className="font-bold text-[#1E293B]">{s.studentName}</p>
                                        <p className="text-[11px] text-[#64748B]">SID: {sid}</p>
                                        {student?.phone && <p className="text-[11px] text-[#64748B]">SĐT: {student.phone}</p>}
                                      </td>
                                      <td className="px-4 py-3">
                                        <span className="inline-flex rounded-full bg-[#EAF2FC] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#111111]">{code}</span>
                                      </td>
                                      <td className="px-4 py-3">
                                        <div className="space-y-1">
                                          {g.slots.map(sl => (
                                            <div key={sl.id}>
                                              <span className="inline-flex rounded-full bg-[#FDF3E7] px-2.5 py-0.5 text-[11px] font-bold text-[#8A4B08]">
                                                {sl.dayOfWeek} · {sl.startTime.slice(0, 5)} – {sl.endTime.slice(0, 5)}
                                              </span>
                                            </div>
                                          ))}
                                        </div>
                                      </td>
                                      <td className="px-4 py-3 font-medium text-[#1E293B]">{s.teacherName}</td>
                                      <td className="px-4 py-3">{s.courseTitle}</td>
                                      <td className="px-3 py-3 text-center font-semibold">1/1</td>
                                      <td className="px-3 py-3 text-center">
                                        <div className="flex flex-col items-center">
                                          <input
                                            type="checkbox"
                                            aria-label={`Nghỉ đột xuất / Xin nghỉ ${s.studentName}`}
                                            checked={hasLeave}
                                            readOnly
                                            title={leaveReason || 'Học viên xin nghỉ sẽ tự động tích'}
                                            className="h-4 w-4 accent-amber-600"
                                          />
                                          {hasLeave && (
                                            <span className="mt-1 max-w-[160px] rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800" title={leaveReason}>
                                              {leaveReason || 'Đã xin nghỉ'}
                                            </span>
                                          )}
                                        </div>
                                      </td>
                                      <td className="px-3 py-3 text-center">
                                        <input
                                          type="checkbox"
                                          aria-label={`Khác ${s.studentName}`}
                                          checked={otherChecked}
                                          onChange={() =>
                                            setOtherIssueIds(prev =>
                                              prev.includes(s.id) ? prev.filter(id => id !== s.id) : [...prev, s.id],
                                            )
                                          }
                                          className="h-4 w-4 accent-[#111111]"
                                        />
                                      </td>
                                      <td className="px-4 py-3 text-center">
                                        <div className="flex flex-col items-stretch gap-1">
                                          {g.slots.map(slot => (
                                            <button
                                              key={slot.id}
                                              type="button"
                                              disabled={slot.status !== 'BOOKED'}
                                              title="Tạo nhắc lịch cho buổi học sắp tới hôm nay"
                                              onClick={() => handleSendManualReminder(slot)}
                                              className="whitespace-nowrap rounded-lg bg-[#036F65] px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#025A52] disabled:cursor-default disabled:bg-[#EAF2FC] disabled:text-[#111111]"
                                            >
                                              {slot.status === 'COMPLETED' ? 'Đã hoàn thành' : 'Nhắc lịch'} · {slot.dayOfWeek} {slot.startTime}
                                            </button>
                                          ))}
                                        </div>
                                      </td>
                                    </tr>
                                  )
                                })
                              )}
                            </tbody>
                          </table>
                        </div>
                      </section>
                    )}
                  </div>
                )
              })()}
            </div>
          ) : view === 'approvals' ? (
            <div className="min-h-0 flex-1 overflow-y-auto pr-1">
              {(() => {
                const activeApproval = allEnrollmentGroups.find(g => g.key === selectedApprovalKey)
                if (activeApproval) {
                  const first = activeApproval.slots[0]
                  const student = users.find(u => u.id === first.studentId)
                  const course = courses.find(c => c.id === first.courseId)
                  const level = levels.find(l => l.id === course?.levelId || l.name === course?.levelName)
                  const fee = first.paymentAmount || getCourseFee(first.courseTitle)
                  const isPending = activeApproval.slots.some(s => s.status === 'BOOKED' && s.approvalStatus === 'PENDING')
                  const isCompleted = activeApproval.slots.every(s => s.status === 'COMPLETED')
                  const roadmapLessons = expandCourseLessons(
                    { id: first.courseId, title: first.courseTitle, teacherName: first.teacherName },
                    [] as ExpandableLesson[],
                  )

                  return (
                    <div className="space-y-6">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => setSelectedApprovalKey(null)}
                          className={secondary}
                        >
                          &larr; Quay lại danh sách duyệt khóa học
                        </button>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${isPending
                            ? 'bg-amber-50 text-amber-700'
                            : isCompleted
                              ? 'bg-violet-50 text-violet-700'
                              : 'bg-emerald-50 text-emerald-700'
                            }`}
                        >
                          {isPending ? 'Chờ Admin duyệt' : isCompleted ? 'Đã hoàn thành (Pass)' : 'Đã duyệt khóa học'}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                        {/* Thông tin học viên */}
                        <div className="rounded-xl border border-[#E8E3DA] bg-white p-5">
                          <p className="text-xs font-bold uppercase tracking-wider text-[#111111]">1. Thông tin học viên</p>
                          <h3 className="mt-2 text-lg font-bold text-[#1E293B]">{student?.fullName || first.studentName}</h3>
                          <div className="mt-3 space-y-1.5 text-sm text-[#475569]">
                            <p>Email: <strong className="text-[#1E293B]">{student?.email || '--'}</strong></p>
                            <p>Số điện thoại: <strong className="text-[#1E293B]">{student?.phone || '--'}</strong></p>
                            <p>Phụ huynh liên kết: <strong className="text-[#1E293B]">{student?.linkedNames.join(', ') || 'Chưa liên kết'}</strong></p>
                          </div>
                        </div>

                        {/* Thông tin khóa học & lịch */}
                        <div className="rounded-xl border border-[#E8E3DA] bg-white p-5">
                          <p className="text-xs font-bold uppercase tracking-wider text-[#111111]">2. Thông tin khóa học</p>
                          <h3 className="mt-2 text-lg font-bold text-[#1E293B]">{first.courseTitle}</h3>
                          <div className="mt-3 space-y-1.5 text-sm text-[#475569]">
                            <p>Giáo viên: <strong className="text-[#1E293B]">{first.teacherName}</strong></p>
                            <p>Tổng số buổi: <strong className="text-[#1E293B]">{course?.totalSessions ?? 36} buổi (1:1)</strong></p>
                            <p>
                              Lịch học cố định:{' '}
                              <strong className="text-[#1E293B]">
                                {activeApproval.slots.map(s => `${s.dayOfWeek} (${s.startTime} - ${s.endTime})`).join(' & ')}
                              </strong>
                            </p>
                          </div>
                        </div>

                        {/* Số tiền & Thanh toán Stripe */}
                        <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-5">
                          <p className="text-xs font-bold uppercase tracking-wider text-[#635BFF]">3. Thanh toán qua Stripe</p>
                          <p className="mt-2 text-2xl font-bold text-[#635BFF]">{formatVnd(fee)}</p>
                          <div className="mt-3 space-y-1.5 text-sm text-[#475569]">
                            <p>
                              Mã giao dịch:{' '}
                              <strong className="font-mono text-[#1E293B]">{first.paymentRef || 'STRIPE'}</strong>
                            </p>
                            <p>
                              Trạng thái:{' '}
                              <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                                Đã thanh toán Stripe
                              </span>
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Lộ trình khóa học */}
                      <div className="rounded-xl border border-[#E8E3DA] bg-white p-6">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E3DA] pb-4">
                          <div>
                            <p className="text-xs font-bold uppercase tracking-wider text-[#111111]">4. Lộ trình đào tạo</p>
                            <h3 className="mt-1 text-base font-bold text-[#1E293B]">
                              Level: {course?.levelName || level?.name || 'EduConnect Standard'}
                            </h3>
                            {level?.targetRange && (
                              <p className="mt-0.5 text-xs text-[#64748B]">{level.targetRange}</p>
                            )}
                          </div>
                          <span className="rounded-full bg-[#EAF2FC] px-3 py-1 text-xs font-semibold text-[#111111]">
                            {roadmapLessons.length} bài học chuẩn
                          </span>
                        </div>
                        <div className="mt-4 grid grid-cols-1 gap-2.5 md:grid-cols-2">
                          {roadmapLessons.map((l, idx) => (
                            <div key={l.id} className="rounded-lg border border-[#E8E3DA] bg-[#F8F6F2] px-3.5 py-2.5 text-xs">
                              <span className="font-semibold text-[#111111]">{idx + 1}. {l.unitTitle}</span>
                              <p className="mt-0.5 font-medium text-[#1E293B]">{l.title}</p>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Nút hành động duyệt */}
                      {isPending && (
                        <div className="flex flex-wrap items-center justify-end gap-3 rounded-xl border border-[#E8E3DA] bg-white p-5">
                          <button
                            type="button"
                            onClick={async () => {
                              await handleRejectGroup(activeApproval.slots)
                              setSelectedApprovalKey(null)
                            }}
                            className="rounded-lg border border-red-200 bg-white px-5 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                          >
                            Từ chối yêu cầu
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await handleApproveGroup(activeApproval.slots)
                              setSelectedApprovalKey(null)
                            }}
                            className={primary}
                          >
                            <Icon name="check" size={18} /> Duyệt khóa học
                          </button>
                        </div>
                      )}
                    </div>
                  )
                }

                return (
                  <div className="space-y-6">
                    <section className="overflow-hidden rounded-xl border border-[#E8E3DA] bg-white">
                      <div className="flex items-center justify-between border-b border-[#E8E3DA] px-6 py-4">
                        <div className="flex items-center gap-3">
                          <h2 className="text-base font-semibold">Đơn mua khóa học từ khách mới (Chờ cấp tài khoản)</h2>
                          <span className="rounded-md bg-[#EAF2FC] px-2.5 py-0.5 text-xs font-semibold text-[#111111]">
                            {courseOrders.filter(o => o.status === 'PENDING').length} chờ duyệt
                          </span>
                        </div>
                      </div>
                      {courseOrders.length === 0 ? (
                        <div className="p-8 text-center text-sm text-[#64748B]">
                          Chưa có đơn mua khóa học nào từ khách ngoài trang chủ.
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[880px] border-collapse text-left text-sm">
                            <thead className="border-b border-[#E8E3DA] bg-[#F8F6F2] text-xs text-[#64748B]">
                              <tr>
                                <th className="px-6 py-3.5 font-medium">Khách hàng</th>
                                <th className="px-4 py-3.5 font-medium">Khóa học</th>
                                <th className="px-4 py-3.5 font-medium">Học phí</th>
                                <th className="px-4 py-3.5 font-medium">Tài khoản cấp cho học viên</th>
                                <th className="px-4 py-3.5 font-medium">Trạng thái</th>
                                <th className="px-4 py-3.5 font-medium">Thao tác</th>
                              </tr>
                            </thead>
                            <tbody>
                              {courseOrders.map(order => (
                                <tr key={order.id} className="border-b border-[#E8E3DA] hover:bg-slate-50/70">
                                  <td className="px-6 py-4">
                                    <p className="font-semibold text-[#1E293B]">{order.fullName}</p>
                                    <p className="text-xs text-[#64748B]">{order.email} {order.phone ? `· ${order.phone}` : ''}</p>
                                    {order.note && <p className="mt-1 text-xs text-[#475569]">Ghi chú: {order.note}</p>}
                                  </td>
                                  <td className="px-4 py-4 font-medium text-[#1E293B]">{order.courseTitle}</td>
                                  <td className="px-4 py-4">
                                    <p className="font-bold text-[#111111]">{formatVnd(order.amount)}</p>
                                    {order.paymentRef && <p className="font-mono text-[11px] text-[#64748B]">{order.paymentRef}</p>}
                                  </td>
                                  <td className="px-4 py-4 text-xs">
                                    {order.status === 'APPROVED' ? (
                                      <div className="rounded-lg bg-[#EAF2FC]/70 px-3 py-2 text-[#1E293B]">
                                        <p>Email: <strong>{order.provisionedEmail}</strong></p>
                                        <p className="mt-0.5">Mật khẩu: <strong className="font-mono text-[#111111]">{order.provisionedPassword}</strong></p>
                                      </div>
                                    ) : (
                                      <span className="text-[#94A3B8]">Chưa cấp</span>
                                    )}
                                  </td>
                                  <td className="px-4 py-4">
                                    <span
                                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${order.status === 'PENDING'
                                        ? 'bg-amber-50 text-amber-700'
                                        : order.status === 'APPROVED'
                                          ? 'bg-emerald-50 text-emerald-700'
                                          : 'bg-red-50 text-red-600'
                                        }`}
                                    >
                                      {order.status === 'PENDING' ? 'Chờ duyệt' : order.status === 'APPROVED' ? 'Đã cấp tài khoản' : 'Đã từ chối'}
                                    </span>
                                  </td>
                                  <td className="px-4 py-4">
                                    {order.status === 'PENDING' ? (
                                      <div className="flex items-center gap-2">
                                        <button
                                          type="button"
                                          disabled={orderBusyId === order.id}
                                          onClick={() => handleApproveCourseOrder(order.id)}
                                          className="rounded-lg bg-[#036F65] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#025A52] disabled:opacity-50"
                                        >
                                          Duyệt &amp; Cấp tài khoản
                                        </button>
                                        <button
                                          type="button"
                                          disabled={orderBusyId === order.id}
                                          onClick={() => handleRejectCourseOrder(order.id)}
                                          className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                                        >
                                          Từ chối
                                        </button>
                                      </div>
                                    ) : order.status === 'APPROVED' ? (
                                      <button
                                        type="button"
                                        disabled={orderBusyId === order.id}
                                        onClick={() => handleResendOrderEmail(order.id)}
                                        className="rounded-lg border border-[#111111] px-3 py-1.5 text-xs font-semibold text-[#111111] transition hover:bg-[#EAF2FC] disabled:opacity-50"
                                      >
                                        {orderBusyId === order.id ? 'Đang gửi...' : 'Gửi lại email'}
                                      </button>
                                    ) : (
                                      <span className="text-xs text-[#94A3B8]">Đã từ chối</span>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </section>

                    <section className="overflow-hidden rounded-xl border border-[#E8E3DA] bg-white">
                      <div className="flex items-center justify-between border-b border-[#E8E3DA] px-6 py-4">
                        <div className="flex items-center gap-3">
                          <h2 className="text-base font-semibold">Danh sách đăng ký khóa học cần duyệt</h2>
                          <span className="rounded-md bg-[#EAF2FC] px-2.5 py-0.5 text-xs font-semibold text-[#111111]">
                            {allEnrollmentGroups.length}
                          </span>
                        </div>
                      </div>
                      {allEnrollmentGroups.length === 0 ? (
                        <div className="p-10 text-center text-sm text-[#64748B]">
                          Chưa có học viên nào đăng ký khóa học.
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                            <thead className="border-b border-[#E8E3DA] bg-[#F8F6F2] text-xs text-[#64748B]">
                              <tr>
                                <th className="px-6 py-3.5 font-medium">Học viên</th>
                                <th className="px-4 py-3.5 font-medium">Khóa học</th>
                                <th className="px-4 py-3.5 font-medium">Lịch học</th>
                                <th className="px-4 py-3.5 font-medium">Số tiền (Stripe)</th>
                                <th className="px-4 py-3.5 font-medium">Trạng thái</th>
                                <th className="px-4 py-3.5 font-medium">Thao tác</th>
                              </tr>
                            </thead>
                            <tbody>
                              {allEnrollmentGroups.map(({ key, slots }) => {
                                const first = slots[0]
                                const isPending = slots.some(s => s.status === 'BOOKED' && s.approvalStatus === 'PENDING')
                                const isCompleted = slots.every(s => s.status === 'COMPLETED')
                                const fee = first.paymentAmount || getCourseFee(first.courseTitle)
                                return (
                                  <tr key={key} className="border-b border-[#E8E3DA] hover:bg-slate-50/70">
                                    <td className="px-6 py-4 font-semibold text-[#1E293B]">{first.studentName}</td>
                                    <td className="px-4 py-4">
                                      <p className="font-medium text-[#1E293B]">{first.courseTitle}</p>
                                      <p className="text-xs text-[#64748B]">GV: {first.teacherName}</p>
                                    </td>
                                    <td className="px-4 py-4 text-xs text-[#475569]">
                                      {slots.map(s => `${s.dayOfWeek} (${s.startTime})`).join(', ')}
                                    </td>
                                    <td className="px-4 py-4">
                                      <p className="font-bold text-[#A50064]">{formatVnd(fee)}</p>
                                      {first.paymentRef && (
                                        <p className="font-mono text-[11px] text-[#64748B]">{first.paymentRef}</p>
                                      )}
                                    </td>
                                    <td className="px-4 py-4">
                                      <span
                                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${isPending
                                          ? 'bg-amber-50 text-amber-700'
                                          : isCompleted
                                            ? 'bg-violet-50 text-violet-700'
                                            : 'bg-emerald-50 text-emerald-700'
                                          }`}
                                      >
                                        {isPending ? 'Chờ duyệt' : isCompleted ? 'Đã Pass' : 'Đã duyệt'}
                                      </span>
                                    </td>
                                    <td className="px-4 py-4">
                                      <button
                                        type="button"
                                        onClick={() => setSelectedApprovalKey(key)}
                                        className="rounded-lg bg-[#036F65] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#025A52]"
                                      >
                                        {isPending ? 'Xem & Duyệt' : 'Xem chi tiết'}
                                      </button>
                                    </td>
                                  </tr>
                                )
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </section>
                  </div>
                )
              })()}
            </div>
          ) : view === 'levels' ? (
            <div className="min-h-0 flex-1 overflow-y-auto pr-1">
              <LevelCurriculumPanel levels={levels} onLevelsChange={setLevels} onNotice={setNotice} />
            </div>
          ) : view === 'schedules' ? <div className="min-h-0 flex-1 space-y-6 overflow-y-auto pr-1">
            <div className="grid grid-cols-3 gap-5 max-md:grid-cols-1">
              <div className="flex items-center justify-between rounded-xl border border-[#E8E3DA] bg-white p-5">
                <div><p className="text-sm text-[#64748B]">Tổng số khung giờ</p><p className="mt-2 text-[30px] font-semibold leading-tight">{schedules.length}<span className="ml-2 text-[12px] font-normal text-[#64748B]">buổi</span></p></div>
                <span className="flex size-12 items-center justify-center rounded-xl bg-[#EAF2FC] text-[#111111]"><Icon name="clock" size={24} /></span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-[#E8E3DA] bg-white p-5">
                <div><p className="text-sm text-[#64748B]">Đang mở / Đã đặt</p><p className="mt-2 text-[30px] font-semibold leading-tight text-emerald-700">{schedules.filter(s => s.status === 'BOOKED').length}<span className="ml-2 text-[12px] font-normal text-[#64748B]">đã đặt · {schedules.filter(s => s.status === 'AVAILABLE').length} trống</span></p></div>
                <span className="flex size-12 items-center justify-center rounded-xl bg-[#EAF6F1] text-[#288260]"><Icon name="check" size={24} /></span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-[#E8E3DA] bg-white p-5">
                <div><p className="text-sm text-[#64748B]">Hoàn thành / Đã hủy</p><p className="mt-2 text-[30px] font-semibold leading-tight">{schedules.filter(s => s.status === 'COMPLETED').length}<span className="ml-2 text-[12px] font-normal text-[#64748B]">xong · {schedules.filter(s => s.status === 'CANCELLED').length} hủy</span></p></div>
                <span className="flex size-12 items-center justify-center rounded-xl bg-[#F1EDFC] text-[#7955B4]"><Icon name="book" size={24} /></span>
              </div>
            </div>

            {pendingApprovalGroups.length > 0 && (
              <section className="overflow-hidden rounded-xl border border-amber-200 bg-amber-50/70">
                <div className="flex items-center justify-between border-b border-amber-200 bg-amber-100/60 px-6 py-3.5">
                  <div className="flex items-center gap-2.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                    <h2 className="text-sm font-bold text-amber-900">
                      Yêu cầu đăng ký lịch chờ Admin duyệt ({pendingApprovalGroups.length})
                    </h2>
                  </div>
                  <span className="text-xs text-amber-800">
                    Duyệt để lịch hiển thị lên thời khóa biểu chính thức của học viên
                  </span>
                </div>
                <div className="divide-y divide-amber-200/70 p-4">
                  {pendingApprovalGroups.map(({ key, slots }) => {
                    const first = slots[0]
                    return (
                      <div key={key} className="flex flex-wrap items-center justify-between gap-4 py-3 first:pt-1 last:pb-1">
                        <div>
                          <p className="text-sm font-bold text-[#1E293B]">
                            {first.studentName} <span className="font-normal text-[#64748B]">đăng ký</span> {first.courseTitle}
                          </p>
                          <p className="mt-1 text-xs text-[#475569]">
                            GV: {first.teacherName} · Lịch học:{' '}
                            <strong>{slots.map(sl => `${sl.dayOfWeek} (${sl.startTime} - ${sl.endTime})`).join(' & ')}</strong>
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedApprovalKey(key)
                              navigateAdmin('approvals', role)
                            }}
                            className="rounded-lg border border-[#111111] bg-white px-3.5 py-2 text-xs font-semibold text-[#111111] transition hover:bg-[#EAF2FC]"
                          >
                            Xem chi tiết
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRejectGroup(slots)}
                            className="rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                          >
                            Từ chối
                          </button>
                          <button
                            type="button"
                            onClick={() => handleApproveGroup(slots)}
                            className="rounded-lg bg-[#036F65] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#025A52]"
                          >
                            Duyệt lịch
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </section>
            )}

            {showCreateSchedule && (
              <form onSubmit={handleCreateScheduleSlot} className="rounded-xl border border-[#E8E3DA] bg-white p-6">
                <div className="flex items-start justify-between gap-4">
                  <SectionTitle number="+" title="Thêm khung giờ cho khóa học" description="Chọn khóa học đã có để mở thêm khung giờ dạy cố định." />
                  <button type="button" onClick={() => setShowCreateSchedule(false)} className={secondary} title="Đóng"><Icon name="close" size={16} />Đóng</button>
                </div>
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
                  <Field label="Giờ bắt đầu" required><input type="time" required className={fieldClass} value={schedStart} onChange={e => setSchedStart(e.target.value)} /></Field>
                  <Field label="Giờ kết thúc" required><input type="time" required min={schedStart || undefined} className={fieldClass} value={schedEnd} onChange={e => setSchedEnd(e.target.value)} /></Field>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-4 max-md:grid-cols-1">
                  <Field label="Gán học viên (tùy chọn)">
                    <select className={fieldClass} value={schedStudentId} onChange={e => setSchedStudentId(e.target.value)}>
                      <option value="">Để trống (Học viên tự đặt)</option>
                      {students.map(st => <option key={st.id} value={st.id}>{st.fullName} ({st.email})</option>)}
                    </select>
                  </Field>
                  <div className="col-span-2 flex items-end gap-4 max-md:col-span-1 max-sm:flex-col max-sm:items-stretch">
                    <div className="flex-1"><Field label="Ghi chú (tùy chọn)"><input className={fieldClass} value={schedNote} onChange={e => setSchedNote(e.target.value)} placeholder="Ví dụ: Lịch cố định buổi tối" /></Field></div>
                    <button type="submit" disabled={savingSchedule || courses.length === 0} className={primary}><Icon name="plus" size={18} />{savingSchedule ? 'Đang thêm...' : 'Thêm khung giờ'}</button>
                  </div>
                </div>
              </form>
            )}

            <section className="overflow-hidden rounded-xl border border-[#E8E3DA] bg-white">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E3DA] px-6 py-4">
                <div className="flex items-center gap-3">
                  <h2 className="text-base font-semibold">Thời gian biểu toàn hệ thống</h2>
                  <span className="rounded-md bg-[#EAF2FC] px-2.5 py-0.5 text-xs font-semibold text-[#111111]">{filteredSchedules.length}</span>
                  <div className="inline-flex rounded-lg bg-[#F3EFE9] p-0.5 text-xs font-semibold">
                    <button type="button" onClick={() => setSchedViewMode('calendar')} className={`rounded-md px-2.5 py-1 transition ${schedViewMode === 'calendar' ? 'bg-white text-[#111111] shadow-2xs' : 'text-[#64748B]'}`}>Lịch tuần</button>
                    <button type="button" onClick={() => setSchedViewMode('table')} className={`rounded-md px-2.5 py-1 transition ${schedViewMode === 'table' ? 'bg-white text-[#111111] shadow-2xs' : 'text-[#64748B]'}`}>Bảng</button>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <select className="rounded-lg border border-[#E8E3DA] bg-white px-3 py-2 text-sm" value={schedTeacherFilter} onChange={e => setSchedTeacherFilter(e.target.value)}>
                    <option value="">Tất cả giáo viên</option>
                    {teachers.map(t => <option key={t.id} value={t.id}>{t.fullName}</option>)}
                  </select>
                  <select className="rounded-lg border border-[#E8E3DA] bg-white px-3 py-2 text-sm" value={schedStudentFilter} onChange={e => setSchedStudentFilter(e.target.value)}>
                    <option value="">Tất cả học viên</option>
                    {students.map(st => <option key={st.id} value={st.id}>{st.fullName}</option>)}
                  </select>
                  <select className="rounded-lg border border-[#E8E3DA] bg-white px-3 py-2 text-sm" value={schedDayFilter} onChange={e => setSchedDayFilter(e.target.value)}>
                    <option value="">Tất cả các thứ</option>
                    {DAYS_OF_WEEK.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                  <select className="rounded-lg border border-[#E8E3DA] bg-white px-3 py-2 text-sm" value={schedStatusFilter} onChange={e => setSchedStatusFilter(e.target.value)}>
                    <option value="">Tất cả trạng thái</option>
                    <option value="AVAILABLE">Còn trống</option>
                    <option value="BOOKED">Đã đặt</option>
                    <option value="COMPLETED">Hoàn thành</option>
                    <option value="CANCELLED">Đã hủy</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setShowCreateSchedule(v => !v)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#036F65] px-3.5 text-xs font-semibold text-white transition hover:bg-[#025A52]"
                  >
                    <Icon name={showCreateSchedule ? 'close' : 'plus'} size={15} />
                    {showCreateSchedule ? 'Đóng' : 'Thêm khung giờ'}
                  </button>
                </div>
              </div>
              {schedViewMode === 'calendar' ? (
                <WeeklyCalendarGrid
                  slots={filteredSchedules}
                  renderFooter={(s) => (
                    <div className="flex flex-col gap-1.5">
                      {(s.status === 'AVAILABLE' || s.status === 'BOOKED') && (
                        <select
                          aria-label={`Chọn học viên cho ${s.courseTitle}`}
                          value={s.studentId || ''}
                          onChange={e => handleAssignStudent(s.id, e.target.value)}
                          className="w-full rounded-lg border border-[#E8E3DA] bg-white px-2 py-1 text-[11px] text-[#1E293B] focus:border-[#111111]"
                        >
                          <option value="">-- Gán học viên --</option>
                          {students.map(st => <option key={st.id} value={st.id}>{st.fullName}</option>)}
                        </select>
                      )}
                      <div className="flex justify-end gap-1">
                        {s.status === 'BOOKED' && s.approvalStatus === 'PENDING' && (
                          <button type="button" title="Duyệt lịch" onClick={() => handleApproveGroup([s])} className="rounded-md bg-[#036F65] px-2 py-1 text-[10px] font-semibold text-white hover:bg-[#025A52]">Duyệt</button>
                        )}
                        {s.status === 'BOOKED' && s.approvalStatus !== 'PENDING' && (
                          <button type="button" title="Đánh dấu Pass khóa học" onClick={() => handleCompleteCourseSlots(s)} className="rounded-md bg-emerald-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-emerald-700">Pass</button>
                        )}
                        {(s.status === 'AVAILABLE' || s.status === 'BOOKED') && (
                          <button type="button" title="Hủy lịch" onClick={() => handleCancelSchedule(s.id)} className="flex size-7 items-center justify-center rounded-md border border-[#E8E3DA] bg-white text-amber-600 hover:bg-amber-50"><Icon name="close" size={13} /></button>
                        )}
                        {(s.status === 'AVAILABLE' || s.status === 'CANCELLED') && (
                          <button type="button" title="Xóa khung giờ" onClick={() => handleDeleteSchedule(s)} className="flex size-7 items-center justify-center rounded-md border border-[#E8E3DA] bg-white text-red-600 hover:bg-red-50"><Icon name="trash" size={13} /></button>
                        )}
                      </div>
                    </div>
                  )}
                />
              ) : (<>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                    <thead className="border-b border-[#E8E3DA] bg-[#F8F6F2] text-xs text-[#64748B]">
                      <tr><th className="px-6 py-3.5 font-medium">Khóa học</th><th className="px-4 py-3.5 font-medium">Giáo viên</th><th className="px-4 py-3.5 font-medium">Học viên</th><th className="px-4 py-3.5 font-medium">Thứ</th><th className="px-4 py-3.5 font-medium">Khung giờ</th><th className="px-4 py-3.5 font-medium">Trạng thái</th><th className="px-4 py-3.5 font-medium">Thao tác</th></tr>
                    </thead>
                    <tbody>
                      {filteredSchedules.map(s => (
                        <tr key={s.id} className="border-b border-[#E8E3DA] hover:bg-slate-50/70">
                          <td className="px-6 py-3.5 font-medium">{s.courseTitle}</td>
                          <td className="px-4 py-3.5">{s.teacherName}</td>
                          <td className="px-4 py-3.5">
                            {s.status === 'AVAILABLE' || s.status === 'BOOKED' ? (
                              <select
                                aria-label={`Chọn học viên cho ${s.courseTitle}`}
                                value={s.studentId || ''}
                                onChange={e => handleAssignStudent(s.id, e.target.value)}
                                className="rounded-lg border border-[#E8E3DA] bg-white px-2.5 py-1.5 text-xs text-[#1E293B] focus:border-[#111111]"
                              >
                                <option value="">-- Chưa có --</option>
                                {students.map(st => <option key={st.id} value={st.id}>{st.fullName}</option>)}
                              </select>
                            ) : (
                              s.studentName || <span className="text-[#94A3B8]">Chưa có</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5">{s.dayOfWeek}</td>
                          <td className="px-4 py-3.5 font-mono text-xs">{s.startTime} - {s.endTime}</td>
                          <td className="px-4 py-3.5">
                            {s.status === 'BOOKED' && s.approvalStatus === 'PENDING' ? (
                              <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">Chờ duyệt</span>
                            ) : (
                              <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${SCHEDULE_STATUS_CLASS[s.status]}`}>{SCHEDULE_STATUS_LABEL[s.status]}</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-1.5">
                              {s.status === 'BOOKED' && s.approvalStatus === 'PENDING' && (
                                <button type="button" onClick={() => handleApproveGroup([s])} className="rounded-lg bg-[#036F65] px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-[#025A52]">Duyệt</button>
                              )}
                              {s.status === 'BOOKED' && s.approvalStatus !== 'PENDING' && (
                                <button type="button" onClick={() => handleCompleteCourseSlots(s)} className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-emerald-700">Pass</button>
                              )}
                              {(s.status === 'AVAILABLE' || s.status === 'BOOKED') && (
                                <button type="button" title="Hủy lịch" aria-label="Hủy lịch" onClick={() => handleCancelSchedule(s.id)} className="flex size-8 items-center justify-center rounded-lg border border-[#E8E3DA] text-amber-600 transition hover:bg-amber-50"><Icon name="close" size={15} /></button>
                              )}
                              {(s.status === 'AVAILABLE' || s.status === 'CANCELLED') && (
                                <button type="button" title="Xóa khung giờ" aria-label="Xóa khung giờ" onClick={() => handleDeleteSchedule(s)} className="flex size-8 items-center justify-center rounded-lg border border-[#E8E3DA] text-red-600 transition hover:bg-red-50"><Icon name="trash" size={15} /></button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {filteredSchedules.length === 0 && <div className="px-6 py-12 text-center text-sm text-[#64748B]">Chưa có khung giờ nào phù hợp bộ lọc.</div>}
              </>)}
            </section>
          </div> : view === 'overview' ? (
            <div className="min-h-0 flex-1 overflow-y-auto pr-1">
              <AdminOverviewPanel
                users={users}
                courses={courses}
                levels={levels}
                schedules={schedules}
                onNavigate={(nextView, nextRole) => navigateAdmin(nextView, nextRole ?? role)}
              />
            </div>
          ) : view !== 'courses' ? <>
            {(
              <div className="mb-5 grid shrink-0 grid-cols-3 gap-5 max-md:grid-cols-1">
                <div className="flex items-center justify-between rounded-xl border border-[#E8E3DA] bg-white p-5">
                  <div>
                    <p className="text-sm text-[#64748B]">Tổng số {role.toLowerCase()}</p>
                    <p className="mt-2 text-[30px] font-semibold leading-tight">
                      {roleUsers.length}
                      <span className="ml-2 text-[12px] font-normal text-[#64748B]">tài khoản</span>
                    </p>
                  </div>
                  <span className="flex size-12 items-center justify-center rounded-xl bg-[#EAF2FC] text-[#111111]">
                    <Icon name={role === 'Học viên' ? 'users' : role === 'Giáo viên' ? 'teacher' : 'parents'} size={24} />
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-[#E8E3DA] bg-white p-5">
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
                    <Icon name="check" size={24} />
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-[#E8E3DA] bg-white p-5">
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
                    <Icon name={role === 'Giáo viên' ? 'book' : 'link'} size={24} />
                  </span>
                </div>
              </div>
            )}
            <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-[#E8E3DA] bg-white">
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#E8E3DA] px-6 py-4"><div className="flex items-center gap-2.5"><h2 className="text-base font-semibold text-[#1E293B]">Danh sách {role}</h2><span className="rounded-md bg-[#EAF2FC] px-2.5 py-0.5 text-xs font-semibold text-[#111111]">{roleUsers.length}</span></div><span className="text-[12px] text-[#64748B]">Quản lý tài khoản &amp; phân quyền {role.toLowerCase()}</span></div>
              <div className="flex shrink-0 flex-wrap items-center gap-3 p-5">
                <div className="relative min-w-[220px] flex-1">
                  <Icon name="search" className="absolute left-3.5 top-3 text-[#64748B]" />
                  <input className={`${fieldClass} pl-11`} aria-label="Tìm kiếm theo tên hoặc email" placeholder={`Tìm kiếm ${role.toLowerCase()} theo tên hoặc email...`} value={search} onChange={e => setSearch(e.target.value)} />
                </div>
                <select className="w-full rounded-lg border border-[#E8E3DA] bg-white px-3.5 py-3 text-sm text-[#1E293B] focus:border-[#111111] focus:outline-[#111111] sm:w-[190px]" aria-label="Lọc theo trạng thái" value={status} onChange={e => setStatus(e.target.value)}>
                  <option value="">Tất cả trạng thái</option>
                  <option value="true">Đang kích hoạt</option>
                  <option value="false">Tạm khóa</option>
                </select>
                <button className={primary} onClick={openForm}><Icon name="plus" size={18} />Thêm {role.toLowerCase()}</button>
              </div>
              <div className="min-h-0 flex-1 overflow-auto"><table className="w-full min-w-[940px] border-collapse text-left text-[12px]"><thead className="sticky top-0 z-10 border-y border-[#E8E3DA] bg-[#F8F6F2] text-[#64748B]"><tr>{[
                role,
                role === 'Giáo viên' ? 'Số điện thoại' : 'Liên hệ & Telegram',
                role === 'Học viên' ? 'Khóa học & Lịch học' : role === 'Giáo viên' ? 'Khóa học phụ trách' : 'Học viên đang theo dõi',
                ...(role === 'Học viên' ? ['Phụ huynh liên kết'] : role === 'Giáo viên' ? ['Ca dạy & Học viên'] : []),
                'Trạng thái',
                'Thao tác',
              ].map(h => <th key={h} className="px-4 py-4 font-medium first:pl-6">{h}</th>)}</tr></thead><tbody>{filtered.map(u => {
                const studentSlots = role === 'Học viên'
                  ? schedules.filter(s => s.studentId === u.id && (s.status === 'BOOKED' || s.status === 'COMPLETED'))
                  : []
                const studentCourseNames = Array.from(new Set(studentSlots.map(s => s.courseTitle)))
                const teacherCourses = role === 'Giáo viên'
                  ? courses.filter(c => c.teacherId === u.id)
                  : []
                const teacherSlots = role === 'Giáo viên'
                  ? schedules.filter(s => s.teacherId === u.id)
                  : []
                const teacherBooked = teacherSlots.filter(s => s.status === 'BOOKED').length
                const teacherStudentsCount = new Set(teacherSlots.filter(s => s.studentId).map(s => s.studentId)).size
                return <tr key={u.id} className="border-b border-[#E8E3DA] text-sm hover:bg-slate-50/70">
                  <td className="p-4 pl-6">
                    <p className="font-bold text-[#1E293B]">{u.fullName}</p>
                    <p className="text-xs text-[#64748B]">{u.email}</p>
                    <p className="mt-0.5 font-mono text-[10.5px] text-slate-400">ID: {u.id.slice(0, 8)}</p>
                  </td>
                  <td className="p-4">
                    <p className="text-xs font-medium text-[#334155]">{u.phone || 'Chưa cập nhật SĐT'}</p>
                    {role !== 'Giáo viên' && (
                      u.telegramChatId ? (
                        <span className="mt-1 inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[10.5px] font-bold text-emerald-700">
                          Telegram: {u.telegramChatId}
                        </span>
                      ) : (
                        <span className="mt-1 inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-medium text-slate-500">
                          Chưa gắn Telegram
                        </span>
                      )
                    )}
                  </td>
                  {role === 'Học viên' && (
                    <td className="p-4">
                      {studentCourseNames.length > 0 ? (
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap gap-1">
                            {studentCourseNames.map(cn => <span key={cn} className="inline-flex rounded-full bg-[#EAF2FC] px-2.5 py-0.5 text-xs font-bold text-[#111111]">{cn}</span>)}
                          </div>
                          <span className="inline-flex rounded-full bg-[#FDF3E7] px-2.5 py-0.5 text-[11px] font-bold text-[#8A4B08]">
                            {studentSlots.length} ca học đã xếp
                          </span>
                        </div>
                      ) : (
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-500">Chưa đăng ký khóa</span>
                      )}
                    </td>
                  )}
                  {role === 'Giáo viên' && (
                    <td className="p-4">
                      {teacherCourses.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {teacherCourses.map(c => (
                            <span key={c.id} className="inline-flex rounded-full bg-[#EAF2FC] px-2.5 py-0.5 text-xs font-bold text-[#111111]">
                              {c.title}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-500">Chưa phân công khóa</span>
                      )}
                    </td>
                  )}
                  {role === 'Phụ huynh' && (
                    <td className="p-4">
                      {u.linkedNames.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {u.linkedNames.map(name => (
                            <span key={name} className="inline-flex rounded-full bg-[#EAF2FC] px-2.5 py-0.5 text-xs font-bold text-[#111111]">
                              {name}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="inline-flex rounded-full bg-[#FDF3E7] px-2.5 py-0.5 text-xs font-bold text-[#8A4B08]">
                          Chưa liên kết học viên
                        </span>
                      )}
                    </td>
                  )}
                  {role === 'Học viên' && (
                    <td className="p-4">
                      {u.linkedNames.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {u.linkedNames.map(name => (
                            <span key={name} className="inline-flex rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-bold text-sky-700">
                              {name}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="inline-flex rounded-full bg-[#FDF3E7] px-2.5 py-0.5 text-xs font-bold text-[#8A4B08]">
                          Chưa gắn phụ huynh
                        </span>
                      )}
                    </td>
                  )}
                  {role === 'Giáo viên' && (
                    <td className="p-4">
                      <div className="flex flex-wrap gap-1.5">
                        <span className="inline-flex rounded-full bg-[#FDF3E7] px-2.5 py-0.5 text-xs font-bold text-[#8A4B08]">
                          {teacherBooked}/{teacherSlots.length} ca đã đặt
                        </span>
                        <span className="inline-flex rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-bold text-sky-700">
                          {teacherStudentsCount} học viên
                        </span>
                      </div>
                    </td>
                  )}
                  <td className="p-4"><span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${u.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{u.active ? 'Kích hoạt' : 'Tạm khóa'}</span></td><td className="p-4"><div className="flex items-center gap-1.5"><button type="button" title="Chỉnh sửa" aria-label={`Chỉnh sửa ${u.fullName}`} onClick={() => openEditForm(u)} className="flex size-8 items-center justify-center rounded-lg border border-[#E8E3DA] text-[#111111] transition hover:bg-[#EAF2FC]"><Icon name="edit" size={15} /></button><button type="button" title={u.active ? 'Tạm khóa tài khoản' : 'Kích hoạt tài khoản'} aria-label={u.active ? `Tạm khóa ${u.fullName}` : `Kích hoạt ${u.fullName}`} onClick={() => handleToggleStatus(u.id)} className={`flex size-8 items-center justify-center rounded-lg border border-[#E8E3DA] transition ${u.active ? 'text-amber-600 hover:bg-amber-50' : 'text-emerald-600 hover:bg-emerald-50'}`}><Icon name={u.active ? 'lock' : 'unlock'} size={15} /></button></div></td></tr>
              })}</tbody></table></div>
              {!loading && filtered.length === 0 && <div className="flex shrink-0 min-h-[260px] flex-col items-center justify-center px-5 pb-8 pt-5"><EmptyArt /><h2 className="mt-3 text-base font-semibold">{search || status ? `Không tìm thấy ${role.toLowerCase()}` : `Chưa có dữ liệu ${role.toLowerCase()}`}</h2><p className="mt-2 max-w-[380px] text-center text-sm leading-6 text-[#64748B]">{search || status ? 'Thử thay đổi từ khóa hoặc trạng thái tìm kiếm.' : `Danh sách tài khoản ${role.toLowerCase()} sẽ xuất hiện tại đây.`}</p><button onClick={openForm} className="mt-4 flex min-h-11 items-center gap-2 text-sm font-semibold text-[#111111]"><Icon name="plus" size={17} />Thêm {role.toLowerCase()} đầu tiên</button></div>}
              <div className="flex min-h-[54px] shrink-0 items-center justify-between gap-3 border-t border-[#E8E3DA] px-6 text-[12px] text-[#64748B]"><span>{loading ? 'Đang tải dữ liệu...' : `Hiển thị ${filtered.length} / ${roleUsers.length} ${role.toLowerCase()}`}</span></div>
            </section>
          </> : <div className="flex min-h-0 flex-1 flex-col space-y-5 overflow-hidden">
            {showCreateCourse && (
              <div className="min-h-0 flex-1 overflow-y-auto pr-1">
                <form onSubmit={handleCreateCourse} className="space-y-6">
                  <section className="rounded-xl border border-[#E8E3DA] bg-white p-6">
                    <SectionTitle number="01" title="Thông tin khóa học" description="Thiết lập thông tin cơ bản và lịch học cố định." />
                    <div className="mt-6 grid grid-cols-3 gap-5 max-md:grid-cols-1">
                      <Field label="Tên khóa học" required><input required value={courseTitle} onChange={e => setCourseTitle(e.target.value)} className={fieldClass} placeholder="Nhập tên khóa học" /></Field>
                      <Field label="Level khóa học" required>
                        <select required className={fieldClass} value={courseLevelId} onChange={e => setCourseLevelId(e.target.value)}>
                          <option value="" disabled>Chọn Level (tự động nạp Slide &amp; Bài tập)</option>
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
                      <Field label="Số buổi học" required>
                        <input type="number" min={1} max={500} required value={courseTotalSessions} onChange={e => setCourseTotalSessions(Math.max(1, Number(e.target.value) || 36))} className={fieldClass} placeholder="36" />
                      </Field>
                      <Field label="Ngày bắt đầu học">
                        <input type="date" value={courseStartDate} onChange={e => setCourseStartDate(e.target.value)} className={fieldClass} />
                      </Field>
                      <Field label="Ngày kết thúc học">
                        <input type="date" min={courseStartDate || undefined} value={courseEndDate} onChange={e => setCourseEndDate(e.target.value)} className={fieldClass} />
                      </Field>
                      <div className="col-span-full"><Field label="Mô tả khóa học"><textarea value={courseDesc} onChange={e => setCourseDesc(e.target.value)} className={fieldClass} rows={3} placeholder="Nhập mô tả, mục tiêu và thông tin về khóa học..." /></Field></div>
                    </div>
                    <div className="mt-6 border-t border-[#E8E3DA] pt-5">
                      <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold"><Icon name="clock" size={18} />Khung giờ học cố định</h3>
                      {slots.map((slot, index) => (
                        <div key={slot.id} className="mb-3 grid grid-cols-[1fr_1fr_1fr_44px] items-end gap-3 max-sm:grid-cols-2">
                          <Field label="Ngày trong tuần">
                            <select required className={fieldClass} value={slot.dayOfWeek} onChange={e => setSlots(prev => prev.map(s => s.id === slot.id ? { ...s, dayOfWeek: e.target.value } : s))}>
                              <option value="" disabled>Chọn thứ</option>
                              {['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ nhật'].map(d => <option key={d} value={d}>{d}</option>)}
                            </select>
                          </Field>
                          <Field label="Giờ bắt đầu"><input type="time" required className={fieldClass} value={slot.startTime} onChange={e => setSlots(prev => prev.map(s => s.id === slot.id ? { ...s, startTime: e.target.value } : s))} /></Field>
                          <Field label="Giờ kết thúc"><input type="time" required min={slot.startTime || undefined} className={fieldClass} value={slot.endTime} onChange={e => setSlots(prev => prev.map(s => s.id === slot.id ? { ...s, endTime: e.target.value } : s))} /></Field>
                          <button type="button" disabled={slots.length === 1} onClick={() => setSlots(slots.filter(s => s.id !== slot.id))} className={`${secondary} px-0 disabled:opacity-30`} aria-label={`Xóa khung giờ ${index + 1}`}><Icon name="close" size={17} /></button>
                        </div>
                      ))}
                      <button type="button" className="mt-1 flex min-h-11 items-center gap-2 text-sm font-semibold text-[#111111]" onClick={() => setSlots([...slots, { id: Math.max(...slots.map(s => s.id)) + 1, dayOfWeek: '', startTime: '', endTime: '' }])}><Icon name="plus" size={17} />Thêm khung giờ</button>
                    </div>
                  </section>
                  <section className="rounded-xl border border-[#E8E3DA] bg-white p-6">
                    <SectionTitle number="02" title="Giáo trình chuẩn theo Level đã chọn" description="Khóa học sẽ tự động kế thừa toàn bộ Slide EduConnect và Bài tập Pre/Post-class từ Level bạn chọn ở mục 01." />
                    {!courseLevelId ? (
                      <div className="mt-5 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8F6F2] p-6 text-center text-sm text-[#64748B]">
                        Chọn một <strong>Level khóa học</strong> ở mục 01 để xem trước bộ Slide &amp; Bài tập sẽ được nạp vào khóa học.
                      </div>
                    ) : (
                      <div className="mt-5 overflow-hidden rounded-xl border border-[#E8E3DA]">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E3DA] bg-[#F8F6F2] px-5 pt-3">
                          <div className="flex items-center gap-2">
                            <button type="button" onClick={() => setCourseLevelTab('lessons')} className={`rounded-t-xl px-4 py-2 text-sm font-bold transition ${courseLevelTab === 'lessons' ? 'bg-[#036F65] text-white' : 'text-[#111111] hover:bg-[#EAF2FC]'}`}>Bài học ({selectedLevelLessons.length})</button>
                            <button type="button" onClick={() => setCourseLevelTab('exercises')} className={`rounded-t-xl px-4 py-2 text-sm font-bold transition ${courseLevelTab === 'exercises' ? 'bg-[#036F65] text-white' : 'text-[#111111] hover:bg-[#EAF2FC]'}`}>Bài tập</button>
                          </div>
                          <span className="pb-2 text-xs font-semibold text-[#111111]">
                            {levels.find(l => l.id === courseLevelId)?.name} {levels.find(l => l.id === courseLevelId)?.targetRange ? `· ${levels.find(l => l.id === courseLevelId)?.targetRange}` : ''}
                          </span>
                        </div>
                        <div className="p-5">
                          {loadingLevelPreview ? (
                            <p className="text-sm text-[#64748B]">Đang tải giáo trình của Level...</p>
                          ) : selectedLevelLessons.length === 0 ? (
                            <p className="text-sm text-[#64748B]">Level này chưa có bài học chuẩn. Bạn có thể soạn thêm tại mục <strong>Quản lý Level &amp; Slide</strong>.</p>
                          ) : courseLevelTab === 'lessons' ? (
                            <div className="space-y-2.5">
                              {selectedLevelLessons.map((l, idx) => {
                                const parsedSlides = safeParseJson<EduSlide[]>(l.slidesJson, [])
                                const activeLevelName = levels.find(lv => lv.id === courseLevelId)?.name || 'EduConnect'
                                return (
                                  <div key={l.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8E3DA] bg-[#F8F6F2] p-3.5">
                                    <div>
                                      <p className="text-xs font-semibold text-[#111111]">{l.unitTitle}</p>
                                      <p className="text-sm font-bold text-[#1E293B]">{idx + 1}. {l.title}</p>
                                      <p className="mt-0.5 text-xs text-[#64748B]">{parsedSlides.length} trang Slide EduConnect</p>
                                    </div>
                                    {parsedSlides.length > 0 && (
                                      <button type="button" onClick={() => setSlidePreview({ courseTitle: `Level: ${activeLevelName}`, lessonTitle: l.title, slides: parsedSlides })} className="rounded-lg bg-[#036F65] px-3 py-1.5 text-xs font-semibold text-white">Xem Slide</button>
                                    )}
                                  </div>
                                )
                              })}
                            </div>
                          ) : (
                            <div className="space-y-2.5">
                              {selectedLevelLessons.map((l, idx) => {
                                const parsedExercises = safeParseJson<EduExercise[]>(l.exercisesJson, [])
                                const activeLevelName = levels.find(lv => lv.id === courseLevelId)?.name || 'EduConnect'
                                return (
                                  <div key={l.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8E3DA] bg-[#F8F6F2] p-3.5">
                                    <div>
                                      <p className="text-xs font-semibold text-[#111111]">{l.unitTitle}</p>
                                      <p className="text-sm font-bold text-[#1E293B]">{idx + 1}. {l.title}</p>
                                      <p className="mt-0.5 text-xs text-[#64748B]">{parsedExercises.length} bộ bài tập Pre-class / Post-class</p>
                                    </div>
                                    {parsedExercises.length > 0 && (
                                      <button type="button" onClick={() => setExercisePreview({ courseTitle: `Level: ${activeLevelName}`, lessonTitle: l.title, exercises: parsedExercises })} className="rounded-lg bg-[#036F65] px-3 py-1.5 text-xs font-semibold text-white">Xem bài tập</button>
                                    )}
                                  </div>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </section>
                  <div className="flex flex-wrap items-center justify-end gap-4">
                    <div className="flex items-center gap-3">
                      <button type="button" onClick={() => setShowCreateCourse(false)} className={secondary}>Đóng</button>
                      <button className={primary} type="submit" disabled={savingCourse}><Icon name="check" size={18} />{savingCourse ? 'Đang lưu...' : 'Lưu & Tạo khóa học'}</button>
                    </div>
                  </div>
                </form>
              </div>
            )}

            {!showCreateCourse && (
              <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[26px] border border-[#E8E2D9] bg-white p-6 shadow-[0_16px_40px_rgba(28,80,75,0.06)] max-sm:p-4">
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-base font-semibold text-[#1E293B]">Danh sách khóa học đã tạo</h2>
                    <span className="rounded-md bg-[#EAF2FC] px-2.5 py-0.5 text-xs font-semibold text-[#111111]">{filteredCourses.length}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-[#64748B] max-sm:hidden">Bấm vào thẻ để xem chi tiết khung giờ &amp; bài học</span>
                    <button
                      type="button"
                      onClick={() => setShowCreateCourse(v => !v)}
                      className={primary}
                    >
                      <Icon name={showCreateCourse ? 'close' : 'plus'} size={17} />
                      {showCreateCourse ? 'Đóng tạo mới' : 'Tạo khóa học'}
                    </button>
                  </div>
                </div>
                <div className="mb-4 mt-4 grid shrink-0 gap-3 rounded-2xl border border-[#E8EFEE] bg-[#FAFCFB] p-3 sm:p-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(190px,.75fr)_minmax(190px,.75fr)_auto]">
                  <label className="relative block min-w-0">
                    <Icon name="search" className="absolute left-3.5 top-3.5 text-[#8A9A9D]" />
                    <input
                      value={courseSearch}
                      onChange={event => setCourseSearch(event.target.value)}
                      className={`${fieldClass} h-12 pl-11`}
                      placeholder="Tìm mã hoặc tên khóa học, giáo viên..."
                      aria-label="Tìm khóa học"
                    />
                  </label>
                  <select className={`${fieldClass} h-12`} aria-label="Lọc theo danh mục" value={courseLevelFilter} onChange={event => setCourseLevelFilter(event.target.value)}>
                    <option value="">Tất cả danh mục</option>
                    {levels.map(level => <option key={level.id} value={level.name}>{level.name}</option>)}
                  </select>
                  <select className={`${fieldClass} h-12`} aria-label="Lọc theo trạng thái lịch học" value={courseStatusFilter} onChange={event => setCourseStatusFilter(event.target.value)}>
                    <option value="">Tất cả trạng thái</option>
                    <option value="scheduled">Đã có khung giờ</option>
                    <option value="unscheduled">Chưa có khung giờ</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => { setCourseSearch(''); setCourseLevelFilter(''); setCourseStatusFilter('') }}
                    disabled={!courseSearch && !courseLevelFilter && !courseStatusFilter}
                    className={`${secondary} h-12 px-5 disabled:cursor-not-allowed disabled:opacity-50`}
                  >
                    Xóa lọc
                  </button>
                </div>
                <div className="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#64748B]">
                  <span>{loading ? 'Đang tải khóa học...' : `Hiển thị ${filteredCourses.length} / ${courses.length} khóa học`}</span>
                  <span>Bấm vào thẻ để xem chi tiết lịch học và giáo trình</span>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto pr-1">
                  {courses.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center text-sm text-[#64748B]">
                      {loading ? 'Đang tải danh sách khóa học...' : 'Chưa có khóa học nào. Bấm nút + Tạo khóa học để thêm khóa học đầu tiên.'}
                    </div>
                  ) : filteredCourses.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[#D6E8E5] bg-[#FAFCFB] p-10 text-center">
                      <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-[#EAF2FC] text-[#111111]"><Icon name="search" size={21} /></span>
                      <h3 className="mt-4 text-sm font-semibold text-[#1E293B]">Không tìm thấy khóa học phù hợp</h3>
                      <p className="mt-1 text-sm text-[#64748B]">Thử đổi từ khóa hoặc điều chỉnh bộ lọc.</p>
                      <button type="button" onClick={() => { setCourseSearch(''); setCourseLevelFilter(''); setCourseStatusFilter('') }} className="mt-4 text-sm font-semibold text-[#111111] hover:text-[#111111]">Xóa tất cả bộ lọc</button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                      {filteredCourses.map(c => (
                        <article
                          key={c.id}
                          onClick={() => !loadingCourseDetail && handleOpenCourseDetail(c.id)}
                          className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#E8E2D9] bg-white transition duration-200 hover:-translate-y-0.5 hover:border-[#9FC9C3] hover:shadow-[0_12px_24px_rgba(28,80,75,0.1)]"
                        >
                          <div className="relative h-36 overflow-hidden bg-[#EAF2FC]">
                            <img src="/images/courses/ielts-course.png" alt={c.title} loading="lazy" className="size-full object-cover transition duration-500 group-hover:scale-[1.04]" />
                            <div className="absolute inset-0 bg-gradient-to-t from-[#102D2A]/35 via-transparent to-[#102D2A]/10" />
                            <span className="absolute left-4 top-4 rounded-full border border-white/70 bg-white/95 px-3 py-1.5 text-[11px] font-bold tracking-wide text-[#111111] shadow-sm">
                              {c.title.toLowerCase().includes('ielts') ? 'IELTS' : c.title.toLowerCase().includes('toeic') ? 'TOEIC' : c.levelName || 'EDUCONNECT'}
                            </span>
                          </div>
                          <div className="flex flex-1 flex-col p-5 pb-0">
                            <div className="flex items-start justify-between gap-3">
                              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#EAF2FC] text-[#111111]">
                                <Icon name="book" size={20} />
                              </span>
                              <div className="flex items-center gap-1.5">
                                {c.levelName && (
                                  <span className="rounded-full bg-[#EAF2FC] px-2.5 py-1 text-[11px] font-semibold text-[#111111]">
                                    {c.levelName}
                                  </span>
                                )}
                                <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${c.slotCount > 0 ? 'bg-[#EAF2FC] text-[#111111]' : 'bg-slate-100 text-slate-600'}`}>
                                  {c.slotCount > 0 ? 'Đã có khung giờ' : 'Chưa có lịch'}
                                </span>
                              </div>
                            </div>
                            <h3 className="mt-4 text-base font-bold text-[#1E293B] transition group-hover:text-[#111111]">
                              {c.title}
                            </h3>
                            <p className="mt-1.5 line-clamp-2 min-h-[36px] text-xs leading-5 text-[#64748B]">
                              {c.description || 'Chưa có mô tả cho khóa học này.'}
                            </p>
                          </div>
                          <div className="mx-5 mt-auto mb-5 border-t border-[#E8EFEE] pt-4">
                            <div className="flex items-center gap-2 text-xs text-[#475569]">
                              <Icon name="teacher" size={15} className="text-[#111111]" />
                              <span>GV: <strong className="font-semibold text-[#1E293B]">{c.teacherName}</strong></span>
                            </div>
                            {(c.startDate || c.endDate) && (
                              <p className="mt-1.5 text-[11px] text-[#64748B]">
                                Thời gian: {c.startDate || '--'} → {c.endDate || '--'}
                              </p>
                            )}
                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                <span className="inline-flex items-center gap-1 rounded-lg bg-[#EAF2FC] px-2.5 py-1 font-semibold text-[#111111]">
                                  {c.totalSessions ?? 36} buổi
                                </span>
                                <span className="inline-flex items-center gap-1 rounded-lg bg-[#F8F6F2] px-2.5 py-1 font-medium text-[#475569]">
                                  <Icon name="clock" size={13} className="text-[#111111]" />{c.slotCount} khung giờ
                                </span>
                                <span className="inline-flex items-center gap-1 rounded-lg bg-[#F8F6F2] px-2.5 py-1 font-medium text-[#475569]">
                                  <Icon name="file" size={13} className="text-[#7955B4]" />{Math.max(c.lessonCount, 12)} bài học
                                </span>
                                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700">
                                  <Icon name="users" size={13} />{new Set(schedules.filter(s => s.courseId === c.id && s.studentId).map(s => s.studentId)).size} học viên
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  title="Chỉnh sửa khóa học"
                                  aria-label={`Chỉnh sửa ${c.title}`}
                                  onClick={e => { e.stopPropagation(); openEditCourseModal(c) }}
                                  className="flex size-8 items-center justify-center rounded-lg border border-[#E8E3DA] text-[#111111] transition hover:bg-[#EAF2FC]"
                                >
                                  <Icon name="edit" size={15} />
                                </button>
                                <span className="flex size-8 items-center justify-center rounded-lg border border-[#E8E3DA] text-[#111111] transition group-hover:bg-[#EAF2FC]">
                                  <Icon name="eye" size={15} />
                                </span>
                              </div>
                            </div>
                            <div className="mt-4 flex items-end justify-between gap-3 border-t border-[#EEF2F6] pt-4">
                              <div>
                                <p className="text-[10px] font-semibold uppercase tracking-[1.2px] text-[#8A9A9D]">Học phí tham khảo</p>
                                <p className="mt-1 text-base font-bold text-[#1E293B]">{formatVnd(getCourseFee(c.title))}</p>
                              </div>
                              <span className="mb-0.5 inline-flex items-center gap-1.5 rounded-full bg-[#EAF2FC] px-2.5 py-1 text-[11px] font-semibold text-[#111111]">
                                <span className="size-1.5 rounded-full bg-[#111111]" />{c.slotCount > 0 ? 'Đã có lịch' : 'Chưa có lịch'}
                              </span>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            )}
          </div>}
        </div>
      </main>
    </div >
    <dialog ref={dialog} onCancel={() => setModal(false)} onClick={e => { if (e.target === dialog.current) setModal(false) }} className="fixed inset-0 m-auto max-h-[90vh] w-[640px] max-w-[calc(100%-32px)] overflow-y-auto rounded-2xl border border-[#E8E3DA] bg-white p-0 text-[#1E293B] shadow-2xl backdrop:bg-[#152b46]/40">
      <form onSubmit={handleSaveUser}>
        <div className="flex items-start justify-between border-b border-[#E8E3DA] p-6"><div><h2 className="text-xl font-bold">{editingUser ? `Chỉnh sửa ${formRole.toLowerCase()}` : `Thêm ${formRole.toLowerCase()} mới`}</h2><p className="mt-2 text-sm text-[#64748B]">{formRole === 'Giáo viên' ? 'Thông tin tài khoản giáo viên trong hệ thống.' : 'Cập nhật thông tin và liên kết Phụ huynh / Học viên.'}</p></div><button type="button" className="flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-slate-50" onClick={() => setModal(false)} aria-label="Đóng biểu mẫu"><Icon name="close" /></button></div>
        <div className="grid grid-cols-2 gap-5 p-6 max-sm:grid-cols-1">
          <div className="col-span-full"><Field label="Họ và tên" required><input required value={formName} onChange={e => setFormName(e.target.value)} className={fieldClass} placeholder="Nhập họ và tên" autoFocus /></Field></div>
          <Field label="Email" required><input type="email" required disabled={Boolean(editingUser)} value={formEmail} onChange={e => setFormEmail(e.target.value)} className={`${fieldClass} disabled:bg-slate-50 disabled:text-[#64748B]`} placeholder="Nhập địa chỉ email" /></Field>
          <Field label="Số điện thoại"><input type="tel" value={formPhone} onChange={e => setFormPhone(e.target.value)} className={fieldClass} placeholder="Nhập số điện thoại" /></Field>
          <div className="col-span-full"><Field label="Vai trò" required><select disabled={Boolean(editingUser)} className={`${fieldClass} disabled:bg-slate-50 disabled:text-[#64748B]`} value={formRole} onChange={e => { const nextRole = e.target.value as RoleLabel; setFormRole(nextRole); if (nextRole === 'Giáo viên') setLinkedEmail('') }}>{roles.map(r => <option key={r} value={r}>{r}</option>)}</select></Field></div>
          {formRole !== 'Giáo viên' && (
            <div className="col-span-full">
              <Field label={formRole === 'Phụ huynh' ? 'Liên kết email Học viên (tùy chọn)' : 'Liên kết email Phụ huynh (tùy chọn)'}>
                <input list="linked-users" value={linkedEmail} onChange={e => setLinkedEmail(e.target.value)} className={fieldClass} placeholder={formRole === 'Phụ huynh' ? 'Chọn hoặc nhập email Học viên (để trống để gỡ)' : 'Chọn hoặc nhập email Phụ huynh (để trống để gỡ)'} />
                <datalist id="linked-users">{users.filter(u => BACKEND_TO_ROLE[u.role] === (formRole === 'Phụ huynh' ? 'Học viên' : 'Phụ huynh')).map(u => <option key={u.id} value={u.email}>{u.fullName}</option>)}</datalist>
              </Field>
            </div>
          )}
          {editingUser && formRole === 'Học viên' && (
            <div className="col-span-full">
              <Field label="Telegram Chat ID (Admin gắn để nhắc lịch học)">
                <input
                  value={formTelegramChatId}
                  onChange={e => setFormTelegramChatId(e.target.value)}
                  className={fieldClass}
                  placeholder="Ví dụ: 9168961255 (hoặc học viên bấm Kết nối Telegram)"
                />
              </Field>
            </div>
          )}
          {!editingUser && (
            <div className="col-span-full"><Field label="Mật khẩu mặc định" required><input type="password" minLength={6} required value={formPassword} onChange={e => setFormPassword(e.target.value)} className={fieldClass} placeholder="Nhập mật khẩu (ít nhất 6 ký tự)" autoComplete="new-password" /></Field></div>
          )}
          <div className="col-span-full flex items-center justify-between rounded-lg border border-[#E8E3DA] bg-[#F8F6F2] p-4"><div><p className="text-sm font-semibold">Kích hoạt</p><p className="mt-1 text-[12px] text-[#64748B]">Trạng thái hoạt động của tài khoản</p></div><button type="button" role="switch" aria-checked={active} aria-label="Kích hoạt tài khoản" onClick={() => setActive(!active)} className="flex size-11 items-center justify-center"><span className={`flex h-6 w-10 items-center rounded-full p-1 ${active ? 'bg-[#111111]' : 'bg-slate-400'}`}><span className={`size-4 rounded-full bg-white transition-transform ${active ? 'translate-x-4' : ''}`} /></span></button></div>
          {userError && <div className="col-span-full rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">{userError}</div>}
        </div>
        <div className="flex justify-end gap-3 border-t border-[#E8E3DA] bg-[#F8F6F2] px-6 py-4"><button type="button" className={secondary} onClick={() => setModal(false)}>Hủy</button><button type="submit" disabled={savingUser} className={primary}>{savingUser ? 'Đang lưu...' : editingUser ? 'Cập nhật tài khoản' : 'Lưu tài khoản'}</button></div>
      </form>
    </dialog>
    <dialog ref={editCourseDialog} onCancel={() => setEditingCourse(null)} onClick={e => { if (e.target === editCourseDialog.current) setEditingCourse(null) }} className="fixed inset-0 m-auto max-h-[90vh] w-[680px] max-w-[calc(100%-32px)] overflow-y-auto rounded-2xl border border-[#E8E3DA] bg-white p-0 text-[#1E293B] shadow-2xl backdrop:bg-[#152b46]/40">
      {editingCourse && (
        <form onSubmit={handleUpdateCourse}>
          <div className="flex items-start justify-between border-b border-[#E8E3DA] p-6">
            <div>
              <h2 className="text-xl font-bold">Chỉnh sửa khóa học</h2>
              <p className="mt-1 text-sm text-[#64748B]">Cập nhật thông tin, level, giáo viên phụ trách và khung giờ học cố định.</p>
            </div>
            <button type="button" className="flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-slate-50" onClick={() => setEditingCourse(null)} aria-label="Đóng biểu mẫu"><Icon name="close" /></button>
          </div>
          <div className="space-y-4 p-6">
            <Field label="Tên khóa học" required>
              <input required value={editCourseTitle} onChange={e => setEditCourseTitle(e.target.value)} className={fieldClass} placeholder="Nhập tên khóa học" autoFocus />
            </Field>
            <div className="grid grid-cols-2 gap-4 max-sm:grid-cols-1">
              <Field label="Level khóa học">
                <select className={fieldClass} value={editCourseLevelId} onChange={e => setEditCourseLevelId(e.target.value)}>
                  <option value="">Giữ nguyên / Không chọn</option>
                  {levels.map(l => <option key={l.id} value={l.id}>{l.name}{l.targetRange ? ` — ${l.targetRange}` : ''}</option>)}
                </select>
              </Field>
              <Field label="Giáo viên phụ trách" required>
                <select required className={fieldClass} value={editCourseTeacherId} onChange={e => setEditCourseTeacherId(e.target.value)}>
                  {teachers.map(u => <option key={u.id} value={u.id}>{u.fullName} ({u.email})</option>)}
                </select>
              </Field>
            </div>
            <div className="grid grid-cols-3 gap-4 max-sm:grid-cols-1">
              <Field label="Số buổi học" required>
                <input type="number" min={1} max={500} required value={editCourseTotalSessions} onChange={e => setEditCourseTotalSessions(Math.max(1, Number(e.target.value) || 36))} className={fieldClass} />
              </Field>
              <Field label="Ngày bắt đầu học">
                <input type="date" value={editCourseStartDate} onChange={e => setEditCourseStartDate(e.target.value)} className={fieldClass} />
              </Field>
              <Field label="Ngày kết thúc học">
                <input type="date" min={editCourseStartDate || undefined} value={editCourseEndDate} onChange={e => setEditCourseEndDate(e.target.value)} className={fieldClass} />
              </Field>
            </div>
            <Field label="Mô tả khóa học">
              <textarea value={editCourseDesc} onChange={e => setEditCourseDesc(e.target.value)} className={fieldClass} rows={3} placeholder="Nhập mô tả khóa học..." />
            </Field>
            <div className="border-t border-[#E8E3DA] pt-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-[#1E293B]"><Icon name="clock" size={17} />Khung giờ học cố định ({editCourseSlots.length})</h3>
                <button
                  type="button"
                  onClick={() => setEditCourseSlots(prev => [...prev, { key: `new-${Date.now()}-${prev.length}`, dayOfWeek: '', startTime: '', endTime: '' }])}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#EAF2FC] px-3 py-1.5 text-xs font-semibold text-[#111111] hover:bg-teal-100"
                >
                  <Icon name="plus" size={14} />Thêm khung giờ
                </button>
              </div>
              {editCourseSlots.length === 0 ? (
                <p className="rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8F6F2] px-4 py-3 text-xs text-[#64748B]">Khóa học chưa có khung giờ nào. Bấm "Thêm khung giờ" để thêm lịch học.</p>
              ) : (
                <div className="space-y-2.5">
                  {editCourseSlots.map((slot, idx) => {
                    const lockedDelete = slot.status === 'BOOKED' || slot.status === 'COMPLETED'
                    return (
                      <div key={slot.key} className="grid grid-cols-[1fr_1fr_1fr_auto] items-end gap-2.5 rounded-xl border border-[#E8E3DA] bg-[#F8F6F2] p-3 max-sm:grid-cols-2">
                        <Field label="Ngày trong tuần">
                          <select required className={fieldClass} value={slot.dayOfWeek} onChange={e => setEditCourseSlots(prev => prev.map((s, i) => i === idx ? { ...s, dayOfWeek: e.target.value } : s))}>
                            <option value="" disabled>Chọn thứ</option>
                            {DAYS_OF_WEEK.map(d => <option key={d} value={d}>{d}</option>)}
                          </select>
                        </Field>
                        <Field label="Giờ bắt đầu">
                          <input type="time" required className={fieldClass} value={slot.startTime} onChange={e => setEditCourseSlots(prev => prev.map((s, i) => i === idx ? { ...s, startTime: e.target.value } : s))} />
                        </Field>
                        <Field label="Giờ kết thúc">
                          <input type="time" required min={slot.startTime || undefined} className={fieldClass} value={slot.endTime} onChange={e => setEditCourseSlots(prev => prev.map((s, i) => i === idx ? { ...s, endTime: e.target.value } : s))} />
                        </Field>
                        <div className="flex items-center gap-1.5 pb-0.5">
                          {slot.status && <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${SCHEDULE_STATUS_CLASS[slot.status]}`}>{SCHEDULE_STATUS_LABEL[slot.status]}</span>}
                          <button
                            type="button"
                            disabled={lockedDelete}
                            title={lockedDelete ? 'Không thể xóa lịch đã có học viên đặt' : 'Xóa khung giờ'}
                            onClick={() => setEditCourseSlots(prev => prev.filter((_, i) => i !== idx))}
                            className="flex size-10 items-center justify-center rounded-lg border border-[#E8E3DA] bg-white text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-35"
                            aria-label={`Xóa khung giờ ${idx + 1}`}
                          >
                            <Icon name="trash" size={15} />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
            {editCourseError && <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">{editCourseError}</div>}
          </div>
          <div className="flex justify-end gap-3 border-t border-[#E8E3DA] bg-[#F8F6F2] px-6 py-4">
            <button type="button" className={secondary} onClick={() => setEditingCourse(null)}>Hủy</button>
            <button type="submit" disabled={savingEditCourse} className={primary}>{savingEditCourse ? 'Đang lưu...' : 'Lưu thay đổi'}</button>
          </div>
        </form>
      )}
    </dialog>
    <dialog ref={courseDialog} onCancel={() => setSelectedCourse(null)} onClick={e => { if (e.target === courseDialog.current) setSelectedCourse(null) }} className="fixed inset-0 m-auto max-h-[90vh] w-[720px] max-w-[calc(100%-32px)] overflow-y-auto rounded-2xl border border-[#E8E3DA] bg-white p-0 text-[#1E293B] shadow-2xl backdrop:bg-[#152b46]/40">
      {selectedCourse && (
        <div>
          <div className="flex items-start justify-between border-b border-[#E8E3DA] p-6">
            <div>
              <span className="inline-block rounded-full bg-[#EAF2FC] px-2.5 py-0.5 text-xs font-semibold text-[#111111]">Chi tiết khóa học</span>
              <h2 className="mt-2 text-xl font-bold">{selectedCourse.title}</h2>
              <p className="mt-1 text-sm text-[#64748B]">Giáo viên phụ trách: <strong className="font-medium text-[#1E293B]">{selectedCourse.teacherName}</strong> ({selectedCourse.teacherEmail})</p>
              <div className="mt-2 flex flex-wrap gap-2 text-xs">
                <span className="rounded-full bg-[#EAF2FC] px-2.5 py-0.5 font-semibold text-[#111111]">{selectedCourse.totalSessions ?? 36} buổi học</span>
                {(selectedCourse.startDate || selectedCourse.endDate) && (
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-[#475569]">
                    Thời gian: {selectedCourse.startDate || '--'} → {selectedCourse.endDate || '--'}
                  </span>
                )}
              </div>
            </div>
            <button type="button" className="flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-slate-50" onClick={() => setSelectedCourse(null)} aria-label="Đóng chi tiết khóa học"><Icon name="close" /></button>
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
                <div className="overflow-hidden rounded-lg border border-[#E8E3DA]">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead className="border-b border-[#E8E3DA] bg-[#F8F6F2] text-xs text-[#64748B]">
                      <tr><th className="px-4 py-2.5 font-medium">Thứ</th><th className="px-4 py-2.5 font-medium">Khung giờ</th><th className="px-4 py-2.5 font-medium">Học viên</th><th className="px-4 py-2.5 font-medium">Trạng thái</th></tr>
                    </thead>
                    <tbody>
                      {selectedCourse.slots.map(s => (
                        <tr key={s.id} className="border-b border-[#E8E3DA] last:border-b-0">
                          <td className="px-4 py-2.5 font-medium">{s.dayOfWeek}</td>
                          <td className="px-4 py-2.5 font-mono text-xs">{s.startTime} - {s.endTime}</td>
                          <td className="px-4 py-2.5">
                            {s.status === 'AVAILABLE' || s.status === 'BOOKED' ? (
                              <select
                                aria-label={`Gán học viên cho ${s.dayOfWeek} ${s.startTime}`}
                                value={s.studentId || ''}
                                onChange={e => handleAssignStudent(s.id, e.target.value)}
                                className="rounded-lg border border-[#E8E3DA] bg-white px-2.5 py-1.5 text-xs text-[#1E293B] focus:border-[#111111]"
                              >
                                <option value="">-- Chưa có học viên --</option>
                                {students.map(st => <option key={st.id} value={st.id}>{st.fullName} ({st.email})</option>)}
                              </select>
                            ) : (
                              s.studentName || <span className="text-[#94A3B8]">Chưa có</span>
                            )}
                          </td>
                          <td className="px-4 py-2.5"><span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${SCHEDULE_STATUS_CLASS[s.status]}`}>{SCHEDULE_STATUS_LABEL[s.status]}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            {(() => {
              const adminLessons = expandCourseLessons(
                { id: selectedCourse.id, title: selectedCourse.title, teacherName: selectedCourse.teacherName },
                selectedCourse.lessons,
              )
              return (
                <div>
                  <div className="mb-4 flex items-center gap-2 border-b border-[#E8E3DA]">
                    <button
                      type="button"
                      onClick={() => setCourseDetailTab('lessons')}
                      className={`rounded-t-xl px-4 py-2 text-sm font-bold transition ${courseDetailTab === 'lessons' ? 'bg-[#036F65] text-white' : 'text-[#111111] hover:bg-[#EAF2FC]'}`}
                    >
                      Bài học ({adminLessons.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setCourseDetailTab('exercises')}
                      className={`rounded-t-xl px-4 py-2 text-sm font-bold transition ${courseDetailTab === 'exercises' ? 'bg-[#036F65] text-white' : 'text-[#111111] hover:bg-[#EAF2FC]'}`}
                    >
                      Bài tập ({adminLessons.length})
                    </button>
                  </div>
                  {adminLessons.length === 0 ? (
                    <p className="text-sm text-[#64748B]">Chưa có bài học nào.</p>
                  ) : courseDetailTab === 'lessons' ? (
                    <div className="space-y-2.5">
                      {adminLessons.map((l, idx) => {
                        const parsedSlides = safeParseJson<EduSlide[]>(l.slidesJson, [])
                        return (
                          <div key={l.id} className="rounded-lg border border-[#E8E3DA] bg-[#F8F6F2] p-3.5">
                            <div className="flex flex-col items-start gap-2">
                              <p className="text-sm font-semibold text-[#1E293B]">{idx + 1}. {l.unitTitle} — {l.title}</p>
                              {parsedSlides.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const courseTitle = selectedCourse.levelName ? `${selectedCourse.title} · ${selectedCourse.levelName}` : selectedCourse.title
                                    courseDialog.current?.close()
                                    setSelectedCourse(null)
                                    setSlidePreview({ courseTitle, lessonTitle: l.title, slides: parsedSlides })
                                  }}
                                  className="rounded-md bg-[#036F65] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#025A52]"
                                >
                                  Xem bài giảng (Slide · {parsedSlides.length})
                                </button>
                              )}
                            </div>
                            <div className="mt-2 flex flex-wrap gap-3 text-xs">
                              {l.lectureUrl && <a href={l.lectureUrl} target="_blank" rel="noreferrer" className="font-medium text-[#111111] underline">Link bài giảng</a>}
                              {l.recordUrl && <a href={l.recordUrl} target="_blank" rel="noreferrer" className="font-medium text-[#111111] underline">Record buổi học</a>}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {adminLessons.map((l, idx) => {
                        const parsedExercises = safeParseJson<EduExercise[]>(l.exercisesJson, [])
                        return (
                          <div key={l.id} className="rounded-lg border border-[#E8E3DA] bg-[#F8F6F2] p-3.5">
                            <div className="flex flex-col items-start gap-2">
                              <p className="text-sm font-semibold text-[#1E293B]">{idx + 1}. {l.unitTitle} — {l.title}</p>
                              {parsedExercises.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const courseTitle = selectedCourse.levelName ? `${selectedCourse.title} · ${selectedCourse.levelName}` : selectedCourse.title
                                    setSelectedCourse(null)
                                    setExercisePreview({ courseTitle, lessonTitle: l.title, exercises: parsedExercises })
                                  }}
                                  className="rounded-md bg-[#036F65] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#025A52]"
                                >
                                  Xem bài tập ({parsedExercises.length})
                                </button>
                              )}
                            </div>
                            <div className="mt-2 flex flex-wrap gap-2 text-xs">
                              {parsedExercises.map(ex => (
                                <span key={ex.id} className="rounded bg-[#EAF2FC] px-2 py-0.5 font-medium text-[#111111]">
                                  {ex.phase === 'PRE_CLASS' ? 'Pre-class' : 'Post-class'}: {ex.title} ({ex.questions.length} câu)
                                </span>
                              ))}
                              {l.assignmentUrl && <a href={l.assignmentUrl} target="_blank" rel="noreferrer" className="font-medium text-[#111111] underline">Link bài tập</a>}
                              {parsedExercises.length === 0 && !l.assignmentUrl && <span className="text-[#94A3B8]">Chưa có bài tập</span>}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })()}
          </div>
          <div className="flex justify-between border-t border-[#E8E3DA] bg-[#F8F6F2] px-6 py-4">
            <button type="button" onClick={() => handleDeleteCourse(selectedCourse)} className="inline-flex min-h-11 items-center justify-center rounded-lg border border-red-200 bg-white px-4 text-sm font-semibold text-red-600 hover:bg-red-50">Xóa khóa học</button>
            <button type="button" className={secondary} onClick={() => setSelectedCourse(null)}>Đóng</button>
          </div>
        </div>
      )}
    </dialog>
    {
      slidePreview && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#111111]/60 p-4">
          <div className="w-full max-w-4xl">
            <EduConnectSlideViewer
              courseOrLevelName={slidePreview.courseTitle}
              lessonTitle={slidePreview.lessonTitle}
              slides={slidePreview.slides}
              onClose={() => setSlidePreview(null)}
            />
          </div>
        </div>
      )
    }
    {
      exercisePreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/60 p-4">
          <div className="w-full max-w-4xl">
            <EduConnectExerciseViewer
              courseOrLevelName={exercisePreview.courseTitle}
              lessonTitle={exercisePreview.lessonTitle}
              exercises={exercisePreview.exercises}
              readOnly
              onClose={() => setExercisePreview(null)}
            />
          </div>
        </div>
      )
    }
    {notice && <div role="status" className="fixed bottom-6 right-6 z-50 flex max-w-[440px] items-start gap-3 rounded-xl border border-[#C7DEDB] bg-white p-4 text-sm shadow-lg"><Icon name="check" className="shrink-0 text-[#111111]" /><span>{notice}</span><button aria-label="Đóng thông báo" onClick={() => setNotice('')} className="-my-2 flex size-9 shrink-0 items-center justify-center"><Icon name="close" size={16} /></button></div>}
  </div >
}

function SectionTitle({ number, title, description }: { number: string; title: string; description: string }) { return <div className="flex items-center gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#EAF2FC] text-sm font-semibold text-[#111111]">{number}</span><div><h2 className="text-base font-semibold">{title}</h2><p className="mt-1 text-sm text-[#64748B]">{description}</p></div></div> }
