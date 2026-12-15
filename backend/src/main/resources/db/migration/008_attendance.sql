-- Weekly slots recur. Mark attendance once per dated session and student.
ALTER TABLE attendances
    ADD COLUMN IF NOT EXISTS class_session_id UUID REFERENCES class_sessions(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS excused BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS score NUMERIC(4,2) CHECK (score BETWEEN 0 AND 10),
    ADD COLUMN IF NOT EXISTS notes TEXT,
    DROP CONSTRAINT IF EXISTS uq_attendance_slot_student;

-- Keep legacy marks without a matching lesson visible without guessing a different week.
UPDATE attendances a
SET class_session_id = cs.id
FROM class_sessions cs
WHERE a.class_session_id IS NULL
  AND cs.student_id = a.student_id
  AND cs.schedule_slot_id = a.schedule_slot_id
  AND cs.session_date = (a.recorded_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
  AND NOT EXISTS (SELECT 1 FROM attendances other
                  WHERE other.class_session_id = cs.id AND other.student_id = a.student_id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_attendance_session_student
    ON attendances (class_session_id, student_id);
