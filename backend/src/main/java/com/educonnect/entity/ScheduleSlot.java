package com.educonnect.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "schedule_slots")
public class ScheduleSlot {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "course_id", nullable = false)
    private Course course;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "teacher_id", nullable = false)
    private User teacher;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "student_id")
    private User student;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "lesson_id")
    private Lesson lesson;
    @Column(name = "record_url")
    private String recordUrl;

    @Column(name = "day_of_week", nullable = false, length = 20)
    private String dayOfWeek;

    @Column(name = "start_time", nullable = false)
    private LocalTime startTime;

    @Column(name = "end_time", nullable = false)
    private LocalTime endTime;

    @Column(columnDefinition = "TEXT")
    private String note;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(nullable = false, columnDefinition = "schedule_status")
    private ScheduleStatus status = ScheduleStatus.AVAILABLE;

    @Column(name = "approval_status", length = 20)
    private String approvalStatus;

    @Column(name = "payment_ref", length = 150)
    private String paymentRef;

    @Column(name = "payment_amount")
    private Long paymentAmount;

    @Column(name = "leave_requested", nullable = false, columnDefinition = "boolean not null default false")
    private boolean leaveRequested = false;

    @Column(name = "leave_reason", columnDefinition = "TEXT")
    private String leaveReason;

    @Column(name = "reminded_15m", nullable = false)
    private boolean reminded15m = false;

    @Column(name = "last_reminded_date")
    private LocalDate lastRemindedDate;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    public UUID getId() { return id; }
    public Course getCourse() { return course; }
    public void setCourse(Course course) { this.course = course; }
    public User getTeacher() { return teacher; }
    public void setTeacher(User teacher) { this.teacher = teacher; }
    public User getStudent() { return student; }
    public void setStudent(User student) { this.student = student; }
    public Lesson getLesson() { return lesson; }
    public void setLesson(Lesson lesson) { this.lesson = lesson; }
    public String getRecordUrl() { return recordUrl; }
    public void setRecordUrl(String recordUrl) { this.recordUrl = recordUrl; }
    public String getDayOfWeek() { return dayOfWeek; }
    public void setDayOfWeek(String dayOfWeek) { this.dayOfWeek = dayOfWeek; }
    public LocalTime getStartTime() { return startTime; }
    public void setStartTime(LocalTime startTime) { this.startTime = startTime; }
    public LocalTime getEndTime() { return endTime; }
    public void setEndTime(LocalTime endTime) { this.endTime = endTime; }
    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
    public ScheduleStatus getStatus() { return status; }
    public void setStatus(ScheduleStatus status) { this.status = status; }
    public String getApprovalStatus() { return approvalStatus; }
    public void setApprovalStatus(String approvalStatus) { this.approvalStatus = approvalStatus; }
    public String getPaymentRef() { return paymentRef; }
    public void setPaymentRef(String paymentRef) { this.paymentRef = paymentRef; }
    public Long getPaymentAmount() { return paymentAmount; }
    public void setPaymentAmount(Long paymentAmount) { this.paymentAmount = paymentAmount; }
    public boolean isLeaveRequested() { return leaveRequested; }
    public void setLeaveRequested(boolean leaveRequested) { this.leaveRequested = leaveRequested; }
    public String getLeaveReason() { return leaveReason; }
    public void setLeaveReason(String leaveReason) { this.leaveReason = leaveReason; }
    public boolean isReminded15m() { return reminded15m; }
    public void setReminded15m(boolean reminded15m) { this.reminded15m = reminded15m; }
    public LocalDate getLastRemindedDate() { return lastRemindedDate; }
    public void setLastRemindedDate(LocalDate lastRemindedDate) { this.lastRemindedDate = lastRemindedDate; }
    public void resetReminder() {
        this.reminded15m = false;
        this.lastRemindedDate = null;
    }
    public boolean isConfirmed() {
        return status == ScheduleStatus.BOOKED && student != null
            && (approvalStatus == null || "APPROVED".equals(approvalStatus));
    }
    public OffsetDateTime getCreatedAt() { return createdAt; }
}
