package com.educonnect.controller;

import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestTemplate;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/public/chatbot")
public class ChatbotController {

    private final RestTemplate restTemplate = new RestTemplate();

    @Value("${app.gemini.api-key:}")
    private String geminiApiKey;

    @Value("${app.gemini.model:gemini-3.5-flash-lite}")
    private String geminiModel;

    public record ChatHistoryItem(String sender, String text) {}

    public record ChatbotRequest(
        String message,
        String role,
        String userName,
        String contextSummary,
        List<ChatHistoryItem> history
    ) {}

    @PostMapping
    public ResponseEntity<?> ask(@RequestBody ChatbotRequest request) {
        if (request == null || request.message() == null || request.message().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Nội dung câu hỏi không được để trống."));
        }
        if (geminiApiKey == null || geminiApiKey.isBlank()) {
            return ResponseEntity.ok(Map.of("configured", false));
        }

        String systemPrompt = """
            Bạn là Trợ lý Chăm sóc Khách hàng thông minh của nền tảng học tiếng Anh trực tuyến 1:1 EduConnect.
            Hãy trả lời bằng tiếng Việt tự nhiên, thân thiện, ngắn gọn (2-5 câu), chính xác và hữu ích.
            Thông tin hệ thống EduConnect:
            - Trang chủ có mục Học thử Demo miễn phí (slide, video, bài tập) và đăng ký khóa học qua Stripe; sau khi Admin duyệt, tài khoản & mật khẩu được gửi qua Email.
            - Cổng Học viên: gồm Trang tổng quan, Khóa học của tôi (slide, bài tập tự chấm điểm gửi về Phụ huynh), Chọn lịch học (xếp lịch cho khóa đã mua), Mua thêm khóa học (qua Stripe), Phòng học 1:1 (mở trước giờ bắt đầu 15 phút, tự động ghi hình Record), Thông báo & Tiến độ, Cài đặt tài khoản.
            - Cổng Giáo viên: Phòng dạy 1:1 (mở trước 15 phút), Lịch dạy & Ca mở, Duyệt đơn xin nghỉ & Đánh giá.
            - Cổng Phụ huynh: Thống kê chất lượng, Chuyên cần, Bảng điểm bài tập của con, Nhận xét từ giáo viên, Thông báo điểm mới.
            Vai trò người đang hỏi: %s (Tên: %s).
            Dữ liệu thực tế hiện tại của người dùng:
            %s
            Nếu người dùng hỏi về lịch học, điểm số, khóa học của họ/con họ, hãy dựa vào dữ liệu thực tế ở trên để trả lời chính xác. Không bịa đặt số liệu nếu không có trong dữ liệu.
            """.formatted(
            request.role() == null ? "PUBLIC" : request.role(),
            request.userName() == null ? "Khách" : request.userName(),
            request.contextSummary() == null || request.contextSummary().isBlank() ? "Không có dữ liệu bổ sung." : request.contextSummary()
        );

        List<Map<String, Object>> contents = new ArrayList<>();
        if (request.history() != null) {
            int start = Math.max(0, request.history().size() - 6);
            for (int i = start; i < request.history().size(); i++) {
                ChatHistoryItem item = request.history().get(i);
                if (item.text() == null || item.text().isBlank()) continue;
                String roleName = "user".equalsIgnoreCase(item.sender()) ? "user" : "model";
                contents.add(Map.of(
                    "role", roleName,
                    "parts", List.of(Map.of("text", item.text()))
                ));
            }
        }
        contents.add(Map.of(
            "role", "user",
            "parts", List.of(Map.of("text", request.message().trim()))
        ));

        Map<String, Object> body = Map.of(
            "system_instruction", Map.of("parts", List.of(Map.of("text", systemPrompt))),
            "contents", contents,
            "generationConfig", Map.of(
                "temperature", 0.5,
                "maxOutputTokens", 450
            )
        );

        List<String> modelsToTry = new ArrayList<>();
        if (geminiModel != null && !geminiModel.isBlank()) modelsToTry.add(geminiModel.trim());
        for (String fallback : List.of("gemini-3.5-flash-lite", "gemini-2.5-flash-lite", "gemini-2.5-flash")) {
            if (!modelsToTry.contains(fallback)) modelsToTry.add(fallback);
        }

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        HttpEntity<Map<String, Object>> entity = new HttpEntity<>(body, headers);

        String lastError = "API error";
        for (String model : modelsToTry) {
            String url = "https://generativelanguage.googleapis.com/v1beta/models/"
                + model
                + ":generateContent?key="
                + geminiApiKey.trim();
            try {
                JsonNode res = restTemplate.postForObject(url, entity, JsonNode.class);
                String replyText = res != null
                    ? res.path("candidates").path(0).path("content").path("parts").path(0).path("text").asText("")
                    : "";
                if (replyText != null && !replyText.isBlank()) {
                    return ResponseEntity.ok(Map.of("configured", true, "model", model, "reply", replyText.trim()));
                }
            } catch (Exception ex) {
                lastError = ex.getMessage() == null ? "API error" : ex.getMessage();
            }
        }
        return ResponseEntity.ok(Map.of("configured", true, "error", lastError));
    }
}
