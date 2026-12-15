package com.educonnect.controller;

import jakarta.persistence.EntityNotFoundException;
import jakarta.validation.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import java.util.Map;
import java.util.stream.Collectors;

@RestControllerAdvice
public class GlobalApiExceptionHandler {
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, String>> constraintConflict(DataIntegrityViolationException ex) {
        Throwable root = ex.getMostSpecificCause();
        String raw = root != null && root.getMessage() != null ? root.getMessage().toLowerCase() : "";
        String msg;
        if (raw.contains("value too long") || raw.contains("character varying")) {
            msg = "Dữ liệu vượt quá độ dài cột trong database (nếu đang lưu ảnh đại diện, hãy khởi động lại backend để cập nhật cột avatar_url TEXT).";
        } else if (raw.contains("foreign key") || raw.contains("violates foreign key") || raw.contains("still referenced")) {
            msg = "Không thể thực hiện vì dữ liệu đang được liên kết với buổi học, khóa học hoặc học viên khác.";
        } else if (raw.contains("duplicate key") || raw.contains("unique constraint")) {
            msg = "Dữ liệu bị trùng (email, mã lớp hoặc khung giờ đã tồn tại).";
        } else {
            msg = "Thao tác xung đột với dữ liệu hiện có hoặc một lịch vừa được đặt.";
        }
        return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", msg));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> invalidBody(MethodArgumentNotValidException ex) {
        var errors = ex.getBindingResult().getFieldErrors().stream()
            .collect(Collectors.toMap(error -> error.getField(), error -> error.getDefaultMessage() == null ? "Giá trị không hợp lệ" : error.getDefaultMessage(), (a, b) -> a));
        return ResponseEntity.badRequest().body(Map.of("message", "Dữ liệu gửi lên không hợp lệ.", "errors", errors));
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<Map<String, String>> constraintViolation(ConstraintViolationException ex) {
        return ResponseEntity.badRequest().body(Map.of("message", "Tham số yêu cầu không hợp lệ."));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, String>> unreadableBody(HttpMessageNotReadableException ex) {
        return ResponseEntity.badRequest().body(Map.of("message", "JSON gửi lên không hợp lệ."));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> invalidArgument(IllegalArgumentException ex) {
        return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage() == null ? "Tham số không hợp lệ." : ex.getMessage()));
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<Map<String, String>> forbidden(AccessDeniedException ex) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", "Bạn không có quyền thực hiện thao tác này."));
    }

    @ExceptionHandler(EntityNotFoundException.class)
    public ResponseEntity<Map<String, String>> entityNotFound(EntityNotFoundException ex) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", "Không tìm thấy dữ liệu được yêu cầu."));
    }
}
