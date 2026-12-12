package com.educonnect.controller;

import com.educonnect.dto.course.StudentCourseResponse;
import com.educonnect.dto.schedule.ScheduleSlotDto;
import com.educonnect.entity.Course;
import com.educonnect.entity.Lesson;
import com.educonnect.entity.Notification;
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
import com.educonnect.repository.CourseRepository;
import com.educonnect.repository.EnrollmentRepository;
import com.educonnect.repository.NotificationRepository;
import com.educonnect.repository.LessonRepository;
import com.educonnect.repository.NotificationRepository;
import com.educonnect.repository.ScheduleSlotRepository;
import com.educonnect.repository.UserRepository;
import com.educonnect.security.JwtService.JwtClaims;
import com.educonnect.service.TelegramNotificationService;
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
    private final TelegramNotificationService telegramNotificationService;
    private final EnrollmentRepository enrollmentRepository;
    private final CourseRepository courseRepository;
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
    public record CatalogLessonOutline(UUID id, String unitTitle, String title, int orderIndex) {}
    public record CatalogCourseItem(
        UUID id,
        String title,
        String description,
        String thumbnailUrl,
        String levelName,
        LocalDate startDate,
        LocalDate endDate,
        UUID teacherId,
        String teacherName,
        int totalSessions,
        int lessonCount,
        int totalSlotCount,
        int availableSlotCount,
        int enrolledCount,
        boolean enrolled,
        List<CatalogLessonOutline> lessonOutline
    ) {}

    public StudentController(
        ScheduleSlotRepository scheduleSlotRepository,
        UserRepository userRepository,
        LessonRepository lessonRepository,
        EnrollmentRepository enrollmentRepository,
        CourseRepository courseRepository,
        TelegramNotificationService telegramNotificationService,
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
        this.telegramNotificationService = telegramNotificationService;
        this.enrollmentRepository = enrollmentRepository;
        this.courseRepository = courseRepository;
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
        List<Course> courses = courseRepository.findAll();
        List<UUID> courseIds = courses.stream().map(Course::getId).toList();
        if (courseIds.isEmpty()) return List.of();
        Map<UUID, List<Lesson>> lessonsByCourse = lessonRepository.findByCourseIdInOrderByCourseIdAscOrderIndexAsc(courseIds).stream().collect(java.util.stream.Collectors.groupingBy(l -> l.getCourse().getId()));
        Map<UUID, Long> slotCounts = scheduleSlotRepository.countByCourseIds(courseIds).stream().collect(java.util.stream.Collectors.toMap(com.educonnect.repository.CourseCountView::getCourseId, com.educonnect.repository.CourseCountView::getCount));
        Map<UUID, Long> mySlotCountByCourse = scheduleSlotRepository.findByStudentIdOrderByCreatedAtDesc(claims.userId())
            .stream()
            .filter(s -> (s.getStatus() == ScheduleStatus.BOOKED && !"PENDING".equals(s.getApprovalStatus()))
                || s.getStatus() == ScheduleStatus.COMPLETED)
            .collect(java.util.stream.Collectors.groupingBy(s -> s.getCourse().getId(), java.util.stream.Collectors.counting()));
        java.util.Set<UUID> enrolledCourseIds = enrollmentRepository.findActiveCoursesByStudentId(claims.userId())
            .stream().map(Course::getId).collect(java.util.stream.Collectors.toSet());
        return courses.stream()
            .map(c -> {
                List<Lesson> lessons = lessonsByCourse.getOrDefault(c.getId(), List.of());
                long slotCount = slotCounts.getOrDefault(c.getId(), 0L);
                int myCount = mySlotCountByCourse.getOrDefault(c.getId(), 0L).intValue();
                boolean isEnrolled = myCount > 0 || enrolledCourseIds.contains(c.getId());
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
                    c.getTotalSessions(),
                    c.getStartDate() != null ? c.getStartDate().toString() : null,
                    c.getEndDate() != null ? c.getEndDate().toString() : null,
                    isEnrolled,
                    myCount,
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

    @GetMapping("/courses/catalog")
    @Transactional(readOnly = true)
    public List<CatalogCourseItem> listCourseCatalog(@AuthenticationPrincipal JwtClaims claims) {
        List<Course> allCourses = courseRepository.findAll();
        List<UUID> courseIds = allCourses.stream().map(Course::getId).toList();
        if (courseIds.isEmpty()) return List.of();
        Map<UUID, List<Lesson>> lessonsByCourse = lessonRepository.findByCourseIdInOrderByCourseIdAscOrderIndexAsc(courseIds)
            .stream().collect(java.util.stream.Collectors.groupingBy(l -> l.getCourse().getId()));
        List<ScheduleSlot> allSlots = scheduleSlotRepository.findAll();
        Map<UUID, Long> totalSlotCounts = allSlots.stream()
            .collect(java.util.stream.Collectors.groupingBy(s -> s.getCourse().getId(), java.util.stream.Collectors.counting()));
        Map<UUID, Long> availableSlotCounts = allSlots.stream()
            .filter(s -> s.getStatus() == ScheduleStatus.AVAILABLE)
            .collect(java.util.stream.Collectors.groupingBy(s -> s.getCourse().getId(), java.util.stream.Collectors.counting()));
        Map<UUID, Long> enrolledCounts = allSlots.stream()
            .filter(s -> s.getStudent() != null && (s.getStatus() == ScheduleStatus.BOOKED || s.getStatus() == ScheduleStatus.COMPLETED))
            .collect(java.util.stream.Collectors.groupingBy(
                s -> s.getCourse().getId(),
                java.util.stream.Collectors.mapping(s -> s.getStudent().getId(), java.util.stream.Collectors.collectingAndThen(java.util.stream.Collectors.toSet(), set -> (long) set.size()))
            ));
        java.util.Set<UUID> enrolledIds = enrollmentRepository.findActiveCoursesByStudentId(claims.userId())
            .stream().map(Course::getId).collect(java.util.stream.Collectors.toSet());
        scheduleSlotRepository.findByStudentId(claims.userId()).stream()
            .filter(s -> s.getStatus() == ScheduleStatus.BOOKED || s.getStatus() == ScheduleStatus.COMPLETED)
            .forEach(s -> enrolledIds.add(s.getCourse().getId()));

        return allCourses.stream().map(c -> {
            List<Lesson> lessons = lessonsByCourse.getOrDefault(c.getId(), List.of());
            return new CatalogCourseItem(
                c.getId(),
                c.getTitle(),
                c.getDescription(),
                c.getThumbnailUrl(),
                c.getLevelName(),
                c.getStartDate(),
                c.getEndDate(),
                c.getTeacher() != null ? c.getTeacher().getId() : null,
                c.getTeacher() != null ? c.getTeacher().getFullName() : "Chưa phân công",
                c.getTotalSessions(),
                lessons.size(),
                totalSlotCounts.getOrDefault(c.getId(), 0L).intValue(),
                availableSlotCounts.getOrDefault(c.getId(), 0L).intValue(),
                enrolledCounts.getOrDefault(c.getId(), 0L).intValue(),
                enrolledIds.contains(c.getId()),
                lessons.stream().map(l -> new CatalogLessonOutline(l.getId(), l.getUnitTitle(), l.getTitle(), l.getOrderIndex())).toList()
            );
        }).toList();
    }

    @GetMapping("/schedules/available")
    @Transactional(readOnly = true)
    public List<ScheduleSlotDto> listAvailableSchedules(@AuthenticationPrincipal JwtClaims claims) {
        return scheduleSlotRepository.findByStatusOrderByCreatedAtDesc(ScheduleStatus.AVAILABLE).stream()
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
        @PathVariable UUID id,
        @RequestBody(required = false) Map<String, Object> body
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
        slot.setApprovalStatus("PENDING");
        if (body != null) {
            Object refObj = body.get("paymentRef");
            if (refObj != null && !refObj.toString().isBlank()) {
                String ref = refObj.toString().trim();
                slot.setPaymentRef(ref.length() > 150 ? ref.substring(0, 150) : ref);
            }
            Object amtObj = body.get("paymentAmount");
            if (amtObj instanceof Number num) {
                slot.setPaymentAmount(num.longValue());
            } else if (amtObj != null) {
                try {
                    slot.setPaymentAmount(Long.parseLong(amtObj.toString().trim()));
                } catch (NumberFormatException ignored) {}
            }
        }
        ScheduleSlot saved = scheduleSlotRepository.saveAndFlush(slot);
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
        slot.setApprovalStatus(null);
        slot.setPaymentRef(null);
        slot.setPaymentAmount(null);
        slot.setLeaveRequested(false);
        slot.setLeaveReason(null);
        slot.setReminded15m(false);
        ScheduleSlot saved = scheduleSlotRepository.save(slot);
        boolean stillHasCourseSlots = scheduleSlotRepository.findByStudentId(student.getId()).stream()
            .anyMatch(s -> !s.getId().equals(saved.getId())
                && s.getCourse().getId().equals(saved.getCourse().getId())
                && (s.getStatus() == ScheduleStatus.BOOKED || s.getStatus() == ScheduleStatus.COMPLETED));
        if (!stillHasCourseSlots) {
            enrollmentRepository.findByStudentIdAndCourseId(student.getId(), saved.getCourse().getId())
                .ifPresent(enrollment -> {
                    enrollment.cancel();
                    enrollmentRepository.save(enrollment);
                });
        }
        return ResponseEntity.ok(ScheduleSlotDto.from(saved));
    }

    public record LeaveRequestBody(List<UUID> slotIds, String reason) {}

    @PostMapping("/schedules/leave")
    @Transactional
    public ResponseEntity<?> requestLeave(
        @AuthenticationPrincipal JwtClaims claims,
        @RequestBody LeaveRequestBody body
    ) {
        List<ScheduleSlot> mySlots = scheduleSlotRepository.findByStudentIdOrderByCreatedAtDesc(claims.userId());
        String reason = body.reason() != null ? body.reason().trim() : "";
        int updated = 0;
        for (ScheduleSlot slot : mySlots) {
            if (slot.getStatus() != ScheduleStatus.BOOKED) continue;
            if (body.slotIds() == null || body.slotIds().isEmpty() || body.slotIds().contains(slot.getId())) {
                slot.setLeaveRequested(true);
                slot.setLeaveReason(reason);
                scheduleSlotRepository.save(slot);
                updated++;
            }
        }
        return ResponseEntity.ok(Map.of("updated", updated, "status", "LEAVE_RECORDED"));
    }

    @PatchMapping("/notifications/read-all")
    @Transactional
    public ResponseEntity<Map<String, Object>> markAllNotificationsRead(@AuthenticationPrincipal JwtClaims claims) {
        List<Notification> list = notificationRepository.findByUserIdOrderByCreatedAtDesc(claims.userId());
        for (Notification n : list) {
            if (!n.isRead()) {
                n.setRead(true);
                notificationRepository.save(n);
            }
        }
        return ResponseEntity.ok(Map.of("status", "OK"));
    }

    @GetMapping("/telegram")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> getTelegramSettings(@AuthenticationPrincipal JwtClaims claims) {
        User student = userRepository.findById(claims.userId()).orElse(null);
        String chatId = student != null && student.getTelegramChatId() != null ? student.getTelegramChatId() : "";
        return ResponseEntity.ok(Map.of(
            "connected", !chatId.isBlank(),
            "telegramChatId", chatId,
            "botUsername", telegramNotificationService.getBotUsername(),
            "userId", claims.userId().toString()
        ));
    }

    @PostMapping("/telegram/sync")
    @Transactional
    public ResponseEntity<Map<String, Object>> syncTelegram(@AuthenticationPrincipal JwtClaims claims) {
        User student = userRepository.findById(claims.userId()).orElse(null);
        if (student == null) {
            return ResponseEntity.notFound().build();
        }
        String chatId = telegramNotificationService.syncChatIdForUser(claims.userId());
        if (chatId != null && !chatId.isBlank()) {
            student.setTelegramChatId(chatId);
            userRepository.save(student);
            return ResponseEntity.ok(Map.of("connected", true, "telegramChatId", chatId));
        }
        return ResponseEntity.ok(Map.of(
            "connected", student.getTelegramChatId() != null && !student.getTelegramChatId().isBlank(),
            "telegramChatId", student.getTelegramChatId() != null ? student.getTelegramChatId() : ""
        ));
    }

    @PutMapping("/telegram")
    @Transactional
    public ResponseEntity<Map<String, Object>> saveTelegramSettings(
        @AuthenticationPrincipal JwtClaims claims,
        @RequestBody Map<String, String> body
    ) {
        User student = userRepository.findById(claims.userId()).orElse(null);
        if (student == null) {
            return ResponseEntity.notFound().build();
        }
        String chatId = body != null && body.get("telegramChatId") != null ? body.get("telegramChatId").trim() : "";
        student.setTelegramChatId(chatId.isBlank() ? null : chatId);
        userRepository.save(student);
        return ResponseEntity.ok(Map.of(
            "telegramChatId", chatId,
            "saved", true
        ));
    }

    @PostMapping("/telegram/test")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> testTelegram(@AuthenticationPrincipal JwtClaims claims) {
        User student = userRepository.findById(claims.userId()).orElse(null);
        if (student == null || student.getTelegramChatId() == null || student.getTelegramChatId().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of(
                "sent", false,
                "message", "Bạn chưa lưu Telegram Chat ID."
            ));
        }
        if (!telegramNotificationService.isConfigured()) {
            return ResponseEntity.badRequest().body(Map.of(
                "sent", false,
                "message", "Backend chưa cấu hình app.telegram.bot-token trong application-local.properties."
            ));
        }
        boolean ok = telegramNotificationService.sendMessage(
            student.getTelegramChatId(),
            "<b>[EduConnect] Kết nối thành công!</b>\nXin chào " + student.getFullName()
                + ", bạn sẽ nhận được tin nhắn nhắc lịch học tự động 15 phút trước mỗi buổi học 1:1."
        );
        return ResponseEntity.ok(Map.of(
            "sent", ok,
            "message", ok ? "Đã gửi tin nhắn test thành công tới Telegram!" : "Không gửi được. Hãy kiểm tra lại Bot Token, Chat ID và chắc chắn bạn đã bấm /start với Bot."
        ));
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
