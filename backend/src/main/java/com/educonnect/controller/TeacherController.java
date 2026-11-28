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
    private final LessonRepository lessonRepository;

    public TeacherController(
        CourseRepository courseRepository,
        ScheduleSlotRepository scheduleSlotRepository,
        UserRepository userRepository,
        LessonRepository lessonRepository
    ) {
        this.courseRepository = courseRepository;
        this.scheduleSlotRepository = scheduleSlotRepository;
        this.userRepository = userRepository;
        this.lessonRepository = lessonRepository;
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
        String levelName,
        int totalSessions,
        String startDate,
        String endDate,
        List<TeacherLessonItem> lessons
    ) {}

    @GetMapping("/courses")
    @Transactional(readOnly = true)
    public List<TeacherCourseItem> listMyCourses(@AuthenticationPrincipal JwtClaims claims) {
        return courseRepository.findByTeacherId(claims.userId()).stream()
            .map(c -> {
                List<Lesson> lessons = lessonRepository.findByCourseIdOrderByOrderIndexAsc(c.getId());
                return new TeacherCourseItem(
                    c.getId(),
                    c.getTitle(),
                    c.getDescription(),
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
