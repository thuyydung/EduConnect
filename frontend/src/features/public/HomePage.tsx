import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { EduConnectLogo } from '../../components/common/EduConnectLogo';
import { EduConnectSlideViewer } from '../../components/common/EduConnectSlideViewer';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../services/apiClient';
import { safeParseJson, type EduSlide } from '../../types/curriculum';
import type { UserRole } from '../../types/auth';

interface PublicLevel {
  id: string;
  name: string;
  targetRange?: string | null;
  description?: string | null;
  lessonCount: number;
}

interface PublicDemoLesson {
  id: string;
  unitTitle: string;
  title: string;
  slidesJson: string;
}

interface PublicCourse {
  id: string;
  title: string;
  description?: string | null;
  levelName?: string | null;
  totalSessions: number;
  startDate?: string | null;
  endDate?: string | null;
  teacherName: string;
  slotCount: number;
  lessonCount: number;
  demoLessons: PublicDemoLesson[];
}

interface PublicCatalog {
  levels: PublicLevel[];
  courses: PublicCourse[];
}

interface ChatMessage {
  id: string;
  sender: 'visitor' | 'center';
  text: string;
  time: string;
}

const ROLE_HOME: Record<UserRole, string> = {
  STUDENT: '/student',
  TEACHER: '/teacher',
  ADMIN: '/admin',
  PARENT: '/parent',
};

const FALLBACK_DEMO_LEVELS: PublicLevel[] = [
  {
    id: 'demo-lvl-1',
    name: 'Introduction',
    targetRange: 'Đầu vào: CEFR A1 | Đầu ra: 3.0 - 3.5',
    description: 'Làm quen 4 kỹ năng, xây dựng vốn từ vựng giao tiếp & ngữ pháp câu đơn.',
    lessonCount: 2,
  },
  {
    id: 'demo-lvl-2',
    name: 'Foundation',
    targetRange: 'Đầu vào: 3.0 - 3.5 | Đầu ra: 4.0 - 4.5',
    description: 'Củng cố nền tảng Reading Skimming/Scanning & phản xạ Speaking Part 1.',
    lessonCount: 2,
  },
  {
    id: 'demo-lvl-3',
    name: 'Preparation',
    targetRange: 'Đầu vào: 4.0 - 4.5 | Đầu ra: 5.0 - 5.5',
    description: 'Chiến lược viết Writing Task 1 và xử lý dạng bài Reading Matching Headings.',
    lessonCount: 2,
  },
  {
    id: 'demo-lvl-4',
    name: 'Intensive',
    targetRange: 'Đầu vào: 5.0 - 5.5 | Đầu ra: 6.0 - 6.5',
    description: 'Tăng tốc Writing Task 2 mô hình PEEL và thảo luận chuyên sâu Speaking Part 2 & 3.',
    lessonCount: 2,
  },
  {
    id: 'demo-lvl-5',
    name: 'Master',
    targetRange: 'Đầu vào: 6.0 - 6.5 | Đầu ra: 7.0+',
    description: 'Academic Collocations, Hedging Language và Critical Reading đạt Band 7.0+.',
    lessonCount: 2,
  },
];

