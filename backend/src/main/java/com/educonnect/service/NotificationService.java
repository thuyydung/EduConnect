package com.educonnect.service;

import com.educonnect.entity.Notification;
import com.educonnect.entity.NotificationType;
import com.educonnect.entity.User;
import com.educonnect.repository.NotificationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class NotificationService {
    private final NotificationRepository notifications;
    public NotificationService(NotificationRepository notifications) { this.notifications = notifications; }
    @Transactional
    public Notification create(User recipient, NotificationType type, String title, String message) {
        Notification notification = new Notification();
        notification.setUser(recipient); notification.setType(type); notification.setTitle(title); notification.setMessage(message);
        return notifications.save(notification);
    }
}
