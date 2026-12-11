package com.educonnect.scheduler;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import com.educonnect.entity.ClassSession;
import com.educonnect.entity.NotificationType;
import com.educonnect.repository.ClassSessionRepository;
import com.educonnect.service.NotificationService;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;

@Component
public class ReminderScheduler {

    private final ClassSessionRepository sessions;
    private final NotificationService notifications;

    public ReminderScheduler(ClassSessionRepository sessions, NotificationService notifications) {
        this.sessions = sessions; this.notifications = notifications;
    }

    /**
     * Checks upcoming 1:1 sessions every minute to trigger 15-minute reminders.
     */
    @Scheduled(fixedRate = 60_000)
    @Transactional
    public void checkUpcomingClasses() {
        LocalDateTime now = LocalDateTime.now(ZoneId.of("Asia/Bangkok"));
        List<ClassSession> upcoming = sessions.findSessionsForReminder(now.plusMinutes(14).plusSeconds(30), now.plusMinutes(15).plusSeconds(30));
        for (ClassSession session : upcoming) {
            if (sessions.claimReminder(session.getId()) == 0) continue;
            String title = "Lớp học sắp bắt đầu";
            String message = session.getCourse().getTitle() + " sẽ bắt đầu lúc " + session.getStartTime().toString().substring(0, 5) + ".";
            notifications.create(session.getStudent(), NotificationType.CLASS_REMINDER_15M, title, message);
            notifications.create(session.getScheduleSlot().getTeacher(), NotificationType.CLASS_REMINDER_15M, title, message);
        }
    }
}
