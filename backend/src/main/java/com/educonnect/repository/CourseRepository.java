package com.educonnect.repository;

import com.educonnect.entity.Course;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface CourseRepository extends JpaRepository<Course, UUID> {
    @Override
    @EntityGraph(attributePaths = {"teacher"})
    List<Course> findAll();

    @EntityGraph(attributePaths = {"teacher"})
    List<Course> findByTeacherId(UUID teacherId);
    long countByLevelId(UUID levelId);
}
