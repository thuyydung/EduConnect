package com.educonnect.dto.admin;

import java.util.UUID;

public record AdminCourseResponse(
    UUID id,
    String title,
    String description,
    UUID teacherId,
    String teacherName,
    long slotCount,
    long lessonCount
) {}
