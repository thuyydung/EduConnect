-- Student access, booking integrity, lesson submissions and explicit FK behavior.
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Canonicalize Vietnamese and English weekday aliases before installing overlap constraints.
DROP INDEX IF EXISTS uq_teacher_slot_active;
UPDATE schedule_slots SET day_of_week = CASE lower(trim(day_of_week))
    WHEN 'thứ hai' THEN 'MONDAY' WHEN 'thu hai' THEN 'MONDAY' WHEN 'thứ 2' THEN 'MONDAY' WHEN 'thu 2' THEN 'MONDAY' WHEN 't2' THEN 'MONDAY' WHEN '2' THEN 'MONDAY' WHEN 'monday' THEN 'MONDAY'
    WHEN 'thứ ba' THEN 'TUESDAY' WHEN 'thu ba' THEN 'TUESDAY' WHEN 'thứ 3' THEN 'TUESDAY' WHEN 'thu 3' THEN 'TUESDAY' WHEN 't3' THEN 'TUESDAY' WHEN '3' THEN 'TUESDAY' WHEN 'tuesday' THEN 'TUESDAY'
    WHEN 'thứ tư' THEN 'WEDNESDAY' WHEN 'thu tu' THEN 'WEDNESDAY' WHEN 'thứ 4' THEN 'WEDNESDAY' WHEN 'thu 4' THEN 'WEDNESDAY' WHEN 't4' THEN 'WEDNESDAY' WHEN '4' THEN 'WEDNESDAY' WHEN 'wednesday' THEN 'WEDNESDAY'
    WHEN 'thứ năm' THEN 'THURSDAY' WHEN 'thu nam' THEN 'THURSDAY' WHEN 'thứ 5' THEN 'THURSDAY' WHEN 'thu 5' THEN 'THURSDAY' WHEN 't5' THEN 'THURSDAY' WHEN '5' THEN 'THURSDAY' WHEN 'thursday' THEN 'THURSDAY'
    WHEN 'thứ sáu' THEN 'FRIDAY' WHEN 'thu sau' THEN 'FRIDAY' WHEN 'thứ 6' THEN 'FRIDAY' WHEN 'thu 6' THEN 'FRIDAY' WHEN 't6' THEN 'FRIDAY' WHEN '6' THEN 'FRIDAY' WHEN 'friday' THEN 'FRIDAY'
    WHEN 'thứ bảy' THEN 'SATURDAY' WHEN 'thu bay' THEN 'SATURDAY' WHEN 'thứ 7' THEN 'SATURDAY' WHEN 'thu 7' THEN 'SATURDAY' WHEN 't7' THEN 'SATURDAY' WHEN '7' THEN 'SATURDAY' WHEN 'saturday' THEN 'SATURDAY'
    WHEN 'chủ nhật' THEN 'SUNDAY' WHEN 'chu nhat' THEN 'SUNDAY' WHEN 'cn' THEN 'SUNDAY' WHEN 'sunday' THEN 'SUNDAY'
    ELSE upper(trim(day_of_week)) END;
ALTER TABLE schedule_slots DROP CONSTRAINT IF EXISTS chk_schedule_day_week;
ALTER TABLE schedule_slots ADD CONSTRAINT chk_schedule_day_week CHECK (day_of_week IN ('MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY','SUNDAY'));
-- Clean up any historical overlapping AVAILABLE slots (prefer keeping BOOKED, then earliest created)
UPDATE schedule_slots b
SET status = 'CANCELLED'
FROM schedule_slots a
WHERE a.teacher_id = b.teacher_id
  AND a.day_of_week = b.day_of_week
  AND a.status IN ('AVAILABLE', 'BOOKED')
  AND b.status = 'AVAILABLE'
  AND a.id <> b.id
  AND (a.status = 'BOOKED' OR a.created_at < b.created_at OR (a.created_at = b.created_at AND a.id < b.id))
  AND tsrange(DATE '2000-01-03' + a.start_time, DATE '2000-01-03' + a.end_time, '[)') &&
      tsrange(DATE '2000-01-03' + b.start_time, DATE '2000-01-03' + b.end_time, '[)');

