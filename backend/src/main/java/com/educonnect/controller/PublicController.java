package com.educonnect.controller;

import com.educonnect.entity.Course;
import com.educonnect.entity.CourseLevel;
import com.educonnect.entity.CourseOrder;
import com.educonnect.entity.Lesson;
import com.educonnect.repository.CourseLevelRepository;
import com.educonnect.repository.CourseOrderRepository;
import com.educonnect.repository.CourseRepository;
import com.educonnect.repository.LessonRepository;
import com.educonnect.repository.LevelLessonRepository;
import com.educonnect.repository.ScheduleSlotRepository;
import com.educonnect.service.EmailService;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestTemplate;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/public")
public class PublicController {

    private final CourseLevelRepository courseLevelRepository;
    private final CourseRepository courseRepository;
    private final LessonRepository lessonRepository;
    private final LevelLessonRepository levelLessonRepository;
    private final ScheduleSlotRepository scheduleSlotRepository;
    private final CourseOrderRepository courseOrderRepository;
    private final EmailService emailService;
    private final RestTemplate restTemplate = new RestTemplate();

    @Value("${app.stripe.secret-key:}")
    private String stripeSecretKey;

    public PublicController(
        CourseLevelRepository courseLevelRepository,
        CourseRepository courseRepository,
        LessonRepository lessonRepository,
        LevelLessonRepository levelLessonRepository,
        ScheduleSlotRepository scheduleSlotRepository,
        CourseOrderRepository courseOrderRepository,
        EmailService emailService
    ) {
        this.courseLevelRepository = courseLevelRepository;
        this.courseRepository = courseRepository;
        this.lessonRepository = lessonRepository;
        this.levelLessonRepository = levelLessonRepository;
        this.scheduleSlotRepository = scheduleSlotRepository;
        this.courseOrderRepository = courseOrderRepository;
        this.emailService = emailService;
    }

    public record PublicLevelItem(
        UUID id,
        String name,
        String targetRange,
        String description,
        long lessonCount
    ) {}

    public record PublicDemoLesson(
        UUID id,
        String unitTitle,
        String title,
        String slidesJson
    ) {}

    public record PublicCourseItem(
        UUID id,
        String title,
        String description,
        String levelName,
        int totalSessions,
        String startDate,
        String endDate,
        String teacherName,
        long slotCount,
        long lessonCount,
        List<PublicDemoLesson> demoLessons
    ) {}

    public record PublicCatalogResponse(
        List<PublicLevelItem> levels,
        List<PublicCourseItem> courses
    ) {}

    public record InquiryRequest(
        String fullName,
        String contact,
        String courseTitle,
        String message
    ) {}

    @GetMapping("/catalog")
    @Transactional(readOnly = true)
    public PublicCatalogResponse getCatalog() {
        List<PublicLevelItem> levels = courseLevelRepository.findAllByOrderByCreatedAtAsc().stream()
            .map(l -> new PublicLevelItem(
                l.getId(),
                l.getName(),
                l.getTargetRange(),
                l.getDescription(),
                levelLessonRepository.countByLevelId(l.getId())
            ))
            .toList();

        List<PublicCourseItem> courses = courseRepository.findAll().stream()
            .map((Course c) -> {
                List<Lesson> lessons = lessonRepository.findByCourseIdOrderByOrderIndexAsc(c.getId());
                List<PublicDemoLesson> demoLessons = lessons.stream()
                    .limit(2)
                    .map(l -> new PublicDemoLesson(
                        l.getId(),
                        l.getUnitTitle(),
                        l.getTitle(),
                        l.getSlidesJson()
                    ))
                    .toList();
                return new PublicCourseItem(
                    c.getId(),
                    c.getTitle(),
                    c.getDescription(),
                    c.getLevelName(),
                    c.getTotalSessions(),
                    c.getStartDate() != null ? c.getStartDate().toString() : null,
                    c.getEndDate() != null ? c.getEndDate().toString() : null,
                    c.getTeacher() != null ? c.getTeacher().getFullName() : "Chưa phân công",
                    scheduleSlotRepository.countByCourseId(c.getId()),
                    lessons.size(),
                    demoLessons
                );
            })
            .toList();

        return new PublicCatalogResponse(levels, courses);
    }

    @PostMapping("/inquiries")
    public ResponseEntity<Map<String, Object>> submitInquiry(@RequestBody InquiryRequest request) {
        String name = request.fullName() != null && !request.fullName().isBlank()
            ? request.fullName().trim()
            : "Học viên";
        return ResponseEntity.ok(Map.of(
            "status", "RECEIVED",
            "timestamp", Instant.now().toString(),
            "reply", "Cảm ơn " + name + "! Tư vấn viên EduConnect đã nhận được yêu cầu và sẽ liên hệ cấp quyền tài khoản học viên cho bạn trong thời gian sớm nhất."
        ));
    }

