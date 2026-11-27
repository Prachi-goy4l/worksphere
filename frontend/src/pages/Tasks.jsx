import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import { navigate } from "../utils/router";
import Layout from "../components/Layout";
import PMS from "../utils/pms";

const API_URL = "http://localhost:3000/tasks";
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const STATUSES = ["To Do", "In Progress", "Completed"];

const EMPTY_FORM = {
    taskName: "",
    taskDescription: "",
    taskProject: "",
    assignedTo: "",
    priority: "",
    deadline: "",
    status: ""
};

function parseDate(value) {
    if (!value) {
        return null;
    }

    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) {
        return null;
    }

    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return date.getFullYear() === Number(match[1]) &&
        date.getMonth() === Number(match[2]) - 1 &&
        date.getDate() === Number(match[3])
        ? date
        : null;
}

function formatDate(value, options) {
    const date = parseDate(value);
    return date
        ? new Intl.DateTimeFormat(undefined, options).format(date)
        : "No due date";
}

function priorityClass(priority) {
    return {
        High: "priority-high",
        Medium: "priority-medium",
        Low: "priority-low"
    }[priority] || "priority-default";
}

function statusClass(status) {
    return {
        "To Do": "status-todo",
        "In Progress": "status-progress",
        Completed: "status-completed"
    }[status] || "status-default";
}

function firstOfMonth(date) {
    const copy = new Date(date);
    copy.setDate(1);
    return copy;
}

