package com.educonnect.controller;

import com.educonnect.dto.admin.CreateScheduleSlotRequest;
import com.educonnect.dto.schedule.ScheduleSlotDto;
import com.educonnect.dto.teacher.TeacherStudentItem;
import com.educonnect.entity.Course;
import com.educonnect.entity.Lesson;
import com.educonnect.entity.ScheduleSlot;
import com.educonnect.entity.ScheduleStatus;
import com.educonnect.entity.User;
import com.educonnect.repository.CourseRepository;
import com.educonnect.repository.LessonRepository;
import com.educonnect.repository.ScheduleSlotRepository;
import com.educonnect.repository.UserRepository;
import com.educonnect.security.JwtService.JwtClaims;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import com.educonnect.util.ScheduleDay;
import com.educonnect.entity.Attendance;
import com.educonnect.entity.Submission;
import com.educonnect.entity.SupportMessage;
import com.educonnect.entity.NotificationType;
import com.educonnect.entity.ClassSession;
import com.educonnect.repository.ClassSessionRepository;
import com.educonnect.service.NotificationService;
import com.educonnect.service.SubmissionService;
import com.educonnect.repository.AttendanceRepository;
import com.educonnect.repository.SubmissionRepository;
import com.educonnect.repository.SupportMessageRepository;
import com.educonnect.repository.ScheduleBookingHistoryRepository;
import com.educonnect.repository.ClassSessionRepository;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.OffsetDateTime;

@RestController
@RequestMapping("/api/teacher")
@PreAuthorize("hasRole('TEACHER')")
public class TeacherController {

    private final CourseRepository courseRepository;
    private final ScheduleSlotRepository scheduleSlotRepository;
    private final UserRepository userRepository;
    private final LessonRepository lessonRepository;
    private final AttendanceRepository attendanceRepository;
    private final SubmissionRepository submissionRepository;
    private final SupportMessageRepository supportMessageRepository;
    private final NotificationService notificationService;
    private final SubmissionService submissionService;
    private final ScheduleBookingHistoryRepository bookingHistoryRepository;
    private final ClassSessionRepository classSessionRepository;

    public record AttendanceRequest(@NotNull UUID scheduleSlotId, @NotNull Boolean present) {}
    public record AttendanceMarkRequest(@NotNull Boolean present) {}
    public record GradeRequest(@NotNull BigDecimal score, String feedback) {}
    public record TeacherSubmissionItem(UUID id, UUID lessonId, UUID studentId, String studentName, int attemptNo, BigDecimal score, String feedback, OffsetDateTime submittedAt) {}
    public record TeacherSupportRequest(@jakarta.validation.constraints.NotBlank String content) {}
    public record TeacherSessionItem(UUID id, UUID slotId, UUID courseId, UUID studentId, String studentName,
                                     UUID lessonId, String courseTitle, String lessonTitle, java.time.LocalDate sessionDate,
                                     String startTime, String endTime, String status, String recordingUrl,
                                     OffsetDateTime callStartedAt, OffsetDateTime callEndedAt) {}

    public TeacherController(
        CourseRepository courseRepository,
        ScheduleSlotRepository scheduleSlotRepository,
        UserRepository userRepository,
        LessonRepository lessonRepository,
        AttendanceRepository attendanceRepository,
        SubmissionRepository submissionRepository,
        SupportMessageRepository supportMessageRepository,
        ScheduleBookingHistoryRepository bookingHistoryRepository,
        ClassSessionRepository classSessionRepository,
        NotificationService notificationService,
        SubmissionService submissionService
    ) {
        this.courseRepository = courseRepository;
        this.scheduleSlotRepository = scheduleSlotRepository;
        this.userRepository = userRepository;
        this.lessonRepository = lessonRepository;
        this.attendanceRepository = attendanceRepository;
        this.submissionRepository = submissionRepository;
        this.supportMessageRepository = supportMessageRepository;
        this.bookingHistoryRepository = bookingHistoryRepository;
        this.classSessionRepository = classSessionRepository;
        this.notificationService = notificationService;
        this.submissionService = submissionService;
    }

