package com.educonnect.dto.course;

import java.util.List;
import java.util.UUID;

public record StudentCourseResponse(
    UUID id,
    String title,
    String description,
    UUID levelId,
    String levelName,
    UUID teacherId,
    String teacherName,
    int lessonCount,
    int slotCount,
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
