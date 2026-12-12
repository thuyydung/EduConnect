import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { EduConnectDemoVideoPlayer } from '../../components/common/EduConnectDemoVideoPlayer';
import { EduConnectLogo } from '../../components/common/EduConnectLogo';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../services/apiClient';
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

const CENTER_TEACHERS = [
  {
    id: 'teacher-1',
    name: 'Cô Thùy Dung',
    role: 'IELTS 8.0 · Chuyên gia Nền tảng & Giao tiếp 1:1',
    experience: '6 năm kinh nghiệm giảng dạy người mất gốc & trình độ Introduction - Preparation.',
    avatar: '/images/teachers/teacher-thuy-dung.jpg',
  },
  {
    id: 'teacher-2',
    name: 'Cô Nhung Hồng',
    role: 'IELTS 8.0 · Chuyên sâu Reading & Speaking',
    experience: 'Chuyên rèn kỹ năng Skimming/Scanning và phản xạ Speaking tự nhiên theo lộ trình cá nhân.',
    avatar: '/images/teachers/teacher-nhung-hong.jpg',
  },
  {
    id: 'teacher-3',
    name: 'Thầy Minh Khang',
    role: 'IELTS 8.5 · Chuyên gia Writing & Master',
    experience: 'Hướng dẫn chiến lược viết Task 2 mô hình PEEL và luyện đề bứt phá Band 6.5 - 7.5+.',
    avatar: '/images/teachers/teacher-minh-khang.jpg',
  },
  {
    id: 'teacher-4',
    name: 'Cô Lan Anh',
    role: 'IELTS 8.0 · Phát âm chuẩn IPA & Giao tiếp',
    experience: 'Chuyên chỉnh khẩu hình phát âm, ngữ điệu tự nhiên và phản xạ giao tiếp cho học viên mới.',
    avatar: '/images/teachers/teacher-lan-anh.jpg',
  },
  {
    id: 'teacher-5',
    name: 'Cô Bảo Trân',
    role: 'TESOL · Chuyên gia Listening & Ngữ pháp',
    experience: '5 năm đồng hành cùng học sinh THPT và sinh viên xây dựng nền tảng IELTS 4.5 - 6.0.',
    avatar: '/images/teachers/teacher-thuy-dung.jpg',
  },
  {
    id: 'teacher-6',
    name: 'Thầy Đức Huy',
    role: 'IELTS 8.0 · Luyện đề cấp tốc 1:1',
    experience: 'Tối ưu chiến thuật làm bài thi thật, kiểm soát thời gian và nâng Band Writing/Speaking.',
    avatar: '/images/teachers/teacher-minh-khang.jpg',
  },
];

const STUDENT_TESTIMONIALS = [
  {
    id: 'st-1',
    name: 'Trần Trung Phúc',
    account: 'trungphu****@gmail.com',
    achievement: 'Đạt IELTS 6.5 sau lộ trình Intensive 1:1 (36 buổi)',
    quote: 'Em cảm ơn thầy, cô và EduConnect nhiều ạ! Học 1:1 giúp em sửa lỗi phát âm và Writing ngay trên lớp nên tiến bộ rất nhanh.',
    avatar: '/images/students/student-1.jpg',
  },
  {
    id: 'st-2',
    name: 'Nguyễn Minh Anh',
    account: 'minhanh****@gmail.com',
    achievement: 'Hoàn thành chặng Foundation 4.5+ cùng Cô Nhung Hồng',
    quote: 'Trước đây em rất ngại nói tiếng Anh, nhưng nhờ các buổi học 1:1 nhẹ nhàng và lộ trình rõ ràng của trung tâm, giờ em đã tự tin hơn hẳn.',
    avatar: '/images/students/student-2.jpg',
  },
  {
    id: 'st-3',
    name: 'Lê Hoàng Nam',
    account: 'hoangnam****@gmail.com',
    achievement: 'Tăng 1.5 Band Reading & Listening sau 2 tháng học 1:1',
    quote: 'Slide bài giảng trực quan, giáo viên theo sát từng buổi và gửi báo cáo về cho gia đình nên em luôn giữ được nhịp học đều đặn.',
    avatar: '/images/students/student-3.jpg',
  },
  {
    id: 'st-4',
    name: 'Phạm Thảo Vy',
    account: 'thaovy****@gmail.com',
    achievement: 'Đạt IELTS 7.0 · Hoàn thành chặng Master cùng Thầy Minh Khang',
    quote: 'Em ấn tượng nhất là phần chấm chữa Writing Task 2 trực tiếp từng câu, giúp em hiểu rõ lỗi sai và nâng Band rất chắc.',
    avatar: '/images/students/student-4.jpg',
  },
  {
    id: 'st-5',
    name: 'Vũ Gia Huy',
    account: 'giahuy****@gmail.com',
    achievement: 'Hoàn thành khóa Tiếng Anh Nền Tảng 1:1 (Introduction)',
    quote: 'Từ người mất gốc hoàn toàn, sau 36 buổi học cùng Cô Lan Anh em đã tự tin nghe hiểu và giao tiếp các chủ đề hàng ngày.',
    avatar: '/images/students/student-1.jpg',
  },
];