const FALLBACK_DEMO_COURSES: PublicCourse[] = [
  {
    id: 'demo-course-1',
    title: 'Demo: Tiếng Anh Nền Tảng 1:1 (Introduction)',
    description: 'Lộ trình 36 buổi dành cho người mất gốc: chuẩn hóa phát âm, từ vựng giao tiếp và câu đơn.',
    levelName: 'Introduction',
    totalSessions: 36,
    startDate: '01/12/2026',
    endDate: '28/02/2027',
    teacherName: 'Thùy Dung',
    slotCount: 2,
    lessonCount: 2,
    demoLessons: [
      {
        id: 'demo-l-1',
        unitTitle: 'Unit 1: Everyday Greetings',
        title: 'Lesson 1: Reading & Vocabulary Basics (Demo)',
        slidesJson: JSON.stringify([
          {
            id: 'd1-s1',
            layout: 'TITLE_COVER',
            title: 'Demo Slide · Unit 1: Everyday Greetings',
            subtitle: 'Làm quen từ vựng giao tiếp hàng ngày & cấu trúc câu đơn CEFR A1',
            points: ['Level: Introduction (CEFR A1 → 3.0 - 3.5)', 'Lộ trình: 36 buổi · Học 1:1 cùng giáo viên'],
          },
          {
            id: 'd1-s2',
            layout: 'BULLET_POINTS',
            title: 'Từ vựng trọng tâm (Core Vocabulary)',
            subtitle: 'Chủ đề: Greetings & Daily Introduction',
            points: [
              'introduce (v) — giới thiệu bản thân hoặc ai đó.',
              'hometown (n) — quê hương, nơi bạn sinh ra và lớn lên.',
              'friendly (adj) — thân thiện, dễ gần.',
            ],
            note: 'Học viên thực hành đặt câu trực tiếp 1:1 với giáo viên trong phòng học.',
          },
          {
            id: 'd1-s3',
            layout: 'KEY_TAKEAWAY',
            title: 'Kết quả đạt được sau khóa Introduction',
            subtitle: 'Cam kết đầu ra 3.0 - 3.5 sau 36 buổi',
            points: [
              'Tự tin giới thiệu bản thân và giao tiếp chủ đề quen thuộc.',
              'Hoàn thành bài tập Pre-class & Post-class gửi điểm tự động cho Phụ huynh.',
            ],
          },
        ]),
      },
    ],
  },
  {
    id: 'demo-course-2',
    title: 'Demo: IELTS Foundation 1:1 (3.0 → 4.5)',
    description: 'Lộ trình 36 buổi rèn kỹ năng Skimming/Scanning và công thức trả lời Speaking Part 1 3 bước.',
    levelName: 'Foundation',
    totalSessions: 36,
    startDate: '05/12/2026',
    endDate: '05/03/2027',
    teacherName: 'Nhung Hồng',
    slotCount: 2,
    lessonCount: 2,
    demoLessons: [
      {
        id: 'demo-l-2',
        unitTitle: 'Unit 1: Relationships',
        title: 'Lesson 1: Reading - Family & Friends (Demo)',
        slidesJson: JSON.stringify([
          {
            id: 'd2-s1',
            layout: 'TITLE_COVER',
            title: 'Demo Slide · Unit 1: Reading - Family & Friends',
            subtitle: 'Chiến lược Skimming & Scanning cho bài đọc Foundation (Band 4.0 - 4.5)',
            points: ['Level: Foundation (3.0 - 3.5 → 4.0 - 4.5)', 'Lộ trình: 36 buổi · 1:1 P2P'],
          },
          {
            id: 'd2-s2',
            layout: 'BULLET_POINTS',
            title: 'Quy trình đọc hiểu 3 bước',
            subtitle: 'Tối ưu tốc độ làm bài Reading',
            points: [
              'Skimming: Đọc tiêu đề và câu chủ đề mỗi đoạn trong 60 giây.',
              'Scanning: Gạch chân Keywords (tên riêng, năm, con số) ở câu hỏi.',
              'Paraphrase: Đối chiếu từ đồng nghĩa giữa câu hỏi và đoạn văn.',
            ],
          },
        ]),
      },
    ],
  },
  {
    id: 'demo-course-3',
    title: 'Demo: IELTS Intensive 1:1 (5.0 → 6.5)',
    description: 'Lộ trình 36 buổi bứt phá Writing Task 2 mô hình PEEL và Speaking Part 2 & 3 chuyên sâu.',
    levelName: 'Intensive',
    totalSessions: 36,
    startDate: '10/12/2026',
    endDate: '10/03/2027',
    teacherName: 'Thùy Dung',
    slotCount: 2,
    lessonCount: 2,
    demoLessons: [
      {
        id: 'demo-l-3',
        unitTitle: 'Unit 1: Environment & Society',
        title: 'Lesson 1: Writing Task 2 - Opinion Essay (Demo)',
        slidesJson: JSON.stringify([
          {
            id: 'd3-s1',
            layout: 'TITLE_COVER',
            title: 'Demo Slide · Writing Task 2: Opinion Essay',
            subtitle: 'Phát triển đoạn thân bài chặt chẽ theo mô hình PEEL (Band 6.0 - 6.5)',
            points: ['Level: Intensive (5.0 - 5.5 → 6.0 - 6.5)', 'Lộ trình: 36 buổi chuyên sâu'],
          },
          {
            id: 'd3-s2',
            layout: 'BULLET_POINTS',
            title: 'Mô hình đoạn văn PEEL',
            subtitle: 'Point → Explain → Example → Link',
            points: [
              'P (Point): Nêu luận điểm chính rõ ràng ngay đầu đoạn.',
              'E (Explain): Giải thích nguyên nhân và cơ chế tác động.',
              'E (Example) & L (Link): Đưa ví dụ thực tế và chốt lại câu hỏi đề bài.',
            ],
          },
        ]),
      },
    ],
  },
];