ALTER TABLE schedule_slots DROP CONSTRAINT IF EXISTS ex_teacher_slot_overlap;
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM schedule_slots a JOIN schedule_slots b ON a.id < b.id
        WHERE a.teacher_id = b.teacher_id AND a.day_of_week = b.day_of_week
          AND a.status IN ('AVAILABLE', 'BOOKED') AND b.status IN ('AVAILABLE', 'BOOKED')
          AND tsrange(DATE '2000-01-03' + a.start_time, DATE '2000-01-03' + a.end_time, '[)') &&
              tsrange(DATE '2000-01-03' + b.start_time, DATE '2000-01-03' + b.end_time, '[)')
    ) THEN
        ALTER TABLE schedule_slots ADD CONSTRAINT ex_teacher_slot_overlap
        EXCLUDE USING gist (teacher_id WITH =, day_of_week WITH =,
            tsrange(DATE '2000-01-03' + start_time, DATE '2000-01-03' + end_time, '[)') WITH &&)
        WHERE (status IN ('AVAILABLE', 'BOOKED'));
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS enrollments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'COMPLETED', 'CANCELLED')),
    enrolled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_enrollment_student_course UNIQUE (student_id, course_id)
);
ALTER TABLE enrollments ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE enrollments ALTER COLUMN status SET DEFAULT 'ACTIVE';
ALTER TABLE enrollments ALTER COLUMN enrolled_at SET DEFAULT NOW();
CREATE INDEX IF NOT EXISTS ix_enrollments_course ON enrollments(course_id, status);

-- Preserve compatibility with existing data: only booked students are enrolled automatically.
INSERT INTO enrollments(id, student_id, course_id, status, enrolled_at)
SELECT DISTINCT gen_random_uuid(), student_id, course_id, 'ACTIVE', NOW() FROM schedule_slots
WHERE student_id IS NOT NULL AND status IN ('BOOKED', 'COMPLETED')
  AND NOT EXISTS (SELECT 1 FROM enrollments e WHERE e.student_id = schedule_slots.student_id AND e.course_id = schedule_slots.course_id)
ON CONFLICT DO NOTHING;

ALTER TABLE schedule_slots ADD COLUMN IF NOT EXISTS lesson_id UUID REFERENCES lessons(id) ON DELETE SET NULL;
ALTER TABLE schedule_slots ADD COLUMN IF NOT EXISTS record_url TEXT;

-- Fixed slots are weekly templates. The exclusion constraint prevents overlapping weekly bookings
-- by the same student even when two requests book different slots concurrently.
ALTER TABLE schedule_slots DROP CONSTRAINT IF EXISTS ex_student_weekly_booking_overlap;
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM schedule_slots a JOIN schedule_slots b ON a.id < b.id
        WHERE a.student_id = b.student_id AND a.student_id IS NOT NULL AND a.day_of_week = b.day_of_week
          AND a.status = 'BOOKED' AND b.status = 'BOOKED'
          AND tsrange(DATE '2000-01-03' + a.start_time, DATE '2000-01-03' + a.end_time, '[)') &&
              tsrange(DATE '2000-01-03' + b.start_time, DATE '2000-01-03' + b.end_time, '[)')
    ) THEN
        ALTER TABLE schedule_slots ADD CONSTRAINT ex_student_weekly_booking_overlap
        EXCLUDE USING gist (
            student_id WITH =,
            (lower(day_of_week)) WITH =,
            tsrange((DATE '2000-01-03' + start_time), (DATE '2000-01-03' + end_time), '[)') WITH &&
        ) WHERE (student_id IS NOT NULL AND status = 'BOOKED');
    END IF;
END $$;

-- Keep an immutable audit trail when the recurring slot itself is released on cancellation.
CREATE TABLE IF NOT EXISTS schedule_booking_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schedule_slot_id UUID NOT NULL REFERENCES schedule_slots(id) ON DELETE RESTRICT,
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    action VARCHAR(20) NOT NULL CHECK (action IN ('BOOKED', 'CANCELLED')),
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE schedule_booking_history ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE schedule_booking_history ALTER COLUMN occurred_at SET DEFAULT NOW();
CREATE INDEX IF NOT EXISTS ix_booking_history_student ON schedule_booking_history(student_id, occurred_at DESC);
INSERT INTO schedule_booking_history(id, schedule_slot_id, student_id, action, occurred_at)
SELECT gen_random_uuid(), id, student_id, 'BOOKED', created_at FROM schedule_slots
WHERE student_id IS NOT NULL AND status IN ('BOOKED', 'COMPLETED')
  AND NOT EXISTS (SELECT 1 FROM schedule_booking_history h WHERE h.schedule_slot_id = schedule_slots.id AND h.student_id = schedule_slots.student_id AND h.action = 'BOOKED');

