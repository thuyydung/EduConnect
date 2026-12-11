# EduConnect — Nền tảng học trực tuyến 1:1

## Cấu trúc dự án

```text
EduConnect/
├── frontend/          # React + TypeScript + Vite + Tailwind CSS (4 phân hệ: Student, Teacher, Admin, Parent)
├── backend/           # Java 21 + Spring Boot 3 (REST API, Security, WebSocket P2P Signaling, Scheduler)
└── supabase/          # SQL migrations cho Supabase PostgreSQL
```

## Cách chạy

### 1. Frontend (`frontend/`)
```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

### 2. Backend (`backend/`)
1. Copy `backend/src/main/resources/application-local.properties.example` thành `backend/src/main/resources/application-local.properties` và điền mật khẩu Supabase DB.
2. Trong PowerShell, chạy script local:
```powershell
cd backend
.\run-local.ps1
```
The script activates the `local` profile and defaults Hibernate schema management to `none`. It generates a temporary JWT secret if `JWT_SECRET` is unset; set a stable secret in your environment if tokens must survive restarts.

## Security and media configuration

Migration `supabase/migrations/004_student_integrity.sql` must be applied after migrations 001–003.
Configure a unique `JWT_SECRET` with at least 32 bytes before starting the backend; the app intentionally has no development fallback.
To enable private uploads, set `SUPABASE_URL`, `SUPABASE_STORAGE_BUCKET` (a private bucket), and `SUPABASE_STORAGE_SERVICE_ROLE_KEY`.
To use TURN for restrictive NAT/firewall networks, configure `TURN_URLS` and the Coturn REST `TURN_SHARED_SECRET`; the backend returns short-lived credentials. Without TURN settings, the client uses STUN only.

Student enrollment is assigned by an administrator through `POST /api/admin/courses/{courseId}/enrollments` with `{ "studentId": "..." }`.
