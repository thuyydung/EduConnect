package com.educonnect.repository;
import com.educonnect.entity.Attendance;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
public interface AttendanceRepository extends JpaRepository<Attendance, UUID> {
    @EntityGraph(attributePaths = {"classSession", "scheduleSlot.course"})
    List<Attendance> findByStudentIdOrderByRecordedAtDesc(UUID studentId);
    Optional<Attendance> findByClassSessionIdAndStudentId(UUID sessionId, UUID studentId);
    List<Attendance> findByClassSessionCourseTeacherIdOrderByRecordedAtDesc(UUID teacherId);
}
