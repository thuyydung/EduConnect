import { useEffect, useRef, useState, type FormEvent } from 'react';
import { apiRequest } from '../../services/apiClient';
import type { ClassroomSession } from '../classroom/classSession';

export type ChatbotVariant = 'STUDENT' | 'PUBLIC' | 'TEACHER' | 'PARENT';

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
  fee?: number;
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
  variant: ChatbotVariant;
  childName?: string;
  averageScore?: string;
  attendanceRate?: string;
  mySlots: ChatbotScheduleSlot[];
  pendingSlots: ChatbotScheduleSlot[];
  upcomingSessions: ClassroomSession[];
  enrolledCourses: ChatbotCourseInfo[];
  publicCourses: ChatbotCourseInfo[];
  availableCourseCount: number;
}

const QUICK_TOPICS_BY_VARIANT: Record<ChatbotVariant, string[]> = {
  STUDENT: [
    'Hôm nay tôi có lịch học không?',
    'Buổi học tiếp theo khi nào?',
    'Tôi đang học khóa nào?',
    'Cách vào Phòng học 1:1?',
    'Mua thêm khóa học & Thanh toán',
    'Gặp nhân viên Admin',
  ],
  PUBLIC: [
    'Học thử Demo miễn phí thế nào?',
    'Học phí các khóa 1:1 bao nhiêu?',
    'Thanh toán & cấp tài khoản ra sao?',
    'Lịch học có linh hoạt không?',
    'Tư vấn chọn lộ trình phù hợp',
  ],
  TEACHER: [
    'Hôm nay tôi có lịch dạy không?',
    'Buổi dạy tiếp theo khi nào?',
    'Cách mở Phòng dạy 1:1?',
    'Duyệt đơn xin nghỉ của học viên',
  ],
  PARENT: [
    'Hôm nay con tôi có lịch học không?',
    'Xem tiến độ & chuyên cần của con',
    'Điểm bài tập của con thế nào?',
    'Liên hệ tư vấn trung tâm',
  ],
};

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

function resolvePublicReply(q: string, publicCourses: ChatbotCourseInfo[]): { text: string; action?: BotAction; escalate?: boolean } {
  if (q.includes('demo') || q.includes('hoc thu') || q.includes('xem thu')) {
    return {
      text: 'Bạn có thể xem bài giảng & học thử Demo **miễn phí ngay trên trang chủ** (mục **Khóa học & Demo**). Bấm vào bất kỳ khóa học nào để xem slide, video bài giảng và làm thử bài tập!',
      action: { label: 'Xem Khóa học Demo →', target: '#demo-courses' },
    };
  }
  if (q.includes('khoa hoc') || q.includes('danh sach') || q.includes('co nhung khoa') || q.includes('hoc gi') || q.includes('hoc phi') || q.includes('gia') || q.includes('bao nhieu') || q.includes('tien')) {
    if (publicCourses.length > 0) {
      const top = publicCourses
        .slice(0, 4)
        .map(c => `• **${c.title}** (GV: ${c.teacherName}${c.fee ? ` · ${c.fee.toLocaleString('vi-VN')} đ` : ''})`)
        .join('\n');
      return {
        text: `Hiện EduConnect đang mở **${publicCourses.length} khóa học 1:1 trực tuyến**, nổi bật:\n${top}`,
        action: { label: 'Xem tất cả khóa học →', target: '#demo-courses' },
      };
    }
    return {
      text: 'Học phí các khóa **1:1 trực tuyến** dao động từ **4.500.000 đ** (Introduction) đến **5.400.000 – 8.500.000 đ** (Foundation / Intensive / Master), tùy lộ trình.',
      action: { label: 'Xem bảng khóa học →', target: '#demo-courses' },
    };
  }
  if (q.includes('giao vien') || q.includes('thay') || q.includes('co ')) {
    return {
      text: 'Đội ngũ giáo viên tại EduConnect (Cô Thùy Dung, Cô Hồng Nhung, Thầy Minh Khang, Thầy Đức Huy, Cô Lan Anh...) đều có IELTS 8.0–8.5+ và giảng dạy trực tiếp 1:1 theo lộ trình cá nhân.',
      action: { label: 'Xem đội ngũ giáo viên →', target: '#teachers' },
    };
  }
  if (q.includes('thanh toan') || q.includes('stripe') || q.includes('tai khoan') || q.includes('dang ky') || q.includes('mua')) {
    return {
      text: 'Quy trình đăng ký rất đơn giản:\n1. Chọn khóa học & lịch cố định phù hợp ngay trên trang chủ.\n2. Thanh toán an toàn qua **Stripe**.\n3. Sau khi Admin duyệt, **tài khoản & mật khẩu đăng nhập** sẽ được gửi tự động về Email của bạn.',
      action: { label: 'Đăng ký ngay →', target: '#demo-courses' },
    };
  }
  if (q.includes('lich') || q.includes('linh hoat') || q.includes('gio hoc')) {
    return {
      text: 'Các lớp 1:1 tại EduConnect có nhiều khung giờ cố định hàng tuần (sáng, chiều, tối các ngày trong tuần và cuối tuần). Bạn có thể chọn khung giờ phù hợp nhất trước khi thanh toán.',
      action: { label: 'Xem khung giờ mở lớp →', target: '#demo-courses' },
    };
  }
  if (q.includes('tu van') || q.includes('lo trinh') || q.includes('chon') || q.includes('admin') || q.includes('lien he')) {
    return {
      text: 'Mình đã ghi nhận yêu cầu tư vấn của bạn! Bạn hãy để lại **SĐT hoặc Email** cùng trình độ hiện tại ngay ở ô phía trên, tư vấn viên EduConnect sẽ liên hệ xếp lộ trình 1:1 phù hợp nhất cho bạn.',
      escalate: true,
    };
  }
  return {
    text: 'Chào bạn! Bạn có thể hỏi mình về **Các khóa học & Học phí**, **Học thử Demo**, **Đội ngũ giáo viên**, **Lịch học** hoặc **Cách thanh toán & cấp tài khoản** nhé!',
    escalate: true,
  };
}

