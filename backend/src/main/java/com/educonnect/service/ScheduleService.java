package com.educonnect.service;

import com.educonnect.entity.*;
import com.educonnect.repository.ClassSessionRepository;
import com.educonnect.repository.EnrollmentRepository;
import com.educonnect.repository.LessonRepository;
import com.educonnect.repository.ScheduleBookingHistoryRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
public class ScheduleService {
    private final EnrollmentRepository enrollments;
    private final ScheduleBookingHistoryRepository history;
    private final ClassSessionRepository sessions;
    private final LessonRepository lessons;
    public ScheduleService(EnrollmentRepository enrollments, ScheduleBookingHistoryRepository history, ClassSessionRepository sessions, LessonRepository lessons) {
        this.enrollments = enrollments; this.history = history; this.sessions = sessions; this.lessons = lessons;
    }

    @Transactional
    public void recordBooking(ScheduleSlot slot, User student, boolean createEnrollment) {
        Course course = slot.getCourse();
        if (createEnrollment && !enrollments.existsByStudentIdAndCourseIdAndStatus(student.getId(), course.getId(), "ACTIVE")) {
            var existing = enrollments.findByStudentIdAndCourseId(student.getId(), course.getId());
            if (existing.isPresent()) { existing.get().reactivate(); enrollments.save(existing.get()); }
            else enrollments.save(new Enrollment(student, course));
        }
        history.save(new ScheduleBookingHistory(slot, student, "BOOKED"));
        createFutureSessions(slot, student);
    }

    @Transactional
    public void recordCancellation(ScheduleSlot slot, User student) {
        if (student == null) return;
        history.save(new ScheduleBookingHistory(slot, student, "CANCELLED"));
        sessions.findByScheduleSlotIdAndStudentIdAndStatus(slot.getId(), student.getId(), "SCHEDULED").forEach(ClassSession::cancel);
    }

    @Transactional
    public void recordOrderBookings(List<ScheduleSlot> courseSlots, User student, boolean createEnrollment) {
        if (courseSlots == null || student == null) return;
        boolean enroll = createEnrollment;
        for (ScheduleSlot slot : courseSlots) {
            if (slot.getStudent() != null && slot.getStudent().getId().equals(student.getId())) {
                recordBooking(slot, student, enroll);
                enroll = false;
            }
        }
    }

    @Transactional
    public void schedulesUpdated(List<ScheduleSlot> existingSlots, boolean teacherChanged, boolean datesChanged, Set<UUID> changedSlots) {
        if (existingSlots == null || existingSlots.isEmpty()) return;
        LocalDate today = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        for (ScheduleSlot slot : existingSlots) {
            if (slot.getStudent() == null || slot.getStatus() != ScheduleStatus.BOOKED) continue;
            boolean slotChanged = changedSlots != null && changedSlots.contains(slot.getId());
            if (!datesChanged && !slotChanged) continue;
            sessions.findByScheduleSlotIdAndStudentIdAndStatus(slot.getId(), slot.getStudent().getId(), "SCHEDULED")
                .stream()
                .filter(s -> !s.getSessionDate().isBefore(today) && s.getCallStartedAt() == null)
                .forEach(ClassSession::cancel);
            createFutureSessions(slot, slot.getStudent());
        }
    }

    private void createFutureSessions(ScheduleSlot slot, User student) {
        Course course = slot.getCourse();
        if (course.getStartDate() == null || course.getEndDate() == null) return;
        DayOfWeek targetDay = com.educonnect.util.ScheduleDay.dayOfWeek(slot.getDayOfWeek());
        if (targetDay == null) return;
        LocalDate today = LocalDate.now(ZoneId.of("Asia/Bangkok"));
        LocalDate date = course.getStartDate().isBefore(today) ? today : course.getStartDate();
        while (date.getDayOfWeek() != targetDay) date = date.plusDays(1);
        int completed = (int) sessions.countByCourseIdAndStudentIdAndStatus(course.getId(), student.getId(), "COMPLETED");
        int planned = (int) sessions.countByCourseIdAndStudentIdAndStatus(course.getId(), student.getId(), "SCHEDULED");
        int remaining = Math.max(0, course.getTotalSessions() - completed - planned);
        int lessonIndex = completed + planned;
        List<Lesson> courseLessons = lessons.findByCourseIdOrderByOrderIndexAsc(course.getId());
        while (!date.isAfter(course.getEndDate()) && remaining > 0) {
            var existing = sessions.findByScheduleSlotIdAndSessionDate(slot.getId(), date);
            if (existing.isPresent()) existing.get().rebook(student);
            else {
                ClassSession session = new ClassSession(slot, student, date);
                if (lessonIndex < courseLessons.size()) session.assignLesson(courseLessons.get(lessonIndex));
                sessions.save(session);
            }
            lessonIndex++;
            date = date.plusWeeks(1);
            remaining--;
        }
    }
}
