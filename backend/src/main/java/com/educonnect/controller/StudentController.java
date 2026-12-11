package com.educonnect.controller;

import com.educonnect.dto.course.StudentCourseResponse;
import com.educonnect.dto.schedule.ScheduleSlotDto;
import com.educonnect.entity.Course;
import com.educonnect.entity.Lesson;
import com.educonnect.entity.ScheduleSlot;
import com.educonnect.entity.ScheduleStatus;
import com.educonnect.entity.User;
import com.educonnect.entity.Submission;
import com.educonnect.entity.SupportMessage;
import com.educonnect.entity.ClassSession;
import com.educonnect.util.ScheduleDay;
import com.educonnect.repository.AttendanceRepository;
import com.educonnect.repository.SubmissionRepository;
import com.educonnect.repository.SupportMessageRepository;
import com.educonnect.repository.ClassSessionRepository;
import com.educonnect.repository.EnrollmentRepository;
import com.educonnect.repository.NotificationRepository;
import com.educonnect.repository.LessonRepository;
import com.educonnect.repository.ScheduleSlotRepository;
import com.educonnect.repository.UserRepository;
import com.educonnect.security.JwtService.JwtClaims;
import com.educonnect.service.SubmissionService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.time.OffsetDateTime;
import java.time.LocalDate;
import java.time.DayOfWeek;
import java.time.ZoneId;
import com.educonnect.service.ScheduleService;
import jakarta.validation.constraints.NotBlank;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.JsonNode;

@RestController
@RequestMapping("/api/student")
@PreAuthorize("hasRole('STUDENT')")
public class StudentController {

    private final ScheduleSlotRepository scheduleSlotRepository;
    private final UserRepository userRepository;
    private final LessonRepository lessonRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final ScheduleService scheduleService;
    private final AttendanceRepository attendanceRepository;
    private final NotificationRepository notificationRepository;
    private final SubmissionRepository submissionRepository;
    private final SupportMessageRepository supportMessageRepository;
    private final ObjectMapper objectMapper;
    private final ClassSessionRepository classSessionRepository;
    private final SubmissionService submissionService;

    public record StudentAttendanceItem(UUID id, UUID slotId, boolean present, OffsetDateTime recordedAt) {}
    public record StudentSessionItem(UUID id, UUID slotId, UUID courseId, UUID lessonId, String courseTitle, String lessonTitle, String teacherName, LocalDate sessionDate, String startTime, String endTime, String status, String recordingUrl, OffsetDateTime callStartedAt, OffsetDateTime callEndedAt) {}
    public record StudentNotificationItem(UUID id, String type, String title, String message, boolean read, OffsetDateTime createdAt) {}
    public record SubmitHomeworkRequest(@NotBlank String answersJson, String fileUrl) {}
    public record StudentSubmissionItem(UUID id, UUID lessonId, int attemptNo, String answersJson, String fileUrl, java.math.BigDecimal score, String feedback, OffsetDateTime submittedAt) {}
    public record SupportMessageRequest(@NotBlank String content, String attachmentUrl) {}
    public record SupportMessageItem(UUID id, UUID senderId, String content, String attachmentUrl, OffsetDateTime createdAt) {}

    public StudentController(
        ScheduleSlotRepository scheduleSlotRepository,
        UserRepository userRepository,
        LessonRepository lessonRepository,
        EnrollmentRepository enrollmentRepository,
        ScheduleService scheduleService,
        AttendanceRepository attendanceRepository,
        NotificationRepository notificationRepository,
        SubmissionRepository submissionRepository,
        SupportMessageRepository supportMessageRepository,
        ObjectMapper objectMapper,
        ClassSessionRepository classSessionRepository,
        SubmissionService submissionService
    ) {
        this.scheduleSlotRepository = scheduleSlotRepository;
        this.userRepository = userRepository;
        this.lessonRepository = lessonRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.scheduleService = scheduleService;
        this.attendanceRepository = attendanceRepository;
        this.notificationRepository = notificationRepository;
        this.submissionRepository = submissionRepository;
        this.supportMessageRepository = supportMessageRepository;
        this.objectMapper = objectMapper;
        this.classSessionRepository = classSessionRepository;
        this.submissionService = submissionService;
    }

