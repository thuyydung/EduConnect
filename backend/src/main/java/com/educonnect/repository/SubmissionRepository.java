package com.educonnect.repository;

import com.educonnect.entity.Submission;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SubmissionRepository extends JpaRepository<Submission, UUID> {
    List<Submission> findByStudentIdOrderBySubmittedAtDesc(UUID studentId);
    List<Submission> findByLessonIdAndStudentIdOrderByAttemptNoDesc(UUID lessonId, UUID studentId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from Submission s where s.id = :id")
    Optional<Submission> findByIdForUpdate(@Param("id") UUID id);
    @EntityGraph(attributePaths = {"lesson.course", "student"})
    @Query("select s from Submission s where s.lesson.course.teacher.id = :teacherId order by s.submittedAt desc")
    List<Submission> findForTeacher(@Param("teacherId") UUID teacherId);
    boolean existsByFileUrlAndLessonCourseTeacherId(String fileUrl, UUID teacherId);
    boolean existsByFileUrlAndStudentId(String fileUrl, UUID studentId);
}
