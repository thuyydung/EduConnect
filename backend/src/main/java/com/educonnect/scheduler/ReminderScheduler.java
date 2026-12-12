package com.educonnect.scheduler;

import com.educonnect.entity.ClassSession;
import com.educonnect.entity.Notification;
import com.educonnect.entity.NotificationType;
import com.educonnect.entity.ScheduleSlot;
import com.educonnect.entity.ScheduleStatus;
import com.educonnect.repository.ClassSessionRepository;
import com.educonnect.repository.NotificationRepository;
import com.educonnect.repository.ScheduleSlotRepository;
import com.educonnect.service.NotificationService;
import com.educonnect.service.TelegramNotificationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;

@Component
public class ReminderScheduler {

    private static final Logger log = LoggerFactory.getLogger(ReminderScheduler.class);
    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private final ClassSessionRepository sessions;
    private final NotificationService notifications;
    private final ScheduleSlotRepository scheduleSlotRepository;
    private final NotificationRepository notificationRepository;
    private final TelegramNotificationService telegramNotificationService;

    public ReminderScheduler(ClassSessionRepository sessions, NotificationService notifications) {
        this(sessions, notifications, null, null, null);
    }

    @Autowired
    public ReminderScheduler(
        ClassSessionRepository sessions,
        NotificationService notifications,
        ScheduleSlotRepository scheduleSlotRepository,
        NotificationRepository notificationRepository,
        TelegramNotificationService telegramNotificationService
    ) {
        this.sessions = sessions;
        this.notifications = notifications;
        this.scheduleSlotRepository = scheduleSlotRepository;
        this.notificationRepository = notificationRepository;
        this.telegramNotificationService = telegramNotificationService;
    }

    /**
     * Checks upcoming 1:1 sessions every minute to trigger 15-minute reminders.
     */
    @Scheduled(fixedRate = 60_000)
    @Transactional
    public void checkUpcomingClasses() {
        if (sessions != null && notifications != null) {
            LocalDateTime now = LocalDateTime.now(ZoneId.of("Asia/Bangkok"));
            List<ClassSession> upcoming = sessions.findSessionsForReminder(
                now.plusMinutes(14).plusSeconds(30),
                now.plusMinutes(15).plusSeconds(30)
            );
            for (ClassSession session : upcoming) {
                if (sessions.claimReminder(session.getId()) == 0) continue;
                String title = "Lớp học sắp bắt đầu";
                String message = session.getCourse().getTitle() + " sẽ bắt đầu lúc " + session.getStartTime().toString().substring(0, 5) + ".";
                notifications.create(session.getStudent(), NotificationType.CLASS_REMINDER_15M, title, message);
                notifications.create(session.getScheduleSlot().getTeacher(), NotificationType.CLASS_REMINDER_15M, title, message);
            }
        }

        if (scheduleSlotRepository != null && notificationRepository != null && telegramNotificationService != null) {
            ZonedDateTime nowVn = ZonedDateTime.now(VN_ZONE);
            DayOfWeek today = nowVn.getDayOfWeek();
            LocalDate todayDate = nowVn.toLocalDate();
            LocalTime currentTime = nowVn.toLocalTime();

            List<ScheduleSlot> bookedSlots = scheduleSlotRepository.findAllByOrderByCreatedAtDesc();
            for (ScheduleSlot slot : bookedSlots) {
                if (slot.isReminded15m() && slot.getLastRemindedDate() != null && !todayDate.equals(slot.getLastRemindedDate())) {
                    slot.setReminded15m(false);
                    scheduleSlotRepository.save(slot);
                }
                if (slot.getStatus() != ScheduleStatus.BOOKED) continue;
                if ("PENDING".equals(slot.getApprovalStatus())) continue;
                if (slot.getStudent() == null || todayDate.equals(slot.getLastRemindedDate())) continue;
                if (slot.getCourse().getStartDate() != null && todayDate.isBefore(slot.getCourse().getStartDate())) continue;
                if (slot.getCourse().getEndDate() != null && todayDate.isAfter(slot.getCourse().getEndDate())) continue;
                if (!matchesDayOfWeek(slot.getDayOfWeek(), today)) continue;

                long minutesUntilStart = Duration.between(currentTime, slot.getStartTime()).toMinutes();
                if (minutesUntilStart >= 0 && minutesUntilStart <= 15) {
                    Notification notification = new Notification();
                    notification.setUser(slot.getStudent());
                    notification.setType(NotificationType.CLASS_REMINDER_15M);
                    notification.setTitle("[THÔNG BÁO NHẮC LỊCH HỌC]");
                    notification.setMessage(telegramNotificationService.buildClassReminderMessage(slot, false));
                    notificationRepository.save(notification);
                    String tgText = telegramNotificationService.buildClassReminderMessage(slot, true);
                    telegramNotificationService.sendMessage(slot.getStudent().getTelegramChatId(), tgText);
                    slot.setReminded15m(true);
                    slot.setLastRemindedDate(todayDate);
                    scheduleSlotRepository.save(slot);
                    log.info("Sent 15-minute reminder for slot {} to student {}", slot.getId(), slot.getStudent().getEmail());
                }
            }
        }
    }

    private boolean matchesDayOfWeek(String vnDay, DayOfWeek day) {
        if (vnDay == null) return false;
        String d = vnDay.trim().toLowerCase();
        return switch (day) {
            case MONDAY -> d.contains("hai") || d.contains("2");
            case TUESDAY -> d.contains("ba") || d.contains("3");
            case WEDNESDAY -> d.contains("tư") || d.contains("tu") || d.contains("4");
            case THURSDAY -> d.contains("năm") || d.contains("nam") || d.contains("5");
            case FRIDAY -> d.contains("sáu") || d.contains("sau") || d.contains("6");
            case SATURDAY -> d.contains("bảy") || d.contains("bay") || d.contains("7");
            case SUNDAY -> d.contains("chủ nhật") || d.contains("chu nhat") || d.contains("cn");
        };
    }
}