ALTER TABLE submissions ADD COLUMN IF NOT EXISTS answers_json JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS attempt_no INT NOT NULL DEFAULT 1 CHECK (attempt_no > 0);
CREATE UNIQUE INDEX IF NOT EXISTS uq_submission_attempt ON submissions(lesson_id, student_id, attempt_no);

-- Preserve student identity in academic records; account removal must be deliberate.
ALTER TABLE attendances DROP CONSTRAINT IF EXISTS attendances_student_id_fkey;
ALTER TABLE attendances ADD CONSTRAINT attendances_student_id_fkey
    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE RESTRICT;
ALTER TABLE submissions DROP CONSTRAINT IF EXISTS submissions_student_id_fkey;
ALTER TABLE submissions ADD CONSTRAINT submissions_student_id_fkey
    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE RESTRICT;
ALTER TABLE schedule_slots DROP CONSTRAINT IF EXISTS schedule_slots_student_id_fkey;
ALTER TABLE schedule_slots ADD CONSTRAINT schedule_slots_student_id_fkey
    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE RESTRICT;

CREATE TABLE IF NOT EXISTS class_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schedule_slot_id UUID NOT NULL REFERENCES schedule_slots(id) ON DELETE RESTRICT,
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
    lesson_id UUID REFERENCES lessons(id) ON DELETE SET NULL,
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    session_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED', 'COMPLETED', 'CANCELLED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (end_time > start_time),
    UNIQUE(schedule_slot_id, session_date)
);
ALTER TABLE class_sessions ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE class_sessions ALTER COLUMN status SET DEFAULT 'SCHEDULED';
ALTER TABLE class_sessions ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE class_sessions ALTER COLUMN created_at SET DEFAULT NOW();
ALTER TABLE class_sessions ADD COLUMN IF NOT EXISTS reminded_15m BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE class_sessions ALTER COLUMN reminded_15m SET DEFAULT FALSE;
CREATE INDEX IF NOT EXISTS ix_class_sessions_student_date ON class_sessions(student_id, session_date);

-- Materialize upcoming dates for bookings that already existed before this migration.
WITH candidates AS (
    SELECT s.id AS slot_id, s.course_id, s.lesson_id, s.student_id, s.start_time, s.end_time,
           g.session_day::date AS session_date, c.total_sessions,
           row_number() OVER (PARTITION BY s.student_id, s.course_id ORDER BY g.session_day, s.start_time, s.id) AS session_no
    FROM schedule_slots s
    JOIN courses c ON c.id = s.course_id
    CROSS JOIN LATERAL generate_series(GREATEST(c.start_date, timezone('Asia/Bangkok', now())::date)::timestamp, c.end_date::timestamp, interval '1 day') AS g(session_day)
    WHERE s.student_id IS NOT NULL AND s.status = 'BOOKED' AND c.start_date IS NOT NULL AND c.end_date IS NOT NULL
      AND (extract(isodow FROM g.session_day)::int = CASE s.day_of_week
          WHEN 'MONDAY' THEN 1 WHEN 'TUESDAY' THEN 2 WHEN 'WEDNESDAY' THEN 3 WHEN 'THURSDAY' THEN 4
          WHEN 'FRIDAY' THEN 5 WHEN 'SATURDAY' THEN 6 WHEN 'SUNDAY' THEN 7 ELSE 0 END)
)
INSERT INTO class_sessions(id, schedule_slot_id, course_id, lesson_id, student_id, session_date, start_time, end_time, status, reminded_15m, created_at)
SELECT gen_random_uuid(), c.slot_id, c.course_id, COALESCE(c.lesson_id, l.id), c.student_id, c.session_date, c.start_time, c.end_time, 'SCHEDULED', FALSE, NOW()
FROM candidates c LEFT JOIN LATERAL (
    SELECT lesson.id FROM lessons lesson WHERE lesson.course_id = c.course_id ORDER BY lesson.order_index, lesson.id
    OFFSET (c.session_no - 1) LIMIT 1
) l ON TRUE
WHERE c.session_no <= c.total_sessions
  AND NOT EXISTS (SELECT 1 FROM class_sessions cs WHERE cs.schedule_slot_id = c.slot_id AND cs.session_date = c.session_date)
ON CONFLICT DO NOTHING;