    public record CreateOrderRequest(
        String courseId,
        String courseTitle,
        String fullName,
        String email,
        String phone,
        String note,
        Long amount,
        String paymentRef
    ) {}

    @PostMapping("/orders")
    public ResponseEntity<Map<String, Object>> createOrder(@RequestBody CreateOrderRequest request) {
        if (request.fullName() == null || request.fullName().isBlank() || request.email() == null || request.email().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Vui lòng nhập đầy đủ họ tên và email."));
        }
        UUID parsedCourseId = null;
        if (request.courseId() != null && !request.courseId().isBlank()) {
            try { parsedCourseId = UUID.fromString(request.courseId().trim()); } catch (IllegalArgumentException ignored) {}
        }
        String courseTitle = request.courseTitle() != null && !request.courseTitle().isBlank()
            ? request.courseTitle().trim()
            : "Khóa học EduConnect";
        long amount = request.amount() != null && request.amount() > 0 ? request.amount() : 4500000L;
        CourseOrder saved = courseOrderRepository.save(new CourseOrder(
            parsedCourseId,
            courseTitle,
            request.fullName().trim(),
            request.email().trim().toLowerCase(),
            request.phone() != null ? request.phone().trim() : null,
            request.note() != null ? request.note().trim() : null,
            amount,
            request.paymentRef() != null ? request.paymentRef().trim() : null
        ));
        return ResponseEntity.ok(Map.of(
            "orderId", saved.getId(),
            "status", saved.getStatus(),
            "message", "Đã gửi đơn mua khóa học! Quản trị viên sẽ duyệt và cấp tài khoản đăng nhập cho bạn."
        ));
    }

    // --- Stripe Test Mode Checkout ---

    public record StripeCreateRequest(
        String courseId,
        String courseTitle,
        String fullName,
        String email,
        String phone,
        String note,
        Long amount,
        String originUrl
    ) {}

    public record StripeVerifyRequest(String sessionId) {}

    @PostMapping("/stripe/create-session")
    public ResponseEntity<Map<String, Object>> createStripeSession(@RequestBody StripeCreateRequest request) {
        if (stripeSecretKey == null || stripeSecretKey.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of(
                "message", "Backend chưa cấu hình app.stripe.secret-key trong application-local.properties."
            ));
        }
        if (request.fullName() == null || request.fullName().isBlank() || request.email() == null || request.email().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Vui lòng nhập đầy đủ họ tên và email."));
        }

