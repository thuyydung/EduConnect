package com.educonnect.repository;

import com.educonnect.entity.ScheduleSlot;
import com.educonnect.entity.ScheduleStatus;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

import java.util.List;
import java.util.UUID;

public interface ScheduleSlotRepository extends JpaRepository<ScheduleSlot, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from ScheduleSlot s where s.id = :id")
    java.util.Optional<ScheduleSlot> findByIdForUpdate(@Param("id") UUID id);
    @EntityGraph(attributePaths = {"course", "teacher", "student"})
    @Query("select s from ScheduleSlot s join Enrollment e on e.course.id = s.course.id where e.student.id = :studentId and e.status = 'ACTIVE' and s.status = :status order by s.createdAt desc")
    List<ScheduleSlot> findAvailableForEnrolledStudent(@Param("studentId") UUID studentId, @Param("status") ScheduleStatus status);
    List<ScheduleSlot> findByTeacherId(UUID teacherId);
    @EntityGraph(attributePaths = {"course", "teacher", "student"})
    List<ScheduleSlot> findByTeacherIdOrderByCreatedAtDesc(UUID teacherId);
    List<ScheduleSlot> findByStudentId(UUID studentId);
    @EntityGraph(attributePaths = {"course", "teacher", "student"})
    List<ScheduleSlot> findByStudentIdOrderByCreatedAtDesc(UUID studentId);
    @EntityGraph(attributePaths = {"course", "teacher", "student"})
    List<ScheduleSlot> findByStatusOrderByCreatedAtDesc(ScheduleStatus status);
    List<ScheduleSlot> findByCourseIdAndStatus(UUID courseId, ScheduleStatus status);
    @EntityGraph(attributePaths = {"course", "teacher", "student"})
    List<ScheduleSlot> findByCourseIdOrderByCreatedAtAsc(UUID courseId);
    @EntityGraph(attributePaths = {"course", "teacher", "student"})
    List<ScheduleSlot> findAllByOrderByCreatedAtDesc();
    long countByCourseId(UUID courseId);
    @Query("select s.course.id as courseId, count(s.id) as count from ScheduleSlot s where s.course.id in :courseIds group by s.course.id")
    List<CourseCountView> countByCourseIds(@Param("courseIds") List<UUID> courseIds);
    boolean existsByRecordUrlAndStudentId(String recordUrl, UUID studentId);
    boolean existsByRecordUrlAndTeacherId(String recordUrl, UUID teacherId);
}
