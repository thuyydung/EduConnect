package com.educonnect.config;

import com.educonnect.entity.*;
import com.educonnect.repository.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.List;

/**
 * Seeds default local accounts and standard linked relational data across all tables
 * if they do not yet exist.
 */
@Configuration
@Profile("local")
public class DataSeeder {

    @Bean
    public ApplicationRunner seedDefaultUsers(
        @Value("${app.seed-demo-data:false}") boolean seedDemoData,
        UserRepository userRepository,
        CourseLevelRepository courseLevelRepository,
        LevelLessonRepository levelLessonRepository,
        CourseRepository courseRepository,
        LessonRepository lessonRepository,
        EnrollmentRepository enrollmentRepository,
        ScheduleSlotRepository scheduleSlotRepository,
        ScheduleBookingHistoryRepository bookingHistoryRepository,
        ClassSessionRepository classSessionRepository,
        AttendanceRepository attendanceRepository,
        SubmissionRepository submissionRepository,
        NotificationRepository notificationRepository,
        SupportMessageRepository supportMessageRepository,
        SessionReviewRepository sessionReviewRepository,
        LeaveRequestRepository leaveRequestRepository,
        PasswordEncoder passwordEncoder,
        ObjectMapper objectMapper,
        TransactionTemplate transactionTemplate
    ) {
        return args -> {
            if (!seedDemoData) {
                System.out.println("DATA_SEEDER_SKIPPED (app.seed-demo-data=false)");
                return;
            }
            transactionTemplate.executeWithoutResult(status -> {
            User admin = seedUser(userRepository, passwordEncoder, "Admin EduConnect", "admin@educonnect.vn", "0901000001", UserRole.ADMIN);
            User teacher = seedUser(userRepository, passwordEncoder, "Giáo viên Mẫu", "teacher@educonnect.vn", "0901000002", UserRole.TEACHER);
            User student = seedUser(userRepository, passwordEncoder, "Học viên Mẫu", "student@educonnect.vn", "0901000003", UserRole.STUDENT);
            User studentNhun = seedUser(userRepository, passwordEncoder, "Nhun", "nhun@educonnect.vn", "0901000005", UserRole.STUDENT);
            User studentVy = seedUser(userRepository, passwordEncoder, "Vy", "vy@educonnect.vn", "0901000006", UserRole.STUDENT);
            User studentTrang = seedUser(userRepository, passwordEncoder, "Trang", "trang@educonnect.vn", "0901000007", UserRole.STUDENT);
            User parent = seedUser(userRepository, passwordEncoder, "Phụ huynh Mẫu", "parent@educonnect.vn", "0901000004", UserRole.PARENT);

            // Link parent <-> student & Nhun in parent_student
            boolean parentChanged = false;
            for (User child : List.of(student, studentNhun)) {
                if (parent.getChildren().stream().noneMatch(c -> c.getId().equals(child.getId()))) {
                    parent.getChildren().add(child);
                    parentChanged = true;
                }
            }
            if (parentChanged) {
                userRepository.save(parent);
            }

            CourseLevel intro = seedLevel(courseLevelRepository, "Introduction", "Đầu vào: CEFR A1 | Đầu ra: 3.0 - 3.5", "Khóa nền tảng làm quen 4 kỹ năng cho người mới bắt đầu.");
            CourseLevel foundation = seedLevel(courseLevelRepository, "Foundation", "Đầu vào: 3.0 - 3.5 | Đầu ra: 4.0 - 4.5", "Xây dựng nền tảng ngữ pháp, từ vựng và phản xạ cơ bản.");
            CourseLevel preparation = seedLevel(courseLevelRepository, "Preparation", "Đầu vào: 4.0 - 4.5 | Đầu ra: 5.0 - 5.5", "Luyện kỹ năng làm bài và chiến lược từng dạng đề.");
            CourseLevel intensive = seedLevel(courseLevelRepository, "Intensive", "Đầu vào: 5.0 - 5.5 | Đầu ra: 6.0 - 6.5", "Tăng tốc chuyên sâu 4 kỹ năng và luyện đề thực chiến.");
            CourseLevel master = seedLevel(courseLevelRepository, "Master", "Đầu vào: 6.0 - 6.5 | Đầu ra: 7.0+", "Hoàn thiện tư duy học thuật và bứt phá band điểm cao.");

            seedLevelLessonsIfEmpty(levelLessonRepository, intro, "Unit 1: Basics", "Greetings & Everyday Vocabulary");
            seedLevelLessonsIfEmpty(levelLessonRepository, foundation, "Unit 1: Grammar Core", "Present Simple & Daily Routines");
            seedLevelLessonsIfEmpty(levelLessonRepository, preparation, "Unit 1: Reading & Listening", "Skimming, Scanning & Keyword Mapping");
            seedLevelLessonsIfEmpty(levelLessonRepository, intensive, "Unit 1: Writing Task 2", "Opinion & Discussion Essays");
            seedLevelLessonsIfEmpty(levelLessonRepository, master, "Unit 1: Speaking Part 3", "Abstract Reasoning & Idiomatic Language");

            String slides1 = "[{\"id\":\"s1\",\"layout\":\"TITLE_COVER\",\"title\":\"Present Simple & Daily Routines\",\"subtitle\":\"IELTS Foundation 1:1\",\"points\":[\"Diễn tả thói quen hàng ngày\",\"Trạng từ tần suất: always, usually, often\",\"Luyện nói 1:1 với giáo viên\"]},{\"id\":\"s2\",\"layout\":\"KEY_TAKEAWAY\",\"title\":\"Cấu trúc & Lưu ý phát âm\",\"points\":[\"Thêm -s/-es với chủ ngữ ngôi thứ 3 số ít (he/she/it)\",\"Trợ động từ do/does trong câu phủ định và nghi vấn\"]}]";
            String exercises1 = "[{\"id\":\"ex1\",\"phase\":\"PRE_CLASS\",\"title\":\"Bài tập trắc nghiệm ngữ pháp\",\"questions\":[{\"id\":\"q1\",\"prompt\":\"She ____ to school every morning.\",\"options\":[\"go\",\"goes\",\"going\",\"gone\"],\"correctIndex\":1},{\"id\":\"q2\",\"prompt\":\"They ____ coffee in the afternoon.\",\"options\":[\"drinks\",\"drinking\",\"drink\",\"drank\"],\"correctIndex\":2}]}]";

            // Seed 3 standard courses idempotently
            Course course1 = findOrCreateCourse(
                courseRepository,
                "IELTS Foundation 1:1 - K01",
                "Khóa học 1:1 chuẩn hóa phát âm, ngữ pháp nền tảng và kỹ năng Speaking Part 1-2.",
                teacher,
                foundation,
                36
            );
            Course course2 = findOrCreateCourse(
                courseRepository,
                "IELTS Preparation 1:1 - K02",
                "Chiến lược làm bài Reading, Listening và phản xạ Speaking Part 2 chuyên sâu 1:1.",
                teacher,
                preparation,
                36
            );
            Course course3 = findOrCreateCourse(
                courseRepository,
                "IELTS Intensive 1:1 - K03",
                "Luyện đề thực chiến 4 kỹ năng, chấm chữa Writing Task 1 & Task 2 chi tiết.",
                teacher,
                intensive,
                24
            );
            Course course4 = findOrCreateCourse(
                courseRepository,
                "IELTS Introduction 1:1 - K04",
                "Khóa nhập môn cho người mất gốc: bảng phiên âm IPA, 500 từ vựng cốt lõi và phản xạ giao tiếp cơ bản.",
                teacher,
                intro,
                30
            );
            Course course5 = findOrCreateCourse(
                courseRepository,
                "IELTS Master 7.0+ 1:1 - K05",
                "Bứt phá band điểm 7.0 - 8.0+ với tư duy phản biện Speaking Part 3 và lập luận Writing học thuật.",
                teacher,
                master,
                24
            );
            Course course6 = findOrCreateCourse(
                courseRepository,
                "Business English Communication 1:1",
                "Tiếng Anh công sở: viết email chuyên nghiệp, thuyết trình, đàm phán và họp trực tuyến với đối tác.",
                teacher,
                preparation,
                20
            );
            Course course7 = findOrCreateCourse(
                courseRepository,
                "Pronunciation & Speaking Clinic 1:1",
                "Chỉnh sửa phát âm từng âm tiết, trọng âm từ, nối âm và ngữ điệu tự nhiên như người bản xứ.",
                teacher,
                foundation,
                16
            );

            Lesson c1Lesson1 = ensureLesson(lessonRepository, course1, "Unit 1: Daily Life", "Present Simple & Routines", 1, slides1, exercises1);
            ensureLesson(lessonRepository, course1, "Unit 2: Past Events", "Past Simple & Storytelling", 2,
                buildSlides("Past Simple & Storytelling", "IELTS Foundation 1:1",
                    List.of("Động từ có quy tắc (-ed) và bất quy tắc", "Cách kể một kỷ niệm đáng nhớ trong Speaking Part 2", "Các mốc thời gian quá khứ: yesterday, last year, ago"),
                    List.of("Phát âm đuôi -ed: /t/, /d/, /ɪd/", "Kết hợp trạng từ chỉ thời gian để mạch truyện rõ ràng")),
                buildExercises("ex-c1-u2", "PRE_CLASS", "Bài tập Thì Quá Khứ Đơn",
                    q("c1u2q1", "Yesterday, we ____ a very interesting documentary.", List.of("watch", "watched", "watching", "watches"), 1),
                    q("c1u2q2", "She ____ to Da Nang with her family last summer.", List.of("go", "goes", "went", "gone"), 2),
                    q("c1u2q3", "____ you finish your homework before dinner?", List.of("Did", "Do", "Does", "Were"), 0)));
            ensureLesson(lessonRepository, course1, "Unit 3: Pronunciation", "Word Stress & Intonation", 3,
                buildSlides("Word Stress & Intonation", "IELTS Foundation 1:1",
                    List.of("Quy tắc nhấn trọng âm danh từ và động từ 2 âm tiết", "Ngữ điệu lên ở câu hỏi Yes/No và xuống ở câu hỏi Wh-", "Thực hành đọc đoạn văn ngắn"),
                    List.of("Trọng âm sai có thể làm thay đổi nghĩa của từ", "Nghe và lặp lại (Shadowing) 10 phút mỗi ngày")),
                buildExercises("ex-c1-u3", "POST_CLASS", "Bài tập Trọng âm & Ngữ điệu",
                    q("c1u3q1", "Which word has the stress on the SECOND syllable?", List.of("teacher", "student", "prepare", "happy"), 2),
                    q("c1u3q2", "In Yes/No questions, the intonation usually ____ at the end.", List.of("rises", "falls", "stays flat", "stops"), 0)));

            Lesson c2Lesson1 = ensureLesson(lessonRepository, course2, "Unit 1: Reading", "True / False / Not Given Mastery", 1,
                buildSlides("True / False / Not Given Mastery", "IELTS Preparation 1:1",
                    List.of("Phân biệt rõ FALSE (trái ngược thông tin) và NOT GIVEN (không đề cập)", "Tìm từ khóa định vị (names, numbers, dates)", "Cảnh giác với từ tuyệt đối: always, only, all, never"),
                    List.of("Không suy diễn theo kiến thức cá nhân ngoài bài đọc", "Đối chiếu từng mệnh đề trong câu hỏi với đoạn văn")),
                buildExercises("ex-c2-u1", "PRE_CLASS", "Bài tập Reading T/F/NG & Từ đồng nghĩa",
                    q("c2u1q1", "If a statement directly contradicts the passage, the answer is ____.", List.of("TRUE", "FALSE", "NOT GIVEN", "UNKNOWN"), 1),
                    q("c2u1q2", "Which word is closest in meaning to 'ubiquitous'?", List.of("rare", "everywhere", "ancient", "expensive"), 1),
                    q("c2u1q3", "Words like 'all', 'never', 'only' are called ____.", List.of("qualifiers", "pronouns", "conjunctions", "articles"), 0)));
            ensureLesson(lessonRepository, course2, "Unit 2: Listening", "Map Labelling & Multiple Choice", 2,
                buildSlides("Map Labelling & Multiple Choice", "IELTS Preparation 1:1",
                    List.of("Xác định điểm xuất phát và phương hướng: North, South, opposite, adjacent to", "Theo dõi các từ bẫy chuyển hướng (however, actually, instead)", "Loại trừ đáp án nhiễu trong Multiple Choice"),
                    List.of("Đọc kỹ bản đồ trong 30 giây trước khi băng chạy", "Gạch chân từ khóa khác biệt giữa các lựa chọn A, B, C")),
                buildExercises("ex-c2-u2", "POST_CLASS", "Bài tập Từ vựng chỉ đường Listening",
                    q("c2u2q1", "'Adjacent to the library' means ____ the library.", List.of("far from", "next to", "inside", "behind"), 1),
                    q("c2u2q2", "When a speaker says 'We used to put it there, but now...', pay attention to ____.", List.of("the old location", "the new change", "the title", "the speaker's name"), 1)));

            Lesson c3Lesson1 = ensureLesson(lessonRepository, course3, "Unit 1: Writing Task 2", "Agree or Disagree Essay Structure", 1,
                buildSlides("Agree or Disagree Essay Structure", "IELTS Intensive 1:1",
                    List.of("Bố cục 4 đoạn chuẩn: Introduction - Body 1 - Body 2 - Conclusion", "Cách viết Thesis Statement thể hiện quan điểm rõ ràng", "Phát triển ý theo công thức P.E.E.L (Point - Explain - Example - Link)"),
                    List.of("Tránh đưa ví dụ quá chung chung không chứng minh được luận điểm", "Đảm bảo sự liên kết mạch lạc giữa các đoạn bằng từ nối học thuật")),
                buildExercises("ex-c3-u1", "PRE_CLASS", "Bài tập Cấu trúc & Từ nối Writing Task 2",
                    q("c3u1q1", "Which linking phrase best introduces a contrasting idea?", List.of("Furthermore", "Nevertheless", "Consequently", "Similarly"), 1),
                    q("c3u1q2", "A strong Thesis Statement should appear at the end of the ____.", List.of("Introduction", "Body 1", "Body 2", "Conclusion"), 0),
                    q("c3u1q3", "Which verb is more academic than 'make better'?", List.of("do good", "enhance", "get up", "fix"), 1)));
            ensureLesson(lessonRepository, course3, "Unit 2: Speaking Part 3", "Extending Answers Naturally", 2,
                buildSlides("Extending Answers Naturally", "IELTS Intensive 1:1",
                    List.of("Trả lời trực tiếp câu hỏi -> Giải thích nguyên nhân -> Đưa ví dụ thực tế -> So sánh tương phản", "Sử dụng từ vựng C1-C2 một cách tự nhiên", "Xử lý câu hỏi khó bằng câu mở đầu câu giờ hợp lý"),
                    List.of("Không trả lời cụt lủn 1-2 câu trong Part 3", "Giữ tốc độ nói ổn định và phát âm rõ ràng")),
                buildExercises("ex-c3-u2", "POST_CLASS", "Bài tập Mở rộng câu trả lời Speaking Part 3",
                    q("c3u2q1", "Which phrase is natural to buy thinking time in Speaking Part 3?", List.of("I don't know.", "That's a thought-provoking question...", "Next question please.", "Wait a minute."), 1),
                    q("c3u2q2", "To compare the past and present, we can use ____.", List.of("used to + V", "will be + V-ing", "must have + V3", "had better + V"), 0)));

            // Course 4: Introduction
            ensureLesson(lessonRepository, course4, "Unit 1: IPA Foundation", "44 Âm chuẩn IPA & Ghép vần", 1,
                buildSlides("44 Âm chuẩn IPA & Ghép vần", "IELTS Introduction 1:1",
                    List.of("Phân biệt nguyên âm ngắn và nguyên âm dài (/ɪ/ vs /iː/, /ʊ/ vs /uː/)", "Các cặp phụ âm hữu thanh và vô thanh (/p/-/b/, /t/-/d/)", "Luyện đọc 20 từ vựng thông dụng"),
                    List.of("Mở khẩu hình đúng là chìa khóa để nói rõ ràng", "Luôn tra phiên âm IPA khi học từ mới")),
                buildExercises("ex-c4-u1", "PRE_CLASS", "Kiểm tra nhận diện âm IPA",
                    q("c4u1q1", "Which word contains the long vowel /iː/?", List.of("sit", "seat", "bit", "hit"), 1),
                    q("c4u1q2", "The consonant /p/ in 'pen' is ____.", List.of("voiced", "voiceless", "nasal", "vowel"), 1)));
            ensureLesson(lessonRepository, course4, "Unit 2: Core Sentences", "Giới thiệu bản thân & Sở thích", 2,
                buildSlides("Giới thiệu bản thân & Sở thích", "IELTS Introduction 1:1",
                    List.of("Mẫu câu giới thiệu quê quán, nghề nghiệp, học tập", "Cách nói về sở thích: be keen on, be fond of, enjoy + V-ing", "Thực hành hội thoại hỏi đáp 1:1"),
                    List.of("Sau 'enjoy', 'keen on', 'fond of' luôn dùng V-ing hoặc danh từ", "Trả lời thêm 1 ý phụ thay vì chỉ nói 'Yes/No'")),
                buildExercises("ex-c4-u2", "POST_CLASS", "Bài tập Mẫu câu giới thiệu",
                    q("c4u2q1", "I am really keen on ____ English podcasts.", List.of("listen", "to listen", "listening", "listened"), 2),
                    q("c4u2q2", "Where ____ you come from?", List.of("are", "do", "is", "does"), 1)));

            // Course 5: Master 7.0+
            ensureLesson(lessonRepository, course5, "Unit 1: Academic Lexical Resource", "Collocations & Hedging Language", 1,
                buildSlides("Academic Lexical Resource", "IELTS Master 7.0+",
                    List.of("Sử dụng ngôn ngữ giảm nhẹ (Hedging): tend to, arguably, is likely to", "Collocations chủ đề Môi trường, Công nghệ, Giáo dục", "Tránh lặp từ bằng phép thế và danh từ hóa (Nominalization)"),
                    List.of("Độ chính xác của collocation quan trọng hơn từ hiếm nhưng dùng sai ngữ cảnh", "Hedging giúp lập luận khách quan và đạt band 7.0+")),
                buildExercises("ex-c5-u1", "PRE_CLASS", "Bài tập Academic Collocations & Hedging",
                    q("c5u1q1", "Which sentence uses academic hedging appropriately?", List.of("Technology destroys all jobs.", "Automation is likely to displace certain routine jobs.", "Everyone hates AI.", "Robots will kill all work."), 1),
                    q("c5u1q2", "Choose the natural collocation: '____ a detrimental impact on'", List.of("do", "make", "have", "give"), 2),
                    q("c5u1q3", "Nominalization turns verbs/adjectives into ____.", List.of("adverbs", "nouns", "prepositions", "interjections"), 1)));
            ensureLesson(lessonRepository, course5, "Unit 2: Band 8.0 Speaking", "Coherence & Idiomatic Expressions", 2,
                buildSlides("Coherence & Idiomatic Expressions", "IELTS Master 7.0+",
                    List.of("Dùng thành ngữ tự nhiên đúng ngữ cảnh (a double-edged sword, hit the ground running)", "Phát triển lập luận đa chiều cho Speaking Part 3", "Kiểm soát nhịp điệu và nhấn trọng âm câu (Sentence Stress)"),
                    List.of("Không nhồi nhét thành ngữ sáo rỗng", "Nhấn vào từ mang thông tin chính (content words)")),
                buildExercises("ex-c5-u2", "POST_CLASS", "Bài tập Idioms & Discourse Markers",
                    q("c5u2q1", "'A double-edged sword' means something that has ____.", List.of("only benefits", "both advantages and disadvantages", "no effect", "high cost"), 1),
                    q("c5u2q2", "Which discourse marker introduces a personal viewpoint?", List.of("From my perspective", "In conclusion", "On the other hand", "Therefore"), 0)));

            // Course 6: Business English
            ensureLesson(lessonRepository, course6, "Unit 1: Professional Emails", "Viết Email công việc chuẩn mực", 1,
                buildSlides("Viết Email công việc chuẩn mực", "Business English 1:1",
                    List.of("Cấu trúc Email: Subject Line rõ ràng -> Salutation -> Opening -> Body -> Call to Action -> Sign-off", "Phân biệt giọng điệu Formal và Semi-formal", "Các mẫu câu đính kèm file và nhắc lịch lịch sự"),
                    List.of("Subject line cần tóm tắt hành động hoặc nội dung chính", "Luôn kiểm tra file đính kèm trước khi bấm Send")),
                buildExercises("ex-c6-u1", "PRE_CLASS", "Bài tập Email công sở",
                    q("c6u1q1", "Which closing is most appropriate for a formal business email?", List.of("See ya!", "Yours sincerely,", "Love,", "Bye bye"), 1),
                    q("c6u1q2", "Complete: 'Please find ____ the quarterly report.'", List.of("attached", "attach", "attaching", "attachment"), 0)));
            ensureLesson(lessonRepository, course6, "Unit 2: Meetings & Negotiations", "Điều phối cuộc họp & Đàm phán", 2,
                buildSlides("Điều phối cuộc họp & Đàm phán", "Business English 1:1",
                    List.of("Mở đầu cuộc họp và nêu Agenda", "Ngắt lời lịch sự và xin phát biểu ý kiến", "Đưa ra đề xuất thỏa hiệp (Compromise & Counter-offer)"),
                    List.of("Dùng cấu trúc câu điều kiện loại 2 để đàm phán mềm dẻo hơn", "Tóm tắt lại Action Items trước khi kết thúc họp")),
                buildExercises("ex-c6-u2", "POST_CLASS", "Bài tập Giao tiếp trong cuộc họp",
                    q("c6u2q1", "How do you politely interrupt in a meeting?", List.of("Shut up!", "Excuse me, may I jump in here for a moment?", "Stop talking now.", "Listen to me!"), 1),
                    q("c6u2q2", "Which phrase summarizes tasks at the end of a meeting?", List.of("Let's recap the action items.", "Nice weather today.", "Who wants coffee?", "Let's start over."), 0)));

            // Course 7: Pronunciation & Speaking Clinic
            ensureLesson(lessonRepository, course7, "Unit 1: Linking & Connected Speech", "Nối âm & Giảm âm tự nhiên", 1,
                buildSlides("Nối âm & Giảm âm tự nhiên", "Pronunciation Clinic 1:1",
                    List.of("Quy tắc nối phụ âm cuối với nguyên âm đầu (Consonant-to-Vowel linking)", "Âm schwa /ə/ trong các từ chức năng (to, for, of, and)", "Nuốt âm (Elision) trong cụm từ thông dụng"),
                    List.of("Nối âm giúp câu nói mượt mà và tiết kiệm hơi", "Luyện tập chậm từng cụm 3-4 từ trước khi tăng tốc")),
                buildExercises("ex-c7-u1", "PRE_CLASS", "Bài tập Nối âm & Âm Schwa",
                    q("c7u1q1", "In natural speech, 'turn_it_off' is linked as ____.", List.of("tur-ni-toff", "turn it off separately", "tur-it-off", "turn-toff"), 0),
                    q("c7u1q2", "The most common unstressed vowel sound in English is ____.", List.of("/iː/", "/ə/ (schwa)", "/aɪ/", "/ɔː/"), 1)));

            // Enroll students across courses
            ensureEnrollment(enrollmentRepository, student, course1);
            ensureEnrollment(enrollmentRepository, student, course4);
            ensureEnrollment(enrollmentRepository, student, course7);
            ensureEnrollment(enrollmentRepository, studentNhun, course1);
            ensureEnrollment(enrollmentRepository, studentNhun, course2);
            ensureEnrollment(enrollmentRepository, studentNhun, course6);
            ensureEnrollment(enrollmentRepository, studentVy, course2);
            ensureEnrollment(enrollmentRepository, studentVy, course4);
            ensureEnrollment(enrollmentRepository, studentTrang, course3);
            ensureEnrollment(enrollmentRepository, studentTrang, course5);
            ensureEnrollment(enrollmentRepository, studentTrang, course6);

            // Only seed relational activity records if class_sessions is empty
            if (classSessionRepository.count() == 0) {
                // Course 1 - Student Mẫu (Completed + Booked + Available)
                ScheduleSlot c1Completed = saveSlot(scheduleSlotRepository, course1, teacher, student, c1Lesson1, "WEDNESDAY", LocalTime.of(19, 0), LocalTime.of(20, 0), "Buổi học đã hoàn thành (Unit 1)", ScheduleStatus.COMPLETED);
                bookingHistoryRepository.save(new ScheduleBookingHistory(c1Completed, student, "BOOKED"));
                ClassSession s1Done = new ClassSession(c1Completed, student, LocalDate.now().minusDays(7));
                s1Done.complete();
                s1Done = classSessionRepository.save(s1Done);
                saveAttendance(attendanceRepository, c1Completed, student, true);
                saveReview(sessionReviewRepository, s1Done, student, teacher, 5, "Giáo viên giảng rất dễ hiểu, sửa phát âm chi tiết.");

                ScheduleSlot c1Booked = saveSlot(scheduleSlotRepository, course1, teacher, student, c1Lesson1, "MONDAY", LocalTime.of(19, 30), LocalTime.of(20, 30), "Lịch học cố định tối Thứ Hai", ScheduleStatus.BOOKED);
                bookingHistoryRepository.save(new ScheduleBookingHistory(c1Booked, student, "BOOKED"));
                ClassSession s1Up = classSessionRepository.save(new ClassSession(c1Booked, student, LocalDate.now().plusDays(2)));
                classSessionRepository.save(new ClassSession(c1Booked, student, LocalDate.now().plusDays(9)));
                saveLeaveRequest(leaveRequestRepository, s1Up, student, "Em có lịch thi trên trường vào tối hôm đó, xin phép chuyển sang buổi khác.");

                // Course 2 - Nhun & Vy
                ScheduleSlot c2BookedNhun = saveSlot(scheduleSlotRepository, course2, teacher, studentNhun, c2Lesson1, "TUESDAY", LocalTime.of(18, 0), LocalTime.of(19, 0), "Lớp 1:1 của Nhun", ScheduleStatus.BOOKED);
                bookingHistoryRepository.save(new ScheduleBookingHistory(c2BookedNhun, studentNhun, "BOOKED"));
                ClassSession s2NhunDone = new ClassSession(c2BookedNhun, studentNhun, LocalDate.now().minusDays(5));
                s2NhunDone.complete();
                s2NhunDone = classSessionRepository.save(s2NhunDone);
                classSessionRepository.save(new ClassSession(c2BookedNhun, studentNhun, LocalDate.now().plusDays(3)));
                saveAttendance(attendanceRepository, c2BookedNhun, studentNhun, true);
                saveReview(sessionReviewRepository, s2NhunDone, studentNhun, teacher, 5, "Thầy/cô hướng dẫn kỹ năng Reading rất sát đề.");

                ScheduleSlot c2CompletedVy = saveSlot(scheduleSlotRepository, course2, teacher, studentVy, c2Lesson1, "THURSDAY", LocalTime.of(18, 0), LocalTime.of(19, 0), "Lớp 1:1 của Vy", ScheduleStatus.COMPLETED);
                bookingHistoryRepository.save(new ScheduleBookingHistory(c2CompletedVy, studentVy, "BOOKED"));
                ClassSession s2VyDone = new ClassSession(c2CompletedVy, studentVy, LocalDate.now().minusDays(3));
                s2VyDone.complete();
                classSessionRepository.save(s2VyDone);
                saveAttendance(attendanceRepository, c2CompletedVy, studentVy, false);

                // Course 3 - Trang
                ScheduleSlot c3BookedTrang = saveSlot(scheduleSlotRepository, course3, teacher, studentTrang, c3Lesson1, "SATURDAY", LocalTime.of(9, 0), LocalTime.of(10, 0), "Lớp 1:1 của Trang", ScheduleStatus.BOOKED);
                bookingHistoryRepository.save(new ScheduleBookingHistory(c3BookedTrang, studentTrang, "BOOKED"));
                ClassSession s3TrangUp = classSessionRepository.save(new ClassSession(c3BookedTrang, studentTrang, LocalDate.now().plusDays(4)));
                saveLeaveRequest(leaveRequestRepository, s3TrangUp, studentTrang, "Em bị trùng lịch học thêm buổi sáng thứ Bảy.");

                // Available slots for booking
                saveSlot(scheduleSlotRepository, course1, teacher, null, null, "FRIDAY", LocalTime.of(20, 0), LocalTime.of(21, 0), "Khung giờ trống Foundation", ScheduleStatus.AVAILABLE);
                saveSlot(scheduleSlotRepository, course2, teacher, null, null, "SUNDAY", LocalTime.of(19, 0), LocalTime.of(20, 0), "Khung giờ trống Preparation", ScheduleStatus.AVAILABLE);
                saveSlot(scheduleSlotRepository, course3, teacher, null, null, "SUNDAY", LocalTime.of(20, 30), LocalTime.of(21, 30), "Khung giờ trống Intensive", ScheduleStatus.AVAILABLE);
            }

            // Ensure every standard course has 3 schedule slots (09:00-10:30, 14:00-15:30, 17:00-18:30)
            List<Course> standardCourses = List.of(course1, course2, course3, course4, course5, course6, course7);
            List<String> days = List.of("MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY");
            for (int i = 0; i < standardCourses.size(); i++) {
                ensureThreeStandardSlots(scheduleSlotRepository, standardCourses.get(i), teacher, days.get(i));
            }

            // Use the shared IELTS artwork for every course thumbnail.
            for (Course c : courseRepository.findAll()) {
                c.setThumbnailUrl(sharedCourseThumbnail());
                courseRepository.save(c);
            }

            // Seed 5 additional courses inspired by "Khóa học tiếng anh Introduction" (36 sessions, 12 lessons, 3 slots/week 09:00-10:30)
            User teacherDung = userRepository.findByEmail("dung@gmail.com").orElse(teacher);
            User teacherMinhAnh = seedUser(userRepository, passwordEncoder, "Cô Minh Anh", "minhanh.teacher@educonnect.vn", "0902000011", UserRole.TEACHER);
            User teacherHoangNam = seedUser(userRepository, passwordEncoder, "Thầy Hoàng Nam", "hoangnam.teacher@educonnect.vn", "0902000012", UserRole.TEACHER);
            User teacherThaoNguyen = seedUser(userRepository, passwordEncoder, "Cô Thảo Nguyên", "thaonguyen.teacher@educonnect.vn", "0902000013", UserRole.TEACHER);

            seedFiveMorningCourses(
                courseRepository,
                lessonRepository,
                scheduleSlotRepository,
                List.of(
                    new MorningCourseSpec("Khóa học tiếng Anh Foundation (3.5 - 4.5)", "Xây dựng nền tảng ngữ pháp, phát âm và phản xạ giao tiếp 1:1 theo lộ trình 36 buổi.", teacherDung, foundation, sharedCourseThumbnail(), List.of("MONDAY", "WEDNESDAY", "FRIDAY")),
                    new MorningCourseSpec("Khóa học tiếng Anh Preparation (4.5 - 5.5)", "Luyện chiến lược 4 kỹ năng Reading, Listening, Speaking, Writing chuẩn band 5.5.", teacherDung, preparation, sharedCourseThumbnail(), List.of("TUESDAY", "THURSDAY", "SATURDAY")),
                    new MorningCourseSpec("Khóa học tiếng Anh Intensive (5.5 - 6.5)", "Tăng tốc giải đề thực chiến và chấm chữa chi tiết 1:1 hướng tới band 6.5.", teacherMinhAnh, intensive, sharedCourseThumbnail(), List.of("MONDAY", "WEDNESDAY", "FRIDAY")),
                    new MorningCourseSpec("Khóa học tiếng Anh Master (7.0+)", "Hoàn thiện tư duy học thuật, collocation nâng cao và phản biện Speaking Part 3.", teacherHoangNam, master, sharedCourseThumbnail(), List.of("MONDAY", "WEDNESDAY", "FRIDAY")),
                    new MorningCourseSpec("Khóa học Giao tiếp & Phát âm Thực chiến", "Chuẩn hóa bảng âm IPA, nối âm, ngữ điệu và phản xạ hội thoại công việc hàng ngày.", teacherThaoNguyen, intro, sharedCourseThumbnail(), List.of("TUESDAY", "THURSDAY", "SATURDAY"))
                )
            );

            // Submissions
            if (submissionRepository.count() == 0) {
                saveSubmission(submissionRepository, objectMapper, c1Lesson1, student, "{\"answers\":{\"q1\":1,\"q2\":2}}", new BigDecimal("9.00"), "Làm bài rất tốt! Chú ý thêm ngữ điệu khi đọc câu hỏi.", true);
                saveSubmission(submissionRepository, objectMapper, c2Lesson1, studentNhun, "{\"answers\":{\"q1\":1,\"q2\":2}}", new BigDecimal("10.00"), "Chấm tự động bài tập trắc nghiệm", true);
                saveSubmission(submissionRepository, objectMapper, c2Lesson1, studentVy, "{\"answers\":{\"q1\":0,\"q2\":2}}", new BigDecimal("5.00"), "Cần ôn lại phần thì hiện tại đơn.", false);
                saveSubmission(submissionRepository, objectMapper, c3Lesson1, studentTrang, "{\"essay\":\"In modern society, online learning offers flexibility...\"}", null, null, false);
            }

            // Notifications
            if (notificationRepository.count() == 0) {
                saveNotification(notificationRepository, student, NotificationType.HOMEWORK_GRADED, "Bài tập đã được chấm", "Present Simple & Routines · Điểm: 9.00");
                saveNotification(notificationRepository, studentNhun, NotificationType.HOMEWORK_GRADED, "Bài tập đã được chấm", "True / False / Not Given Mastery · Điểm: 10.00");
                saveNotification(notificationRepository, parent, NotificationType.HOMEWORK_GRADED, "Kết quả bài tập mới", "Học viên Mẫu đạt 9.00 điểm và Nhun đạt 10.00 điểm.");
                saveNotification(notificationRepository, teacher, NotificationType.SYSTEM, "Yêu cầu xin nghỉ mới", "Học viên Mẫu và Trang vừa gửi yêu cầu xin nghỉ buổi học.");
                saveNotification(notificationRepository, admin, NotificationType.SYSTEM, "Hệ thống đã sẵn sàng", "Dữ liệu mẫu chuẩn cho 4 phân hệ đã được khởi tạo.");
            }

            // Support Messages
            if (supportMessageRepository.count() == 0) {
                saveSupport(supportMessageRepository, student, student, "Thầy/cô cho em hỏi tài liệu ôn tập Unit 2 xem ở đâu ạ?");
                saveSupport(supportMessageRepository, student, teacher, "Em vào mục Khóa học -> Unit 2 -> Xem Slide nhé!");
                saveSupport(supportMessageRepository, studentNhun, studentNhun, "Em muốn xin thêm bài tập Reading Part 2 ạ.");
                saveSupport(supportMessageRepository, studentNhun, teacher, "Thầy/cô đã mở thêm bài tập ở Unit 2 khóa Preparation cho Nhun rồi nhé.");
            }

            System.out.println(
                "DATA_SEEDER_DONE users=" + userRepository.count()
                + " levels=" + courseLevelRepository.count()
                + " level_lessons=" + levelLessonRepository.count()
                + " courses=" + courseRepository.count()
                + " lessons=" + lessonRepository.count()
                + " enrollments=" + enrollmentRepository.count()
                + " slots=" + scheduleSlotRepository.count()
                + " sessions=" + classSessionRepository.count()
                + " attendances=" + attendanceRepository.count()
                + " submissions=" + submissionRepository.count()
                + " notifications=" + notificationRepository.count()
                + " support=" + supportMessageRepository.count()
                + " reviews=" + sessionReviewRepository.count()
                + " leaves=" + leaveRequestRepository.count()
            );
        });
        };
    }

