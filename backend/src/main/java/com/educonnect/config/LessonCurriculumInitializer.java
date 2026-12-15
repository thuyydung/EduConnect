package com.educonnect.config;

import com.educonnect.entity.Course;
import com.educonnect.entity.Lesson;
import com.educonnect.repository.CourseRepository;
import com.educonnect.repository.LessonRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Ensures every course has a full 12-lesson curriculum in the database with real UUIDs
 * so all lessons support real submissions, auto-grading, and Telegram alerts.
 */
@Component
public class LessonCurriculumInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(LessonCurriculumInitializer.class);

    private record LessonTemplate(String unitTitle, String title, String topic) {}

    private static final List<LessonTemplate> TEMPLATES = List.of(
        new LessonTemplate("Unit 1: Foundation & Fluency", "Lesson 1: Reading & Vocabulary Basics", "Core Vocabulary & Pronunciation"),
        new LessonTemplate("Unit 1: Foundation & Fluency", "Lesson 2: Listening & Speaking Starter", "Everyday Speaking Reflex"),
        new LessonTemplate("Unit 2: Daily Communication", "Lesson 3: Speaking Part 1 Fluency", "Personal Topics & Follow-up"),
        new LessonTemplate("Unit 2: Daily Communication", "Lesson 4: Reading Skimming & Scanning", "Keywords & Paraphrasing"),
        new LessonTemplate("Unit 3: Grammar & Sentence Structure", "Lesson 5: Complex Sentences in Context", "Relative Clauses & Linking"),
        new LessonTemplate("Unit 3: Grammar & Sentence Structure", "Lesson 6: Writing Task 1 Overview", "Describing Trends & Data"),
        new LessonTemplate("Unit 4: Academic Skills", "Lesson 7: Listening Note Completion", "Predicting Answers & Distractors"),
        new LessonTemplate("Unit 4: Academic Skills", "Lesson 8: Speaking Part 2 Cue Card", "2-Minute Story Structure"),
        new LessonTemplate("Unit 5: Critical Thinking", "Lesson 9: Reading True / False / Not Given", "Fact Verification Strategy"),
        new LessonTemplate("Unit 5: Critical Thinking", "Lesson 10: Writing Task 2 PEEL Body", "Argumentation & Examples"),
        new LessonTemplate("Unit 6: Review & Practice Test", "Lesson 11: Speaking Part 3 Discussion", "Academic Opinion & Hedging"),
        new LessonTemplate("Unit 6: Review & Practice Test", "Lesson 12: Final Mock Test & Review", "4-Skill Assessment")
    );

    private final CourseRepository courses;
    private final LessonRepository lessons;
    private final ObjectMapper objectMapper;

    public LessonCurriculumInitializer(CourseRepository courses, LessonRepository lessons, ObjectMapper objectMapper) {
        this.courses = courses;
        this.lessons = lessons;
        this.objectMapper = objectMapper;
    }

    @Override
    @Transactional
    public void run(String... args) {
        int createdCount = 0;
        for (Course course : courses.findAll()) {
            List<Lesson> existing = lessons.findByCourseIdOrderByOrderIndexAsc(course.getId());
            Set<Integer> existingOrders = new HashSet<>();
            Set<String> existingTitles = new HashSet<>();
            for (Lesson l : existing) {
                existingOrders.add(l.getOrderIndex());
                if (l.getTitle() != null) {
                    existingTitles.add(l.getTitle().trim().toLowerCase());
                }
            }
            for (int i = 0; i < TEMPLATES.size(); i++) {
                int orderIndex = i + 1;
                LessonTemplate tpl = TEMPLATES.get(i);
                if (existingOrders.contains(orderIndex) || existingTitles.contains(tpl.title().toLowerCase())) {
                    continue;
                }
                Lesson lesson = new Lesson();
                lesson.setCourse(course);
                lesson.setUnitTitle(tpl.unitTitle());
                lesson.setTitle(tpl.title());
                lesson.setOrderIndex(orderIndex);
                lesson.setSlidesJson(buildSlidesJson(course, tpl));
                lesson.setExercisesJson(buildExercisesJson(orderIndex, tpl));
                lessons.save(lesson);
                createdCount++;
            }
        }
        if (createdCount > 0) {
            log.info("Provisioned {} missing curriculum lessons with real UUIDs.", createdCount);
        }
    }

    private String buildSlidesJson(Course course, LessonTemplate tpl) {
        String teacher = course.getTeacher() != null ? course.getTeacher().getFullName() : "Giáo viên EduConnect";
        List<Map<String, Object>> slides = List.of(
            Map.of(
                "id", "s1",
                "layout", "TITLE_COVER",
                "title", tpl.title(),
                "subtitle", tpl.unitTitle() + " · " + tpl.topic(),
                "points", List.of("Khóa học: " + course.getTitle(), "Giáo viên: " + teacher, "Mục tiêu: Làm chủ " + tpl.topic())
            ),
            Map.of(
                "id", "s2",
                "layout", "BULLET_POINTS",
                "title", "Trọng tâm buổi học",
                "subtitle", tpl.topic(),
                "points", List.of(
                    "Nắm vững từ vựng và cấu trúc cốt lõi của chủ đề",
                    "Thực hành phản xạ 1:1 trực tiếp cùng giáo viên",
                    "Hoàn thành bài tập củng cố sau buổi học"
                )
            )
        );
        return toJson(slides, "[]");
    }

    private String buildExercisesJson(int orderIndex, LessonTemplate tpl) {
        String prefix = "lesson-" + orderIndex;
        List<Map<String, Object>> exercises = List.of(
            Map.of(
                "id", prefix + "-inclass",
                "phase", "IN_CLASS",
                "title", "In-class Practice: " + tpl.title(),
                "questions", List.of(
                    Map.of(
                        "id", prefix + "-in-q1",
                        "prompt", "Câu 1 (" + tpl.topic() + "): Mục tiêu chính khi luyện tập phần này là gì?",
                        "options", List.of(
                            "Đọc lướt không cần hiểu ngữ cảnh",
                            "Nắm vững cấu trúc trọng tâm và áp dụng tự nhiên",
                            "Học thuộc lòng máy móc không thực hành",
                            "Bỏ qua phần phát âm"
                        ),
                        "correctIndex", 1
                    ),
                    Map.of(
                        "id", prefix + "-in-q2",
                        "prompt", "Câu 2: Khi gặp từ mới trong bài " + tpl.title() + ", cách xử lý hiệu quả nhất là gì?",
                        "options", List.of(
                            "Dừng lại hoàn toàn và bỏ bài",
                            "Đoán nghĩa qua ngữ cảnh xung quanh trước khi tra cứu",
                            "Bỏ qua toàn bộ đoạn văn",
                            "Chỉ đọc tiêu đề"
                        ),
                        "correctIndex", 1
                    ),
                    Map.of(
                        "id", prefix + "-in-q3",
                        "prompt", "Câu 3: Chiến lược nào giúp tăng độ chính xác trong " + tpl.topic() + "?",
                        "options", List.of(
                            "Trả lời theo cảm tính",
                            "Không cần kiểm tra lại đáp án",
                            "Xác định từ khóa và kiểm tra lại ngữ pháp",
                            "Viết câu thật dài dù sai cấu trúc"
                        ),
                        "correctIndex", 2
                    )
                )
            ),
            Map.of(
                "id", prefix + "-postclass",
                "phase", "POST_CLASS",
                "title", "Post-class Practice: " + tpl.title(),
                "questions", List.of(
                    Map.of(
                        "id", prefix + "-post-q1",
                        "prompt", "Câu 1: Cấu trúc nào phù hợp để đưa ra ví dụ minh họa cho luận điểm?",
                        "options", List.of(
                            "In conclusion, ...",
                            "A clear illustration of this is ...",
                            "To be honest, I forget ...",
                            "Regardless of ..."
                        ),
                        "correctIndex", 1
                    ),
                    Map.of(
                        "id", prefix + "-post-q2",
                        "prompt", "Câu 2: Để tránh lỗi mất điểm đáng tiếc sau khi hoàn thành bài, bạn nên dành thời gian cuối để làm gì?",
                        "options", List.of(
                            "Xóa toàn bộ bài làm viết lại từ đầu",
                            "Rà soát thì động từ, số ít/số nhiều và lỗi chính tả",
                            "Đọc thêm đề bài của môn khác",
                            "Nộp bài ngay không cần kiểm tra"
                        ),
                        "correctIndex", 1
                    ),
                    Map.of(
                        "id", prefix + "-post-q3",
                        "prompt", "Câu 3: Sau mỗi buổi học tại EduConnect, học viên nên làm gì để giữ vững tiến độ?",
                        "options", List.of(
                            "Chờ đến cuối khóa mới mở lại slide",
                            "Ôn lại slide trọng tâm và hoàn thành bài tập Post-class ngay",
                            "Bỏ qua góp ý sửa lỗi của giáo viên",
                            "Chỉ tham gia lớp mà không cần luyện tập thêm"
                        ),
                        "correctIndex", 1
                    )
                )
            )
        );
        return toJson(exercises, "[]");
    }

    private String toJson(Object value, String fallback) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception ex) {
            return fallback;
        }
    }
}
