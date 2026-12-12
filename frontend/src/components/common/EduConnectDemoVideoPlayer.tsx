import { useEffect, useMemo, useRef, useState } from 'react';
import { EduConnectLogo } from './EduConnectLogo';

export interface EduConnectDemoVideoPlayerProps {
  courseTitle: string;
  levelName?: string | null;
  teacherName?: string;
  onClose: () => void;
  onConsult?: () => void;
}

interface VideoChapter {
  id: string;
  startSec: number;
  endSec: number;
  phase: string;
  boardTitle: string;
  boardSubtitle: string;
  bullets: string[];
  highlightNote: string;
  speaker: 'teacher' | 'student';
  subtitle: string;
}

const TOTAL_DURATION_SEC = 150; // 2 phút 30 giây

function buildChapters(levelName?: string | null, teacherName = 'Thùy Dung'): VideoChapter[] {
  const level = (levelName || '').toLowerCase();

  if (level.includes('foundation')) {
    return [
      {
        id: 'ch1',
        startSec: 0,
        endSec: 22,
        phase: '01 · Giới thiệu lớp 1:1',
        boardTitle: 'IELTS Foundation 1:1 · Unit 1: Relationships',
        boardSubtitle: 'Mục tiêu buổi học: Làm chủ Skimming & Scanning (Band 3.5 → 4.5)',
        bullets: [
          'Làm quen cấu trúc bài đọc IELTS Reading chuẩn',
          'Nắm kỹ thuật đọc lướt tìm ý chính trong 60 giây',
          'Thực hành trả lời Speaking Part 1 theo công thức 3 bước',
        ],
        highlightNote: 'Giáo viên kiểm tra mục tiêu đầu vào & định hướng lộ trình 36 buổi.',
        speaker: 'teacher',
        subtitle: `Cô ${teacherName}: Chào mừng bạn đến với lớp học thử 1:1 EduConnect! Hôm nay chúng ta sẽ cùng thực hành kỹ năng đọc hiểu Foundation.`,
      },
      {
        id: 'ch2',
        startSec: 22,
        endSec: 50,
        phase: '02 · Khởi động phản xạ',
        boardTitle: 'Warm-up: Speaking Part 1 (Family & Friends)',
        boardSubtitle: 'Câu hỏi mẫu: "Do you spend more time with your family or friends?"',
        bullets: [
          'Bước 1 (Answer): Trả lời trực tiếp vào trọng tâm câu hỏi',
          'Bước 2 (Reason): Đưa 1 lý do ngắn gọn, tự nhiên',
          'Bước 3 (Example): Thêm 1 ví dụ quen thuộc cuối tuần',
        ],
        highlightNote: 'Học viên thực hành trả lời trực tiếp — giáo viên chỉnh phát âm âm cuối.',
        speaker: 'student',
        subtitle: 'Học viên: "I usually spend weekends with my family because we love cooking together..."',
      },
      {
        id: 'ch3',
        startSec: 50,
        endSec: 88,
        phase: '03 · Giảng bài trọng tâm',
        boardTitle: 'Chiến lược Reading: Skimming & Scanning',
        boardSubtitle: '3 bước tìm đáp án chính xác không cần dịch từng từ',
        bullets: [
          'Skimming: Đọc tiêu đề & câu chủ đề mỗi đoạn để nắm mạch bài',
          'Scanning: Gạch chân Keywords (tên riêng, năm, số liệu) ở câu hỏi',
          'Paraphrase: Đối chiếu từ đồng nghĩa giữa câu hỏi và đoạn văn',
        ],
        highlightNote: 'Slide tương tác EduConnect đánh dấu trực tiếp từ khóa trên màn hình.',
        speaker: 'teacher',
        subtitle: `Cô ${teacherName}: Khi gặp từ "relatives" trong bài đọc, bạn hãy liên kết ngay với "family members" ở câu hỏi nhé!`,
      },
      {
        id: 'ch4',
        startSec: 88,
        endSec: 122,
        phase: '04 · Thực hành 1:1',
        boardTitle: 'Thực hành trực tiếp & Sửa lỗi tức thì',
        boardSubtitle: 'Áp dụng tìm thông tin True / False / Not Given',
        bullets: [
          'Câu 1: Xác định vị trí đoạn văn chứa từ khóa "generation"',
          'Phân biệt giữa False (sai thông tin) và Not Given (không nhắc tới)',
          'Giáo viên nhận xét & ghi chú lỗi hay gặp vào hồ sơ học viên',
        ],
        highlightNote: 'Tương tác 1:1 giúp học viên sửa lỗi ngay lập tức thay vì chờ cuối khóa.',
        speaker: 'teacher',
        subtitle: `Cô ${teacherName}: Chính xác! Bạn đã tìm đúng từ khóa trong đoạn 2 và tránh được bẫy Not Given rồi đó.`,
      },
      {
        id: 'ch5',
        startSec: 122,
        endSec: 150,
        phase: '05 · Tổng kết & Lộ trình',
        boardTitle: 'Tổng kết buổi học Demo · Lộ trình 36 buổi',
        boardSubtitle: 'Hệ thống tự động cập nhật tiến độ & bài tập về nhà',
        bullets: [
          'Hoàn thành bài tập Post-class ngắn (10 phút) sau mỗi buổi',
          'Phụ huynh & học viên theo dõi điểm số trực tiếp trên EduConnect',
          'Nhắn tin với trung tâm để xếp lịch cố định và cấp quyền vào học',
        ],
        highlightNote: 'Sẵn sàng đồng hành cùng bạn đạt mục tiêu Band 4.5 sau 36 buổi.',
        speaker: 'teacher',
        subtitle: `Cô ${teacherName}: Cảm ơn bạn đã tham gia buổi học Demo! Hãy nhắn cho trung tâm để được xếp lịch học chính thức nhé.`,
      },
    ];
  }

  if (level.includes('intensive') || level.includes('master') || level.includes('preparation')) {
    return [
      {
        id: 'ch1',
        startSec: 0,
        endSec: 22,
        phase: '01 · Giới thiệu lớp 1:1',
        boardTitle: 'IELTS Intensive 1:1 · Writing Task 2 & Speaking',
        boardSubtitle: 'Mục tiêu buổi học: Nâng Band Writing theo mô hình PEEL (5.0 → 6.5)',
        bullets: [
          'Phân tích đề bài Opinion Essay chuẩn tiêu chí IELTS',
          'Xây dựng luận điểm logic theo cấu trúc PEEL',
          'Luyện phản xạ mở rộng ý trong Speaking Part 3',
        ],
        highlightNote: 'Cá nhân hóa 100% theo bài viết và lỗi ngữ pháp riêng của từng học viên.',
        speaker: 'teacher',
        subtitle: `Cô ${teacherName}: Xin chào bạn! Trong video Demo 2 phút 30 giây này, mình sẽ cùng khám phá cách viết thân bài đạt Band 6.5+ tại EduConnect.`,
      },
      {
        id: 'ch2',
        startSec: 22,
        endSec: 52,
        phase: '02 · Phân tích đề bài',
        boardTitle: 'Brainstorming: Environment & Public Transport',
        boardSubtitle: 'Đề bài: "Should governments invest more in public transport?"',
        bullets: [
          'Xác định từ khóa: public transport, traffic congestion, air pollution',
          'Lập dàn ý 2 luận điểm rõ ràng trước khi viết',
          'Tránh viết lan man — mỗi đoạn tập trung 1 ý chính duy nhất',
        ],
        highlightNote: 'Giáo viên hướng dẫn cách chọn từ vựng học thuật (Academic Collocations).',
        speaker: 'teacher',
        subtitle: `Cô ${teacherName}: Thay vì viết "good for the environment", mình nâng cấp thành "mitigate carbon emissions" để tăng điểm Lexical Resource.`,
      },
      {
        id: 'ch3',
        startSec: 52,
        endSec: 92,
        phase: '03 · Mô hình PEEL',
        boardTitle: 'Triển khai đoạn thân bài chuẩn mô hình PEEL',
        boardSubtitle: 'Point → Explain → Example → Link',
        bullets: [
          'P (Point): Nêu luận điểm chính ngay câu đầu đoạn',
          'E (Explain): Giải thích nguyên nhân — hệ quả mạch lạc',
          'E (Example) & L (Link): Đưa ví dụ thực tế & chốt lại đề bài',
        ],
        highlightNote: 'Mỗi câu viết của học viên được giáo viên chấm & sửa trực tiếp trên lớp.',
        speaker: 'student',
        subtitle: 'Học viên: "Investing in metro systems reduces private car usage, which directly eases urban traffic jams."',
      },
      {
        id: 'ch4',
        startSec: 92,
        endSec: 125,
        phase: '04 · Chấm chữa trực tiếp',
        boardTitle: 'Nâng cấp câu & Sửa lỗi diễn đạt 1:1',
        boardSubtitle: 'So sánh câu gốc (Band 5.5) → Câu nâng cấp (Band 6.5+)',
        bullets: [
          'Thay từ lặp bằng mệnh đề quan hệ & từ nối học thuật',
          'Kiểm tra sự hòa hợp chủ ngữ - động từ và thì của động từ',
          'Lưu lại mẫu câu hay vào sổ tay bài giảng trên EduConnect',
        ],
        highlightNote: 'Nhận xét chi tiết theo 4 tiêu chí IELTS ngay trong buổi học.',
        speaker: 'teacher',
        subtitle: `Cô ${teacherName}: Câu vừa rồi rất tự nhiên! Chỉ cần thêm "significantly" trước "eases" là câu văn học thuật hơn hẳn.`,
      },
      {
        id: 'ch5',
        startSec: 125,
        endSec: 150,
        phase: '05 · Tổng kết & Lộ trình',
        boardTitle: 'Hoàn thiện lộ trình 36 buổi Intensive 1:1',
        boardSubtitle: 'Luyện đề thực chiến + Chấm chữa Writing/Speaking hàng tuần',
        bullets: [
          '36 buổi học 1:1 cùng giáo viên chuyên môn IELTS',
          'Theo dõi điểm số từng kỹ năng qua bảng tổng quan học viên',
          'Chat với trung tâm để nhận tư vấn đầu vào và cấp quyền vào học',
        ],
        highlightNote: 'Đăng ký tư vấn ngay để được kiểm tra trình độ miễn phí.',
        speaker: 'teacher',
        subtitle: `Cô ${teacherName}: Hẹn gặp bạn trong lớp học 1:1 chính thức tại EduConnect nhé!`,
      },
    ];
  }

  // Default: Introduction / Tiếng Anh Nền Tảng
  return [
    {
      id: 'ch1',
      startSec: 0,
      endSec: 22,
      phase: '01 · Chào mừng lớp 1:1',
      boardTitle: 'Tiếng Anh Nền Tảng 1:1 · Unit 1: Everyday Greetings',
      boardSubtitle: 'Mục tiêu buổi học: Giao tiếp tự tin & phát âm chuẩn CEFR A1',
      bullets: [
        'Làm quen môi trường học trực tuyến 1:1 tương tác trực tiếp',
        'Xây dựng vốn từ vựng giao tiếp thông dụng hàng ngày',
        'Luyện phản xạ nghe - nói câu đơn tự nhiên',
      ],
      highlightNote: 'Không gian học 1:1 thân thiện, phù hợp cho người mới bắt đầu hoặc mất gốc.',
      speaker: 'teacher',
      subtitle: `Cô ${teacherName}: Chào mừng bạn đến với EduConnect! Hãy cùng trải nghiệm 2 phút 30 giây học thử 1:1 ngay bây giờ nhé.`,
    },
    {
      id: 'ch2',
      startSec: 22,
      endSec: 52,
      phase: '02 · Từ vựng trọng tâm',
      boardTitle: 'Core Vocabulary: Giới thiệu bản thân',
      boardSubtitle: 'Học từ vựng qua ngữ cảnh & phiên âm chuẩn IPA',
      bullets: [
        'introduce (v) /ˌɪn.trəˈdʒuːs/ — giới thiệu bản thân',
        'hometown (n) /ˈhəʊm.taʊn/ — quê hương',
        'friendly (adj) /ˈfrend.li/ — thân thiện, dễ gần',
      ],
      highlightNote: 'Giáo viên đọc mẫu chậm rãi và chỉnh khẩu hình ngay qua video 1:1.',
      speaker: 'teacher',
      subtitle: `Cô ${teacherName}: Bạn chú ý âm /dʒ/ trong từ "introduce" nhé. Hãy đọc chậm theo cô 2 lần nào!`,
    },
    {
      id: 'ch3',
      startSec: 52,
      endSec: 90,
      phase: '03 · Ghép câu giao tiếp',
      boardTitle: 'Cấu trúc câu đơn: "I am from..." & "I work as..."',
      boardSubtitle: 'Thực hành ghép câu ngắn hoàn chỉnh chỉ sau 5 phút',
      bullets: [
        'Hello, my name is Minh. I am from Da Nang.',
        'I am friendly and I love learning English every day.',
        'Nice to meet you! — Rất vui được gặp bạn!',
      ],
      highlightNote: 'Học viên thực hành nói ngay trên lớp, không học vẹt lý thuyết.',
      speaker: 'student',
      subtitle: 'Học viên: "Hello! My name is Minh. I am from Da Nang and I love learning English!"',
    },
    {
      id: 'ch4',
      startSec: 90,
      endSec: 122,
      phase: '04 · Phản xạ hỏi - đáp',
      boardTitle: 'Hội thoại 1:1 cùng giáo viên',
      boardSubtitle: 'Luyện nghe câu hỏi tự nhiên và phản xạ trả lời ngay',
      bullets: [
        'Giáo viên đặt câu hỏi ngắn theo tốc độ phù hợp trình độ',
        'Gợi ý từ khóa ngay trên bảng nếu học viên bị quên từ',
        'Ghi nhận tiến bộ phát âm sau từng hoạt động',
      ],
      highlightNote: '100% thời lượng buổi học dành riêng cho bạn thực hành nói.',
      speaker: 'teacher',
      subtitle: `Cô ${teacherName}: Tuyệt vời! Phát âm âm cuối của bạn đã rõ và tự nhiên hơn rất nhiều rồi.`,
    },
    {
      id: 'ch5',
      startSec: 122,
      endSec: 150,
      phase: '05 · Tổng kết lộ trình',
      boardTitle: 'Tổng kết buổi học Demo · Lộ trình 36 buổi',
      boardSubtitle: 'Cam kết xây dựng nền tảng vững chắc sau 36 buổi 1:1',
      bullets: [
        'Bài tập Pre-class & Post-class ngắn gọn, dễ ôn tập',
        'Báo cáo kết quả học tập gửi tự động cho học viên & phụ huynh',
        'Chat với trung tâm EduConnect để được tư vấn & cấp quyền vào học',
      ],
      highlightNote: 'Sẵn sàng bắt đầu hành trình chinh phục tiếng Anh cùng EduConnect!',
      speaker: 'teacher',
      subtitle: `Cô ${teacherName}: Cảm ơn bạn đã xem video Demo! Nhắn tin cho trung tâm để được xếp lịch học thử nhé.`,
    },
  ];
}