function resolveTeacherReply(q: string, ctx: BotContextData): { text: string; action?: BotAction } {
  const now = new Date();
  const todayIso = toIsoDateLocal(now);
  const todayIdx = now.getDay();
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const tomorrowIso = toIsoDateLocal(tomorrow);
  const tomorrowIdx = tomorrow.getDay();

  if (q.includes('hom nay') || q.includes('ngay mai') || q.includes('tiep theo') || q.includes('sap toi') || q.includes('day khong')) {
    const isTomorrow = q.includes('ngay mai');
    const targetIso = isTomorrow ? tomorrowIso : todayIso;
    const targetIdx = isTomorrow ? tomorrowIdx : todayIdx;
    const labelDay = isTomorrow
      ? `Ngày mai (${WEEKDAY_VN_NAMES[targetIdx]}, ${targetIso})`
      : `Hôm nay (${WEEKDAY_VN_NAMES[targetIdx]}, ${todayIso})`;
    const matches = ctx.upcomingSessions.filter(s => s.sessionDate === targetIso);
    const weeklyMatches = ctx.mySlots.filter(s => getDayIndex(s.dayOfWeek) === targetIdx);
    if (!q.includes('tiep theo') && !q.includes('sap toi')) {
      if (matches.length > 0) {
        const lines = matches
          .map(s => `• **${s.startTime.slice(0, 5)} – ${s.endTime.slice(0, 5)}**: ${s.courseTitle}${s.studentName ? ` (HV: ${s.studentName})` : ''}`)
          .join('\n');
        return {
          text: `${labelDay} thầy/cô có **${matches.length} buổi dạy**:\n${lines}`,
          action: { label: 'Mở Phòng dạy 1:1 →', target: 'classroom' },
        };
      }
      if (weeklyMatches.length > 0) {
        const lines = weeklyMatches
          .map(s => `• **${s.startTime.slice(0, 5)} – ${s.endTime.slice(0, 5)}**: ${s.courseTitle}`)
          .join('\n');
        return {
          text: `${labelDay} thầy/cô có **${weeklyMatches.length} ca dạy cố định**:\n${lines}`,
          action: { label: 'Mở Phòng dạy 1:1 →', target: 'classroom' },
        };
      }
    }
    if (ctx.upcomingSessions.length > 0) {
      const top3 = ctx.upcomingSessions
        .slice(0, 3)
        .map((s, idx) => `${idx + 1}. **${s.sessionDate} · ${s.startTime.slice(0, 5)}–${s.endTime.slice(0, 5)}** — ${s.courseTitle}${s.studentName ? ` (HV: ${s.studentName})` : ''}`)
        .join('\n');
      return {
        text: q.includes('hom nay') || q.includes('ngay mai')
          ? `${labelDay} thầy/cô **không có lịch dạy nào**.\nCác buổi dạy sắp tới:\n${top3}`
          : `Các buổi dạy 1:1 sắp tới của thầy/cô:\n${top3}`,
        action: { label: 'Mở Phòng dạy 1:1 →', target: 'classroom' },
      };
    }
    if (ctx.mySlots.length > 0) {
      const list = ctx.mySlots
        .slice(0, 5)
        .map(s => `• **${formatDayShort(s.dayOfWeek)} · ${s.startTime.slice(0, 5)}–${s.endTime.slice(0, 5)}** — ${s.courseTitle}`)
        .join('\n');
      return {
        text: q.includes('hom nay') || q.includes('ngay mai')
          ? `${labelDay} thầy/cô **không có ca dạy nào**.\nLịch dạy cố định hàng tuần:\n${list}`
          : `Lịch dạy cố định hàng tuần của thầy/cô:\n${list}`,
        action: { label: 'Mở Phòng dạy 1:1 →', target: 'classroom' },
      };
    }
    return {
      text: `${labelDay} thầy/cô hiện chưa có buổi dạy nào được đặt.`,
      action: { label: 'Mở Lịch dạy →', target: 'schedule' },
    };
  }
  if (q.includes('phong day') || q.includes('vao lop') || q.includes('call') || q.includes('record') || q.includes('ghi hinh')) {
    return {
      text: 'Để bắt đầu buổi dạy:\n1. Vào mục **Phòng dạy 1:1**.\n2. Phòng mở trước giờ học **15 phút**.\n3. Khi vào phòng, hệ thống tự động ghi hình (Record) và lưu vào lịch sử buổi dạy.',
      action: { label: 'Mở Phòng dạy 1:1 →', target: 'classroom' },
    };
  }
  if (q.includes('lich') || q.includes('ca day')) {
    return {
      text: 'Thầy/cô có thể mở thêm khung giờ dạy trống hoặc kiểm tra lịch đã được học viên đặt tại mục **Lịch dạy**.',
      action: { label: 'Mở Lịch dạy →', target: 'schedule' },
    };
  }
  if (q.includes('nghi') || q.includes('duyet') || q.includes('danh gia') || q.includes('diem danh')) {
    return {
      text: 'Các đơn xin nghỉ phép của học viên và đánh giá sau buổi học nằm trong mục **Đơn nghỉ & Đánh giá** để thầy/cô duyệt nhanh.',
      action: { label: 'Xem Đơn nghỉ & Đánh giá →', target: 'reviews' },
    };
  }
  return {
    text: 'Chào thầy/cô! Mình có thể tra cứu ngay **lịch dạy hôm nay/sắp tới**, **Phòng dạy 1:1**, **Ghi hình Record** và **Đơn xin nghỉ của học viên**.',
  };
}

