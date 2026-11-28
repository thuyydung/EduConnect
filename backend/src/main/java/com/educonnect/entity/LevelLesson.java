package com.educonnect.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "level_lessons")
public class LevelLesson {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "level_id", nullable = false)
    private CourseLevel level;

    @Column(name = "unit_title", nullable = false, length = 200)
    private String unitTitle;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(name = "order_index", nullable = false)
    private int orderIndex = 0;

    @Column(name = "slides_json", nullable = false, columnDefinition = "TEXT")
    private String slidesJson = "[]";

    @Column(name = "exercises_json", nullable = false, columnDefinition = "TEXT")
    private String exercisesJson = "[]";

    public UUID getId() { return id; }
    public CourseLevel getLevel() { return level; }
    public void setLevel(CourseLevel level) { this.level = level; }
    public String getUnitTitle() { return unitTitle; }
    public void setUnitTitle(String unitTitle) { this.unitTitle = unitTitle; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public int getOrderIndex() { return orderIndex; }
    public void setOrderIndex(int orderIndex) { this.orderIndex = orderIndex; }
    public String getSlidesJson() { return slidesJson; }
    public void setSlidesJson(String slidesJson) { this.slidesJson = slidesJson != null ? slidesJson : "[]"; }
    public String getExercisesJson() { return exercisesJson; }
    public void setExercisesJson(String exercisesJson) { this.exercisesJson = exercisesJson != null ? exercisesJson : "[]"; }
}
