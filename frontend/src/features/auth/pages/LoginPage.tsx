import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { EduConnectLogo } from '../../../components/common/EduConnectLogo';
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
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F7FA] px-4 py-10 text-[#1E293B]">
      <div className="mb-4 w-full max-w-[460px]">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B58A6] hover:underline"
        >
          ← Quay lại Trang chủ &amp; Khóa học Demo
        </Link>
      </div>
      <div className="w-full max-w-[460px] rounded-2xl border border-[#E2E8F0] bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center justify-between border-b border-[#E2E8F0] pb-5">
          <EduConnectLogo subtitle="Nền tảng học trực tuyến 1:1" />
          <span className="rounded-full bg-[#EBF4FF] px-3 py-1 text-xs font-semibold text-[#0B58A6]">
            {mode === 'login' ? 'Đăng nhập' : 'Đăng ký'}
          </span>
        </div>

        <div className="mb-5 grid grid-cols-2 rounded-lg bg-[#F1F5F9] p-1 text-sm font-medium">
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`rounded-md py-2 transition ${
              mode === 'login' ? 'bg-white text-[#0B58A6] shadow-xs' : 'text-[#64748B] hover:text-[#1E293B]'
            }`}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            onClick={() => switchMode('register')}
            className={`rounded-md py-2 transition ${
              mode === 'register' ? 'bg-white text-[#0B58A6] shadow-xs' : 'text-[#64748B] hover:text-[#1E293B]'
            }`}
          >
            Đăng ký tài khoản
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-1.5 text-sm font-medium text-[#1E293B]">
            <span>{mode === 'login' ? 'Vai trò truy cập' : 'Vai trò đăng ký'}</span>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#1E293B] outline-none focus:border-[#0B58A6]"
            >
              {activeRoleOptions.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
            <p className="text-xs font-normal text-[#64748B]">
              {mode === 'register'
                ? 'Tài khoản Giáo viên & Quản trị viên được cấp bởi Admin.'
                : ROLE_OPTIONS.find((item) => item.value === role)?.hint}
            </p>
          </label>

          {mode === 'register' && (
            <>
              <label className="block space-y-1.5 text-sm font-medium text-[#1E293B]">
                <span>Họ và tên</span>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nhập họ và tên"
                  className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm outline-none placeholder:text-[#94A3B8] focus:border-[#0B58A6]"
                />
              </label>

              <label className="block space-y-1.5 text-sm font-medium text-[#1E293B]">
                <span>Số điện thoại (tùy chọn)</span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Nhập số điện thoại"
                  className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm outline-none placeholder:text-[#94A3B8] focus:border-[#0B58A6]"
                />
              </label>
            </>
          )}

          <label className="block space-y-1.5 text-sm font-medium text-[#1E293B]">
            <span>Email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Nhập địa chỉ email"
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm outline-none placeholder:text-[#94A3B8] focus:border-[#0B58A6]"
            />
          </label>

          <label className="block space-y-1.5 text-sm font-medium text-[#1E293B]">
            <span>Mật khẩu</span>
            <input
              type="password"
              required
              minLength={mode === 'register' ? 6 : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'Tối thiểu 6 ký tự' : 'Nhập mật khẩu'}
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm outline-none placeholder:text-[#94A3B8] focus:border-[#0B58A6]"
            />
          </label>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-[#0B58A6] px-4 text-sm font-semibold text-white transition hover:bg-[#084681] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting
              ? 'Đang xử lý...'
              : mode === 'login'
                ? 'Đăng nhập vào hệ thống'
                : 'Tạo tài khoản & đăng nhập'}
          </button>
        </form>

        <p className="mt-6 border-t border-[#E2E8F0] pt-4 text-center text-xs text-[#64748B]">
          EduConnect · Kết nối trực tiếp với Backend Java Spring Boot &amp; WebSocket
        </p>
      </div>
    </div>
  );
}
