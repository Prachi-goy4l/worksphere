package com.worksphere.pms.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.worksphere.pms.model.Project;
import com.worksphere.pms.model.Task;
import com.worksphere.pms.repository.ProjectRepository;
import com.worksphere.pms.repository.TaskRepository;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Service;

import static com.worksphere.pms.service.JsonUtil.*;

@Service
public class TaskHandler extends AbstractJpaHandler<Task> {

    private final TaskRepository tasks;
    private final ProjectRepository projects;

    public TaskHandler(ObjectMapper mapper, TaskRepository tasks, ProjectRepository projects) {
        super(mapper);
        this.tasks = tasks;
        this.projects = projects;
    }

    @Override public String name() { return "tasks"; }
    @Override protected JpaRepository<Task, Long> repository() { return tasks; }
    @Override protected Task newEntity() { return new Task(); }

    @Override
    protected void apply(Task task, ObjectNode json, boolean full) {
        if (touch(json, full, "taskName")) task.setTaskName(required(json, "taskName"));
        if (touch(json, full, "description")) task.setDescription(text(json, "description"));
        if (touch(json, full, "assignedTo")) task.setAssignedTo(text(json, "assignedTo"));
        if (touch(json, full, "assignedToUserId")) task.setAssignedToUserId(longValue(json, "assignedToUserId"));
        if (touch(json, full, "priority")) task.setPriority(text(json, "priority"));
        if (touch(json, full, "deadline")) task.setDeadline(date(json, "deadline"));
        if (touch(json, full, "status")) task.setStatus(text(json, "status"));
        if (touch(json, full, "projectId")) {
            Long projectId = longValue(json, "projectId");
            Project project = projectId == null ? null : projects.findById(projectId).orElse(null);
            if (project == null) {
                throw new IllegalArgumentException("'projectId' must refer to an existing project");
            }
            task.setProject(project);
        }
    }

    @Override
    protected ObjectNode toJson(Task task) {
        ObjectNode out = newNode();
        putId(out, "id", task.getId());
        put(out, "taskName", task.getTaskName());
        put(out, "description", task.getDescription());
        put(out, "assignedTo", task.getAssignedTo());
        putId(out, "assignedToUserId", task.getAssignedToUserId());
        putId(out, "projectId", task.getProject() == null ? null : task.getProject().getId());
        put(out, "priority", task.getPriority());
        put(out, "deadline", task.getDeadline());
        put(out, "status", task.getStatus());
        return out;
    }
}
