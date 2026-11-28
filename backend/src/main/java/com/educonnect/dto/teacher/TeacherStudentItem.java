package com.educonnect.dto.teacher;

import java.time.OffsetDateTime;
import java.util.UUID;

public record TeacherStudentItem(
    UUID studentId,
    String studentName,
    String studentEmail,
    String studentPhone,
    UUID courseId,
    String courseTitle,
    String scheduleInfo,
    String status,
    OffsetDateTime bookedAt
) {}
