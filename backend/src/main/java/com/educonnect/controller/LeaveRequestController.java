package com.educonnect.controller;

import com.educonnect.entity.ClassSession;
import com.educonnect.entity.LeaveRequest;
import com.educonnect.entity.NotificationType;
import com.educonnect.entity.ScheduleSlot;
import com.educonnect.entity.User;
import com.educonnect.repository.ClassSessionRepository;
import com.educonnect.repository.LeaveRequestRepository;
import com.educonnect.repository.ScheduleSlotRepository;
import com.educonnect.repository.UserRepository;
import com.educonnect.security.JwtService.JwtClaims;
import com.educonnect.service.NotificationService;
import com.educonnect.service.ParentAlertService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api")
public class LeaveRequestController {

    private final LeaveRequestRepository leaveRequestRepository;
    private final ClassSessionRepository sessionRepository;
    private final ScheduleSlotRepository scheduleSlotRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final ParentAlertService parentAlerts;

    public record CreateLeaveRequest(
        @NotBlank(message = "Lý do xin nghỉ không được để trống")
        String reason
    ) {}

    public record ReviewLeaveRequest(
        boolean approved,
        String reviewNote
    ) {}

    public record LeaveRequestItem(
        UUID id,
        UUID classSessionId,
        String courseTitle,
        LocalDate sessionDate,
        String startTime,
        String endTime,
        UUID studentId,
        String studentName,
        String reason,
        String status,
        String reviewNote,
        OffsetDateTime createdAt,
        OffsetDateTime reviewedAt
    ) {}

    public LeaveRequestController(
        LeaveRequestRepository leaveRequestRepository,
        ClassSessionRepository sessionRepository,
        ScheduleSlotRepository scheduleSlotRepository,
        UserRepository userRepository,
        NotificationService notificationService,
        ParentAlertService parentAlerts
    ) {
        this.leaveRequestRepository = leaveRequestRepository;
        this.sessionRepository = sessionRepository;
        this.scheduleSlotRepository = scheduleSlotRepository;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
        this.parentAlerts = parentAlerts;
    }

