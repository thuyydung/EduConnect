package com.educonnect.config;

import com.educonnect.entity.User;
import com.educonnect.entity.UserRole;
import com.educonnect.repository.UserRepository;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * Seeds default local accounts for all four roles if they do not yet exist.
 */
@Configuration
@Profile("local")
public class DataSeeder {

    @Bean
    public ApplicationRunner seedDefaultUsers(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        return args -> {
            seedUser(userRepository, passwordEncoder, "Admin EduConnect", "admin@educonnect.vn", "123456", UserRole.ADMIN);
            seedUser(userRepository, passwordEncoder, "Giáo viên Mẫu", "teacher@educonnect.vn", "123456", UserRole.TEACHER);
            seedUser(userRepository, passwordEncoder, "Học viên Mẫu", "student@educonnect.vn", "123456", UserRole.STUDENT);
            seedUser(userRepository, passwordEncoder, "Phụ huynh Mẫu", "parent@educonnect.vn", "123456", UserRole.PARENT);
        };
    }

    private void seedUser(
        UserRepository userRepository,
        PasswordEncoder passwordEncoder,
        String fullName,
        String email,
        String rawPassword,
        UserRole role
    ) {
        if (userRepository.findByEmail(email).isPresent()) {
            return;
        }
        User user = new User();
        user.setFullName(fullName);
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(rawPassword));
        user.setRole(role);
        user.setActive(true);
        userRepository.save(user);
    }
}
