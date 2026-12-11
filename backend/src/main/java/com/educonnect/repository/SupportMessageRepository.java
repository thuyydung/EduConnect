package com.educonnect.repository;
import com.educonnect.entity.SupportMessage;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;
public interface SupportMessageRepository extends JpaRepository<SupportMessage, UUID> {
    List<SupportMessage> findByStudentIdOrderByCreatedAtAsc(UUID studentId);
}
