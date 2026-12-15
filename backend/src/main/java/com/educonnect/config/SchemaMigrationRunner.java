package com.educonnect.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
public class SchemaMigrationRunner implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(SchemaMigrationRunner.class);
    private final JdbcTemplate jdbcTemplate;

    public SchemaMigrationRunner(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void run(String... args) {
        String[] statements = {
            "ALTER TABLE users ADD COLUMN IF NOT EXISTS telegram_chat_id VARCHAR(64)",
            "ALTER TABLE users ADD COLUMN IF NOT EXISTS telegram_verified_at TIMESTAMPTZ",
            "ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT",
            "ALTER TABLE users ALTER COLUMN avatar_url TYPE TEXT",
            "ALTER TABLE courses ADD COLUMN IF NOT EXISTS class_code VARCHAR(30)",
            "ALTER TABLE schedule_slots ADD COLUMN IF NOT EXISTS approval_status VARCHAR(20)",
            "ALTER TABLE schedule_slots ADD COLUMN IF NOT EXISTS payment_ref VARCHAR(150)",
            "ALTER TABLE schedule_slots ALTER COLUMN payment_ref TYPE VARCHAR(150)",
            "ALTER TABLE schedule_slots ADD COLUMN IF NOT EXISTS payment_amount BIGINT",
            "ALTER TABLE schedule_slots ADD COLUMN IF NOT EXISTS leave_requested BOOLEAN NOT NULL DEFAULT FALSE",
            "ALTER TABLE schedule_slots ADD COLUMN IF NOT EXISTS leave_reason TEXT",
            "ALTER TABLE schedule_slots ADD COLUMN IF NOT EXISTS last_reminded_date DATE"
        };
        for (String sql : statements) {
            try {
                jdbcTemplate.execute(sql);
            } catch (Exception ex) {
                log.warn("Schema migration statement skipped ({}): {}", sql, ex.getMessage());
            }
        }
    }
}
