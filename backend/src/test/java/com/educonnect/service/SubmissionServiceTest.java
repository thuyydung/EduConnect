package com.educonnect.service;

import com.educonnect.entity.Lesson;
import com.educonnect.repository.SubmissionRepository;
import com.educonnect.repository.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@ExtendWith(MockitoExtension.class)
class SubmissionServiceTest {

    @Mock SubmissionRepository submissions;
    @Mock UserRepository users;
    @Mock NotificationService notifications;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void tryAutoGradeCalculatesTenPointScaleForQuizItems() throws Exception {
        SubmissionService service = new SubmissionService(submissions, users, notifications, objectMapper);
        Lesson lesson = new Lesson();
        lesson.setExercisesJson("""
            [
              {"id":"q1","question":"A?","options":["1","2"],"correctIndex":1},
              {"id":"q2","question":"B?","options":["1","2"],"correctIndex":0},
              {"id":"essay","question":"Write a paragraph"}
            ]
            """);
        JsonNode answers = objectMapper.readTree("""
            {"answers":{"q1":1,"q2":1}}
            """);

        Optional<BigDecimal> result = service.tryAutoGrade(lesson, answers);
        assertTrue(result.isPresent());
        assertEquals(new BigDecimal("5.00"), result.get());
    }

    @Test
    void tryAutoGradeReturnsEmptyWhenNoQuizItemsExist() throws Exception {
        SubmissionService service = new SubmissionService(submissions, users, notifications, objectMapper);
        Lesson lesson = new Lesson();
        lesson.setExercisesJson("""
            [{"id":"essay","question":"Describe your hometown"}]
            """);
        JsonNode answers = objectMapper.readTree("{\"essay\":\"My hometown...\"}");

        Optional<BigDecimal> result = service.tryAutoGrade(lesson, answers);
        assertTrue(result.isEmpty());
    }
}
