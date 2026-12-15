package com.educonnect.controller;

import com.educonnect.dto.admin.AdminCourseDetailResponse;
import com.educonnect.dto.admin.AdminCourseResponse;
import com.educonnect.dto.admin.AdminScheduleSlotResponse;
import com.educonnect.dto.admin.AdminUserResponse;
import com.educonnect.dto.admin.CreateAdminUserRequest;
import com.educonnect.dto.admin.CreateCourseRequest;
import com.educonnect.dto.admin.CreateScheduleSlotRequest;
import com.educonnect.dto.admin.UpdateAdminUserRequest;
import com.educonnect.dto.admin.UpdateCourseRequest;
import com.educonnect.entity.*;
import com.educonnect.repository.CourseLevelRepository;
import com.educonnect.repository.CourseOrderRepository;
import com.educonnect.repository.CourseRepository;
import com.educonnect.repository.LessonRepository;
import com.educonnect.repository.LevelLessonRepository;
import com.educonnect.repository.ScheduleSlotRepository;
import com.educonnect.repository.UserRepository;
import com.educonnect.service.ClassReminderService;
import com.educonnect.repository.EnrollmentRepository;
import com.educonnect.repository.ScheduleBookingHistoryRepository;
import com.educonnect.repository.ClassSessionRepository;
import com.educonnect.util.ScheduleDay;
import com.educonnect.service.EmailService;
import com.educonnect.service.ScheduleService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    private static final List<UserRole> MANAGED_ROLES = List.of(
        UserRole.STUDENT,
        UserRole.TEACHER,
        UserRole.PARENT
    );

    private final UserRepository userRepository;
    private final CourseRepository courseRepository;
    private final ScheduleSlotRepository scheduleSlotRepository;
    private final LessonRepository lessonRepository;
    private final CourseLevelRepository courseLevelRepository;
    private final LevelLessonRepository levelLessonRepository;
    private final ClassReminderService reminders;
    private final PasswordEncoder passwordEncoder;
    private final EnrollmentRepository enrollmentRepository;
    private final ScheduleBookingHistoryRepository bookingHistoryRepository;
    private final ClassSessionRepository classSessionRepository;
    private final ScheduleService scheduleService;
    private final CourseOrderRepository courseOrderRepository;
    private final EmailService emailService;

    public record EnrollStudentRequest(UUID studentId) {}

    public AdminController(
        UserRepository userRepository,
        CourseRepository courseRepository,
        ScheduleSlotRepository scheduleSlotRepository,
        LessonRepository lessonRepository,
        CourseLevelRepository courseLevelRepository,
        LevelLessonRepository levelLessonRepository,
        ClassReminderService reminders,
        PasswordEncoder passwordEncoder,
        EnrollmentRepository enrollmentRepository,
        ScheduleBookingHistoryRepository bookingHistoryRepository,
        ClassSessionRepository classSessionRepository,
        ScheduleService scheduleService,
        CourseOrderRepository courseOrderRepository,
        EmailService emailService
    ) {
        this.userRepository = userRepository;
        this.courseRepository = courseRepository;
        this.scheduleSlotRepository = scheduleSlotRepository;
        this.lessonRepository = lessonRepository;
        this.courseLevelRepository = courseLevelRepository;
        this.levelLessonRepository = levelLessonRepository;
        this.reminders = reminders;
        this.passwordEncoder = passwordEncoder;
        this.enrollmentRepository = enrollmentRepository;
        this.bookingHistoryRepository = bookingHistoryRepository;
        this.classSessionRepository = classSessionRepository;
        this.scheduleService = scheduleService;
        this.courseOrderRepository = courseOrderRepository;
        this.emailService = emailService;
    }

    @PostMapping("/courses/{courseId}/enrollments")
    @Transactional
    public ResponseEntity<?> enrollStudent(@PathVariable UUID courseId, @RequestBody EnrollStudentRequest request) {
        Course course = courseRepository.findById(courseId).orElse(null);
        User student = request.studentId() == null ? null : userRepository.findById(request.studentId()).orElse(null);
        if (course == null || student == null || student.getRole() != UserRole.STUDENT || !student.isActive())
            return ResponseEntity.badRequest().body(Map.of("message", "Khóa học hoặc tài khoản học viên không hợp lệ."));
        if (enrollmentRepository.existsByStudentIdAndCourseIdAndStatus(student.getId(), courseId, "ACTIVE"))
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", "Học viên đã được ghi danh vào khóa học này."));
        Enrollment enrollment = enrollmentRepository.findByStudentIdAndCourseId(student.getId(), courseId).orElse(null);
        if (enrollment == null) enrollmentRepository.save(new Enrollment(student, course));
        else { enrollment.reactivate(); enrollmentRepository.save(enrollment); }
        return ResponseEntity.status(HttpStatus.CREATED).build();
    }

    @GetMapping("/users")
    @Transactional(readOnly = true)
    public List<AdminUserResponse> listUsers() {
        return userRepository.findByRoleInOrderByCreatedAtDesc(MANAGED_ROLES).stream()
            .map(this::toUserResponse)
            .toList();
    }

    @PostMapping("/users")
    @Transactional
    public ResponseEntity<?> createUser(@Valid @RequestBody CreateAdminUserRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase();
        if (userRepository.findByEmail(normalizedEmail).isPresent()) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of("message", "Email này đã tồn tại trong hệ thống."));
        }

        List<User> links = resolveLinks(request.role(), request.linkedEmail(), request.linkedEmails());
        if (links == null) return invalidLinks();
        User user = new User();
        user.setFullName(request.fullName().trim());
        user.setEmail(normalizedEmail);
        user.setPhone(request.phone() != null && !request.phone().isBlank() ? request.phone().trim() : null);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setRole(request.role());
        user.setActive(request.active() == null || request.active());

        User saved = userRepository.save(user);

        replaceLinks(saved, links);
        return ResponseEntity.status(HttpStatus.CREATED).body(toUserResponse(saved));
    }

    @PutMapping("/users/{id}")
    @Transactional
    public ResponseEntity<?> updateUser(
        @PathVariable UUID id,
        @Valid @RequestBody UpdateAdminUserRequest request
    ) {
        User user = userRepository.findById(id).orElse(null);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy người dùng."));
        }

        // Only an explicit list may remove links. A legacy form knows at most one email.
        List<User> links = resolveLinks(user.getRole(), request.linkedEmail(), request.linkedEmails());
        if (links == null) return invalidLinks();
        if (request.linkedEmails() != null) {
            replaceLinks(user, links);
        } else if (!links.isEmpty()) {
            if (user.getRole() == UserRole.PARENT) user.getChildren().addAll(links);
            else links.forEach(parent -> parent.getChildren().add(user));
        }
        user.setFullName(request.fullName().trim());
        user.setPhone(blankToNull(request.phone()));
        if (request.active() != null) {
            user.setActive(request.active());
        }
        User saved = userRepository.save(user);
        return ResponseEntity.ok(toUserResponse(saved));
    }

    @PatchMapping("/users/{id}/status")
    @Transactional
    public ResponseEntity<?> toggleUserStatus(@PathVariable UUID id) {
        User user = userRepository.findById(id).orElse(null);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy người dùng."));
        }
        user.setActive(!user.isActive());
        User saved = userRepository.save(user);
        return ResponseEntity.ok(toUserResponse(saved));
    }

    @GetMapping("/courses")
    @Transactional(readOnly = true)
    public List<AdminCourseResponse> listCourses() {
        List<Course> courses = courseRepository.findAll();
        List<UUID> courseIds = courses.stream().map(Course::getId).toList();
        if (courseIds.isEmpty()) return List.of();
        Map<UUID, Long> slotCounts = scheduleSlotRepository.countByCourseIds(courseIds).stream().collect(java.util.stream.Collectors.toMap(com.educonnect.repository.CourseCountView::getCourseId, com.educonnect.repository.CourseCountView::getCount));
        Map<UUID, Long> lessonCounts = lessonRepository.countByCourseIds(courseIds).stream().collect(java.util.stream.Collectors.toMap(com.educonnect.repository.CourseCountView::getCourseId, com.educonnect.repository.CourseCountView::getCount));
        return courses.stream().map(course -> new AdminCourseResponse(
            course.getId(), course.getTitle(), course.getDescription(), course.getThumbnailUrl(), course.getLevelId(), course.getLevelName(), course.getTotalSessions(),
            course.getStartDate() != null ? course.getStartDate().toString() : null, course.getEndDate() != null ? course.getEndDate().toString() : null,
            course.getTeacher().getId(), course.getTeacher().getFullName(), slotCounts.getOrDefault(course.getId(), 0L), lessonCounts.getOrDefault(course.getId(), 0L)
        ))
            .toList();
    }

    @GetMapping("/courses/{id}")
    @Transactional(readOnly = true)
    public ResponseEntity<?> getCourseDetail(@PathVariable UUID id) {
        Course course = courseRepository.findById(id).orElse(null);
        if (course == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy khóa học."));
        }

        List<AdminScheduleSlotResponse> slots = scheduleSlotRepository
            .findByCourseIdOrderByCreatedAtAsc(id)
            .stream()
            .map(this::toScheduleResponse)
            .toList();

        List<AdminCourseDetailResponse.LessonItem> lessons = lessonRepository
            .findByCourseIdOrderByOrderIndexAsc(id)
            .stream()
            .map(lesson -> new AdminCourseDetailResponse.LessonItem(
                lesson.getId(),
                lesson.getUnitTitle(),
                lesson.getTitle(),
                lesson.getLectureUrl(),
                lesson.getAssignmentUrl(),
                lesson.getRecordUrl(),
                lesson.getOrderIndex(),
                lesson.getSlidesJson(),
                lesson.getExercisesJson()
            ))
            .toList();

        return ResponseEntity.ok(new AdminCourseDetailResponse(
            course.getId(),
            course.getTitle(),
            course.getDescription(),
            course.getLevelId(),
            course.getLevelName(),
            course.getTotalSessions(),
            course.getStartDate() != null ? course.getStartDate().toString() : null,
            course.getEndDate() != null ? course.getEndDate().toString() : null,
            course.getTeacher().getId(),
            course.getTeacher().getFullName(),
            course.getTeacher().getEmail(),
            slots,
            lessons
        ));
    }

    @PostMapping("/courses")
    @Transactional
    public ResponseEntity<?> createCourse(@Valid @RequestBody CreateCourseRequest request) {
        User teacher = userRepository.findById(request.teacherId()).orElse(null);
        if (teacher == null || teacher.getRole() != UserRole.TEACHER) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(Map.of("message", "Giáo viên phụ trách không hợp lệ."));
        }

        CourseLevel selectedLevel = null;
        if (request.levelId() != null) {
            selectedLevel = courseLevelRepository.findById(request.levelId()).orElse(null);
            if (selectedLevel == null) {
                return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "Level khóa học được chọn không tồn tại."));
            }
        }

        Course course = new Course();
        course.setTitle(request.title().trim());
        course.setDescription(
            request.description() != null && !request.description().isBlank()
                ? request.description().trim()
                : null
        );
        if (selectedLevel != null) {
            course.setLevelId(selectedLevel.getId());
            course.setLevelName(selectedLevel.getName());
        }
        course.setTotalSessions(request.totalSessions() != null && request.totalSessions() > 0 ? request.totalSessions() : 36);
        course.setStartDate(parseDateOrNull(request.startDate()));
        course.setEndDate(parseDateOrNull(request.endDate()));
        if (course.getStartDate() != null && course.getEndDate() != null && course.getEndDate().isBefore(course.getStartDate())) {
            throw new IllegalArgumentException("Ngày kết thúc học phải sau hoặc bằng ngày bắt đầu.");
        }
        course.setTeacher(teacher);
        Course savedCourse = courseRepository.save(course);

        if (request.slots() != null) {
            for (var slotInput : request.slots()) {
                LocalTime start = LocalTime.parse(slotInput.startTime());
                LocalTime end = LocalTime.parse(slotInput.endTime());
                if (!end.isAfter(start)) {
                    throw new IllegalArgumentException("Giờ kết thúc phải sau giờ bắt đầu.");
                }
                ScheduleSlot slot = new ScheduleSlot();
                slot.setCourse(savedCourse);
                slot.setTeacher(teacher);
                String canonicalDay = ScheduleDay.canonical(slotInput.dayOfWeek());
                if (canonicalDay == null) throw new IllegalArgumentException("Ngày trong tuần không hợp lệ.");
                slot.setDayOfWeek(canonicalDay);
                slot.setStartTime(start);
                slot.setEndTime(end);
                slot.setStatus(ScheduleStatus.AVAILABLE);
                scheduleSlotRepository.saveAndFlush(slot);
            }
        }

        int nextOrder = 1;
        if (selectedLevel != null) {
            List<LevelLesson> levelLessons = levelLessonRepository.findByLevelIdOrderByOrderIndexAsc(selectedLevel.getId());
            for (LevelLesson template : levelLessons) {
                Lesson cloned = new Lesson();
                cloned.setCourse(savedCourse);
                cloned.setUnitTitle(template.getUnitTitle());
                cloned.setTitle(template.getTitle());
                cloned.setOrderIndex(nextOrder++);
                cloned.setSlidesJson(template.getSlidesJson());
                cloned.setExercisesJson(template.getExercisesJson());
                lessonRepository.save(cloned);
            }
        }

        if (request.lesson() != null && request.lesson().unitTitle() != null && !request.lesson().unitTitle().isBlank()) {
            Lesson lesson = new Lesson();
            lesson.setCourse(savedCourse);
            lesson.setUnitTitle(request.lesson().unitTitle().trim());
            lesson.setTitle(
                request.lesson().title() != null && !request.lesson().title().isBlank()
                    ? request.lesson().title().trim()
                    : request.lesson().unitTitle().trim()
            );
            lesson.setLectureUrl(blankToNull(request.lesson().lectureUrl()));
            lesson.setAssignmentUrl(blankToNull(request.lesson().assignmentUrl()));
            lesson.setRecordUrl(blankToNull(request.lesson().recordUrl()));
            lesson.setOrderIndex(nextOrder);
            lessonRepository.save(lesson);
        }

        return ResponseEntity.status(HttpStatus.CREATED).body(toCourseResponse(savedCourse));
    }

    @PutMapping("/courses/{id}")
    @Transactional
    public ResponseEntity<?> updateCourse(
        @PathVariable UUID id,
        @Valid @RequestBody UpdateCourseRequest request
    ) {
        Course course = courseRepository.findById(id).orElse(null);
        if (course == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy khóa học."));
        }

        User teacher = userRepository.findById(request.teacherId()).orElse(null);
        if (teacher == null || teacher.getRole() != UserRole.TEACHER) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(Map.of("message", "Giáo viên phụ trách không hợp lệ."));
        }

        if (request.levelId() != null) {
            CourseLevel selectedLevel = courseLevelRepository.findById(request.levelId()).orElse(null);
            if (selectedLevel == null) {
                return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "Level khóa học được chọn không tồn tại."));
            }
            course.setLevelId(selectedLevel.getId());
            course.setLevelName(selectedLevel.getName());
        }

        boolean teacherChanged = !course.getTeacher().getId().equals(teacher.getId());
        boolean datesChanged = !java.util.Objects.equals(course.getStartDate(), parseDateOrNull(request.startDate()))
            || !java.util.Objects.equals(course.getEndDate(), parseDateOrNull(request.endDate()))
            || (request.totalSessions() != null && request.totalSessions() > 0 && course.getTotalSessions() != request.totalSessions());
        java.util.Set<UUID> changedSlots = new java.util.HashSet<>();
        course.setTitle(request.title().trim());
        course.setDescription(blankToNull(request.description()));
        if (request.totalSessions() != null && request.totalSessions() > 0) {
            course.setTotalSessions(request.totalSessions());
        }
        course.setStartDate(parseDateOrNull(request.startDate()));
        course.setEndDate(parseDateOrNull(request.endDate()));
        if (course.getStartDate() != null && course.getEndDate() != null && course.getEndDate().isBefore(course.getStartDate())) {
            throw new IllegalArgumentException("Ngày kết thúc học phải sau hoặc bằng ngày bắt đầu.");
        }
        course.setTeacher(teacher);
        Course saved = courseRepository.save(course);

        List<ScheduleSlot> existingSlots = scheduleSlotRepository.findForCourseUpdate(id);

        if (request.slots() != null) {
            Map<UUID, ScheduleSlot> existingById = new java.util.HashMap<>();
            for (ScheduleSlot existing : existingSlots) {
                existingById.put(existing.getId(), existing);
            }

            java.util.Set<UUID> keptIds = new java.util.HashSet<>();
            for (var slotInput : request.slots()) {
                if (slotInput.id() != null) {
                    keptIds.add(slotInput.id());
                }
            }

            for (ScheduleSlot existing : existingSlots) {
                if (!keptIds.contains(existing.getId())) {
                    if (existing.getStatus() != ScheduleStatus.AVAILABLE && existing.getStatus() != ScheduleStatus.CANCELLED) {
                        throw new IllegalArgumentException("Không thể xóa khung giờ đã có học viên đặt hoặc đã hoàn thành.");
                    }
                    if (bookingHistoryRepository.existsByScheduleSlotId(existing.getId()) || classSessionRepository.existsByScheduleSlotId(existing.getId())) {
                        scheduleService.recordCancellation(existing, existing.getStudent());
                        existing.setStudent(null);
                        existing.setStatus(ScheduleStatus.CANCELLED);
                        scheduleSlotRepository.save(existing);
                    } else scheduleSlotRepository.delete(existing);
                }
            }
            scheduleSlotRepository.flush();

            for (var slotInput : request.slots()) {
                LocalTime start = LocalTime.parse(slotInput.startTime());
                LocalTime end = LocalTime.parse(slotInput.endTime());
                if (!end.isAfter(start)) {
                    throw new IllegalArgumentException("Giờ kết thúc phải sau giờ bắt đầu.");
                }
                ScheduleSlot slot = slotInput.id() != null ? existingById.get(slotInput.id()) : null;
                if (slot == null) {
                    slot = new ScheduleSlot();
                    slot.setCourse(saved);
                    slot.setStatus(ScheduleStatus.AVAILABLE);
                }
                slot.setTeacher(teacher);
                String canonicalDay = ScheduleDay.canonical(slotInput.dayOfWeek());
                if (canonicalDay == null) throw new IllegalArgumentException("Ngày trong tuần không hợp lệ.");
                if (slot.getId() != null && (!canonicalDay.equals(ScheduleDay.canonical(slot.getDayOfWeek()))
                    || !start.equals(slot.getStartTime()) || !end.equals(slot.getEndTime()))) {
                    changedSlots.add(slot.getId());
                }
                slot.setDayOfWeek(canonicalDay);
                slot.setStartTime(start);
                slot.setEndTime(end);
                scheduleSlotRepository.saveAndFlush(slot);
            }
        } else if (teacherChanged) {
            for (ScheduleSlot slot : existingSlots) {
                slot.setTeacher(teacher);
                scheduleSlotRepository.saveAndFlush(slot);
            }
        }

        if (teacherChanged || datesChanged || !changedSlots.isEmpty()) {
            scheduleService.schedulesUpdated(existingSlots, teacherChanged, datesChanged, changedSlots);
        }
        return ResponseEntity.ok(toCourseResponse(saved));
    }

    @DeleteMapping("/courses/{id}")
    @Transactional
    public ResponseEntity<?> deleteCourse(@PathVariable UUID id) {
        Course course = courseRepository.findById(id).orElse(null);
        if (course == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy khóa học."));
        }
        if (classSessionRepository.existsByCourseId(id) || scheduleSlotRepository.findByCourseIdOrderByCreatedAtAsc(id).stream()
            .anyMatch(s -> s.getStudent() != null || bookingHistoryRepository.existsByScheduleSlotId(s.getId()))) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", "Khóa học có lịch sử buổi học/đặt lịch nên không thể xóa. Hãy lưu trữ khóa học."));
        }
        scheduleSlotRepository.deleteAll(scheduleSlotRepository.findByCourseIdOrderByCreatedAtAsc(id));
        lessonRepository.deleteAll(lessonRepository.findByCourseIdOrderByOrderIndexAsc(id));
        courseRepository.delete(course);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/schedules")
    @Transactional(readOnly = true)
    public List<AdminScheduleSlotResponse> listSchedules() {
        return scheduleSlotRepository.findAllByOrderByCreatedAtDesc().stream()
            .map(this::toScheduleResponse)
            .toList();
    }

    @PostMapping("/schedules")
    @Transactional
    public ResponseEntity<?> createScheduleSlot(@Valid @RequestBody CreateScheduleSlotRequest request) {
        Course course = courseRepository.findById(request.courseId()).orElse(null);
        if (course == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy khóa học."));
        }

        LocalTime start = LocalTime.parse(request.startTime());
        LocalTime end = LocalTime.parse(request.endTime());
        if (!end.isAfter(start)) {
            throw new IllegalArgumentException("Giờ kết thúc phải sau giờ bắt đầu.");
        }

        ScheduleSlot slot = new ScheduleSlot();
        slot.setCourse(course);
        slot.setTeacher(course.getTeacher());
        String canonicalDay = ScheduleDay.canonical(request.dayOfWeek());
        if (canonicalDay == null) return ResponseEntity.badRequest().body(Map.of("message", "Ngày trong tuần không hợp lệ."));
        slot.setDayOfWeek(canonicalDay);
        slot.setStartTime(start);
        slot.setEndTime(end);
        slot.setNote(blankToNull(request.note()));
        if (request.studentId() != null) {
            User student = userRepository.findById(request.studentId()).orElse(null);
            if (student == null || student.getRole() != UserRole.STUDENT || !student.isActive()) {
                return ResponseEntity.badRequest()
                    .body(Map.of("message", "Học viên được chọn không hợp lệ."));
            }
            slot.setStudent(student);
            slot.setStatus(ScheduleStatus.BOOKED);
            slot.setApprovalStatus("APPROVED");
        } else {
            slot.setStatus(ScheduleStatus.AVAILABLE);
            slot.setApprovalStatus(null);
        }

        ScheduleSlot saved;
        try {
            saved = scheduleSlotRepository.saveAndFlush(slot);
        } catch (DataIntegrityViolationException ex) {
            throw new IllegalArgumentException(
                "Giáo viên đã có lịch trùng vào " + request.dayOfWeek() + " lúc " + request.startTime()
            );
        }
        if (saved.getStudent() != null) scheduleService.recordBooking(saved, saved.getStudent(), true);
        return ResponseEntity.status(HttpStatus.CREATED).body(toScheduleResponse(saved));
    }

    @PatchMapping("/schedules/{id}/assign")
    @Transactional
    public ResponseEntity<?> assignStudentToSlot(
        @PathVariable UUID id,
        @RequestBody(required = false) Map<String, String> body
    ) {
        ScheduleSlot slot = scheduleSlotRepository.findByIdForUpdate(id).orElse(null);
        if (slot == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy khung giờ."));
        }
        if (slot.getStatus() == ScheduleStatus.COMPLETED || slot.getStatus() == ScheduleStatus.CANCELLED) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", "Không thể gán học viên cho khung giờ đã hoàn thành hoặc đã hủy."));
        }

        String studentIdRaw = body != null ? body.get("studentId") : null;
        if (studentIdRaw == null || studentIdRaw.isBlank()) {
            if (slot.getStudent() != null) {
                scheduleService.recordCancellation(slot, slot.getStudent());
            }
            slot.setStudent(null);
            slot.setStatus(ScheduleStatus.AVAILABLE);
            slot.setApprovalStatus(null);
        } else {
            UUID studentId = UUID.fromString(studentIdRaw.trim());
            User student = userRepository.findById(studentId).orElse(null);
            if (student == null || student.getRole() != UserRole.STUDENT || !student.isActive()) {
                return ResponseEntity.badRequest()
                    .body(Map.of("message", "Học viên không hợp lệ."));
            }
            if (slot.getStudent() != null && !slot.getStudent().getId().equals(student.getId())) {
                scheduleService.recordCancellation(slot, slot.getStudent());
            }
            boolean newlyAssigned = slot.getStudent() == null || !slot.getStudent().getId().equals(student.getId())
                || "PENDING".equals(slot.getApprovalStatus());
            slot.setStudent(student);
            slot.setStatus(ScheduleStatus.BOOKED);
            slot.setApprovalStatus("APPROVED");
            if (newlyAssigned) scheduleService.recordBooking(slot, student, true);
        }
        return ResponseEntity.ok(toScheduleResponse(scheduleSlotRepository.save(slot)));
    }

    @PatchMapping("/schedules/{id}/approve")
    @Transactional
    public ResponseEntity<?> approveScheduleBooking(@PathVariable UUID id) {
        ScheduleSlot slot = scheduleSlotRepository.findByIdForUpdate(id).orElse(null);
        if (slot == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy khung giờ."));
        }
        if (slot.getStatus() != ScheduleStatus.BOOKED || slot.getStudent() == null) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", "Chỉ có thể duyệt khung giờ đang chờ học viên đăng ký."));
        }
        boolean wasPending = "PENDING".equals(slot.getApprovalStatus());
        slot.setApprovalStatus("APPROVED");
        if (wasPending) scheduleService.recordBooking(slot, slot.getStudent(), true);
        return ResponseEntity.ok(toScheduleResponse(scheduleSlotRepository.save(slot)));
    }

    @PatchMapping("/schedules/{id}/reject")
    @Transactional
    public ResponseEntity<?> rejectScheduleBooking(@PathVariable UUID id) {
        ScheduleSlot slot = scheduleSlotRepository.findByIdForUpdate(id).orElse(null);
        if (slot == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy khung giờ."));
        }
        if (slot.getStatus() != ScheduleStatus.BOOKED) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", "Chỉ có thể từ chối khung giờ đang chờ duyệt."));
        }
        scheduleService.recordCancellation(slot, slot.getStudent());
        slot.setStudent(null);
        slot.setStatus(ScheduleStatus.AVAILABLE);
        slot.setApprovalStatus(null);
        slot.setPaymentRef(null);
        slot.setPaymentAmount(null);
        return ResponseEntity.ok(toScheduleResponse(scheduleSlotRepository.save(slot)));
    }

    @PatchMapping("/schedules/{id}/complete")
    @Transactional
    public ResponseEntity<?> completeScheduleSlot(@PathVariable UUID id) {
        ScheduleSlot slot = scheduleSlotRepository.findByIdForUpdate(id).orElse(null);
        if (slot == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy khung giờ."));
        }
        if (slot.getStatus() != ScheduleStatus.BOOKED || slot.getStudent() == null) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", "Chỉ có thể đánh dấu Pass cho lịch học đã được học viên đăng ký."));
        }
        slot.setStatus(ScheduleStatus.COMPLETED);
        slot.setApprovalStatus("APPROVED");
        return ResponseEntity.ok(toScheduleResponse(scheduleSlotRepository.save(slot)));
    }

    @PostMapping("/schedules/{id}/remind")
    @Transactional
    public ResponseEntity<?> sendManualReminder(@PathVariable UUID id) {
        ScheduleSlot slot = scheduleSlotRepository.findByIdForUpdate(id).orElse(null);
        if (slot == null || slot.getStudent() == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy lịch học có học viên để gửi nhắc nhở."));
        }
        if (!reminders.remindManually(slot)) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message",
                "Khung giờ này không có buổi học sắp diễn ra hôm nay hoặc buổi học đã được nhắc."));
        }
        return ResponseEntity.ok(toScheduleResponse(slot));
    }

    @PatchMapping("/schedules/{id}/cancel")
    @Transactional
    public ResponseEntity<?> cancelScheduleSlot(@PathVariable UUID id) {
        ScheduleSlot slot = scheduleSlotRepository.findByIdForUpdate(id).orElse(null);
        if (slot == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy khung giờ."));
        }
        if (slot.getStatus() == ScheduleStatus.COMPLETED) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", "Không thể hủy buổi học đã hoàn thành."));
        }
        if (slot.getStudent() != null) {
            scheduleService.recordCancellation(slot, slot.getStudent());
        }
        slot.setStudent(null);
        slot.setStatus(ScheduleStatus.CANCELLED);
        return ResponseEntity.ok(toScheduleResponse(scheduleSlotRepository.save(slot)));
    }

    @DeleteMapping("/schedules/{id}")
    @Transactional
    public ResponseEntity<?> deleteScheduleSlot(@PathVariable UUID id) {
        ScheduleSlot slot = scheduleSlotRepository.findById(id).orElse(null);
        if (slot == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy khung giờ."));
        }
        if (slot.getStatus() == ScheduleStatus.BOOKED || slot.getStatus() == ScheduleStatus.COMPLETED) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", "Chỉ có thể xóa khung giờ đang trống hoặc đã hủy."));
        }
        if (bookingHistoryRepository.existsByScheduleSlotId(id) || classSessionRepository.existsByScheduleSlotId(id))
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", "Khung giờ có lịch sử nên không thể xóa; hãy giữ ở trạng thái đã hủy."));
        scheduleSlotRepository.delete(slot);
        return ResponseEntity.noContent().build();
    }

    private ResponseEntity<?> invalidLinks() {
        return ResponseEntity.badRequest().body(Map.of("message",
            "Không tìm thấy tài khoản liên kết hoặc vai trò không phù hợp. Vui lòng kiểm tra lại email."));
    }

    private List<User> resolveLinks(UserRole role, String email, List<String> emails) {
        if (emails == null) emails = email == null || email.isBlank() ? List.of() : List.of(email);
        if (emails.isEmpty()) return List.of();
        if (role != UserRole.PARENT && role != UserRole.STUDENT) return null;
        UserRole target = role == UserRole.PARENT ? UserRole.STUDENT : UserRole.PARENT;
        List<User> linked = new java.util.ArrayList<>();
        for (String address : emails.stream().map(e -> e.trim().toLowerCase(java.util.Locale.ROOT)).distinct().toList()) {
            if (address.isBlank()) continue;
            User account = userRepository.findByEmail(address).orElse(null);
            if (account == null) {
                User autoAccount = new User();
                String prefix = address.contains("@") ? address.substring(0, address.indexOf('@')) : address;
                autoAccount.setFullName((target == UserRole.PARENT ? "Phụ huynh " : "Học viên ") + prefix);
                autoAccount.setEmail(address);
                autoAccount.setPasswordHash(passwordEncoder.encode(UUID.randomUUID().toString()));
                autoAccount.setRole(target);
                autoAccount.setActive(true);
                account = userRepository.save(autoAccount);
            }
            if (account.getRole() != target) return null;
            linked.add(account);
        }
        return linked;
    }

    private void replaceLinks(User user, List<User> linked) {
        if (user.getRole() == UserRole.PARENT) {
            user.getChildren().retainAll(linked);
            user.getChildren().addAll(linked);
        } else if (user.getRole() == UserRole.STUDENT) {
            for (User parent : userRepository.findByChildrenId(user.getId())) {
                if (!linked.contains(parent)) parent.getChildren().remove(user);
            }
            linked.forEach(parent -> parent.getChildren().add(user));
        }
    }

    private AdminUserResponse toUserResponse(User user) {
        List<User> linkedUsers = switch (user.getRole()) {
            case PARENT -> List.copyOf(user.getChildren());
            case STUDENT -> userRepository.findByChildrenId(user.getId());
            default -> List.of();
        };
        return new AdminUserResponse(
            user.getId(),
            user.getFullName(),
            user.getEmail(),
            user.getPhone(),
            user.getRole(),
            user.isActive(),
            linkedUsers.stream().map(User::getFullName).toList(),
            linkedUsers.stream().map(User::getEmail).toList(),
            user.getVerifiedTelegramChatId() != null
        );
    }

    private AdminCourseResponse toCourseResponse(Course course) {
        return new AdminCourseResponse(
            course.getId(),
            course.getTitle(),
            course.getDescription(),
            course.getThumbnailUrl(),
            course.getLevelId(),
            course.getLevelName(),
            course.getTotalSessions(),
            course.getStartDate() != null ? course.getStartDate().toString() : null,
            course.getEndDate() != null ? course.getEndDate().toString() : null,
            course.getTeacher().getId(),
            course.getTeacher().getFullName(),
            scheduleSlotRepository.countByCourseId(course.getId()),
            lessonRepository.countByCourseId(course.getId())
        );
    }

    private AdminScheduleSlotResponse toScheduleResponse(ScheduleSlot slot) {
        return new AdminScheduleSlotResponse(
            slot.getId(),
            slot.getCourse().getId(),
            slot.getCourse().getTitle(),
            slot.getTeacher().getId(),
            slot.getTeacher().getFullName(),
            slot.getStudent() != null ? slot.getStudent().getId() : null,
            slot.getStudent() != null ? slot.getStudent().getFullName() : null,
            slot.getDayOfWeek(),
            slot.getStartTime().toString().substring(0, 5),
            slot.getEndTime().toString().substring(0, 5),
            slot.getNote(),
            slot.getStatus(),
            slot.getApprovalStatus(),
            slot.getPaymentRef(),
            slot.getPaymentAmount(),
            slot.getCourse().getClassCode(),
            slot.isLeaveRequested(),
            slot.getLeaveReason(),
            slot.isReminded15m() && slot.getLastRemindedDate() != null
                && !slot.getLastRemindedDate().isBefore(LocalDate.now(ClassReminderService.VN_ZONE))
        );
    }

    @GetMapping("/orders")
    public List<CourseOrder> listCourseOrders() {
        return courseOrderRepository.findAllByOrderByCreatedAtDesc();
    }

    @PostMapping("/orders/{orderId}/approve")
    @Transactional
    public ResponseEntity<CourseOrder> approveCourseOrder(@PathVariable UUID orderId) {
        CourseOrder order = courseOrderRepository.findById(orderId).orElse(null);
        if (order == null) {
            return ResponseEntity.notFound().build();
        }
        if ("APPROVED".equals(order.getStatus())) {
            String existingEmail = order.getEmail().trim().toLowerCase();
            User existingStudent = userRepository.findByEmail(existingEmail).orElse(null);
            if (existingStudent != null) {
                enrollAndBookCourseForOrder(existingStudent, order);
            }
            return ResponseEntity.ok(order);
        }

        String email = order.getEmail().trim().toLowerCase();
        User student = userRepository.findByEmail(email).orElse(null);
        String displayPassword;
        if (student == null) {
            String tempPassword = "Edu@" + (100000 + new SecureRandom().nextInt(900000));
            student = new User();
            student.setFullName(order.getFullName());
            student.setEmail(email);
            student.setPhone(order.getPhone());
            student.setRole(UserRole.STUDENT);
            student.setActive(true);
            student.setPasswordHash(passwordEncoder.encode(tempPassword));
            student = userRepository.save(student);
            displayPassword = tempPassword;
        } else {
            student.setActive(true);
            student = userRepository.save(student);
            displayPassword = "(Đã có tài khoản - dùng mật khẩu cũ)";
        }

        enrollAndBookCourseForOrder(student, order);

        order.setStatus("APPROVED");
        order.setApprovedAt(OffsetDateTime.now());
        order.setProvisionedEmail(student.getEmail());
        order.setProvisionedPassword(displayPassword);
        CourseOrder savedOrder = courseOrderRepository.save(order);

        String emailErr = emailService.sendEmailWithError(
            student.getEmail(),
            "[EduConnect] Tài khoản học viên của bạn đã được cấp!",
            "Chào " + student.getFullName() + ",\n\n"
                + "Quản trị viên EduConnect đã duyệt đơn mua khóa học \"" + order.getCourseTitle() + "\" và kích hoạt tài khoản học viên cho bạn.\n\n"
                + "Thông tin đăng nhập:\n"
                + "- Link đăng nhập: http://localhost:5173/login\n"
                + "- Email: " + student.getEmail() + "\n"
                + "- Mật khẩu: " + displayPassword + "\n\n"
                + "Chúc bạn có những giờ học hiệu quả cùng EduConnect!"
        );
        if (emailErr != null) {
            org.slf4j.LoggerFactory.getLogger(AdminController.class)
                .warn("Approve order {} succeeded but email failed: {}", orderId, emailErr);
        }

        return ResponseEntity.ok(savedOrder);
    }

    @PostMapping("/orders/{orderId}/resend-email")
    public ResponseEntity<Map<String, Object>> resendOrderEmail(@PathVariable UUID orderId) {
        CourseOrder order = courseOrderRepository.findById(orderId).orElse(null);
        if (order == null) {
            return ResponseEntity.notFound().build();
        }
        String to = order.getProvisionedEmail() != null ? order.getProvisionedEmail() : order.getEmail();
        String pass = order.getProvisionedPassword() != null ? order.getProvisionedPassword() : "(Dùng mật khẩu đã tạo)";
        String emailErr = emailService.sendEmailWithError(
            to,
            "[EduConnect] Tài khoản học viên của bạn đã được cấp!",
            "Chào " + order.getFullName() + ",\n\n"
                + "Thông tin đăng nhập khóa học \"" + order.getCourseTitle() + "\":\n"
                + "- Link đăng nhập: http://localhost:5173/login\n"
                + "- Email: " + to + "\n"
                + "- Mật khẩu: " + pass + "\n\n"
                + "Chúc bạn có những giờ học hiệu quả cùng EduConnect!"
        );
        return ResponseEntity.ok(Map.of(
            "sent", emailErr == null,
            "message", emailErr == null
                ? "Đã gửi lại email thông tin tài khoản tới " + to + "!"
                : "Gửi email thất bại: " + emailErr
        ));
    }

    @PostMapping("/orders/{orderId}/reject")
    @Transactional
    public ResponseEntity<CourseOrder> rejectCourseOrder(@PathVariable UUID orderId) {
        CourseOrder order = courseOrderRepository.findById(orderId).orElse(null);
        if (order == null) {
            return ResponseEntity.notFound().build();
        }
        order.setStatus("REJECTED");
        return ResponseEntity.ok(courseOrderRepository.save(order));
    }

    private void enrollAndBookCourseForOrder(User student, CourseOrder order) {
        Course course = order.getCourseId() != null
            ? courseRepository.findById(order.getCourseId()).orElse(null)
            : null;
        if (course == null && order.getCourseTitle() != null && !order.getCourseTitle().isBlank()) {
            String normalizedTitle = order.getCourseTitle().trim();
            course = courseRepository.findAll().stream()
                .filter(c -> c.getTitle() != null && c.getTitle().trim().equalsIgnoreCase(normalizedTitle))
                .findFirst()
                .orElse(null);
        }
        if (course == null) {
            return;
        }
        final Course finalCourse = course;
        enrollmentRepository.findByStudentIdAndCourseId(student.getId(), finalCourse.getId())
            .ifPresentOrElse(
                existing -> {
                    existing.reactivate();
                    enrollmentRepository.save(existing);
                },
                () -> enrollmentRepository.save(new Enrollment(student, finalCourse))
            );
        List<ScheduleSlot> courseSlots = scheduleSlotRepository.findForCourseUpdate(finalCourse.getId());
        boolean alreadyHasCourseSlots = courseSlots.stream()
            .anyMatch(s -> s.getStudent() != null && s.getStudent().getId().equals(student.getId()));
        if (!alreadyHasCourseSlots) {
            for (ScheduleSlot slot : courseSlots) {
                if (slot.getStatus() == ScheduleStatus.AVAILABLE) {
                    slot.setStudent(student);
                    slot.setStatus(ScheduleStatus.BOOKED);
                    slot.setApprovalStatus("APPROVED");
                    slot.setPaymentRef(order.getPaymentRef());
                    slot.setPaymentAmount(order.getAmount());
                    scheduleSlotRepository.save(slot);
                }
            }
        }
        scheduleService.recordOrderBookings(courseSlots, student, !alreadyHasCourseSlots);
    }

    private String blankToNull(String value) {
        return value != null && !value.isBlank() ? value.trim() : null;
    }

    private LocalDate parseDateOrNull(String value) {
        if (value == null || value.isBlank()) return null;
        return LocalDate.parse(value.trim());
    }
}