    public record TeacherLessonItem(
        UUID id,
        String unitTitle,
        String title,
        int orderIndex,
        String slidesJson,
        String exercisesJson
    ) {}

    public record TeacherCourseItem(
        UUID id,
        String title,
        String description,
        String thumbnailUrl,
        String levelName,
        int totalSessions,
        String startDate,
        String endDate,
        List<TeacherLessonItem> lessons
    ) {}

    @GetMapping("/courses")
    @Transactional(readOnly = true)
    public List<TeacherCourseItem> listMyCourses(@AuthenticationPrincipal JwtClaims claims) {
        List<Course> courses = courseRepository.findByTeacherId(claims.userId());
        List<UUID> courseIds = courses.stream().map(Course::getId).toList();
        if (courseIds.isEmpty()) return List.of();
        var lessonsByCourse = lessonRepository.findByCourseIdInOrderByCourseIdAscOrderIndexAsc(courseIds).stream()
            .collect(java.util.stream.Collectors.groupingBy(l -> l.getCourse().getId()));
        return courses.stream()
            .map(c -> {
                List<Lesson> lessons = lessonsByCourse.getOrDefault(c.getId(), List.of());
                return new TeacherCourseItem(
                    c.getId(),
                    c.getTitle(),
                    c.getDescription(),
                    c.getThumbnailUrl(),
                    c.getLevelName(),
                    c.getTotalSessions(),
                    c.getStartDate() != null ? c.getStartDate().toString() : null,
                    c.getEndDate() != null ? c.getEndDate().toString() : null,
                    lessons.stream().map(l -> new TeacherLessonItem(
                        l.getId(),
                        l.getUnitTitle(),
                        l.getTitle(),
                        l.getOrderIndex(),
                        l.getSlidesJson(),
                        l.getExercisesJson()
                    )).toList()
                );
            })
            .toList();
    }

    @GetMapping("/sessions")
    @Transactional(readOnly = true)
    public List<TeacherSessionItem> sessions(@AuthenticationPrincipal JwtClaims claims) {
        return classSessionRepository.findByTeacherId(claims.userId()).stream()
            .map(s -> new TeacherSessionItem(s.getId(), s.getScheduleSlot().getId(), s.getCourse().getId(),
                s.getStudent().getId(), s.getStudent().getFullName(), s.getLesson() == null ? null : s.getLesson().getId(),
                s.getCourse().getTitle(), s.getLesson() == null ? null : s.getLesson().getTitle(), s.getSessionDate(),
                s.getStartTime().toString(), s.getEndTime().toString(), s.getStatus(), s.getRecordingUrl(),
                s.getCallStartedAt(), s.getCallEndedAt())).toList();
    }

    @GetMapping("/submissions")
    @Transactional(readOnly = true)
    public List<TeacherSubmissionItem> submissions(@AuthenticationPrincipal JwtClaims claims) {
        return submissionRepository.findForTeacher(claims.userId()).stream().map(s -> new TeacherSubmissionItem(s.getId(), s.getLesson().getId(), s.getStudent().getId(), s.getStudent().getFullName(), s.getAttemptNo(), s.getScore(), s.getTeacherFeedback(), s.getSubmittedAt())).toList();
    }

    @PatchMapping("/submissions/{id}/grade")
    @Transactional
    public ResponseEntity<?> grade(@AuthenticationPrincipal JwtClaims claims, @PathVariable UUID id, @jakarta.validation.Valid @RequestBody GradeRequest request) {
        if (request.score().signum() < 0 || request.score().compareTo(BigDecimal.valueOf(100)) > 0) return ResponseEntity.badRequest().body(Map.of("message", "Điểm phải nằm trong khoảng 0 đến 100."));
        Submission submission = submissionRepository.findById(id).orElse(null);
        if (submission == null || !submission.getLesson().getCourse().getTeacher().getId().equals(claims.userId())) return ResponseEntity.notFound().build();
        return ResponseEntity.ok(submissionService.grade(submission, request.score(), request.feedback()));
    }

