package com.educonnect.repository;

import com.educonnect.entity.User;
import com.educonnect.entity.UserRole;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {
    Optional<User> findByEmail(String email);
    List<User> findByRole(UserRole role);
    List<User> findByRoleInOrderByCreatedAtDesc(List<UserRole> roles);
    List<User> findByChildrenId(UUID studentId);
}
