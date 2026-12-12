package com.educonnect.controller;

import com.educonnect.entity.Course;
import com.educonnect.entity.CourseLevel;
import com.educonnect.entity.Lesson;
import com.educonnect.repository.CourseLevelRepository;
import com.educonnect.repository.CourseRepository;
import com.educonnect.repository.LessonRepository;
import com.educonnect.repository.LevelLessonRepository;
import com.educonnect.repository.ScheduleSlotRepository;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.time.Instant;
import java.util.Enumeration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequestMapping("/api/public")
public class PublicController {

    private final CourseLevelRepository courseLevelRepository;
    private final CourseRepository courseRepository;
    private final LessonRepository lessonRepository;
    private final LevelLessonRepository levelLessonRepository;
    private final ScheduleSlotRepository scheduleSlotRepository;

    public PublicController(
        CourseLevelRepository courseLevelRepository,
        CourseRepository courseRepository,
        LessonRepository lessonRepository,
        LevelLessonRepository levelLessonRepository,
        ScheduleSlotRepository scheduleSlotRepository
    ) {
        this.courseLevelRepository = courseLevelRepository;
        this.courseRepository = courseRepository;
        this.lessonRepository = lessonRepository;
        this.levelLessonRepository = levelLessonRepository;
        this.scheduleSlotRepository = scheduleSlotRepository;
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
                    c.getTeacher().getFullName(),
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

    // --- MoMo QR Payment Simulation ---

    private static class MomoSession {
        final String paymentId;
        final String courseTitle;
        final long amount;
        final String studentName;
        volatile String status; // PENDING | PAID
        volatile String paidAt;

        MomoSession(String paymentId, String courseTitle, long amount, String studentName) {
            this.paymentId = paymentId;
            this.courseTitle = courseTitle;
            this.amount = amount;
            this.studentName = studentName;
            this.status = "PENDING";
        }
    }

    private final Map<String, MomoSession> momoSessions = new ConcurrentHashMap<>();

    public record CreateMomoRequest(String courseTitle, Long amount, String studentName) {}

    @PostMapping("/momo/create")
    public ResponseEntity<Map<String, Object>> createMomoPayment(@RequestBody CreateMomoRequest request) {
        String paymentId = "MOMO-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        String courseTitle = request.courseTitle() != null ? request.courseTitle() : "Khóa học EduConnect";
        long amount = request.amount() != null && request.amount() > 0 ? request.amount() : 4500000L;
        String studentName = request.studentName() != null ? request.studentName() : "Học viên";

        MomoSession session = new MomoSession(paymentId, courseTitle, amount, studentName);
        momoSessions.put(paymentId, session);

        String lanIp = detectLanIpv4();
        String confirmUrl = "http://" + lanIp + ":8080/api/public/momo/confirm/" + paymentId;

        return ResponseEntity.ok(Map.of(
            "paymentId", paymentId,
            "status", session.status,
            "amount", amount,
            "courseTitle", courseTitle,
            "confirmUrl", confirmUrl,
            "lanIp", lanIp
        ));
    }

    @GetMapping("/momo/status/{paymentId}")
    public ResponseEntity<Map<String, Object>> getMomoStatus(@PathVariable String paymentId) {
        MomoSession session = momoSessions.get(paymentId);
        if (session == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(Map.of(
            "paymentId", session.paymentId,
            "status", session.status,
            "amount", session.amount,
            "paidAt", session.paidAt != null ? session.paidAt : ""
        ));
    }

    @PostMapping("/momo/confirm/{paymentId}")
    public ResponseEntity<Map<String, Object>> confirmMomoPost(@PathVariable String paymentId) {
        MomoSession session = momoSessions.get(paymentId);
        if (session == null) {
            return ResponseEntity.notFound().build();
        }
        session.status = "PAID";
        session.paidAt = Instant.now().toString();
        return ResponseEntity.ok(Map.of(
            "paymentId", session.paymentId,
            "status", session.status,
            "paidAt", session.paidAt
        ));
    }

    @GetMapping(value = "/momo/confirm/{paymentId}", produces = MediaType.TEXT_HTML_VALUE + ";charset=UTF-8")
    public ResponseEntity<String> confirmMomoFromPhone(@PathVariable String paymentId) {
        MomoSession session = momoSessions.get(paymentId);
        if (session == null) {
            return ResponseEntity.ok("<html><body style='font-family:sans-serif;text-align:center;padding:40px'><h2>Không tìm thấy giao dịch</h2></body></html>");
        }
        session.status = "PAID";
        session.paidAt = Instant.now().toString();
        String formattedAmount = String.format("%,d", session.amount).replace(',', '.');
        String html = """
            <!DOCTYPE html>
            <html lang="vi">
            <head>
              <meta charset="UTF-8" />
              <meta name="viewport" content="width=device-width, initial-scale=1.0" />
              <title>MoMo · Thanh toán thành công</title>
            </head>
            <body style="margin:0;background:#f8f0f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:20px;">
              <div style="background:#fff;border-radius:20px;max-width:380px;width:100%;padding:28px;box-shadow:0 12px 32px rgba(165,0,100,0.14);text-align:center;">
                <div style="width:64px;height:64px;border-radius:50%;background:#a50064;color:#fff;font-size:30px;line-height:64px;margin:0 auto 14px;font-weight:bold;">✓</div>
                <div style="color:#a50064;font-weight:700;font-size:13px;letter-spacing:0.6px;text-transform:uppercase;">Ví MoMo · EduConnect</div>
                <h1 style="margin:8px 0 6px;font-size:22px;color:#111827;">Thanh toán thành công!</h1>
                <p style="margin:0 0 20px;font-size:13px;color:#6b7280;">Hệ thống trên máy tính đã tự động ghi nhận giao dịch của bạn.</p>
                <div style="background:#fdf2f8;border:1px solid #fbcfe8;border-radius:14px;padding:16px;text-align:left;font-size:13px;color:#374151;">
                  <div style="margin-bottom:8px;"><strong>Mã giao dịch:</strong> %s</div>
                  <div style="margin-bottom:8px;"><strong>Khóa học:</strong> %s</div>
                  <div style="margin-bottom:8px;"><strong>Học viên:</strong> %s</div>
                  <div style="font-size:16px;color:#a50064;"><strong>Số tiền:</strong> %s đ</div>
                </div>
                <p style="margin:18px 0 0;font-size:12px;color:#9ca3af;">Bạn có thể đóng trang này và quay lại màn hình EduConnect.</p>
              </div>
            </body>
            </html>
            """.formatted(session.paymentId, session.courseTitle, session.studentName, formattedAmount);
        return ResponseEntity.ok(html);
    }

    private String detectLanIpv4() {
        try {
            Enumeration<NetworkInterface> interfaces = NetworkInterface.getNetworkInterfaces();
            while (interfaces.hasMoreElements()) {
                NetworkInterface ni = interfaces.nextElement();
                if (!ni.isUp() || ni.isLoopback() || ni.isVirtual()) continue;
                Enumeration<InetAddress> addrs = ni.getInetAddresses();
                while (addrs.hasMoreElements()) {
                    InetAddress addr = addrs.nextElement();
                    if (addr instanceof Inet4Address && !addr.isLoopbackAddress() && addr.isSiteLocalAddress()) {
                        return addr.getHostAddress();
                    }
                }
            }
            return InetAddress.getLocalHost().getHostAddress();
        } catch (Exception e) {
            return "localhost";
        }
    }
}
