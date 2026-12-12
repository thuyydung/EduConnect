package com.educonnect.entity;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "courses")
public class Course {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "teacher_id", nullable = false)
    private User teacher;

    @Column(name = "level_id")
    private UUID levelId;

    @Column(name = "level_name", length = 100)
    private String levelName;

    @Column(name = "total_sessions")
    private Integer totalSessions = 36;

    @Column(name = "start_date")
    private LocalDate startDate;

    @Column(name = "end_date")
    private LocalDate endDate;

    @Column(name = "class_code", length = 30)
    private String classCode;

    @Column(name = "thumbnail_url", columnDefinition = "TEXT")
    private String thumbnailUrl;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    public UUID getId() { return id; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public User getTeacher() { return teacher; }
    public void setTeacher(User teacher) { this.teacher = teacher; }
    public UUID getLevelId() { return levelId; }
    public void setLevelId(UUID levelId) { this.levelId = levelId; }
    public String getLevelName() { return levelName; }
    public void setLevelName(String levelName) { this.levelName = levelName; }
    public int getTotalSessions() { return totalSessions != null ? totalSessions : 36; }
    public void setTotalSessions(Integer totalSessions) { this.totalSessions = totalSessions != null ? totalSessions : 36; }
    public LocalDate getStartDate() { return startDate; }
    public void setStartDate(LocalDate startDate) { this.startDate = startDate; }
    public LocalDate getEndDate() { return endDate; }
    public void setEndDate(LocalDate endDate) { this.endDate = endDate; }
    public String getClassCode() {
        if (classCode != null && !classCode.isBlank()) return classCode;
        return id != null ? "EC.2026." + id.toString().substring(0, 4).toUpperCase() : "EC.2026.0001";
    }
    public void setClassCode(String classCode) { this.classCode = classCode; }
    public String getThumbnailUrl() { return thumbnailUrl; }
    public void setThumbnailUrl(String thumbnailUrl) { this.thumbnailUrl = thumbnailUrl; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
}
