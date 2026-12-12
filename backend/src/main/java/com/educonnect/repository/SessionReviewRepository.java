package com.educonnect.repository;

import com.educonnect.entity.SessionReview;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SessionReviewRepository extends JpaRepository<SessionReview, UUID> {
    boolean existsByClassSessionIdAndStudentId(UUID classSessionId, UUID studentId);
    List<SessionReview> findByStudentIdOrderByCreatedAtDesc(UUID studentId);
    List<SessionReview> findByTeacherIdOrderByCreatedAtDesc(UUID teacherId);
    List<SessionReview> findAllByOrderByCreatedAtDesc();
}
