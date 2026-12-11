package com.educonnect.repository;
import com.educonnect.entity.ScheduleBookingHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;
public interface ScheduleBookingHistoryRepository extends JpaRepository<ScheduleBookingHistory, UUID> {
    boolean existsByScheduleSlotId(UUID scheduleSlotId);
    void deleteByScheduleSlotId(UUID scheduleSlotId);
    void deleteByScheduleSlotCourseId(UUID courseId);
}
