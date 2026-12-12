package com.educonnect.controller;

import com.educonnect.entity.UserRole;
import com.educonnect.repository.SubmissionRepository;
import com.educonnect.repository.UserRepository;
import com.educonnect.repository.ScheduleSlotRepository;
import com.educonnect.repository.ClassSessionRepository;
import com.educonnect.entity.ClassSession;
import com.educonnect.entity.ScheduleSlot;
import com.educonnect.entity.ScheduleStatus;
import com.educonnect.service.SupabaseStorageService;
import com.educonnect.security.JwtService.JwtClaims;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/files")
public class FileController {
    private static final long MAX_BYTES = 20L * 1024 * 1024;
    private static final Set<String> ALLOWED_TYPES = Set.of("image/jpeg", "image/png", "image/webp", "application/pdf", "audio/webm", "audio/mp4", "audio/mpeg", "video/webm", "video/mp4");
    private final SupabaseStorageService storage;
    private final SubmissionRepository submissions;
    private final UserRepository users;
    private final ScheduleSlotRepository slots;
    private final ClassSessionRepository sessions;
    public record UploadResponse(String storagePath, String signedUrl, int expiresInSeconds) {}
    public FileController(SupabaseStorageService storage, SubmissionRepository submissions, UserRepository users, ScheduleSlotRepository slots, ClassSessionRepository sessions) { this.storage = storage; this.submissions = submissions; this.users = users; this.slots = slots; this.sessions = sessions; }

    @PostMapping(consumes = "multipart/form-data")
    @Transactional
    public ResponseEntity<?> upload(@AuthenticationPrincipal JwtClaims claims, @RequestParam("file") MultipartFile file, @RequestParam(required = false) UUID sessionId) throws Exception {
        if (claims == null || !users.isActiveWithRole(claims.userId(), claims.role())) return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        if (file.isEmpty() || file.getSize() > MAX_BYTES) return ResponseEntity.badRequest().body(Map.of("message", "Tệp phải có nội dung và không vượt quá 20 MB."));
        String type = file.getContentType() == null ? "" : file.getContentType().toLowerCase();
        if (sessionId != null && !type.startsWith("video/")) return ResponseEntity.badRequest().build();
        if (!ALLOWED_TYPES.contains(type)) return ResponseEntity.badRequest().body(Map.of("message", "Định dạng tệp không được hỗ trợ."));
        byte[] data = file.getBytes();
        if (!matchesSignature(type, data)) return ResponseEntity.badRequest().body(Map.of("message", "Nội dung tệp không khớp với định dạng khai báo."));
        ClassSession recordingSession = null;
        if (sessionId != null) {
            recordingSession = sessions.findByIdForUpdate(sessionId).orElse(null);
            boolean isTeacher = claims.role() == UserRole.TEACHER && recordingSession != null
                && recordingSession.getCourse().getTeacher().getId().equals(claims.userId());
            boolean isStudent = claims.role() == UserRole.STUDENT && recordingSession != null
                && recordingSession.getStudent().getId().equals(claims.userId());
            boolean recentCall = recordingSession != null && (recordingSession.getCallStartedAt() == null
                || recordingSession.getCallEndedAt() == null
                || recordingSession.getCallEndedAt().isAfter(java.time.OffsetDateTime.now().minusHours(2)));
            if ((!isTeacher && !isStudent) || !recentCall) return ResponseEntity.notFound().build();
        }
        String extension = extensionFor(type);
        String fileName = UUID.randomUUID() + extension;
        String path = claims.userId() + "/" + fileName;
        String url;
        if (storage.configured()) {
            storage.upload(path, type, data);
            url = storage.signedUrl(path, 3600);
        } else {
            Path localFile = Path.of("uploads", claims.userId().toString(), fileName).normalize();
            Files.createDirectories(localFile.getParent());
            Files.write(localFile, data);
            url = "/api/files/" + path + "/raw";
        }
        if (recordingSession != null) {
            recordingSession.setRecordingUrl(path);
            sessions.save(recordingSession);
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(new UploadResponse(path, url, 3600));
    }

    @GetMapping("/{ownerId}/{fileName}/signed-url")
    @Transactional(readOnly = true)
    public ResponseEntity<?> signedUrl(@AuthenticationPrincipal JwtClaims claims, @PathVariable UUID ownerId, @PathVariable String fileName) {
        if (claims == null || !users.isActiveWithRole(claims.userId(), claims.role())) return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        String path = ownerId + "/" + fileName;
        boolean allowed = claims.userId().equals(ownerId);
        if (!allowed && claims.role() == UserRole.TEACHER) allowed = submissions.existsByFileUrlAndLessonCourseTeacherId(path, claims.userId());
        if (!allowed && claims.role() == UserRole.TEACHER) allowed = slots.existsByRecordUrlAndTeacherId(path, claims.userId());
        if (!allowed && claims.role() == UserRole.STUDENT) allowed = slots.existsByRecordUrlAndStudentId(path, claims.userId());
        if (!allowed && claims.role() == UserRole.TEACHER) allowed = sessions.existsByRecordingUrlAndCourseTeacherId(path, claims.userId());
        if (!allowed && claims.role() == UserRole.STUDENT) allowed = sessions.existsByRecordingUrlAndStudentId(path, claims.userId());
        if (!allowed && claims.role() == UserRole.PARENT) {
            boolean child = users.findById(claims.userId()).map(parent -> parent.getChildren().stream().anyMatch(c -> c.getId().equals(ownerId))).orElse(false);
            allowed = child && submissions.existsByFileUrlAndStudentId(path, ownerId);
        }
        if (!allowed) return ResponseEntity.notFound().build();
        if (!storage.configured()) {
            Path localFile = Path.of("uploads", ownerId.toString(), fileName).normalize();
            if (!Files.exists(localFile)) return ResponseEntity.notFound().build();
            return ResponseEntity.ok(Map.of("signedUrl", "/api/files/" + path + "/raw", "expiresInSeconds", 3600));
        }
        return ResponseEntity.ok(Map.of("signedUrl", storage.signedUrl(path, 900), "expiresInSeconds", 900));
    }

    @GetMapping("/{ownerId}/{fileName}/raw")
    public ResponseEntity<Resource> serveLocalRaw(@PathVariable UUID ownerId, @PathVariable String fileName) throws Exception {
        if (!fileName.matches("[0-9a-fA-F-]{36}\\.(jpg|png|webp|pdf|webm|m4a|mp3|mp4)")) {
            return ResponseEntity.badRequest().build();
        }
        Path base = Path.of("uploads", ownerId.toString()).toAbsolutePath().normalize();
        Path target = base.resolve(fileName).normalize();
        if (!target.startsWith(base) || !Files.exists(target)) return ResponseEntity.notFound().build();
        String probed = Files.probeContentType(target);
        MediaType mediaType = probed != null ? MediaType.parseMediaType(probed) : MediaType.APPLICATION_OCTET_STREAM;
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + fileName + "\"")
            .contentType(mediaType)
            .body(new UrlResource(target.toUri()));
    }

