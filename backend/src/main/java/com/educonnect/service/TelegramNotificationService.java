package com.educonnect.service;

import com.educonnect.entity.ScheduleSlot;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Map;
import javax.net.ssl.SSLContext;
import javax.net.ssl.TrustManagerFactory;

@Service
public class TelegramNotificationService {

    private static final Logger log = LoggerFactory.getLogger(TelegramNotificationService.class);

    private final String botToken;
    private final ObjectMapper mapper;
    private final HttpClient httpClient;
    private volatile String resolvedBotUsername;

    @Autowired
    public TelegramNotificationService(@Value("${app.telegram.bot-token:}") String botToken, ObjectMapper mapper) {
        this(botToken, mapper, buildHttpClient());
    }

    TelegramNotificationService(String botToken, ObjectMapper mapper, HttpClient httpClient) {
        this.botToken = botToken == null ? "" : botToken.trim();
        this.mapper = mapper;
        this.httpClient = httpClient;
    }

    private static HttpClient buildHttpClient() {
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
        return !botToken.isBlank();
    }

    // Never put a linking nonce into a URL for a bot whose identity we have not verified.
    public String getBotUsername() {
        if (resolvedBotUsername != null) return resolvedBotUsername;
        JsonNode bot = call("getMe", Map.of());
        if (bot == null || !bot.path("is_bot").asBoolean()) return null;
        String username = bot.path("username").asText("");
        if (!username.matches("[A-Za-z0-9_]{1,32}")) return null;
        resolvedBotUsername = username;
        return username;
    }

    JsonNode updates(long offset) {
        JsonNode updates = call("getUpdates", Map.of("offset", offset, "limit", 100, "timeout", 1));
        return updates != null && updates.isArray() ? updates : null;
    }

    public boolean sendMessage(String chatId, String text) {
        return send(chatId, text, true);
    }

    public boolean sendPlainText(String chatId, String text) {
        return send(chatId, text, false);
    }

    private boolean send(String chatId, String text, boolean html) {
        if (chatId == null || !chatId.matches("[1-9][0-9]{0,15}") || text == null || text.isBlank()) return false;
        if (!html && text.length() > 4096) {
            int end = Character.isHighSurrogate(text.charAt(4094)) ? 4094 : 4095;
            text = text.substring(0, end) + "…";
        }
        var payload = mapper.createObjectNode().put("chat_id", chatId).put("text", text);
        if (html) payload.put("parse_mode", "HTML");
        return call("sendMessage", payload) != null;
    }

    private JsonNode call(String method, Object payload) {
        if (!isConfigured()) return null;
        try {
            HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create("https://api.telegram.org/bot" + botToken + "/" + method))
                .timeout(Duration.ofSeconds(8))
                .header("Content-Type", "application/json; charset=UTF-8")
                .POST(HttpRequest.BodyPublishers.ofByteArray(mapper.writeValueAsBytes(payload)))
                .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (response.statusCode() == 200) {
                JsonNode json = mapper.readTree(response.body());
                if (json != null && json.path("ok").asBoolean() && json.hasNonNull("result")) return json.get("result");
            }
            log.warn("Telegram {} did not succeed (HTTP {})", method, response.statusCode());
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
        } catch (Exception ex) {
            // The URL contains the bot token. Exceptions and response bodies can reveal private data.
            log.warn("Telegram {} failed ({})", method, ex.getClass().getSimpleName());
        }
        return null;
    }

    /**
     * Builds the standardized class reminder message for both Telegram (HTML) and in-app notifications.
     */
    public String buildClassReminderMessage(ScheduleSlot slot, boolean html) {
        LocalDate today = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        return buildClassReminderMessage(slot, today, slot.getStartTime(), slot.getEndTime(), html);
    }

    public String buildClassReminderMessage(ScheduleSlot slot, LocalDate date, LocalTime start, LocalTime end, boolean html) {
        String studentName = slot.getStudent() != null && slot.getStudent().getFullName() != null
            ? slot.getStudent().getFullName()
            : "Học viên";
        String courseTitle = slot.getCourse() != null && slot.getCourse().getTitle() != null
            ? slot.getCourse().getTitle()
            : "Khóa học EduConnect";
        DateTimeFormatter timeFmt = DateTimeFormatter.ofPattern("HH:mm");
        String startTime = start != null ? start.format(timeFmt) : "--:--";
        String endTime = end != null ? end.format(timeFmt) : "--:--";
        LocalDate targetDate = date != null ? date : LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        String dateText = "ngày " + targetDate.getDayOfMonth() + " tháng " + targetDate.getMonthValue() + " năm " + targetDate.getYear();

        if (html) {
            studentName = escapeHtml(studentName);
            courseTitle = escapeHtml(courseTitle);
        }

        String bOpen = html ? "<b>" : "";
        String bClose = html ? "</b>" : "";

        return "⏰ ⏰ ⏰ " + bOpen + "[THÔNG BÁO NHẮC LỊCH HỌC]" + bClose + " ⏰ ⏰ ⏰\n"
            + "EduConnect xin phép được nhắc lịch học của học viên có buổi học " + bOpen + dateText + bClose + " như sau\n"
            + "✅ " + bOpen + "Thông tin học của bạn:" + bClose + "\n"
            + "Vào " + dateText + ", bạn " + bOpen + studentName + bClose + " có buổi học môn " + bOpen + courseTitle + bClose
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

}