function resolveParentReply(q: string, ctx: BotContextData): { text: string; action?: BotAction } {
  const childLabel = ctx.childName ? `bé **${ctx.childName}**` : 'con bạn';
  const now = new Date();
  const todayIso = toIsoDateLocal(now);
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const tomorrowIso = toIsoDateLocal(tomorrow);

  if (q.includes('hom nay') || q.includes('ngay mai') || q.includes('lich') || q.includes('sap toi') || q.includes('hoc khong')) {
    const isTomorrow = q.includes('ngay mai');
    const targetIso = isTomorrow ? tomorrowIso : todayIso;
    const labelDay = isTomorrow ? `Ngày mai (${targetIso})` : `Hôm nay (${todayIso})`;
    const matches = ctx.upcomingSessions.filter(s => s.sessionDate === targetIso);
    if (matches.length > 0) {
      const lines = matches
        .map(s => `• **${s.startTime.slice(0, 5)} – ${s.endTime.slice(0, 5)}**: ${s.courseTitle}`)
        .join('\n');
      return {
        text: `${labelDay} ${childLabel} có **${matches.length} buổi học**:\n${lines}`,
        action: { label: 'Xem lịch học & thống kê →', target: 'overview' },
      };
    }
    const next = ctx.upcomingSessions[0];
    return {
      text: `${labelDay} ${childLabel} **không có lịch học nào**.${
        next ? `\nBuổi học sắp tới gần nhất: **${next.sessionDate} · ${next.startTime.slice(0, 5)} – ${next.endTime.slice(0, 5)}** — ${next.courseTitle}.` : ''
      }`,
      action: { label: 'Xem Tổng quan →', target: 'overview' },
    };
  }
  if (q.includes('tien do') || q.includes('ket qua') || q.includes('tong quan') || q.includes('chuyen can') || q.includes('khoa')) {
    const coursesLine = ctx.enrolledCourses.length > 0
      ? `\nCác khóa đang học: ${ctx.enrolledCourses.map(c => `**${c.title}** (${c.completedLessons ?? 0}/${c.totalSessions ?? 0} buổi)`).join(', ')}.`
      : '';
    return {
      text: `Tình hình học tập của ${childLabel}: Chuyên cần **${ctx.attendanceRate || '--%'}**, Điểm TB **${ctx.averageScore || '--'}**.${coursesLine}`,
      action: { label: 'Xem Tổng quan →', target: 'overview' },
    };
  }
  if (q.includes('diem') || q.includes('bai tap') || q.includes('nhan xet')) {
    return {
      text: `Điểm bài tập trung bình hiện tại của ${childLabel} là **${ctx.averageScore || '--'}**. Quý phụ huynh có thể xem chi tiết từng bài nộp và nhận xét của giáo viên tại mục **Bảng điểm bài tập**.`,
      action: { label: 'Xem Bảng điểm bài tập →', target: 'submissions' },
    };
  }
  if (q.includes('thong bao') || q.includes('email') || q.includes('tai khoan')) {
    return {
      text: 'Phụ huynh có thể cập nhật thông tin liên hệ và đổi mật khẩu trong mục **Cài đặt tài khoản**.',
      action: { label: 'Mở Cài đặt tài khoản →', target: 'settings' },
    };
  }
  return {
    text: `Xin chào Quý phụ huynh! Mình có thể tra cứu ngay **lịch học hôm nay/sắp tới**, **chuyên cần** và **điểm bài tập** của ${childLabel}. Hãy chọn nhanh câu hỏi bên dưới nhé!`,
  };
}

