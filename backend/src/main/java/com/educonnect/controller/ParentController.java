package com.educonnect.controller;

import com.educonnect.entity.User;
import com.educonnect.security.JwtService.JwtClaims;
import com.educonnect.repository.UserRepository;
import com.educonnect.repository.AttendanceRepository;
import com.educonnect.repository.SubmissionRepository;
import com.educonnect.repository.ClassSessionRepository;
import com.educonnect.repository.EnrollmentRepository;
import com.educonnect.repository.NotificationRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/parent")
@PreAuthorize("hasRole('PARENT')")
public class ParentController {
    private final UserRepository users;
    private final AttendanceRepository attendance;
    private final SubmissionRepository submissions;
    private final ClassSessionRepository sessions;
    private final EnrollmentRepository enrollments;
    private final NotificationRepository notifications;

    public record ChildItem(UUID id, String fullName, String email) {}
    public record AttendanceItem(UUID id, UUID slotId, boolean present, boolean excused, BigDecimal score, String notes, java.time.LocalDate sessionDate, String courseTitle, OffsetDateTime recordedAt) {}
    public record SubmissionItem(UUID id, UUID lessonId, String lessonTitle, String courseTitle, int attemptNo, BigDecimal score, String feedback, OffsetDateTime submittedAt) {}
    public record SessionItem(UUID id, UUID courseId, UUID lessonId, String courseTitle, String lessonTitle, java.time.LocalDate date, String startTime, String endTime, String status) {}
    public record CourseProgress(UUID id, String title, String levelName, String teacherName, int totalSessions, long scheduledSessions, long completedSessions) {}
    public record ChildSummary(long attendanceRecords, long presentCount, double attendanceRate, long scheduledSessions, long completedSessions, BigDecimal averageScore, long gradedSubmissions) {}
    public record ParentNotification(UUID id, String type, String title, String message, boolean read, OffsetDateTime createdAt) {}

    public ParentController(UserRepository users, AttendanceRepository attendance, SubmissionRepository submissions,
        ClassSessionRepository sessions, EnrollmentRepository enrollments, NotificationRepository notifications) {
        this.users = users; this.attendance = attendance; this.submissions = submissions; this.sessions = sessions;
        this.enrollments = enrollments; this.notifications = notifications;
    }

    @GetMapping("/children")
    @Transactional(readOnly = true)
    public List<ChildItem> children(@AuthenticationPrincipal JwtClaims claims) {
        return users.findById(claims.userId()).orElseThrow().getChildren().stream()
            .map(c -> new ChildItem(c.getId(), c.getFullName(), c.getEmail())).toList();
    }

    @GetMapping("/children/{childId}/attendance")
    @Transactional(readOnly = true)
    public ResponseEntity<?> attendance(@AuthenticationPrincipal JwtClaims claims, @PathVariable UUID childId) {
        if (!isChild(claims.userId(), childId)) return ResponseEntity.notFound().build();
        return ResponseEntity.ok(attendance.findByStudentIdOrderByRecordedAtDesc(childId).stream()
            .map(a -> new AttendanceItem(
                a.getId(),
                a.getScheduleSlot().getId(),
                a.isPresent(),
                a.isExcused(),
                a.getScore(),
                a.getNotes(),
                a.getClassSession() != null ? a.getClassSession().getSessionDate() : null,
                a.getScheduleSlot().getCourse() != null ? a.getScheduleSlot().getCourse().getTitle() : null,
                a.getRecordedAt()
            )).toList());
    }

    @GetMapping("/children/{childId}/submissions")
    @Transactional(readOnly = true)
    public ResponseEntity<?> submissions(@AuthenticationPrincipal JwtClaims claims, @PathVariable UUID childId) {
        if (!isChild(claims.userId(), childId)) return ResponseEntity.notFound().build();
        return ResponseEntity.ok(submissions.findByStudentIdOrderBySubmittedAtDesc(childId).stream()
            .map(s -> new SubmissionItem(s.getId(), s.getLesson().getId(), s.getLesson().getTitle(), s.getLesson().getCourse().getTitle(), s.getAttemptNo(), s.getScore(), s.getTeacherFeedback(), s.getSubmittedAt())).toList());
    }

    @GetMapping("/children/{childId}/sessions")
    @Transactional(readOnly = true)
    public ResponseEntity<?> sessions(@AuthenticationPrincipal JwtClaims claims, @PathVariable UUID childId) {
        if (!isChild(claims.userId(), childId)) return ResponseEntity.notFound().build();
        return ResponseEntity.ok(sessions.findByStudentIdOrderBySessionDateAscStartTimeAsc(childId).stream()
            .map(s -> new SessionItem(s.getId(), s.getCourse().getId(), s.getLesson() == null ? null : s.getLesson().getId(), s.getCourse().getTitle(), s.getLesson() == null ? null : s.getLesson().getTitle(), s.getSessionDate(), s.getStartTime().toString(), s.getEndTime().toString(), s.getStatus())).toList());
    }

