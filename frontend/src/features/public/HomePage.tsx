import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { EduConnectDemoVideoPlayer } from '../../components/common/EduConnectDemoVideoPlayer';
import { EduConnectLogo } from '../../components/common/EduConnectLogo';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../services/apiClient';
import { formatVnd, getCourseFee } from '../../types/curriculum';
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
    avatar: '/images/teachers/teacher-lan-anh.png',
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
    avatar: '/images/teachers/teacher-duc-huy.png',
  },
];

const STUDENT_TESTIMONIALS = [
  {
    id: 'st-1',
    name: 'Trần Trung Phúc',
    account: 'trungphu****@gmail.com',
    achievement: 'Đạt IELTS 6.5 sau lộ trình Intensive 1:1 (36 buổi)',
    quote: 'Em cảm ơn thầy, cô và EduConnect nhiều ạ! Học 1:1 giúp em sửa lỗi phát âm và Writing ngay trên lớp nên tiến bộ rất nhanh.',
    avatar: '/images/teachers/teacher-minh-khang.jpg',
  },
  {
    id: 'st-2',
    name: 'Nguyễn Minh Anh',
    account: 'minhanh****@gmail.com',
    achievement: 'Hoàn thành chặng Foundation 4.5+ cùng Cô Nhung Hồng',
    quote: 'Trước đây em rất ngại nói tiếng Anh, nhưng nhờ các buổi học 1:1 nhẹ nhàng và lộ trình rõ ràng của trung tâm, giờ em đã tự tin hơn hẳn.',
    avatar: '/images/teachers/teacher-nhung-hong.jpg',
  },
  {
    id: 'st-3',
    name: 'Lê Hoàng Nam',
    account: 'hoangnam****@gmail.com',
    achievement: 'Tăng 1.5 Band Reading & Listening sau 2 tháng học 1:1',
    quote: 'Slide bài giảng trực quan, giáo viên theo sát từng buổi và gửi báo cáo về cho gia đình nên em luôn giữ được nhịp học đều đặn.',
    avatar: '/images/teachers/teacher-duc-huy.png',
  },
  {
    id: 'st-4',
    name: 'Phạm Thảo Vy',
    account: 'thaovy****@gmail.com',
    achievement: 'Đạt IELTS 7.0 · Hoàn thành chặng Master cùng Thầy Minh Khang',
    quote: 'Em ấn tượng nhất là phần chấm chữa Writing Task 2 trực tiếp từng câu, giúp em hiểu rõ lỗi sai và nâng Band rất chắc.',
    avatar: '/images/teachers/teacher-lan-anh.png',
  },
  {
    id: 'st-5',
    name: 'Vũ Gia Huy',
    account: 'giahuy****@gmail.com',
    achievement: 'Hoàn thành khóa Tiếng Anh Nền Tảng 1:1 (Introduction)',
    quote: 'Từ người mất gốc hoàn toàn, sau 36 buổi học cùng Cô Lan Anh em đã tự tin nghe hiểu và giao tiếp các chủ đề hàng ngày.',
    avatar: '/images/teachers/teacher-thuy-dung.jpg',
  },
];

