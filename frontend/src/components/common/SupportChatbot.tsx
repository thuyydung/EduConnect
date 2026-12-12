import { useEffect, useRef, useState, type FormEvent } from 'react';
import { apiRequest } from '../../services/apiClient';
import type { ClassroomSession } from '../classroom/classSession';

export interface ChatbotScheduleSlot {
  id: string;
  courseTitle: string;
  teacherName: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
}

export interface ChatbotCourseInfo {
  id: string;
  title: string;
  teacherName: string;
  completedLessons?: number;
  totalSessions?: number;
}

interface BotAction {
  label: string;
  target: string;
}

interface ChatItem {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  time: string;
  action?: BotAction;
}

interface BotContextData {
  mySlots: ChatbotScheduleSlot[];
  pendingSlots: ChatbotScheduleSlot[];
  upcomingSessions: ClassroomSession[];
  enrolledCourses: ChatbotCourseInfo[];
  availableCourseCount: number;
}

const QUICK_TOPICS = [
  'Hôm nay tôi có lịch học không?',
  'Buổi học tiếp theo khi nào?',
  'Tôi đang học khóa nào?',
  'Cách vào Phòng học 1:1?',
  'Mua thêm khóa học & Thanh toán',
  'Gặp nhân viên Admin',
];

const WEEKDAY_VN_NAMES = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

const DAY_ALIASES: Record<string, number> = {
  sunday: 0, 'chu nhat': 0, cn: 0,
  monday: 1, 'thu hai': 1, 'thu 2': 1,
  tuesday: 2, 'thu ba': 2, 'thu 3': 2,
  wednesday: 3, 'thu tu': 3, 'thu 4': 3,
  thursday: 4, 'thu nam': 4, 'thu 5': 4,
  friday: 5, 'thu sau': 5, 'thu 6': 5,
  saturday: 6, 'thu bay': 6, 'thu 7': 6,
};

