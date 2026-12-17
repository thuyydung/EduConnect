package com.educonnect.service;

import com.educonnect.entity.Attendance;
import com.educonnect.entity.ClassSession;
import com.educonnect.entity.Course;
import com.educonnect.entity.LeaveRequest;
import com.educonnect.entity.Lesson;
import com.educonnect.entity.NotificationType;
import com.educonnect.entity.ScheduleSlot;
import com.educonnect.entity.Submission;
import com.educonnect.entity.User;
import com.educonnect.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;

@Service
public class ParentAlertService {
    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm");
    private static final DateTimeFormatter DATE_TIME_FMT = DateTimeFormatter.ofPattern("HH:mm 'ngày' dd/MM/yyyy");

    private final UserRepository users;
    private final NotificationService notifications;
    private final TelegramNotificationService telegram;

    public ParentAlertService(UserRepository users, NotificationService notifications, TelegramNotificationService telegram) {
        this.users = users;
        this.notifications = notifications;
        this.telegram = telegram;
    }

    @Transactional
    public void reminder(ScheduleSlot slot, LocalDate date, LocalTime start, LocalTime end) {
        if (slot == null || slot.getStudent() == null || slot.getCourse() == null) return;
        User student = slot.getStudent();
        Course course = slot.getCourse();
        String when = start.format(TIME_FMT) + "–" + end.format(TIME_FMT) + " ngày " + date.format(DATE_FMT);
        String teacherName = slot.getTeacher() != null ? slot.getTeacher().getFullName() : "Giáo viên";

        String studentMsg = course.getTitle() + " (GV: " + teacherName + ") sẽ bắt đầu lúc " + when + ".";
        String reminderTelegram = telegram.buildClassReminderMessage(slot, date, start, end, false);
        notifications.create(student, NotificationType.CLASS_REMINDER_15M, "Sắp đến giờ học", studentMsg);
        sendTelegram(student, reminderTelegram);

        String parentMsg = student.getFullName() + " có buổi học " + course.getTitle()
            + " (GV: " + teacherName + ") lúc " + when + ".";
        notifyParents(student, NotificationType.CLASS_REMINDER_15M, "Nhắc lịch học của con", parentMsg,
            reminderTelegram);
    }

    @Transactional
    public void attendance(Attendance attendance, boolean updated) {
        if (attendance == null || attendance.getStudent() == null || attendance.getScheduleSlot() == null) return;
        User student = attendance.getStudent();
        Course course = attendance.getScheduleSlot().getCourse();
        String sessionLabel = formatSession(attendance.getClassSession());
        String title;
        String detail;

        if (!attendance.isPresent()) {
            title = attendance.isExcused() ? "Học viên nghỉ có phép" : "Học viên vắng học không phép";
            detail = student.getFullName() + " · " + course.getTitle()
                + (sessionLabel.isEmpty() ? "" : " · " + sessionLabel)
                + (attendance.isExcused() ? " (Có phép)" : " (Không phép)");
        } else {
            title = updated ? "Cập nhật điểm danh: Có mặt" : "Học viên đã có mặt";
            detail = student.getFullName() + " · " + course.getTitle()
                + (sessionLabel.isEmpty() ? "" : " · " + sessionLabel) + " · Có mặt";
        }
        if (attendance.getNotes() != null && !attendance.getNotes().isBlank()) {
            detail += "\nNhận xét: " + attendance.getNotes().trim();
        }
        notifyParents(student, NotificationType.SYSTEM, title, detail, "EduConnect • " + title + "\n" + detail);
    }