    @GetMapping("/courses")
    @Transactional(readOnly = true)
    public List<StudentCourseResponse> listCourses(@AuthenticationPrincipal JwtClaims claims) {
        List<Course> courses = enrollmentRepository.findActiveCoursesByStudentId(claims.userId());
        List<UUID> courseIds = courses.stream().map(Course::getId).toList();
        if (courseIds.isEmpty()) return List.of();
        Map<UUID, List<Lesson>> lessonsByCourse = lessonRepository.findByCourseIdInOrderByCourseIdAscOrderIndexAsc(courseIds).stream().collect(java.util.stream.Collectors.groupingBy(l -> l.getCourse().getId()));
        Map<UUID, Long> slotCounts = scheduleSlotRepository.countByCourseIds(courseIds).stream().collect(java.util.stream.Collectors.toMap(com.educonnect.repository.CourseCountView::getCourseId, com.educonnect.repository.CourseCountView::getCount));
        return courses.stream()
            .map(c -> {
                List<Lesson> lessons = lessonsByCourse.getOrDefault(c.getId(), List.of());
                long slotCount = slotCounts.getOrDefault(c.getId(), 0L);
                return new StudentCourseResponse(
                    c.getId(),
                    c.getTitle(),
                    c.getDescription(),
                    c.getThumbnailUrl(),
                    c.getLevelId(),
                    c.getLevelName(),
                    c.getTeacher().getId(),
                    c.getTeacher().getFullName(),
                    lessons.size(),
                    (int) slotCount,
                    lessons.stream().map(l -> new StudentCourseResponse.StudentLessonItem(
                        l.getId(),
                        l.getUnitTitle(),
                        l.getTitle(),
                        l.getOrderIndex(),
                        l.getSlidesJson(),
                        sanitizeExercisesJson(l.getExercisesJson())
                    )).toList()
                );
            })
            .toList();
    }

    @GetMapping("/schedules/available")
    @Transactional(readOnly = true)
    public List<ScheduleSlotDto> listAvailableSchedules(@AuthenticationPrincipal JwtClaims claims) {
        return scheduleSlotRepository.findAvailableForEnrolledStudent(claims.userId(), ScheduleStatus.AVAILABLE).stream()
            .map(ScheduleSlotDto::from)
            .toList();
    }

    @GetMapping("/schedules/mine")
    @Transactional(readOnly = true)
    public List<ScheduleSlotDto> listMySchedules(@AuthenticationPrincipal JwtClaims claims) {
        return scheduleSlotRepository.findByStudentIdOrderByCreatedAtDesc(claims.userId()).stream()
            .map(ScheduleSlotDto::from)
            .toList();
    }

