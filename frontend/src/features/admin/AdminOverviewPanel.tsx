import type { CourseLevel } from '../../types/curriculum';

interface OverviewUser {
  id: string;
  fullName: string;
  role: 'STUDENT' | 'TEACHER' | 'PARENT';
  active: boolean;
}

interface OverviewCourse {
  id: string;
  title: string;
  levelName?: string;
  teacherName: string;
  slotCount: number;
  lessonCount: number;
}

interface OverviewSchedule {
  id: string;
  dayOfWeek: string;
  status: 'AVAILABLE' | 'BOOKED' | 'COMPLETED' | 'CANCELLED';
}

interface AdminOverviewPanelProps {
  users: OverviewUser[];
  courses: OverviewCourse[];
  levels: CourseLevel[];
  schedules: OverviewSchedule[];
  onNavigate: (view: 'users' | 'levels' | 'courses' | 'schedules', role?: 'Học viên' | 'Giáo viên' | 'Phụ huynh') => void;
}

const DAYS = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ nhật'];
const DAY_SHORT: Record<string, string> = {
  'Thứ Hai': 'T2',
  'Thứ Ba': 'T3',
  'Thứ Tư': 'T4',
  'Thứ Năm': 'T5',
  'Thứ Sáu': 'T6',
  'Thứ Bảy': 'T7',
  'Chủ nhật': 'CN',
};

type OverviewIconName = 'students' | 'teachers' | 'parents' | 'courses';

function OverviewIcon({ name }: { name: OverviewIconName }) {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {name === 'students' ? (
        <><circle cx="9" cy="8" r="3" /><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5.5a3 3 0 0 1 0 5.5m2 3a4.5 4.5 0 0 1 3 4v2" /></>
      ) : name === 'teachers' ? (
        <><path d="m2 8 10-5 10 5-10 5L2 8Z" /><path d="M6 10v5c3.5 2.8 8.5 2.8 12 0v-5m4-2v7" /></>
      ) : name === 'parents' ? (
        <><circle cx="8" cy="8" r="3" /><circle cx="17" cy="9" r="2.5" /><path d="M2.5 20v-2a5.5 5.5 0 0 1 11 0v2m2-5a4.5 4.5 0 0 1 6 4v1" /></>
      ) : (
        <><path d="M12 5C8 2 4 3 2 4v15c3-1 7-1 10 2 3-3 7-3 10-2V4c-2-1-6-2-10 1Zm0 0v16" /></>
      )}
    </svg>
  );
}

interface OverviewStatCardData {
  label: string;
  value: number;
  detail: string;
  badge: string;
  icon: OverviewIconName;
  percent?: number;
  featured?: boolean;
  onClick: () => void;
}

function OverviewStatCard({ label, value, detail, badge, icon, percent, featured = false, onClick }: OverviewStatCardData) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative overflow-hidden rounded-[24px] border p-5 text-left transition duration-200 hover:-translate-y-1 ${
        featured
          ? 'border-[#1D625D] bg-gradient-to-br from-[#267B75] via-[#216F69] to-[#1D625D] text-white shadow-[0_12px_30px_rgba(38,123,117,0.18)] hover:shadow-[0_18px_36px_rgba(38,123,117,0.25)]'
          : 'border-[#DCE9E7] bg-white text-[#1E293B] shadow-[0_8px_24px_rgba(23,61,57,0.04)] hover:border-[#AFCFCB] hover:shadow-[0_16px_30px_rgba(23,61,57,0.09)]'
      }`}
    >
      {featured && <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-16 size-44 rounded-full border border-white/10" />}
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <span className={`text-xs font-semibold uppercase tracking-[0.12em] ${featured ? 'text-teal-100' : 'text-[#64748B]'}`}>{label}</span>
          <p className={`mt-3 text-[34px] font-bold leading-none tracking-tight ${featured ? 'text-white' : 'text-[#173D39]'}`}>{value}</p>
        </div>
        <span className={`flex size-11 shrink-0 items-center justify-center rounded-2xl ${featured ? 'bg-white/15 text-white' : 'bg-[#E7F2F0] text-[#267B75]'}`}>
          <OverviewIcon name={icon} />
        </span>
      </div>
      <div className="relative mt-4 flex items-center justify-between gap-2">
        <p className={`text-xs ${featured ? 'text-teal-100' : 'text-[#64748B]'}`}>{detail}</p>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${featured ? 'bg-white/15 text-white' : 'bg-[#E7F2F0] text-[#267B75]'}`}>{badge}</span>
      </div>
      {percent !== undefined && (
        <div className={`relative mt-4 h-1.5 overflow-hidden rounded-full ${featured ? 'bg-white/20' : 'bg-[#EDF4F3]'}`}>
          <div className={`h-full rounded-full ${featured ? 'bg-white' : 'bg-[#267B75]'}`} style={{ width: `${percent}%` }} />
        </div>
      )}
    </button>
  );
}

