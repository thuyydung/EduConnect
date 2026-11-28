package com.educonnect.repository;

import com.educonnect.entity.LevelLesson;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface LevelLessonRepository extends JpaRepository<LevelLesson, UUID> {
    List<LevelLesson> findByLevelIdOrderByOrderIndexAsc(UUID levelId);
    long countByLevelId(UUID levelId);
}
