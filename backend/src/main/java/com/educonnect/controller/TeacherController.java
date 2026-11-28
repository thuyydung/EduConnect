package com.educonnect.controller;

import com.educonnect.dto.admin.CreateScheduleSlotRequest;
import com.educonnect.dto.schedule.ScheduleSlotDto;
import com.educonnect.entity.Course;
import com.educonnect.entity.ScheduleSlot;
import com.educonnect.entity.ScheduleStatus;
import com.educonnect.entity.User;
import com.educonnect.repository.CourseRepository;
import com.educonnect.repository.ScheduleSlotRepository;
import com.educonnect.repository.UserRepository;
import com.educonnect.security.JwtService.JwtClaims;
import jakarta.validation.Valid;
import org.springframework.dao.DataIntegrityViolationException;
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

@RestController
@RequestMapping("/api/teacher")
@PreAuthorize("hasRole('TEACHER')")
public class TeacherController {

    private final CourseRepository courseRepository;
    private final ScheduleSlotRepository scheduleSlotRepository;
    private final UserRepository userRepository;

    public TeacherController(
        CourseRepository courseRepository,
        ScheduleSlotRepository scheduleSlotRepository,
        UserRepository userRepository
    ) {
        this.courseRepository = courseRepository;
        this.scheduleSlotRepository = scheduleSlotRepository;
        this.userRepository = userRepository;
    }

    public record TeacherCourseItem(UUID id, String title, String description) {}

    @GetMapping("/courses")
    @Transactional(readOnly = true)
    public List<TeacherCourseItem> listMyCourses(@AuthenticationPrincipal JwtClaims claims) {
        return courseRepository.findByTeacherId(claims.userId()).stream()
            .map(c -> new TeacherCourseItem(c.getId(), c.getTitle(), c.getDescription()))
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
        slot.setDayOfWeek(request.dayOfWeek().trim());
        slot.setStartTime(start);
        slot.setEndTime(end);
        slot.setNote(request.note() != null && !request.note().isBlank() ? request.note().trim() : null);
        slot.setStatus(ScheduleStatus.AVAILABLE);

        try {
            ScheduleSlot saved = scheduleSlotRepository.saveAndFlush(slot);
            return ResponseEntity.status(HttpStatus.CREATED).body(ScheduleSlotDto.from(saved));
        } catch (DataIntegrityViolationException ex) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", "Bạn đã có lịch trùng vào " + request.dayOfWeek() + " lúc " + request.startTime()));
        }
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
        scheduleSlotRepository.delete(slot);
        return ResponseEntity.noContent().build();
    }
}
