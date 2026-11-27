package com.worksphere.pms.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.worksphere.pms.model.Project;
import com.worksphere.pms.model.TeamMember;
import com.worksphere.pms.repository.ProjectRepository;
import com.worksphere.pms.repository.TeamMemberRepository;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.stream.Collectors;

import static com.worksphere.pms.service.JsonUtil.*;

@Service
public class TeamMemberHandler extends AbstractJpaHandler<TeamMember> {

    private final TeamMemberRepository members;
    private final ProjectRepository projects;

    public TeamMemberHandler(ObjectMapper mapper, TeamMemberRepository members, ProjectRepository projects) {
        super(mapper);
        this.members = members;
        this.projects = projects;
    }

    @Override public String name() { return "teamMembers"; }
    @Override protected JpaRepository<TeamMember, Long> repository() { return members; }
    @Override protected TeamMember newEntity() { return new TeamMember(); }

    @Override
    protected void apply(TeamMember member, ObjectNode json, boolean full) {
        if (touch(json, full, "name")) member.setName(required(json, "name"));
        if (touch(json, full, "email")) member.setEmail(text(json, "email"));
        if (touch(json, full, "role")) member.setRole(text(json, "role"));
        if (touch(json, full, "department")) member.setDepartment(text(json, "department"));
        if (touch(json, full, "userId")) member.setUserId(longValue(json, "userId"));
        if (touch(json, full, "projectId")) member.setProjectId(longValue(json, "projectId"));
        if (touch(json, full, "projectName", "project")) member.setProjectName(text(json, "projectName", "project"));
    }

    @Override
    protected void afterSave(TeamMember member, ObjectNode json, boolean full) {
        if (!json.has("projectIds")) {
            return;
        }
        Set<Project> wanted = new LinkedHashSet<>(projects.findAllById(longList(json, "projectIds")));
        for (Project project : new ArrayList<>(member.getProjects())) {
            if (!wanted.contains(project)) {
                project.getTeamMembers().remove(member);
            }
        }
        member.getProjects().clear();
        member.getProjects().addAll(wanted);
        for (Project project : wanted) {
            project.getTeamMembers().add(member);
        }
    }

    @Override
    protected void beforeDelete(TeamMember member) {
        for (Project project : new ArrayList<>(member.getProjects())) {
            project.getTeamMembers().remove(member);
        }
        member.getProjects().clear();
    }

    @Override
    protected ObjectNode toJson(TeamMember member) {
        ObjectNode out = newNode();
        putId(out, "id", member.getId());
        putId(out, "userId", member.getUserId());
        put(out, "name", member.getName());
        put(out, "email", member.getEmail());
        put(out, "role", member.getRole());
        put(out, "department", member.getDepartment());
        put(out, "project", member.getProjectName());
        put(out, "projectName", member.getProjectName());
        putId(out, "projectId", member.getProjectId());
        putIds(mapper, out, "projectIds",
                member.getProjects().stream().map(Project::getId).collect(Collectors.toList()));
        return out;
    }
}
