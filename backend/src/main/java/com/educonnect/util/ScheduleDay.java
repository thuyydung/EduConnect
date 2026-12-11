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
            case "thu hai", "monday" -> "MONDAY";
            case "thu ba", "tuesday" -> "TUESDAY";
            case "thu tu", "wednesday" -> "WEDNESDAY";
            case "thu nam", "thursday" -> "THURSDAY";
            case "thu sau", "friday" -> "FRIDAY";
            case "thu bay", "saturday" -> "SATURDAY";
            case "chu nhat", "sunday" -> "SUNDAY";
            default -> null;
        };
    }
    public static DayOfWeek dayOfWeek(String input) {
        String canonical = canonical(input);
        if (canonical == null) return null;
        return DayOfWeek.valueOf(canonical.toUpperCase(Locale.ROOT));
    }
}
