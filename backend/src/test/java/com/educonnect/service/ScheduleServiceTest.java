package com.educonnect.service;

import com.educonnect.entity.*;
import com.educonnect.repository.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import java.util.List;
import java.util.Optional;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ScheduleServiceTest {
    @Mock EnrollmentRepository enrollments;
    @Mock ScheduleBookingHistoryRepository history;
    @Mock ClassSessionRepository sessions;
    @Mock LessonRepository lessons;
    @InjectMocks ScheduleService service;

    @Test void adminBookingCreatesEnrollmentAndAuditRecord() {
        ScheduleSlot slot = mock(ScheduleSlot.class);
        Course course = mock(Course.class);
        User student = mock(User.class);
        when(slot.getCourse()).thenReturn(course);
        when(course.getId()).thenReturn(java.util.UUID.randomUUID());
        when(student.getId()).thenReturn(java.util.UUID.randomUUID());
        when(enrollments.existsByStudentIdAndCourseIdAndStatus(any(), any(), eq("ACTIVE"))).thenReturn(false);
        when(enrollments.findByStudentIdAndCourseId(any(), any())).thenReturn(Optional.empty());
        when(course.getStartDate()).thenReturn(null);

        service.recordBooking(slot, student, true);

        verify(enrollments).save(any(Enrollment.class));
        verify(history).save(any(ScheduleBookingHistory.class));
        verify(sessions, never()).save(any(ClassSession.class));
    }

    @Test void cancellationWritesAuditAndCancelsFutureSessions() {
        ScheduleSlot slot = mock(ScheduleSlot.class);
        User student = mock(User.class);
        ClassSession future = mock(ClassSession.class);
        when(slot.getId()).thenReturn(java.util.UUID.randomUUID());
        when(student.getId()).thenReturn(java.util.UUID.randomUUID());
        when(sessions.findByScheduleSlotIdAndStudentIdAndStatus(any(), any(), eq("SCHEDULED"))).thenReturn(List.of(future));

        service.recordCancellation(slot, student);

        verify(history).save(any(ScheduleBookingHistory.class));
        verify(future).cancel();
    }
}
