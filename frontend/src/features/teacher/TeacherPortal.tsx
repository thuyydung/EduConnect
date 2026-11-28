import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { EduConnectLogo } from '../../components/common/EduConnectLogo'
import { useAuth } from '../../contexts/AuthContext'
import { apiRequest } from '../../services/apiClient'

interface TeacherCourse {
  id: string
  title: string
  description?: string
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
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/></>,
    plus: <path d="M12 5v14M5 12h14"/>,
    users: <><circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6M18 15a5 5 0 0 1 3 5"/></>,
    book: <><path d="M12 5v16M12 5C8 2 3 3 2 4v15c3-2 7-1 10 2 3-3 7-4 10-2V4c-3-2-7-1-10 1Z"/></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></>,
    arrow: <path d="M5 12h14m-5-5 5 5-5 5"/>,
    chevron: <path d="m9 5 7 7-7 7"/>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    video: <><rect x="3" y="5" width="12" height="14" rx="2"/><path d="m15 10 6-4v12l-6-4"/></>,
    user: <><circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/></>,
    logout: <><path d="M9 4H4v16h5M10 12h11m-4-4 4 4-4 4"/></>,
    search: <><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></>,
    file: <><path d="M14 3H5v18h14V8l-5-5Z M14 3v5h5M8 12h8M8 16h5"/></>,
    upload: <><path d="M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5"/></>,
    mic: <><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8"/></>,
    record: <><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/></>,
    send: <><path d="m3 3 19 9-19 9 4-9-4-9Zm4 9h15"/></>,
    shield: <><path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z"/><path d="m8 12 3 3 5-6"/></>,
    help: <><circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 3v2M12 17h.01"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
    trash: <><path d="M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14"/></>,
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

const field = 'w-full rounded-lg border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-600 placeholder:text-slate-500'
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#0B58A6] px-5 text-sm font-semibold text-white hover:bg-[#084681] transition-colors disabled:opacity-60'

function Empty({ title, description, icon = 'calendar' }: { title: string; description?: string; icon?: string }) {
  return <div className="flex flex-col items-center justify-center px-5 py-10 text-center"><div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200 bg-[#F8FAFC] text-slate-400"><Icon name={icon} size={25}/></div><p className="text-sm font-medium text-slate-600">{title}</p>{description && <p className="mt-2 max-w-72 text-sm leading-6 text-slate-500">{description}</p>}</div>
}

function Card({ children, className = '' }: { children: ReactNode; className?: string }) { return <section className={`rounded-2xl border border-[#E2E8F0] bg-white ${className}`}>{children}</section> }
function Heading({ title, subtitle, action }: { title: string; subtitle: string; action?: ReactNode }) { return <div className="mb-7 flex flex-wrap items-center justify-between gap-4"><div><h1 className="text-[26px] font-bold tracking-[-0.8px] text-slate-800">{title}</h1><p className="mt-2 text-sm text-slate-500">{subtitle}</p></div>{action}</div> }

function TeacherPortal({ onLogout }: { onLogout?: () => void }) {
  const { user: currentUser } = useAuth()
  const [page, setPage] = useState(0)
  const [notice, setNotice] = useState('')
  const [courses, setCourses] = useState<TeacherCourse[]>([])
  const [schedules, setSchedules] = useState<TeacherScheduleSlot[]>([])
  const [savingSlot, setSavingSlot] = useState(false)

  // Schedule registration form
  const [courseId, setCourseId] = useState('')
  const [dayOfWeek, setDayOfWeek] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [note, setNote] = useState('')

  const [month, setMonth] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const [selected, setSelected] = useState(new Date().getDate())
  const [tab, setTab] = useState('Chat')
  const [mic, setMic] = useState(false)
  const [camera, setCamera] = useState(false)
  const [messages, setMessages] = useState<string[]>([])
  const [draft, setDraft] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [attendance, setAttendance] = useState('')
  const upload = useRef<HTMLInputElement>(null)

  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const offset = (month.getDay() + 6) % 7

  useEffect(() => {
    let active = true
    async function loadTeacherData() {
      try {
        const [courseList, scheduleList] = await Promise.all([
          apiRequest<TeacherCourse[]>('/teacher/courses'),
          apiRequest<TeacherScheduleSlot[]>('/teacher/schedules'),
        ])
        if (active) {
          setCourses(courseList)
          setSchedules(scheduleList)
        }
      } catch (err) {
        if (active) setNotice(err instanceof Error ? err.message : 'Không tải được dữ liệu giảng dạy.')
      }
    }
    loadTeacherData()
    return () => { active = false }
  }, [])

  function navigate(index: number) { setPage(index); setNotice('') }
  function changeMonth(delta: number) { setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1)); setSelected(1) }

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

