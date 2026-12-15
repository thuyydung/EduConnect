package com.educonnect.service;

import com.educonnect.repository.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

/** Pending links live only on this server. A restart requires a new link, never a fallback chat. */
@Service
public class TelegramLinkService {
    private static final Duration LIFETIME = Duration.ofMinutes(10);
    private final TelegramNotificationService telegram;
    private final UserRepository users;
    private final Clock clock;
    private final Map<UUID, Pending> pending = new HashMap<>();
    private long nextUpdate;

    public record Link(String botUsername, String nonce, Instant expiresAt) {}
    private record Pending(Link link, String chatId) {}

    @Autowired
    public TelegramLinkService(TelegramNotificationService telegram, UserRepository users) {
        this(telegram, users, Clock.systemUTC());
    }

    TelegramLinkService(TelegramNotificationService telegram, UserRepository users, Clock clock) {
        this.telegram = telegram;
        this.users = users;
        this.clock = clock;
    }

    public Link begin(UUID userId) {
        String bot = telegram.getBotUsername();
        if (bot == null) throw new IllegalArgumentException("Chưa thể kết nối với bot Telegram. Vui lòng thử lại sau.");
        synchronized (pending) {
            pending.values().removeIf(p -> !clock.instant().isBefore(p.link().expiresAt()));
            Link link = new Link(bot, UUID.randomUUID().toString(), clock.instant().plus(LIFETIME));
            pending.put(userId, new Pending(link, null));
            return link;
        }
    }

    public boolean confirm(UUID userId, String nonce) {
        boolean poll;
        synchronized (pending) {
            poll = current(userId, nonce).chatId() == null;
        }
        if (poll) readUpdates();
        synchronized (pending) {
            Pending request = current(userId, nonce);
            if (request.chatId() == null) return false;
            if (users.updateTelegramLink(userId, request.chatId(), OffsetDateTime.now(clock)) != 1) {
                throw new EntityNotFoundException();
            }
            pending.remove(userId);
            return true;
        }
    }

    public void disconnect(UUID userId) {
        synchronized (pending) {
            pending.remove(userId);
            if (users.updateTelegramLink(userId, null, null) != 1) throw new EntityNotFoundException();
        }
    }

    private Pending current(UUID userId, String nonce) {
        Pending request = pending.get(userId);
        if (request == null || !request.link().nonce().equals(nonce) || !clock.instant().isBefore(request.link().expiresAt())) {
            throw new IllegalArgumentException("Liên kết đã hết hạn hoặc đã được thay thế. Vui lòng tạo liên kết mới.");
        }
        return request;
    }

    // getUpdates has one shared cursor per bot. Collect all outstanding starts before advancing it.
    private synchronized void readUpdates() {
        for (int page = 0; page < 3; page++) {
            JsonNode batch = telegram.updates(nextUpdate);
            if (batch == null) {
                throw new IllegalArgumentException("Không đọc được phản hồi từ Telegram. Hãy thử lại hoặc liên hệ quản trị viên.");
            }
            synchronized (pending) {
                Map<String, UUID> owners = new HashMap<>();
                pending.forEach((id, request) -> owners.put("/start " + request.link().nonce(), id));
                for (JsonNode update : batch) {
                    nextUpdate = Math.max(nextUpdate, update.path("update_id").asLong(-1) + 1);
                    JsonNode msg = update.path("message");
                    UUID owner = owners.get(msg.path("text").asText(""));
                    if (owner == null || !"private".equals(msg.path("chat").path("type").asText())) continue;
                    long chat = msg.path("chat").path("id").asLong();
                    if (chat <= 0 || chat != msg.path("from").path("id").asLong() || msg.path("from").path("is_bot").asBoolean()) continue;
                    Pending request = pending.get(owner);
                    if (request == null) continue;
                    if (request.chatId() != null && !request.chatId().equals(Long.toString(chat))) {
                        pending.remove(owner); // The same link appeared in more than one conversation.
                    } else {
                        pending.put(owner, new Pending(request.link(), Long.toString(chat)));
                    }
                }
            }
            if (batch.size() < 100) break;
        }
    }
}