function formatTime(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getTeacherAvatar(name: string): string | null {
  const lower = name.toLowerCase();
  if (lower.includes('thùy dung') || lower.includes('thuy dung')) {
    return '/images/teachers/teacher-thuy-dung.jpg';
  }
  if (lower.includes('nhung hồng') || lower.includes('nhung hong')) {
    return '/images/teachers/teacher-nhung-hong.jpg';
  }
  if (lower.includes('minh khang')) {
    return '/images/teachers/teacher-minh-khang.jpg';
  }
  return '/images/teachers/teacher-thuy-dung.jpg';
}

export function EduConnectDemoVideoPlayer({
  courseTitle,
  levelName,
  teacherName = 'Thùy Dung',
  onClose,
  onConsult,
}: EduConnectDemoVideoPlayerProps) {
  const chapters = useMemo(() => buildChapters(levelName, teacherName), [levelName, teacherName]);

  const [isPlaying, setIsPlaying] = useState(true);
  const [currentSec, setCurrentSec] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<1 | 1.25 | 1.5>(1);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const lastSpokenChapterRef = useRef<string | null>(null);

  const currentChapter = useMemo(() => {
    return (
      chapters.find((c) => currentSec >= c.startSec && currentSec < c.endSec) ||
      chapters[chapters.length - 1]
    );
  }, [chapters, currentSec]);

  // Timer playback loop
  useEffect(() => {
    if (!isPlaying) return;
    const intervalMs = 250;
    const stepSec = (intervalMs / 1000) * playbackRate;
    const timer = window.setInterval(() => {
      setCurrentSec((prev) => {
        const next = prev + stepSec;
        if (next >= TOTAL_DURATION_SEC) {
          setIsPlaying(false);
          return TOTAL_DURATION_SEC;
        }
        return next;
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [isPlaying, playbackRate]);

  // Optional Web Speech narration synced with chapter transitions
  useEffect(() => {
    if (!voiceEnabled || !isPlaying || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    if (lastSpokenChapterRef.current === currentChapter.id) return;
    lastSpokenChapterRef.current = currentChapter.id;

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(currentChapter.subtitle);
      utterance.lang = 'vi-VN';
      utterance.rate = playbackRate;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore speech synthesis errors on unsupported browsers
    }
  }, [voiceEnabled, isPlaying, currentChapter, playbackRate]);

  // Clean up speech on unmount or mute
  useEffect(() => {
    if (!voiceEnabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      lastSpokenChapterRef.current = null;
    }
  }, [voiceEnabled]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const progressPct = Math.min(100, (currentSec / TOTAL_DURATION_SEC) * 100);

  const handleTogglePlay = () => {
    if (currentSec >= TOTAL_DURATION_SEC) {
      setCurrentSec(0);
      lastSpokenChapterRef.current = null;
      setIsPlaying(true);
    } else {
      setIsPlaying((p) => !p);
    }
  };

  const handleJumpChapter = (sec: number) => {
    lastSpokenChapterRef.current = null;
    setCurrentSec(sec);
    setIsPlaying(true);
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-[#1E3A5F] bg-[#0B192C] text-white shadow-2xl">
      {/* Top Modal Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#081322] px-5 py-3.5">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#267B75] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-teal-100">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Video Demo · 2:30
          </span>
          <h3 className="text-sm font-bold text-white">{courseTitle}</h3>
        </div>
        <div className="flex items-center gap-2">
          {onConsult && (
            <button
              type="button"
              onClick={onConsult}
              className="rounded-lg bg-[#267B75] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1D625D]"
            >
              Tư vấn khóa này
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/15"
          >
            Đóng
          </button>
        </div>
      </div>

      {/* 16:9 EduConnect Branded Video Stage */}
      <div className="relative bg-gradient-to-br from-[#1C625D] via-[#267B75] to-[#123D39] p-4 sm:p-6">
        {/* Subtle EduConnect background watermark pattern */}
        <div className="pointer-events-none absolute inset-0 opacity-10">
          <div className="h-full w-full bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:20px_20px]" />
        </div>

        {/* Branded Top Bar inside Video Frame */}
        <div className="relative z-10 mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="rounded-xl bg-white/95 px-3 py-1.5 shadow-sm">
            <EduConnectLogo subtitle="Trung tâm học trực tuyến 1:1" />
          </div>
          <div className="flex items-center gap-2 rounded-full border border-white/20 bg-black/25 px-3.5 py-1.5 text-xs backdrop-blur-sm">
            <span className="font-semibold text-teal-100">{currentChapter.phase}</span>
            <span className="text-white/40">|</span>
            <span className="text-emerald-300">Lớp học 1:1 EduConnect</span>
          </div>
        </div>

        {/* Main Classroom Frame: Interactive Board + 1:1 Video Tiles */}
        <div className="relative z-10 grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Interactive EduConnect Lesson Board */}
          <div className="flex flex-col justify-between rounded-2xl border border-white/15 bg-white p-5 text-[#1E293B] shadow-lg lg:col-span-8">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-md bg-[#E7F2F0] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#267B75]">
                  {levelName || 'Demo Class'}
                </span>
                <span className="text-[11px] font-medium text-[#64748B]">
                  Giáo trình chuẩn EduConnect
                </span>
              </div>

              <h4 className="mt-3 text-lg font-bold text-[#0F2742] sm:text-xl">
                {currentChapter.boardTitle}
              </h4>
              <p className="mt-1 text-xs font-medium text-[#267B75] sm:text-sm">
                {currentChapter.boardSubtitle}
              </p>

              <ul className="mt-4 space-y-2.5">
                {currentChapter.bullets.map((bullet, idx) => (
                  <li
                    key={bullet}
                    className="flex items-start gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-[#334155] sm:text-sm"
                  >
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#267B75] text-[10px] font-bold text-white">
                      {idx + 1}
                    </span>
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-4 rounded-xl border border-teal-100 bg-[#E7F2F0]/70 px-3.5 py-2.5 text-xs text-[#0F2742]">
              <strong className="text-[#267B75]">Ghi chú lớp học:</strong> {currentChapter.highlightNote}
            </div>
          </div>

          {/* 1:1 Camera Tiles (Teacher & Student) */}
          <div className="grid grid-cols-2 gap-3 lg:col-span-4 lg:grid-cols-1">
            {/* Teacher Camera */}
            <div
              className={`relative flex flex-col justify-between overflow-hidden rounded-2xl border p-4 transition ${
                currentChapter.speaker === 'teacher'
                  ? 'border-emerald-400 bg-[#123D39] shadow-[0_0_0_2px_rgba(52,211,153,0.35)]'
                  : 'border-white/15 bg-[#123D39]/90'
              }`}
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="rounded bg-white/10 px-2 py-0.5 font-semibold text-teal-100">
                  Giáo viên 1:1
                </span>
                {currentChapter.speaker === 'teacher' && (
                  <span className="flex items-center gap-1 text-emerald-300">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                    Đang giảng
                  </span>
                )}
              </div>

              <div className="my-4 flex flex-col items-center text-center">
                {getTeacherAvatar(teacherName) ? (
                  <img
                    src={getTeacherAvatar(teacherName)!}
                    alt={`Giáo viên ${teacherName}`}
                    className="h-16 w-16 rounded-full border-2 border-[#73C2BB] object-cover shadow-inner"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#73C2BB] bg-[#267B75] text-xl font-bold text-white shadow-inner">
                    {teacherName.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <p className="mt-2 text-sm font-bold text-white">GV. {teacherName}</p>
                <p className="text-[11px] text-teal-200">Trung tâm EduConnect</p>
              </div>

              <div className="flex items-center justify-between text-[10px] text-slate-300">
                <span>Camera HD · Bật</span>
                <span>Micro · Bật</span>
              </div>
            </div>

            {/* Student Camera */}
            <div
              className={`relative flex flex-col justify-between overflow-hidden rounded-2xl border p-4 transition ${
                currentChapter.speaker === 'student'
                  ? 'border-emerald-400 bg-[#123D39] shadow-[0_0_0_2px_rgba(52,211,153,0.35)]'
                  : 'border-white/15 bg-[#123D39]/90'
              }`}
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="rounded bg-white/10 px-2 py-0.5 font-semibold text-teal-100">
                  Học viên Demo
                </span>
                {currentChapter.speaker === 'student' && (
                  <span className="flex items-center gap-1 text-emerald-300">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                    Đang thực hành
                  </span>
                )}
              </div>

              <div className="my-4 flex flex-col items-center text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-white/30 bg-slate-700 text-lg font-bold text-white">
                  HV
                </div>
                <p className="mt-2 text-sm font-semibold text-white">Học viên 1:1</p>
                <p className="text-[11px] text-slate-300">Tương tác trực tiếp</p>
              </div>

              <div className="flex items-center justify-between text-[10px] text-slate-300">
                <span>Lớp học riêng tư</span>
                <span>EduConnect P2P</span>
              </div>
            </div>
          </div>
        </div>

        {/* Subtitle Bar inside Video */}
        <div className="relative z-10 mt-4 rounded-xl border border-white/15 bg-black/55 px-4 py-2.5 text-center text-xs leading-5 text-white backdrop-blur-sm sm:text-sm">
          {currentChapter.subtitle}
        </div>
      </div>

      {/* Video Player Controls & Chapters */}
      <div className="bg-[#081322] px-5 py-4">
        {/* Progress Scrubber */}
        <div className="mb-3">
          <input
            type="range"
            min={0}
            max={TOTAL_DURATION_SEC}
            step={0.5}
            value={currentSec}
            onChange={(e) => {
              lastSpokenChapterRef.current = null;
              setCurrentSec(Number(e.target.value));
            }}
            aria-label="Thanh thời gian video demo"
            className="h-1.5 w-full cursor-pointer accent-[#73C2BB]"
          />
          <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
            <span>{formatTime(currentSec)}</span>
            <span>{progressPct.toFixed(0)}%</span>
            <span>{formatTime(TOTAL_DURATION_SEC)}</span>
          </div>
        </div>

        {/* Control Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleTogglePlay}
              className="rounded-lg bg-white px-4 py-1.5 text-xs font-bold text-[#0F2742] transition hover:bg-teal-50"
            >
              {currentSec >= TOTAL_DURATION_SEC
                ? 'Xem lại'
                : isPlaying
                  ? 'Tạm dừng'
                  : 'Phát tiếp'}
            </button>

            <button
              type="button"
              onClick={() => setVoiceEnabled((v) => !v)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                voiceEnabled
                  ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                  : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {voiceEnabled ? 'Giọng đọc: Bật' : 'Giọng đọc: Tắt'}
            </button>

            <div className="flex items-center rounded-lg border border-white/15 bg-white/5 p-0.5 text-[11px]">
              {([1, 1.25, 1.5] as const).map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => setPlaybackRate(rate)}
                  className={`rounded-md px-2 py-1 font-semibold transition ${
                    playbackRate === rate
                      ? 'bg-[#267B75] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {rate}x
                </button>
              ))}
            </div>
          </div>

          {/* Quick Chapter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {chapters.map((ch, idx) => {
              const active = currentChapter.id === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => handleJumpChapter(ch.startSec)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                    active
                      ? 'bg-[#267B75] text-white'
                      : 'bg-white/5 text-slate-300 hover:bg-white/15'
                  }`}
                >
                  Phần {idx + 1}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