function normalizeVi(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

function getDayIndex(dayStr: string): number {
  return DAY_ALIASES[normalizeVi(dayStr)] ?? -1;
}

function formatDayShort(dayStr: string): string {
  const idx = getDayIndex(dayStr);
  if (idx === 0) return 'Chủ nhật';
  if (idx >= 1 && idx <= 6) return `Thứ ${idx + 1}`;
  return dayStr;
}

function toIsoDateLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function nowTime() {
  return new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

function resolveBotReply(raw: string, ctx: BotContextData): { text: string; action?: BotAction; escalate?: boolean } {
  const q = normalizeVi(raw);
  const now = new Date();
  const todayIdx = now.getDay();
  const todayIso = toIsoDateLocal(now);
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const tomorrowIdx = tomorrow.getDay();
  const tomorrowIso = toIsoDateLocal(tomorrow);

  // 1. Hôm nay / Ngày mai có lịch học không?
  if (q.includes('hom nay') || q.includes('ngay mai') || q.includes('bua nay')) {
    const isTomorrow = q.includes('ngay mai');
    const targetIdx = isTomorrow ? tomorrowIdx : todayIdx;
    const targetIso = isTomorrow ? tomorrowIso : todayIso;
    const labelDay = isTomorrow ? `Ngày mai (${WEEKDAY_VN_NAMES[targetIdx]}, ${targetIso})` : `Hôm nay (${WEEKDAY_VN_NAMES[targetIdx]}, ${todayIso})`;

    const datedMatches = ctx.upcomingSessions.filter(s => s.sessionDate === targetIso);
    const weeklyMatches = ctx.mySlots.filter(s => getDayIndex(s.dayOfWeek) === targetIdx);

    if (datedMatches.length > 0) {
      const lines = datedMatches
        .map(s => `• **${s.startTime.slice(0, 5)} – ${s.endTime.slice(0, 5)}**: ${s.courseTitle} (GV: ${s.teacherName || 'Giáo viên'})`)
        .join('\n');
      return {
        text: `${labelDay} bạn có **${datedMatches.length} buổi học**:\n${lines}`,
        action: { label: 'Mở Phòng học 1:1 →', target: 'classroom' },
      };
    }

    if (weeklyMatches.length > 0) {
      const lines = weeklyMatches
        .map(s => `• **${s.startTime.slice(0, 5)} – ${s.endTime.slice(0, 5)}**: ${s.courseTitle} (GV: ${s.teacherName})`)
        .join('\n');
      return {
        text: `${labelDay} bạn có **${weeklyMatches.length} buổi học cố định**:\n${lines}`,
        action: { label: 'Mở Phòng học 1:1 →', target: 'classroom' },
      };
    }

    const next = ctx.upcomingSessions[0];
    const nextHint = next
      ? `\nBuổi học gần nhất tiếp theo: **${next.sessionDate} · ${next.startTime.slice(0, 5)} – ${next.endTime.slice(0, 5)}** — ${next.courseTitle} (GV: ${next.teacherName || 'Giáo viên'}).`
      : ctx.mySlots.length > 0
        ? `\nLịch cố định tuần của bạn: ${ctx.mySlots.map(s => `${formatDayShort(s.dayOfWeek)} (${s.startTime.slice(0, 5)}–${s.endTime.slice(0, 5)})`).join(', ')}.`
        : '\nHiện bạn chưa đặt lịch học cố định nào.';

    return {
      text: `${labelDay} bạn **không có lịch học nào**.${nextHint}`,
      action: ctx.mySlots.length > 0
        ? { label: 'Xem Phòng học 1:1 →', target: 'classroom' }
        : { label: 'Đi tới Chọn lịch học →', target: 'schedule' },
    };
  }

  // 2. Buổi học tiếp theo / sắp tới / mấy giờ học
  if (q.includes('tiep theo') || q.includes('sap toi') || q.includes('may gio') || q.includes('khi nao hoc')) {
    if (ctx.upcomingSessions.length > 0) {
      const top3 = ctx.upcomingSessions
        .slice(0, 3)
        .map((s, idx) => `${idx + 1}. **${s.sessionDate} · ${s.startTime.slice(0, 5)}–${s.endTime.slice(0, 5)}** — ${s.courseTitle} (GV: ${s.teacherName || 'Giáo viên'})`)
        .join('\n');
      return {
        text: `Các buổi học 1:1 sắp tới của bạn:\n${top3}`,
        action: { label: 'Mở Phòng học 1:1 →', target: 'classroom' },
      };
    }
    if (ctx.mySlots.length > 0) {
      const list = ctx.mySlots
        .map(s => `• **${formatDayShort(s.dayOfWeek)} · ${s.startTime.slice(0, 5)}–${s.endTime.slice(0, 5)}** — ${s.courseTitle}`)
        .join('\n');
      return {
        text: `Lịch học cố định hàng tuần của bạn:\n${list}`,
        action: { label: 'Mở Phòng học 1:1 →', target: 'classroom' },
      };
    }
    return {
      text: 'Bạn chưa có buổi học sắp tới nào được xếp lịch. Hãy chọn lịch học hoặc mua thêm khóa học để bắt đầu nhé!',
      action: { label: 'Xem Chọn lịch học →', target: 'schedule' },
    };
  }

  // 3. Khóa học của tôi / đang học khóa nào / tiến độ
  if (q.includes('dang hoc') || q.includes('khoa nao') || q.includes('khoa hoc cua toi') || q.includes('tien do') || q.includes('so huu')) {
    if (ctx.enrolledCourses.length === 0) {
      return {
        text: 'Hiện bạn chưa có khóa học nào được kích hoạt. Bạn có thể xem và đăng ký ngay trong mục **Mua thêm khóa học**.',
        action: { label: 'Đi tới Mua thêm khóa học →', target: 'buy_courses' },
      };
    }
    const list = ctx.enrolledCourses
      .map(c => `• **${c.title}** (GV: ${c.teacherName}${c.totalSessions ? ` · ${c.completedLessons ?? 0}/${c.totalSessions} buổi` : ''})`)
      .join('\n');
    return {
      text: `Bạn đang sở hữu **${ctx.enrolledCourses.length} khóa học**:\n${list}`,
      action: { label: 'Mở Khóa học của tôi →', target: 'courses' },
    };
  }

  // 4. Chờ duyệt / đơn đăng ký
  if (q.includes('cho duyet') || q.includes('duyet')) {
    if (ctx.pendingSlots.length > 0) {
      const list = ctx.pendingSlots.map(p => `${p.courseTitle} (${formatDayShort(p.dayOfWeek)} ${p.startTime.slice(0, 5)}–${p.endTime.slice(0, 5)})`).join(', ');
      return {
        text: `Bạn đang có lịch chờ Admin duyệt: **${list}**. Sau khi Admin duyệt, lịch sẽ tự động hiện trên thời khóa biểu của bạn.`,
        action: { label: 'Xem Chọn lịch học →', target: 'schedule' },
      };
    }
    return {
      text: 'Hiện bạn không có yêu cầu đăng ký lịch nào đang chờ Admin duyệt.',
    };
  }

  // 5. Gặp Admin / nhân viên
  if (q.includes('admin') || q.includes('nhan vien') || q.includes('tu van vien') || q.includes('nguoi that') || q.includes('khieu nai')) {
    return {
      text: 'Mình đã chuyển tiếp tin nhắn này tới hộp thư hỗ trợ của **Admin EduConnect**. Bạn cũng có thể bấm nút bên dưới để trao đổi trực tiếp trong mục **Yêu cầu hỗ trợ**.',
      action: { label: 'Mở Yêu cầu hỗ trợ →', target: 'support' },
      escalate: true,
    };
  }

  // 6. Phòng học 1:1 / mic / camera / record
  if (q.includes('phong hoc') || q.includes('vao lop') || q.includes('call') || q.includes('video') || q.includes('record') || q.includes('mic') || q.includes('camera')) {
    return {
      text: 'Để vào học trực tuyến 1:1:\n1. Mở mục **Phòng học 1:1** ở menu bên trái.\n2. Nút **Vào học ngay** sẽ tự động sáng lên trước giờ bắt đầu **15 phút**.\n3. Video ghi hình buổi học sẽ tự lưu tại **Lịch sử buổi học & Record**.',
      action: { label: 'Mở Phòng học 1:1 →', target: 'classroom' },
    };
  }

  // 7. Mua thêm khóa học / Stripe
  if (q.includes('mua') || q.includes('thanh toan') || q.includes('stripe') || q.includes('hoc phi') || q.includes('gia') || q.includes('khoa moi')) {
    return {
      text: `Hiện đang có **${ctx.availableCourseCount} khóa học** mở bán kèm lịch cố định hàng tuần. Bạn có thể chọn khóa và thanh toán nhanh qua **Stripe** tại mục **Mua thêm khóa học**.`,
      action: { label: 'Đi tới Mua thêm khóa học →', target: 'buy_courses' },
    };
  }

  // 8. Lịch học nói chung / xin nghỉ / đổi lịch
  if (q.includes('lich') || q.includes('thoi khoa bieu') || q.includes('huy khoa') || q.includes('xin nghi') || q.includes('doi lich')) {
    const summary = ctx.mySlots.length > 0
      ? `Bạn hiện có **${ctx.mySlots.length} buổi/tuần**:\n${ctx.mySlots.map(s => `• **${formatDayShort(s.dayOfWeek)} · ${s.startTime.slice(0, 5)}–${s.endTime.slice(0, 5)}** — ${s.courseTitle}`).join('\n')}`
      : 'Bạn chưa có lịch học cố định nào trong tuần.';
    return {
      text: `${summary}\n\nBạn có thể xem chi tiết tại **Chọn lịch học** hoặc gửi đơn **Xin nghỉ phép** ở Trang tổng quan.`,
      action: { label: 'Xem Chọn lịch học →', target: 'schedule' },
    };
  }

  // 9. Tài khoản / mật khẩu / ảnh đại diện
  if (q.includes('tai khoan') || q.includes('mat khau') || q.includes('anh') || q.includes('avatar') || q.includes('email') || q.includes('sdt')) {
    return {
      text: 'Bạn có thể đổi ảnh đại diện, cập nhật họ tên, số điện thoại và mật khẩu tại mục **Cài đặt tài khoản**.',
      action: { label: 'Mở Cài đặt tài khoản →', target: 'settings' },
    };
  }

  if (q.includes('chao') || q.includes('hello') || q.includes('hi') || q.includes('xin chao')) {
    return {
      text: 'Chào bạn! Bạn có thể hỏi mình trực tiếp như: *"Hôm nay tôi có lịch học không?"*, *"Buổi học tiếp theo khi nào?"*, *"Tôi đang học khóa nào?"* hoặc chọn nhanh chủ đề bên dưới nhé!',
    };
  }

  return {
    text: 'Mình có thể tra cứu ngay giúp bạn: **lịch học hôm nay/ngày mai**, **buổi học tiếp theo**, **khóa học đang học**, **cách vào Phòng học 1:1** hoặc **mua thêm khóa mới**. Nếu cần gặp người thật, bấm nút bên dưới để nhắn Admin nhé!',
    action: { label: 'Nhắn trực tiếp Admin →', target: 'support' },
  };
}

export function SupportChatbot({
  userName,
  mySlots = [],
  pendingSlots = [],
  upcomingSessions = [],
  enrolledCourses = [],
  availableCourseCount = 0,
  onNavigate,
}: {
  userName?: string;
  mySlots?: ChatbotScheduleSlot[];
  pendingSlots?: ChatbotScheduleSlot[];
  upcomingSessions?: ClassroomSession[];
  enrolledCourses?: ChatbotCourseInfo[];
  availableCourseCount?: number;
  onNavigate?: (page: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [typing, setTyping] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatItem[]>([
    {
      id: 'welcome',
      sender: 'bot',
      text: `Xin chào ${userName || 'bạn'}! Mình là **Trợ lý CSKH EduConnect**. Bạn có thể hỏi trực tiếp *"Hôm nay tôi có lịch học không?"*, *"Buổi học tiếp theo khi nào?"* hoặc chọn nhanh bên dưới nhé!`,
      time: 'Trợ lý 24/7',
    },
  ]);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, typing, open]);

  const sendText = async (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed || typing) return;

    const userMsg: ChatItem = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
      time: nowTime(),
    };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setTyping(true);

    const reply = resolveBotReply(trimmed, {
      mySlots,
      pendingSlots,
      upcomingSessions,
      enrolledCourses,
      availableCourseCount,
    });

    if (reply.escalate) {
      apiRequest('/student/support/messages', {
        method: 'POST',
        body: JSON.stringify({ content: `[Chatbot CSKH] ${trimmed}` }),
      }).catch(() => {});
    }

    setTimeout(() => {
      setMessages(prev => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          sender: 'bot',
          text: reply.text,
          time: nowTime(),
          action: reply.action,
        },
      ]);
      setTyping(false);
    }, 300);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendText(input);
  };

  const resetChat = () => {
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        sender: 'bot',
        text: `Xin chào ${userName || 'bạn'}! Mình là **Trợ lý CSKH EduConnect**. Bạn có thể hỏi trực tiếp *"Hôm nay tôi có lịch học không?"*, *"Buổi học tiếp theo khi nào?"* hoặc chọn nhanh bên dưới nhé!`,
        time: 'Trợ lý 24/7',
      },
    ]);
  };

  const renderFormatted = (text: string) =>
    text.split('\n').map((line, i) => (
      <p key={i} className={i > 0 ? 'mt-1' : ''}>
        {line.split(/(\*\*[^*]+\*\*)/g).map((part, j) =>
          part.startsWith('**') && part.endsWith('**') ? (
            <strong key={j} className="font-bold">
              {part.slice(2, -2)}
            </strong>
          ) : (
            <span key={j}>{part}</span>
          ),
        )}
      </p>
    ));

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Mở Trợ lý CSKH EduConnect"
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2.5 rounded-full bg-gradient-to-r from-[#0F6352] to-[#176B63] px-4 py-3 text-white shadow-[0_10px_26px_rgba(15,99,82,0.35)] transition hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(15,99,82,0.45)]"
        >
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-300" />
          </span>
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4Z" />
            <path d="M8 9h8M8 13h5" />
          </svg>
          <span className="text-[13px] font-bold">CSKH 24/7</span>
        </button>
      )}

      {open && (
        <div className="fixed bottom-5 right-5 z-50 flex h-[540px] w-[370px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl border border-[#DCE9E7] bg-white shadow-[0_20px_50px_rgba(15,39,66,0.22)] sm:w-[395px]">
          <div className="flex shrink-0 items-center justify-between bg-gradient-to-r from-[#0F6352] to-[#176B63] px-4 py-3.5 text-white">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20 text-sm font-extrabold">
                EC
              </div>
              <div>
                <h3 className="text-[14px] font-bold leading-tight">Trợ lý CSKH EduConnect</h3>
                <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-emerald-100">
                  <span className="h-2 w-2 rounded-full bg-emerald-300" />
                  Tra cứu trực tiếp · Hỗ trợ 24/7
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={resetChat}
                title="Làm mới cuộc trò chuyện"
                className="rounded-lg p-1.5 text-white/80 transition hover:bg-white/15 hover:text-white"
              >
                ↺
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Đóng chat CSKH"
                className="rounded-lg px-2 py-1 text-lg leading-none text-white/80 transition hover:bg-white/15 hover:text-white"
              >
                ×
              </button>
            </div>
          </div>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-[#F8FAFC] p-4">
            {messages.map(m => (
              <div key={m.id} className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[12.5px] leading-relaxed shadow-2xs ${
                    m.sender === 'user'
                      ? 'rounded-br-sm bg-[#176B63] text-white'
                      : 'rounded-bl-sm border border-[#E2E8F0] bg-white text-[#1E293B]'
                  }`}
                >
                  {renderFormatted(m.text)}
                  {m.action && onNavigate && (
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate(m.action!.target);
                        setOpen(false);
                      }}
                      className="mt-2.5 inline-flex items-center rounded-xl bg-[#E7F2F0] px-3 py-1.5 text-[11.5px] font-bold text-[#0F6352] transition hover:bg-[#176B63] hover:text-white"
                    >
                      {m.action.label}
                    </button>
                  )}
                </div>
                <span className="mt-1 px-1 text-[10px] text-[#94A3B8]">{m.time}</span>
              </div>
            ))}

            {typing && (
              <div className="flex items-start">
                <div className="rounded-2xl rounded-bl-sm border border-[#E2E8F0] bg-white px-4 py-2.5 text-[12px] text-[#64748B]">
                  Đang tra cứu...
                </div>
              </div>
            )}
          </div>

          <div className="shrink-0 border-t border-[#EDF1F5] bg-white px-3 pt-2 pb-1">
            <div className="flex gap-1.5 overflow-x-auto pb-1.5">
              {QUICK_TOPICS.map(topic => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => void sendText(topic)}
                  className="shrink-0 rounded-full border border-[#DCE9E7] bg-[#F5FAFA] px-2.5 py-1 text-[11px] font-semibold text-[#176B63] transition hover:border-[#176B63] hover:bg-[#E7F2F0]"
                >
                  {topic}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex shrink-0 items-center gap-2 border-t border-[#E2E8F0] bg-white p-3">
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="Hỏi lịch học hôm nay, khóa học..."
              className="h-10 flex-1 rounded-xl border border-[#D7E0EA] bg-[#F8FAFC] px-3.5 text-[12.5px] text-[#1E293B] outline-none placeholder:text-[#94A3B8] focus:border-[#176B63] focus:bg-white"
            />
            <button
              type="submit"
              disabled={!input.trim() || typing}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-[#176B63] px-4 text-[12.5px] font-bold text-white transition hover:bg-[#0F6352] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Gửi
            </button>
          </form>
        </div>
      )}
    </>
  );
}
