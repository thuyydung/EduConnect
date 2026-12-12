-- EduConnect Migration 002: Course Levels, EduConnect Slide Templates & Pre/Post-Class Exercises
-- Run this script in Supabase -> SQL Editor -> New Query

CREATE TABLE IF NOT EXISTS course_levels (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL UNIQUE,
    target_range VARCHAR(120),
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS level_lessons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    level_id UUID NOT NULL REFERENCES course_levels(id) ON DELETE CASCADE,
    unit_title VARCHAR(200) NOT NULL,
    title VARCHAR(200) NOT NULL,
    order_index INT NOT NULL DEFAULT 0,
    slides_json TEXT NOT NULL DEFAULT '[]',
    exercises_json TEXT NOT NULL DEFAULT '[]'
);

ALTER TABLE courses
    ADD COLUMN IF NOT EXISTS level_id UUID REFERENCES course_levels(id),
    ADD COLUMN IF NOT EXISTS level_name VARCHAR(100);

ALTER TABLE lessons
    ADD COLUMN IF NOT EXISTS slides_json TEXT NOT NULL DEFAULT '[]',
    ADD COLUMN IF NOT EXISTS exercises_json TEXT NOT NULL DEFAULT '[]';

-- Ensure defaults exist even if course_levels was created beforehand by JPA/Hibernate
ALTER TABLE course_levels
    ALTER COLUMN id SET DEFAULT gen_random_uuid(),
    ALTER COLUMN created_at SET DEFAULT NOW();

-- Seed 5 standard EduConnect center levels
INSERT INTO course_levels (id, name, target_range, description) VALUES
    (gen_random_uuid(), 'Introduction', 'Đầu vào: CEFR A1 | Đầu ra: 3.0 - 3.5', 'Khóa nền tảng làm quen 4 kỹ năng cho người mới bắt đầu.'),
    (gen_random_uuid(), 'Foundation', 'Đầu vào: 3.0 - 3.5 | Đầu ra: 4.0 - 4.5', 'Xây dựng nền tảng ngữ pháp, từ vựng và phản xạ cơ bản.'),
    (gen_random_uuid(), 'Preparation', 'Đầu vào: 4.0 - 4.5 | Đầu ra: 5.0 - 5.5', 'Luyện kỹ năng làm bài và chiến lược từng dạng đề.'),
    (gen_random_uuid(), 'Intensive', 'Đầu vào: 5.0 - 5.5 | Đầu ra: 6.0 - 6.5', 'Tăng tốc chuyên sâu 4 kỹ năng và luyện đề thực chiến.'),
    (gen_random_uuid(), 'Master', 'Đầu vào: 6.0 - 6.5 | Đầu ra: 7.0+', 'Hoàn thiện tư duy học thuật và bứt phá band điểm cao.')
ON CONFLICT (name) DO NOTHING;
