package com.educonnect.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "enrollments", uniqueConstraints = @UniqueConstraint(name = "uq_enrollment_student_course", columnNames = {"student_id", "course_id"}))
public class Enrollment {
    @Id @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "student_id", nullable = false)
    private User student;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "course_id", nullable = false)
    private Course course;
    @Column(nullable = false, length = 20)
    private String status = "ACTIVE";
    @Column(name = "enrolled_at", nullable = false, updatable = false)
    private OffsetDateTime enrolledAt = OffsetDateTime.now();
    protected Enrollment() {}
    public Enrollment(User student, Course course) { this.student = student; this.course = course; }
    public void reactivate() { this.status = "ACTIVE"; }
    public void cancel() { this.status = "CANCELLED"; }
}