    @PostMapping("/attendance")
    @Transactional
    public ResponseEntity<?> recordAttendance(@AuthenticationPrincipal JwtClaims claims, @jakarta.validation.Valid @RequestBody AttendanceRequest request) {
        ScheduleSlot slot = scheduleSlotRepository.findByIdForUpdate(request.scheduleSlotId()).orElse(null);
        if (slot == null || !slot.getTeacher().getId().equals(claims.userId()) || slot.getStudent() == null || slot.getStatus() != ScheduleStatus.BOOKED && slot.getStatus() != ScheduleStatus.COMPLETED)
            return ResponseEntity.notFound().build();
        Attendance record = attendanceRepository.findByScheduleSlotIdAndStudentId(slot.getId(), slot.getStudent().getId()).orElseGet(Attendance::new);
        record.setScheduleSlot(slot); record.setStudent(slot.getStudent()); record.setPresent(request.present());
        return ResponseEntity.ok(attendanceRepository.save(record));
    }

    @PostMapping("/schedules/{slotId}/attendance")
    @Transactional
    public ResponseEntity<?> markScheduleAttendance(@AuthenticationPrincipal JwtClaims claims, @PathVariable UUID slotId, @jakarta.validation.Valid @RequestBody AttendanceMarkRequest request) {
        return recordAttendance(claims, new AttendanceRequest(slotId, request.present()));
    }

    @PatchMapping("/sessions/{id}/complete")
    @Transactional
    public ResponseEntity<?> completeSession(@AuthenticationPrincipal JwtClaims claims, @PathVariable UUID id) {
        ClassSession session = classSessionRepository.findById(id).orElse(null);
        if (session == null || !session.getCourse().getTeacher().getId().equals(claims.userId())) return ResponseEntity.notFound().build();
        if (!"SCHEDULED".equals(session.getStatus())) return ResponseEntity.badRequest().body(Map.of("message", "Buổi học không ở trạng thái chờ hoàn thành."));
        session.complete();
        classSessionRepository.save(session);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/students/{studentId}/support/messages")
    @Transactional
    public ResponseEntity<?> replyToSupport(@AuthenticationPrincipal JwtClaims claims, @PathVariable UUID studentId, @jakarta.validation.Valid @RequestBody TeacherSupportRequest request) {
        boolean assigned = scheduleSlotRepository.findByTeacherId(claims.userId()).stream().anyMatch(s -> s.getStudent() != null && s.getStudent().getId().equals(studentId));
        if (!assigned) return ResponseEntity.notFound().build();
        User student = userRepository.findById(studentId).orElse(null);
        User teacher = userRepository.getReferenceById(claims.userId());
        SupportMessage msg = new SupportMessage(); msg.setStudent(student); msg.setSender(teacher); msg.setContent(request.content().trim());
        SupportMessage saved = supportMessageRepository.save(msg);
        notificationService.create(student, NotificationType.SUPPORT_REPLY, "Trung tâm hỗ trợ đã phản hồi", request.content().trim());
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("id", saved.getId(), "createdAt", saved.getCreatedAt()));
    }

    @GetMapping("/students")
    @Transactional(readOnly = true)
    public List<TeacherStudentItem> listMyStudents(@AuthenticationPrincipal JwtClaims claims) {
        List<ScheduleSlot> slots = scheduleSlotRepository.findByTeacherIdOrderByCreatedAtDesc(claims.userId());
        return slots.stream()
            .filter(s -> s.getStudent() != null)
            .map(s -> new TeacherStudentItem(
                s.getStudent().getId(),
                s.getStudent().getFullName(),
                s.getStudent().getEmail(),
                s.getStudent().getPhone(),
                s.getCourse().getId(),
                s.getCourse().getTitle(),
                s.getDayOfWeek() + " (" + s.getStartTime() + " - " + s.getEndTime() + ")",
                s.getStatus().name(),
                s.getCreatedAt()
            ))
            .toList();
    }