export default function HomePage() {
  const { isAuthenticated, user } = useAuth();
  const [catalog, setCatalog] = useState<PublicCatalog>({ levels: [], courses: [] });
  const [loading, setLoading] = useState(true);
  const [selectedLevel, setSelectedLevel] = useState<string>('');

  // Slide Demo Modal
  const [demoSlideModal, setDemoSlideModal] = useState<{
    courseTitle: string;
    lessonTitle: string;
    slides: EduSlide[];
  } | null>(null);

  // Center Consultation Chat Drawer
  const [chatOpen, setChatOpen] = useState(false);
  const [chatName, setChatName] = useState('');
  const [chatContact, setChatContact] = useState('');
  const [chatCourse, setChatCourse] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'center',
      text: 'Xin chào! Chào mừng bạn đến với EduConnect. Bạn hãy xem các khóa học Demo và nhắn tin cho trung tâm để được tư vấn lộ trình & cấp quyền tài khoản vào học 1:1 nhé!',
      time: 'Trung tâm EduConnect',
    },
  ]);

  useEffect(() => {
    let active = true;
    apiRequest<PublicCatalog>('/public/catalog')
      .then((data) => {
        if (active) setCatalog(data);
      })
      .catch(() => {
        // Keep empty state gracefully if backend is offline
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const displayLevels = catalog.levels.length > 0 ? catalog.levels : FALLBACK_DEMO_LEVELS;
  const displayCourses = catalog.courses.length > 0 ? catalog.courses : FALLBACK_DEMO_COURSES;
  const filteredCourses = selectedLevel
    ? displayCourses.filter((c) => c.levelName === selectedLevel)
    : displayCourses;

  const openConsultForCourse = (courseTitle: string) => {
    setChatCourse(courseTitle);
    setChatInput(`Tôi muốn tìm hiểu và đăng ký học thử khóa "${courseTitle}".`);
    setChatOpen(true);
  };

  const handleSendChat = async (e: FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const text = chatInput.trim();
    const now = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

    setMessages((prev) => [
      ...prev,
      { id: `v-${Date.now()}`, sender: 'visitor', text, time: now },
    ]);
    setChatInput('');
    setSendingChat(true);

    try {
      const res = await apiRequest<{ reply: string }>('/public/inquiries', {
        method: 'POST',
        body: JSON.stringify({
          fullName: chatName,
          contact: chatContact,
          courseTitle: chatCourse,
          message: text,
        }),
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `c-${Date.now()}`,
          sender: 'center',
          text: res.reply,
          time: 'Tư vấn viên EduConnect',
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `c-${Date.now()}`,
          sender: 'center',
          text: 'Trung tâm đã ghi nhận tin nhắn của bạn. Sau khi trao đổi, Admin sẽ cấp quyền tài khoản để bạn đăng nhập vào học!',
          time: 'Tư vấn viên EduConnect',
        },
      ]);
    } finally {
      setSendingChat(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#1E293B]">
      {/* Public Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6">
          <EduConnectLogo subtitle="Trung tâm học trực tuyến 1:1" />

          <nav className="hidden items-center gap-7 text-sm font-medium text-[#475569] md:flex">
            <a href="#levels" className="hover:text-[#0B58A6]">
              Lộ trình Level
            </a>
            <a href="#demo-courses" className="hover:text-[#0B58A6]">
              Khóa học Demo
            </a>
            <a href="#how-it-works" className="hover:text-[#0B58A6]">
              Quy trình vào học
            </a>
            <button
              type="button"
              onClick={() => setChatOpen(true)}
              className="hover:text-[#0B58A6]"
            >
              Chat với trung tâm
            </button>
          </nav>

          <div className="flex items-center gap-3">
            {isAuthenticated && user ? (
              <Link
                to={ROLE_HOME[user.role]}
                className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[#0B58A6] px-4 text-sm font-semibold text-white transition hover:bg-[#084681]"
              >
                Vào không gian của tôi
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#1E293B] transition hover:bg-slate-50"
                >
                  Đăng nhập
                </Link>
                <Link
                  to="/login?mode=register"
                  className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[#0B58A6] px-4 text-sm font-semibold text-white transition hover:bg-[#084681]"
                >
                  Đăng ký
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Banner */}
      <section className="mx-auto max-w-7xl px-6 pt-8">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B58A6] via-[#0B58A6] to-[#083F7A] p-8 text-white md:p-12">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-blue-100">
              Nền tảng học 1:1 EduConnect
            </span>
            <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight md:text-4xl">
              Trải nghiệm khóa học Demo trước khi đăng ký chính thức
            </h1>
            <p className="mt-4 text-sm leading-6 text-blue-100 md:text-base">
              Xem trước lộ trình Level, Slide bài giảng chuẩn EduConnect và trao đổi trực tiếp với
              trung tâm để được tư vấn xếp lớp và cấp quyền vào học 1:1 cùng giáo viên.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href="#demo-courses"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-white px-5 text-sm font-bold text-[#0B58A6] shadow-sm transition hover:bg-blue-50"
              >
                Xem các khóa học Demo
              </a>
              <button
                type="button"
                onClick={() => setChatOpen(true)}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-white/30 bg-white/10 px-5 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                Chat tư vấn với trung tâm
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 3-Step Flow */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-6 pt-10">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              step: '01',
              title: 'Xem khóa học Demo & Slide',
              desc: 'Tham khảo các Level từ Introduction đến Master, xem thử Slide bài giảng và số buổi học.',
            },
            {
              step: '02',
              title: 'Chat tư vấn với Trung tâm',
              desc: 'Trao đổi mục tiêu, trình độ đầu vào và lịch rảnh trực tiếp với tư vấn viên EduConnect.',
            },
            {
              step: '03',
              title: 'Được cấp quyền & Vào học 1:1',
              desc: 'Trung tâm xác nhận và cấp quyền tài khoản để bạn đăng nhập, chọn lịch cố định và vào lớp.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-2xl border border-[#E2E8F0] bg-white p-5"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#EBF4FF] text-xs font-bold text-[#0B58A6]">
                {item.step}
              </span>
              <h2 className="mt-3 text-base font-bold text-[#0F2742]">{item.title}</h2>
              <p className="mt-1.5 text-xs leading-5 text-[#64748B]">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Center Levels */}
      <section id="levels" className="mx-auto max-w-7xl px-6 pt-10">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#0F2742]">Lộ trình Level tại EduConnect</h2>
            <p className="mt-1 text-sm text-[#64748B]">
              Chọn một Level để lọc nhanh các khóa học Demo tương ứng
            </p>
          </div>
          {selectedLevel && (
            <button
              type="button"
              onClick={() => setSelectedLevel('')}
              className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0B58A6] hover:bg-[#EBF4FF]"
            >
              Xem tất cả Level
            </button>
          )}
        </div>

        {displayLevels.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 text-center text-sm text-[#64748B]">
            {loading ? 'Đang tải danh sách Level...' : 'Chưa có dữ liệu Level từ trung tâm.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {displayLevels.map((lvl, idx) => {
              const active = selectedLevel === lvl.name;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => setSelectedLevel(active ? '' : lvl.name)}
                  className={`rounded-2xl border p-4 text-left transition ${
                    active
                      ? 'border-[#0B58A6] bg-[#0B58A6] text-white shadow-sm'
                      : 'border-[#E2E8F0] bg-white hover:border-[#0B58A6]/50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`text-[11px] font-bold uppercase tracking-wider ${active ? 'text-blue-200' : 'text-[#0B58A6]'}`}>
                      Chặng 0{idx + 1}
                    </span>
                    <span className={`text-[11px] font-semibold ${active ? 'text-blue-100' : 'text-[#64748B]'}`}>
                      36 buổi
                    </span>
                  </div>
                  <p className={`mt-1.5 text-sm font-bold ${active ? 'text-white' : 'text-[#0F2742]'}`}>
                    {lvl.name}
                  </p>
                  {lvl.targetRange && (
                    <p className={`mt-1 text-[11px] ${active ? 'text-blue-100' : 'text-[#64748B]'}`}>
                      {lvl.targetRange}
                    </p>
                  )}
                  {lvl.description && (
                    <p className={`mt-2 line-clamp-2 text-[11px] leading-4 ${active ? 'text-blue-50' : 'text-[#64748B]'}`}>
                      {lvl.description}
                    </p>
                  )}
                  <span
                    className={`mt-3 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      active ? 'bg-white/20 text-white' : 'bg-[#EBF4FF] text-[#0B58A6]'
                    }`}
                  >
                    {lvl.lessonCount} bài học chuẩn
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Demo Courses Grid */}
      <section id="demo-courses" className="mx-auto max-w-7xl px-6 py-10">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#0F2742]">
              Các khóa học Demo ({filteredCourses.length})
            </h2>
            <p className="mt-1 text-sm text-[#64748B]">
              Xem trước Slide bài giảng EduConnect và liên hệ tư vấn để được cấp quyền vào học
            </p>
          </div>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#64748B]">
            Đang tải danh sách khóa học Demo...
          </div>
        ) : filteredCourses.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center text-sm text-[#64748B]">
            Chưa có khóa học Demo nào phù hợp. Hãy nhắn tin cho trung tâm để được tư vấn!
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredCourses.map((course) => {
              const firstDemoWithSlides = course.demoLessons.find(
                (l) => safeParseJson<EduSlide[]>(l.slidesJson, []).length > 0,
              );
              const demoSlides = firstDemoWithSlides
                ? safeParseJson<EduSlide[]>(firstDemoWithSlides.slidesJson, [])
                : [];

              return (
                <article
                  key={course.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-6 transition hover:border-[#B8D0EA] hover:shadow-md"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {course.levelName ? (
                        <span className="rounded-full bg-[#EBF4FF] px-3 py-1 text-xs font-semibold text-[#0B58A6]">
                          {course.levelName}
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                          Demo Course
                        </span>
                      )}
                      <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                        {course.totalSessions || 36} buổi
                      </span>
                    </div>

                    <h3 className="mt-4 text-lg font-bold text-[#0F2742]">{course.title}</h3>
                    <p className="mt-2 line-clamp-2 min-h-[40px] text-xs leading-5 text-[#64748B]">
                      {course.description || 'Khóa học 1:1 theo lộ trình cá nhân hóa tại EduConnect.'}
                    </p>

                    <div className="mt-4 space-y-1.5 rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-3 text-xs text-[#475569]">
                      <p>
                        Giáo viên: <strong className="text-[#1E293B]">{course.teacherName}</strong>
                      </p>
                      <p>
                        Lịch mở: <strong>{course.slotCount}</strong> khung giờ cố định ·{' '}
                        <strong>{course.lessonCount}</strong> bài học
                      </p>
                      {(course.startDate || course.endDate) && (
                        <p>
                          Thời gian: {course.startDate || '--'} → {course.endDate || '--'}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap gap-2.5">
                    {demoSlides.length > 0 && firstDemoWithSlides && (
                      <button
                        type="button"
                        onClick={() =>
                          setDemoSlideModal({
                            courseTitle: course.title,
                            lessonTitle: `Demo · ${firstDemoWithSlides.title}`,
                            slides: demoSlides,
                          })
                        }
                        className="flex-1 rounded-xl border border-[#0B58A6] bg-white px-3 py-2.5 text-xs font-semibold text-[#0B58A6] transition hover:bg-[#EBF4FF]"
                      >
                        Xem Slide Demo
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openConsultForCourse(course.title)}
                      className="flex-1 rounded-xl bg-[#0B58A6] px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-[#084681]"
                    >
                      Chat tư vấn đăng ký
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <footer className="border-t border-[#E2E8F0] bg-white py-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 text-xs text-[#64748B]">
          <span>EduConnect · Nền tảng học trực tuyến 1:1</span>
          <span>Xem khóa học Demo · Tư vấn lộ trình · Cấp quyền vào học</span>
        </div>
      </footer>

      {/* Floating Support Chat Button */}
      {!chatOpen && (
        <button
          type="button"
          onClick={() => setChatOpen(true)}
          aria-label="Mở chat tư vấn với trung tâm"
          className="fixed bottom-6 right-6 z-40 flex items-center gap-2.5 rounded-full bg-[#4F46E5] px-5 py-3.5 text-sm font-semibold text-white shadow-[0_10px_30px_rgba(79,70,229,0.35)] transition hover:-translate-y-0.5"
        >
          <span>Chat tư vấn</span>
        </button>
      )}

      {/* Consultation Chat Drawer */}
      {chatOpen && (
        <div className="fixed bottom-6 right-6 z-50 flex h-[540px] w-[380px] max-w-[calc(100vw-32px)] flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl">
          <div className="flex items-center justify-between bg-[#0B58A6] px-5 py-4 text-white">
            <div>
              <h3 className="text-sm font-bold">Tư vấn tuyển sinh EduConnect</h3>
              <p className="text-[11px] text-blue-100">
                Trao đổi để được xếp lớp &amp; cấp quyền vào học
              </p>
            </div>
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              className="rounded-lg bg-white/15 px-2.5 py-1 text-xs font-semibold hover:bg-white/25"
            >
              Đóng
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <input
              value={chatName}
              onChange={(e) => setChatName(e.target.value)}
              placeholder="Họ và tên của bạn"
              className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#0B58A6]"
            />
            <input
              value={chatContact}
              onChange={(e) => setChatContact(e.target.value)}
              placeholder="SĐT hoặc Email"
              className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#0B58A6]"
            />
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-[#FAFCFE] p-4">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.sender === 'visitor' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-5 ${
                    m.sender === 'visitor'
                      ? 'rounded-br-sm bg-[#0B58A6] text-white'
                      : 'rounded-bl-sm border border-[#E2E8F0] bg-white text-[#1E293B]'
                  }`}
                >
                  {m.text}
                </div>
                <span className="mt-1 text-[10px] text-[#94A3B8]">{m.time}</span>
              </div>
            ))}
          </div>

          <form onSubmit={handleSendChat} className="flex gap-2 border-t border-[#E2E8F0] p-3">
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Nhập câu hỏi tư vấn khóa học..."
              className="min-w-0 flex-1 rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs outline-none focus:border-[#0B58A6]"
            />
            <button
              type="submit"
              disabled={sendingChat}
              className="rounded-xl bg-[#0B58A6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#084681] disabled:opacity-60"
            >
              Gửi
            </button>
          </form>
        </div>
      )}

      {/* Demo Slide Modal */}
      {demoSlideModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2742]/60 p-4">
          <div className="w-full max-w-4xl">
            <EduConnectSlideViewer
              courseOrLevelName={demoSlideModal.courseTitle}
              lessonTitle={demoSlideModal.lessonTitle}
              slides={demoSlideModal.slides}
              onClose={() => setDemoSlideModal(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