    @Transactional
    public void evaluation(Attendance attendance, boolean hadScore) {
        if (attendance == null || attendance.getStudent() == null) return;
        boolean hasScore = attendance.getScore() != null;
        boolean hasNotes = attendance.getNotes() != null && !attendance.getNotes().isBlank();
        if (!hasScore && !hasNotes) return;
        User student = attendance.getStudent();
        Course course = attendance.getScheduleSlot().getCourse();
        String sessionLabel = formatSession(attendance.getClassSession());
        String title = hasScore
            ? (hadScore ? "Cập nhật đánh giá buổi học" : "Đánh giá buổi học mới")
            : "Giáo viên đã nhận xét buổi học";
        String detail = student.getFullName() + " · " + course.getTitle()
            + (sessionLabel.isEmpty() ? "" : " · " + sessionLabel)
            + (hasScore ? " · Điểm buổi học: " + attendance.getScore() + "/10" : "");
        if (hasNotes) {
            detail += "\nNhận xét: " + attendance.getNotes().trim();
        }
        notifications.create(student, NotificationType.HOMEWORK_GRADED, title, detail);
        notifyParents(student, NotificationType.HOMEWORK_GRADED, title, detail,
            "EduConnect • " + title + "\n" + detail);
    }

    @Transactional
    public void submissionCompleted(Submission submission) {
        if (submission == null || submission.getStudent() == null || submission.getLesson() == null) return;
        User student = submission.getStudent();
        Lesson lesson = submission.getLesson();
        String courseTitle = lesson.getCourse() != null && lesson.getCourse().getTitle() != null
            ? lesson.getCourse().getTitle()
            : "Khóa học EduConnect";
        OffsetDateTime submittedAt = submission.getSubmittedAt() != null ? submission.getSubmittedAt() : OffsetDateTime.now();
        String when = submittedAt.atZoneSameInstant(VN_ZONE).format(DATE_TIME_FMT);
        String scoreText = submission.getScore() != null ? submission.getScore() + "/10" : "Chờ giáo viên chấm";

        String studentTelegramText = "EduConnect • Nộp bài tập thành công\n"
            + "Bạn " + student.getFullName() + " đã hoàn thành bài tập: "
            + lesson.getTitle() + " (" + courseTitle + ")\n"
            + "Thời gian nộp: " + when + "\n"
            + "Điểm: " + scoreText;
        sendTelegram(student, studentTelegramText);

        if (submission.getScore() == null) {
            String parentMsg = student.getFullName() + " đã nộp bài tập " + lesson.getTitle()
                + " (" + courseTitle + ") lúc " + when + " · " + scoreText + ".";
            notifyParents(student, NotificationType.SYSTEM, "Con đã nộp bài tập", parentMsg,
                "EduConnect • Con đã nộp bài tập\n" + parentMsg);
        }
    }

    @Transactional
    public boolean grade(Submission submission, BigDecimal previous) {
        if (submission == null || submission.getStudent() == null || submission.getLesson() == null) return false;
        User student = submission.getStudent();
        Lesson lesson = submission.getLesson();
        String title = previous == null ? "Con có điểm bài tập mới" : "Giáo viên đã cập nhật điểm bài tập";
        String detail = student.getFullName() + " · " + lesson.getTitle() + " · Điểm: " + submission.getScore() + "/10";
        if (submission.getTeacherFeedback() != null && !submission.getTeacherFeedback().isBlank()) {
            detail += "\nNhận xét: " + submission.getTeacherFeedback().trim();
        }
        sendTelegram(student, "EduConnect • " + (previous == null ? "Bài tập đã được chấm" : "Đã cập nhật điểm bài tập")
            + "\n" + detail);
        return notifyParents(student, NotificationType.HOMEWORK_GRADED, title, detail,
            "EduConnect • " + title + "\n" + detail);
    }

    @Transactional
    public void leaveRequested(ScheduleSlot slot, String reason) {
        if (slot == null || slot.getStudent() == null || slot.getCourse() == null) return;
        User student = slot.getStudent();
        Course course = slot.getCourse();
        String when = slot.getDayOfWeek() + " (" + slot.getStartTime().format(TIME_FMT)
            + "–" + slot.getEndTime().format(TIME_FMT) + ")";
        String reasonNote = (reason != null && !reason.isBlank()) ? " · Lý do: " + reason.trim() : "";

        if (slot.getTeacher() != null) {
            notifications.create(slot.getTeacher(), NotificationType.SYSTEM,
                "Học viên xin nghỉ học",
                student.getFullName() + " xin nghỉ " + course.getTitle() + " · " + when + reasonNote);
        }

        String parentMsg = student.getFullName() + " đã gửi đơn xin nghỉ " + course.getTitle()
            + " · " + when + reasonNote;
        notifyParents(student, NotificationType.SYSTEM, "Con gửi đơn xin nghỉ học", parentMsg,
            "EduConnect • Con gửi đơn xin nghỉ học\n" + parentMsg);
    }

