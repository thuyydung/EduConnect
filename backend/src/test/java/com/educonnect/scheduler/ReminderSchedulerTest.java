package com.educonnect.scheduler;

import com.educonnect.entity.ScheduleStatus;
import com.educonnect.repository.ScheduleSlotRepository;
import com.educonnect.service.ClassReminderService;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class ReminderSchedulerTest {
    @Test
    void queuesReminderForEachUpcomingSlot() {
        ScheduleSlotRepository slots = mock(ScheduleSlotRepository.class);
        ClassReminderService reminders = mock(ClassReminderService.class);
        UUID slotId = UUID.randomUUID();
        LocalDateTime now = LocalDateTime.of(2026, 12, 15, 10, 15);
        when(slots.findUpcomingSlotIds(eq(ScheduleStatus.BOOKED), eq(LocalDate.of(2026, 12, 15)), eq(LocalTime.of(10, 15)), eq(LocalTime.of(10, 30))))
            .thenReturn(List.of(slotId));

        new ReminderScheduler(slots, reminders).checkUpcomingClasses(now);

        verify(reminders).remindIfDue(slotId, LocalDate.of(2026, 12, 15), now);
    }

    @Test
    void continuesWhenOneSlotThrows() {
        ScheduleSlotRepository slots = mock(ScheduleSlotRepository.class);
        ClassReminderService reminders = mock(ClassReminderService.class);
        UUID first = UUID.randomUUID();
        UUID second = UUID.randomUUID();
        LocalDateTime now = LocalDateTime.of(2026, 12, 15, 10, 15);
        when(slots.findUpcomingSlotIds(any(), any(), any(), any())).thenReturn(List.of(first, second));
        doThrow(new RuntimeException("db")).when(reminders).remindIfDue(eq(first), any(), any());

        new ReminderScheduler(slots, reminders).checkUpcomingClasses(now);

        verify(reminders).remindIfDue(second, LocalDate.of(2026, 12, 15), now);
    }
}
