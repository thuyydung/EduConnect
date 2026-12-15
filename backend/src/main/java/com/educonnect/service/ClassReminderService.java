package com.educonnect.service;

import com.educonnect.entity.ClassSession;
import com.educonnect.entity.NotificationType;
import com.educonnect.entity.ScheduleSlot;
import com.educonnect.repository.ClassSessionRepository;
import com.educonnect.repository.ScheduleSlotRepository;
import com.educonnect.util.ScheduleDay;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.UUID;

@Service
public class ClassReminderService {
    public static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    public static final int LEAD_MINUTES = 15;
    private static final DateTimeFormatter WHEN = DateTimeFormatter.ofPattern("HH:mm 'ngày' dd/MM/yyyy");
    private final ScheduleSlotRepository slots;
    private final ClassSessionRepository sessions;
    private final ParentAlertService alerts;
    private final NotificationService notifications;

    public ClassReminderService(ScheduleSlotRepository slots, ClassSessionRepository sessions,
                                ParentAlertService alerts, NotificationService notifications) {
        this.slots = slots;
        this.sessions = sessions;
        this.alerts = alerts;
        this.notifications = notifications;
    }

    @Transactional
    public void remindIfDue(UUID slotId, LocalDate date, LocalDateTime now) {
        slots.findByIdForUpdate(slotId).ifPresent(slot -> queue(slot, date, now, false));
    }

    // The admin action holds the same slot lock as the scheduler until commit.
    @Transactional
    public boolean remindManually(ScheduleSlot slot) {
        LocalDateTime now = LocalDateTime.now(VN_ZONE);
        if (queue(slot, now.toLocalDate(), now, true)) return true;
        LocalDate next = now.plusMinutes(LEAD_MINUTES).toLocalDate();
        return next.isAfter(now.toLocalDate()) && queue(slot, next, now, false);
    }

    private boolean queue(ScheduleSlot slot, LocalDate date, LocalDateTime now, boolean manual) {
        if (!slot.isConfirmed() || (slot.getLastRemindedDate() != null && !date.isAfter(slot.getLastRemindedDate()))) {
            return false;
        }
        ClassSession session = sessions.findForReminder(slot.getId(), date).orElse(null);
        if (session != null && session.isReminded15m()) return false;
        LocalTime start = session == null ? slot.getStartTime() : session.getStartTime();
        LocalTime end = session == null ? slot.getEndTime() : session.getEndTime();
        if (!stillScheduled(slot, session, date, start)) return false;
        LocalDateTime startsAt = date.atTime(start);
        if (!startsAt.isAfter(now) || (!manual && startsAt.isAfter(now.plusMinutes(LEAD_MINUTES)))) return false;
        if (session == null && sessions.existsByScheduleSlotIdAndStudentId(slot.getId(), slot.getStudent().getId())) {
            return false;
        }

        // The notification rows, Telegram outbox and these markers commit together.
        // A delivery failure is retried separately and never duplicates in-app alerts.
        if (session != null) session.markReminded();
        slot.setLastRemindedDate(date);
        slot.setReminded15m(true);
        alerts.reminder(slot, date, start, end);
        notifications.create(slot.getTeacher(), NotificationType.CLASS_REMINDER_15M, "Nhắc lịch dạy",
            slot.getCourse().getTitle() + " với " + slot.getStudent().getFullName()
                + " sẽ bắt đầu lúc " + startsAt.format(WHEN) + ".");
        return true;
    }

    public static boolean stillScheduled(ScheduleSlot slot, ClassSession session, LocalDate date, LocalTime startTime) {
        if (slot == null || !slot.isConfirmed() || !slot.getStudent().isActive()) return false;
        var course = slot.getCourse();
        if (course.getStartDate() != null && date.isBefore(course.getStartDate())) return false;
        if (course.getEndDate() != null && date.isAfter(course.getEndDate())) return false;
        if (session == null) {
            return ScheduleDay.dayOfWeek(slot.getDayOfWeek()) == date.getDayOfWeek()
                && slot.getStartTime().equals(startTime);
        }
        return "SCHEDULED".equals(session.getStatus()) && session.getSessionDate().equals(date)
            && session.getStartTime().equals(startTime) && session.getCallStartedAt() == null
            && slot.getStudent().getId().equals(session.getStudent().getId());
    }
}
