package com.educonnect.scheduler;

import com.educonnect.entity.ScheduleStatus;
import com.educonnect.repository.ScheduleSlotRepository;
import com.educonnect.service.ClassReminderService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.UUID;

@Component
public class ReminderScheduler {
    private static final Logger log = LoggerFactory.getLogger(ReminderScheduler.class);
    private final ScheduleSlotRepository slots;
    private final ClassReminderService reminders;

    public ReminderScheduler(ScheduleSlotRepository slots, ClassReminderService reminders) {
        this.slots = slots;
        this.reminders = reminders;
    }

    @Scheduled(fixedRate = 60_000)
    public void checkUpcomingClasses() {
        checkUpcomingClasses(LocalDateTime.now(ClassReminderService.VN_ZONE));
    }

    void checkUpcomingClasses(LocalDateTime now) {
        // Include the whole remaining window so a restart or a missed tick is harmless.
        LocalDateTime until = now.plusMinutes(ClassReminderService.LEAD_MINUTES);
        boolean crossesMidnight = !now.toLocalDate().equals(until.toLocalDate());
        checkDate(now, now.toLocalDate(), now.toLocalTime(), crossesMidnight ? LocalTime.MAX : until.toLocalTime());
        if (crossesMidnight) checkDate(now, until.toLocalDate(), LocalTime.MIN, until.toLocalTime());
    }

    private void checkDate(LocalDateTime now, LocalDate day, LocalTime earliest, LocalTime latest) {
        for (UUID slotId : slots.findUpcomingSlotIds(ScheduleStatus.BOOKED, day, earliest, latest)) {
            try {
                reminders.remindIfDue(slotId, day, now);
            } catch (RuntimeException ex) {
                log.error("Could not queue reminder for slot {} on {}", slotId, day, ex);
            }
        }
    }
}
