package com.educonnect.controller;

import com.educonnect.entity.CourseLevel;
import com.educonnect.entity.LevelLesson;
import com.educonnect.repository.CourseLevelRepository;
import com.educonnect.repository.LevelLessonRepository;
import com.educonnect.repository.CourseRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin/levels")
@PreAuthorize("hasRole('ADMIN')")
public class AdminLevelController {

    private final CourseLevelRepository courseLevelRepository;
    private final LevelLessonRepository levelLessonRepository;
    private final CourseRepository courseRepository;

    public AdminLevelController(
        CourseLevelRepository courseLevelRepository,
        LevelLessonRepository levelLessonRepository,
        CourseRepository courseRepository
    ) {
        this.courseLevelRepository = courseLevelRepository;
        this.levelLessonRepository = levelLessonRepository;
        this.courseRepository = courseRepository;
    }

    public record LevelSummaryResponse(
        UUID id,
        String name,
        String targetRange,
        String description,
        long lessonCount
    ) {}

    public record LevelLessonResponse(
        UUID id,
        String unitTitle,
        String title,
        int orderIndex,
        String slidesJson,
        String exercisesJson
    ) {}

    public record CreateLevelRequest(
        @NotBlank(message = "Tên level không được để trống")
        String name,
        String targetRange,
        String description
    ) {}

    public record SaveLevelLessonRequest(
        @NotBlank(message = "Tên Unit không được để trống")
        String unitTitle,
        @NotBlank(message = "Tên bài học không được để trống")
        String title,
        Integer orderIndex,
        String slidesJson,
        String exercisesJson
    ) {}

    @GetMapping
    @Transactional(readOnly = true)
    public List<LevelSummaryResponse> listLevels() {
        return courseLevelRepository.findAllByOrderByCreatedAtAsc().stream()
            .map(l -> new LevelSummaryResponse(
                l.getId(),
                l.getName(),
                l.getTargetRange(),
                l.getDescription(),
                levelLessonRepository.countByLevelId(l.getId())
            ))
            .toList();
    }

    @PostMapping
    @Transactional
    public ResponseEntity<?> createLevel(@Valid @RequestBody CreateLevelRequest request) {
        String name = request.name().trim();
        if (courseLevelRepository.findByNameIgnoreCase(name).isPresent()) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of("message", "Level \"" + name + "\" đã tồn tại."));
        }

        CourseLevel level = new CourseLevel();
        level.setName(name);
        level.setTargetRange(blankToNull(request.targetRange()));
        level.setDescription(blankToNull(request.description()));

        CourseLevel saved = courseLevelRepository.save(level);
        return ResponseEntity.status(HttpStatus.CREATED).body(new LevelSummaryResponse(
            saved.getId(),
            saved.getName(),
            saved.getTargetRange(),
            saved.getDescription(),
            0
        ));
    }

    @DeleteMapping("/{levelId}")
    @Transactional
    public ResponseEntity<?> deleteLevel(@PathVariable UUID levelId) {
        if (!courseLevelRepository.existsById(levelId)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy level."));
        }
        if (courseRepository.countByLevelId(levelId) > 0) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of("message", "Không thể xóa level đang được khóa học sử dụng. Hãy chuyển các khóa học sang level khác trước."));
        }
        courseLevelRepository.deleteById(levelId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{levelId}/lessons")
    @Transactional(readOnly = true)
    public ResponseEntity<?> listLevelLessons(@PathVariable UUID levelId) {
        if (!courseLevelRepository.existsById(levelId)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy level."));
        }
        List<LevelLessonResponse> items = levelLessonRepository.findByLevelIdOrderByOrderIndexAsc(levelId)
            .stream()
            .map(this::toLessonResponse)
            .toList();
        return ResponseEntity.ok(items);
    }

    @PostMapping("/{levelId}/lessons")
    @Transactional
    public ResponseEntity<?> createLevelLesson(
        @PathVariable UUID levelId,
        @Valid @RequestBody SaveLevelLessonRequest request
    ) {
        CourseLevel level = courseLevelRepository.findById(levelId).orElse(null);
        if (level == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy level."));
        }

        LevelLesson lesson = new LevelLesson();
        lesson.setLevel(level);
        lesson.setUnitTitle(request.unitTitle().trim());
        lesson.setTitle(request.title().trim());
        lesson.setOrderIndex(
            request.orderIndex() != null
                ? request.orderIndex()
                : (int) levelLessonRepository.countByLevelId(levelId) + 1
        );
        lesson.setSlidesJson(request.slidesJson());
        lesson.setExercisesJson(request.exercisesJson());

        LevelLesson saved = levelLessonRepository.save(lesson);
        return ResponseEntity.status(HttpStatus.CREATED).body(toLessonResponse(saved));
    }

    @DeleteMapping("/{levelId}/lessons/{lessonId}")
    @Transactional
    public ResponseEntity<?> deleteLevelLesson(@PathVariable UUID levelId, @PathVariable UUID lessonId) {
        LevelLesson lesson = levelLessonRepository.findById(lessonId).orElse(null);
        if (lesson == null || !lesson.getLevel().getId().equals(levelId)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy bài học trong level."));
        }
        levelLessonRepository.delete(lesson);
        return ResponseEntity.noContent().build();
    }

    private LevelLessonResponse toLessonResponse(LevelLesson lesson) {
        return new LevelLessonResponse(
            lesson.getId(),
            lesson.getUnitTitle(),
            lesson.getTitle(),
            lesson.getOrderIndex(),
            lesson.getSlidesJson(),
            lesson.getExercisesJson()
        );
    }

    private String blankToNull(String value) {
        return value != null && !value.isBlank() ? value.trim() : null;
    }
}