    @PostMapping("/schedules/{id}/book")
    @Transactional
    public ResponseEntity<?> bookScheduleSlot(
        @AuthenticationPrincipal JwtClaims claims,
        @PathVariable UUID id
    ) {
        User student = userRepository.findById(claims.userId()).orElse(null);
        if (student == null || !student.isActive()) return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Tài khoản không hoạt động."));
        ScheduleSlot slot = scheduleSlotRepository.findByIdForUpdate(id).orElse(null);
        if (slot == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy khung giờ."));
        }
        if (slot.getStatus() != ScheduleStatus.AVAILABLE) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of("message", "Khung giờ này đã được đặt hoặc không còn khả dụng."));
        }
        if (!enrollmentRepository.existsByStudentIdAndCourseIdAndStatus(claims.userId(), slot.getCourse().getId(), "ACTIVE")) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Bạn chưa được ghi danh vào khóa học này."));
        }
        Course course = slot.getCourse();
        if (course.getStartDate() == null || course.getEndDate() == null || course.getEndDate().isBefore(course.getStartDate())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Khóa học cần cấu hình ngày bắt đầu và kết thúc hợp lệ trước khi đặt lịch."));
        }
        DayOfWeek requestedDay = ScheduleDay.dayOfWeek(slot.getDayOfWeek());
        if (requestedDay == null) return ResponseEntity.badRequest().body(Map.of("message", "Ngày trong tuần của khung giờ không hợp lệ."));
        LocalDate today = LocalDate.now(ZoneId.of("Asia/Bangkok"));
        LocalDate firstSessionDate = course.getStartDate().isBefore(today) ? today : course.getStartDate();
        while (firstSessionDate.getDayOfWeek() != requestedDay) firstSessionDate = firstSessionDate.plusDays(1);
        if (firstSessionDate.isAfter(course.getEndDate())) return ResponseEntity.badRequest().body(Map.of("message", "Khung giờ không có buổi nào trong thời hạn khóa học."));
        long attendedOrPlanned = classSessionRepository.countByCourseIdAndStudentIdAndStatus(course.getId(), claims.userId(), "SCHEDULED")
            + classSessionRepository.countByCourseIdAndStudentIdAndStatus(course.getId(), claims.userId(), "COMPLETED");
        if (attendedOrPlanned >= course.getTotalSessions()) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", "Bạn đã đặt đủ số buổi của khóa học này."));
        }

        for (ScheduleSlot existing : scheduleSlotRepository.findByStudentId(claims.userId())) {
            if (existing.getStatus() == ScheduleStatus.BOOKED && existing.getDayOfWeek().equalsIgnoreCase(slot.getDayOfWeek())
                && existing.getStartTime().isBefore(slot.getEndTime()) && slot.getStartTime().isBefore(existing.getEndTime())) {
                return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", "Lịch học bị trùng giờ với một lịch đã đặt."));
            }
        }
        slot.setStudent(student);
        slot.setStatus(ScheduleStatus.BOOKED);
        ScheduleSlot saved = scheduleSlotRepository.saveAndFlush(slot);
        scheduleService.recordBooking(saved, student, false);
        return ResponseEntity.ok(ScheduleSlotDto.from(saved));
    }

    @PatchMapping("/schedules/{id}/cancel")
    @Transactional
    public ResponseEntity<?> cancelMyBooking(
        @AuthenticationPrincipal JwtClaims claims,
        @PathVariable UUID id
    ) {
        ScheduleSlot slot = scheduleSlotRepository.findByIdForUpdate(id).orElse(null);
        if (slot == null || slot.getStudent() == null || !slot.getStudent().getId().equals(claims.userId())) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy lịch học của bạn."));
        }
        if (slot.getStatus() != ScheduleStatus.BOOKED) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", "Chỉ có thể hủy lịch học đang ở trạng thái đã đặt."));
        }

        // Release slot back to AVAILABLE so another student or teacher can use it.
        User student = slot.getStudent();
        scheduleService.recordCancellation(slot, student);
        slot.setStudent(null);
        slot.setStatus(ScheduleStatus.AVAILABLE);
        ScheduleSlot saved = scheduleSlotRepository.save(slot);
        return ResponseEntity.ok(ScheduleSlotDto.from(saved));
    }

    @GetMapping("/attendance")
    @Transactional(readOnly = true)
    public List<StudentAttendanceItem> attendance(@AuthenticationPrincipal JwtClaims claims) {
        return attendanceRepository.findByStudentIdOrderByRecordedAtDesc(claims.userId()).stream()
            .map(a -> new StudentAttendanceItem(a.getId(), a.getScheduleSlot().getId(), a.isPresent(), a.getRecordedAt())).toList();
    }

    @GetMapping("/sessions")
    @Transactional(readOnly = true)
    public List<StudentSessionItem> sessions(@AuthenticationPrincipal JwtClaims claims) {
        return classSessionRepository.findByStudentIdOrderBySessionDateAscStartTimeAsc(claims.userId()).stream()
            .map(s -> new StudentSessionItem(s.getId(), s.getScheduleSlot().getId(), s.getCourse().getId(), s.getLesson() == null ? null : s.getLesson().getId(), s.getCourse().getTitle(), s.getLesson() == null ? null : s.getLesson().getTitle(), s.getCourse().getTeacher().getFullName(), s.getSessionDate(), s.getStartTime().toString(), s.getEndTime().toString(), s.getStatus(), s.getRecordingUrl(), s.getCallStartedAt(), s.getCallEndedAt())).toList();
    }

    @GetMapping("/notifications")
    @Transactional(readOnly = true)
    public List<StudentNotificationItem> notifications(@AuthenticationPrincipal JwtClaims claims) {
        return notificationRepository.findByUserIdOrderByCreatedAtDesc(claims.userId()).stream()
            .map(n -> new StudentNotificationItem(n.getId(), n.getType().name(), n.getTitle(), n.getMessage(), n.isRead(), n.getCreatedAt())).toList();
    }

    @PatchMapping("/notifications/{id}/read")
    @Transactional
    public ResponseEntity<Void> markNotificationRead(@AuthenticationPrincipal JwtClaims claims, @PathVariable UUID id) {
        return notificationRepository.markReadForOwner(id, claims.userId()) == 0
            ? ResponseEntity.notFound().build() : ResponseEntity.noContent().build();
    }

    @GetMapping("/submissions")
    @Transactional(readOnly = true)
    public List<StudentSubmissionItem> submissions(@AuthenticationPrincipal JwtClaims claims) {
        return submissionRepository.findByStudentIdOrderBySubmittedAtDesc(claims.userId()).stream().map(this::submissionItem).toList();
    }

    @PostMapping("/lessons/{lessonId}/submissions")
    @Transactional
    public ResponseEntity<?> submitHomework(@AuthenticationPrincipal JwtClaims claims, @PathVariable UUID lessonId, @jakarta.validation.Valid @RequestBody SubmitHomeworkRequest request) {
        Lesson lesson = lessonRepository.findById(lessonId).orElse(null);
        if (lesson == null || !enrollmentRepository.existsByStudentIdAndCourseIdAndStatus(claims.userId(), lesson.getCourse().getId(), "ACTIVE"))
            return ResponseEntity.notFound().build();
        if (!validHttpsUrl(request.fileUrl()) && !ownedStoragePath(request.fileUrl(), claims.userId())) return ResponseEntity.badRequest().body(Map.of("message", "fileUrl phải là địa chỉ HTTPS hợp lệ hoặc tệp do chính bạn tải lên."));
        int attempt = submissionRepository.findByLessonIdAndStudentIdOrderByAttemptNoDesc(lessonId, claims.userId()).stream().mapToInt(Submission::getAttemptNo).max().orElse(0) + 1;
        Submission submission = new Submission();
        submission.setLesson(lesson);
        submission.setStudent(userRepository.getReferenceById(claims.userId()));
        submission.setAttemptNo(attempt);
        try {
            JsonNode answers = objectMapper.readTree(request.answersJson());
            if (answers == null || !answers.isObject() && !answers.isArray()) return ResponseEntity.badRequest().body(Map.of("message", "answersJson phải là JSON object hoặc array."));
            submission.setAnswersJson(answers);
        } catch (com.fasterxml.jackson.core.JsonProcessingException ex) {
            return ResponseEntity.badRequest().body(Map.of("message", "answersJson không phải JSON hợp lệ."));
        }
        submission.setFileUrl(request.fileUrl());
        Submission saved = submissionRepository.save(submission);
        submissionService.tryAutoGrade(lesson, submission.getAnswersJson())
            .ifPresent(autoScore -> submissionService.grade(saved, autoScore, "Chấm tự động bài tập trắc nghiệm"));
        return ResponseEntity.status(HttpStatus.CREATED).body(submissionItem(saved));
    }

    private StudentSubmissionItem submissionItem(Submission s) {
        return new StudentSubmissionItem(s.getId(), s.getLesson().getId(), s.getAttemptNo(), s.getAnswersJson() == null ? "{}" : s.getAnswersJson().toString(), s.getFileUrl(), s.getScore(), s.getTeacherFeedback(), s.getSubmittedAt());
    }

    private boolean validHttpsUrl(String value) {
        if (value == null || value.isBlank()) return true;
        try {
            java.net.URI uri = java.net.URI.create(value.trim());
            return "https".equalsIgnoreCase(uri.getScheme()) && uri.getHost() != null && uri.getUserInfo() == null;
        } catch (IllegalArgumentException ex) { return false; }
    }

    private String sanitizeExercisesJson(String value) {
        try {
            JsonNode root = objectMapper.readTree(value == null ? "[]" : value);
            if (root.isArray()) for (JsonNode exercise : root) {
                JsonNode questions = exercise.get("questions");
                if (questions != null && questions.isArray()) for (JsonNode question : questions) {
                    if (question instanceof com.fasterxml.jackson.databind.node.ObjectNode object) object.remove("correctIndex");
                }
            }
            return objectMapper.writeValueAsString(root);
        } catch (Exception ex) { return "[]"; }
    }
    private boolean ownedStoragePath(String value, UUID userId) {
        return value != null && value.matches(java.util.regex.Pattern.quote(userId.toString()) + "/[0-9a-fA-F-]{36}\\.(jpg|png|webp|pdf|m4a|mp3|mp4|webm)");
    }

    @GetMapping("/support/messages")
    @Transactional(readOnly = true)
    public List<SupportMessageItem> supportMessages(@AuthenticationPrincipal JwtClaims claims) {
        return supportMessageRepository.findByStudentIdOrderByCreatedAtAsc(claims.userId()).stream().map(m -> new SupportMessageItem(m.getId(), m.getSender().getId(), m.getContent(), m.getAttachmentUrl(), m.getCreatedAt())).toList();
    }

    @PostMapping("/support/messages")
    @Transactional
    public ResponseEntity<SupportMessageItem> sendSupportMessage(@AuthenticationPrincipal JwtClaims claims, @jakarta.validation.Valid @RequestBody SupportMessageRequest request) {
        if (!validHttpsUrl(request.attachmentUrl()) && !ownedStoragePath(request.attachmentUrl(), claims.userId())) return ResponseEntity.badRequest().build();
        User student = userRepository.getReferenceById(claims.userId());
        SupportMessage message = new SupportMessage();
        message.setStudent(student); message.setSender(student); message.setContent(request.content().trim()); message.setAttachmentUrl(request.attachmentUrl());
        SupportMessage saved = supportMessageRepository.save(message);
        return ResponseEntity.status(HttpStatus.CREATED).body(new SupportMessageItem(saved.getId(), claims.userId(), saved.getContent(), saved.getAttachmentUrl(), saved.getCreatedAt()));
    }
}
