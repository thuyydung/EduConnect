package com.educonnect.controller;

import com.educonnect.entity.ClassSession;
import com.educonnect.entity.SessionReview;
import com.educonnect.entity.User;
import com.educonnect.repository.ClassSessionRepository;
import com.educonnect.repository.SessionReviewRepository;
import com.educonnect.repository.UserRepository;
import com.educonnect.security.JwtService.JwtClaims;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api")
public class SessionReviewController {

    private final SessionReviewRepository reviewRepository;
    private final ClassSessionRepository sessionRepository;
    private final UserRepository userRepository;

    public record CreateReviewRequest(
        @Min(value = 1, message = "Đánh giá tối thiểu 1 sao")
        @Max(value = 5, message = "Đánh giá tối đa 5 sao")
        int rating,
        String comment
    ) {}

    public record ReviewItem(
        UUID id,
        UUID classSessionId,
        String courseTitle,
        LocalDate sessionDate,
        UUID studentId,
        String studentName,
        UUID teacherId,
        String teacherName,
        int rating,
        String comment,
        OffsetDateTime createdAt
    ) {}

    public SessionReviewController(
        SessionReviewRepository reviewRepository,
        ClassSessionRepository sessionRepository,
        UserRepository userRepository
    ) {
        this.reviewRepository = reviewRepository;
        this.sessionRepository = sessionRepository;
        this.userRepository = userRepository;
    }

    @PostMapping("/student/sessions/{sessionId}/review")
    @PreAuthorize("hasRole('STUDENT')")
    @Transactional
    public ResponseEntity<?> createReview(
        @AuthenticationPrincipal JwtClaims claims,
        @PathVariable UUID sessionId,
        @Valid @RequestBody CreateReviewRequest request
    ) {
        ClassSession session = sessionRepository.findById(sessionId).orElse(null);
        if (session == null || !session.getStudent().getId().equals(claims.userId())) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Không tìm thấy buổi học của bạn."));
        }
        if ("CANCELLED".equalsIgnoreCase(session.getStatus())) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", "Không thể đánh giá buổi học đã hủy."));
        }
        if (reviewRepository.existsByClassSessionIdAndStudentId(sessionId, claims.userId())) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of("message", "Bạn đã đánh giá buổi học này rồi."));
        }

        User student = userRepository.getReferenceById(claims.userId());
        User teacher = session.getCourse().getTeacher();

        SessionReview review = new SessionReview();
        review.setClassSession(session);
        review.setStudent(student);
        review.setTeacher(teacher);
        review.setRating(request.rating());
        review.setComment(request.comment() != null && !request.comment().isBlank() ? request.comment().trim() : null);

        SessionReview saved = reviewRepository.save(review);
        return ResponseEntity.status(HttpStatus.CREATED).body(toItem(saved));
    }

    @GetMapping("/student/reviews")
    @PreAuthorize("hasRole('STUDENT')")
    @Transactional(readOnly = true)
    public List<ReviewItem> studentReviews(@AuthenticationPrincipal JwtClaims claims) {
        return reviewRepository.findByStudentIdOrderByCreatedAtDesc(claims.userId()).stream()
            .map(this::toItem)
            .toList();
    }

    @GetMapping("/teacher/reviews")
    @PreAuthorize("hasRole('TEACHER')")
    @Transactional(readOnly = true)
    public List<ReviewItem> teacherReviews(@AuthenticationPrincipal JwtClaims claims) {
        return reviewRepository.findByTeacherIdOrderByCreatedAtDesc(claims.userId()).stream()
            .map(this::toItem)
            .toList();
    }

    @GetMapping("/admin/reviews")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public List<ReviewItem> adminReviews() {
        return reviewRepository.findAllByOrderByCreatedAtDesc().stream()
            .map(this::toItem)
            .toList();
    }

    private ReviewItem toItem(SessionReview r) {
        return new ReviewItem(
            r.getId(),
            r.getClassSession().getId(),
            r.getClassSession().getCourse().getTitle(),
            r.getClassSession().getSessionDate(),
            r.getStudent().getId(),
            r.getStudent().getFullName(),
            r.getTeacher().getId(),
            r.getTeacher().getFullName(),
            r.getRating(),
            r.getComment(),
            r.getCreatedAt()
        );
    }
}
