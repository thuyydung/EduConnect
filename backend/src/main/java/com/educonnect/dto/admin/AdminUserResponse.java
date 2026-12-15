package com.educonnect.dto.admin;

import com.educonnect.entity.UserRole;

import java.util.List;
import java.util.UUID;

public record AdminUserResponse(
    UUID id,
    String fullName,
    String email,
    String phone,
    UserRole role,
    boolean active,
    List<String> linkedNames,
    List<String> linkedEmails,
    boolean telegramConnected
) {}