export default function Tasks() {
    useEffect(() => {
        document.title = "Task Management";
    }, []);

    const [user] = useState(() => PMS.getSignedInUser());
    const workspaceProjectId = PMS.projectIdFromUrl() || "";
    const manager = PMS.isManager(user);

    const [projects, setProjects] = useState([]);
    const [tasks, setTasks] = useState([]);
    const [teamMembers, setTeamMembers] = useState([]);
    const [loadError, setLoadError] = useState(false);
    const [loaded, setLoaded] = useState(false);
    const [currentUser, setCurrentUser] = useState(user);
    const [searchValue, setSearchValue] = useState("");
    const [calendarDate, setCalendarDate] = useState(() => firstOfMonth(new Date()));
    const [updatingTaskId, setUpdatingTaskId] = useState(null);

    const [modalOpen, setModalOpen] = useState(false);
    const [editTaskId, setEditTaskId] = useState(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [selectedAssignee, setSelectedAssignee] = useState("");
    const taskNameRef = useRef(null);

    const projectById = useMemo(
        () => new Map(projects.map((project) => [String(project.id), project])),
        [projects]
    );

    useEffect(() => {
        if (!user) {
            return undefined;
        }

        let cancelled = false;

        (async function loadTasks() {
            try {
                const refreshedUser = await PMS.refreshCurrentUser();
                const activeUser = refreshedUser ? { ...user, ...refreshedUser } : user;
                const [projectRecords, taskRecords, memberRecords] = await Promise.all([
                    PMS.fetchCollection("projects"),
                    PMS.fetchCollection("tasks"),
                    PMS.fetchCollection("teamMembers")
                ]);
                const allowedProjects = PMS.accessibleProjects(projectRecords, activeUser);
                const allowedProjectIds = new Set(allowedProjects.map((project) => String(project.id)));
                if (workspaceProjectId && !allowedProjectIds.has(workspaceProjectId)) {
                    navigate("/projects", { replace: true });
                    return;
                }
                if (cancelled) return;

                setCurrentUser(activeUser);
                setProjects(allowedProjects);
                setTasks(taskRecords.filter((task) => allowedProjectIds.has(String(task.projectId))));
                setTeamMembers(memberRecords.filter((member) =>
                    Array.isArray(member.projectIds) &&
                    member.projectIds.some((id) => allowedProjectIds.has(String(id))) &&
                    typeof member.name === "string" && member.name.trim()
                ));
                setLoadError(false);
                setLoaded(true);
            } catch (error) {
                console.error("Unable to load tasks:", error);
                if (!cancelled) setLoadError(true);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [user, workspaceProjectId, navigate]);

    const closeModal = useCallback(function closeModal() {
        setModalOpen(false);
        setForm(EMPTY_FORM);
        setSelectedAssignee("");
        setEditTaskId(null);
    }, []);

    useEffect(() => {
        if (modalOpen && taskNameRef.current) {
            taskNameRef.current.focus();
        }
    }, [modalOpen]);

    useEffect(() => {
        function onKeyDown(event) {
            if (event.key === "Escape" && modalOpen) {
                closeModal();
            }
        }
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [modalOpen, closeModal]);

    if (!user) {
        return null;
    }

    const activeProjectId = workspaceProjectId || form.taskProject;

    // ---- derived data -----------------------------------------------------
    const searchTerm = searchValue.trim().toLocaleLowerCase();
    const visibleTasks = tasks.filter((task) => {
        const text = [
            task.taskName,
            task.description,
            task.assignedTo,
            task.priority,
            task.status,
            task.deadline
        ].join(" ").toLocaleLowerCase();
        return (!searchTerm || text.includes(searchTerm)) &&
            (!workspaceProjectId || String(task.projectId) === workspaceProjectId);
    });

    function canUpdateTask(task) {
        if (manager) {
            return false;
        }
        const assignedMember = teamMembers.find((member) =>
            String(member.userId) === String(currentUser.id) &&
            Array.isArray(member.projectIds) &&
            member.projectIds.map(String).includes(String(task.projectId)) &&
            member.name === task.assignedTo
        );
        return String(task.assignedToUserId || assignedMember?.userId || "") === String(currentUser.id) ||
            (!task.assignedToUserId && !assignedMember && task.assignedTo === currentUser.name);
    }

    // ---- modal helpers ----------------------------------------------------
    const projectMembers = activeProjectId
        ? teamMembers.filter((member) =>
            Array.isArray(member.projectIds) && member.projectIds.map(String).includes(activeProjectId))
        : [];
    const selectedMemberExists = projectMembers.some((member) => member.name === selectedAssignee);

    function updateField(name, value) {
        setForm((current) => ({ ...current, [name]: value }));
    }

    function openAddModal() {
        if (!manager) {
            return;
        }
        setEditTaskId(null);
        setForm(EMPTY_FORM);
        setSelectedAssignee("");
        setModalOpen(true);
    }

    function openEditModal(id) {
        if (!manager) {
            return;
        }
        const task = tasks.find((item) => String(item.id) === String(id));
        if (!task) {
            return;
        }

        setForm({
            taskName: task.taskName || "",
            taskDescription: task.description || "",
            taskProject: String(task.projectId),
            assignedTo: task.assignedTo || "",
            priority: task.priority || "",
            deadline: task.deadline || "",
            status: task.status || ""
        });
        setSelectedAssignee(task.assignedTo || "");
        setEditTaskId(id);
        setModalOpen(true);
    }

    async function deleteTask(id) {
        if (!manager) {
            return;
        }
        if (!confirm("Are you sure you want to delete this task?")) {
            return;
        }

        try {
            const response = await fetch(`${API_URL}/${encodeURIComponent(id)}`, {
                method: "DELETE"
            });
            if (!response.ok) {
                throw new Error("Unable to delete task");
            }
            setTasks((items) => items.filter((task) => String(task.id) !== String(id)));
            alert("Task deleted successfully!");
        } catch (error) {
            alert("Could not connect to the tasks API. Start JSON Server and try again.");
        }
    }

    async function updateTaskStatus(task, nextStatus) {
        if (manager || !canUpdateTask(task)) {
            return;
        }
        setUpdatingTaskId(String(task.id));
        try {
            const response = await fetch(`${API_URL}/${encodeURIComponent(task.id)}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status: nextStatus })
            });
            if (!response.ok) {
                throw new Error(`Unable to update task status (${response.status})`);
            }
            const updatedTask = await response.json();
            setTasks((items) => items.map((item) => String(item.id) === String(task.id) ? updatedTask : item));
        } catch (error) {
            console.error("Unable to update task status:", error);
            window.alert("Unable to update task status. Please try again.");
        } finally {
            setUpdatingTaskId(null);
        }
    }

    async function handleSubmit(event) {
        event.preventDefault();
        if (!manager) {
            return;
        }
        const taskProjectId = workspaceProjectId || form.taskProject;
        const assignedMember = teamMembers.find((member) =>
            member.name === form.assignedTo &&
            Array.isArray(member.projectIds) &&
            member.projectIds.map(String).includes(String(taskProjectId))
        );
        const taskData = {
            taskName: form.taskName.trim(),
            description: form.taskDescription.trim(),
            assignedTo: form.assignedTo,
            assignedToUserId: assignedMember?.userId || "",
            projectId: String(taskProjectId),
            priority: form.priority,
            deadline: form.deadline,
            status: form.status
        };

        if (Object.values(taskData).some((value) => value === "")) {
            alert("Please fill all fields.");
            return;
        }

        const taskId = editTaskId;
        try {
            const response = await fetch(
                taskId === null ? API_URL : `${API_URL}/${encodeURIComponent(taskId)}`,
                {
                    method: taskId === null ? "POST" : "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(taskId === null ? taskData : { id: taskId, ...taskData })
                }
            );
            if (!response.ok) {
                throw new Error("Unable to save task");
            }
            const savedTask = await response.json();
            if (taskId === null) {
                setTasks((items) => [...items, savedTask]);
                alert("Task added successfully!");
            } else {
                setTasks((items) => items.map((task) => String(task.id) === String(taskId) ? savedTask : task));
                alert("Task updated successfully!");
            }
            closeModal();
        } catch (error) {
            alert("Could not connect to the tasks API. Start JSON Server and try again.");
        }
    }

    // ---- row rendering ----------------------------------------------------
    function renderTaskRow(task) {
        const deadline = formatDate(task.deadline, { month: "short", day: "numeric", year: "numeric" });
        const projectName = projectById.get(String(task.projectId))?.projectName || "Unknown project";
        let actions;

        if (manager) {
            actions = (
                <>
                    <button
                        type="button"
                        className="task-action-button"
                        aria-label={`Edit ${task.taskName ?? ""}`}
                        onClick={() => openEditModal(task.id)}
                    >
                        <i className="fa-solid fa-pen" aria-hidden="true"></i>
                    </button>
                    <button
                        type="button"
                        className="task-action-button task-delete-button"
                        aria-label={`Delete ${task.taskName ?? ""}`}
                        onClick={() => deleteTask(task.id)}
                    >
                        <i className="fa-solid fa-trash" aria-hidden="true"></i>
                    </button>
                </>
            );
        } else if (canUpdateTask(task)) {
            actions = (
                <select
                    className="task-status-select"
                    aria-label={`Update status for ${task.taskName ?? ""}`}
                    value={task.status}
                    disabled={updatingTaskId === String(task.id)}
                    onChange={(event) => updateTaskStatus(task, event.target.value)}
                >
                    {STATUSES.map((status) => (
                        <option key={status} value={status}>{status}</option>
                    ))}
                </select>
            );
        } else {
            actions = <span className="task-readonly-label">View only</span>;
        }

        return (
            <tr key={task.id}>
                <td>
                    <span className="task-name">{task.taskName || "Untitled task"}</span>
                    <span className="task-description">{task.description || ""}</span>
                </td>
                <td>{projectName}</td>
                <td>{task.assignedTo || "Unassigned"}</td>
                <td><span className="task-date"><i className="fa-regular fa-calendar" aria-hidden="true"></i>{deadline}</span></td>
                <td><span className={`task-badge ${priorityClass(task.priority)}`}>{task.priority || "—"}</span></td>
                <td><span className={`task-badge ${statusClass(task.status)}`}>{task.status || "Unknown"}</span></td>
                <td>
                    <div className="task-row-actions">
                        {actions}
                    </div>
                </td>
            </tr>
        );
    }

    function renderAllTasks() {
        if (loadError) {
            return (
                <tr><td colSpan="7" className="tasks-empty-cell">
                    Unable to load tasks. Start JSON Server on port 3000.
                </td></tr>
            );
        }

        if (visibleTasks.length === 0) {
            const scopeTasks = workspaceProjectId
                ? tasks.filter((task) => String(task.projectId) === workspaceProjectId)
                : tasks;
            return (
                <tr><td colSpan="7" className="tasks-empty-cell">
                    <i className="fa-regular fa-folder-open" aria-hidden="true"></i>
                    <span>{scopeTasks.length ? "No tasks match your search." : "No tasks yet. Add a task to get started."}</span>
                </td></tr>
            );
        }

        const sortedTasks = [...visibleTasks].sort((first, second) =>
            (first.deadline || "9999-12-31").localeCompare(second.deadline || "9999-12-31")
        );
        return sortedTasks.map(renderTaskRow);
    }

    function renderCalendar() {
        if (loadError) {
            return <p className="calendar-empty">Calendar unavailable until tasks can be loaded.</p>;
        }

        const year = calendarDate.getFullYear();
        const month = calendarDate.getMonth();
        const firstDay = new Date(year, month, 1);
        const startOffset = firstDay.getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const daysInPreviousMonth = new Date(year, month, 0).getDate();
        const today = new Date();
        const tasksByDate = new Map();

        visibleTasks.forEach((task) => {
            if (!parseDate(task.deadline)) {
                return;
            }
            const dayTasks = tasksByDate.get(task.deadline) || [];
            dayTasks.push(task);
            tasksByDate.set(task.deadline, dayTasks);
        });

        const cells = WEEKDAYS.map((weekday) => (
            <div className="calendar-weekday" role="columnheader" key={`weekday-${weekday}`}>{weekday}</div>
        ));

        for (let index = 0; index < 42; index += 1) {
            let day;
            let cellDate;
            let outsideMonth = false;

            if (index < startOffset) {
                day = daysInPreviousMonth - startOffset + index + 1;
                cellDate = new Date(year, month - 1, day);
                outsideMonth = true;
            } else if (index >= startOffset + daysInMonth) {
                day = index - startOffset - daysInMonth + 1;
                cellDate = new Date(year, month + 1, day);
                outsideMonth = true;
            } else {
                day = index - startOffset + 1;
                cellDate = new Date(year, month, day);
            }

            const dateKey = [
                cellDate.getFullYear(),
                String(cellDate.getMonth() + 1).padStart(2, "0"),
                String(cellDate.getDate()).padStart(2, "0")
            ].join("-");
            const isToday = cellDate.toDateString() === today.toDateString();
            const dayTasks = tasksByDate.get(dateKey) || [];
            const classes = [
                "calendar-day",
                outsideMonth ? "calendar-day-outside" : "",
                isToday ? "calendar-day-today" : ""
            ].filter(Boolean).join(" ");

            cells.push(
                <div
                    className={classes}
                    role="gridcell"
                    key={`day-${index}`}
                    aria-label={`${formatDate(dateKey, { month: "long", day: "numeric", year: "numeric" })}${dayTasks.length ? `, ${dayTasks.length} task${dayTasks.length === 1 ? "" : "s"}` : ""}`}
                >
                    <span className="calendar-day-number">{day}</span>
                    <div className="calendar-day-tasks">
                        {dayTasks.map((task) => (
                            <div
                                key={task.id}
                                className={`calendar-task ${task.status === "Completed" ? "calendar-task-completed" : ""}`}
                                title={`${task.taskName ?? ""} — ${task.priority ?? ""} priority`}
                            >
                                <span className="calendar-task-marker" aria-hidden="true"></span>
                                <span className="calendar-task-name">{task.taskName || "Untitled task"}</span>
                                <span className="calendar-task-priority">{task.priority || "—"}</span>
                            </div>
                        ))}
                    </div>
                </div>
            );
        }

        return cells;
    }

    function renderCompletedTasks() {
        if (loadError) {
            return <div className="completed-empty">Completed tasks unavailable until tasks can be loaded.</div>;
        }

        const completedTasks = visibleTasks
            .filter((task) => task.status === "Completed")
            .sort((first, second) => (second.deadline || "").localeCompare(first.deadline || ""));

        if (completedTasks.length === 0) {
            return (
                <div className="completed-empty">
                    <i className="fa-regular fa-circle-check" aria-hidden="true"></i>
                    <span>{visibleTasks.some((task) => task.status === "Completed")
                        ? "No completed tasks match your search."
                        : "Completed tasks will appear here."}</span>
                </div>
            );
        }

        const groups = new Map();
        completedTasks.forEach((task) => {
            const date = parseDate(task.deadline);
            const key = date
                ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
                : "no-date";
            const label = date
                ? new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(date)
                : "No due date";
            if (!groups.has(key)) {
                groups.set(key, { label, tasks: [] });
            }
            groups.get(key).tasks.push(task);
        });

        return Array.from(groups.entries()).map(([key, group]) => (
            <section className="completed-month" aria-label={`Completed tasks for ${group.label}`} key={key}>
                <div className="completed-month-heading">
                    <h3><i className="fa-solid fa-chevron-down" aria-hidden="true"></i>{group.label}</h3>
                    <span>{group.tasks.length} task{group.tasks.length === 1 ? "" : "s"}</span>
                </div>
                <div className="tasks-table-wrap">
                    <table className="tasks-table completed-table">
                        <thead>
                            <tr>
                                <th scope="col">Task</th>
                                <th scope="col">Project</th>
                                <th scope="col">Assigned to</th>
                                <th scope="col">Due date</th>
                                <th scope="col">Priority</th>
                                <th scope="col">Status</th>
                                <th scope="col">Actions</th>
                            </tr>
                        </thead>
                        <tbody>{group.tasks.map(renderTaskRow)}</tbody>
                    </table>
                </div>
            </section>
        ));
    }

    const completedCount = visibleTasks.filter((task) => task.status === "Completed").length;
    const workspaceProjectName = projectById.get(workspaceProjectId)?.projectName;
    const isEditing = editTaskId !== null;

    return (
        <Layout activePage="tasks">
            <main className="tasks-page">
                <header className="tasks-page-heading">
                    <div>
                        <span className="tasks-eyebrow">WORKSPACE</span>
                        <h1>Tasks</h1>
                        <p id="taskScopeDescription">
                            {workspaceProjectId && projects.length > 0
                                ? `Tasks and deadlines for ${workspaceProjectName || "this project"}.`
                                : "Keep track of your work, deadlines, and completed tasks."}
                        </p>
                    </div>
                    <button
                        type="button"
                        id="openTaskModal"
                        className="tasks-add-button"
                        hidden={!manager}
                        style={manager ? undefined : { display: "none" }}
                        disabled={manager && loaded && projects.length === 0}
                        onClick={openAddModal}
                    >
                        <i className="fa-solid fa-plus" aria-hidden="true"></i>
                        Add task
                    </button>
                </header>

                <section className="tasks-panel" aria-labelledby="allTasksHeading">
                    <div className="tasks-panel-heading">
                        <div>
                            <span className="tasks-section-icon"><i className="fa-solid fa-list-check" aria-hidden="true"></i></span>
                            <div>
                                <h2 id="allTasksHeading">All Tasks</h2>
                                <p>Every task, with its current status and deadline.</p>
                            </div>
                        </div>
                        <label className="tasks-search">
                            <i className="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
                            <input
                                type="search"
                                id="searchTask"
                                placeholder="Search tasks..."
                                aria-label="Search tasks"
                                value={searchValue}
                                onChange={(event) => setSearchValue(event.target.value)}
                            />
                        </label>
                    </div>

                    <div className="tasks-table-wrap">
                        <table className="tasks-table">
                            <thead>
                                <tr>
                                    <th scope="col">Task</th>
                                    <th scope="col">Project</th>
                                    <th scope="col">Assigned to</th>
                                    <th scope="col">Due date</th>
                                    <th scope="col">Priority</th>
                                    <th scope="col">Status</th>
                                    <th scope="col">Actions</th>
                                </tr>
                            </thead>
                            <tbody id="taskTableBody">{renderAllTasks()}</tbody>
                        </table>
                    </div>
                    <p className="tasks-panel-footnote"><span id="taskCount">{visibleTasks.length}</span> tasks</p>
                </section>

                <section className="tasks-panel calendar-panel" aria-labelledby="calendarHeading">
                    <div className="tasks-panel-heading calendar-panel-heading">
                        <div>
                            <span className="tasks-section-icon"><i className="fa-regular fa-calendar" aria-hidden="true"></i></span>
                            <div>
                                <h2 id="calendarHeading">Calendar</h2>
                                <p>See every deadline at a glance.</p>
                            </div>
                        </div>
                        <div className="calendar-controls" aria-label="Calendar navigation">
                            <button
                                type="button"
                                id="previousMonth"
                                aria-label="Previous month"
                                onClick={() => setCalendarDate((date) => {
                                    const next = new Date(date);
                                    next.setMonth(next.getMonth() - 1);
                                    return next;
                                })}
                            >
                                <i className="fa-solid fa-chevron-left" aria-hidden="true"></i>
                            </button>
                            <button type="button" id="todayMonth" onClick={() => setCalendarDate(firstOfMonth(new Date()))}>Today</button>
                            <button
                                type="button"
                                id="nextMonth"
                                aria-label="Next month"
                                onClick={() => setCalendarDate((date) => {
                                    const next = new Date(date);
                                    next.setMonth(next.getMonth() + 1);
                                    return next;
                                })}
                            >
                                <i className="fa-solid fa-chevron-right" aria-hidden="true"></i>
                            </button>
                        </div>
                    </div>
                    <h3 id="calendarMonth" className="calendar-month" aria-live="polite">
                        {new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(calendarDate)}
                    </h3>
                    <div id="taskCalendar" className="task-calendar" role="grid" aria-labelledby="calendarMonth">
                        {renderCalendar()}
                    </div>
                </section>

                <section className="tasks-panel completed-panel" aria-labelledby="completedTasksHeading">
                    <div className="tasks-panel-heading">
                        <div>
                            <span className="tasks-section-icon completed-icon"><i className="fa-solid fa-circle-check" aria-hidden="true"></i></span>
                            <div>
                                <h2 id="completedTasksHeading">Completed Tasks</h2>
                                <p>Tasks marked complete, grouped by their due month.</p>
                            </div>
                        </div>
                        <span className="completed-count"><span id="completedTaskCount">{completedCount}</span> completed</span>
                    </div>
                    <div id="completedTaskGroups" className="completed-task-groups">
                        {renderCompletedTasks()}
                    </div>
                </section>
            </main>

            {createPortal(
                <div
                    id="taskModal"
                    className="modal"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="taskModalHeading"
                    style={{ display: modalOpen ? "flex" : "none" }}
                    onClick={(event) => {
                        if (event.target === event.currentTarget) {
                            closeModal();
                        }
                    }}
                >
                    <div className="modal-content">
                        <button type="button" className="close" aria-label="Close task form" onClick={closeModal}>&times;</button>
                        <h2 id="taskModalHeading">{isEditing ? "Edit Task" : "Add New Task"}</h2>
                        <form id="taskForm" onSubmit={handleSubmit}>
                            <label htmlFor="taskName">Task name</label>
                            <input
                                type="text"
                                id="taskName"
                                placeholder="Task name"
                                required
                                disabled={!manager}
                                ref={taskNameRef}
                                value={form.taskName}
                                onChange={(event) => updateField("taskName", event.target.value)}
                            />

                            <label htmlFor="taskDescription">Description</label>
                            <textarea
                                id="taskDescription"
                                placeholder="Task description"
                                rows="4"
                                required
                                disabled={!manager}
                                value={form.taskDescription}
                                onChange={(event) => updateField("taskDescription", event.target.value)}
                            ></textarea>

                            <div id="taskProjectField" hidden={Boolean(workspaceProjectId)}>
                                <label htmlFor="taskProject">Project</label>
                                <select
                                    id="taskProject"
                                    required
                                    disabled={!manager || Boolean(workspaceProjectId)}
                                    value={form.taskProject}
                                    onChange={(event) => {
                                        // Changing the project resets the assignee list.
                                        setSelectedAssignee("");
                                        setForm((current) => ({
                                            ...current,
                                            taskProject: event.target.value,
                                            assignedTo: ""
                                        }));
                                    }}
                                >
                                    <option value="">Select a project</option>
                                    {projects.map((project) => (
                                        <option key={project.id} value={String(project.id)}>
                                            {project.projectName || "Untitled project"}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <p id="lockedTaskProject" hidden={!workspaceProjectId || projects.length === 0}>
                                {workspaceProjectId && projects.length > 0
                                    ? `Project: ${workspaceProjectName || "Selected project"}`
                                    : null}
                            </p>

                            <label htmlFor="assignedTo">Assigned to</label>
                            <select
                                id="assignedTo"
                                required
                                disabled={!manager || projectMembers.length === 0}
                                value={form.assignedTo}
                                onChange={(event) => updateField("assignedTo", event.target.value)}
                            >
                                <option value="">Select a team member</option>
                                {selectedAssignee && !selectedMemberExists && (
                                    <option value={selectedAssignee}>
                                        {`Former team member — ${selectedAssignee}`}
                                    </option>
                                )}
                                {projectMembers.map((member) => (
                                    <option key={member.id} value={member.name}>{member.name}</option>
                                ))}
                            </select>
                            <small
                                id="assignedToHelp"
                                className={`assignee-help${projectMembers.length === 0 ? " assignee-help-error" : ""}`}
                                aria-live="polite"
                            >
                                {projectMembers.length
                                    ? "Choose a member assigned to this project."
                                    : "No team members are assigned to this project."}
                            </small>

                            <label htmlFor="priority">Priority</label>
                            <select
                                id="priority"
                                required
                                disabled={!manager}
                                value={form.priority}
                                onChange={(event) => updateField("priority", event.target.value)}
                            >
                                <option value="">Select priority</option>
                                <option value="High">High</option>
                                <option value="Medium">Medium</option>
                                <option value="Low">Low</option>
                            </select>

                            <label htmlFor="deadline">Due date</label>
                            <input
                                type="date"
                                id="deadline"
                                required
                                disabled={!manager}
                                value={form.deadline}
                                onChange={(event) => updateField("deadline", event.target.value)}
                            />

                            <label htmlFor="status">Status</label>
                            <select
                                id="status"
                                required
                                disabled={!manager}
                                value={form.status}
                                onChange={(event) => updateField("status", event.target.value)}
                            >
                                <option value="">Select status</option>
                                <option value="To Do">To Do</option>
                                <option value="In Progress">In Progress</option>
                                <option value="Completed">Completed</option>
                            </select>

                            <button type="submit" className="tasks-add-button" disabled={!manager}>
                                <i className={`fa-solid ${isEditing ? "fa-pen" : "fa-plus"}`} aria-hidden="true"></i>{" "}
                                {isEditing ? "Update Task" : "Add Task"}
                            </button>
                        </form>
                    </div>
                </div>,
                document.body
            )}
        </Layout>
    );
}
