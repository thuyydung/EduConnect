package com.educonnect.util;

import org.junit.jupiter.api.Test;
import java.time.DayOfWeek;
import static org.junit.jupiter.api.Assertions.*;

class ScheduleDayTest {
    @Test void normalizesVietnameseAndEnglishAliasesToOneDatabaseValue() {
        assertEquals("MONDAY", ScheduleDay.canonical("Thứ Hai"));
        assertEquals("MONDAY", ScheduleDay.canonical("monday"));
        assertEquals("SUNDAY", ScheduleDay.canonical("Chủ Nhật"));
        assertEquals(DayOfWeek.WEDNESDAY, ScheduleDay.dayOfWeek("Thứ Tư"));
    }

    @Test void rejectsUnknownDay() { assertNull(ScheduleDay.canonical("Someday")); }
}