  const bookedSlots = schedules.filter(s => s.status === 'BOOKED')
  const completedSlots = schedules.filter(s => s.status === 'COMPLETED')
  const nextBookedSlot = bookedSlots[0]
  const activeWeekdays = new Set(schedules.filter(s => s.status !== 'CANCELLED').map(s => s.dayOfWeek))
  const selectedDayName = JS_DAY_TO_VN[new Date(month.getFullYear(), month.getMonth(), selected).getDay()]
  const selectedDaySlots = schedules.filter(s => s.dayOfWeek === selectedDayName && s.status !== 'CANCELLED')

  const calendar = <Card className="overflow-hidden">
    <div className="flex items-center justify-between border-b border-slate-100 px-5 py-5"><h2 className="font-semibold">Lịch dạy của tôi</h2><span className="rounded-md bg-blue-50 p-2 text-[#0B58A6]"><Icon name="calendar" size={18}/></span></div>
    <div className="p-5">
      <div className="mb-5 flex items-center justify-between">
        <button aria-label="Tháng trước" className="flex h-11 w-9 items-center justify-center rounded-lg hover:bg-slate-50" onClick={() => changeMonth(-1)}><Icon name="chevron" size={16} className="rotate-180"/></button>
        <span className="text-sm font-semibold">Tháng {month.getMonth() + 1}, {month.getFullYear()}</span>
        <button aria-label="Tháng sau" className="flex h-11 w-9 items-center justify-center rounded-lg hover:bg-slate-50" onClick={() => changeMonth(1)}><Icon name="chevron" size={16}/></button>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {['T2','T3','T4','T5','T6','T7','CN'].map(d => <span key={d} className="pb-3 text-xs font-medium text-slate-500">{d}</span>)}
        {Array.from({length: offset}, (_, i) => <span key={`blank${i}`}/>)}
        {Array.from({length: days}, (_, i) => {
          const dayNum = i + 1
          const dayName = JS_DAY_TO_VN[new Date(month.getFullYear(), month.getMonth(), dayNum).getDay()]
          const hasSlot = activeWeekdays.has(dayName)
          return (
            <button key={i} onClick={() => setSelected(dayNum)} aria-pressed={selected === dayNum} className={`relative mx-auto flex h-10 w-full max-w-10 flex-col items-center justify-center rounded-lg text-sm ${selected === dayNum ? 'bg-[#0B58A6] font-semibold text-white' : 'text-slate-600 hover:bg-blue-50'}`}>
              <span>{dayNum}</span>
              {hasSlot && <span className={`mt-0.5 h-1 w-1 rounded-full ${selected === dayNum ? 'bg-white' : 'bg-[#0B58A6]'}`}/>}
            </button>
          )
        })}
      </div>
      <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500"><span className="h-2 w-2 rounded-full bg-[#0B58A6]"/>Ngày có lịch dạy<span className="ml-auto">{selectedDayName}</span></div>
    </div>
    <div className="border-t border-slate-200 px-5 pb-5 pt-5">
      <div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-semibold">Lịch {selectedDayName} ({String(selected).padStart(2,'0')}/{String(month.getMonth()+1).padStart(2,'0')})</h3><span className="rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-500">{selectedDaySlots.length} buổi</span></div>
      {selectedDaySlots.length === 0 ? <Empty title="Chưa có buổi dạy nào trong ngày" icon="clock"/> : (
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

  return <div className="min-h-screen bg-[#F4F7FA] text-[#1E293B]">
    <aside className="fixed inset-y-0 left-0 z-30 flex w-[244px] flex-col border-r border-[#E2E8F0] bg-white max-lg:w-20"><a href="#" onClick={e => {e.preventDefault(); navigate(0)}} className="flex h-[88px] items-center px-7 max-lg:px-5" aria-label="EduConnect - Trang tổng quan"><span className="max-lg:hidden"><EduConnectLogo subtitle="Giáo viên" /></span><span className="hidden max-lg:inline-flex"><EduConnectLogo compact /></span></a><div className="px-5 pt-7 max-lg:px-2"><p className="mb-4 px-3 text-xs font-semibold tracking-widest text-slate-500 max-lg:hidden">KHÔNG GIAN GIẢNG DẠY</p><nav className="space-y-2">{nav.map((item,i) => <button key={item.label} title={item.label} onClick={() => navigate(i)} className={`flex min-h-12 w-full items-center gap-3 rounded-lg px-3 text-left text-sm ${page === i ? 'bg-[#EBF4FF] font-semibold text-[#0B58A6]' : 'text-slate-600 hover:bg-slate-50'}`}><Icon name={item.icon}/><span className="max-lg:hidden">{item.label}</span>{page===i && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#0B58A6] max-lg:hidden"/>}</button>)}</nav></div><div className="mt-auto p-5 max-lg:p-2"><div className="mb-5 rounded-xl border border-blue-100 bg-[#F4F8FE] p-4 max-lg:hidden"><span className="text-[#0B58A6]"><Icon name="help" size={23}/></span><p className="mt-3 text-sm font-semibold">Bạn cần hỗ trợ?</p><p className="mt-1 text-sm leading-5 text-slate-500">Luôn sẵn sàng đồng hành cùng bạn.</p><button onClick={() => setNotice('Vui lòng liên hệ quản trị viên của nền tảng để được hỗ trợ.')} className="mt-3 flex min-h-11 items-center gap-2 text-sm font-semibold text-[#0B58A6]">Trung tâm trợ giúp <Icon name="arrow" size={16}/></button></div><button onClick={() => onLogout && onLogout()} className="flex min-h-12 w-full items-center gap-3 border-t border-slate-100 px-3 pt-3 text-sm font-medium text-red-500"><Icon name="logout"/><span className="max-lg:hidden">Đăng xuất</span></button></div></aside>
    <div className="ml-[244px] max-lg:ml-20"><header className="flex h-[88px] items-center justify-between border-b border-[#E2E8F0] bg-white px-9 max-sm:px-4"><div className="flex items-center gap-2 text-sm text-slate-500"><span>Không gian giáo viên</span><Icon name="chevron" size={13}/><span className="font-medium text-slate-800 max-sm:hidden">{page===5 ? 'Phòng dạy 1:1' : nav[page].label}</span></div><div className="flex items-center gap-5"><button onClick={() => setNotice('Bạn chưa có thông báo mới.')} aria-label="Thông báo: 0" className="relative flex h-11 w-11 items-center justify-center text-slate-500"><Icon name="bell" size={22}/><span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full border-2 border-white bg-[#0B58A6] text-xs text-white">0</span></button><div className="flex items-center gap-3 border-l border-slate-200 pl-5"><div className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-[#EBF4FF] text-sm font-bold text-[#0B58A6]">{(currentUser?.fullName || 'G').charAt(0).toUpperCase()}</div><div className="max-sm:hidden"><p className="text-sm font-semibold">{currentUser?.fullName || 'Giáo viên'}</p><p className="mt-1 text-xs text-slate-500">{currentUser?.email || 'Giáo viên'}</p></div></div></div></header>
    <main className="mx-auto max-w-[1600px] p-9 max-xl:p-6 max-sm:p-4">
      {notice && <div role="status" className="mb-5 flex items-center justify-between gap-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-[#0B58A6]">{notice}<button className="min-h-11 min-w-11 font-semibold" aria-label="Đóng thông báo" onClick={() => setNotice('')}>×</button></div>}
      {(page===0 || page===2) && <><Heading title={page===0 ? 'Trang tổng quan' : 'Lịch dạy của tôi'} subtitle="Sẵn sàng cho những giờ học đầy cảm hứng cùng học viên." action={<button className={primary} onClick={() => navigate(1)}><Icon name="plus" size={18}/>Đăng ký lịch dạy</button>}/><div className="grid grid-cols-[minmax(0,1fr)_338px] items-start gap-6 max-xl:grid-cols-1"><div className="space-y-6"><section className="relative overflow-hidden rounded-2xl bg-[#0B58A6] p-7 text-white"><svg className="pointer-events-none absolute -right-10 -top-14 h-80 w-80 text-white/5" viewBox="0 0 300 300" fill="none" aria-hidden="true"><circle cx="200" cy="100" r="130" stroke="currentColor" strokeWidth="35"/><circle cx="200" cy="100" r="190" stroke="currentColor" strokeWidth="20"/></svg><div className="relative"><div className="mb-7 flex items-center justify-between"><span className="flex items-center gap-2 text-xs font-semibold tracking-wider"><span className="h-2 w-2 rounded-full bg-blue-200"/>BUỔI DẠY 1:1 TIẾP THEO</span><span className="rounded-full border border-white/25 px-3 py-1.5 text-xs">{nextBookedSlot ? 'Đã có lịch' : 'Chưa có lịch'}</span></div><h2 className="text-2xl font-semibold tracking-tight">{nextBookedSlot?.studentName || 'Chưa có học viên đặt lịch'}</h2><p className="mt-2 text-sm text-blue-100">{nextBookedSlot ? nextBookedSlot.courseTitle : 'Các khung giờ bạn mở sẽ xuất hiện để học viên đặt'}</p><div className="my-6 flex items-center gap-2 text-sm text-blue-100"><Icon name="calendar" size={17}/>{nextBookedSlot ? `${nextBookedSlot.dayOfWeek} · ${nextBookedSlot.startTime} - ${nextBookedSlot.endTime}` : 'Chưa có khung giờ được đặt'}</div><div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/20 pt-5"><span className="text-sm text-blue-100">Không gian kết nối, khơi nguồn tri thức.</span><button onClick={() => navigate(5)} className="flex min-h-11 items-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-[#0B58A6]"><Icon name="video" size={17}/>Vào lớp dạy<Icon name="arrow" size={16}/></button></div></div></section><div className="grid grid-cols-3 gap-4 max-sm:grid-cols-1">{[{label:'Tổng khung giờ mở',value:schedules.length,icon:'calendar',unit:'khung giờ'}, {label:'Đã có học viên đặt',value:bookedSlots.length,icon:'users',unit:'buổi dạy'}, {label:'Buổi đã hoàn thành',value:completedSlots.length,icon:'clock',unit:'buổi dạy'}].map(s => <Card key={s.label} className="p-5"><div className="mb-4 flex items-center justify-between"><span className="rounded-lg bg-blue-50 p-2 text-[#0B58A6]"><Icon name={s.icon} size={19}/></span><span className="text-xs text-slate-500">Đồng bộ Supabase</span></div><p className="text-sm text-slate-500">{s.label}</p><p className="mt-2 text-3xl font-semibold">{s.value} <span className="text-xs font-normal text-slate-500">{s.unit}</span></p></Card>)}</div><Card><div className="flex items-center justify-between border-b border-slate-100 px-6 py-5"><h2 className="font-semibold">Lịch dạy sắp tới ({bookedSlots.length})</h2><button onClick={() => navigate(1)} className="flex min-h-11 items-center gap-2 text-sm font-medium text-[#0B58A6]">Quản lý khung giờ<Icon name="arrow" size={16}/></button></div>{bookedSlots.length === 0 ? <><Empty title="Chưa có lịch dạy nào được học viên đặt" description="Đăng ký khung giờ trống hoặc chờ học viên chọn lịch của bạn."/><div className="flex justify-center pb-6"><button onClick={() => navigate(1)} className="flex min-h-11 items-center gap-2 rounded-lg border border-blue-200 px-4 text-sm font-semibold text-[#0B58A6]"><Icon name="plus" size={17}/>Đăng ký lịch ngay</button></div></> : <div className="divide-y divide-slate-100">{bookedSlots.map(s => <div key={s.id} className="flex flex-wrap items-center justify-between gap-4 px-6 py-4"><div><p className="font-semibold text-[#1E293B]">{s.courseTitle}</p><p className="mt-1 text-xs text-slate-500">Học viên: <strong className="text-slate-700">{s.studentName}</strong> · {s.dayOfWeek} ({s.startTime} - {s.endTime})</p></div><button onClick={() => navigate(5)} className="rounded-lg bg-[#EBF4FF] px-3.5 py-2 text-xs font-semibold text-[#0B58A6] hover:bg-blue-100">Vào lớp 1:1</button></div>)}</div>}</Card></div><div className="space-y-5">{calendar}<div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-[#EBF4FF] p-4"><span className="mt-0.5 text-[#0B58A6]"><Icon name="shield" size={20}/></span><div><p className="text-sm font-semibold text-[#0B58A6]">Dạy học cùng EduConnect</p><p className="mt-1 text-sm leading-6 text-slate-600">Kiểm tra micro và camera trước khi bắt đầu buổi dạy để có trải nghiệm tốt nhất.</p></div></div></div></div></>}
      {page===1 && <><Heading title="Đăng ký lịch dạy" subtitle="Chủ động sắp xếp thời gian, kết nối với học viên."/><Card className="mb-6 p-6"><h2 className="mb-6 font-semibold">Thông tin lịch dạy</h2><form onSubmit={handleCreateSchedule}><div className="grid grid-cols-2 gap-5 max-sm:grid-cols-1"><label className="space-y-2 text-sm font-medium">Khóa học / Môn dạy<select required className={`${field} mt-2`} value={courseId} onChange={e => setCourseId(e.target.value)}><option value="" disabled>Chọn khóa học phụ trách</option>{courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label><label className="text-sm font-medium">Ngày / Thứ<select required className={`${field} mt-2`} value={dayOfWeek} onChange={e => setDayOfWeek(e.target.value)}><option value="" disabled>Chọn thứ</option>{DAYS_OF_WEEK.map(d=><option key={d} value={d}>{d}</option>)}</select></label><label className="text-sm font-medium">Từ giờ<input aria-label="Từ giờ" type="time" required value={startTime} onChange={e => setStartTime(e.target.value)} className={`${field} mt-2`}/></label><label className="text-sm font-medium">Đến giờ<input aria-label="Đến giờ" type="time" required min={startTime || undefined} value={endTime} onChange={e => setEndTime(e.target.value)} className={`${field} mt-2`}/></label><label className="col-span-full text-sm font-medium">Ghi chú<textarea value={note} onChange={e => setNote(e.target.value)} className={`${field} mt-2 resize-none`} rows={3} placeholder="Nhập ghi chú cho lịch dạy..."/></label></div><div className="mt-5 flex items-center justify-between">{courses.length === 0 && <span className="text-xs text-amber-700">Bạn chưa được Admin phân công khóa học nào.</span>}<button disabled={savingSlot || courses.length === 0} className={`${primary} ml-auto`}><Icon name="plus" size={18}/>{savingSlot ? 'Đang lưu...' : 'Đăng ký lịch dạy'}</button></div></form></Card><Card><h2 className="border-b border-slate-200 p-6 font-semibold">Lịch dạy đã đăng ký <span className="ml-2 text-sm text-slate-500">({schedules.length})</span></h2><div className="overflow-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead className="bg-slate-50 text-slate-500"><tr>{['Khóa học','Ngày/Thứ','Khung giờ','Học viên','Trạng thái','Thao tác'].map(h=><th key={h} className="px-6 py-4 font-medium">{h}</th>)}</tr></thead><tbody>{schedules.length === 0 ? <tr><td colSpan={6}><Empty title="Chưa có lịch dạy nào được đăng ký" description="Lịch dạy của bạn sẽ xuất hiện tại đây."/></td></tr> : schedules.map(s => <tr key={s.id} className="border-t border-slate-100"><td className="px-6 py-3.5 font-medium">{s.courseTitle}</td><td className="px-6 py-3.5">{s.dayOfWeek}</td><td className="px-6 py-3.5 font-mono text-xs">{s.startTime} - {s.endTime}</td><td className="px-6 py-3.5">{s.studentName || <span className="text-slate-400">Chưa có</span>}</td><td className="px-6 py-3.5"><span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_CLASS[s.status]}`}>{STATUS_LABEL[s.status]}</span></td><td className="px-6 py-3.5"><div className="flex items-center gap-1.5">{s.status === 'BOOKED' && <button type="button" title="Đánh dấu hoàn thành" onClick={() => handleCompleteSlot(s.id)} className="flex size-8 items-center justify-center rounded-lg border border-slate-200 text-emerald-600 hover:bg-emerald-50"><Icon name="check" size={15}/></button>}{(s.status === 'AVAILABLE' || s.status === 'CANCELLED') && <button type="button" title="Xóa khung giờ" onClick={() => handleDeleteSlot(s.id)} className="flex size-8 items-center justify-center rounded-lg border border-slate-200 text-red-600 hover:bg-red-50"><Icon name="trash" size={15}/></button>}</div></td></tr>)}</tbody></table></div></Card></>}
      {(page===3 || page===4) && <><Heading title={page===3 ? 'Quản lý học viên' : 'Bài giảng & Điểm số'} subtitle="Theo dõi quá trình học tập và đồng hành cùng học viên."/><Card className="mb-6 p-5"><div className="grid grid-cols-3 gap-4 max-sm:grid-cols-1"><select aria-label="Chọn khóa học" className={field}><option>[Chọn khóa học]</option></select><select aria-label="Chọn học viên" className={field}><option>[Chọn học viên]</option></select><div className="relative"><Icon name="search" className="absolute left-3 top-3.5 text-slate-400" size={18}/><input aria-label="Tìm kiếm học viên" className={`${field} pl-10`} placeholder="Tìm kiếm học viên..."/></div></div></Card><div className="grid grid-cols-[minmax(0,1fr)_320px] gap-6 max-xl:grid-cols-1"><div className="space-y-6"><Card className="overflow-hidden"><div className="border-b border-slate-200 p-5 font-semibold">Danh sách học viên <span className="ml-2 text-sm text-slate-500">(0)</span></div><div className="overflow-auto"><table className="w-full min-w-[610px] text-left text-sm"><thead className="bg-slate-50 text-slate-500"><tr>{['Học viên','Buổi học','Điểm danh','Bài tập đã nộp','Điểm số','Thao tác'].map(h=><th className="px-4 py-4 font-medium" key={h}>{h}</th>)}</tr></thead><tbody><tr><td colSpan={6}><Empty title="Chưa có dữ liệu học viên" description="Chọn khóa học và học viên để xem thông tin." icon="users"/></td></tr></tbody></table></div></Card><Card><h2 className="flex items-center gap-2 border-b border-slate-200 p-5 font-semibold"><Icon name="book" size={19}/>Xem bài giảng</h2><div className="m-5 flex min-h-52 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-sm text-slate-500"><Icon name="file" size={32}/><p className="mt-4">[Khung hiển thị bài giảng]</p></div></Card></div><Card className="self-start p-5"><h2 className="border-b border-slate-100 pb-5 font-semibold leading-6">Cập nhật Điểm danh & Chấm điểm</h2><form className="mt-5 space-y-5" onSubmit={e=>{e.preventDefault();setNotice('Vui lòng chọn học viên và buổi học trước khi lưu kết quả.')}}><fieldset><legend className="mb-2 text-sm font-medium">Điểm danh</legend><div className="flex gap-6">{['Có mặt','Vắng'].map(t=><label key={t} className="flex min-h-11 items-center gap-2 text-sm"><input type="radio" name="attendance" checked={attendance===t} onChange={()=>setAttendance(t)} className="h-4 w-4 accent-[#0B58A6]"/>{t}</label>)}</div></fieldset><div><p className="mb-2 text-sm font-medium">Bài tập đã nộp</p><div className="flex min-h-24 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3 text-sm text-slate-500">[Xem bài làm học viên]</div></div><label className="block text-sm font-medium">Điểm số<input type="number" min="0" max="10" step="0.1" placeholder="Nhập điểm số" className={`${field} mt-2`}/></label><label className="block text-sm font-medium">Nhận xét buổi học<textarea rows={4} className={`${field} mt-2 resize-none`} placeholder="Nhập nhận xét..."/></label><button className={`${primary} w-full`}>Lưu kết quả</button><p className="text-center text-xs leading-5 text-slate-500">Chưa có học viên được chọn</p></form></Card></div></>}
      {page===5 && <><Heading title="Phòng dạy 1:1" subtitle={nextBookedSlot ? `${nextBookedSlot.courseTitle} · ${nextBookedSlot.studentName}` : 'Phòng dạy trực tuyến'} action={<span className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm text-slate-500"><span className="h-2 w-2 rounded-full bg-slate-400"/>Chưa kết nối</span>}/><div className="grid grid-cols-[minmax(0,1fr)_320px] gap-5 max-xl:grid-cols-1"><div><div className="relative flex min-h-[480px] items-center justify-center rounded-2xl bg-[#172434] text-slate-300"><div className="text-center"><div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-white/5"><Icon name="user" size={36}/></div><p>[Camera Học viên]</p><p className="mt-3 text-sm text-slate-400">Đang chờ học viên tham gia</p></div><span className="absolute left-5 top-5 rounded-lg bg-black/20 px-3 py-2 text-sm">Phòng dạy 1:1</span><div className="absolute bottom-5 right-5 flex h-32 w-44 flex-col items-center justify-center gap-3 rounded-xl border border-slate-600 bg-[#243447]"><Icon name="video" size={25}/><span className="text-xs">[Camera Giáo viên]</span></div></div><Card className="mt-4 flex flex-wrap items-center justify-center gap-3 p-4">{[{icon:'mic',label:mic?'Tắt mic':'Bật mic',active:mic,action:()=>{setMic(!mic);setNotice('Chưa kết nối thiết bị. Trạng thái micro chỉ áp dụng cho giao diện xem trước.')}},{icon:'video',label:camera?'Tắt camera':'Bật camera',active:camera,action:()=>{setCamera(!camera);setNotice('Chưa kết nối thiết bị. Không có hình ảnh camera được truyền.')}},{icon:'upload',label:'Chia sẻ file',active:false,action:()=>{setTab('Chia sẻ tài liệu');upload.current?.click()}},{icon:'record',label:'Ghi hình',active:false,action:()=>setNotice('Chưa có kết nối buổi dạy. Không thể bắt đầu ghi hình.')}].map(b=><button key={b.icon} aria-pressed={b.active} onClick={b.action} className={`flex min-h-14 min-w-16 flex-col items-center justify-center gap-1.5 rounded-lg px-2 text-xs ${b.active?'bg-blue-50 text-[#0B58A6]':'text-slate-600 hover:bg-slate-50'}`}><Icon name={b.icon}/>{b.label}</button>)}<button className="ml-auto min-h-11 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700" onClick={()=>{setMic(false);setCamera(false);navigate(0)}}>Kết thúc buổi dạy</button></Card><p className="mt-4 flex items-center gap-2 text-sm text-slate-500"><Icon name="shield" size={16}/>Bản xem trước giao diện · Chưa kết nối P2P / Socket</p></div><Card className="flex min-h-[590px] flex-col overflow-hidden"><div role="tablist" aria-label="Nội dung phòng dạy" className="flex border-b border-slate-200">{['Chat','Chia sẻ tài liệu'].map(t=><button role="tab" aria-selected={tab===t} key={t} onClick={()=>setTab(t)} className={`min-h-14 flex-1 border-b-2 px-3 text-sm font-medium ${tab===t?'border-[#0B58A6] text-[#0B58A6]':'border-transparent text-slate-500'}`}>{t}</button>)}</div><input ref={upload} type="file" multiple aria-label="Tải tài liệu" className="hidden" onChange={e=>setFiles(f=>[...f,...Array.from(e.target.files||[])])}/>{tab==='Chat'?<><div role="tabpanel" className="flex flex-1 flex-col p-4">{messages.length===0?<div className="my-auto"><Empty title="Chưa có tin nhắn" description="Tin nhắn trong phiên xem trước chỉ hiển thị trên thiết bị này." icon="send"/></div>:messages.map((m,i)=><p className="mb-3 ml-5 self-end break-all rounded-xl rounded-br-sm bg-blue-50 px-4 py-3 text-sm text-[#0B58A6]" key={i}>{m}</p>)}</div><form className="flex gap-2 border-t border-slate-200 p-4" onSubmit={e=>{e.preventDefault();if(draft.trim()){setMessages(m=>[...m,draft.trim()]);setDraft('')}}}><input aria-label="Tin nhắn" placeholder="Nhập tin nhắn..." value={draft} onChange={e=>setDraft(e.target.value)} className={`${field} min-w-0`}/><button aria-label="Gửi tin nhắn" className={`${primary} px-3`}><Icon name="send" size={18}/></button></form></>:<div role="tabpanel" className="p-4"><button onClick={()=>upload.current?.click()} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();setFiles(f=>[...f,...Array.from(e.dataTransfer.files)])}} className="flex min-h-40 w-full flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-blue-300 bg-blue-50 p-4 text-sm text-[#0B58A6]"><Icon name="upload" size={28}/>Kéo thả hoặc chọn tài liệu</button>{files.length===0?<Empty title="Chưa có tài liệu được chia sẻ" icon="file"/>:files.map((f,i)=><div className="mt-3 flex items-center gap-2 rounded-lg border border-slate-200 p-3 text-sm" key={i}><Icon name="file"/><span className="min-w-0 flex-1 truncate">{f.name}</span><button aria-label={`Xóa ${f.name}`} className="min-h-11 min-w-11 text-red-600" onClick={()=>setFiles(fs=>fs.filter((_,j)=>j!==i))}>×</button></div>)}<p className="mt-4 text-xs leading-5 text-slate-500">Tài liệu chỉ được chọn trong phiên hiện tại, chưa được tải lên hoặc gửi đến học viên.</p></div>}</Card></div></>}
      <footer className="mt-8 flex flex-wrap justify-between gap-3 border-t border-slate-200 pt-5 text-xs text-slate-500"><span>EduConnect · Không gian giảng dạy của bạn</span><span>Cùng kiến tạo những giờ học ý nghĩa.</span></footer>
    </main></div>
  </div>
}
export default TeacherPortal
