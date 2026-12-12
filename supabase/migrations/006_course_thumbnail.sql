-- EduConnect Migration 006: Course Thumbnail Image URL

ALTER TABLE courses
    ADD COLUMN IF NOT EXISTS thumbnail_url TEXT;
