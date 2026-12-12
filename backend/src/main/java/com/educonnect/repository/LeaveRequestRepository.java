package com.educonnect.repository;

import com.educonnect.entity.LeaveRequest;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface LeaveRequestRepository extends JpaRepository<LeaveRequest, UUID> {
    boolean existsByClassSessionIdAndStudentIdAndStatus(UUID classSessionId, UUID studentId, String status);
    List<LeaveRequest> findByStudentIdOrderByCreatedAtDesc(UUID studentId);
    List<LeaveRequest> findByClassSessionCourseTeacherIdOrderByCreatedAtDesc(UUID teacherId);
    List<LeaveRequest> findAllByOrderByCreatedAtDesc();
}
