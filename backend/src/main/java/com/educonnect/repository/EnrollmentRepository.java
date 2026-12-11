package com.educonnect.repository;

import com.educonnect.entity.Course;
import com.educonnect.entity.Enrollment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.UUID;

public interface EnrollmentRepository extends JpaRepository<Enrollment, UUID> {
    @Query("select e.course from Enrollment e where e.student.id = :studentId and e.status = 'ACTIVE' order by e.enrolledAt desc")
    List<Course> findActiveCoursesByStudentId(@Param("studentId") UUID studentId);
    boolean existsByStudentIdAndCourseIdAndStatus(UUID studentId, UUID courseId, String status);
    java.util.Optional<Enrollment> findByStudentIdAndCourseId(UUID studentId, UUID courseId);
}
