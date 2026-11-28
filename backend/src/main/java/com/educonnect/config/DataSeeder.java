package com.educonnect.config;

import com.educonnect.entity.CourseLevel;
import com.educonnect.entity.User;
import com.educonnect.entity.UserRole;
import com.educonnect.repository.CourseLevelRepository;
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
    public ApplicationRunner seedDefaultUsers(
        UserRepository userRepository,
        CourseLevelRepository courseLevelRepository,
        PasswordEncoder passwordEncoder
    ) {
        return args -> {
            seedUser(userRepository, passwordEncoder, "Admin EduConnect", "admin@educonnect.vn", "123456", UserRole.ADMIN);
            seedUser(userRepository, passwordEncoder, "Giáo viên Mẫu", "teacher@educonnect.vn", "123456", UserRole.TEACHER);
            seedUser(userRepository, passwordEncoder, "Học viên Mẫu", "student@educonnect.vn", "123456", UserRole.STUDENT);
            seedUser(userRepository, passwordEncoder, "Phụ huynh Mẫu", "parent@educonnect.vn", "123456", UserRole.PARENT);

            seedLevel(courseLevelRepository, "Introduction", "Đầu vào: CEFR A1 | Đầu ra: 3.0 - 3.5", "Khóa nền tảng làm quen 4 kỹ năng cho người mới bắt đầu.");
            seedLevel(courseLevelRepository, "Foundation", "Đầu vào: 3.0 - 3.5 | Đầu ra: 4.0 - 4.5", "Xây dựng nền tảng ngữ pháp, từ vựng và phản xạ cơ bản.");
            seedLevel(courseLevelRepository, "Preparation", "Đầu vào: 4.0 - 4.5 | Đầu ra: 5.0 - 5.5", "Luyện kỹ năng làm bài và chiến lược từng dạng đề.");
            seedLevel(courseLevelRepository, "Intensive", "Đầu vào: 5.0 - 5.5 | Đầu ra: 6.0 - 6.5", "Tăng tốc chuyên sâu 4 kỹ năng và luyện đề thực chiến.");
            seedLevel(courseLevelRepository, "Master", "Đầu vào: 6.0 - 6.5 | Đầu ra: 7.0+", "Hoàn thiện tư duy học thuật và bứt phá band điểm cao.");
        };
    }

    private void seedLevel(
        CourseLevelRepository courseLevelRepository,
        String name,
        String targetRange,
        String description
    ) {
        if (courseLevelRepository.findByNameIgnoreCase(name).isPresent()) {
            return;
        }
        CourseLevel level = new CourseLevel();
        level.setName(name);
        level.setTargetRange(targetRange);
        level.setDescription(description);
        courseLevelRepository.save(level);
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