    private record MorningCourseSpec(
        String title,
        String description,
        User teacher,
        CourseLevel level,
        String thumbnailUrl,
        List<String> days
    ) {}

    private void seedFiveMorningCourses(
        CourseRepository courseRepo,
        LessonRepository lessonRepo,
        ScheduleSlotRepository slotRepo,
        List<MorningCourseSpec> specs
    ) {
        List<String> unitTopics = List.of(
            "Unit 1: Greetings & Daily Routines",
            "Unit 2: Family, Work & Study",
            "Unit 3: Food, Travel & Culture",
            "Unit 4: Technology & Media",
            "Unit 5: Environment & Society",
            "Unit 6: Review & Speaking Mock Test"
        );
        for (MorningCourseSpec spec : specs) {
            Course course = courseRepo.findByTeacherId(spec.teacher().getId()).stream()
                .filter(c -> spec.title().equalsIgnoreCase(c.getTitle()))
                .findFirst()
                .orElseGet(() -> {
                    Course c = new Course();
                    c.setTitle(spec.title());
                    c.setDescription(spec.description());
                    c.setTeacher(spec.teacher());
                    c.setLevelId(spec.level().getId());
                    c.setLevelName(spec.level().getName());
                    c.setTotalSessions(36);
                    c.setStartDate(LocalDate.now());
                    c.setEndDate(LocalDate.now().plusMonths(3));
                    c.setThumbnailUrl(spec.thumbnailUrl());
                    return courseRepo.save(c);
                });

            if (lessonRepo.countByCourseId(course.getId()) == 0) {
                for (int idx = 0; idx < unitTopics.size(); idx++) {
                    String unit = unitTopics.get(idx);
                    String lessonTitle = "Buổi " + (idx * 2 + 1) + ": Lý thuyết & Thực hành 1:1";
                    String practiceTitle = "Buổi " + (idx * 2 + 2) + ": Luyện tập & Chữa bài";
                    ensureLesson(
                        lessonRepo, course, unit, lessonTitle, idx * 2 + 1,
                        buildSlides(lessonTitle, spec.title(),
                            List.of("Mục tiêu trọng tâm: " + unit, "Từ vựng & cấu trúc câu cốt lõi", "Thực hành hội thoại 1:1 với " + spec.teacher().getFullName()),
                            List.of("Ôn tập ghi chú sau buổi học", "Hoàn thành bài tập trắc nghiệm đính kèm")),
                        buildExercises("ex-" + idx + "-a", "PRE_CLASS", "Bài tập chuẩn bị " + unit,
                            q("q1", "Choose the best response for " + unit + ":", List.of("Option A", "Option B (Correct)", "Option C", "Option D"), 1),
                            q("q2", "Which structure is grammatically accurate?", List.of("He go daily", "He goes daily", "He going daily", "He gone daily"), 1))
                    );
                    ensureLesson(
                        lessonRepo, course, unit, practiceTitle, idx * 2 + 2,
                        buildSlides(practiceTitle, spec.title(),
                            List.of("Chữa lỗi phát âm & ngữ pháp từ buổi trước", "Mở rộng ý trả lời tự nhiên", "Kiểm tra nhanh tiến độ"),
                            List.of("Luyện nói lại các câu đã sửa", "Chuẩn bị cho Unit tiếp theo")),
                        buildExercises("ex-" + idx + "-b", "POST_CLASS", "Bài tập củng cố " + unit,
                            q("q3", "Select the correct collocation:", List.of("make a mistake", "do a mistake", "have a mistake", "take a mistake"), 0),
                            q("q4", "They ____ practiced speaking for 30 minutes.", List.of("has", "have", "is", "was"), 1))
                    );
                }
            }

            if (slotRepo.countByCourseId(course.getId()) >= 2) {
                continue;
            }
            List<ScheduleSlot> teacherSlots = slotRepo.findByTeacherId(spec.teacher().getId());
            int added = (int) slotRepo.countByCourseId(course.getId());
            for (String day : spec.days()) {
                if (added >= 2) break;
                boolean conflict = teacherSlots.stream().anyMatch(s ->
                    (s.getStatus() == ScheduleStatus.AVAILABLE || s.getStatus() == ScheduleStatus.BOOKED)
                        && day.equalsIgnoreCase(s.getDayOfWeek())
                        && LocalTime.of(9, 0).equals(s.getStartTime())
                );
                if (!conflict) {
                    ScheduleSlot slot = saveSlot(
                        slotRepo, course, spec.teacher(), null, null,
                        day, LocalTime.of(9, 0), LocalTime.of(10, 30),
                        "Lịch cố định 2 buổi/tuần (09:00 - 10:30)",
                        ScheduleStatus.AVAILABLE
                    );
                    teacherSlots.add(slot);
                    added++;
                }
            }
        }
    }

