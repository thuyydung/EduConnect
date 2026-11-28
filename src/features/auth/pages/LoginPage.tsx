import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { EduConnectLogo } from '../../../components/common/EduConnectLogo';
import { useAuth } from '../../../contexts/AuthContext';
import type { UserRole } from '../../../types/auth';

const ROLE_OPTIONS: { value: UserRole; label: string; route: string; hint: string }[] = [
  { value: 'STUDENT', label: 'Học viên', route: '/student', hint: 'Lịch học 1:1, bài giảng, bài tập & phòng học P2P' },
  { value: 'TEACHER', label: 'Giáo viên', route: '/teacher', hint: 'Đăng ký lịch dạy, điểm danh, chấm điểm & lớp 1:1' },
  { value: 'ADMIN', label: 'Quản trị viên (Admin)', route: '/admin', hint: 'Quản lý người dùng, khóa học, lịch cố định & record' },
  { value: 'PARENT', label: 'Phụ huynh', route: '/parent', hint: 'Thống kê chất lượng & bảng điểm bài tập tự động' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('STUDENT');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    login({ email, password, role });
    const target = ROLE_OPTIONS.find((r) => r.value === role)?.route ?? '/student';
    navigate(target, { replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F7FA] px-4 py-10 text-[#1E293B]">
      <div className="w-full max-w-[460px] rounded-2xl border border-[#E2E8F0] bg-white p-8 shadow-sm">
        <div className="mb-7 flex items-center justify-between border-b border-[#E2E8F0] pb-6">
          <EduConnectLogo subtitle="Nền tảng học trực tuyến 1:1" />
          <span className="rounded-full bg-[#EBF4FF] px-3 py-1 text-xs font-semibold text-[#0B58A6]">
            Đăng nhập
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-1.5 text-sm font-medium text-[#1E293B]">
            <span>Vai trò truy cập</span>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#1E293B] outline-none focus:border-[#0B58A6]"
            >
              {ROLE_OPTIONS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
            <p className="text-xs font-normal text-[#64748B]">
              {ROLE_OPTIONS.find((item) => item.value === role)?.hint}
            </p>
          </label>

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
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Nhập mật khẩu"
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm outline-none placeholder:text-[#94A3B8] focus:border-[#0B58A6]"
            />
          </label>

          <button
            type="submit"
            className="mt-2 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-[#0B58A6] px-4 text-sm font-semibold text-white transition hover:bg-[#084681]"
          >
            Đăng nhập vào hệ thống
          </button>
        </form>

        <p className="mt-6 border-t border-[#E2E8F0] pt-4 text-center text-xs text-[#64748B]">
          EduConnect · Kết nối trực tiếp với Backend Java Spring Boot &amp; WebSocket
        </p>
      </div>
    </div>
  );
}
