package com.worksphere.pms.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.worksphere.pms.model.Meeting;
import com.worksphere.pms.model.Project;
import com.worksphere.pms.repository.MeetingRepository;
import com.worksphere.pms.repository.ProjectRepository;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Service;

import java.time.Instant;

import static com.worksphere.pms.service.JsonUtil.*;

@Service
public class MeetingHandler extends AbstractJpaHandler<Meeting> {

    private final MeetingRepository meetings;
    private final ProjectRepository projects;

    public MeetingHandler(ObjectMapper mapper, MeetingRepository meetings, ProjectRepository projects) {
        super(mapper);
        this.meetings = meetings;
        this.projects = projects;
    }

    @Override public String name() { return "meetings"; }
    @Override protected JpaRepository<Meeting, Long> repository() { return meetings; }
    @Override protected Meeting newEntity() { return new Meeting(); }

    @Override
    protected void apply(Meeting meeting, ObjectNode json, boolean full) {
        if (touch(json, full, "title")) meeting.setTitle(required(json, "title"));
        if (touch(json, full, "projectId")) {
            Long projectId = longValue(json, "projectId");
            meeting.setProject(projectId == null ? null : projects.findById(projectId).orElse(null));
        }
        if (touch(json, full, "projectName")) meeting.setProjectName(text(json, "projectName"));
        if (touch(json, full, "date")) meeting.setMeetingDate(date(json, "date"));
        if (touch(json, full, "time")) meeting.setMeetingTime(time(json, "time"));
        if (touch(json, full, "duration")) meeting.setDuration(intValue(json, "duration"));
        if (touch(json, full, "agenda")) meeting.setAgenda(text(json, "agenda"));
        if (touch(json, full, "link", "meetingLink")) meeting.setLink(text(json, "link", "meetingLink"));
        if (touch(json, full, "organizerId")) meeting.setOrganizerId(longValue(json, "organizerId"));
        if (touch(json, full, "organizerEmail")) meeting.setOrganizerEmail(text(json, "organizerEmail"));
        if (touch(json, full, "organizerName")) meeting.setOrganizerName(text(json, "organizerName"));
        if (touch(json, full, "status")) meeting.setStatus(text(json, "status"));
        if (touch(json, full, "createdAt")) {
            Instant createdAt = instant(json, "createdAt");
            meeting.setCreatedAt(createdAt != null ? createdAt : (meeting.getCreatedAt() != null ? meeting.getCreatedAt() : Instant.now()));
        }
        if (json.has("attendeeIds")) {
            meeting.getAttendeeIds().clear();
            meeting.getAttendeeIds().addAll(longList(json, "attendeeIds"));
        }
        if (json.has("attendeeEmails")) {
            meeting.getAttendeeEmails().clear();
            meeting.getAttendeeEmails().addAll(stringList(json, "attendeeEmails"));
        }
    }

    @Override
    protected ObjectNode toJson(Meeting meeting) {
        Project project = meeting.getProject();
        ObjectNode out = newNode();
        putId(out, "id", meeting.getId());
        put(out, "title", meeting.getTitle());
        putId(out, "projectId", project == null ? null : project.getId());
        put(out, "projectName", meeting.getProjectName());
        put(out, "date", meeting.getMeetingDate());
        put(out, "time", meeting.getMeetingTime());
        put(out, "duration", meeting.getDuration());
        put(out, "agenda", meeting.getAgenda());
        put(out, "link", meeting.getLink());
        putId(out, "organizerId", meeting.getOrganizerId());
        put(out, "organizerEmail", meeting.getOrganizerEmail());
        put(out, "organizerName", meeting.getOrganizerName());
        putOrderedIds(mapper, out, "attendeeIds", meeting.getAttendeeIds());
        putStrings(mapper, out, "attendeeEmails", meeting.getAttendeeEmails());
        put(out, "status", meeting.getStatus());
        put(out, "createdAt", meeting.getCreatedAt());
        return out;
    }
}
