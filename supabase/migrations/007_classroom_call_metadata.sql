-- Store call lifecycle and recording per concrete class occurrence, not on the recurring weekly slot.
ALTER TABLE class_sessions ADD COLUMN IF NOT EXISTS recording_url TEXT;
ALTER TABLE class_sessions ADD COLUMN IF NOT EXISTS call_started_at TIMESTAMPTZ;
ALTER TABLE class_sessions ADD COLUMN IF NOT EXISTS call_ended_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS ix_class_sessions_call_history_student
    ON class_sessions(student_id, call_started_at DESC) WHERE call_started_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_class_sessions_call_history_course
    ON class_sessions(course_id, call_started_at DESC) WHERE call_started_at IS NOT NULL;
