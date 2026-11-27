package com.worksphere.pms.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.worksphere.pms.model.Project;
import com.worksphere.pms.model.User;
import com.worksphere.pms.repository.ProjectRepository;
import com.worksphere.pms.repository.UserRepository;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.stream.Collectors;

import static com.worksphere.pms.service.JsonUtil.*;

@Service
public class UserHandler extends AbstractJpaHandler<User> {

    private final UserRepository users;
    private final ProjectRepository projects;

    public UserHandler(ObjectMapper mapper, UserRepository users, ProjectRepository projects) {
        super(mapper);
        this.users = users;
        this.projects = projects;
    }

    @Override public String name() { return "users"; }
    @Override protected JpaRepository<User, Long> repository() { return users; }
    @Override protected User newEntity() { return new User(); }

    @Override
    protected void apply(User user, ObjectNode json, boolean full) {
        if (touch(json, full, "name")) user.setName(required(json, "name"));
        if (touch(json, full, "email")) user.setEmail(required(json, "email"));
        if (touch(json, full, "password")) user.setPassword(required(json, "password"));
        if (touch(json, full, "role")) {
            String role = text(json, "role");
            user.setRole(role == null ? "Employee" : role.trim());
        }
    }

    @Override
    protected void afterSave(User user, ObjectNode json, boolean full) {
        if (!json.has("projectIds")) {
            return;
        }
        Set<Project> wanted = new LinkedHashSet<>(projects.findAllById(longList(json, "projectIds")));
        for (Project project : new ArrayList<>(user.getProjects())) {
            if (!wanted.contains(project)) {
                project.getAssignedUsers().remove(user);
            }
        }
        user.getProjects().clear();
        user.getProjects().addAll(wanted);
        for (Project project : wanted) {
            project.getAssignedUsers().add(user);
        }
    }

    @Override
    protected void beforeDelete(User user) {
        for (Project project : new ArrayList<>(user.getProjects())) {
            project.getAssignedUsers().remove(user);
        }
        user.getProjects().clear();
    }

    @Override
    protected ObjectNode toJson(User user) {
        ObjectNode out = newNode();
        putId(out, "id", user.getId());
        put(out, "name", user.getName());
        put(out, "email", user.getEmail());
        put(out, "password", user.getPassword());
        put(out, "role", user.getRole());
        putIds(mapper, out, "projectIds",
                user.getProjects().stream().map(Project::getId).collect(Collectors.toList()));
        return out;
    }
}
