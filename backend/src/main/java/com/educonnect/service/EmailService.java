package com.educonnect.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    private final ObjectProvider<JavaMailSender> mailSenderProvider;

    @Value("${spring.mail.username:}")
    private String mailUsername;

    public EmailService(ObjectProvider<JavaMailSender> mailSenderProvider) {
        this.mailSenderProvider = mailSenderProvider;
    }

    public boolean isConfigured() {
        return mailUsername != null && !mailUsername.isBlank() && mailSenderProvider.getIfAvailable() != null;
    }

    /**
     * Sends an email and returns null on success, or an error message if skipped/failed.
     */
    public String sendEmailWithError(String to, String subject, String body) {
        if (mailUsername == null || mailUsername.isBlank()) {
            String err = "Chưa cấu hình spring.mail.username trong application-local.properties.";
            log.warn("Email skipped: {}", err);
            return err;
        }
        JavaMailSender sender = mailSenderProvider.getIfAvailable();
        if (sender == null) {
            String err = "JavaMailSender chưa được khởi tạo (hãy khởi động lại Backend).";
            log.warn("Email skipped: {}", err);
            return err;
        }
        if (to == null || to.isBlank()) {
            return "Email người nhận bị trống.";
        }
        try {
            SimpleMailMessage msg = new SimpleMailMessage();
            msg.setFrom(mailUsername.trim());
            msg.setTo(to.trim());
            msg.setSubject(subject);
            msg.setText(body);
            sender.send(msg);
            log.info("Email sent successfully to {} with subject '{}'", to, subject);
            return null;
        } catch (Exception ex) {
            log.error("Failed to send email to {}: {}", to, ex.getMessage(), ex);
            return ex.getMessage() != null ? ex.getMessage() : ex.getClass().getSimpleName();
        }
    }

    public boolean sendEmail(String to, String subject, String body) {
        return sendEmailWithError(to, subject, body) == null;
    }
}
