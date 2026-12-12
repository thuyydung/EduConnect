package com.educonnect.controller;

import com.educonnect.dto.course.StudentCourseResponse;
import com.educonnect.dto.schedule.ScheduleSlotDto;
import com.educonnect.entity.Course;
import com.educonnect.entity.Lesson;
import com.educonnect.entity.Notification;
import com.educonnect.entity.ScheduleSlot;
import com.educonnect.entity.ScheduleStatus;
import com.educonnect.entity.User;
import com.educonnect.repository.CourseRepository;
import com.educonnect.repository.LessonRepository;
import com.educonnect.repository.NotificationRepository;
import com.educonnect.repository.ScheduleSlotRepository;
import com.educonnect.repository.UserRepository;
import com.educonnect.security.JwtService.JwtClaims;
import com.educonnect.service.TelegramNotificationService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/student")
@PreAuthorize("hasRole('STUDENT')")
public class StudentController {

    private final ScheduleSlotRepository scheduleSlotRepository;
    private final UserRepository userRepository;
    private final CourseRepository courseRepository;
    private final LessonRepository lessonRepository;
    private final NotificationRepository notificationRepository;
    private final TelegramNotificationService telegramNotificationService;

    public StudentController(
        ScheduleSlotRepository scheduleSlotRepository,
        UserRepository userRepository,
        CourseRepository courseRepository,
        LessonRepository lessonRepository,
        NotificationRepository notificationRepository,
        TelegramNotificationService telegramNotificationService
    ) {
        this.scheduleSlotRepository = scheduleSlotRepository;
        this.userRepository = userRepository;
        this.courseRepository = courseRepository;
        this.lessonRepository = lessonRepository;
        this.notificationRepository = notificationRepository;
        this.telegramNotificationService = telegramNotificationService;
    }

    @GetMapping("/courses")
    @Transactional(readOnly = true)
    public List<StudentCourseResponse> listCourses(@AuthenticationPrincipal JwtClaims claims) {
        Map<UUID, Long> mySlotCountByCourse = scheduleSlotRepository.findByStudentIdOrderByCreatedAtDesc(claims.userId())
            .stream()
            .filter(s -> (s.getStatus() == ScheduleStatus.BOOKED && !"PENDING".equals(s.getApprovalStatus()))
                || s.getStatus() == ScheduleStatus.COMPLETED)
            .collect(java.util.stream.Collectors.groupingBy(
                s -> s.getCourse().getId(),
                java.util.stream.Collectors.counting()
            ));

        return courseRepository.findAll().stream()
            .map(c -> {
                List<Lesson> lessons = lessonRepository.findByCourseIdOrderByOrderIndexAsc(c.getId());
                long slotCount = scheduleSlotRepository.countByCourseId(c.getId());
                int myCount = mySlotCountByCourse.getOrDefault(c.getId(), 0L).intValue();
                return new StudentCourseResponse(
                    c.getId(),
                    c.getTitle(),
                    c.getDescription(),
                    c.getLevelId(),
                    c.getLevelName(),
                    c.getTeacher().getId(),
                    c.getTeacher().getFullName(),
                    lessons.size(),
                    (int) slotCount,
                    c.getTotalSessions(),
                    c.getStartDate() != null ? c.getStartDate().toString() : null,
                    c.getEndDate() != null ? c.getEndDate().toString() : null,
                    myCount > 0,
                    myCount,
                    lessons.stream().map(l -> new StudentCourseResponse.StudentLessonItem(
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

    @GetMapping("/schedules/available")
    @Transactional(readOnly = true)
    public List<ScheduleSlotDto> listAvailableSchedules() {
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
        ScheduleSlot slot = scheduleSlotRepository.findById(id).orElse(null);
        if (slot == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy khung giờ."));
        }
        if (slot.getStatus() != ScheduleStatus.AVAILABLE) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of("message", "Khung giờ này đã được đặt hoặc không còn khả dụng."));
        }

        List<ScheduleSlot> myCurrentSlots = scheduleSlotRepository.findByStudentIdOrderByCreatedAtDesc(claims.userId());
        boolean hasUnfinishedOtherCourse = myCurrentSlots.stream()
            .anyMatch(s -> s.getStatus() == ScheduleStatus.BOOKED
                && !s.getCourse().getId().equals(slot.getCourse().getId()));
        if (hasUnfinishedOtherCourse) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of("message", "Bạn cần hoàn thành và đạt (Pass) khóa học hiện tại trước khi đăng ký khóa học tiếp theo."));
        }

        User student = userRepository.getReferenceById(claims.userId());
        slot.setStudent(student);
        slot.setStatus(ScheduleStatus.BOOKED);
        slot.setApprovalStatus("PENDING");
        if (body != null) {
            Object refObj = body.get("paymentRef");
            if (refObj != null && !refObj.toString().isBlank()) {
                slot.setPaymentRef(refObj.toString().trim());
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
        ScheduleSlot saved = scheduleSlotRepository.save(slot);
        return ResponseEntity.ok(ScheduleSlotDto.from(saved));
    }

    @PatchMapping("/schedules/{id}/cancel")
    @Transactional
    public ResponseEntity<?> cancelMyBooking(
        @AuthenticationPrincipal JwtClaims claims,
        @PathVariable UUID id
    ) {
        ScheduleSlot slot = scheduleSlotRepository.findById(id).orElse(null);
        if (slot == null || slot.getStudent() == null || !slot.getStudent().getId().equals(claims.userId())) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy lịch học của bạn."));
        }
        if (slot.getStatus() != ScheduleStatus.BOOKED) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", "Chỉ có thể hủy lịch học đang ở trạng thái đã đặt."));
        }

        // Release slot back to AVAILABLE so another student or teacher can use it.
        slot.setStudent(null);
        slot.setStatus(ScheduleStatus.AVAILABLE);
        slot.setApprovalStatus(null);
        slot.setPaymentRef(null);
        slot.setPaymentAmount(null);
        slot.setLeaveRequested(false);
        slot.setLeaveReason(null);
        slot.setReminded15m(false);
        ScheduleSlot saved = scheduleSlotRepository.save(slot);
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

    public record StudentNotificationDto(
        UUID id,
        String type,
        String title,
        String message,
        boolean read,
        String createdAt
    ) {}

    @GetMapping("/notifications")
    @Transactional(readOnly = true)
    public List<StudentNotificationDto> listNotifications(@AuthenticationPrincipal JwtClaims claims) {
        return notificationRepository.findByUserIdOrderByCreatedAtDesc(claims.userId()).stream()
            .map(n -> new StudentNotificationDto(
                n.getId(),
                n.getType().name(),
                n.getTitle(),
                n.getMessage(),
                n.isRead(),
                n.getCreatedAt().toString()
            ))
            .toList();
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
}
