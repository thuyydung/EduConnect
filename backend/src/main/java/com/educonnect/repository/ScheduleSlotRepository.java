package com.educonnect.repository;

import com.educonnect.entity.ScheduleSlot;
import com.educonnect.entity.ScheduleStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ScheduleSlotRepository extends JpaRepository<ScheduleSlot, UUID> {
    List<ScheduleSlot> findByTeacherId(UUID teacherId);
    List<ScheduleSlot> findByTeacherIdOrderByCreatedAtDesc(UUID teacherId);
    List<ScheduleSlot> findByStudentId(UUID studentId);
    List<ScheduleSlot> findByStudentIdOrderByCreatedAtDesc(UUID studentId);
    List<ScheduleSlot> findByStatusOrderByCreatedAtDesc(ScheduleStatus status);
    List<ScheduleSlot> findByCourseIdAndStatus(UUID courseId, ScheduleStatus status);
    List<ScheduleSlot> findByCourseIdOrderByCreatedAtAsc(UUID courseId);
    List<ScheduleSlot> findAllByOrderByCreatedAtDesc();
    long countByCourseId(UUID courseId);
}
