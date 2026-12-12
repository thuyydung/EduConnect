package com.educonnect.service;

import com.educonnect.entity.ScheduleSlot;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.time.Duration;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.net.ssl.SSLContext;
import javax.net.ssl.TrustManagerFactory;

@Service
public class TelegramNotificationService {

    private static final Logger log = LoggerFactory.getLogger(TelegramNotificationService.class);

    @Value("${app.telegram.bot-token:}")
    private String botToken;

    @Value("${app.telegram.bot-username:educonnect_nhaclich_bot}")
    private String botUsername;

    private volatile String resolvedBotUsername;

    private final HttpClient httpClient = buildHttpClient();

    private HttpClient buildHttpClient() {
        HttpClient.Builder builder = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(6));
        try {
            KeyStore ks = KeyStore.getInstance("Windows-ROOT");
            ks.load(null, null);
            TrustManagerFactory tmf = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm());
            tmf.init(ks);
            SSLContext sslContext = SSLContext.getInstance("TLS");
            sslContext.init(null, tmf.getTrustManagers(), null);
            builder.sslContext(sslContext);
        } catch (Exception ignored) {
            // Non-Windows or unavailable Windows-ROOT; use default JVM truststore.
        }
        return builder.build();
    }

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
            String searchArea = idx >= 0 ? body.substring(0, idx) : body;
            Matcher m = Pattern.compile("\"chat\"\\s*:\\s*\\{\\s*\"id\"\\s*:\\s*(-?\\d+)").matcher(searchArea);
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

    /**
     * Builds the standardized class reminder message for both Telegram (HTML) and in-app notifications.
     */
    public String buildClassReminderMessage(ScheduleSlot slot, boolean html) {
        String studentName = slot.getStudent() != null && slot.getStudent().getFullName() != null
            ? slot.getStudent().getFullName()
            : "Học viên";
        String courseTitle = slot.getCourse() != null && slot.getCourse().getTitle() != null
            ? slot.getCourse().getTitle()
            : "Khóa học EduConnect";
        String startTime = slot.getStartTime() != null ? slot.getStartTime().toString().substring(0, 5) : "--:--";
        String endTime = slot.getEndTime() != null ? slot.getEndTime().toString().substring(0, 5) : "--:--";

        if (html) {
            studentName = escapeHtml(studentName);
            courseTitle = escapeHtml(courseTitle);
        }

        String bOpen = html ? "<b>" : "";
        String bClose = html ? "</b>" : "";

        return "⏰ ⏰ ⏰ " + bOpen + "[THÔNG BÁO NHẮC LỊCH HỌC]" + bClose + " ⏰ ⏰ ⏰\n"
            + "EduConnect xin phép được nhắc lịch học của học viên có buổi học " + bOpen + "ngày hôm nay" + bClose + " như sau\n"
            + "✅ " + bOpen + "Thông tin học của bạn:" + bClose + "\n"
            + "Hôm nay bạn " + bOpen + studentName + bClose + " có buổi học môn " + bOpen + courseTitle + bClose
            + " vào lúc " + bOpen + startTime + " - " + endTime + bClose + ".\n"
            + "💻 Học viên chuẩn bị thiết bị, tài khoản đăng nhập EduConnect và " + bOpen + "vào lớp sớm 5 phút" + bClose + " nhé ạ!\n\n"
            + "📌 " + bOpen + "LƯU Ý:" + bClose + " Trong quá trình vào lớp nếu gặp vấn đề về kĩ thuật vui lòng nhắn tin cho thầy cô quản lý lớp để được hỗ trợ kịp thời ạ.\n\n"
            + "📞 Nếu có bất cứ vấn đề gì cần hỗ trợ, vui lòng liên hệ với " + bOpen + "Quản lý lớp" + bClose + " hoặc "
            + bOpen + "hotline 0862 663 466" + bClose + " để được hỗ trợ kịp thời.\n"
            + "❤️ EduConnect xin cảm ơn!";
    }

    private String escapeHtml(String input) {
        if (input == null) return "";
        return input
            .replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;");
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
