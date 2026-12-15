package com.educonnect.repository;

import com.educonnect.entity.ScheduleSlot;
import com.educonnect.entity.ScheduleStatus;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

public interface ScheduleSlotRepository extends JpaRepository<ScheduleSlot, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from ScheduleSlot s where s.id = :id")
    java.util.Optional<ScheduleSlot> findByIdForUpdate(@Param("id") UUID id);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from ScheduleSlot s where s.course.id = :courseId order by s.id")
    List<ScheduleSlot> findForCourseUpdate(@Param("courseId") UUID courseId);

    // Only weekly bookings with no dated sessions can use the fallback. A cancelled
    // session, a day off or the end of a finite course must never trigger it.
    @Query("""
        select s.id from ScheduleSlot s
        where s.status = :bookedStatus and s.student is not null
          and (s.approvalStatus is null or s.approvalStatus = 'APPROVED')
          and (s.lastRemindedDate is null or s.lastRemindedDate < :day)
          and (exists (
            select c.id from ClassSession c where c.scheduleSlot = s and c.student = s.student
              and c.sessionDate = :day and c.startTime between :earliest and :latest
              and c.status = 'SCHEDULED' and c.reminded15m = false
          ) or (s.startTime between :earliest and :latest and not exists (
            select c.id from ClassSession c where c.scheduleSlot = s and c.student = s.student
          )))
        """)
    List<UUID> findUpcomingSlotIds(@Param("bookedStatus") ScheduleStatus bookedStatus, @Param("day") LocalDate day,
        @Param("earliest") LocalTime earliest, @Param("latest") LocalTime latest);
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
