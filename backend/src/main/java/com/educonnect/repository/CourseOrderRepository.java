package com.educonnect.repository;

import com.educonnect.entity.CourseOrder;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CourseOrderRepository extends JpaRepository<CourseOrder, UUID> {
    List<CourseOrder> findAllByOrderByCreatedAtDesc();
    Optional<CourseOrder> findByPaymentRef(String paymentRef);
}
