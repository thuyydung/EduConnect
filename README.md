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
1. Copy `backend/src/main/resources/application-local.properties.example` thành `application-local.properties` và điền mật khẩu Supabase DB.
2. Chạy Spring Boot:
```powershell
cd backend
mvn spring-boot:run -Dspring-boot.run.profiles=local
```
