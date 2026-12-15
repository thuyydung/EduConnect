package com.educonnect.repository;
import com.educonnect.entity.ClassSession;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;
public interface ClassSessionRepository extends JpaRepository<ClassSession, UUID> {
    @org.springframework.data.jpa.repository.Query("select s from ClassSession s join fetch s.student join fetch s.course c join fetch c.teacher where s.id = :id")
    java.util.Optional<ClassSession> findRoomById(@org.springframework.data.repository.query.Param("id") UUID id);
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select s from ClassSession s where s.id = :id")
    java.util.Optional<ClassSession> findByIdForUpdate(@org.springframework.data.repository.query.Param("id") UUID id);
    List<ClassSession> findByScheduleSlotIdAndStudentIdAndStatus(UUID slotId, UUID studentId, String status);
    List<ClassSession> findByScheduleSlotIdAndStudentIdOrderBySessionDateAsc(UUID slotId, UUID studentId);
    java.util.Optional<ClassSession> findByScheduleSlotIdAndSessionDate(UUID slotId, java.time.LocalDate date);
    long countByCourseIdAndStudentIdAndStatus(UUID courseId, UUID studentId, String status);
    long countByStudentIdAndStatus(UUID studentId, String status);
    List<ClassSession> findByStudentIdOrderBySessionDateAscStartTimeAsc(UUID studentId);
    @org.springframework.data.jpa.repository.Query("select s from ClassSession s where s.course.teacher.id = :teacherId order by s.sessionDate desc, s.startTime desc")
    List<ClassSession> findByTeacherId(@org.springframework.data.repository.query.Param("teacherId") UUID teacherId);
    List<ClassSession> findByStudentIdAndCallStartedAtIsNotNullOrderBySessionDateDescStartTimeDesc(UUID studentId);
    @org.springframework.data.jpa.repository.Query("select s from ClassSession s where s.course.teacher.id = :teacherId and s.callStartedAt is not null order by s.sessionDate desc, s.startTime desc")
    List<ClassSession> findCallHistoryByTeacherId(@org.springframework.data.repository.query.Param("teacherId") UUID teacherId);
    boolean existsByRecordingUrlAndStudentId(String recordingUrl, UUID studentId);
    boolean existsByRecordingUrlAndCourseTeacherId(String recordingUrl, UUID teacherId);
    boolean existsByRecordingUrlAndCourseTeacherIdAndId(String recordingUrl, UUID teacherId, UUID id);
    boolean existsByScheduleSlotId(UUID scheduleSlotId);
    boolean existsByScheduleSlotIdAndStudentId(UUID slotId, UUID studentId);
    List<ClassSession> findByCourseId(UUID courseId);
    boolean existsByCourseId(UUID courseId);
    void deleteByScheduleSlotId(UUID scheduleSlotId);
    void deleteByCourseId(UUID courseId);
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select c from ClassSession c where c.scheduleSlot.id = :slotId and c.sessionDate = :day")
    java.util.Optional<ClassSession> findForReminder(@org.springframework.data.repository.query.Param("slotId") UUID slotId,
        @org.springframework.data.repository.query.Param("day") java.time.LocalDate day);
}
