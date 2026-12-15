package com.educonnect.entity;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "class_sessions", uniqueConstraints = @UniqueConstraint(name = "class_sessions_schedule_slot_id_session_date_key", columnNames = {"schedule_slot_id", "session_date"}))
public class ClassSession {
    @Id @GeneratedValue(strategy = GenerationType.UUID) private UUID id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "schedule_slot_id", nullable = false) private ScheduleSlot scheduleSlot;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "course_id", nullable = false) private Course course;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "lesson_id") private Lesson lesson;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "student_id", nullable = false) private User student;
    @Column(name = "session_date", nullable = false) private LocalDate sessionDate;
    @Column(name = "start_time", nullable = false) private LocalTime startTime;
    @Column(name = "end_time", nullable = false) private LocalTime endTime;
    @Column(nullable = false, length = 20) private String status = "SCHEDULED";
    @Column(name = "reminded_15m", nullable = false) private boolean reminded15m;
    @Column(name = "recording_url") private String recordingUrl;
    @Column(name = "call_started_at") private OffsetDateTime callStartedAt;
    @Column(name = "call_ended_at") private OffsetDateTime callEndedAt;
    protected ClassSession() {}
    public ClassSession(ScheduleSlot slot, User student, LocalDate date) {
        this.scheduleSlot = slot; this.course = slot.getCourse(); this.lesson = slot.getLesson(); this.student = student;
        this.sessionDate = date; this.startTime = slot.getStartTime(); this.endTime = slot.getEndTime();
    }
    public void cancel() { this.status = "CANCELLED"; }
    public void complete() { this.status = "COMPLETED"; }
    public void rebook(User student) {
        this.student = student;
        this.status = "SCHEDULED";
        this.startTime = scheduleSlot.getStartTime();
        this.endTime = scheduleSlot.getEndTime();
        this.reminded15m = false;
    }
    public boolean isReminded15m() { return reminded15m; }
    public void markReminded() { this.reminded15m = true; }
    public void assignLesson(Lesson lesson) { this.lesson = lesson; }
    public void startCall(OffsetDateTime at) { if (this.callStartedAt == null) this.callStartedAt = at; this.callEndedAt = null; }
    public void endCall(OffsetDateTime at) { if (this.callStartedAt != null) this.callEndedAt = at; }
    public void setRecordingUrl(String recordingUrl) { this.recordingUrl = recordingUrl; }
    public UUID getId() { return id; }
    public ScheduleSlot getScheduleSlot() { return scheduleSlot; }
    public User getStudent() { return student; }
    public Course getCourse() { return course; }
    public Lesson getLesson() { return lesson; }
    public LocalDate getSessionDate() { return sessionDate; }
    public LocalTime getStartTime() { return startTime; }
    public LocalTime getEndTime() { return endTime; }
    public String getStatus() { return status; }
    public String getRecordingUrl() { return recordingUrl; }
    public OffsetDateTime getCallStartedAt() { return callStartedAt; }
    public OffsetDateTime getCallEndedAt() { return callEndedAt; }
}
