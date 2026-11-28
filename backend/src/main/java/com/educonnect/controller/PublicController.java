package com.educonnect.controller;

import com.educonnect.entity.Course;
import com.educonnect.entity.CourseLevel;
import com.educonnect.entity.Lesson;
import com.educonnect.repository.CourseLevelRepository;
import com.educonnect.repository.CourseRepository;
import com.educonnect.repository.LessonRepository;
import com.educonnect.repository.LevelLessonRepository;
import com.educonnect.repository.ScheduleSlotRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/public")
public class PublicController {

    private final CourseLevelRepository courseLevelRepository;
    private final CourseRepository courseRepository;
    private final LessonRepository lessonRepository;
    private final LevelLessonRepository levelLessonRepository;
    private final ScheduleSlotRepository scheduleSlotRepository;

    public PublicController(
        CourseLevelRepository courseLevelRepository,
        CourseRepository courseRepository,
        LessonRepository lessonRepository,
        LevelLessonRepository levelLessonRepository,
        ScheduleSlotRepository scheduleSlotRepository
    ) {
        this.courseLevelRepository = courseLevelRepository;
        this.courseRepository = courseRepository;
        this.lessonRepository = lessonRepository;
        this.levelLessonRepository = levelLessonRepository;
        this.scheduleSlotRepository = scheduleSlotRepository;
    }

    public record PublicLevelItem(
        UUID id,
        String name,
        String targetRange,
        String description,
        long lessonCount
    ) {}

    public record PublicDemoLesson(
        UUID id,
        String unitTitle,
        String title,
        String slidesJson
    ) {}

    public record PublicCourseItem(
        UUID id,
        String title,
        String description,
        String levelName,
        int totalSessions,
        String startDate,
        String endDate,
        String teacherName,
        long slotCount,
        long lessonCount,
        List<PublicDemoLesson> demoLessons
    ) {}

    public record PublicCatalogResponse(
        List<PublicLevelItem> levels,
        List<PublicCourseItem> courses
    ) {}

    public record InquiryRequest(
        String fullName,
        String contact,
        String courseTitle,
        String message
    ) {}

    @GetMapping("/catalog")
    @Transactional(readOnly = true)
    public PublicCatalogResponse getCatalog() {
        List<PublicLevelItem> levels = courseLevelRepository.findAllByOrderByCreatedAtAsc().stream()
            .map(l -> new PublicLevelItem(
                l.getId(),
                l.getName(),
                l.getTargetRange(),
                l.getDescription(),
                levelLessonRepository.countByLevelId(l.getId())
            ))
            .toList();

        List<PublicCourseItem> courses = courseRepository.findAll().stream()
            .map((Course c) -> {
                List<Lesson> lessons = lessonRepository.findByCourseIdOrderByOrderIndexAsc(c.getId());
                List<PublicDemoLesson> demoLessons = lessons.stream()
                    .limit(2)
                    .map(l -> new PublicDemoLesson(
                        l.getId(),
                        l.getUnitTitle(),
                        l.getTitle(),
                        l.getSlidesJson()
                    ))
                    .toList();
                return new PublicCourseItem(
                    c.getId(),
                    c.getTitle(),
                    c.getDescription(),
                    c.getLevelName(),
                    c.getTotalSessions(),
                    c.getStartDate() != null ? c.getStartDate().toString() : null,
                    c.getEndDate() != null ? c.getEndDate().toString() : null,
                    c.getTeacher().getFullName(),
                    scheduleSlotRepository.countByCourseId(c.getId()),
                    lessons.size(),
                    demoLessons
                );
            })
            .toList();

        return new PublicCatalogResponse(levels, courses);
    }

    @PostMapping("/inquiries")
    public ResponseEntity<Map<String, Object>> submitInquiry(@RequestBody InquiryRequest request) {
        String name = request.fullName() != null && !request.fullName().isBlank()
            ? request.fullName().trim()
            : "Học viên";
        return ResponseEntity.ok(Map.of(
            "status", "RECEIVED",
            "timestamp", Instant.now().toString(),
            "reply", "Cảm ơn " + name + "! Tư vấn viên EduConnect đã nhận được yêu cầu và sẽ liên hệ cấp quyền tài khoản học viên cho bạn trong thời gian sớm nhất."
        ));
    }
}