function resolveBotReply(raw: string, ctx: BotContextData): { text: string; action?: BotAction; escalate?: boolean } {
  const q = normalizeVi(raw);

  if (ctx.variant === 'PUBLIC') return resolvePublicReply(q, ctx.publicCourses);
  if (ctx.variant === 'TEACHER') return resolveTeacherReply(q, ctx);
  if (ctx.variant === 'PARENT') return resolveParentReply(q, ctx);

  const now = new Date();
  const todayIdx = now.getDay();
  const todayIso = toIsoDateLocal(now);
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const tomorrowIdx = tomorrow.getDay();
  const tomorrowIso = toIsoDateLocal(tomorrow);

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

  if (q.includes('admin') || q.includes('nhan vien') || q.includes('tu van vien') || q.includes('nguoi that') || q.includes('khieu nai')) {
    return {
      text: 'Mình đã chuyển tiếp tin nhắn này tới hộp thư hỗ trợ của **Admin EduConnect**. Bạn cũng có thể bấm nút bên dưới để trao đổi trực tiếp trong mục **Yêu cầu hỗ trợ**.',
      action: { label: 'Mở Yêu cầu hỗ trợ →', target: 'support' },
      escalate: true,
    };
  }

  if (q.includes('phong hoc') || q.includes('vao lop') || q.includes('call') || q.includes('video') || q.includes('record') || q.includes('mic') || q.includes('camera')) {
    return {
      text: 'Để vào học trực tuyến 1:1:\n1. Mở mục **Phòng học 1:1** ở menu bên trái.\n2. Nút **Vào học ngay** sẽ tự động sáng lên trước giờ bắt đầu **15 phút**.\n3. Video ghi hình buổi học sẽ tự lưu tại **Lịch sử buổi học & Record**.',
      action: { label: 'Mở Phòng học 1:1 →', target: 'classroom' },
    };
  }

  if (q.includes('mua') || q.includes('thanh toan') || q.includes('stripe') || q.includes('hoc phi') || q.includes('gia') || q.includes('khoa moi')) {
    return {
      text: `Hiện đang có **${ctx.availableCourseCount} khóa học** mở bán kèm lịch cố định hàng tuần. Bạn có thể chọn khóa và thanh toán nhanh qua **Stripe** tại mục **Mua thêm khóa học**.`,
      action: { label: 'Đi tới Mua thêm khóa học →', target: 'buy_courses' },
    };
  }

  if (q.includes('lich') || q.includes('thoi khoa bieu') || q.includes('huy khoa') || q.includes('xin nghi') || q.includes('doi lich')) {
    const summary = ctx.mySlots.length > 0
      ? `Bạn hiện có **${ctx.mySlots.length} buổi/tuần**:\n${ctx.mySlots.map(s => `• **${formatDayShort(s.dayOfWeek)} · ${s.startTime.slice(0, 5)}–${s.endTime.slice(0, 5)}** — ${s.courseTitle}`).join('\n')}`
      : 'Bạn chưa có lịch học cố định nào trong tuần.';
    return {
      text: `${summary}\n\nBạn có thể xem chi tiết tại **Chọn lịch học** hoặc gửi đơn **Xin nghỉ phép** ở Trang tổng quan.`,
      action: { label: 'Xem Chọn lịch học →', target: 'schedule' },
    };
  }

  if (q.includes('tai khoan') || q.includes('mat khau') || q.includes('anh') || q.includes('avatar') || q.includes('email') || q.includes('sdt')) {
    return {
      text: 'Bạn có thể đổi ảnh đại diện, cập nhật họ tên, số điện thoại và mật khẩu tại mục **Cài đặt tài khoản**.',
      action: { label: 'Mở Cài đặt tài khoản →', target: 'settings' },
    };
  }

  if (/\b(chao|hello|hi|xin chao)\b/.test(q)) {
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
  variant = 'STUDENT',
  userName,
  childName,
  averageScore,
  attendanceRate,
  mySlots = [],
  pendingSlots = [],
  upcomingSessions = [],
  enrolledCourses = [],
  publicCourses = [],
  availableCourseCount = 0,
  externalOpen,
  initialPrompt,
  onOpenChange,
  onNavigate,
}: {
  variant?: ChatbotVariant;
  userName?: string;
  childName?: string;
  averageScore?: string;
  attendanceRate?: string;
  mySlots?: ChatbotScheduleSlot[];
  pendingSlots?: ChatbotScheduleSlot[];
  upcomingSessions?: ClassroomSession[];
  enrolledCourses?: ChatbotCourseInfo[];
  publicCourses?: ChatbotCourseInfo[];
  availableCourseCount?: number;
  externalOpen?: boolean;
  initialPrompt?: string;
  onOpenChange?: (open: boolean) => void;
  onNavigate?: (page: string) => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = externalOpen !== undefined ? externalOpen : internalOpen;
  const setOpen = (next: boolean) => {
    setInternalOpen(next);
    onOpenChange?.(next);
  };

  const getWelcomeText = () => {
    if (variant === 'PUBLIC') {
      return 'Xin chào! Mình là **Trợ lý CSKH EduConnect**. Bạn cần tìm hiểu về **học thử Demo**, **học phí 1:1**, **lịch học** hay **thanh toán Stripe**? Chọn nhanh bên dưới hoặc nhắn câu hỏi nhé!';
    }
    if (variant === 'TEACHER') {
      return `Xin chào ${userName || 'Thầy/Cô'}! Mình là **Trợ lý EduConnect**. Thầy/Cô cần hỗ trợ về **Phòng dạy 1:1**, **Mở ca dạy** hay **Đơn xin nghỉ**?`;
    }
    if (variant === 'PARENT') {
      return `Xin chào Quý phụ huynh ${userName || ''}! Mình có thể hướng dẫn xem **Tiến độ học tập**, **Điểm bài tập** hoặc kết nối trung tâm.`;
    }
    return `Xin chào ${userName || 'bạn'}! Mình là **Trợ lý CSKH EduConnect**. Bạn có thể hỏi trực tiếp *"Hôm nay tôi có lịch học không?"*, *"Buổi học tiếp theo khi nào?"* hoặc chọn nhanh bên dưới nhé!`;
  };

  const [typing, setTyping] = useState(false);
  const [input, setInput] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [messages, setMessages] = useState<ChatItem[]>([
    { id: 'welcome', sender: 'bot', text: getWelcomeText(), time: 'Trợ lý 24/7' },
  ]);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialPrompt && open) {
      setInput(initialPrompt);
    }
  }, [initialPrompt, open]);

  useEffect(() => {
    if (open && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, typing, open]);

  const buildContextSummary = () => {
    const now = new Date();
    const todayIso = toIsoDateLocal(now);
    const todayVn = WEEKDAY_VN_NAMES[now.getDay()];
    const parts: string[] = [`Ngày hôm nay: ${todayVn}, ${todayIso}`];
    if (variant === 'PUBLIC') {
      if (publicCourses.length > 0) {
        parts.push(`Khóa học đang mở (${publicCourses.length}): ${publicCourses.slice(0, 8).map(c => `${c.title} (GV: ${c.teacherName}${c.fee ? `, ${c.fee.toLocaleString('vi-VN')}đ` : ''})`).join('; ')}`);
      }
      return parts.join('\n');
    }
    if (variant === 'PARENT') {
      if (childName) parts.push(`Học viên đang theo dõi: ${childName}`);
      if (attendanceRate) parts.push(`Tỷ lệ chuyên cần: ${attendanceRate}`);
      if (averageScore) parts.push(`Điểm bài tập TB: ${averageScore}`);
    }
    if (enrolledCourses.length > 0) {
      const courseLabel = variant === 'TEACHER' ? 'Khóa học phụ trách' : 'Khóa học đang học';
      parts.push(`${courseLabel}: ${enrolledCourses.map(c => `${c.title} (GV: ${c.teacherName}, ${c.completedLessons ?? 0}/${c.totalSessions ?? 0} buổi)`).join('; ')}`);
    }
    if (mySlots.length > 0) {
      parts.push(`Lịch cố định tuần: ${mySlots.map(s => `${formatDayShort(s.dayOfWeek)} ${s.startTime.slice(0, 5)}-${s.endTime.slice(0, 5)} (${s.courseTitle})`).join('; ')}`);
    }
    if (upcomingSessions.length > 0) {
      parts.push(`Các buổi học sắp tới: ${upcomingSessions.slice(0, 5).map(s => `${s.sessionDate} ${s.startTime.slice(0, 5)}-${s.endTime.slice(0, 5)} (${s.courseTitle}${s.studentName ? ` - HV: ${s.studentName}` : ''})`).join('; ')}`);
    } else if (mySlots.length > 0) {
      parts.push('Chưa có buổi học cụ thể sắp tới (đối chiếu lịch cố định tuần ở trên theo thứ hôm nay).');
    } else {
      parts.push('Không có buổi học sắp tới.');
    }
    if (pendingSlots.length > 0) {
      parts.push(`Đang chờ Admin duyệt: ${pendingSlots.map(p => p.courseTitle).join(', ')}`);
    }
    return parts.join('\n');
  };

  const sendText = async (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed || typing) return;

    const userMsg: ChatItem = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
      time: nowTime(),
    };
    const historySnapshot = messages.slice(-6).map(m => ({ sender: m.sender, text: m.text }));
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setTyping(true);

    const localReply = resolveBotReply(trimmed, {
      variant,
      childName,
      averageScore,
      attendanceRate,
      mySlots,
      pendingSlots,
      upcomingSessions,
      enrolledCourses,
      publicCourses,
      availableCourseCount,
    });

    if (localReply.escalate) {
      if (variant === 'PUBLIC') {
        apiRequest('/public/inquiries', {
          method: 'POST',
          body: JSON.stringify({
            fullName: contactName.trim() || 'Khách truy cập',
            contact: contactInfo.trim() || 'Chưa cung cấp',
            courseTitle: 'Tư vấn chung',
            message: trimmed,
          }),
        }).catch(() => {});
      } else if (variant === 'STUDENT') {
        apiRequest('/student/support/messages', {
          method: 'POST',
          body: JSON.stringify({ content: `[Chatbot CSKH] ${trimmed}` }),
        }).catch(() => {});
      }
    }

    let finalReplyText = localReply.text;
    try {
      const aiRes = await apiRequest<{ configured: boolean; reply?: string }>('/public/chatbot', {
        method: 'POST',
        body: JSON.stringify({
          message: trimmed,
          role: variant,
          userName: userName || contactName || undefined,
          contextSummary: buildContextSummary(),
          history: historySnapshot,
        }),
      });
      if (aiRes.configured && aiRes.reply && aiRes.reply.trim()) {
        finalReplyText = aiRes.reply.trim();
      }
    } catch {
      // Fallback gracefully to local context-aware reply if Gemini key is missing or network fails
    }

    setMessages(prev => [
      ...prev,
      {
        id: `b-${Date.now()}`,
        sender: 'bot',
        text: finalReplyText,
        time: nowTime(),
        action: localReply.action,
      },
    ]);
    setTyping(false);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendText(input);
  };

  const resetChat = () => {
    setMessages([
      { id: `welcome-${Date.now()}`, sender: 'bot', text: getWelcomeText(), time: 'Trợ lý 24/7' },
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

  const quickTopics = QUICK_TOPICS_BY_VARIANT[variant];

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          title="Mở Trợ lý CSKH EduConnect 24/7"
          aria-label="Mở Trợ lý CSKH EduConnect"
          className="group fixed bottom-16 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[#0F6352] to-[#094D3E] text-white shadow-[0_10px_28px_rgba(15,99,82,0.4)] ring-4 ring-white/85 transition duration-200 hover:-translate-y-1 hover:scale-105 hover:shadow-[0_14px_34px_rgba(15,99,82,0.5)]"
        >
          <span className="absolute -right-0.5 -top-0.5 flex h-3.5 w-3.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-400" />
          </span>
          {/* Cute EduConnect Owl-Bot Mascot */}
          <svg viewBox="0 0 48 48" className="h-9 w-9 transition-transform duration-200 group-hover:scale-110" fill="none" aria-hidden="true">
            <path d="M12 15L9 8L17 12" fill="#FDE68A" />
            <path d="M36 15L39 8L31 12" fill="#FDE68A" />
            <circle cx="24" cy="25" r="14" fill="#FFFFFF" />
            <ellipse cx="18.5" cy="24" rx="4.2" ry="4.5" fill="#0F6352" />
            <ellipse cx="29.5" cy="24" rx="4.2" ry="4.5" fill="#0F6352" />
            <circle cx="19.8" cy="22.8" r="1.4" fill="#FFFFFF" />
            <circle cx="30.8" cy="22.8" r="1.4" fill="#FFFFFF" />
            <path d="M22 28.5L24 31.5L26 28.5Z" fill="#F59E0B" />
            <circle cx="14.5" cy="28.5" r="2" fill="#FCA5A5" opacity="0.7" />
            <circle cx="33.5" cy="28.5" r="2" fill="#FCA5A5" opacity="0.7" />
          </svg>
        </button>
      )}

      {open && (
        <div className="fixed bottom-16 right-5 z-50 flex h-[540px] w-[370px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl border border-[#DCE9E7] bg-white shadow-[0_20px_50px_rgba(15,39,66,0.22)] sm:w-[395px]">
          <div className="flex shrink-0 items-center justify-between bg-gradient-to-r from-[#0F6352] to-[#176B63] px-4 py-3.5 text-white">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20 text-sm font-extrabold">
                EC
              </div>
              <div>
                <h3 className="text-[14px] font-bold leading-tight">Trợ lý CSKH EduConnect</h3>
                <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-emerald-100">
                  <span className="h-2 w-2 rounded-full bg-emerald-300" />
                  {variant === 'PUBLIC' ? 'Tư vấn tự động 24/7' : 'Tra cứu trực tiếp · Hỗ trợ 24/7'}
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

          {variant === 'PUBLIC' && (
            <div className="grid grid-cols-2 gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
              <input
                value={contactName}
                onChange={e => setContactName(e.target.value)}
                placeholder="Họ tên (không bắt buộc)"
                className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[11.5px] outline-none focus:border-[#176B63]"
              />
              <input
                value={contactInfo}
                onChange={e => setContactInfo(e.target.value)}
                placeholder="SĐT hoặc Email"
                className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[11.5px] outline-none focus:border-[#176B63]"
              />
            </div>
          )}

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
              {quickTopics.map(topic => (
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
              placeholder={variant === 'PUBLIC' ? 'Hỏi học phí, học thử Demo, lịch học...' : 'Nhập câu hỏi cần hỗ trợ...'}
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
