package com.worksphere.pms.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.worksphere.pms.model.MeetingRequest;
import com.worksphere.pms.model.Project;
import com.worksphere.pms.repository.MeetingRequestRepository;
import com.worksphere.pms.repository.ProjectRepository;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Service;

import java.time.Instant;

import static com.worksphere.pms.service.JsonUtil.*;

@Service
public class MeetingRequestHandler extends AbstractJpaHandler<MeetingRequest> {

    private final MeetingRequestRepository requests;
    private final ProjectRepository projects;

    public MeetingRequestHandler(ObjectMapper mapper, MeetingRequestRepository requests, ProjectRepository projects) {
        super(mapper);
        this.requests = requests;
        this.projects = projects;
    }

    @Override public String name() { return "meetingRequests"; }
    @Override protected JpaRepository<MeetingRequest, Long> repository() { return requests; }
    @Override protected MeetingRequest newEntity() { return new MeetingRequest(); }

    @Override
    protected void apply(MeetingRequest request, ObjectNode json, boolean full) {
        if (touch(json, full, "title")) request.setTitle(required(json, "title"));
        if (touch(json, full, "agenda")) request.setAgenda(text(json, "agenda"));
        if (touch(json, full, "projectId")) {
            Long projectId = longValue(json, "projectId");
            request.setProject(projectId == null ? null : projects.findById(projectId).orElse(null));
        }
        if (touch(json, full, "projectName")) request.setProjectName(text(json, "projectName"));
        if (touch(json, full, "requesterId")) request.setRequesterId(longValue(json, "requesterId"));
        if (touch(json, full, "requesterEmail")) request.setRequesterEmail(text(json, "requesterEmail"));
        if (touch(json, full, "requesterName")) request.setRequesterName(text(json, "requesterName"));
        if (touch(json, full, "managerId")) request.setManagerId(longValue(json, "managerId"));
        if (touch(json, full, "managerEmail")) request.setManagerEmail(text(json, "managerEmail"));
        if (touch(json, full, "preferredDate")) request.setPreferredDate(date(json, "preferredDate"));
        if (touch(json, full, "preferredTime")) request.setPreferredTime(time(json, "preferredTime"));
        if (touch(json, full, "status")) {
            String status = text(json, "status");
            request.setStatus(status == null ? "pending" : status.toLowerCase());
        }
        if (touch(json, full, "reviewedById")) request.setReviewedById(longValue(json, "reviewedById"));
        if (touch(json, full, "reviewedAt")) request.setReviewedAt(instant(json, "reviewedAt"));
        if (touch(json, full, "createdAt")) {
            Instant createdAt = instant(json, "createdAt");
            request.setCreatedAt(createdAt != null ? createdAt : (request.getCreatedAt() != null ? request.getCreatedAt() : Instant.now()));
        }
    }

    @Override
    protected ObjectNode toJson(MeetingRequest request) {
        Project project = request.getProject();
        ObjectNode out = newNode();
        putId(out, "id", request.getId());
        put(out, "title", request.getTitle());
        put(out, "agenda", request.getAgenda());
        putId(out, "projectId", project == null ? null : project.getId());
        put(out, "projectName", request.getProjectName());
        putId(out, "requesterId", request.getRequesterId());
        put(out, "requesterEmail", request.getRequesterEmail());
        put(out, "requesterName", request.getRequesterName());
        putId(out, "managerId", request.getManagerId());
        put(out, "managerEmail", request.getManagerEmail());
        put(out, "preferredDate", request.getPreferredDate());
        put(out, "preferredTime", request.getPreferredTime());
        put(out, "status", request.getStatus());
        putId(out, "reviewedById", request.getReviewedById());
        put(out, "reviewedAt", request.getReviewedAt());
        put(out, "createdAt", request.getCreatedAt());
        return out;
    }
}