        String courseTitle = request.courseTitle() != null && !request.courseTitle().isBlank()
            ? request.courseTitle().trim()
            : "Khóa học EduConnect";
        long amount = request.amount() != null && request.amount() > 0 ? request.amount() : 4500000L;
        String origin = request.originUrl() != null && !request.originUrl().isBlank()
            ? request.originUrl().trim().replaceAll("/+$", "")
            : "http://localhost:5173";

        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(stripeSecretKey.trim());
        headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);

        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("mode", "payment");
        form.add("line_items[0][price_data][currency]", "vnd");
        form.add("line_items[0][price_data][unit_amount]", String.valueOf(amount));
        form.add("line_items[0][price_data][product_data][name]", courseTitle);
        form.add("line_items[0][quantity]", "1");
        form.add("customer_email", request.email().trim().toLowerCase());
        form.add("success_url", origin + "/?stripe_session_id={CHECKOUT_SESSION_ID}");
        form.add("cancel_url", origin + "/?stripe_cancel=1");
        if (request.courseId() != null && !request.courseId().isBlank()) {
            form.add("metadata[courseId]", request.courseId().trim());
        }
        form.add("metadata[courseTitle]", courseTitle);
        form.add("metadata[fullName]", request.fullName().trim());
        form.add("metadata[email]", request.email().trim().toLowerCase());
        if (request.phone() != null) form.add("metadata[phone]", request.phone().trim());
        if (request.note() != null) form.add("metadata[note]", request.note().trim());

        try {
            JsonNode session = restTemplate.postForObject(
                "https://api.stripe.com/v1/checkout/sessions",
                new HttpEntity<>(form, headers),
                JsonNode.class
            );
            if (session == null || session.path("url").asText("").isBlank()) {
                return ResponseEntity.internalServerError().body(Map.of("message", "Stripe không trả về đường dẫn thanh toán."));
            }
            return ResponseEntity.ok(Map.of(
                "sessionId", session.path("id").asText(),
                "checkoutUrl", session.path("url").asText()
            ));
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of(
                "message", "Không tạo được phiên Stripe Checkout: " + ex.getMessage()
            ));
        }
    }

    @PostMapping("/stripe/verify")
    @Transactional
    public ResponseEntity<Map<String, Object>> verifyStripeSession(@RequestBody StripeVerifyRequest request) {
        if (stripeSecretKey == null || stripeSecretKey.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of(
                "paid", false,
                "message", "Backend chưa cấu hình app.stripe.secret-key."
            ));
        }
        String sessionId = request.sessionId() != null ? request.sessionId().trim() : "";
        if (sessionId.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("paid", false, "message", "Thiếu sessionId."));
        }

        CourseOrder existing = courseOrderRepository.findByPaymentRef(sessionId).orElse(null);
        if (existing != null) {
            return ResponseEntity.ok(Map.of(
                "paid", true,
                "orderId", existing.getId(),
                "courseTitle", existing.getCourseTitle(),
                "email", existing.getEmail(),
                "message", "Thanh toán Stripe thành công! Đơn đăng ký của bạn đang chờ Admin duyệt & cấp tài khoản."
            ));
        }

        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setBearerAuth(stripeSecretKey.trim());
            JsonNode session = restTemplate.exchange(
                "https://api.stripe.com/v1/checkout/sessions/" + sessionId,
                HttpMethod.GET,
                new HttpEntity<>(headers),
                JsonNode.class
            ).getBody();

            if (session == null || !"paid".equalsIgnoreCase(session.path("payment_status").asText(""))) {
                return ResponseEntity.badRequest().body(Map.of(
                    "paid", false,
                    "message", "Giao dịch Stripe chưa hoàn tất thanh toán."
                ));
            }

            JsonNode meta = session.path("metadata");
            UUID courseId = null;
            String courseIdRaw = meta.path("courseId").asText("");
            if (!courseIdRaw.isBlank()) {
                try { courseId = UUID.fromString(courseIdRaw); } catch (IllegalArgumentException ignored) {}
            }
            String courseTitle = meta.path("courseTitle").asText("Khóa học EduConnect");
            if (courseId == null && courseTitle != null && !courseTitle.isBlank()) {
                String normalizedTitle = courseTitle.trim();
                courseId = courseRepository.findAll().stream()
                    .filter(c -> c.getTitle() != null && c.getTitle().trim().equalsIgnoreCase(normalizedTitle))
                    .map(Course::getId)
                    .findFirst()
                    .orElse(null);
            }
            String fullName = meta.path("fullName").asText("Học viên");
            String email = meta.path("email").asText(session.path("customer_details").path("email").asText("")).trim().toLowerCase();
            String phone = meta.path("phone").asText(null);
            String note = meta.path("note").asText(null);
            long amount = session.path("amount_total").asLong(4500000L);

            CourseOrder saved = courseOrderRepository.save(new CourseOrder(
                courseId,
                courseTitle,
                fullName,
                email,
                phone,
                note,
                amount,
                sessionId
            ));

            String formattedAmount = String.format("%,d", amount).replace(',', '.');
            String emailError = emailService.sendEmailWithError(
                saved.getEmail(),
                "[EduConnect] Xác nhận thanh toán khóa học: " + saved.getCourseTitle(),
                "Chào " + saved.getFullName() + ",\n\n"
                    + "EduConnect đã nhận được thanh toán thành công qua Stripe cho khóa học:\n"
                    + "- Khóa học: " + saved.getCourseTitle() + "\n"
                    + "- Học phí: " + formattedAmount + " đ\n"
                    + "- Mã giao dịch: " + sessionId + "\n\n"
                    + "Đơn đăng ký của bạn đang chờ Quản trị viên duyệt. Ngay sau khi duyệt, hệ thống sẽ gửi thông tin tài khoản & mật khẩu đăng nhập về email này.\n\n"
                    + "Trân trọng,\nĐội ngũ EduConnect"
            );

            return ResponseEntity.ok(Map.of(
                "paid", true,
                "orderId", saved.getId(),
                "courseTitle", saved.getCourseTitle(),
                "email", saved.getEmail(),
                "emailSent", emailError == null,
                "emailError", emailError != null ? emailError : "",
                "message", "Thanh toán Stripe thành công! Đơn mua khóa \"" + saved.getCourseTitle() + "\" đang chờ Admin duyệt và cấp tài khoản vào email " + saved.getEmail() + "."
            ));
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(Map.of(
                "paid", false,
                "message", "Không xác minh được giao dịch Stripe: " + ex.getMessage()
            ));
        }
    }
}
