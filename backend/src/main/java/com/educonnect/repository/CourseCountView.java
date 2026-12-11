package com.educonnect.repository;
import java.util.UUID;
public interface CourseCountView {
    UUID getCourseId();
    long getCount();
}
