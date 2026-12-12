package com.educonnect.scheduler;

import com.educonnect.entity.*;
import com.educonnect.repository.ClassSessionRepository;
import com.educonnect.service.NotificationService;
import org.junit.jupiter.api.Test;
import java.util.List;
import java.util.UUID;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class ReminderSchedulerTest {
    @Test void claimsSessionAndNotifiesBothParticipantsOnce() {
        ClassSessionRepository sessions = mock(ClassSessionRepository.class);
        NotificationService notifications = mock(NotificationService.class);
        ClassSession session = mock(ClassSession.class);
        ScheduleSlot slot = mock(ScheduleSlot.class);
        Course course = mock(Course.class);
        User student = mock(User.class);
        User teacher = mock(User.class);
        UUID id = UUID.randomUUID();
        when(session.getId()).thenReturn(id);
        when(sessions.findSessionsForReminder(any(), any())).thenReturn(List.of(session));
        when(sessions.claimReminder(id)).thenReturn(1);
        when(session.getStudent()).thenReturn(student);
        when(session.getScheduleSlot()).thenReturn(slot);
        when(slot.getTeacher()).thenReturn(teacher);
        when(session.getCourse()).thenReturn(course);
        when(course.getTitle()).thenReturn("Course");
        when(session.getStartTime()).thenReturn(java.time.LocalTime.of(10, 30));

        new ReminderScheduler(sessions, notifications).checkUpcomingClasses();

        verify(notifications).create(eq(student), eq(NotificationType.CLASS_REMINDER_15M), anyString(), anyString());
        verify(notifications).create(eq(teacher), eq(NotificationType.CLASS_REMINDER_15M), anyString(), anyString());
    }
}