    @PostMapping("/student/sessions/{sessionId}/leave-request")
    @PreAuthorize("hasRole('STUDENT')")
    @Transactional
    public ResponseEntity<?> createLeaveRequest(
        @AuthenticationPrincipal JwtClaims claims,
        @PathVariable UUID sessionId,
        @Valid @RequestBody CreateLeaveRequest request
    ) {
        ClassSession session = sessionRepository.findById(sessionId).orElse(null);
        if (session == null || !session.getStudent().getId().equals(claims.userId())) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy buổi học của bạn."));
        }
        if (!"SCHEDULED".equalsIgnoreCase(session.getStatus())) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", "Chỉ có thể xin nghỉ buổi học đang ở trạng thái SCHEDULED."));
        }
        if (leaveRequestRepository.existsByClassSessionIdAndStudentIdAndStatus(sessionId, claims.userId(), "PENDING")) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of("message", "Bạn đã gửi yêu cầu xin nghỉ đang chờ duyệt cho buổi học này."));
        }

        User student = userRepository.getReferenceById(claims.userId());
        LeaveRequest entity = new LeaveRequest();
        entity.setClassSession(session);
        entity.setStudent(student);
        entity.setReason(request.reason().trim());
        entity.setStatus("PENDING");

        LeaveRequest saved = leaveRequestRepository.save(entity);
        User teacher = session.getCourse().getTeacher();
        notificationService.create(
            teacher,
            NotificationType.SYSTEM,
            "Yêu cầu xin nghỉ buổi học",
            student.getFullName() + " xin nghỉ buổi " + session.getCourse().getTitle() + " ngày " + session.getSessionDate()
        );
        parentAlerts.leaveRequestedForStudent(
            student,
            session.getCourse(),
            session.getSessionDate(),
            session.getStartTime(),
            session.getEndTime(),
            entity.getReason()
        );
        if (session.getScheduleSlot() != null) {
            parentAlerts.leaveRequested(session.getScheduleSlot(), entity.getReason());
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(toItem(saved));
    }

    @GetMapping("/student/leave-requests")
    @PreAuthorize("hasRole('STUDENT')")
    @Transactional(readOnly = true)
    public List<LeaveRequestItem> studentLeaveRequests(@AuthenticationPrincipal JwtClaims claims) {
        return leaveRequestRepository.findByStudentIdOrderByCreatedAtDesc(claims.userId()).stream()
            .map(this::toItem)
            .toList();
    }

    @GetMapping("/teacher/leave-requests")
    @PreAuthorize("hasRole('TEACHER')")
    @Transactional(readOnly = true)
    public List<LeaveRequestItem> teacherLeaveRequests(@AuthenticationPrincipal JwtClaims claims) {
        return leaveRequestRepository.findByClassSessionCourseTeacherIdOrderByCreatedAtDesc(claims.userId()).stream()
            .map(this::toItem)
            .toList();
    }

    @PatchMapping("/teacher/leave-requests/{id}/review")
    @PreAuthorize("hasRole('TEACHER')")
    @Transactional
    public ResponseEntity<?> reviewLeaveRequest(
        @AuthenticationPrincipal JwtClaims claims,
        @PathVariable UUID id,
        @RequestBody ReviewLeaveRequest request
    ) {
        LeaveRequest entity = leaveRequestRepository.findById(id).orElse(null);
        if (entity == null || !entity.getClassSession().getCourse().getTeacher().getId().equals(claims.userId())) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy yêu cầu xin nghỉ thuộc lớp của bạn."));
        }
        if (!"PENDING".equalsIgnoreCase(entity.getStatus())) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", "Yêu cầu này đã được xử lý trước đó."));
        }
        User reviewer = userRepository.getReferenceById(claims.userId());
        return ResponseEntity.ok(applyLeaveReview(entity, reviewer, request, false));
    }

    @GetMapping("/admin/leave-requests")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public List<LeaveRequestItem> adminLeaveRequests() {
        return leaveRequestRepository.findAllByOrderByCreatedAtDesc().stream()
            .map(this::toItem)
            .toList();
    }

    @PatchMapping("/admin/leave-requests/{id}/review")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ResponseEntity<?> adminReviewLeaveRequest(
        @AuthenticationPrincipal JwtClaims claims,
        @PathVariable UUID id,
        @RequestBody ReviewLeaveRequest request
    ) {
        LeaveRequest entity = leaveRequestRepository.findById(id).orElse(null);
        if (entity == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy phiếu xin nghỉ."));
        }
        if (!"PENDING".equalsIgnoreCase(entity.getStatus())) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", "Phiếu xin nghỉ này đã được xử lý trước đó."));
        }
        User reviewer = userRepository.getReferenceById(claims.userId());
        return ResponseEntity.ok(applyLeaveReview(entity, reviewer, request, true));
    }

    private LeaveRequestItem applyLeaveReview(
        LeaveRequest entity,
        User reviewer,
        ReviewLeaveRequest request,
        boolean notifyTeacher
    ) {
        entity.setStatus(request.approved() ? "APPROVED" : "REJECTED");
        entity.setReviewedBy(reviewer);
        entity.setReviewNote(request.reviewNote() != null && !request.reviewNote().isBlank() ? request.reviewNote().trim() : null);
        entity.setReviewedAt(OffsetDateTime.now());

        if (request.approved()) {
            entity.getClassSession().cancel();
            sessionRepository.save(entity.getClassSession());
        }
        ScheduleSlot slot = entity.getClassSession().getScheduleSlot();
        if (slot != null && slot.isLeaveRequested()) {
            slot.setLeaveRequested(false);
            scheduleSlotRepository.save(slot);
        }

        LeaveRequest saved = leaveRequestRepository.save(entity);
        parentAlerts.leaveReviewed(saved, request.approved());
        if (notifyTeacher && entity.getClassSession().getCourse().getTeacher() != null) {
            String detail = "Buổi học ngày " + entity.getClassSession().getSessionDate() + " (" + entity.getClassSession().getCourse().getTitle() + ")";
            notificationService.create(
                entity.getClassSession().getCourse().getTeacher(),
                NotificationType.SYSTEM,
                request.approved() ? "Admin đã duyệt đơn xin nghỉ" : "Admin đã từ chối đơn xin nghỉ",
                entity.getStudent().getFullName() + " · " + detail
            );
        }
        return toItem(saved);
    }

    private LeaveRequestItem toItem(LeaveRequest lr) {
        ClassSession s = lr.getClassSession();
        return new LeaveRequestItem(
            lr.getId(),
            s.getId(),
            s.getCourse().getTitle(),
            s.getSessionDate(),
            s.getStartTime().toString(),
            s.getEndTime().toString(),
            lr.getStudent().getId(),
            lr.getStudent().getFullName(),
            lr.getReason(),
            lr.getStatus(),
            lr.getReviewNote(),
            lr.getCreatedAt(),
            lr.getReviewedAt()
        );
    }
}
