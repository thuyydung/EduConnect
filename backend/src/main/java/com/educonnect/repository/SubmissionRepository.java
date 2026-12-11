package com.educonnect.repository;

import com.educonnect.entity.Submission;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SubmissionRepository extends JpaRepository<Submission, UUID> {
    List<Submission> findByStudentIdOrderBySubmittedAtDesc(UUID studentId);
    List<Submission> findByLessonIdAndStudentIdOrderByAttemptNoDesc(UUID lessonId, UUID studentId);
    @org.springframework.data.jpa.repository.Query("select s from Submission s where s.lesson.course.teacher.id = :teacherId order by s.submittedAt desc")
    List<Submission> findForTeacher(@org.springframework.data.repository.query.Param("teacherId") UUID teacherId);
    boolean existsByFileUrlAndLessonCourseTeacherId(String fileUrl, UUID teacherId);
    boolean existsByFileUrlAndStudentId(String fileUrl, UUID studentId);
}