    @GetMapping("/children/{childId}/courses")
    @Transactional(readOnly = true)
    public ResponseEntity<?> courses(@AuthenticationPrincipal JwtClaims claims, @PathVariable UUID childId) {
        if (!isChild(claims.userId(), childId)) return ResponseEntity.notFound().build();
        var allSessions = sessions.findByStudentIdOrderBySessionDateAscStartTimeAsc(childId);
        var attendanceRows = attendance.findByStudentIdOrderByRecordedAtDesc(childId);
        java.util.Set<UUID> attendedSessionIds = attendanceRows.stream()
            .filter(a -> a.isPresent() && a.getClassSession() != null)
            .map(a -> a.getClassSession().getId())
            .collect(java.util.stream.Collectors.toSet());

        return ResponseEntity.ok(enrollments.findActiveCoursesByStudentId(childId).stream().map(c -> {
            var courseSessions = allSessions.stream()
                .filter(s -> s.getCourse() != null && c.getId().equals(s.getCourse().getId()))
                .toList();
            long completedCount = courseSessions.stream()
                .filter(s -> "COMPLETED".equalsIgnoreCase(s.getStatus())
                    || s.getCallEndedAt() != null
                    || attendedSessionIds.contains(s.getId()))
                .count();
            long unlinkedPresent = attendanceRows.stream()
                .filter(a -> a.isPresent()
                    && a.getClassSession() == null
                    && a.getScheduleSlot() != null
                    && a.getScheduleSlot().getCourse() != null
                    && c.getId().equals(a.getScheduleSlot().getCourse().getId()))
                .count();
            completedCount += unlinkedPresent;
            long scheduledCount = courseSessions.stream()
                .filter(s -> "SCHEDULED".equalsIgnoreCase(s.getStatus())
                    && s.getCallEndedAt() == null
                    && !attendedSessionIds.contains(s.getId()))
                .count();
            return new CourseProgress(
                c.getId(), c.getTitle(), c.getLevelName(), c.getTeacher().getFullName(), c.getTotalSessions(),
                scheduledCount, completedCount
            );
        }).toList());
    }

    @GetMapping("/children/{childId}/summary")
    @Transactional(readOnly = true)
    public ResponseEntity<?> summary(@AuthenticationPrincipal JwtClaims claims, @PathVariable UUID childId) {
        if (!isChild(claims.userId(), childId)) return ResponseEntity.notFound().build();
        var attendanceRows = attendance.findByStudentIdOrderByRecordedAtDesc(childId);
        long present = attendanceRows.stream().filter(a -> a.isPresent()).count();
        var allSessions = sessions.findByStudentIdOrderBySessionDateAscStartTimeAsc(childId);
        java.util.Set<UUID> attendedSessionIds = attendanceRows.stream()
            .filter(a -> a.isPresent() && a.getClassSession() != null)
            .map(a -> a.getClassSession().getId())
            .collect(java.util.stream.Collectors.toSet());
        long completedFromSessions = allSessions.stream()
            .filter(s -> "COMPLETED".equalsIgnoreCase(s.getStatus())
                || s.getCallEndedAt() != null
                || attendedSessionIds.contains(s.getId()))
            .count();
        long unlinkedPresent = attendanceRows.stream()
            .filter(a -> a.isPresent() && a.getClassSession() == null)
            .count();
        long completed = completedFromSessions + unlinkedPresent;
        long scheduled = allSessions.stream()
            .filter(s -> "SCHEDULED".equalsIgnoreCase(s.getStatus())
                && s.getCallEndedAt() == null
                && !attendedSessionIds.contains(s.getId()))
            .count();
        var graded = submissions.findByStudentIdOrderBySubmittedAtDesc(childId).stream().filter(s -> s.getScore() != null).toList();
        var sessionScores = attendanceRows.stream().map(a -> a.getScore()).filter(sc -> sc != null).toList();
        List<BigDecimal> allScores = new java.util.ArrayList<>();
        graded.forEach(s -> allScores.add(s.getScore()));
        sessionScores.forEach(allScores::add);
        BigDecimal average = allScores.isEmpty() ? null : allScores.stream().reduce(BigDecimal.ZERO, BigDecimal::add).divide(BigDecimal.valueOf(allScores.size()), 2, java.math.RoundingMode.HALF_UP);
        double rate = attendanceRows.isEmpty() ? 0 : present * 100.0 / attendanceRows.size();
        return ResponseEntity.ok(new ChildSummary(attendanceRows.size(), present, rate, scheduled, completed, average, graded.size()));
    }

    @GetMapping("/notifications")
    @Transactional(readOnly = true)
    public List<ParentNotification> notifications(@AuthenticationPrincipal JwtClaims claims) {
        return notifications.findByUserIdOrderByCreatedAtDesc(claims.userId()).stream()
            .map(n -> new ParentNotification(n.getId(), n.getType().name(), n.getTitle(), n.getMessage(), n.isRead(), n.getCreatedAt())).toList();
    }

    @PatchMapping("/notifications/{id}/read")
    @Transactional
    public ResponseEntity<Void> markNotificationRead(@AuthenticationPrincipal JwtClaims claims, @PathVariable UUID id) {
        return notifications.markReadForOwner(id, claims.userId()) == 0 ? ResponseEntity.notFound().build() : ResponseEntity.noContent().build();
    }

    private boolean isChild(UUID parentId, UUID childId) {
        return users.findById(parentId).map(parent -> parent.getChildren().stream().anyMatch(c -> c.getId().equals(childId))).orElse(false);
    }
}
