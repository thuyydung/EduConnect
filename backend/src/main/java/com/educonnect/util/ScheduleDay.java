package com.educonnect.util;

import java.text.Normalizer;
import java.time.DayOfWeek;
import java.util.Locale;

public final class ScheduleDay {
    private ScheduleDay() {}
    public static String canonical(String input) {
        if (input == null) return null;
        String day = Normalizer.normalize(input.trim().toLowerCase(Locale.ROOT), Normalizer.Form.NFD)
            .replaceAll("\\p{M}", "").replace('đ', 'd');
        return switch (day) {
            case "thu hai", "thu 2", "t2", "2", "monday" -> "MONDAY";
            case "thu ba", "thu 3", "t3", "3", "tuesday" -> "TUESDAY";
            case "thu tu", "thu 4", "t4", "4", "wednesday" -> "WEDNESDAY";
            case "thu nam", "thu 5", "t5", "5", "thursday" -> "THURSDAY";
            case "thu sau", "thu 6", "t6", "6", "friday" -> "FRIDAY";
            case "thu bay", "thu 7", "t7", "7", "saturday" -> "SATURDAY";
            case "chu nhat", "cn", "sunday" -> "SUNDAY";
            default -> null;
        };
    }
    public static DayOfWeek dayOfWeek(String input) {
        String canonical = canonical(input);
        if (canonical == null) return null;
        return DayOfWeek.valueOf(canonical.toUpperCase(Locale.ROOT));
    }
}
