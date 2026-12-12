package com.educonnect.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "course_orders")
public class CourseOrder {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "course_id")
    private UUID courseId;

    @Column(name = "course_title", nullable = false, length = 200)
    private String courseTitle;

    @Column(name = "full_name", nullable = false, length = 150)
    private String fullName;

    @Column(nullable = false, length = 180)
    private String email;

    @Column(length = 30)
    private String phone;

    @Column(length = 500)
    private String note;

    @Column(nullable = false)
    private long amount;

    @Column(name = "payment_ref", length = 80)
    private String paymentRef;

    @Column(nullable = false, length = 20)
    private String status = "PENDING"; // PENDING | APPROVED | REJECTED

    @Column(name = "provisioned_email", length = 180)
    private String provisionedEmail;

    @Column(name = "provisioned_password", length = 80)
    private String provisionedPassword;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(name = "approved_at")
    private OffsetDateTime approvedAt;

    protected CourseOrder() {}

    public CourseOrder(
        UUID courseId,
        String courseTitle,
        String fullName,
        String email,
        String phone,
        String note,
        long amount,
        String paymentRef
    ) {
        this.courseId = courseId;
        this.courseTitle = courseTitle;
        this.fullName = fullName;
        this.email = email;
        this.phone = phone;
        this.note = note;
        this.amount = amount;
        this.paymentRef = paymentRef;
    }

    public UUID getId() { return id; }
    public UUID getCourseId() { return courseId; }
    public String getCourseTitle() { return courseTitle; }
    public String getFullName() { return fullName; }
    public String getEmail() { return email; }
    public String getPhone() { return phone; }
    public String getNote() { return note; }
    public long getAmount() { return amount; }
    public String getPaymentRef() { return paymentRef; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getProvisionedEmail() { return provisionedEmail; }
    public void setProvisionedEmail(String provisionedEmail) { this.provisionedEmail = provisionedEmail; }
    public String getProvisionedPassword() { return provisionedPassword; }
    public void setProvisionedPassword(String provisionedPassword) { this.provisionedPassword = provisionedPassword; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getApprovedAt() { return approvedAt; }
    public void setApprovedAt(OffsetDateTime approvedAt) { this.approvedAt = approvedAt; }
}
