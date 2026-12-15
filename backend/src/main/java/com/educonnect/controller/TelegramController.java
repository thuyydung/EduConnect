package com.educonnect.controller;

import com.educonnect.entity.User;
import com.educonnect.repository.UserRepository;
import com.educonnect.security.JwtService.JwtClaims;
import com.educonnect.service.TelegramLinkService;
import com.educonnect.service.TelegramNotificationService;
import jakarta.persistence.EntityNotFoundException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/telegram")
@PreAuthorize("hasAnyRole('PARENT', 'STUDENT')")
public class TelegramController {
    private final UserRepository users;
    private final TelegramNotificationService telegram;
    private final TelegramLinkService links;

    public TelegramController(UserRepository users, TelegramNotificationService telegram, TelegramLinkService links) {
        this.users = users;
        this.telegram = telegram;
        this.links = links;
    }

    public record Settings(boolean configured, boolean connected, boolean needsVerification) {}
    public record Confirm(@NotBlank String nonce) {}
    public record Delivery(boolean sent) {}

    @GetMapping
    public Settings settings(@AuthenticationPrincipal JwtClaims claims) {
        User user = users.findById(claims.userId()).orElseThrow(EntityNotFoundException::new);
        boolean connected = user.getVerifiedTelegramChatId() != null;
        boolean legacy = !connected && user.getTelegramChatId() != null && !user.getTelegramChatId().isBlank();
        return new Settings(telegram.isConfigured(), connected, legacy);
    }

    @PostMapping("/link")
    public ResponseEntity<TelegramLinkService.Link> begin(@AuthenticationPrincipal JwtClaims claims) {
        requireBot();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(links.begin(claims.userId()));
    }

    @PostMapping("/sync")
    public Settings confirm(@AuthenticationPrincipal JwtClaims claims, @Valid @RequestBody Confirm request) {
        requireBot();
        if (!links.confirm(claims.userId(), request.nonce())) {
            throw new IllegalArgumentException("Chưa thấy xác nhận trên Telegram. Hãy mở liên kết mới nhất, bấm Start rồi thử lại.");
        }
        return new Settings(true, true, false);
    }

    @DeleteMapping
    public Settings disconnect(@AuthenticationPrincipal JwtClaims claims) {
        links.disconnect(claims.userId());
        return new Settings(telegram.isConfigured(), false, false);
    }

    @PostMapping("/test")
    public Delivery test(@AuthenticationPrincipal JwtClaims claims) {
        requireBot();
        User user = users.findById(claims.userId()).orElseThrow(EntityNotFoundException::new);
        String chatId = user.getVerifiedTelegramChatId();
        if (chatId == null) throw new IllegalArgumentException("Vui lòng kết nối Telegram trước khi gửi thử.");
        return new Delivery(telegram.sendPlainText(chatId, "EduConnect • Đây là tin nhắn kiểm tra kết nối Telegram của bạn."));
    }

    private void requireBot() {
        if (!telegram.isConfigured()) throw new IllegalArgumentException("Hệ thống chưa cấu hình bot Telegram.");
    }
}
