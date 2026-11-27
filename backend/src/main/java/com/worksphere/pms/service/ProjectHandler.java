package com.worksphere.pms.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.worksphere.pms.model.Project;
import com.worksphere.pms.model.TeamMember;
import com.worksphere.pms.model.User;
import com.worksphere.pms.repository.ProjectRepository;
import com.worksphere.pms.repository.UserRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.Set;
import java.util.stream.Collectors;

import static com.worksphere.pms.service.JsonUtil.*;

@Service
public class ProjectHandler extends AbstractJpaHandler<Project> {

    private final ProjectRepository projects;
    private final UserRepository users;

    @PersistenceContext
    private EntityManager em;

    public ProjectHandler(ObjectMapper mapper, ProjectRepository projects, UserRepository users) {
        super(mapper);
        this.projects = projects;
        this.users = users;
    }

    @Override public String name() { return "projects"; }
    @Override protected JpaRepository<Project, Long> repository() { return projects; }
    @Override protected Project newEntity() { return new Project(); }

    @Override
    protected void apply(Project project, ObjectNode json, boolean full) {
        if (touch(json, full, "projectName")) project.setProjectName(required(json, "projectName"));
        if (touch(json, full, "members")) project.setMembers(text(json, "members"));
        if (touch(json, full, "description")) project.setDescription(text(json, "description"));
        if (touch(json, full, "startDate")) project.setStartDate(date(json, "startDate"));
        if (touch(json, full, "deadline")) project.setDeadline(date(json, "deadline"));
        if (touch(json, full, "status")) project.setStatus(text(json, "status"));
    }

    /** assignedUserIds is the inverse side of users.projectIds (table user_projects). */
    @Override
    protected void afterSave(Project project, ObjectNode json, boolean full) {
        if (!json.has("assignedUserIds")) {
            return;
        }
        Set<Long> wanted = new HashSet<>(longList(json, "assignedUserIds"));
        for (User user : new ArrayList<>(project.getAssignedUsers())) {
            if (!wanted.contains(user.getId())) {
                user.getProjects().remove(project);
                project.getAssignedUsers().remove(user);
            }
        }
        for (User user : users.findAllById(wanted)) {
            user.getProjects().add(project);
            project.getAssignedUsers().add(user);
        }
    }

    @Override
    protected void beforeDelete(Project project) {
        for (User user : new ArrayList<>(project.getAssignedUsers())) {
            user.getProjects().remove(project);
        }
        for (TeamMember member : new ArrayList<>(project.getTeamMembers())) {
            member.getProjects().remove(project);
        }
        project.getAssignedUsers().clear();
        project.getTeamMembers().clear();
        em.flush();
        em.createQuery("delete from Task t where t.project = :p").setParameter("p", project).executeUpdate();
        em.createQuery("delete from Note n where n.project = :p").setParameter("p", project).executeUpdate();
        em.createQuery("update Meeting m set m.project = null where m.project = :p").setParameter("p", project).executeUpdate();
        em.createQuery("update MeetingRequest r set r.project = null where r.project = :p").setParameter("p", project).executeUpdate();
    }

    @Override
    protected ObjectNode toJson(Project project) {
        ObjectNode out = newNode();
        putId(out, "id", project.getId());
        put(out, "projectName", project.getProjectName());
        put(out, "members", project.getMembers());
        put(out, "description", project.getDescription());
        put(out, "startDate", project.getStartDate());
        put(out, "deadline", project.getDeadline());
        put(out, "status", project.getStatus());
        putIds(mapper, out, "assignedUserIds",
                project.getAssignedUsers().stream().map(User::getId).collect(Collectors.toList()));
        return out;
    }
}
