package com.educonnect.dto.course;

import java.util.List;
import java.util.UUID;

public record StudentCourseResponse(
    UUID id,
    String title,
    String description,
    String thumbnailUrl,
    UUID levelId,
    String levelName,
    UUID teacherId,
    String teacherName,
    int lessonCount,
    int slotCount,
    int totalSessions,
    String startDate,
    String endDate,
    boolean enrolled,
    int mySlotCount,
    List<StudentLessonItem> lessons
) {
    public record StudentLessonItem(
        UUID id,
        String unitTitle,
        String title,
        int orderIndex,
        String slidesJson,
        String exercisesJson
    ) {}
}
