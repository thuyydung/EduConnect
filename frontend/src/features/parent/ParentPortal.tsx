import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { EduConnectLogo } from '../../components/common/EduConnectLogo';
import { BackButton } from '../../components/common/BackButton';
import { SupportChatbot } from '../../components/common/SupportChatbot';
import { apiRequest } from '../../services/apiClient';
import { usePageNavigation } from '../../hooks/usePageNavigation';
import { useAutoRefresh } from '../../hooks/useAutoRefresh';

type IconName = 'chart' | 'book' | 'settings' | 'logout' | 'bell' | 'chevron' | 'calendar' | 'search' | 'users' | 'arrow' | 'check' | 'clock' | 'message' | 'close' | 'upload' | 'shield';
function Icon({ name, className = '' }: { name: IconName; className?: string }) {
  const paths: Record<IconName, React.ReactNode> = {
    chart: <><path d="M4 4v16h16M8 15v-4m5 4V7m5 8v-6" /></>,
    book: <><rect x="5" y="3" width="15" height="18" rx="2" /><path d="M5 17h15M9 7h7M9 11h5" /></>,
    settings: <><path d="m9 3-1 3-3 1 1 3-2 2 2 2-1 3 3 1 1 3h6l1-3 3-1-1-3 2-2-2-2 1-3-3-1-1-3Z" /><circle cx="12" cy="12" r="3" /></>,
    logout: <><path d="M10 4H5v16h5m5-12 4 4-4 4m-6-4h10" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></>,
    chevron: <path d="m8 10 4 4 4-4" />,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M7 3v4m10-4v4M3 11h18" /></>,
    search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></>,
    users: <><circle cx="10" cy="8" r="3" /><path d="M4 21v-3a6 6 0 0 1 12 0v3m1-16a3 3 0 0 1 0 6m2 4a5 5 0 0 1 2 4" /></>,
    arrow: <path d="M5 12h14m-5-5 5 5-5 5" />,
    check: <><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    message: <><path d="M21 14a3 3 0 0 1-3 3H9l-6 4V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3Z" /><path d="M7 8h10M7 12h6" /></>,
    close: <path d="m6 6 12 12M6 18 18 6" />,
    upload: <><path d="M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6" /></>,
    shield: <><path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6Z" /><path d="m8 12 3 3 5-6" /></>,
  };
  return <svg className={`h-5 w-5 shrink-0 ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

const nav = [
  { title: 'Thống kê chất lượng', icon: 'chart' },
  { title: 'Bảng điểm bài tập', icon: 'book' },
  { title: 'Cài đặt tài khoản', icon: 'settings' },
] as const;
const control = 'min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-600 outline-none focus-visible:ring-2 focus-visible:ring-[#267B75]';
const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-teal-600';
const card = 'rounded-2xl border border-[#DCE9E7] bg-white shadow-[0_6px_20px_rgba(28,80,75,0.04)]';
const kpis: { title: string; value: string; icon: IconName; color: string }[] = [
  { title: 'Tỷ lệ chuyên cần', value: '--%', icon: 'users', color: 'bg-teal-50 text-[#267B75]' },
  { title: 'Tiến độ khóa học', value: '--%', icon: 'chart', color: 'bg-violet-50 text-violet-700' },
  { title: 'Điểm bài tập trung bình', value: '--', icon: 'book', color: 'bg-amber-50 text-amber-700' },
  { title: 'Số buổi đã hoàn thành', value: '0', icon: 'check', color: 'bg-emerald-50 text-emerald-700' },
];
const initialProfile = { name: '', email: '', phone: '', notifications: true };

function EmptyState({ icon, title, description }: { icon: IconName; title: string; description: string }) {
  return <div className="flex flex-col items-center text-center">
    <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-500"><Icon name={icon} className="h-6 w-6" /></div>
    <p className="text-sm font-semibold text-slate-700">{title}</p>
    <p className="mt-2 max-w-sm text-sm leading-6 text-slate-500">{description}</p>
  </div>;
}

export default function ParentPortal({ onLogout }: { onLogout?: () => void }) {
  const { page, navigate: navigatePage, goBack, canGoBack } = usePageNavigation(0);
  const [notifications, setNotifications] = useState(false);
  const [saved, setSaved] = useState('');
  const [profile, setProfile] = useState(() => {
    try { return { ...initialProfile, ...JSON.parse(localStorage.getItem('parent-settings') || '{}') }; }
    catch { return initialProfile; }
  });
  const [avatar, setAvatar] = useState('');
  const [avatarError, setAvatarError] = useState(false);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [signedOut, setSignedOut] = useState(false);
  const [children, setChildren] = useState<{ id: string; fullName: string; email: string }[]>([]);
  const [childId, setChildId] = useState('');
  const [childData, setChildData] = useState<{ courses: any[]; attendance: any[]; submissions: any[] }>({ courses: [], attendance: [], submissions: [] });
  const [backendError, setBackendError] = useState('');
  const detail = useRef<HTMLDialogElement>(null);
  const logout = useRef<HTMLDialogElement>(null);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    apiRequest<{ id: string; fullName: string; email: string }[]>('/parent/children')
      .then(items => { setChildren(items); setChildId(items[0]?.id || ''); })
      .catch(error => setBackendError(error instanceof Error ? error.message : 'Không tải được danh sách học viên.'));
  }, []);
  const loadChildData = async (targetChildId: string, silent = false) => {
    if (!targetChildId) return;
    try {
      const [courses, attendance, submissions] = await Promise.all([
        apiRequest<any[]>(`/parent/children/${targetChildId}/courses`),
        apiRequest<any[]>(`/parent/children/${targetChildId}/attendance`),
        apiRequest<any[]>(`/parent/children/${targetChildId}/submissions`),
      ]);
      setChildData({ courses, attendance, submissions });
    } catch (error) {
      if (!silent) {
        setBackendError(error instanceof Error ? error.message : 'Không tải được tiến độ học.');
      }
    }
  };

  useEffect(() => {
    void loadChildData(childId);
  }, [childId]);

  useAutoRefresh(() => loadChildData(childId, true), 5000, Boolean(childId));
  const presentCount = childData.attendance.filter(a => a.present).length;
  const attendanceRate = childData.attendance.length ? `${Math.round(presentCount / childData.attendance.length * 100)}%` : '--%';
  const progressRate = childData.courses.length ? `${Math.round(childData.courses.reduce((sum, c) => sum + (c.totalSessions ? c.completedSessions / c.totalSessions : 0), 0) / childData.courses.length * 100)}%` : '--%';
  const scoredSubmissions = childData.submissions.filter(s => s.score != null);
  const averageScore = scoredSubmissions.length ? (scoredSubmissions.reduce((sum, s) => sum + Number(s.score), 0) / scoredSubmissions.length).toFixed(1) : '--';
  const completedSessions = childData.courses.reduce((sum, c) => sum + c.completedSessions, 0);
  const liveKpis = [
    { ...kpis[0], value: attendanceRate }, { ...kpis[1], value: progressRate },
    { ...kpis[2], value: averageScore }, { ...kpis[3], value: String(completedSessions) },
  ];
  const pageTitle = page === 0 ? 'Thống kê chất lượng học viên' : page === 1 ? 'Bảng điểm bài tập từng buổi' : 'Cài đặt tài khoản';
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      localStorage.setItem('parent-settings', JSON.stringify(profile));
      setSaved('Đã lưu cài đặt trên trình duyệt này. Mật khẩu không được lưu; thay đổi mật khẩu cần kết nối hệ thống tài khoản.');
    } catch { setSaved('Không thể lưu cài đặt. Vui lòng kiểm tra quyền lưu trữ của trình duyệt.'); }
  }
  if (signedOut) return <div className="flex min-h-screen items-center justify-center bg-[#F4F7FA] p-6 font-sans"><div className={`${card} max-w-md p-10 text-center`}><Icon name="shield" className="mx-auto mb-5 h-10 w-10 text-[#267B75]" /><h1 className="text-xl font-semibold">Đã rời giao diện phụ huynh</h1><p className="my-4 text-sm leading-6 text-slate-600">Đây là bản giao diện cục bộ, chưa kết nối phiên đăng nhập.</p><button onClick={() => setSignedOut(false)} className={`${button} bg-[#267B75] text-white`}>Quay lại giao diện</button></div></div>;

  return <div className="min-h-screen overflow-x-hidden bg-[#F4F7FA] font-sans text-[#1E293B]">
    <aside className="fixed bottom-3 left-3 top-3 z-30 hidden w-[236px] flex-col rounded-3xl border border-[#DCE9E7] bg-white shadow-[0_8px_24px_rgba(28,80,75,0.06)] md:flex">
      <a href="#" onClick={event => { event.preventDefault(); navigatePage(0); }} aria-label="EduConnect - trang tổng quan" className="flex h-[88px] items-center px-7 focus-visible:ring-2">
        <EduConnectLogo subtitle="Phụ huynh" />
      </a>
      <div className="px-5 pt-4">
        <nav className="space-y-2">{nav.map((item, i) => <button key={item.title} onClick={() => { navigatePage(i); setSaved(''); }} aria-current={page === i ? 'page' : undefined} className={`flex min-h-12 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium focus-visible:ring-2 focus-visible:ring-teal-600 ${page === i ? 'bg-[#E7F2F0] text-[#267B75]' : 'text-slate-600 hover:bg-slate-50'}`}><Icon name={item.icon} />{item.title}{page === i && <span className="ml-auto h-5 w-1 rounded-full bg-[#267B75]" />}</button>)}</nav>
      </div>
      <div className="mx-5 mt-auto mb-5 border-t border-slate-200 pt-4"><button onClick={() => logout.current?.showModal()} className={`${button} w-full justify-start text-red-600 hover:bg-red-50`}><Icon name="logout" />Đăng xuất</button></div>
      <p className="px-8 pb-6 text-xs text-slate-500">Cùng con trên hành trình học tập</p>
    </aside>

    <div className="flex h-screen flex-col overflow-hidden md:ml-[252px]">
      <div className="sticky top-0 z-20 bg-[#F4F7FA] px-4 pt-3">
        <header className="flex min-h-[76px] flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCE9E7] bg-white/95 px-6 py-3 shadow-[0_8px_24px_rgba(28,80,75,0.05)] backdrop-blur-xl lg:px-8">
        <div className="flex min-w-0 items-center gap-3.5"><BackButton onClick={goBack} disabled={!canGoBack} /><div className="min-w-0"><h1 className="truncate text-[19px] font-bold tracking-tight text-[#1E293B]">{pageTitle}</h1><div className="flex items-center gap-1.5 truncate text-[12px] text-[#64748B]"><span>Dashboard</span><span>&rsaquo;</span><span className="truncate font-medium text-[#267B75]">{nav[page].title}</span></div></div></div>
        <div className="relative flex items-center gap-4"><button aria-label="Thông báo điểm bài tập, 0 thông báo" aria-expanded={notifications} onClick={() => setNotifications(!notifications)} className="relative flex h-11 w-11 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-50 focus-visible:ring-2"><Icon name="bell" /><span className="absolute right-0 top-0 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-white bg-[#267B75] text-xs text-white">0</span></button><div className="h-9 w-px bg-slate-200" /><span className="h-10 w-10 rounded-full border border-slate-200 bg-slate-100" /><div className="hidden sm:block"><p className="text-sm font-semibold">[Tên phụ huynh]</p><p className="mt-1 text-xs text-slate-500">Tài khoản phụ huynh</p></div>
          {notifications && <div className={`${card} absolute right-0 top-14 z-40 w-72 p-5 shadow-lg`}><h2 className="mb-4 font-semibold">Thông báo <span className="text-sm text-slate-500">(0)</span></h2><p className="text-sm leading-6 text-slate-600">Chưa có thông báo điểm bài tập mới.</p></div>}
        </div>
      </header>
      </div>
      <nav className="flex gap-2 overflow-x-auto border-b border-slate-200 bg-white p-3 md:hidden">{nav.map((item, i) => <button key={item.title} onClick={() => navigatePage(i)} className={`${button} shrink-0 ${page === i ? 'bg-teal-50 text-[#267B75]' : 'text-slate-600'}`}>{item.title}</button>)}<button onClick={() => logout.current?.showModal()} aria-label="Đăng xuất" className={button}><Icon name="logout" /></button></nav>

      <main className="mx-auto min-h-0 w-full max-w-[1536px] flex-1 overflow-hidden px-4 pb-4 pt-3">
        <div className="h-full overflow-y-auto rounded-3xl border border-[#DCE9E7] bg-white p-6 shadow-[0_8px_24px_rgba(28,80,75,0.04)]">
        <section className={`${card} mb-6 p-5`}>
          <div className="flex flex-wrap items-end justify-between gap-4"><div><h2 className="font-semibold">Tổng quan học tập</h2><p className="mt-1 text-xs text-slate-500">Thông tin lấy từ khóa học, chuyên cần và bài nộp của học viên được liên kết với tài khoản phụ huynh.</p></div>
            <label className="flex min-w-64 flex-col gap-2 text-sm font-medium">Học viên<select className={control} value={childId} onChange={e => setChildId(e.target.value)}><option value="">Chưa liên kết học viên</option>{children.map(c => <option key={c.id} value={c.id}>{c.fullName}</option>)}</select></label>
          </div>
          {backendError && <p role="alert" className="mt-3 text-sm text-red-600">{backendError}</p>}
          {childId && <div className="mt-5 grid gap-4 md:grid-cols-3"><article className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">Khóa đang học</p><p className="mt-1 text-xl font-semibold">{childData.courses.length}</p>{childData.courses.map(c => <p key={c.id} className="mt-2 text-xs">{c.title} · {c.completedSessions}/{c.totalSessions} buổi hoàn thành</p>)}</article><article className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">Bản ghi chuyên cần</p><p className="mt-1 text-xl font-semibold">{childData.attendance.length}</p><p className="mt-2 text-xs">Có mặt: {childData.attendance.filter(a => a.present).length} · Vắng: {childData.attendance.filter(a => !a.present).length}</p></article><article className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">Bài đã chấm</p><p className="mt-1 text-xl font-semibold">{childData.submissions.filter(s => s.score != null).length}</p><p className="mt-2 text-xs">Tổng bản nộp: {childData.submissions.length}</p></article></div>}
        </section>

        {page !== 2 && <section aria-label="Bộ lọc" className={`${card} mb-6 flex flex-wrap items-end gap-4 p-5`}>
          <label className="flex min-w-[210px] flex-1 flex-col gap-2 text-sm font-medium">Khóa học<select aria-label="Chọn khóa học" className={control}><option>[Chọn khóa học]</option></select></label>
          {page === 0 ? <><fieldset className="min-w-0 flex-[1.5]"><legend className="mb-2 text-sm font-medium">Khoảng thời gian</legend><div className="flex min-h-11 flex-wrap items-center gap-2 rounded-lg border border-slate-200 px-3"><Icon name="calendar" className="text-slate-500" /><input aria-label="Từ ngày" type="date" value={from} max={to || undefined} onChange={e => setFrom(e.target.value)} className="min-h-10 min-w-0 flex-1 bg-transparent text-sm text-slate-600 outline-none focus-visible:ring-2" /><span className="text-slate-500">—</span><input aria-label="Đến ngày" type="date" value={to} min={from || undefined} onChange={e => setTo(e.target.value)} className="min-h-10 min-w-0 flex-1 bg-transparent text-sm text-slate-600 outline-none focus-visible:ring-2" /></div></fieldset><button onClick={() => { setFrom(''); setTo(''); }} className={`${button} text-[#267B75] hover:bg-teal-50`}>Đặt lại bộ lọc</button></> : <><label className="flex min-w-[220px] flex-[1.5] flex-col gap-2 text-sm font-medium">Tìm kiếm<div className={`${control} flex items-center gap-2`}><Icon name="search" /><input aria-label="Tìm kiếm theo buổi học" placeholder="Tìm kiếm theo buổi học..." value={search} onChange={e => setSearch(e.target.value)} className="min-h-10 w-full outline-none" /></div></label><label className="flex flex-1 flex-col gap-2 text-sm font-medium">Trạng thái<select aria-label="Trạng thái bài tập" value={status} onChange={e => setStatus(e.target.value)} className={control}><option value="">Tất cả trạng thái</option><option>Đã chấm điểm</option><option>Chờ chấm điểm</option><option>Chưa nộp</option></select></label></>}
        </section>}

        {page === 0 && <>
          <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">{liveKpis.map(kpi => <article key={kpi.title} className={`${card} p-5`}><div className="mb-5 flex items-center justify-between gap-2"><p className="text-sm font-medium text-slate-600">{kpi.title}</p><span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${kpi.color}`}><Icon name={kpi.icon} /></span></div><p className="text-[32px] font-semibold leading-none tracking-tight">{kpi.value}</p><p className="mt-3 text-xs text-slate-500">{childId ? 'Cập nhật theo học viên' : 'Chưa có học viên được liên kết'}</p></article>)}</section>
          <section className={`${card} mb-6`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-5"><h2 className="font-semibold">Biểu đồ thống kê chất lượng & điểm số học tập</h2><span className="flex items-center gap-2 text-xs text-slate-500"><span className="h-2 w-2 rounded-full bg-[#267B75]" />Kết quả học tập</span></div>
            <div className="relative m-6 h-[266px] pl-6 pb-6" role="img" aria-label="Biểu đồ trống, chưa có dữ liệu thống kê">
              <span className="absolute left-0 top-0 text-xs text-slate-500">Điểm số</span>
              <div className="absolute bottom-7 left-6 right-0 top-8 flex flex-col justify-between border-b border-l border-slate-200">{[0, 1, 2, 3].map(i => <div key={i} className="w-full border-t border-dashed border-slate-100" />)}</div>
              <div className="absolute inset-0 flex items-center justify-center pb-1"><EmptyState icon="chart" title="Chưa có dữ liệu thống kê" description="Vui lòng chọn học viên và khóa học để xem kết quả học tập." /></div>
              <span className="absolute bottom-0 right-0 text-xs text-slate-500">Thời gian</span>
            </div>
          </section>
          <section className={card}><div className="flex items-center gap-2 border-b border-slate-100 px-6 py-5"><Icon name="message" className="text-[#267B75]" /><h2 className="font-semibold">Nhận xét chất lượng từ giáo viên</h2><span className="ml-auto rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-600">0 nhận xét</span></div><div className="flex items-center justify-center px-5 py-8"><EmptyState icon="message" title="Chưa có nhận xét nào" description="Nhận xét từ giáo viên sẽ được hiển thị tại đây." /></div></section>
        </>}

        {page === 1 && <section className={`${card} overflow-hidden`}><div className="flex flex-wrap items-center justify-between gap-3 px-6 py-5"><h2 className="font-semibold">Danh sách điểm bài tập <span className="ml-2 text-sm font-normal text-slate-500">({childData.submissions.length})</span></h2><button onClick={() => detail.current?.showModal()} className={`${button} border border-slate-200 text-[#267B75]`}>Xem biểu mẫu chi tiết<Icon name="arrow" /></button></div><div className="overflow-x-auto"><table className="w-full min-w-[950px] text-left text-sm"><thead className="border-y border-slate-200 bg-slate-50 text-slate-600"><tr>{['Ngày nộp', 'Khóa học / Bài học', 'Lần nộp', 'Trạng thái', 'Điểm số', 'Nhận xét giáo viên', 'Chi tiết'].map(h => <th key={h} className="px-4 py-4 text-xs font-semibold leading-5">{h}</th>)}</tr></thead><tbody>{childData.submissions.length === 0 ? <tr><td colSpan={7} className="h-[300px] p-8"><EmptyState icon="book" title="Chưa có bài nộp" description="Bài tập và điểm sẽ hiển thị sau khi học viên nộp bài." /></td></tr> : childData.submissions.map(s => <tr key={s.id} className="border-b border-slate-100"><td className="px-4 py-4">{new Date(s.submittedAt).toLocaleDateString('vi-VN')}</td><td className="px-4 py-4"><strong>{s.courseTitle}</strong><div className="text-xs text-slate-500">{s.lessonTitle}</div></td><td className="px-4 py-4">{s.attemptNo}</td><td className="px-4 py-4">{s.score == null ? 'Chờ chấm' : 'Đã chấm'}</td><td className="px-4 py-4">{s.score ?? '—'}</td><td className="px-4 py-4">{s.feedback || '—'}</td><td className="px-4 py-4"><button onClick={() => detail.current?.showModal()} className="text-[#267B75] underline">Xem</button></td></tr>)}</tbody></table></div><div className="border-t border-slate-200 px-6 py-4 text-sm text-slate-500">Hiển thị {childData.submissions.length} kết quả</div></section>}

        {page === 2 && <form onSubmit={save} className={`${card} max-w-[900px]`}>
          <div className="border-b border-slate-200 px-7 py-5"><h2 className="font-semibold">Thông tin tài khoản</h2><p className="mt-1 text-sm text-slate-500">Cập nhật thông tin liên hệ của phụ huynh.</p></div>
          <div className="p-7"><div className="mb-8 flex items-center gap-5"><div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-slate-50 text-slate-500">{avatar && !avatarError ? <img src={avatar} alt="Ảnh đại diện phụ huynh" className="h-full w-full object-cover" onError={() => setAvatarError(true)} /> : <Icon name="users" className="h-8 w-8" />}</div><div><button type="button" onClick={() => file.current?.click()} className={`${button} border border-slate-200 text-slate-700`}><Icon name="upload" />Tải ảnh đại diện</button><p className="mt-2 text-xs text-slate-500">JPG, PNG hoặc WebP. Tối đa 2 MB. Chỉ xem trước cục bộ.</p><input ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" aria-label="Tải ảnh đại diện" onChange={e => { const image = e.target.files?.[0]; if (!image) return; if (image.size > 2 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(image.type)) { setSaved('Vui lòng chọn ảnh JPG, PNG hoặc WebP nhỏ hơn 2 MB.'); return; } if (avatar) URL.revokeObjectURL(avatar); setAvatar(URL.createObjectURL(image)); setAvatarError(false); }} /></div></div>
          <div className="grid gap-6 sm:grid-cols-2">{([{ key: 'name', label: 'Họ và tên', type: 'text', placeholder: 'Nhập họ và tên' }, { key: 'email', label: 'Email', type: 'email', placeholder: 'Nhập địa chỉ email' }, { key: 'phone', label: 'Số điện thoại', type: 'tel', placeholder: 'Nhập số điện thoại' }] as const).map(field => <label key={field.key} className="flex flex-col gap-2 text-sm font-medium">{field.label}<input className={control} type={field.type} placeholder={field.placeholder} value={profile[field.key]} onChange={e => setProfile({ ...profile, [field.key]: e.target.value })} /></label>)}<label className="flex flex-col gap-2 text-sm font-medium">Mật khẩu mới<input className={control} type="password" autoComplete="new-password" minLength={8} placeholder="Nhập mật khẩu mới" /><span className="text-xs font-normal text-slate-500">Chưa kết nối chức năng đổi mật khẩu.</span></label></div>
          <div className="mt-8 border-t border-slate-200 pt-6"><h3 className="mb-4 text-sm font-semibold">Cài đặt thông báo</h3><label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm leading-6"><input type="checkbox" className="h-5 w-5 shrink-0 accent-[#267B75] focus-visible:ring-2" checked={profile.notifications} onChange={e => setProfile({ ...profile, notifications: e.target.checked })} />Nhận thông báo tự động khi học viên có điểm bài tập mới</label></div>
          </div><div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 px-7 py-5"><p className="text-xs text-slate-500">Thông tin được lưu trên trình duyệt này.</p><button className={`${button} bg-[#267B75] text-white hover:bg-teal-800`} type="submit">Lưu cài đặt</button></div>{saved && <p role="status" className="px-7 pb-5 text-sm leading-6 text-[#267B75]">{saved}</p>}
        </form>}
        <footer className="mt-7 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500"><span>EduConnect · Đồng hành cùng sự tiến bộ của con</span><span className="flex items-center gap-1.5"><Icon name="shield" className="h-3.5 w-3.5" />Không gian riêng dành cho phụ huynh</span></footer>
        </div>
      </main>
    </div>
    <dialog ref={detail} aria-labelledby="detail-title" className="fixed inset-0 m-auto w-[calc(100%-32px)] max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-slate-800 shadow-xl backdrop:bg-slate-900/30"><div className="mb-6 flex items-center justify-between"><h2 id="detail-title" className="text-lg font-semibold">Chi tiết bài tập</h2><button autoFocus aria-label="Đóng chi tiết" onClick={() => detail.current?.close()} className={button}><Icon name="close" /></button></div><p className="mb-5 text-sm text-slate-500">Biểu mẫu trống · Chưa chọn bài tập</p><div className="space-y-4">{[['Buổi học', '[Tên buổi học]'], ['Bài tập', '[Tên bài tập]'], ['Điểm số', '--'], ['Nhận xét của giáo viên', '--']].map(([label, value]) => <label key={label} className="flex flex-col gap-2 text-sm font-medium">{label}<input readOnly className={`${control} bg-slate-50`} value={value} /></label>)}</div></dialog>
    <dialog ref={logout} aria-labelledby="logout-title" className="fixed inset-0 m-auto w-[calc(100%-32px)] max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl backdrop:bg-slate-900/30"><h2 id="logout-title" className="text-lg font-semibold">Rời giao diện phụ huynh?</h2><p className="my-4 text-sm leading-6 text-slate-600">Bản xem trước chưa kết nối hệ thống đăng nhập. Cài đặt cục bộ của bạn vẫn được giữ lại.</p><div className="flex justify-end gap-3"><button autoFocus onClick={() => logout.current?.close()} className={`${button} border border-slate-200`}>Hủy</button><button onClick={() => { logout.current?.close(); if (onLogout) onLogout(); else setSignedOut(true); }} className={`${button} bg-red-600 text-white`}>Đăng xuất</button></div></dialog>
    <SupportChatbot
      variant="PARENT"
      onNavigate={(target) => {
        if (target === 'overview') navigatePage(0);
        else if (target === 'submissions') navigatePage(1);
        else if (target === 'settings') navigatePage(2);
      }}
    />
  </div>;
}
