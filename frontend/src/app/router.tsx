import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../contexts/AuthContext';
import type { UserRole } from '../types/auth';
import LoginPage from '../features/auth/pages/LoginPage';
import HomePage from '../features/public/HomePage';
import StudentPortal from '../features/student/StudentPortal';
import TeacherPortal from '../features/teacher/TeacherPortal';
import AdminPortal from '../features/admin/AdminPortal';
import ParentPortal from '../features/parent/ParentPortal';

const ROLE_HOME: Record<UserRole, string> = {
  STUDENT: '/student',
  TEACHER: '/teacher',
  ADMIN: '/admin',
  PARENT: '/parent',
};

function ProtectedRoute({ allowedRole, children }: { allowedRole: UserRole; children: ReactNode }) {
  const { isAuthenticated, user } = useAuth();

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== allowedRole) {
    return <Navigate to={ROLE_HOME[user.role]} replace />;
  }

  return <>{children}</>;
}

function PublicOnlyLogin() {
  const { isAuthenticated, user } = useAuth();
  if (isAuthenticated && user) {
    return <Navigate to={ROLE_HOME[user.role]} replace />;
  }
  return <LoginPage />;
}

export function AppRouter() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<PublicOnlyLogin />} />

      <Route
        path="/student/*"
        element={
          <ProtectedRoute allowedRole="STUDENT">
            <StudentPortal onLogout={handleLogout} />
          </ProtectedRoute>
        }
      />

      <Route
        path="/teacher/*"
        element={
          <ProtectedRoute allowedRole="TEACHER">
            <TeacherPortal onLogout={handleLogout} />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/*"
        element={
          <ProtectedRoute allowedRole="ADMIN">
            <AdminPortal onLogout={handleLogout} />
          </ProtectedRoute>
        }
      />

      <Route
        path="/parent/*"
        element={
          <ProtectedRoute allowedRole="PARENT">
            <ParentPortal onLogout={handleLogout} />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