    @GetMapping("/schedules")
    @Transactional(readOnly = true)
    public List<ScheduleSlotDto> listMySchedules(@AuthenticationPrincipal JwtClaims claims) {
        return scheduleSlotRepository.findByTeacherIdOrderByCreatedAtDesc(claims.userId()).stream()
            .map(ScheduleSlotDto::from)
            .toList();
    }

    @PostMapping("/schedules")
    @Transactional
    public ResponseEntity<?> createScheduleSlot(
        @AuthenticationPrincipal JwtClaims claims,
        @Valid @RequestBody CreateScheduleSlotRequest request
    ) {
        Course course = courseRepository.findById(request.courseId()).orElse(null);
        if (course == null || !course.getTeacher().getId().equals(claims.userId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(Map.of("message", "Bạn không phụ trách khóa học này."));
        }

        LocalTime start = LocalTime.parse(request.startTime());
        LocalTime end = LocalTime.parse(request.endTime());
        if (!end.isAfter(start)) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", "Giờ kết thúc phải sau giờ bắt đầu."));
        }

        User teacher = userRepository.getReferenceById(claims.userId());
        ScheduleSlot slot = new ScheduleSlot();
        slot.setCourse(course);
        slot.setTeacher(teacher);
        String canonicalDay = ScheduleDay.canonical(request.dayOfWeek());
        if (canonicalDay == null) return ResponseEntity.badRequest().body(Map.of("message", "Ngày trong tuần không hợp lệ."));
        slot.setDayOfWeek(canonicalDay);
        slot.setStartTime(start);
        slot.setEndTime(end);
        slot.setNote(request.note() != null && !request.note().isBlank() ? request.note().trim() : null);
        slot.setStatus(ScheduleStatus.AVAILABLE);

        ScheduleSlot saved = scheduleSlotRepository.saveAndFlush(slot);
        return ResponseEntity.status(HttpStatus.CREATED).body(ScheduleSlotDto.from(saved));
    }

    @PatchMapping("/schedules/{id}/complete")
    @Transactional
    public ResponseEntity<?> completeScheduleSlot(
        @AuthenticationPrincipal JwtClaims claims,
        @PathVariable UUID id
    ) {
        ScheduleSlot slot = scheduleSlotRepository.findById(id).orElse(null);
        if (slot == null || !slot.getTeacher().getId().equals(claims.userId())) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy khung giờ của bạn."));
        }
        if (slot.getStatus() != ScheduleStatus.BOOKED) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", "Chỉ có thể hoàn thành buổi học đã có học viên đặt."));
        }
        slot.setStatus(ScheduleStatus.COMPLETED);
        return ResponseEntity.ok(ScheduleSlotDto.from(scheduleSlotRepository.save(slot)));
    }

    @DeleteMapping("/schedules/{id}")
    @Transactional
    public ResponseEntity<?> deleteScheduleSlot(
        @AuthenticationPrincipal JwtClaims claims,
        @PathVariable UUID id
    ) {
        ScheduleSlot slot = scheduleSlotRepository.findById(id).orElse(null);
        if (slot == null || !slot.getTeacher().getId().equals(claims.userId())) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy khung giờ của bạn."));
        }
        if (slot.getStatus() == ScheduleStatus.BOOKED || slot.getStatus() == ScheduleStatus.COMPLETED) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", "Không thể xóa khung giờ đã có học viên đặt hoặc đã hoàn thành."));
        }
        if (bookingHistoryRepository.existsByScheduleSlotId(id) || classSessionRepository.existsByScheduleSlotId(id))
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", "Khung giờ có lịch sử nên không thể xóa."));
        scheduleSlotRepository.delete(slot);
        return ResponseEntity.noContent().build();
    }
}
