package com.educonnect.dto.admin;

import jakarta.validation.constraints.NotBlank;

public record UpdateAdminUserRequest(
    @NotBlank(message = "Họ và tên không được để trống")
    String fullName,

    String phone,
    Boolean active,
    String linkedEmail,
    java.util.List<@NotBlank @jakarta.validation.constraints.Email String> linkedEmails
) {}
