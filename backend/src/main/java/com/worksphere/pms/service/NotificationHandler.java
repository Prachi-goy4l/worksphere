package com.worksphere.pms.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.worksphere.pms.model.Notification;
import com.worksphere.pms.repository.NotificationRepository;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Service;

import java.time.Instant;

import static com.worksphere.pms.service.JsonUtil.*;

@Service
public class NotificationHandler extends AbstractJpaHandler<Notification> {

    private final NotificationRepository notifications;

    public NotificationHandler(ObjectMapper mapper, NotificationRepository notifications) {
        super(mapper);
        this.notifications = notifications;
    }

    @Override public String name() { return "notifications"; }
    @Override protected JpaRepository<Notification, Long> repository() { return notifications; }
    @Override protected Notification newEntity() { return new Notification(); }

    @Override
    protected void apply(Notification notification, ObjectNode json, boolean full) {
        if (touch(json, full, "recipientId", "userId")) notification.setRecipientId(longValue(json, "recipientId", "userId"));
        if (touch(json, full, "recipientEmail")) notification.setRecipientEmail(text(json, "recipientEmail"));
        if (touch(json, full, "title")) notification.setTitle(text(json, "title"));
        if (touch(json, full, "message")) notification.setMessage(text(json, "message"));
        if (touch(json, full, "type")) notification.setType(text(json, "type"));
        if (touch(json, full, "relatedId")) notification.setRelatedId(text(json, "relatedId"));
        if (touch(json, full, "read")) notification.setRead(boolValue(json, "read"));
        if (touch(json, full, "createdAt")) {
            Instant createdAt = instant(json, "createdAt");
            notification.setCreatedAt(createdAt != null ? createdAt : (notification.getCreatedAt() != null ? notification.getCreatedAt() : Instant.now()));
        }
    }

    @Override
    protected ObjectNode toJson(Notification notification) {
        ObjectNode out = newNode();
        putId(out, "id", notification.getId());
        putId(out, "recipientId", notification.getRecipientId());
        put(out, "recipientEmail", notification.getRecipientEmail());
        put(out, "title", notification.getTitle());
        put(out, "message", notification.getMessage());
        put(out, "type", notification.getType());
        put(out, "relatedId", notification.getRelatedId());
        out.put("read", notification.isRead());
        put(out, "createdAt", notification.getCreatedAt());
        return out;
    }
}
