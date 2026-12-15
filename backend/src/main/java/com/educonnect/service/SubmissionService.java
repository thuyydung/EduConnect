package com.educonnect.service;

import com.educonnect.entity.Lesson;
import com.educonnect.entity.NotificationType;
import com.educonnect.entity.Submission;
import com.educonnect.entity.User;
import com.educonnect.repository.SubmissionRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.OffsetDateTime;
import java.util.Optional;

@Service
public class SubmissionService {
    private final SubmissionRepository submissions;
    private final ParentAlertService parentAlerts;
    private final NotificationService notifications;
    private final ObjectMapper objectMapper;
    public SubmissionService(SubmissionRepository submissions, ParentAlertService parentAlerts, NotificationService notifications, ObjectMapper objectMapper) {
        this.submissions = submissions; this.parentAlerts = parentAlerts; this.notifications = notifications; this.objectMapper = objectMapper;
    }

    /**
     * Automatically grades multiple-choice items in exercisesJson (items with numeric correctIndex).
     * Returns empty if the lesson has no auto-gradable quiz items.
     */
    public Optional<BigDecimal> tryAutoGrade(Lesson lesson, JsonNode answersJson) {
        if (lesson == null || lesson.getExercisesJson() == null || lesson.getExercisesJson().isBlank() || answersJson == null) {
            return Optional.empty();
        }
        try {
            JsonNode exercises = objectMapper.readTree(lesson.getExercisesJson());
            if (!exercises.isArray() || exercises.isEmpty()) {
                return Optional.empty();
            }
            JsonNode answerMap = answersJson.has("answers") && answersJson.get("answers").isObject()
                ? answersJson.get("answers")
                : answersJson;
            if (!answerMap.isObject()) {
                return Optional.empty();
            }

            int totalGradable = 0;
            int correctCount = 0;
            for (int i = 0; i < exercises.size(); i++) {
                JsonNode ex = exercises.get(i);
                if (ex.has("questions") && ex.get("questions").isArray()) {
                    for (int qIdx = 0; qIdx < ex.get("questions").size(); qIdx++) {
                        JsonNode q = ex.get("questions").get(qIdx);
                        if (!q.has("correctIndex") || !q.get("correctIndex").isInt()) continue;
                        totalGradable++;
                        String key = q.has("id") ? q.get("id").asText() : String.valueOf(qIdx);
                        JsonNode submitted = answerMap.get(key);
                        if (submitted != null && submitted.isInt() && submitted.asInt() == q.get("correctIndex").asInt()) {
                            correctCount++;
                        }
                    }
                } else if (ex.has("correctIndex") && ex.get("correctIndex").isInt()) {
                    totalGradable++;
                    String key = ex.has("id") ? ex.get("id").asText() : String.valueOf(i);
                    JsonNode submitted = answerMap.get(key);
                    if (submitted != null && submitted.isInt() && submitted.asInt() == ex.get("correctIndex").asInt()) {
                        correctCount++;
                    }
                }
            }
            if (totalGradable == 0) {
                return Optional.empty();
            }
            BigDecimal score = BigDecimal.valueOf(correctCount * 10.0 / totalGradable)
                .setScale(2, RoundingMode.HALF_UP);
            return Optional.of(score);
        } catch (Exception ex) {
            return Optional.empty();
        }
    }

    @Transactional
    public Submission grade(Submission submission, BigDecimal score, String feedback) {
        BigDecimal previous = submission.getScore();
        score = score.setScale(2, RoundingMode.HALF_UP);
        submission.setScore(score);
        submission.setTeacherFeedback(feedback);
        submission.setGradedAt(OffsetDateTime.now());
        if (previous == null || previous.compareTo(score) != 0) {
            String result = submission.getLesson().getTitle() + " · Điểm " + score + "/10";
            notifications.create(submission.getStudent(), NotificationType.HOMEWORK_GRADED,
                previous == null ? "Bài tập đã được chấm" : "Đã cập nhật điểm bài tập", result);
            submission.setNotifiedParent(parentAlerts.grade(submission, previous));
        }
        return submissions.save(submission);
    }

    @Transactional
    public void notifySubmissionCompleted(Submission submission) {
        parentAlerts.submissionCompleted(submission);
    }
}
