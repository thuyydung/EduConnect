package com.educonnect.dto.auth;

import com.educonnect.entity.User;
import com.educonnect.entity.UserRole;

import java.util.UUID;

public record AuthResponse(
    String token,
    UserSummary user
) {
    public record UserSummary(
        UUID id,
        String fullName,
        String email,
        UserRole role,
        String avatarUrl
    ) {
        public static UserSummary from(User user) {
            return new UserSummary(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getRole(),
                user.getAvatarUrl()
            );
        }
    }
}
