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
import com.educonnect.service.ParentAlertService;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.Objects;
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
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.OffsetDateTime;

@RestController
@RequestMapping("/api/teacher")
@PreAuthorize("hasRole('TEACHER')")
public class TeacherController {
    private static final ZoneId CLASS_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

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
    private final ParentAlertService parentAlerts;

    public record AttendanceRequest(@NotNull UUID scheduleSlotId, @NotNull Boolean present) {}
    public record AttendanceMarkRequest(@NotNull Boolean present) {}
    public record SessionAttendanceRequest(@NotNull Boolean present, boolean excused,
        @DecimalMin("0") @DecimalMax("10") @Digits(integer = 2, fraction = 2) BigDecimal score,
        @Size(max = 4000) String notes, UUID studentId) {}
    public record TeacherAttendanceItem(UUID id, UUID sessionId, UUID slotId, UUID studentId, boolean present,
        boolean excused, BigDecimal score, String notes, OffsetDateTime recordedAt) {
        static TeacherAttendanceItem from(Attendance a) {
            return new TeacherAttendanceItem(a.getId(), a.getClassSession().getId(), a.getScheduleSlot().getId(),
                a.getStudent().getId(), a.isPresent(), a.isExcused(), a.getScore(), a.getNotes(), a.getRecordedAt());
        }
    }
    public record GradeRequest(@NotNull @DecimalMin("0") @DecimalMax("10") @Digits(integer = 2, fraction = 2) BigDecimal score,
        @Size(max = 4000) String feedback) {}
    public record TeacherSubmissionItem(UUID id, UUID lessonId, UUID courseId, String lessonTitle, String courseTitle,
        UUID studentId, String studentName, int attemptNo, BigDecimal score, String feedback, OffsetDateTime submittedAt,
        JsonNode answers, String fileUrl) {
        static TeacherSubmissionItem from(Submission s) {
            Lesson lesson = s.getLesson();
            return new TeacherSubmissionItem(s.getId(), lesson.getId(), lesson.getCourse().getId(), lesson.getTitle(),
                lesson.getCourse().getTitle(), s.getStudent().getId(), s.getStudent().getFullName(), s.getAttemptNo(),
                s.getScore(), s.getTeacherFeedback(), s.getSubmittedAt(), s.getAnswersJson(), s.getFileUrl());
        }
    }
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
        SubmissionService submissionService,
        ParentAlertService parentAlerts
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
        this.parentAlerts = parentAlerts;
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
        return submissionRepository.findForTeacher(claims.userId()).stream().map(TeacherSubmissionItem::from).toList();
    }

    @PatchMapping("/submissions/{id}/grade")
    @Transactional
    public ResponseEntity<?> grade(@AuthenticationPrincipal JwtClaims claims, @PathVariable UUID id, @jakarta.validation.Valid @RequestBody GradeRequest request) {
        Submission submission = submissionRepository.findByIdForUpdate(id).orElse(null);
        if (submission == null || !submission.getLesson().getCourse().getTeacher().getId().equals(claims.userId())) return ResponseEntity.notFound().build();
        Submission saved = submissionService.grade(submission, request.score(), request.feedback());
        return ResponseEntity.ok(TeacherSubmissionItem.from(saved));
    }

    @GetMapping("/attendance")
    @Transactional(readOnly = true)
    public List<TeacherAttendanceItem> attendance(@AuthenticationPrincipal JwtClaims claims) {
        return attendanceRepository.findByClassSessionCourseTeacherIdOrderByRecordedAtDesc(claims.userId())
            .stream().map(TeacherAttendanceItem::from).toList();
    }

    @PostMapping("/attendance")
    @Transactional
    public ResponseEntity<?> recordAttendance(@AuthenticationPrincipal JwtClaims claims, @jakarta.validation.Valid @RequestBody AttendanceRequest request) {
        ScheduleSlot slot = scheduleSlotRepository.findByIdForUpdate(request.scheduleSlotId()).orElse(null);
        if (slot == null || !slot.getTeacher().getId().equals(claims.userId()) || slot.getStudent() == null || slot.getStatus() != ScheduleStatus.BOOKED && slot.getStatus() != ScheduleStatus.COMPLETED)
            return ResponseEntity.notFound().build();
        // A weekly slot by itself can identify today's session only. Never overwrite another week's mark.
        ClassSession today = classSessionRepository.findByScheduleSlotIdAndSessionDate(slot.getId(), LocalDate.now(CLASS_ZONE)).orElse(null);
        if (today == null) return ResponseEntity.status(HttpStatus.CONFLICT)
            .body(Map.of("message", "Hôm nay không có buổi học trong khung giờ này. Vui lòng chọn buổi học cụ thể."));
        return saveAttendance(claims, today.getId(),
            new SessionAttendanceRequest(request.present(), false, null, null, slot.getStudent().getId()), true);
    }

    @PostMapping("/schedules/{slotId}/attendance")
    @Transactional
    public ResponseEntity<?> markScheduleAttendance(@AuthenticationPrincipal JwtClaims claims, @PathVariable UUID slotId, @jakarta.validation.Valid @RequestBody AttendanceMarkRequest request) {
        return recordAttendance(claims, new AttendanceRequest(slotId, request.present()));
    }

    @PostMapping("/sessions/{sessionId}/attendance")
    @Transactional
    public ResponseEntity<?> markSessionAttendance(@AuthenticationPrincipal JwtClaims claims, @PathVariable UUID sessionId,
        @Valid @RequestBody SessionAttendanceRequest request) {
        return saveAttendance(claims, sessionId, request, false);
    }

    private ResponseEntity<?> saveAttendance(JwtClaims claims, UUID sessionId, SessionAttendanceRequest request, boolean presenceOnly) {
        ClassSession session = classSessionRepository.findByIdForUpdate(sessionId).orElse(null);
        if (session == null || !session.getCourse().getTeacher().getId().equals(claims.userId()))
            return ResponseEntity.notFound().build();
        User student = session.getStudent();
        if (request.studentId() != null && !request.studentId().equals(student.getId()))
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", "Học viên đã thay đổi. Hãy tải lại buổi học."));
        if (!"COMPLETED".equals(session.getStatus()) && (!"SCHEDULED".equals(session.getStatus())
            || session.getSessionDate().atTime(session.getStartTime()).isAfter(LocalDateTime.now(CLASS_ZONE))))
            return ResponseEntity.badRequest().body(Map.of("message", "Chỉ điểm danh buổi học đã bắt đầu và chưa bị hủy."));
        if ((request.present() && request.excused()) || (!request.present() && request.score() != null))
            return ResponseEntity.badRequest().body(Map.of("message", "Điểm số hoặc lý do nghỉ không phù hợp với trạng thái điểm danh."));

        var existing = attendanceRepository.findByClassSessionIdAndStudentId(sessionId, student.getId());
        Attendance record = existing.orElseGet(Attendance::new);
        boolean excused = !request.present() && (presenceOnly ? record.isExcused() : request.excused());
        BigDecimal score = request.present() ? (presenceOnly ? record.getScore() : request.score()) : null;
        String notes = presenceOnly ? record.getNotes() : request.notes();
        if (notes != null) notes = notes.isBlank() ? null : notes.trim();

        boolean statusChanged = existing.isEmpty() || record.isPresent() != request.present() || record.isExcused() != excused;
        boolean hadScore = record.getScore() != null;
        boolean scoreChanged = score == null ? hadScore : !hadScore || score.compareTo(record.getScore()) != 0;
        boolean notesChanged = !Objects.equals(notes, record.getNotes());
        if (!statusChanged && !scoreChanged && !notesChanged)
            return ResponseEntity.ok(TeacherAttendanceItem.from(record));
        boolean notifyStatus = statusChanged && (!request.present() || (existing.isPresent() && !record.isPresent()));

        record.setClassSession(session);
        record.setScheduleSlot(session.getScheduleSlot());
        record.setStudent(student);
        record.setPresent(request.present());
        record.setExcused(excused);
        record.setScore(score);
        record.setNotes(notes);
        record.setRecordedAt(OffsetDateTime.now());
        Attendance saved = attendanceRepository.save(record);
        if (request.present() && "SCHEDULED".equals(session.getStatus())) {
            session.complete();
            classSessionRepository.save(session);
        }
        if (notifyStatus) parentAlerts.attendance(saved, existing.isPresent());
        if ((scoreChanged && score != null) || (notesChanged && notes != null)) parentAlerts.evaluation(saved, hadScore);
        return ResponseEntity.ok(TeacherAttendanceItem.from(saved));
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
