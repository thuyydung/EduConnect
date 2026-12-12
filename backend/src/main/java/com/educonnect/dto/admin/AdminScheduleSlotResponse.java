package com.educonnect.dto.admin;

import com.educonnect.entity.ScheduleStatus;

import java.util.UUID;

public record AdminScheduleSlotResponse(
    UUID id,
    UUID courseId,
    String courseTitle,
    UUID teacherId,
    String teacherName,
    UUID studentId,
    String studentName,
    String dayOfWeek,
    String startTime,
    String endTime,
    String note,
    ScheduleStatus status,
    String approvalStatus,
    String paymentRef,
    Long paymentAmount,
    String classCode,
    boolean leaveRequested,
    String leaveReason,
    boolean reminded15m
) {}
