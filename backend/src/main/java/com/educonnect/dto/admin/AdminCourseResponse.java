package com.educonnect.dto.admin;

import java.util.UUID;

public record AdminCourseResponse(
    UUID id,
    String title,
    String description,
    String thumbnailUrl,
    UUID levelId,
    String levelName,
    int totalSessions,
    String startDate,
    String endDate,
    UUID teacherId,
    String teacherName,
    long slotCount,
    long lessonCount
) {}
