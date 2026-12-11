package com.educonnect.repository;

import com.educonnect.entity.Lesson;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface LessonRepository extends JpaRepository<Lesson, UUID> {
    List<Lesson> findByCourseIdOrderByOrderIndexAsc(UUID courseId);
    long countByCourseId(UUID courseId);
    @Query("select l.course.id as courseId, count(l.id) as count from Lesson l where l.course.id in :courseIds group by l.course.id")
    List<com.educonnect.repository.CourseCountView> countByCourseIds(@Param("courseIds") List<UUID> courseIds);
    List<Lesson> findByCourseIdInOrderByCourseIdAscOrderIndexAsc(List<UUID> courseIds);
}