    @Transactional
    public void leaveRequestedForStudent(
        User student,
        Course course,
        LocalDate date,
        LocalTime start,
        LocalTime end,
        String reason
    ) {
        if (student == null || course == null) return;
        String dateText = date != null ? date.format(DATE_FMT) : "--/--/----";
        String timeText = (start != null && end != null) ? start.format(TIME_FMT) + "–" + end.format(TIME_FMT) : "";
        String reasonNote = (reason != null && !reason.isBlank()) ? " · Lý do: " + reason.trim() : "";
        String msg = "Bạn đã gửi phiếu xin nghỉ buổi học " + course.getTitle()
            + (timeText.isEmpty() ? "" : " (" + timeText + ")")
            + " ngày " + dateText + reasonNote + ". Trạng thái: Chờ Admin duyệt.";
        notifications.create(student, NotificationType.SYSTEM, "Đã gửi phiếu xin nghỉ", msg);
        sendTelegram(student, "EduConnect • Đã gửi phiếu xin nghỉ\n" + msg);
    }

    @Transactional
    public void leaveReviewed(LeaveRequest lr, boolean approved) {
        if (lr == null || lr.getStudent() == null || lr.getClassSession() == null) return;
        User student = lr.getStudent();
        ClassSession session = lr.getClassSession();
        Course course = session.getCourse();
        String when = session.getStartTime().format(TIME_FMT) + "–" + session.getEndTime().format(TIME_FMT)
            + " ngày " + session.getSessionDate().format(DATE_FMT);
        String note = (lr.getReviewNote() != null && !lr.getReviewNote().isBlank())
            ? "\nGhi chú: " + lr.getReviewNote().trim() : "";
        String title = approved ? "Đã duyệt phiếu xin nghỉ" : "Phiếu xin nghỉ bị từ chối";
        String studentMsg = approved
            ? "Bạn đã được duyệt phiếu xin nghỉ buổi học " + course.getTitle() + " (" + when + ")." + note
            : "Phiếu xin nghỉ buổi học " + course.getTitle() + " (" + when + ") đã bị từ chối." + note;
        notifications.create(student, NotificationType.SYSTEM, title, studentMsg);
        sendTelegram(student, "EduConnect • " + title + "\n" + studentMsg);

        String parentTitle = approved ? "Đã duyệt phiếu xin nghỉ của con" : "Phiếu xin nghỉ của con bị từ chối";
        String parentMsg = student.getFullName() + " · " + course.getTitle() + " (" + when + ")"
            + (approved ? " đã được duyệt nghỉ." : " bị từ chối.") + note;
        notifyParents(student, NotificationType.SYSTEM, parentTitle, parentMsg,
            "EduConnect • " + parentTitle + "\n" + parentMsg);
    }

    private boolean notifyParents(User student, NotificationType type, String title, String message, String telegramText) {
        List<User> parents = users.findByChildrenId(student.getId());
        boolean notified = false;
        for (User parent : parents) {
            if (!parent.isActive()) continue;
            notifications.create(parent, type, title, message);
            sendTelegram(parent, telegramText);
            notified = true;
        }
        return notified;
    }

    private void sendTelegram(User user, String text) {
        if (!telegram.isConfigured() || user == null || !user.isActive()) return;
        String chatId = user.getVerifiedTelegramChatId();
        if (chatId != null) {
            telegram.sendPlainText(chatId, text);
        }
    }

    private String formatSession(ClassSession session) {
        if (session == null) return "";
        return session.getSessionDate().format(DATE_FMT) + " (" + session.getStartTime().format(TIME_FMT)
            + "–" + session.getEndTime().format(TIME_FMT) + ")";
    }
}
