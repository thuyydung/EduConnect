package com.educonnect.dto.admin;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.util.List;
import java.util.UUID;

public record CreateCourseRequest(
    @NotBlank(message = "Tên khóa học không được để trống")
    String title,

    String description,

    @NotNull(message = "Vui lòng chọn giáo viên phụ trách")
    UUID teacherId,

    UUID levelId,

    Integer totalSessions,
    String startDate,
    String endDate,

    @Valid
    List<SlotInput> slots,

    LessonInput lesson
) {
    public record SlotInput(
        @NotBlank(message = "Vui lòng chọn ngày trong tuần")
        String dayOfWeek,
        @NotBlank(message = "Vui lòng nhập giờ bắt đầu")
        String startTime,
        @NotBlank(message = "Vui lòng nhập giờ kết thúc")
        String endTime
    ) {}

    public record LessonInput(
        String unitTitle,
        String title,
        String lectureUrl,
        String assignmentUrl,
        String recordUrl
    ) {}
}
