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
     * Sends a plain-text email via configured SMTP. Fails softly so payment/approval flows never roll back.
     */
    public boolean sendEmail(String to, String subject, String body) {
        if (!isConfigured() || to == null || to.isBlank()) {
            log.info("Email skipped (SMTP not configured or empty recipient). Subject='{}', To='{}'", subject, to);
            return false;
        }
        try {
            JavaMailSender sender = mailSenderProvider.getIfAvailable();
            if (sender == null) return false;
            SimpleMailMessage msg = new SimpleMailMessage();
            msg.setFrom(mailUsername.trim());
            msg.setTo(to.trim());
            msg.setSubject(subject);
            msg.setText(body);
            sender.send(msg);
            return true;
        } catch (Exception ex) {
            log.warn("Failed to send email to {}: {}", to, ex.getMessage());
            return false;
        }
    }
}
