package com.educonnect.controller;

import com.educonnect.dto.auth.AuthResponse;
import com.educonnect.dto.auth.AuthResponse.UserSummary;
import com.educonnect.dto.auth.LoginRequest;
import com.educonnect.dto.auth.RegisterRequest;
import com.educonnect.entity.User;
import com.educonnect.entity.UserRole;
import com.educonnect.repository.UserRepository;
import com.educonnect.security.JwtService;
import com.educonnect.security.JwtService.JwtClaims;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public record UpdateProfileRequest(String fullName, String phone, String avatarUrl) {}
    public record ChangePasswordRequest(@NotBlank String currentPassword, @NotBlank @Size(min = 8, max = 72) String newPassword) {}

    public AuthController(
        UserRepository userRepository,
        PasswordEncoder passwordEncoder,
        JwtService jwtService
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody LoginRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase();
        User user = userRepository.findByEmail(normalizedEmail).orElse(null);

        if (user == null || !passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(Map.of("message", "Email hoặc mật khẩu không đúng."));
        }

        if (!user.isActive()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(Map.of("message", "Tài khoản đã bị vô hiệu hóa."));
        }

        if (request.role() != null && user.getRole() != request.role()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(Map.of("message", "Tài khoản này thuộc vai trò " + user.getRole() + ", không khớp vai trò đã chọn."));
        }

        String token = jwtService.generateToken(user);
        return ResponseEntity.ok(new AuthResponse(token, UserSummary.from(user)));
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(@Valid @RequestBody RegisterRequest request) {
        UserRole requestedRole = request.role() != null ? request.role() : UserRole.STUDENT;
        if (requestedRole != UserRole.STUDENT && requestedRole != UserRole.PARENT) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(Map.of("message", "Chỉ có thể tự đăng ký vai trò Học viên hoặc Phụ huynh. Tài khoản Giáo viên/Admin do Quản trị viên cấp."));
        }

        String normalizedEmail = request.email().trim().toLowerCase();
        if (userRepository.findByEmail(normalizedEmail).isPresent()) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of("message", "Email này đã được đăng ký."));
        }

        User user = new User();
        user.setFullName(request.fullName().trim());
        user.setEmail(normalizedEmail);
        user.setPhone(request.phone() != null ? request.phone().trim() : null);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setRole(requestedRole);
        user.setActive(true);

        User saved = userRepository.save(user);
        String token = jwtService.generateToken(saved);
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(new AuthResponse(token, UserSummary.from(saved)));
    }

    @GetMapping("/me")
    public ResponseEntity<?> me(@AuthenticationPrincipal JwtClaims claims) {
        if (claims == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(Map.of("message", "Chưa đăng nhập."));
        }
        return userRepository.findById(claims.userId())
            .<ResponseEntity<?>>map(user -> ResponseEntity.ok(UserSummary.from(user)))
            .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy người dùng.")));
    }

    @PatchMapping("/profile")
    @org.springframework.transaction.annotation.Transactional
    public ResponseEntity<?> updateProfile(@AuthenticationPrincipal JwtClaims claims, @RequestBody UpdateProfileRequest request) {
        User user = userRepository.findById(claims.userId()).orElse(null);
        if (user == null) return ResponseEntity.notFound().build();
        if (request.fullName() != null) {
            if (request.fullName().isBlank() || request.fullName().trim().length() > 150) return ResponseEntity.badRequest().body(Map.of("message", "Họ tên không hợp lệ."));
            user.setFullName(request.fullName().trim());
        }
        if (request.phone() != null) user.setPhone(request.phone().isBlank() ? null : request.phone().trim());
        if (request.avatarUrl() != null) {
            String avatar = request.avatarUrl().trim();
            if (!avatar.isEmpty() && !safeAvatarUrl(avatar, claims.userId())) return ResponseEntity.badRequest().body(Map.of("message", "avatarUrl phải là HTTPS URL hoặc tệp thuộc tài khoản của bạn."));
            user.setAvatarUrl(avatar.isEmpty() ? null : avatar);
        }
        return ResponseEntity.ok(UserSummary.from(userRepository.save(user)));
    }

    @PatchMapping("/password")
    @org.springframework.transaction.annotation.Transactional
    public ResponseEntity<?> changePassword(@AuthenticationPrincipal JwtClaims claims, @Valid @RequestBody ChangePasswordRequest request) {
        User user = userRepository.findById(claims.userId()).orElse(null);
        if (user == null) return ResponseEntity.notFound().build();
        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) return ResponseEntity.badRequest().body(Map.of("message", "Mật khẩu hiện tại không đúng."));
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);
        return ResponseEntity.noContent().build();
    }

    private boolean safeAvatarUrl(String value, UUID userId) {
        if (value.matches(java.util.regex.Pattern.quote(userId.toString()) + "/[0-9a-fA-F-]{36}\\.(jpg|png|webp)")) return true;
        if (value.length() <= 500_000 && value.matches("^data:image/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$")) return true;
        try {
            java.net.URI uri = java.net.URI.create(value);
            return "https".equalsIgnoreCase(uri.getScheme()) && uri.getHost() != null && uri.getUserInfo() == null;
        } catch (IllegalArgumentException ex) { return false; }
    }
}
