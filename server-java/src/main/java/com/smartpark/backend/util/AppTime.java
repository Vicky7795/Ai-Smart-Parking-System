package com.smartpark.backend.util;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;

public final class AppTime {
    public static final ZoneId APP_ZONE = ZoneId.of("Asia/Kolkata");

    private AppTime() {}

    public static Instant toInstant(String date, String time) {
        return LocalDateTime.parse(date + "T" + time).atZone(APP_ZONE).toInstant();
    }

    public static Instant dayStart(String date) {
        return LocalDate.parse(date).atStartOfDay(APP_ZONE).toInstant();
    }

    public static Instant todayStart() {
        return LocalDate.now(APP_ZONE).atStartOfDay(APP_ZONE).toInstant();
    }
}