    private String sharedCourseThumbnail() {
        return "/images/courses/ielts-course.png";
    }

    private Course findOrCreateCourse(CourseRepository repo, String title, String desc, User teacher, CourseLevel level, int totalSessions) {
        return repo.findByTeacherId(teacher.getId()).stream()
            .filter(c -> title.equalsIgnoreCase(c.getTitle()))
            .findFirst()
            .orElseGet(() -> {
                Course c = new Course();
                c.setTitle(title);
                c.setDescription(desc);
                c.setTeacher(teacher);
                c.setLevelId(level.getId());
                c.setLevelName(level.getName());
                c.setTotalSessions(totalSessions);
                c.setStartDate(LocalDate.now().minusDays(14));
                c.setEndDate(LocalDate.now().plusMonths(3));
                return repo.save(c);
            });
    }

    private String buildSlides(String mainTitle, String subtitle, List<String> points1, List<String> points2) {
        try {
            return new ObjectMapper().writeValueAsString(List.of(
                java.util.Map.of("id", "s1", "layout", "TITLE_COVER", "title", mainTitle, "subtitle", subtitle, "points", points1),
                java.util.Map.of("id", "s2", "layout", "KEY_TAKEAWAY", "title", "Điểm trọng tâm & Thực hành", "points", points2)
            ));
        } catch (Exception ex) {
            return "[]";
        }
    }