export function AdminOverviewPanel({
  users,
  courses,
  levels,
  schedules,
  onNavigate,
}: AdminOverviewPanelProps) {
  const students = users.filter((u) => u.role === 'STUDENT');
  const teachers = users.filter((u) => u.role === 'TEACHER');
  const parents = users.filter((u) => u.role === 'PARENT');

  const totalUsers = users.length;
  const studentPct = totalUsers ? Math.round((students.length / totalUsers) * 100) : 0;
  const teacherPct = totalUsers ? Math.round((teachers.length / totalUsers) * 100) : 0;
  const parentPct = totalUsers ? Math.max(0, 100 - studentPct - teacherPct) : 0;

  // SVG Donut math (r = 54, circumference = 2 * pi * 54 ≈ 339.29)
  const r = 54;
  const circ = 2 * Math.PI * r;
  const studentLen = totalUsers ? (students.length / totalUsers) * circ : 0;
  const teacherLen = totalUsers ? (teachers.length / totalUsers) * circ : 0;
  const parentLen = totalUsers ? (parents.length / totalUsers) * circ : 0;

  // Schedule status counts
  const availableCount = schedules.filter((s) => s.status === 'AVAILABLE').length;
  const bookedCount = schedules.filter((s) => s.status === 'BOOKED').length;
  const completedCount = schedules.filter((s) => s.status === 'COMPLETED').length;
  const cancelledCount = schedules.filter((s) => s.status === 'CANCELLED').length;
  const totalSchedules = schedules.length;

  const scheduleRows = [
    { label: 'Đã đặt (Booked)', count: bookedCount, color: 'bg-emerald-500', text: 'text-emerald-700', bg: 'bg-emerald-50' },
    { label: 'Còn trống (Available)', count: availableCount, color: 'bg-[#267B75]', text: 'text-[#267B75]', bg: 'bg-[#E7F2F0]' },
    { label: 'Hoàn thành (Completed)', count: completedCount, color: 'bg-violet-500', text: 'text-violet-700', bg: 'bg-violet-50' },
    { label: 'Đã hủy (Cancelled)', count: cancelledCount, color: 'bg-slate-400', text: 'text-slate-600', bg: 'bg-slate-100' },
  ];

  // Weekly distribution
  const dayCounts = DAYS.map((d) => ({
    day: d,
    short: DAY_SHORT[d],
    count: schedules.filter((s) => s.dayOfWeek === d && s.status !== 'CANCELLED').length,
  }));
  const maxDayCount = Math.max(1, ...dayCounts.map((d) => d.count));
  const statCards: OverviewStatCardData[] = [
    {
      label: 'Học viên',
      value: students.length,
      detail: `Chiếm ${studentPct}% tổng tài khoản`,
      badge: `${students.filter((u) => u.active).length} hoạt động`,
      icon: 'students',
      percent: studentPct,
      onClick: () => onNavigate('users', 'Học viên'),
    },
    {
      label: 'Giáo viên',
      value: teachers.length,
      detail: `Chiếm ${teacherPct}% tổng tài khoản`,
      badge: `${teachers.filter((u) => u.active).length} hoạt động`,
      icon: 'teachers',
      percent: teacherPct,
      onClick: () => onNavigate('users', 'Giáo viên'),
    },
    {
      label: 'Phụ huynh',
      value: parents.length,
      detail: `Chiếm ${parentPct}% tổng tài khoản`,
      badge: `${parents.filter((u) => u.active).length} hoạt động`,
      icon: 'parents',
      percent: parentPct,
      onClick: () => onNavigate('users', 'Phụ huynh'),
    },
    {
      label: 'Khóa học & lịch',
      value: courses.length,
      detail: `${totalSchedules} khung giờ dạy 1:1`,
      badge: `${levels.length} Level`,
      icon: 'courses',
      featured: true,
      onClick: () => onNavigate('courses'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-4 gap-5 max-xl:grid-cols-2 max-sm:grid-cols-1">
        {statCards.map((card) => <OverviewStatCard key={card.icon} {...card} />)}
      </div>

      {/* Row 1: Donut Chart + Schedule Status Breakdown */}
      <div className="grid grid-cols-2 gap-5 max-lg:grid-cols-1">
        <section className="rounded-[26px] border border-[#DCE9E7] bg-white p-6 shadow-[0_12px_32px_rgba(23,61,57,0.05)]">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#1E293B]">Phân bố tài khoản theo vai trò</h2>
              <p className="mt-1 text-xs text-[#64748B]">Tỷ lệ người dùng đang có trong hệ thống</p>
            </div>
            <span className="rounded-full bg-[#E7F2F0] px-3 py-1 text-xs font-semibold text-[#267B75]">
              Tổng: {totalUsers}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-8 py-2">
            <div className="relative flex size-40 items-center justify-center">
              <svg viewBox="0 0 140 140" className="size-full -rotate-90" aria-label="Biểu đồ tròn phân bố tài khoản">
                <circle cx="70" cy="70" r={r} fill="none" stroke="#F1F5F9" strokeWidth="18" />
                {totalUsers > 0 && (
                  <>
                    <circle
                      cx="70"
                      cy="70"
                      r={r}
                      fill="none"
                      stroke="#267B75"
                      strokeWidth="18"
                      strokeDasharray={`${studentLen} ${circ}`}
                      strokeDashoffset={0}
                    />
                    <circle
                      cx="70"
                      cy="70"
                      r={r}
                      fill="none"
                      stroke="#75AAA4"
                      strokeWidth="18"
                      strokeDasharray={`${teacherLen} ${circ}`}
                      strokeDashoffset={-studentLen}
                    />
                    <circle
                      cx="70"
                      cy="70"
                      r={r}
                      fill="none"
                      stroke="#B7D7D3"
                      strokeWidth="18"
                      strokeDasharray={`${parentLen} ${circ}`}
                      strokeDashoffset={-(studentLen + teacherLen)}
                    />
                  </>
                )}
              </svg>
              <div className="absolute text-center">
                <p className="text-2xl font-bold text-[#0F2742]">{totalUsers}</p>
                <p className="text-[11px] font-medium text-[#64748B]">Tài khoản</p>
              </div>
            </div>

            <div className="min-w-[200px] flex-1 space-y-3">
              <div className="flex items-center justify-between rounded-xl border border-[#E8EFEE] bg-[#FAFCFB] px-4 py-3">
                <span className="flex items-center gap-2.5 text-sm font-medium">
                  <span className="size-3 rounded-full bg-[#267B75]" />Học viên
                </span>
                <span className="rounded-full bg-[#E7F2F0] px-2.5 py-0.5 text-xs font-bold text-[#0F6352]">{students.length} ({studentPct}%)</span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-[#E8EFEE] bg-[#FAFCFB] px-4 py-3">
                <span className="flex items-center gap-2.5 text-sm font-medium">
                  <span className="size-3 rounded-full bg-[#75AAA4]" />Giáo viên
                </span>
                <span className="rounded-full bg-[#FDF3E7] px-2.5 py-0.5 text-xs font-bold text-[#8A4B08]">{teachers.length} ({teacherPct}%)</span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-[#E8EFEE] bg-[#FAFCFB] px-4 py-3">
                <span className="flex items-center gap-2.5 text-sm font-medium">
                  <span className="size-3 rounded-full bg-[#B7D7D3]" />Phụ huynh
                </span>
                <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-bold text-sky-700">{parents.length} ({parentPct}%)</span>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-[26px] border border-[#DCE9E7] bg-white p-6 shadow-[0_12px_32px_rgba(23,61,57,0.05)]">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#1E293B]">Tình trạng khung giờ học 1:1</h2>
              <p className="mt-1 text-xs text-[#64748B]">Tỷ lệ lấp đầy lịch học cố định toàn trung tâm</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('schedules')}
              className="rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold text-[#267B75] hover:bg-[#E7F2F0]"
            >
              Xem lịch
            </button>
          </div>

          <div className="space-y-4">
            {scheduleRows.map((row) => {
              const pct = totalSchedules ? Math.round((row.count / totalSchedules) * 100) : 0;
              return (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#1E293B]">{row.label}</span>
                    <span className={`rounded-full px-2 py-0.5 font-semibold ${row.bg} ${row.text}`}>
                      {row.count} buổi ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${row.color}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Row 2: Weekly Bar Chart + Level Curriculum Overview */}
      <div className="grid grid-cols-2 gap-5 max-lg:grid-cols-1">
        <section className="rounded-[26px] border border-[#DCE9E7] bg-white p-6 shadow-[0_12px_32px_rgba(23,61,57,0.05)]">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#1E293B]">Mật độ lớp học theo ngày trong tuần</h2>
              <p className="mt-1 text-xs text-[#64748B]">Số khung giờ hoạt động từ Thứ 2 đến Chủ nhật</p>
            </div>
          </div>

          <div className="flex h-52 items-end justify-between gap-3 rounded-2xl border border-[#E8EFEE] bg-[#FAFCFB] px-6 pb-4 pt-8">
            {dayCounts.map((item) => {
              const heightPct = item.count === 0 ? 6 : Math.max(16, Math.round((item.count / maxDayCount) * 100));
              return (
                <div key={item.day} className="flex flex-1 flex-col items-center gap-2 h-full justify-end">
                  <span className="text-xs font-bold text-[#0F2742]">{item.count}</span>
                  <div className="flex w-full max-w-[38px] flex-1 items-end">
                    <div
                      className={`w-full rounded-t-lg transition-all duration-500 ${
                        item.count > 0 ? 'bg-gradient-to-t from-[#267B75] to-[#73C2BB]' : 'bg-slate-200'
                      }`}
                      style={{ height: `${heightPct}%` }}
                      title={`${item.day}: ${item.count} khung giờ`}
                    />
                  </div>
                  <span className="text-xs font-semibold text-[#64748B]">{item.short}</span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-[26px] border border-[#DCE9E7] bg-white p-6 shadow-[0_12px_32px_rgba(23,61,57,0.05)]">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#1E293B]">Giáo trình &amp; Khóa học theo Level</h2>
              <p className="mt-1 text-xs text-[#64748B]">Số bài giảng Slide chuẩn và khóa học đang mở mỗi Level</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('levels')}
              className="rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold text-[#267B75] hover:bg-[#E7F2F0]"
            >
              Quản lý Level
            </button>
          </div>

          {levels.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#64748B]">Chưa có dữ liệu Level.</p>
          ) : (
            <div className="space-y-2.5">
              {levels.map((lvl) => {
                const courseCountForLevel = courses.filter((c) => c.levelName === lvl.name).length;
                return (
                  <div
                    key={lvl.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E8EFEE] bg-[#FAFCFB] px-4 py-3.5 transition hover:border-[#C7DEDB] hover:bg-white"
                  >
                    <div>
                      <p className="text-sm font-bold text-[#0F2742]">{lvl.name}</p>
                      {lvl.targetRange && (
                        <p className="text-[11px] text-[#64748B]">{lvl.targetRange}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="rounded-full bg-[#E7F2F0] px-2.5 py-1 font-semibold text-[#267B75]">
                        {lvl.lessonCount} bài Slide
                      </span>
                      <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700">
                        {courseCountForLevel} khóa học
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
