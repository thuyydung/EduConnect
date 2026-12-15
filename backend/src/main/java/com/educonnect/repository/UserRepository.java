package com.educonnect.repository;

import com.educonnect.entity.User;
import com.educonnect.entity.UserRole;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;
import java.time.OffsetDateTime;

public interface UserRepository extends JpaRepository<User, UUID> {
    Optional<User> findByEmail(String email);
    List<User> findByRole(UserRole role);
    @EntityGraph(attributePaths = {"children"})
    List<User> findByRoleInOrderByCreatedAtDesc(List<UserRole> roles);
    List<User> findByChildrenId(UUID studentId);
    @Transactional
    @Modifying(clearAutomatically = true)
    @Query("update User u set u.telegramChatId = :chatId, u.telegramVerifiedAt = :verifiedAt where u.id = :userId and u.active = true")
    int updateTelegramLink(@Param("userId") UUID userId, @Param("chatId") String chatId,
                           @Param("verifiedAt") OffsetDateTime verifiedAt);
    @Query("select u.active from User u where u.id = :id")
    Optional<Boolean> findActiveById(@Param("id") UUID id);
    @Query("select count(u) > 0 from User u where u.id = :id and u.active = true and u.role = :role")
    boolean isActiveWithRole(@Param("id") UUID id, @Param("role") UserRole role);
}
