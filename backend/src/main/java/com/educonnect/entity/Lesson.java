package com.educonnect.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "lessons")
public class Lesson {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "course_id", nullable = false)
    private Course course;

    @Column(name = "unit_title", nullable = false, length = 200)
    private String unitTitle;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(name = "lecture_url")
    private String lectureUrl;

    @Column(name = "assignment_url")
    private String assignmentUrl;

    @Column(name = "record_url")
    private String recordUrl;

    @Column(name = "order_index", nullable = false)
    private int orderIndex = 0;

    @Column(name = "slides_json", columnDefinition = "TEXT")
    private String slidesJson = "[]";

    @Column(name = "exercises_json", columnDefinition = "TEXT")
    private String exercisesJson = "[]";

    public UUID getId() { return id; }
    public Course getCourse() { return course; }
    public void setCourse(Course course) { this.course = course; }
    public String getUnitTitle() { return unitTitle; }
    public void setUnitTitle(String unitTitle) { this.unitTitle = unitTitle; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getLectureUrl() { return lectureUrl; }
    public void setLectureUrl(String lectureUrl) { this.lectureUrl = lectureUrl; }
    public String getAssignmentUrl() { return assignmentUrl; }
    public void setAssignmentUrl(String assignmentUrl) { this.assignmentUrl = assignmentUrl; }
    public String getRecordUrl() { return recordUrl; }
    public void setRecordUrl(String recordUrl) { this.recordUrl = recordUrl; }
    public int getOrderIndex() { return orderIndex; }
    public void setOrderIndex(int orderIndex) { this.orderIndex = orderIndex; }
    public String getSlidesJson() { return slidesJson != null ? slidesJson : "[]"; }
    public void setSlidesJson(String slidesJson) { this.slidesJson = slidesJson != null ? slidesJson : "[]"; }
    public String getExercisesJson() { return exercisesJson != null ? exercisesJson : "[]"; }
    public void setExercisesJson(String exercisesJson) { this.exercisesJson = exercisesJson != null ? exercisesJson : "[]"; }
}
