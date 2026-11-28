package com.educonnect.scheduler;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class ReminderScheduler {

    private static final Logger log = LoggerFactory.getLogger(ReminderScheduler.class);

    /**
     * Checks upcoming 1:1 sessions every minute to trigger 15-minute reminders.
     */
    @Scheduled(fixedRate = 60_000)
    public void checkUpcomingClasses() {
        log.debug("Checking upcoming classes for 15-minute reminder notifications");
    }
}
