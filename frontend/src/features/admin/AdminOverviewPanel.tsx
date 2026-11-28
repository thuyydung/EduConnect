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
    { label: 'Còn trống (Available)', count: availableCount, color: 'bg-[#0B58A6]', text: 'text-[#0B58A6]', bg: 'bg-[#EBF4FF]' },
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

  return (
    <div className="space-y-6">
      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-4 gap-5 max-xl:grid-cols-2 max-sm:grid-cols-1">
        <button
          type="button"
          onClick={() => onNavigate('users', 'Học viên')}
          className="rounded-2xl border border-[#E2E8F0] bg-white p-5 text-left transition hover:border-[#0B58A6]/40 hover:shadow-sm"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">Học viên</span>
            <span className="rounded-lg bg-[#EBF4FF] px-2 py-1 text-xs font-semibold text-[#0B58A6]">
              {students.filter((u) => u.active).length} hoạt động
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-[#0F2742]">{students.length}</p>
          <p className="mt-1 text-xs text-[#64748B]">Chiếm {studentPct}% tổng tài khoản</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('users', 'Giáo viên')}
          className="rounded-2xl border border-[#E2E8F0] bg-white p-5 text-left transition hover:border-[#7C3AED]/40 hover:shadow-sm"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">Giáo viên</span>
            <span className="rounded-lg bg-[#F1EDFC] px-2 py-1 text-xs font-semibold text-[#7C3AED]">
              {teachers.filter((u) => u.active).length} hoạt động
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-[#0F2742]">{teachers.length}</p>
          <p className="mt-1 text-xs text-[#64748B]">Chiếm {teacherPct}% tổng tài khoản</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('users', 'Phụ huynh')}
          className="rounded-2xl border border-[#E2E8F0] bg-white p-5 text-left transition hover:border-emerald-500/40 hover:shadow-sm"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">Phụ huynh</span>
            <span className="rounded-lg bg-[#EAF6F1] px-2 py-1 text-xs font-semibold text-[#288260]">
              {parents.filter((u) => u.active).length} hoạt động
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-[#0F2742]">{parents.length}</p>
          <p className="mt-1 text-xs text-[#64748B]">Chiếm {parentPct}% tổng tài khoản</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('courses')}
          className="rounded-2xl border border-[#E2E8F0] bg-gradient-to-br from-[#0B58A6] to-[#084482] p-5 text-left text-white transition hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-blue-100">Khóa học &amp; Lịch</span>
            <span className="rounded-lg bg-white/15 px-2 py-1 text-xs font-semibold text-white">
              {levels.length} Level
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold">{courses.length}</p>
          <p className="mt-1 text-xs text-blue-100">{totalSchedules} khung giờ dạy 1:1</p>
        </button>
      </div>

      {/* Row 1: Donut Chart + Schedule Status Breakdown */}
      <div className="grid grid-cols-2 gap-6 max-lg:grid-cols-1">
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#1E293B]">Phân bố tài khoản theo vai trò</h2>
              <p className="mt-1 text-xs text-[#64748B]">Tỷ lệ người dùng đang có trong hệ thống</p>
            </div>
            <span className="rounded-full bg-[#EBF4FF] px-3 py-1 text-xs font-semibold text-[#0B58A6]">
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
                      stroke="#0B58A6"
                      strokeWidth="18"
                      strokeDasharray={`${studentLen} ${circ}`}
                      strokeDashoffset={0}
                    />
                    <circle
                      cx="70"
                      cy="70"
                      r={r}
                      fill="none"
                      stroke="#7C3AED"
                      strokeWidth="18"
                      strokeDasharray={`${teacherLen} ${circ}`}
                      strokeDashoffset={-studentLen}
                    />
                    <circle
                      cx="70"
                      cy="70"
                      r={r}
                      fill="none"
                      stroke="#10B981"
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
              <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5">
                <span className="flex items-center gap-2.5 text-sm font-medium">
                  <span className="size-3 rounded-full bg-[#0B58A6]" />Học viên
                </span>
                <span className="text-sm font-bold text-[#0F2742]">{students.length} ({studentPct}%)</span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5">
                <span className="flex items-center gap-2.5 text-sm font-medium">
                  <span className="size-3 rounded-full bg-[#7C3AED]" />Giáo viên
                </span>
                <span className="text-sm font-bold text-[#0F2742]">{teachers.length} ({teacherPct}%)</span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5">
                <span className="flex items-center gap-2.5 text-sm font-medium">
                  <span className="size-3 rounded-full bg-[#10B981]" />Phụ huynh
                </span>
                <span className="text-sm font-bold text-[#0F2742]">{parents.length} ({parentPct}%)</span>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#1E293B]">Tình trạng khung giờ học 1:1</h2>
              <p className="mt-1 text-xs text-[#64748B]">Tỷ lệ lấp đầy lịch học cố định toàn trung tâm</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('schedules')}
              className="rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold text-[#0B58A6] hover:bg-[#EBF4FF]"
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
      <div className="grid grid-cols-2 gap-6 max-lg:grid-cols-1">
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#1E293B]">Mật độ lớp học theo ngày trong tuần</h2>
              <p className="mt-1 text-xs text-[#64748B]">Số khung giờ hoạt động từ Thứ 2 đến Chủ nhật</p>
            </div>
          </div>

          <div className="flex h-52 items-end justify-between gap-3 rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] px-6 pb-4 pt-8">
            {dayCounts.map((item) => {
              const heightPct = item.count === 0 ? 6 : Math.max(16, Math.round((item.count / maxDayCount) * 100));
              return (
                <div key={item.day} className="flex flex-1 flex-col items-center gap-2 h-full justify-end">
                  <span className="text-xs font-bold text-[#0F2742]">{item.count}</span>
                  <div className="flex w-full max-w-[38px] flex-1 items-end">
                    <div
                      className={`w-full rounded-t-lg transition-all duration-500 ${
                        item.count > 0 ? 'bg-gradient-to-t from-[#0B58A6] to-[#38BDF8]' : 'bg-slate-200'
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

        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#1E293B]">Giáo trình &amp; Khóa học theo Level</h2>
              <p className="mt-1 text-xs text-[#64748B]">Số bài giảng Slide chuẩn và khóa học đang mở mỗi Level</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('levels')}
              className="rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold text-[#0B58A6] hover:bg-[#EBF4FF]"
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
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-[#0F2742]">{lvl.name}</p>
                      {lvl.targetRange && (
                        <p className="text-[11px] text-[#64748B]">{lvl.targetRange}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="rounded-full bg-[#EBF4FF] px-2.5 py-1 font-semibold text-[#0B58A6]">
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