export default function HomePage() {
  const { isAuthenticated, user } = useAuth();
  const [catalog, setCatalog] = useState<PublicCatalog>({ levels: [], courses: [] });
  const [loading, setLoading] = useState(true);
  const [selectedLevel, setSelectedLevel] = useState<string>('');
  const [courseSearch, setCourseSearch] = useState<string>('');
  const [showAllCourses, setShowAllCourses] = useState<boolean>(false);
  const [teacherStartIdx, setTeacherStartIdx] = useState(0);
  const [activeTestimonial, setActiveTestimonial] = useState(0);

  // Demo Video Modal
  const [demoVideoModal, setDemoVideoModal] = useState<{
    courseTitle: string;
    levelName?: string | null;
    teacherName?: string;
  } | null>(null);

  // Guest Purchase Modal (Cách 2: gửi đơn chờ Admin duyệt & cấp tài khoản)
  const [buyCourseModal, setBuyCourseModal] = useState<PublicCourse | null>(null);
  const [buyName, setBuyName] = useState('');
  const [buyEmail, setBuyEmail] = useState('');
  const [buyPhone, setBuyPhone] = useState('');
  const [buyNote, setBuyNote] = useState('');
  const [buyBusy, setBuyBusy] = useState(false);
  const [buyError, setBuyError] = useState('');
  const [buySuccess, setBuySuccess] = useState('');
  const [stripeBanner, setStripeBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get('stripe_session_id');
    const cancelled = params.get('stripe_cancel');
    if (sessionId) {
      window.history.replaceState({}, '', window.location.pathname);
      apiRequest<{ paid: boolean; emailSent?: boolean; emailError?: string; message: string }>('/public/stripe/verify', {
        method: 'POST',
        body: JSON.stringify({ sessionId }),
      })
        .then(res => {
          const emailNote =
            res.emailSent === false && res.emailError
              ? ` (Lỗi gửi email: ${res.emailError})`
              : res.emailSent
                ? ' Đã gửi email xác nhận vào hộp thư của bạn.'
                : '';
          setStripeBanner({
            type: res.paid ? 'ok' : 'err',
            text:
              (res.message || 'Thanh toán Stripe thành công! Đơn hàng đang chờ Admin duyệt & cấp tài khoản.') +
              emailNote,
          });
        })
        .catch(err => {
          setStripeBanner({
            type: 'err',
            text: err instanceof Error ? err.message : 'Không xác minh được giao dịch Stripe.',
          });
        });
    } else if (cancelled) {
      window.history.replaceState({}, '', window.location.pathname);
      setStripeBanner({ type: 'err', text: 'Bạn đã hủy giao dịch thanh toán Stripe.' });
    }
  }, []);

  const openBuyModal = (course: PublicCourse) => {
    setBuyCourseModal(course);
    setBuyError('');
    setBuySuccess('');
  };

  const handleStripeCheckout = async (event?: FormEvent) => {
    if (event) event.preventDefault();
    if (!buyCourseModal) return;
    if (!buyName.trim() || !buyEmail.trim()) {
      setBuyError('Vui lòng nhập đầy đủ họ tên và email.');
      return;
    }
    setBuyBusy(true);
    setBuyError('');
    try {
      const amount = getCourseFee(buyCourseModal.title);
      const res = await apiRequest<{ sessionId: string; checkoutUrl: string }>('/public/stripe/create-session', {
        method: 'POST',
        body: JSON.stringify({
          courseId: buyCourseModal.id,
          courseTitle: buyCourseModal.title,
          fullName: buyName.trim(),
          email: buyEmail.trim(),
          phone: buyPhone.trim(),
          note: buyNote.trim(),
          amount,
          originUrl: window.location.origin,
        }),
      });
      window.location.href = res.checkoutUrl;
    } catch (err) {
      setBuyError(err instanceof Error ? err.message : 'Không tạo được phiên thanh toán Stripe.');
      setBuyBusy(false);
    }
  };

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
  const filteredCourses = displayCourses.filter((c) => {
    const matchLevel = !selectedLevel || c.levelName === selectedLevel;
    const q = courseSearch.trim().toLowerCase();
    const matchQuery =
      !q ||
      c.title.toLowerCase().includes(q) ||
      (c.teacherName || '').toLowerCase().includes(q) ||
      (c.levelName || '').toLowerCase().includes(q);
    return matchLevel && matchQuery;
  });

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
    <div className="flex h-screen flex-col overflow-hidden bg-[#F5F9F8] text-[#1E293B]">
      {/* Main navigation */}
      <div className="mx-auto w-full max-w-[1380px] shrink-0 px-4 pb-2 pt-3 sm:px-6">
        <header className="flex h-[58px] items-center justify-between gap-4 rounded-2xl border border-[#DCE9E7] bg-white px-4 shadow-[0_6px_18px_rgba(23,61,57,0.05)] sm:px-5">
          <div className="shrink-0"><EduConnectLogo subtitle="Trung tâm Tiếng Anh 1:1" /></div>

          <nav className="hidden items-center gap-1 rounded-full border border-[#E8EFEE] bg-[#F8FBFA] p-1 text-sm font-medium text-[#64748B] lg:flex">
            <a href="#levels" className="rounded-full px-4 py-2 transition hover:bg-white hover:text-[#267B75] hover:shadow-sm">
              Lộ trình
            </a>
            <a href="#demo-courses" className="rounded-full px-4 py-2 transition hover:bg-white hover:text-[#267B75] hover:shadow-sm">
              Khóa học
            </a>
            <a href="#teachers" className="rounded-full px-4 py-2 transition hover:bg-white hover:text-[#267B75] hover:shadow-sm">
              Giáo viên
            </a>
            <button
              type="button"
              onClick={() => setChatOpen(true)}
              className="rounded-full px-4 py-2 transition hover:bg-white hover:text-[#267B75] hover:shadow-sm"
            >
              Tư vấn
            </button>
          </nav>

          <div className="flex items-center gap-2.5">
            {isAuthenticated && user ? (
              <Link
                to={ROLE_HOME[user.role]}
                className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#267B75] px-4 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#1D625D] hover:shadow-md"
              >
                Vào lớp học
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[#DCE9E7] bg-white px-4 text-sm font-semibold text-[#334155] transition hover:border-[#B7D7D3] hover:bg-[#F8FBFA]"
                >
                  Đăng nhập
                </Link>
                <button
                  type="button"
                  onClick={() => setChatOpen(true)}
                  className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#267B75] px-4 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#1D625D] hover:shadow-md"
                >
                  Tư vấn ngay
                </button>
              </>
            )}
          </div>
        </header>
      </div>

      <main className="mx-auto min-h-0 w-full max-w-[1380px] flex-1 overflow-hidden px-4 pb-3 sm:px-6">
        <div className="h-full overflow-y-auto rounded-[26px] border border-[#DCE9E7] bg-[#F8FBFA] shadow-[0_8px_24px_rgba(23,61,57,0.04)] [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">

      {stripeBanner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2742]/65 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[#DCE9E7] bg-white p-6 text-center shadow-2xl">
            <div
              className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full text-2xl font-bold ${
                stripeBanner.type === 'ok'
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-amber-100 text-amber-700'
              }`}
            >
              {stripeBanner.type === 'ok' ? '✓' : '!'}
            </div>
            <h3 className="mt-4 text-lg font-bold text-[#0F2742]">
              {stripeBanner.type === 'ok' ? 'Thanh toán thành công!' : 'Thông báo thanh toán'}
            </h3>
            <p className="mt-2 text-xs leading-6 text-[#475569]">{stripeBanner.text}</p>
            <div className="mt-5 flex justify-center gap-2.5">
              <Link
                to="/login"
                className="rounded-xl border border-[#267B75] px-4 py-2 text-xs font-semibold text-[#267B75] hover:bg-[#E7F2F0]"
              >
                Đến trang Đăng nhập
              </Link>
              <button
                type="button"
                onClick={() => setStripeBanner(null)}
                className="rounded-xl bg-[#267B75] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1D625D]"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hero */}
      <section id="overview" className="relative scroll-mt-4 overflow-hidden px-4 pb-6 pt-4 sm:px-6 sm:pt-5 lg:pb-8">
        <div aria-hidden="true" className="pointer-events-none absolute -left-40 top-8 size-[420px] rounded-full bg-[#DCEFEB]/60 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-32 top-16 size-[380px] rounded-full bg-[#E7F2F0] blur-3xl" />
        <div className="relative overflow-hidden rounded-[26px] border border-[#D7E6E3] bg-white shadow-[0_24px_56px_rgba(20,74,70,0.1)] md:grid md:grid-cols-2">
          <div className="relative flex flex-col justify-center overflow-hidden bg-gradient-to-br from-[#144A46] via-[#1D625D] to-[#267B75] px-6 py-9 text-white sm:px-9 md:py-10 lg:px-12 lg:py-11">
            <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full border border-white/10" />
            <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 -right-10 size-80 rounded-full bg-white/[0.06]" />
            <div className="relative z-10 max-w-[520px]">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[10.5px] font-bold uppercase tracking-[0.16em] text-teal-50 backdrop-blur-sm">
                <span className="size-1.5 rounded-full bg-[#B9E2D8]" /> Học tiếng Anh 1:1
              </span>
              <h1 className="mt-4 text-3xl font-bold leading-[1.12] tracking-[-0.035em] text-white sm:text-4xl lg:text-[42px]">
                Học tiếng Anh theo lộ trình <span className="text-[#BFE8DE]">của riêng bạn.</span>
              </h1>
              <p className="mt-3.5 max-w-[460px] text-sm leading-6 text-teal-50/90 sm:text-[15px] sm:leading-7">
                Xem trước bài giảng mẫu, chọn khóa học phù hợp và bắt đầu hành trình học 1:1 cùng giáo viên.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href="#demo-courses"
                  className="group inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-[#1D625D] shadow-[0_8px_20px_rgba(8,39,36,0.16)] transition hover:-translate-y-0.5 hover:bg-[#F1FAF8]"
                >
                  Khám phá khóa học
                  <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">→</span>
                </a>
                <button
                  type="button"
                  onClick={() => setChatOpen(true)}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-white/35 bg-white/[0.08] px-5 text-sm font-semibold text-white backdrop-blur-sm transition hover:border-white/60 hover:bg-white/15"
                >
                  Tư vấn nhanh
                </button>
              </div>
              <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-teal-50/90 sm:text-[13px]">
                <span className="inline-flex items-center gap-2"><span className="flex size-5 items-center justify-center rounded-full bg-white/15 text-[11px]">✓</span>Học cùng giáo viên 1:1</span>
                <span className="inline-flex items-center gap-2"><span className="flex size-5 items-center justify-center rounded-full bg-white/15 text-[11px]">✓</span>Lộ trình theo mục tiêu</span>
              </div>
            </div>
          </div>

          <div className="relative flex min-h-[260px] items-center justify-center overflow-hidden bg-white p-4 sm:min-h-[310px] sm:p-6 md:min-h-[350px] lg:p-7">
            <div className="absolute right-4 top-4 rounded-full border border-[#DCE9E7] bg-[#F8FBFA] px-3 py-1 text-[11px] font-semibold text-[#267B75] sm:right-5 sm:top-5">
              Listening · Speaking · Reading · Writing
            </div>
            <img
              src="/images/hero-banner.jpg"
              alt="Sơ đồ bốn kỹ năng IELTS: Listening, Speaking, Reading và Writing"
              className="relative z-10 h-full max-h-[290px] w-full object-contain pt-5"
            />
          </div>
        </div>

        {/* Three steps */}
        <div className="relative z-10 mt-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              { step: '01', title: 'Xem Demo', desc: 'Tham khảo lộ trình và bài giảng mẫu.' },
              { step: '02', title: 'Đăng ký khóa học', desc: 'Điền thông tin và gửi yêu cầu mua khóa.' },
              { step: '03', title: 'Nhận tài khoản', desc: 'Admin duyệt và cấp quyền vào lớp 1:1.' },
            ].map((item) => (
              <div key={item.step} className="group flex min-h-[82px] items-center gap-4 rounded-2xl border border-[#E2ECEA] bg-white px-4 py-4 shadow-[0_12px_28px_rgba(20,74,70,0.07)] transition hover:-translate-y-1 hover:border-[#B7D7D3] hover:shadow-[0_16px_32px_rgba(20,74,70,0.12)] sm:px-5">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#E7F2F0] text-xs font-bold text-[#267B75] transition group-hover:bg-[#267B75] group-hover:text-white">
                  {item.step}
                </span>
                <div>
                  <h2 className="text-sm font-bold text-[#173D39]">{item.title}</h2>
                  <p className="mt-0.5 text-xs leading-5 text-[#64748B]">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Demo Courses & Levels Showcase */}
      <section id="demo-courses" className="scroll-mt-4 px-4 py-4 sm:px-6">
        <div className="rounded-[28px] border border-[#DCE9E7] bg-white p-6 shadow-[0_16px_40px_rgba(23,61,57,0.05)] sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EEF2F6] pb-5">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E7F2F0] px-3 py-1 text-[11px] font-bold text-[#267B75]">
                <span className="size-1.5 rounded-full bg-[#267B75]" /> {filteredCourses.length} khóa học mở đăng ký
              </span>
              <h2 className="mt-2.5 text-2xl font-bold tracking-tight text-[#173D39]">Lộ trình &amp; Khóa học nổi bật</h2>
              <p className="mt-1 text-xs text-[#64748B]">
                Chọn chặng lộ trình để lọc khóa học, xem Demo lớp học 1:1 và đăng ký nhận tài khoản
              </p>
            </div>
            <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
              <input
                type="search"
                value={courseSearch}
                onChange={(e) => setCourseSearch(e.target.value)}
                placeholder="Tìm khóa học hoặc giáo viên..."
                className="h-10 w-full rounded-xl border border-[#DCE9E7] bg-[#F8FBFA] px-3.5 text-xs text-[#1E293B] outline-none transition focus:border-[#267B75] focus:bg-white sm:w-64"
              />
              {(selectedLevel || courseSearch) && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedLevel('');
                    setCourseSearch('');
                  }}
                  className="h-10 rounded-xl border border-[#DCE9E7] px-3.5 text-xs font-semibold text-[#64748B] transition hover:bg-[#F8FBFA] hover:text-[#173D39]"
                >
                  Xóa lọc
                </button>
              )}
            </div>
          </div>

          {/* Integrated 5-stage Level Filter */}
          <div id="levels" className="mt-4 grid scroll-mt-24 grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            <button
              type="button"
              onClick={() => setSelectedLevel('')}
              className={`rounded-xl border p-2.5 text-left transition duration-200 ${
                !selectedLevel
                  ? 'border-[#267B75] bg-[#267B75] text-white shadow-sm'
                  : 'border-[#DCE9E7] bg-[#F8FBFA] hover:border-[#9FC9C3] hover:bg-white'
              }`}
            >
              <span className={`text-[10px] font-semibold uppercase tracking-wider ${!selectedLevel ? 'text-teal-100' : 'text-[#267B75]'}`}>
                Tất cả
              </span>
              <p className={`mt-0.5 text-xs font-bold ${!selectedLevel ? 'text-white' : 'text-[#173D39]'}`}>
                5 chặng ({displayCourses.length})
              </p>
            </button>
            {displayLevels.map((lvl, idx) => {
              const active = selectedLevel === lvl.name;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => setSelectedLevel(active ? '' : lvl.name)}
                  className={`rounded-xl border p-2.5 text-left transition duration-200 ${
                    active
                      ? 'border-[#267B75] bg-[#267B75] text-white shadow-sm'
                      : 'border-[#DCE9E7] bg-[#F8FBFA] hover:border-[#9FC9C3] hover:bg-white'
                  }`}
                >
                  <span
                    className={`text-[10px] font-semibold uppercase tracking-wider ${
                      active ? 'text-teal-100' : 'text-[#267B75]'
                    }`}
                  >
                    Chặng 0{idx + 1} · {lvl.targetRange || '1:1'}
                  </span>
                  <p className={`mt-0.5 text-xs font-bold ${active ? 'text-white' : 'text-[#173D39]'}`}>
                    {lvl.name}
                  </p>
                </button>
              );
            })}
          </div>

          {loading && catalog.courses.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-[#E2E8F0] bg-[#F8FBFA] p-8 text-center text-sm text-[#64748B]">
              Đang tải thông tin khóa học...
            </div>
          ) : filteredCourses.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FBFA] p-8 text-center text-sm text-[#64748B]">
              Không tìm thấy khóa học phù hợp.
            </div>
          ) : (
            <>
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {(showAllCourses ? filteredCourses : filteredCourses.slice(0, 4)).map((course) => (
                <article
                  key={course.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-[#DCE9E7] bg-white shadow-[0_6px_18px_rgba(23,61,57,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-[#9FC9C3] hover:shadow-[0_12px_24px_rgba(23,61,57,0.09)]"
                >
                  <div className="relative h-32 overflow-hidden bg-[#E7F2F0]">
                    <img
                      src="/images/courses/ielts-course.png"
                      alt={course.title}
                      loading="lazy"
                      className="size-full object-cover transition duration-500 group-hover:scale-[1.04]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#102D2A]/40 via-transparent to-[#102D2A]/10" />
                    <span className="absolute left-2.5 top-2.5 rounded-full border border-white/70 bg-white/95 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-[#267B75] shadow-sm">
                      {course.levelName || '1:1'}
                    </span>
                    <span className="absolute bottom-2 right-2.5 rounded-full bg-[#173D39]/85 px-2 py-0.5 text-[10px] font-semibold text-white">
                      {course.totalSessions || 36} buổi · {Math.max(Number(course.lessonCount || 0), 12)} bài
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-4">
                    <h3 className="line-clamp-1 text-sm font-bold text-[#173D39] transition group-hover:text-[#267B75]">
                      {course.title}
                    </h3>
                    <p className="mt-1 text-[11px] text-[#475569]">
                      GV: <strong className="font-semibold text-[#173D39]">{course.teacherName}</strong>
                    </p>
                    <p className="mt-1 line-clamp-1 text-[11.5px] text-[#64748B]">
                      {course.description || 'Khóa học 1:1 cá nhân hóa tại EduConnect.'}
                    </p>

                    <div className="mt-auto border-t border-[#EEF2F6] pt-3">
                      <div className="mb-2.5 flex items-baseline justify-between">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                          Học phí
                        </span>
                        <span className="text-sm font-bold text-[#267B75]">
                          {formatVnd(getCourseFee(course.title))}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setDemoVideoModal({
                              courseTitle: course.title,
                              levelName: course.levelName,
                              teacherName: course.teacherName,
                            })
                          }
                          className="flex-1 rounded-lg border border-[#DCE9E7] bg-[#F8FBFA] px-2.5 py-2 text-[11.5px] font-semibold text-[#173D39] transition hover:bg-[#E7F2F0]"
                        >
                          Xem Demo
                        </button>
                        <button
                          type="button"
                          onClick={() => openBuyModal(course)}
                          className="flex-1 rounded-lg bg-[#267B75] px-2.5 py-2 text-[11.5px] font-semibold text-white transition hover:bg-[#1D625D]"
                        >
                          Mua khóa
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
              </div>
              {filteredCourses.length > 4 && (
                <div className="mt-5 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setShowAllCourses((v) => !v)}
                    className="rounded-xl border border-[#DCE9E7] bg-[#F8FBFA] px-5 py-2 text-xs font-semibold text-[#267B75] transition hover:bg-[#E7F2F0]"
                  >
                    {showAllCourses ? 'Thu gọn danh sách' : `Xem tất cả ${filteredCourses.length} khóa học`}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* Center Teachers Section with Prev/Next */}
      <section id="teachers" className="scroll-mt-4 px-4 pb-10 pt-4 sm:px-6">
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
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#CBD5E1] bg-white text-base font-bold text-[#0F2742] transition hover:border-[#267B75] hover:text-[#267B75]"
            >
              &lsaquo;
            </button>
            <button
              type="button"
              onClick={() => setTeacherStartIdx((prev) => (prev + 1) % CENTER_TEACHERS.length)}
              aria-label="Xem giáo viên tiếp theo"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#CBD5E1] bg-white text-base font-bold text-[#0F2742] transition hover:border-[#267B75] hover:text-[#267B75]"
            >
              &rsaquo;
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((offset) => {
            const teacher =
              CENTER_TEACHERS[(teacherStartIdx + offset) % CENTER_TEACHERS.length];
            return (
              <div
                key={`${teacher.id}-${offset}`}
                className="overflow-hidden rounded-2xl border border-[#DCE9E7] bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#B7D7D3] hover:shadow-md"
              >
                <div className="h-36 w-full overflow-hidden bg-white p-2.5">
                  <img
                    src={teacher.avatar}
                    alt={teacher.name}
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="border-t border-[#F1F5F9] p-4">
                  <h3 className="text-sm font-bold text-[#0F2742]">{teacher.name}</h3>
                  <p className="mt-0.5 line-clamp-1 text-[11px] font-semibold text-[#267B75]">{teacher.role}</p>
                  <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-4 text-[#64748B]">{teacher.experience}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Student Testimonials ("Lắng nghe và chia sẻ") with Prev/Next */}
      <section id="testimonials" className="px-4 pb-10 sm:px-6">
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
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#CBD5E1] bg-white text-base font-bold text-[#0F2742] transition hover:border-[#267B75] hover:text-[#267B75]"
            >
              &lsaquo;
            </button>
            <button
              type="button"
              onClick={() =>
                setActiveTestimonial((prev) => (prev + 1) % STUDENT_TESTIMONIALS.length)
              }
              aria-label="Xem chia sẻ tiếp theo"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#CBD5E1] bg-white text-base font-bold text-[#0F2742] transition hover:border-[#267B75] hover:text-[#267B75]"
            >
              &rsaquo;
            </button>
          </div>
        </div>

        {(() => {
          const item = STUDENT_TESTIMONIALS[activeTestimonial] || STUDENT_TESTIMONIALS[0];
          return (
            <div className="relative overflow-hidden rounded-[26px] border border-[#DCE9E7] bg-white px-6 py-8 shadow-[0_16px_40px_rgba(23,61,57,0.08)] sm:px-10">
              {/* Top-left two-tone blue diagonal accent */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-0 top-0 h-32 w-44 bg-[#267B75]"
                style={{ clipPath: 'polygon(0 0, 100% 0, 0 100%)' }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-0 top-0 h-24 w-32 bg-[#1D625D]"
                style={{ clipPath: 'polygon(0 0, 100% 0, 0 100%)' }}
              />

              <div className="relative z-10 flex flex-col items-start gap-6 sm:flex-row sm:items-center">
                <img
                  src={item.avatar}
                  alt={item.name}
                  className="h-24 w-24 shrink-0 rounded-full border-4 border-white bg-white object-contain p-1 shadow-md sm:h-28 sm:w-28"
                />
                <div>
                  <h3 className="text-lg font-bold text-[#267B75]">{item.name}</h3>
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
                        ? 'scale-110 bg-[#267B75]'
                        : 'bg-[#CBD5E1] hover:bg-[#94A3B8]'
                    }`}
                  />
                ))}
              </div>
            </div>
          );
        })()}
      </section>

      <footer className="border-t border-[#DCE9E7] bg-white px-5 py-8 sm:px-7">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
          <div className="md:col-span-5">
            <EduConnectLogo subtitle="Trung tâm Tiếng Anh 1:1" />
            <p className="mt-3 max-w-sm text-xs leading-5 text-[#64748B]">
              Nền tảng học tiếng Anh 1:1 trực tuyến theo lộ trình cá nhân hóa, đồng hành cùng giáo viên và phụ huynh.
            </p>
          </div>
          <div className="md:col-span-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#173D39]">Khám phá</h3>
            <ul className="mt-3 space-y-2 text-xs text-[#64748B]">
              <li><a href="#levels" className="transition hover:text-[#267B75]">Lộ trình 5 chặng</a></li>
              <li><a href="#demo-courses" className="transition hover:text-[#267B75]">Khóa học nổi bật</a></li>
              <li><a href="#teachers" className="transition hover:text-[#267B75]">Đội ngũ giáo viên</a></li>
              <li><Link to="/login" className="transition hover:text-[#267B75]">Đăng nhập học viên</Link></li>
            </ul>
          </div>
          <div className="md:col-span-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#173D39]">Liên hệ &amp; Hỗ trợ</h3>
            <ul className="mt-3 space-y-2 text-xs text-[#64748B]">
              <li>Email: <strong className="font-medium text-[#173D39]">support@educonnect.vn</strong></li>
              <li>Hotline: <strong className="font-medium text-[#173D39]">1900 6868</strong> (08:00 – 21:00)</li>
              <li>
                <button
                  type="button"
                  onClick={() => setChatOpen(true)}
                  className="font-semibold text-[#267B75] hover:underline"
                >
                  Nhắn tin tư vấn lộ trình →
                </button>
              </li>
            </ul>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#EEF2F6] pt-4 pr-28 text-[11px] text-[#94A3B8]">
          <span>© 2026 EduConnect. Bảo lưu mọi quyền.</span>
          <span>Học tiếng Anh 1:1 trực tuyến</span>
        </div>
      </footer>
        </div>
      </main>

      {/* Floating Support Chat Button */}
      {!chatOpen && (
        <button
          type="button"
          onClick={() => setChatOpen(true)}
          aria-label="Mở chat tư vấn với trung tâm"
          className="fixed bottom-6 right-6 z-40 flex items-center gap-2 rounded-full bg-[#267B75] px-4 py-3 text-xs font-semibold text-white shadow-lg transition hover:bg-[#1D625D]"
        >
          <span>Chat tư vấn</span>
        </button>
      )}

      {/* Consultation Chat Drawer */}
      {chatOpen && (
        <div className="fixed bottom-6 right-6 z-50 flex h-[540px] w-[380px] max-w-[calc(100vw-32px)] flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl">
          <div className="flex items-center justify-between bg-[#267B75] px-5 py-4 text-white">
            <div>
              <h3 className="text-sm font-bold">Tư vấn tuyển sinh EduConnect</h3>
              <p className="text-[11px] text-teal-100">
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
              className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#267B75]"
            />
            <input
              value={chatContact}
              onChange={(e) => setChatContact(e.target.value)}
              placeholder="SĐT hoặc Email"
              className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#267B75]"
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
                      ? 'rounded-br-sm bg-[#267B75] text-white'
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
              className="min-w-0 flex-1 rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs outline-none focus:border-[#267B75]"
            />
            <button
              type="submit"
              disabled={sendingChat}
              className="rounded-xl bg-[#267B75] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D625D] disabled:opacity-60"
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

      {/* Guest Purchase Modal */}
      {buyCourseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2742]/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-[#DCE9E7] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
              <div>
                <span className="inline-block rounded-full bg-[#E7F2F0] px-2.5 py-0.5 text-[11px] font-semibold text-[#267B75]">
                  {buyCourseModal.levelName || 'EduConnect 1:1'}
                </span>
                <h3 className="mt-1.5 text-lg font-bold text-[#0F2742]">{buyCourseModal.title}</h3>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  {buyCourseModal.totalSessions || 36} buổi · GV: {buyCourseModal.teacherName} · Học phí:{' '}
                  <strong className="text-[#267B75]">{formatVnd(getCourseFee(buyCourseModal.title))}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBuyCourseModal(null)}
                className="rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-xs font-semibold text-[#64748B] hover:bg-slate-50"
              >
                Đóng
              </button>
            </div>

            {buySuccess ? (
              <div className="mt-5 space-y-4">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                  <p className="font-bold">Gửi yêu cầu mua khóa học thành công!</p>
                  <p className="mt-1 text-xs leading-5">{buySuccess}</p>
                </div>
                <div className="flex justify-end gap-2">
                  <Link
                    to="/login"
                    className="rounded-lg border border-[#267B75] px-4 py-2 text-xs font-semibold text-[#267B75] hover:bg-[#E7F2F0]"
                  >
                    Đến trang Đăng nhập
                  </Link>
                  <button
                    type="button"
                    onClick={() => setBuyCourseModal(null)}
                    className="rounded-lg bg-[#267B75] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D625D]"
                  >
                    Hoàn tất
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleStripeCheckout} className="mt-4 space-y-3.5">
                {buyError && (
                  <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{buyError}</p>
                )}
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#334155]">Họ và tên *</label>
                  <input
                    required
                    value={buyName}
                    onChange={e => setBuyName(e.target.value)}
                    placeholder="Nguyễn Văn A"
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#267B75]"
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#334155]">Email nhận tài khoản *</label>
                    <input
                      required
                      type="email"
                      value={buyEmail}
                      onChange={e => setBuyEmail(e.target.value)}
                      placeholder="hocvien@gmail.com"
                      className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#267B75]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#334155]">Số điện thoại</label>
                    <input
                      value={buyPhone}
                      onChange={e => setBuyPhone(e.target.value)}
                      placeholder="0901234567"
                      className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#267B75]"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#334155]">Ghi chú lịch học mong muốn</label>
                  <input
                    value={buyNote}
                    onChange={e => setBuyNote(e.target.value)}
                    placeholder="Ví dụ: Học 9h sáng Thứ 2, 4, 6"
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#267B75]"
                  />
                </div>
                <p className="rounded-lg bg-[#F8FAFC] p-3 text-xs text-[#64748B]">
                  Sau khi bạn gửi đơn, Quản trị viên sẽ kiểm tra thanh toán, duyệt đơn và cấp tài khoản học viên để bạn đăng nhập vào học.
                </p>
                <div className="flex flex-wrap justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setBuyCourseModal(null)}
                    className="rounded-lg border border-[#CBD5E1] px-4 py-2 text-xs font-semibold text-[#475569] hover:bg-slate-50"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={buyBusy}
                    className="rounded-lg bg-[#635BFF] px-5 py-2 text-xs font-semibold text-white hover:bg-[#5249EB] disabled:opacity-60"
                  >
                    {buyBusy ? 'Đang chuyển Stripe...' : 'Thanh toán qua Stripe'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
