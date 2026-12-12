package com.educonnect.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class TelegramNotificationService {

    private static final Logger log = LoggerFactory.getLogger(TelegramNotificationService.class);

    @Value("${app.telegram.bot-token:}")
    private String botToken;

    @Value("${app.telegram.bot-username:educonnect_nhaclich_bot}")
    private String botUsername;

    private volatile String resolvedBotUsername;

    private final HttpClient httpClient = HttpClient.newBuilder()
        .connectTimeout(Duration.ofSeconds(6))
        .build();

    public boolean isConfigured() {
        return botToken != null && !botToken.isBlank();
    }

    public String getBotUsername() {
        if (resolvedBotUsername != null && !resolvedBotUsername.isBlank()) {
            return resolvedBotUsername;
        }
        if (isConfigured()) {
            try {
                HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.telegram.org/bot" + botToken.trim() + "/getMe"))
                    .timeout(Duration.ofSeconds(6))
                    .GET()
                    .build();
                HttpResponse<String> res = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
                if (res.statusCode() >= 200 && res.statusCode() < 300) {
                    Matcher m = Pattern.compile("\"username\"\\s*:\\s*\"([^\"]+)\"").matcher(res.body());
                    if (m.find()) {
                        resolvedBotUsername = m.group(1);
                        return resolvedBotUsername;
                    }
                }
            } catch (Exception ex) {
                log.warn("Could not resolve Telegram bot username via getMe: {}", ex.getMessage());
            }
        }
        return botUsername;
    }

    public boolean sendMessage(String chatId, String text) {
        if (!isConfigured() || chatId == null || chatId.isBlank()) {
            return false;
        }
        try {
            String payload = "{\"chat_id\":\"" + escapeJson(chatId.trim())
                + "\",\"text\":\"" + escapeJson(text) + "\",\"parse_mode\":\"HTML\"}";

            HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create("https://api.telegram.org/bot" + botToken.trim() + "/sendMessage"))
                .timeout(Duration.ofSeconds(8))
                .header("Content-Type", "application/json; charset=UTF-8")
                .POST(HttpRequest.BodyPublishers.ofString(payload, StandardCharsets.UTF_8))
                .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                return true;
            }
            log.warn("Telegram API returned status {} for chatId {}: {}", response.statusCode(), chatId, response.body());
            return false;
        } catch (Exception ex) {
            log.warn("Failed to send Telegram message to {}: {}", chatId, ex.getMessage());
            return false;
        }
    }

    public String syncChatIdForUser(UUID userId) {
        if (!isConfigured() || userId == null) {
            return null;
        }
        try {
            HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create("https://api.telegram.org/bot" + botToken.trim() + "/getUpdates?limit=50"))
                .timeout(Duration.ofSeconds(8))
                .GET()
                .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                return null;
            }
            String body = response.body();
            String marker = "/start " + userId;
            int idx = body.lastIndexOf(marker);
            if (idx < 0) return null;
            String before = body.substring(0, idx);
            Matcher m = Pattern.compile("\"chat\"\\s*:\\s*\\{\\s*\"id\"\\s*:\\s*(-?\\d+)").matcher(before);
            String foundChatId = null;
            while (m.find()) {
                foundChatId = m.group(1);
            }
            return foundChatId;
        } catch (Exception ex) {
            log.warn("Failed to sync Telegram getUpdates for user {}: {}", userId, ex.getMessage());
            return null;
        }
    }

    private String escapeJson(String input) {
        if (input == null) return "";
        return input
            .replace("\\", "\\\\")
            .replace("\"", "\\\"")
            .replace("\n", "\\n")
            .replace("\r", "");
    }
}
