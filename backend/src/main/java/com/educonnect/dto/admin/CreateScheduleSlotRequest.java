package com.educonnect.dto.admin;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record CreateScheduleSlotRequest(
    @NotNull(message = "Vui lòng chọn khóa học")
    UUID courseId,

    @NotBlank(message = "Vui lòng chọn ngày trong tuần")
    String dayOfWeek,

    @NotBlank(message = "Vui lòng nhập giờ bắt đầu")
    String startTime,

    @NotBlank(message = "Vui lòng nhập giờ kết thúc")
    String endTime,

    UUID studentId,
    String note
) {}