    private java.util.Map<String, Object> q(String id, String prompt, List<String> options, int correctIndex) {
        return java.util.Map.of("id", id, "prompt", prompt, "options", options, "correctIndex", correctIndex);
    }

    @SafeVarargs
    private final String buildExercises(String exId, String phase, String title, java.util.Map<String, Object>... questions) {
        try {
            return new ObjectMapper().writeValueAsString(List.of(
                java.util.Map.of("id", exId, "phase", phase, "title", title, "questions", List.of(questions))
            ));
        } catch (Exception ex) {
            return "[]";
        }
    }

    private Lesson ensureLesson(LessonRepository repo, Course course, String unitTitle, String title, int orderIndex, String slidesJson, String exercisesJson) {
        return repo.findByCourseIdOrderByOrderIndexAsc(course.getId()).stream()
            .filter(l -> title.equalsIgnoreCase(l.getTitle()))
            .findFirst()
            .map(existing -> {
                if (existing.getExercisesJson() != null && !existing.getExercisesJson().contains("\"questions\"")) {
                    existing.setSlidesJson(slidesJson);
                    existing.setExercisesJson(exercisesJson);
                    return repo.save(existing);
                }
                return existing;
            })
            .orElseGet(() -> {
                Lesson lesson = new Lesson();
                lesson.setCourse(course);
                lesson.setUnitTitle(unitTitle);
                lesson.setTitle(title);
                lesson.setOrderIndex(orderIndex);
                lesson.setSlidesJson(slidesJson);
                lesson.setExercisesJson(exercisesJson);
                return repo.save(lesson);
            });
    }

