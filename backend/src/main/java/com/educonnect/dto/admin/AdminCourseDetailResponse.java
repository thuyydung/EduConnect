package com.educonnect.dto.admin;

import java.util.List;
import java.util.UUID;

public record AdminCourseDetailResponse(
    UUID id,
    String title,
    String description,
    UUID levelId,
    String levelName,
    int totalSessions,
    String startDate,
    String endDate,
    UUID teacherId,
    String teacherName,
    String teacherEmail,
    List<AdminScheduleSlotResponse> slots,
    List<LessonItem> lessons
) {
    public record LessonItem(
        UUID id,
        String unitTitle,
        String title,
        String lectureUrl,
        String assignmentUrl,
        String recordUrl,
        int orderIndex,
        String slidesJson,
        String exercisesJson
    ) {}
}
