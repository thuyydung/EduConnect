import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../contexts/AuthContext';
import type { UserRole } from '../../../types/auth';

const ROLE_OPTIONS: { value: UserRole; label: string; route: string; hint: string }[] = [
  { value: 'STUDENT', label: 'Học viên', route: '/student', hint: 'Lịch học 1:1, bài giảng, bài tập & phòng học P2P' },
  { value: 'TEACHER', label: 'Giáo viên', route: '/teacher', hint: 'Đăng ký lịch dạy, điểm danh, chấm điểm & lớp 1:1' },
  { value: 'ADMIN', label: 'Quản trị viên (Admin)', route: '/admin', hint: 'Quản lý người dùng, khóa học, lịch cố định & record' },
  { value: 'PARENT', label: 'Phụ huynh', route: '/parent', hint: 'Thống kê chất lượng & bảng điểm bài tập tự động' },
];

const REGISTER_ROLE_OPTIONS = ROLE_OPTIONS.filter(
  (item): item is (typeof ROLE_OPTIONS)[number] & { value: 'STUDENT' | 'PARENT' } =>
    item.value === 'STUDENT' || item.value === 'PARENT',
);

export default function LoginPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [mode, setMode] = useState<'login' | 'register'>(
    searchParams.get('mode') === 'register' ? 'register' : 'login',
  );
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<UserRole>('STUDENT');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setError(null);
    if (nextMode === 'register' && role !== 'STUDENT' && role !== 'PARENT') {
      setRole('STUDENT');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const user =
        mode === 'login'
          ? await login({ email, password, role })
          : await register({
              fullName,
              email,
              password,
              phone,
              role: role === 'PARENT' ? 'PARENT' : 'STUDENT',
            });
      const target = ROLE_OPTIONS.find((r) => r.value === user.role)?.route ?? '/student';
      navigate(target, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Thao tác thất bại. Vui lòng thử lại.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeRoleOptions = mode === 'login' ? ROLE_OPTIONS : REGISTER_ROLE_OPTIONS;

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F3EFE9] p-3 text-[#111111] sm:p-6">
      <div className="relative flex w-full max-w-[1040px] flex-col justify-between overflow-hidden rounded-[24px] bg-[#036F65] px-5 py-6 sm:px-9 sm:py-8 lg:min-h-[600px] lg:px-12 lg:py-9">
        {/* Decorative mint blob in bottom-left */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 -left-14 h-56 w-56 rounded-full bg-[#B7E1D1]/20 sm:h-64 sm:w-64"
        />

        {/* Top bar */}
        <header className="relative z-10 flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 rounded-full py-1 pr-3 transition hover:opacity-85"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#111111]/15 bg-white shadow-2xs">
              <svg width="24" height="24" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                <path
                  d="M11 5.5C11 4.119 12.119 3 13.5 3H24.5C25.881 3 27 4.119 27 5.5V11.5C27 12.881 25.881 14 24.5 14H17.5L14 16.8V14H13.5C12.119 14 11 12.881 11 11.5V5.5Z"
                  fill="#FFE59A"
                  stroke="#111111"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path d="M15.5 8.5h7" stroke="#111111" strokeWidth="1.8" strokeLinecap="round" />
                <path d="M15.5 11h4.5" stroke="#036F65" strokeWidth="1.8" strokeLinecap="round" />
                <path
                  d="M4.5 16.5C4.5 15.672 5.172 15 6 15H13.5C14.881 15 16 16.119 16 17.5V27.5C16 26.672 14.881 26 13.5 26H6C5.172 26 4.5 25.328 4.5 24.5V16.5Z"
                  fill="#A9D3FF"
                  stroke="#111111"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path
                  d="M27.5 16.5C27.5 15.672 26.828 15 26 15H18.5C17.119 15 16 16.119 16 17.5V27.5C16 26.672 17.119 26 18.5 26H26C26.828 26 27.5 25.328 27.5 24.5V16.5Z"
                  fill="#B7E1D1"
                  stroke="#111111"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path d="M7.5 19.5h5M7.5 22.5h4" stroke="#111111" strokeWidth="1.6" strokeLinecap="round" />
                <path d="M19.5 19.5h5M20.5 22.5h4" stroke="#111111" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </span>
            <span className="logo text-xl font-extrabold tracking-tight text-white">educonnect</span>
          </Link>

          <Link
            to="/"
            className="group inline-flex items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-4 text-xs font-bold text-[#111111] shadow-xs transition hover:bg-[#FFE59A]"
          >
            <span
              aria-hidden="true"
              className="flex h-6 w-6 items-center justify-center rounded-full bg-[#036F65] text-[#FFE59A] transition group-hover:-translate-x-0.5"
            >
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M19 12H5" />
                <path d="m12 19-7-7 7-7" />
              </svg>
            </span>
            <span>Quay lại trang Demo</span>
          </Link>
        </header>

        {/* Main split content */}
        <main className="relative z-10 my-auto grid grid-cols-1 items-center gap-7 py-5 lg:grid-cols-12 lg:gap-8 lg:py-3">
          {/* Left hero & playful cards */}
          <div className="flex flex-col justify-between lg:col-span-6 xl:col-span-7">
            <div className="max-w-md">
              <h1 className="text-2xl font-bold leading-[1.18] tracking-tight text-white sm:text-3xl lg:text-[34px]">
                Học tiếng Anh 1:1, bứt phá band điểm thật.
              </h1>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/85">
                Lớp học trực tuyến 1 kèm 1 cùng giáo viên, lộ trình IELTS từ nền tảng đến 7.0+ và trợ lý AI luyện nói, sửa ngữ pháp tức thì.
              </p>
            </div>

            {/* Playful stacked cards */}
            <div className="mt-8 hidden items-end gap-3.5 sm:flex lg:mt-10">
              <div className="w-[245px] -rotate-2 rounded-2xl border border-[#111111] bg-[#FFE59A] p-3.5 shadow-[3px_4px_0px_#111111]">
                <p className="text-[11px] font-medium text-[#111111]/75">Luyện Speaking Part 1</p>
                <p className="mt-1 text-xs font-bold leading-snug text-[#111111]">
                  How do you usually spend your weekends?
                </p>
                <div className="mt-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-[#111111] bg-[#B7E1D1] px-2.5 py-1.5 text-[11px] font-semibold text-[#111111]">
                    <span>I usually unwind by reading...</span>
                    <span aria-hidden="true">✓</span>
                  </div>
                  <div className="rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#64748B]">
                    Yes, I like weekend very much.
                  </div>
                </div>
              </div>

              <div className="mb-1 w-[150px] rotate-2 rounded-2xl border border-[#111111] bg-[#FFB5C1] p-3.5 shadow-[3px_4px_0px_#111111]">
                <p className="text-[11px] font-medium text-[#111111]/80">Mục tiêu đầu ra</p>
                <p className="mt-0.5 text-xl font-bold tracking-tight text-[#111111]">Band 6.5+</p>
                <p className="text-[11px] font-medium text-[#111111]/80">IELTS Intensive 1:1</p>
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full border border-[#111111] bg-white">
                  <div className="h-full w-[78%] rounded-full bg-[#111111]" />
                </div>
              </div>
            </div>
          </div>

          {/* Right Auth Card */}
          <div className="lg:col-span-6 xl:col-span-5">
            <div className="mx-auto w-full max-w-[380px] rounded-[24px] bg-white p-5 shadow-[0_18px_40px_rgba(17,17,17,0.16)] sm:p-7">
              <div className="mb-4">
                <h2 className="text-[22px] font-bold tracking-tight text-[#111111]">
                  {mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}
                </h2>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  {mode === 'login'
                    ? 'Chào mừng bạn quay lại.'
                    : 'Đăng ký để bắt đầu lớp học 1:1.'}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#111111]">
                    {mode === 'login' ? 'Vai trò truy cập' : 'Vai trò đăng ký'}
                  </span>
                  <div className="relative flex items-center">
                    <span className="pointer-events-none absolute left-3.5 text-[#64748B]">
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                      </svg>
                    </span>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value as UserRole)}
                      className="w-full appearance-none rounded-xl border border-transparent bg-[#EAF0F9] py-2.5 pl-10 pr-9 text-sm font-medium text-[#111111] outline-none transition focus:border-[#111111]/30 focus:bg-white"
                    >
                      {activeRoleOptions.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                    <span className="pointer-events-none absolute right-3.5 text-[#64748B]">
                      <svg
                        width="15"
                        height="15"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="m6 9 6 6 6-6" />
                      </svg>
                    </span>
                  </div>
                  <p className="text-[11px] leading-snug text-[#64748B]">
                    {mode === 'register'
                      ? 'Tài khoản Giáo viên & Quản trị viên được cấp bởi Admin.'
                      : ROLE_OPTIONS.find((item) => item.value === role)?.hint}
                  </p>
                </label>

                {mode === 'register' && (
                  <>
                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-[#111111]">Họ và tên</span>
                      <div className="relative flex items-center">
                        <span className="pointer-events-none absolute left-3.5 text-[#64748B]">
                          <svg
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                            <circle cx="12" cy="7" r="4" />
                          </svg>
                        </span>
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Nhập họ và tên"
                          className="w-full rounded-xl border border-transparent bg-[#EAF0F9] py-2.5 pl-10 pr-3.5 text-sm text-[#111111] outline-none transition placeholder:text-[#94A3B8] focus:border-[#111111]/30 focus:bg-white"
                        />
                      </div>
                    </label>

                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-[#111111]">
                        Số điện thoại (tùy chọn)
                      </span>
                      <div className="relative flex items-center">
                        <span className="pointer-events-none absolute left-3.5 text-[#64748B]">
                          <svg
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                          </svg>
                        </span>
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="Nhập số điện thoại"
                          className="w-full rounded-xl border border-transparent bg-[#EAF0F9] py-2.5 pl-10 pr-3.5 text-sm text-[#111111] outline-none transition placeholder:text-[#94A3B8] focus:border-[#111111]/30 focus:bg-white"
                        />
                      </div>
                    </label>
                  </>
                )}

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#111111]">Email</span>
                  <div className="relative flex items-center">
                    <span className="pointer-events-none absolute left-3.5 text-[#64748B]">
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <rect width="20" height="16" x="2" y="4" rx="2" />
                        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                      </svg>
                    </span>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@educonnect.vn"
                      className="w-full rounded-xl border border-transparent bg-[#EAF0F9] py-2.5 pl-10 pr-3.5 text-sm text-[#111111] outline-none transition placeholder:text-[#94A3B8] focus:border-[#111111]/30 focus:bg-white"
                    />
                  </div>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#111111]">Mật khẩu</span>
                  <div className="relative flex items-center">
                    <span className="pointer-events-none absolute left-3.5 text-[#64748B]">
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                    </span>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={mode === 'register' ? 6 : undefined}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'register' ? 'Tối thiểu 6 ký tự' : 'Nhập mật khẩu'}
                      className="w-full rounded-xl border border-transparent bg-[#EAF0F9] py-2.5 pl-10 pr-10 text-sm text-[#111111] outline-none transition placeholder:text-[#94A3B8] focus:border-[#111111]/30 focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      className="absolute right-3 text-[#64748B] transition hover:text-[#111111]"
                    >
                      {showPassword ? (
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                          <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                          <line x1="1" y1="1" x2="23" y2="23" />
                        </svg>
                      ) : (
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      )}
                    </button>
                  </div>
                </label>

                {error && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="relative mt-1 flex h-10 w-full items-center justify-center rounded-full bg-[#036F65] px-10 text-sm font-semibold text-white transition hover:bg-[#025A52] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span>
                    {isSubmitting
                      ? 'Đang xử lý...'
                      : mode === 'login'
                        ? 'Đăng nhập'
                        : 'Tạo tài khoản'}
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-[#FFE59A] text-[#111111]"
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M5 12h14" />
                      <path d="m12 5 7 7-7 7" />
                    </svg>
                  </span>
                </button>
              </form>

              <div className="my-4 flex items-center gap-3">
                <div className="h-px flex-1 bg-[#FFE59A]/80" />
                <span className="text-xs text-[#64748B]">hoặc</span>
                <div className="h-px flex-1 bg-[#FFE59A]/80" />
              </div>

              <p className="text-center text-xs text-[#64748B]">
                {mode === 'login' ? 'Chưa có tài khoản? ' : 'Đã có tài khoản? '}
                <button
                  type="button"
                  onClick={() => switchMode(mode === 'login' ? 'register' : 'login')}
                  className="font-semibold text-[#036F65] underline decoration-[#036F65] decoration-2 underline-offset-4 transition hover:opacity-80"
                >
                  {mode === 'login' ? 'Tạo tài khoản' : 'Đăng nhập'}
                </button>
              </p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