    private void ensureEnrollment(EnrollmentRepository repo, User student, Course course) {
        if (!repo.existsByStudentIdAndCourseIdAndStatus(student.getId(), course.getId(), "ACTIVE")) {
            repo.save(new Enrollment(student, course));
        }
    }

    private void ensureThreeStandardSlots(ScheduleSlotRepository repo, Course course, User teacher, String day) {
        long existingCount = repo.countByCourseId(course.getId());
        if (existingCount >= 2) return;
        List<ScheduleSlot> teacherSlots = repo.findByTeacherId(teacher.getId());
        List<LocalTime[]> windows = List.of(
            new LocalTime[]{LocalTime.of(9, 0), LocalTime.of(10, 30)},
            new LocalTime[]{LocalTime.of(14, 0), LocalTime.of(15, 30)},
            new LocalTime[]{LocalTime.of(17, 0), LocalTime.of(18, 30)}
        );
        for (LocalTime[] w : windows) {
            if (existingCount >= 2) break;
            boolean conflict = teacherSlots.stream().anyMatch(s ->
                (s.getStatus() == ScheduleStatus.AVAILABLE || s.getStatus() == ScheduleStatus.BOOKED)
                    && day.equalsIgnoreCase(s.getDayOfWeek())
                    && w[0].equals(s.getStartTime())
            );
            if (!conflict) {
                ScheduleSlot created = saveSlot(
                    repo, course, teacher, null, null,
                    day, w[0], w[1],
                    "Ca học 1.5 tiếng (" + w[0] + " - " + w[1] + ")",
                    ScheduleStatus.AVAILABLE
                );
                teacherSlots.add(created);
                existingCount++;
            }
        }
    }