export default function HomePage() {
  const { isAuthenticated, user } = useAuth();
  const [catalog, setCatalog] = useState<PublicCatalog>({ levels: [], courses: [] });
  const [loading, setLoading] = useState(true);
  const [selectedLevel, setSelectedLevel] = useState<string>('');
  const [teacherStartIdx, setTeacherStartIdx] = useState(0);
  const [activeTestimonial, setActiveTestimonial] = useState(0);

  // Demo Video Modal
  const [demoVideoModal, setDemoVideoModal] = useState<{
    courseTitle: string;
    levelName?: string | null;
    teacherName?: string;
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

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveTestimonial((prev) => (prev + 1) % STUDENT_TESTIMONIALS.length);
    }, 6000);
    return () => window.clearInterval(timer);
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
    <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B]">
      {/* Simple Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <EduConnectLogo subtitle="Trung tâm Tiếng Anh 1:1" />

          <nav className="hidden items-center gap-6 text-sm font-medium text-[#64748B] md:flex">
            <a href="#overview" className="transition hover:text-[#0B58A6]">
              Giới thiệu
            </a>
            <a href="#levels" className="transition hover:text-[#0B58A6]">
              Lộ trình
            </a>
            <a href="#demo-courses" className="transition hover:text-[#0B58A6]">
              Khóa học Demo
            </a>
            <a href="#teachers" className="transition hover:text-[#0B58A6]">
              Giáo viên
            </a>
            <a href="#testimonials" className="transition hover:text-[#0B58A6]">
              Cảm nhận
            </a>
            <button
              type="button"
              onClick={() => setChatOpen(true)}
              className="transition hover:text-[#0B58A6]"
            >
              Tư vấn
            </button>
          </nav>

          <div className="flex items-center gap-2.5">
            {isAuthenticated && user ? (
              <Link
                to={ROLE_HOME[user.role]}
                className="inline-flex min-h-9 items-center justify-center rounded-lg bg-[#0B58A6] px-4 text-sm font-semibold text-white transition hover:bg-[#084681]"
              >
                Vào lớp học
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex min-h-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white px-3.5 text-sm font-medium text-[#334155] transition hover:bg-slate-50"
                >
                  Đăng nhập
                </Link>
                <button
                  type="button"
                  onClick={() => setChatOpen(true)}
                  className="inline-flex min-h-9 items-center justify-center rounded-lg bg-[#0B58A6] px-3.5 text-sm font-semibold text-white transition hover:bg-[#084681]"
                >
                  Tư vấn ngay
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Banner with Background Image */}
      <section id="overview" className="border-b border-[#E2E8F0] bg-white">
        <div className="relative overflow-hidden bg-[#0A2D57]">
          <img
            src="/images/hero-banner.jpg"
            alt="Học tiếng Anh 1:1 trực tuyến tại EduConnect"
            className="absolute inset-0 h-full w-full object-cover object-right"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#072347]/95 via-[#0B4684]/85 to-[#0B58A6]/35"
          />

          <div className="relative z-10 mx-auto max-w-6xl px-6 py-16 md:py-24">
            <div className="max-w-xl text-white">
              <span className="inline-flex items-center rounded-full border border-white/25 bg-white/15 px-3.5 py-1 text-xs font-semibold text-blue-100 backdrop-blur-sm">
                Giới thiệu trung tâm EduConnect
              </span>
              <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight text-white md:text-4xl">
                Nền tảng học tiếng Anh 1:1 theo lộ trình cá nhân hóa
              </h1>
              <p className="mt-4 text-sm leading-7 text-blue-100 md:text-base">
                Tìm hiểu tổng quan lộ trình 5 cấp độ, xem trước các khóa học Demo và nhắn tin trực
                tiếp với trung tâm để được tư vấn xếp lớp trước khi cấp quyền vào học.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <a
                  href="#demo-courses"
                  className="inline-flex min-h-10 items-center justify-center rounded-lg bg-white px-5 text-sm font-bold text-[#0B58A6] shadow-sm transition hover:bg-blue-50"
                >
                  Xem khóa học Demo
                </a>
                <button
                  type="button"
                  onClick={() => setChatOpen(true)}
                  className="inline-flex min-h-10 items-center justify-center rounded-lg border border-white/35 bg-white/10 px-5 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
                >
                  Chat với trung tâm
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Lightweight 3-step summary strip */}
        <div className="mx-auto max-w-6xl px-6 py-8">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                step: '01',
                title: 'Xem trước lộ trình & Demo',
                desc: 'Tham khảo các chặng học và xem Video Demo lớp học 1:1.',
              },
              {
                step: '02',
                title: 'Trao đổi với trung tâm',
                desc: 'Nhắn tin để được tư vấn trình độ và khóa học phù hợp.',
              },
              {
                step: '03',
                title: 'Cấp quyền & Vào học',
                desc: 'Trung tâm kích hoạt tài khoản để bạn đăng nhập và chọn lịch học.',
              },
            ].map((item) => (
              <div key={item.step} className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EBF4FF] text-xs font-bold text-[#0B58A6]">
                  {item.step}
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-[#0F2742]">{item.title}</h2>
                  <p className="mt-1 text-xs leading-5 text-[#64748B]">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Center Levels Overview */}
      <section id="levels" className="mx-auto max-w-6xl px-6 pt-12">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#0F2742]">Lộ trình đào tạo 5 chặng</h2>
            <p className="mt-1 text-sm text-[#64748B]">
              Lộ trình từ nền tảng đến nâng cao — bấm vào chặng để xem khóa học Demo tương ứng
            </p>
          </div>
          {selectedLevel && (
            <button
              type="button"
              onClick={() => setSelectedLevel('')}
              className="text-xs font-semibold text-[#0B58A6] hover:underline"
            >
              Hiển thị tất cả
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {displayLevels.map((lvl, idx) => {
            const active = selectedLevel === lvl.name;
            return (
              <button
                key={lvl.id}
                type="button"
                onClick={() => setSelectedLevel(active ? '' : lvl.name)}
                className={`rounded-xl border p-4 text-left transition ${
                  active
                    ? 'border-[#0B58A6] bg-[#0B58A6] text-white'
                    : 'border-[#E2E8F0] bg-white hover:border-[#94A3B8]'
                }`}
              >
                <span
                  className={`text-[11px] font-semibold uppercase tracking-wider ${
                    active ? 'text-blue-100' : 'text-[#0B58A6]'
                  }`}
                >
                  Chặng 0{idx + 1}
                </span>
                <p className={`mt-1 text-sm font-bold ${active ? 'text-white' : 'text-[#0F2742]'}`}>
                  {lvl.name}
                </p>
                {lvl.targetRange && (
                  <p className={`mt-1 text-[11px] ${active ? 'text-blue-100' : 'text-[#64748B]'}`}>
                    {lvl.targetRange}
                  </p>
                )}
                {lvl.description && (
                  <p
                    className={`mt-2 line-clamp-2 text-xs leading-5 ${
                      active ? 'text-blue-50' : 'text-[#64748B]'
                    }`}
                  >
                    {lvl.description}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Demo Courses Overview */}
      <section id="demo-courses" className="mx-auto max-w-6xl px-6 py-12">
        <div className="mb-5">
          <h2 className="text-xl font-bold text-[#0F2742]">Khóa học Demo giới thiệu</h2>
          <p className="mt-1 text-sm text-[#64748B]">
            Xem Video Demo dạy học 1:1 (2 phút 30 giây) và nhắn tin để được trung tâm tư vấn lộ trình phù hợp
          </p>
        </div>

        {loading && catalog.courses.length === 0 ? (
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center text-sm text-[#64748B]">
            Đang tải thông tin khóa học...
          </div>
        ) : filteredCourses.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-white p-8 text-center text-sm text-[#64748B]">
            Chưa có khóa học Demo nào ở chặng này. Bạn có thể xem tất cả hoặc chat với trung tâm để được tư vấn!
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredCourses.map((course) => (
              <article
                key={course.id}
                className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-5 transition hover:border-[#CBD5E1]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="rounded-md bg-[#EBF4FF] px-2.5 py-1 font-semibold text-[#0B58A6]">
                      {course.levelName || 'Demo'}
                    </span>
                    <span className="font-medium text-[#64748B]">
                      {course.totalSessions || 36} buổi · 1:1
                    </span>
                  </div>

                  <h3 className="mt-3.5 text-base font-bold text-[#0F2742]">{course.title}</h3>
                  <p className="mt-2 line-clamp-3 text-xs leading-5 text-[#64748B]">
                    {course.description || 'Khóa học 1:1 theo lộ trình cá nhân hóa tại EduConnect.'}
                  </p>
                </div>

                <div className="mt-5 flex items-center gap-2.5 border-t border-[#F1F5F9] pt-4">
                  <button
                    type="button"
                    onClick={() =>
                      setDemoVideoModal({
                        courseTitle: course.title,
                        levelName: course.levelName,
                        teacherName: course.teacherName,
                      })
                    }
                    className="flex-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-semibold text-[#0F2742] transition hover:bg-slate-50"
                  >
                    Xem Video Demo
                  </button>
                  <button
                    type="button"
                    onClick={() => openConsultForCourse(course.title)}
                    className="flex-1 rounded-lg bg-[#0B58A6] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#084681]"
                  >
                    Tư vấn khóa này
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Center Teachers Section with Prev/Next */}
      <section id="teachers" className="mx-auto max-w-6xl px-6 pb-12">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#0F2742]">Đội ngũ giáo viên tại EduConnect</h2>
            <p className="mt-1 text-sm text-[#64748B]">
              Giáo viên trực tiếp giảng dạy 1:1 và đồng hành xuyên suốt lộ trình học của bạn
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setTeacherStartIdx(
                  (prev) => (prev - 1 + CENTER_TEACHERS.length) % CENTER_TEACHERS.length,
                )
              }
              aria-label="Xem giáo viên trước"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#CBD5E1] bg-white text-base font-bold text-[#0F2742] transition hover:border-[#0B58A6] hover:text-[#0B58A6]"
            >
              &lsaquo;
            </button>
            <button
              type="button"
              onClick={() => setTeacherStartIdx((prev) => (prev + 1) % CENTER_TEACHERS.length)}
              aria-label="Xem giáo viên tiếp theo"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#CBD5E1] bg-white text-base font-bold text-[#0F2742] transition hover:border-[#0B58A6] hover:text-[#0B58A6]"
            >
              &rsaquo;
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {[0, 1, 2].map((offset) => {
            const teacher =
              CENTER_TEACHERS[(teacherStartIdx + offset) % CENTER_TEACHERS.length];
            return (
              <div
                key={`${teacher.id}-${offset}`}
                className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white transition hover:border-[#CBD5E1]"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#EBF4FF]">
                  <img
                    src={teacher.avatar}
                    alt={teacher.name}
                    className="h-full w-full object-cover object-top"
                  />
                </div>
                <div className="p-5">
                  <h3 className="text-base font-bold text-[#0F2742]">{teacher.name}</h3>
                  <p className="mt-1 text-xs font-semibold text-[#0B58A6]">{teacher.role}</p>
                  <p className="mt-2 text-xs leading-5 text-[#64748B]">{teacher.experience}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Student Testimonials ("Lắng nghe và chia sẻ") with Prev/Next */}
      <section id="testimonials" className="mx-auto max-w-6xl px-6 pb-14">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-[#0F2742]">Lắng nghe và chia sẻ</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setActiveTestimonial(
                  (prev) => (prev - 1 + STUDENT_TESTIMONIALS.length) % STUDENT_TESTIMONIALS.length,
                )
              }
              aria-label="Xem chia sẻ trước"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#CBD5E1] bg-white text-base font-bold text-[#0F2742] transition hover:border-[#0B58A6] hover:text-[#0B58A6]"
            >
              &lsaquo;
            </button>
            <button
              type="button"
              onClick={() =>
                setActiveTestimonial((prev) => (prev + 1) % STUDENT_TESTIMONIALS.length)
              }
              aria-label="Xem chia sẻ tiếp theo"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#CBD5E1] bg-white text-base font-bold text-[#0F2742] transition hover:border-[#0B58A6] hover:text-[#0B58A6]"
            >
              &rsaquo;
            </button>
          </div>
        </div>

        {(() => {
          const item = STUDENT_TESTIMONIALS[activeTestimonial] || STUDENT_TESTIMONIALS[0];
          return (
            <div className="relative overflow-hidden rounded-xl border border-[#E2E8F0] bg-white px-6 py-8 shadow-sm sm:px-10">
              {/* Top-left two-tone blue diagonal accent */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-0 top-0 h-32 w-44 bg-[#0B66C3]"
                style={{ clipPath: 'polygon(0 0, 100% 0, 0 100%)' }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-0 top-0 h-24 w-32 bg-[#064B94]"
                style={{ clipPath: 'polygon(0 0, 100% 0, 0 100%)' }}
              />

              <div className="relative z-10 flex flex-col items-start gap-6 sm:flex-row sm:items-center">
                <img
                  src={item.avatar}
                  alt={item.name}
                  className="h-24 w-24 shrink-0 rounded-full border-4 border-white object-cover shadow-md sm:h-28 sm:w-28"
                />
                <div>
                  <h3 className="text-lg font-bold text-[#0B58A6]">{item.name}</h3>
                  <p className="mt-1 text-xs text-[#475569] sm:text-sm">
                    Tài khoản EduConnect: <span className="font-medium">{item.account}</span>
                  </p>
                  <p className="mt-0.5 text-xs font-medium text-[#334155] sm:text-sm">
                    {item.achievement}
                  </p>
                </div>
              </div>

              <div className="relative z-10 mt-6 flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="select-none font-serif text-5xl leading-none text-[#CBD5E1]"
                >
                  &ldquo;
                </span>
                <p className="pt-1 text-sm leading-6 text-[#475569] sm:text-base">{item.quote}</p>
              </div>

              {/* Pagination dots */}
              <div className="mt-7 flex items-center justify-center gap-2.5">
                {STUDENT_TESTIMONIALS.map((st, idx) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setActiveTestimonial(idx)}
                    aria-label={`Xem chia sẻ của ${st.name}`}
                    className={`h-2.5 w-2.5 rounded-full transition ${
                      idx === activeTestimonial
                        ? 'scale-110 bg-[#0B58A6]'
                        : 'bg-[#CBD5E1] hover:bg-[#94A3B8]'
                    }`}
                  />
                ))}
              </div>
            </div>
          );
        })()}
      </section>

      <footer className="border-t border-[#E2E8F0] bg-white py-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 text-xs text-[#64748B]">
          <span>EduConnect · Trung tâm học tiếng Anh trực tuyến 1:1</span>
          <span>Trang tổng quan giới thiệu &amp; tư vấn khóa học</span>
        </div>
      </footer>

      {/* Floating Support Chat Button */}
      {!chatOpen && (
        <button
          type="button"
          onClick={() => setChatOpen(true)}
          aria-label="Mở chat tư vấn với trung tâm"
          className="fixed bottom-6 right-6 z-40 flex items-center gap-2 rounded-full bg-[#0B58A6] px-4 py-3 text-xs font-semibold text-white shadow-lg transition hover:bg-[#084681]"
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

      {/* Demo Video Modal */}
      {demoVideoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2742]/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-5xl">
            <EduConnectDemoVideoPlayer
              courseTitle={demoVideoModal.courseTitle}
              levelName={demoVideoModal.levelName}
              teacherName={demoVideoModal.teacherName}
              onClose={() => setDemoVideoModal(null)}
              onConsult={() => {
                const title = demoVideoModal.courseTitle;
                setDemoVideoModal(null);
                openConsultForCourse(title);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