    private String extensionFor(String type) {
        return switch (type) {
            case "image/jpeg" -> ".jpg"; case "image/png" -> ".png"; case "image/webp" -> ".webp";
            case "application/pdf" -> ".pdf"; case "audio/webm" -> ".webm"; case "audio/mp4" -> ".m4a";
            case "audio/mpeg" -> ".mp3"; case "video/webm" -> ".webm"; case "video/mp4" -> ".mp4";
            default -> "";
        };
    }
    private boolean matchesSignature(String type, byte[] b) {
        if (b.length < 4) return false;
        return switch (type) {
            case "image/jpeg" -> (b[0] & 255) == 0xff && (b[1] & 255) == 0xd8;
            case "image/png" -> b.length >= 8 && (b[0] & 255) == 0x89 && b[1] == 0x50 && b[2] == 0x4e && b[3] == 0x47;
            case "image/webp" -> b.length >= 12 && new String(b, 0, 4).equals("RIFF") && new String(b, 8, 4).equals("WEBP");
            case "application/pdf" -> new String(b, 0, 4).equals("%PDF");
            case "video/mp4", "audio/mp4" -> b.length >= 12 && new String(b, 4, 4).equals("ftyp");
            case "video/webm", "audio/webm" -> b.length >= 4 && (b[0] & 255) == 0x1a && (b[1] & 255) == 0x45 && (b[2] & 255) == 0xdf && (b[3] & 255) == 0xa3;
            case "audio/mpeg" -> (b[0] == 'I' && b[1] == 'D' && b[2] == '3') || ((b[0] & 255) == 0xff && (b[1] & 0xe0) == 0xe0);
            default -> false;
        };
    }
}
