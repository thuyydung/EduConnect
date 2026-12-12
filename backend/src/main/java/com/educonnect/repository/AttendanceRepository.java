package com.educonnect.repository;
import com.educonnect.entity.Attendance;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;
public interface AttendanceRepository extends JpaRepository<Attendance, UUID> {
    List<Attendance> findByStudentIdOrderByRecordedAtDesc(UUID studentId);
    java.util.Optional<Attendance> findByScheduleSlotIdAndStudentId(UUID slotId, UUID studentId);
}
