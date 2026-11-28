-- EduConnect Migration 003: Course Total Sessions (default 36), Start Date & End Date

ALTER TABLE courses
    ADD COLUMN IF NOT EXISTS total_sessions INT DEFAULT 36,
    ADD COLUMN IF NOT EXISTS start_date DATE,
    ADD COLUMN IF NOT EXISTS end_date DATE;

UPDATE courses
SET total_sessions = 36
WHERE total_sessions IS NULL;
