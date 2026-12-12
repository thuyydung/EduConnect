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
import com.educonnect.repository.CourseRepository;
import com.educonnect.repository.LessonRepository;
import com.educonnect.repository.LevelLessonRepository;
import com.educonnect.repository.NotificationRepository;
import com.educonnect.repository.ScheduleSlotRepository;
import com.educonnect.repository.UserRepository;
import com.educonnect.service.TelegramNotificationService;
import jakarta.validation.Valid;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalTime;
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
    private final NotificationRepository notificationRepository;
    private final TelegramNotificationService telegramNotificationService;
    private final PasswordEncoder passwordEncoder;

    public AdminController(
        UserRepository userRepository,
        CourseRepository courseRepository,
        ScheduleSlotRepository scheduleSlotRepository,
        LessonRepository lessonRepository,
        CourseLevelRepository courseLevelRepository,
        LevelLessonRepository levelLessonRepository,
        NotificationRepository notificationRepository,
        TelegramNotificationService telegramNotificationService,
        PasswordEncoder passwordEncoder
    ) {
        this.userRepository = userRepository;
        this.courseRepository = courseRepository;
        this.scheduleSlotRepository = scheduleSlotRepository;
        this.lessonRepository = lessonRepository;
        this.courseLevelRepository = courseLevelRepository;
        this.levelLessonRepository = levelLessonRepository;
        this.notificationRepository = notificationRepository;
        this.telegramNotificationService = telegramNotificationService;
        this.passwordEncoder = passwordEncoder;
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

        User user = new User();
        user.setFullName(request.fullName().trim());
        user.setEmail(normalizedEmail);
        user.setPhone(request.phone() != null && !request.phone().isBlank() ? request.phone().trim() : null);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setRole(request.role());
        user.setActive(request.active() == null || request.active());

        User saved = userRepository.save(user);

        if (request.linkedEmail() != null && !request.linkedEmail().isBlank()) {
            String linkedEmail = request.linkedEmail().trim().toLowerCase();
            User linkedUser = userRepository.findByEmail(linkedEmail).orElse(null);
            if (linkedUser == null) {
                return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "Không tìm thấy tài khoản liên kết với email: " + linkedEmail));
            }
            if (saved.getRole() == UserRole.PARENT && linkedUser.getRole() == UserRole.STUDENT) {
                saved.getChildren().add(linkedUser);
                userRepository.save(saved);
            } else if (saved.getRole() == UserRole.STUDENT && linkedUser.getRole() == UserRole.PARENT) {
                linkedUser.getChildren().add(saved);
                userRepository.save(linkedUser);
            }
        }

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

        user.setFullName(request.fullName().trim());
        user.setPhone(blankToNull(request.phone()));
        if (request.active() != null) {
            user.setActive(request.active());
        }
        if (request.telegramChatId() != null) {
            user.setTelegramChatId(blankToNull(request.telegramChatId()));
        }

        if (user.getRole() == UserRole.PARENT || user.getRole() == UserRole.STUDENT) {
            String targetLinkedEmail = blankToNull(request.linkedEmail());
            User linkedUser = null;
            if (targetLinkedEmail != null) {
                String normalized = targetLinkedEmail.toLowerCase();
                linkedUser = userRepository.findByEmail(normalized).orElse(null);
                if (linkedUser == null) {
                    return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                        .body(Map.of("message", "Không tìm thấy tài khoản liên kết với email: " + normalized));
                }
                if (user.getRole() == UserRole.PARENT && linkedUser.getRole() != UserRole.STUDENT) {
                    return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                        .body(Map.of("message", "Tài khoản liên kết với Phụ huynh phải là Học viên."));
                }
                if (user.getRole() == UserRole.STUDENT && linkedUser.getRole() != UserRole.PARENT) {
                    return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                        .body(Map.of("message", "Tài khoản liên kết với Học viên phải là Phụ huynh."));
                }
            }

            if (user.getRole() == UserRole.PARENT) {
                user.getChildren().clear();
                if (linkedUser != null) {
                    user.getChildren().add(linkedUser);
                }
            } else {
                for (User existingParent : userRepository.findByChildrenId(user.getId())) {
                    existingParent.getChildren().remove(user);
                    userRepository.save(existingParent);
                }
                if (linkedUser != null) {
                    linkedUser.getChildren().add(user);
                    userRepository.save(linkedUser);
                }
            }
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
        return courseRepository.findAll().stream()
            .map(this::toCourseResponse)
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
                slot.setDayOfWeek(slotInput.dayOfWeek().trim());
                slot.setStartTime(start);
                slot.setEndTime(end);
                slot.setStatus(ScheduleStatus.AVAILABLE);
                try {
                    scheduleSlotRepository.saveAndFlush(slot);
                } catch (DataIntegrityViolationException ex) {
                    throw new IllegalArgumentException(
                        "Giáo viên đã có lịch trùng vào " + slotInput.dayOfWeek() + " lúc " + slotInput.startTime()
                    );
                }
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

        List<ScheduleSlot> existingSlots = scheduleSlotRepository.findByCourseIdOrderByCreatedAtAsc(id);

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
                    scheduleSlotRepository.delete(existing);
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
                slot.setDayOfWeek(slotInput.dayOfWeek().trim());
                slot.setStartTime(start);
                slot.setEndTime(end);
                try {
                    scheduleSlotRepository.saveAndFlush(slot);
                } catch (DataIntegrityViolationException ex) {
                    throw new IllegalArgumentException(
                        "Giáo viên đã có lịch trùng vào " + slotInput.dayOfWeek() + " lúc " + slotInput.startTime()
                    );
                }
            }
        } else if (teacherChanged) {
            for (ScheduleSlot slot : existingSlots) {
                slot.setTeacher(teacher);
                try {
                    scheduleSlotRepository.saveAndFlush(slot);
                } catch (DataIntegrityViolationException ex) {
                    throw new IllegalArgumentException(
                        "Giáo viên mới đã có lịch trùng vào " + slot.getDayOfWeek() + " lúc " + slot.getStartTime()
                    );
                }
            }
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
        slot.setDayOfWeek(request.dayOfWeek().trim());
        slot.setStartTime(start);
        slot.setEndTime(end);
        slot.setNote(blankToNull(request.note()));
        if (request.studentId() != null) {
            User student = userRepository.findById(request.studentId()).orElse(null);
            if (student == null || student.getRole() != UserRole.STUDENT) {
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

        try {
            ScheduleSlot saved = scheduleSlotRepository.saveAndFlush(slot);
            return ResponseEntity.status(HttpStatus.CREATED).body(toScheduleResponse(saved));
        } catch (DataIntegrityViolationException ex) {
            throw new IllegalArgumentException(
                "Giáo viên đã có lịch trùng vào " + request.dayOfWeek() + " lúc " + request.startTime()
            );
        }
    }

    @PatchMapping("/schedules/{id}/assign")
    @Transactional
    public ResponseEntity<?> assignStudentToSlot(
        @PathVariable UUID id,
        @RequestBody(required = false) Map<String, String> body
    ) {
        ScheduleSlot slot = scheduleSlotRepository.findById(id).orElse(null);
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
            slot.setStudent(null);
            slot.setStatus(ScheduleStatus.AVAILABLE);
            slot.setApprovalStatus(null);
        } else {
            UUID studentId = UUID.fromString(studentIdRaw.trim());
            User student = userRepository.findById(studentId).orElse(null);
            if (student == null || student.getRole() != UserRole.STUDENT) {
                return ResponseEntity.badRequest()
                    .body(Map.of("message", "Học viên không hợp lệ."));
            }
            slot.setStudent(student);
            slot.setStatus(ScheduleStatus.BOOKED);
            slot.setApprovalStatus("APPROVED");
        }
        return ResponseEntity.ok(toScheduleResponse(scheduleSlotRepository.save(slot)));
    }

    @PatchMapping("/schedules/{id}/approve")
    @Transactional
    public ResponseEntity<?> approveScheduleBooking(@PathVariable UUID id) {
        ScheduleSlot slot = scheduleSlotRepository.findById(id).orElse(null);
        if (slot == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy khung giờ."));
        }
        if (slot.getStatus() != ScheduleStatus.BOOKED || slot.getStudent() == null) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", "Chỉ có thể duyệt khung giờ đang chờ học viên đăng ký."));
        }
        slot.setApprovalStatus("APPROVED");
        return ResponseEntity.ok(toScheduleResponse(scheduleSlotRepository.save(slot)));
    }

    @PatchMapping("/schedules/{id}/reject")
    @Transactional
    public ResponseEntity<?> rejectScheduleBooking(@PathVariable UUID id) {
        ScheduleSlot slot = scheduleSlotRepository.findById(id).orElse(null);
        if (slot == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy khung giờ."));
        }
        if (slot.getStatus() != ScheduleStatus.BOOKED) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", "Chỉ có thể từ chối khung giờ đang chờ duyệt."));
        }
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
        ScheduleSlot slot = scheduleSlotRepository.findById(id).orElse(null);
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
        ScheduleSlot slot = scheduleSlotRepository.findById(id).orElse(null);
        if (slot == null || slot.getStudent() == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy lịch học có học viên để gửi nhắc nhở."));
        }
        Notification notification = new Notification();
        notification.setUser(slot.getStudent());
        notification.setType(NotificationType.CLASS_REMINDER_15M);
        notification.setTitle("Nhắc lịch học sắp tới (15 phút)");
        notification.setMessage(
            "Lớp [" + slot.getCourse().getClassCode() + "] "
                + slot.getCourse().getTitle()
                + " với GV " + slot.getTeacher().getFullName()
                + " (" + slot.getDayOfWeek() + ", " + slot.getStartTime().toString().substring(0, 5)
                + " - " + slot.getEndTime().toString().substring(0, 5) + ") sắp bắt đầu."
        );
        notificationRepository.save(notification);
        String tgText = "<b>[EduConnect] Nhắc lịch học (15 phút)</b>\n"
            + "Lớp: <b>" + slot.getCourse().getClassCode() + "</b> - " + slot.getCourse().getTitle() + "\n"
            + "Giáo viên: " + slot.getTeacher().getFullName() + "\n"
            + "Thời gian: " + slot.getDayOfWeek() + ", " + slot.getStartTime().toString().substring(0, 5)
            + " - " + slot.getEndTime().toString().substring(0, 5);
        telegramNotificationService.sendMessage(slot.getStudent().getTelegramChatId(), tgText);
        slot.setReminded15m(true);
        return ResponseEntity.ok(toScheduleResponse(scheduleSlotRepository.save(slot)));
    }

    @PatchMapping("/schedules/{id}/cancel")
    @Transactional
    public ResponseEntity<?> cancelScheduleSlot(@PathVariable UUID id) {
        ScheduleSlot slot = scheduleSlotRepository.findById(id).orElse(null);
        if (slot == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy khung giờ."));
        }
        if (slot.getStatus() == ScheduleStatus.COMPLETED) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", "Không thể hủy buổi học đã hoàn thành."));
        }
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
        scheduleSlotRepository.delete(slot);
        return ResponseEntity.noContent().build();
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> handleIllegalArgument(IllegalArgumentException ex) {
        return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, String>> handleUnexpected(Exception ex) {
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
            .body(Map.of("message", ex.getClass().getSimpleName() + ": " + (ex.getMessage() != null ? ex.getMessage() : "Lỗi hệ thống")));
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
            user.getTelegramChatId()
        );
    }

    private AdminCourseResponse toCourseResponse(Course course) {
        return new AdminCourseResponse(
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
            slot.isReminded15m()
        );
    }

    private String blankToNull(String value) {
        return value != null && !value.isBlank() ? value.trim() : null;
    }

    private LocalDate parseDateOrNull(String value) {
        if (value == null || value.isBlank()) return null;
        return LocalDate.parse(value.trim());
    }
}
