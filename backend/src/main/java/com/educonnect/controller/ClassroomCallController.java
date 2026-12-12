package com.educonnect.controller;

import com.educonnect.entity.ClassSession;
import com.educonnect.entity.UserRole;
import com.educonnect.repository.ClassSessionRepository;
import com.educonnect.repository.UserRepository;
import com.educonnect.security.JwtService.JwtClaims;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/classroom")
@PreAuthorize("hasAnyRole('TEACHER', 'STUDENT')")
public class ClassroomCallController {
    private static final ZoneId CLASSROOM_ZONE = ZoneId.of("Asia/Bangkok");
    private final ClassSessionRepository sessions;
    private final UserRepository users;

    public record CallHistoryItem(UUID id, String roomId, String courseTitle, String lessonTitle,
                                  String peerName, long durationSeconds, String endedAt, String recordUrl) {}

    public ClassroomCallController(ClassSessionRepository sessions, UserRepository users) {
        this.sessions = sessions;
        this.users = users;
    }

    @PostMapping("/sessions/{id}/start")
    @Transactional
    public ResponseEntity<?> start(@AuthenticationPrincipal JwtClaims claims, @PathVariable UUID id) {
        if (!active(claims)) return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Tài khoản đã bị vô hiệu hóa."));
        ClassSession session = sessions.findByIdForUpdate(id).orElse(null);
        if (!participant(session, claims)) return ResponseEntity.notFound().build();
        if (!"SCHEDULED".equals(session.getStatus()) || !withinJoinWindow(session)) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", "Chỉ có thể vào phòng trong khoảng 15 phút trước giờ học đến 15 phút sau giờ kết thúc."));
        }
        session.startCall(OffsetDateTime.now(CLASSROOM_ZONE));
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/sessions/{id}/end")
    @Transactional
    public ResponseEntity<?> end(@AuthenticationPrincipal JwtClaims claims, @PathVariable UUID id) {
        if (!active(claims)) return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        ClassSession session = sessions.findByIdForUpdate(id).orElse(null);
        if (!participant(session, claims)) return ResponseEntity.notFound().build();
        session.endCall(OffsetDateTime.now(CLASSROOM_ZONE));
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/call-history")
    @Transactional(readOnly = true)
    public List<CallHistoryItem> history(@AuthenticationPrincipal JwtClaims claims) {
        if (!active(claims)) return List.of();
        List<ClassSession> items = claims.role() == UserRole.TEACHER
            ? sessions.findCallHistoryByTeacherId(claims.userId())
            : sessions.findByStudentIdAndCallStartedAtIsNotNullOrderBySessionDateDescStartTimeDesc(claims.userId());
        return items.stream().map(session -> {
            OffsetDateTime started = session.getCallStartedAt();
            OffsetDateTime ended = session.getCallEndedAt();
            long duration = started == null ? 0 : Math.max(0, Duration.between(started, ended == null ? OffsetDateTime.now(CLASSROOM_ZONE) : ended).getSeconds());
            String peer = claims.role() == UserRole.TEACHER
                ? session.getStudent().getFullName()
                : session.getCourse().getTeacher().getFullName();
            return new CallHistoryItem(session.getId(), session.getId().toString(), session.getCourse().getTitle(),
                session.getLesson() == null ? null : session.getLesson().getTitle(), peer, duration,
                (ended == null ? started : ended).toString(), session.getRecordingUrl());
        }).toList();
    }

    private boolean active(JwtClaims claims) {
        return users.isActiveWithRole(claims.userId(), claims.role());
    }

    private boolean participant(ClassSession session, JwtClaims claims) {
        if (session == null) return false;
        return claims.role() == UserRole.STUDENT
            ? session.getStudent().getId().equals(claims.userId())
            : claims.role() == UserRole.TEACHER && session.getCourse().getTeacher().getId().equals(claims.userId());
    }

    private boolean withinJoinWindow(ClassSession session) {
        LocalDateTime now = LocalDateTime.now(CLASSROOM_ZONE);
        LocalDateTime start = LocalDateTime.of(session.getSessionDate(), session.getStartTime());
        LocalDateTime end = LocalDateTime.of(session.getSessionDate(), session.getEndTime());
        return !now.isBefore(start.minusMinutes(15)) && !now.isAfter(end.plusMinutes(15));
    }
}
