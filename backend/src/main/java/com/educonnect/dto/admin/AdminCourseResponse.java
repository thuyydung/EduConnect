package com.educonnect.dto.admin;

import java.util.UUID;

public record AdminCourseResponse(
    UUID id,
    String title,
    String description,
    UUID levelId,
    String levelName,
    UUID teacherId,
    String teacherName,
    long slotCount,
    long lessonCount
) {}