    private ScheduleSlot saveSlot(ScheduleSlotRepository repo, Course course, User teacher, User student, Lesson lesson, String day, LocalTime start, LocalTime end, String note, ScheduleStatus status) {
        ScheduleSlot slot = new ScheduleSlot();
        slot.setCourse(course);
        slot.setTeacher(teacher);
        slot.setStudent(student);
        slot.setLesson(lesson);
        slot.setDayOfWeek(day);
        slot.setStartTime(start);
        slot.setEndTime(end);
        slot.setNote(note);
        slot.setStatus(status);
        return repo.save(slot);
    }

    private void saveAttendance(AttendanceRepository repo, ScheduleSlot slot, User student, boolean present) {
        Attendance att = new Attendance();
        att.setScheduleSlot(slot);
        att.setStudent(student);
        att.setPresent(present);
        repo.save(att);
    }

    private void saveReview(SessionReviewRepository repo, ClassSession session, User student, User teacher, int rating, String comment) {
        SessionReview review = new SessionReview();
        review.setClassSession(session);
        review.setStudent(student);
        review.setTeacher(teacher);
        review.setRating(rating);
        review.setComment(comment);
        repo.save(review);
    }

    private void saveLeaveRequest(LeaveRequestRepository repo, ClassSession session, User student, String reason) {
        LeaveRequest lr = new LeaveRequest();
        lr.setClassSession(session);
        lr.setStudent(student);
        lr.setReason(reason);
        lr.setStatus("PENDING");
        repo.save(lr);
    }

