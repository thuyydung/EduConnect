package com.educonnect.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "schedule_booking_history")
public class ScheduleBookingHistory {
    @Id @GeneratedValue(strategy = GenerationType.UUID) private UUID id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "schedule_slot_id", nullable = false) private ScheduleSlot scheduleSlot;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "student_id", nullable = false) private User student;
    @Column(nullable = false, length = 20) private String action;
    @Column(name = "occurred_at", nullable = false, updatable = false) private OffsetDateTime occurredAt = OffsetDateTime.now();
    protected ScheduleBookingHistory() {}
    public ScheduleBookingHistory(ScheduleSlot slot, User student, String action) { this.scheduleSlot = slot; this.student = student; this.action = action; }
}
