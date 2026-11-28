package com.educonnect.repository;

import com.educonnect.entity.CourseLevel;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CourseLevelRepository extends JpaRepository<CourseLevel, UUID> {
    Optional<CourseLevel> findByNameIgnoreCase(String name);
    List<CourseLevel> findAllByOrderByCreatedAtAsc();
}