    private void saveSubmission(SubmissionRepository repo, ObjectMapper mapper, Lesson lesson, User student, String json, BigDecimal score, String feedback, boolean notifiedParent) {
        try {
            Submission sub = new Submission();
            sub.setLesson(lesson);
            sub.setStudent(student);
            sub.setAttemptNo(1);
            sub.setAnswersJson(mapper.readTree(json));
            sub.setScore(score);
            sub.setTeacherFeedback(feedback);
            sub.setNotifiedParent(notifiedParent);
            if (score != null) {
                sub.setGradedAt(OffsetDateTime.now().minusDays(1));
            }
            repo.save(sub);
        } catch (Exception ignored) {
        }
    }

    private void saveNotification(NotificationRepository repo, User user, NotificationType type, String title, String message) {
        Notification n = new Notification();
        n.setUser(user);
        n.setType(type);
        n.setTitle(title);
        n.setMessage(message);
        repo.save(n);
    }

    private void saveSupport(SupportMessageRepository repo, User student, User sender, String content) {
        SupportMessage msg = new SupportMessage();
        msg.setStudent(student);
        msg.setSender(sender);
        msg.setContent(content);
        repo.save(msg);
    }

    private void seedLevelLessonsIfEmpty(
        LevelLessonRepository levelLessonRepository,
        CourseLevel level,
        String unitTitle,
        String title
    ) {
        if (levelLessonRepository.countByLevelId(level.getId()) > 0) {
            return;
        }
        LevelLesson ll = new LevelLesson();
        ll.setLevel(level);
        ll.setUnitTitle(unitTitle);
        ll.setTitle(title);
        ll.setOrderIndex(1);
        ll.setSlidesJson("[{\"title\":\"" + title + "\",\"bullets\":[\"Mục tiêu bài học\",\"Từ vựng trọng tâm\",\"Thực hành 1:1\"]}]");
        ll.setExercisesJson("[{\"id\":\"ex1\",\"question\":\"Choose the correct verb form\",\"options\":[\"is\",\"are\",\"am\",\"be\"],\"correctIndex\":0}]");
        levelLessonRepository.save(ll);
    }

    private CourseLevel seedLevel(
        CourseLevelRepository courseLevelRepository,
        String name,
        String targetRange,
        String description
    ) {
        return courseLevelRepository.findByNameIgnoreCase(name).orElseGet(() -> {
            CourseLevel level = new CourseLevel();
            level.setName(name);
            level.setTargetRange(targetRange);
            level.setDescription(description);
            return courseLevelRepository.save(level);
        });
    }

    private User seedUser(
        UserRepository userRepository,
        PasswordEncoder passwordEncoder,
        String fullName,
        String email,
        String phone,
        UserRole role
    ) {
        return userRepository.findByEmail(email).orElseGet(() -> {
            User user = new User();
            user.setFullName(fullName);
            user.setEmail(email);
            user.setPhone(phone);
            user.setPasswordHash(passwordEncoder.encode("123456"));
            user.setRole(role);
            user.setActive(true);
            return userRepository.save(user);
        });
    }
}
