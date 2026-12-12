package com.educonnect.dto.schedule;

import com.educonnect.entity.ScheduleSlot;
import com.educonnect.entity.ScheduleStatus;

import java.util.UUID;

public record ScheduleSlotDto(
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
) {
    public static ScheduleSlotDto from(ScheduleSlot slot) {
        return new ScheduleSlotDto(
            slot.getId(),
            slot.getCourse().getId(),
            slot.getCourse().getTitle(),
            slot.getTeacher().getId(),
            slot.getTeacher().getFullName(),
            slot.getStudent() != null ? slot.getStudent().getId() : null,
            slot.getStudent() != null ? slot.getStudent().getFullName() : null,
            slot.getDayOfWeek(),
            slot.getStartTime().toString().substring(0, 5),
            slot.getEndTime().toString().substring(0, 5),
            slot.getNote(),
            slot.getStatus(),
            slot.getApprovalStatus(),
            slot.getPaymentRef(),
            slot.getPaymentAmount(),
            slot.getCourse().getClassCode(),
            slot.isLeaveRequested(),
            slot.getLeaveReason(),
            slot.isReminded15m()
        );
    }
}
