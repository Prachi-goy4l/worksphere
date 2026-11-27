import { useState, useEffect, useRef, useCallback } from "react";
import { Link } from "../utils/router";
import Layout from "../components/Layout";
import PMS from "../utils/pms";

const API_URL = "http://localhost:3000/projects";
const USERS_API_URL = "http://localhost:3000/users";
const TEAM_MEMBERS_API_URL = "http://localhost:3000/teamMembers";

const STATUS_CLASSES = {
    "In Progress": "in-progress",
    "Not Started": "not-started",
    "Completed": "completed"
};

const FILTERS = [
    { status: "all", label: "All Projects" },
    { status: "In Progress", label: "In Progress" },
    { status: "Not Started", label: "Not Started" },
    { status: "Completed", label: "Completed" }
];

const EMPTY_FORM = {
    projectName: "",
    members: "",
    description: "",
    startDate: "",
    deadline: "",
    status: "",
    assignedUserIds: []
};

function formatDate(value) {
    if (!value) {
        return "Not set";
    }

    const parts = value.split("-").map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) {
        return value;
    }

    return new Intl.DateTimeFormat(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric"
    }).format(new Date(parts[0], parts[1] - 1, parts[2]));
}

function MetaItem({ icon, label, value }) {
    return (
        <div className="project-meta-item">
            <i className={`fa-regular ${icon}`} aria-hidden="true"></i>
            <div className="project-meta-copy">
                <strong>{label}</strong>
                <span>{value}</span>
            </div>
        </div>
    );
}

export default function Projects() {
    useEffect(() => {
        document.title = "Project Management";
    }, []);

    const [currentUser] = useState(() => PMS.getSignedInUser());
    const manager = PMS.isManager(currentUser);

    const [projects, setProjects] = useState([]);
    const [users, setUsers] = useState([]);
    const [teamMembers, setTeamMembers] = useState([]);
    const [loadError, setLoadError] = useState(false);
    const [activeStatus, setActiveStatus] = useState("all");
    const [searchText, setSearchText] = useState("");
    const [modalOpen, setModalOpen] = useState(false);
    const [editProjectId, setEditProjectId] = useState(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [saving, setSaving] = useState(false);
    const [accessUser, setAccessUser] = useState(currentUser);
    const projectNameRef = useRef(null);
    const userRef = useRef(currentUser);

    const loadProjects = useCallback(async function loadProjects() {
        try {
            const refreshedUser = await PMS.refreshCurrentUser();
            if (refreshedUser) {
                userRef.current = { ...userRef.current, ...refreshedUser };
            }
            const isManager = PMS.isManager(userRef.current);
            const [projectRecords, userRecords, memberRecords] = await Promise.all([
                PMS.fetchCollection("projects"),
                isManager ? PMS.fetchCollection("users") : Promise.resolve([]),
                PMS.fetchCollection("teamMembers")
            ]);
            setProjects(projectRecords);
            setUsers(userRecords);
            setTeamMembers(memberRecords);
            setLoadError(false);
            // Keep the access-controlled view in sync with the refreshed user.
            setAccessUser(userRef.current);
        } catch (error) {
            console.error("Unable to load projects:", error);
            setLoadError(true);
        }
    }, []);

    useEffect(() => {
        if (currentUser) {
            loadProjects();
        }
    }, [currentUser, loadProjects]);

    // Lock page scrolling while the dialog is open.
    useEffect(() => {
        document.body.style.overflow = modalOpen ? "hidden" : "";
        if (modalOpen && projectNameRef.current) {
            projectNameRef.current.focus();
        }
        return () => {
            document.body.style.overflow = "";
        };
    }, [modalOpen]);

    const closeModal = useCallback(function closeModal() {
        setModalOpen(false);
        setForm(EMPTY_FORM);
        setEditProjectId(null);
    }, []);

    useEffect(() => {
        function onKeyDown(event) {
            if (event.key === "Escape" && modalOpen) {
                closeModal();
            }
        }
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [modalOpen, closeModal]);

    if (!currentUser) {
        return null;
    }

    function getAssignedEmployeeIds(project) {
        const projectId = String(project.id);
        return users
            .filter((user) => user.role === "Employee" &&
                Array.isArray(user.projectIds) &&
                user.projectIds.map(String).includes(projectId))
            .map((user) => String(user.id));
    }

    function openModal(project) {
        if (!manager) {
            return;
        }

        if (project) {
            setEditProjectId(project.id);
            setForm({
                projectName: project.projectName || "",
                members: project.members || "",
                description: project.description || "",
                startDate: project.startDate || "",
                deadline: project.deadline || "",
                status: project.status || "",
                assignedUserIds: getAssignedEmployeeIds(project)
            });
        } else {
            setEditProjectId(null);
            setForm(EMPTY_FORM);
        }

        setModalOpen(true);
    }

    async function deleteProject(project) {
        if (!window.confirm(`Delete "${project.projectName}"? This action cannot be undone.`)) {
            return;
        }

        try {
            const response = await fetch(`${API_URL}/${project.id}`, { method: "DELETE" });
            if (!response.ok) {
                throw new Error(`Unable to delete project (${response.status})`);
            }

            setProjects((items) => items.filter((item) => item.id !== project.id));
        } catch (error) {
            console.error("Unable to delete project:", error);
            window.alert("Unable to delete project. Please try again.");
        }
    }

    async function handleSubmit(event) {
        event.preventDefault();
        if (!manager) {
            return;
        }

        const project = {
            projectName: form.projectName.trim(),
            members: form.members.trim(),
            description: form.description.trim(),
            startDate: form.startDate,
            deadline: form.deadline,
            status: form.status,
            assignedUserIds: form.assignedUserIds.filter(Boolean)
        };

        if (project.deadline < project.startDate) {
            window.alert("Deadline cannot be before the start date.");
            return;
        }

        setSaving(true);
        let savedEditId = editProjectId;

        try {
            const isEditing = savedEditId !== null;
            const response = await fetch(
                isEditing ? `${API_URL}/${encodeURIComponent(savedEditId)}` : API_URL,
                {
                    method: isEditing ? "PUT" : "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(project)
                }
            );

            if (!response.ok) {
                throw new Error(`Unable to ${isEditing ? "update" : "add"} project (${response.status})`);
            }

            if (!isEditing) {
                const newProject = await response.json();
                savedEditId = newProject.id;
            }

            const savedProjectId = String(savedEditId);
            const selectedEmployeeIds = new Set(project.assignedUserIds);
            const latestTeamMembers = await PMS.fetchCollection("teamMembers");
            const assignmentResults = await Promise.allSettled(
                users.filter((user) => user.role === "Employee").map(async function (user) {
                    const existingIds = Array.isArray(user.projectIds)
                        ? user.projectIds.map(String)
                        : [];
                    const nextIds = selectedEmployeeIds.has(String(user.id))
                        ? Array.from(new Set([...existingIds, savedProjectId]))
                        : existingIds.filter((id) => id !== savedProjectId);
                    if (JSON.stringify(existingIds) !== JSON.stringify(nextIds)) {
                        const updateResponse = await fetch(
                            `${USERS_API_URL}/${encodeURIComponent(user.id)}`,
                            {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ projectIds: nextIds })
                            }
                        );
                        if (!updateResponse.ok) {
                            throw new Error(`Unable to update project access for ${user.email}`);
                        }
                    }
                    user.projectIds = nextIds;

                    const existingMember = latestTeamMembers.find((member) =>
                        String(member.userId || "") === String(user.id) ||
                        String(member.email || "").toLowerCase() === String(user.email || "").toLowerCase()
                    );
                    if (existingMember) {
                        const memberIds = new Set(
                            Array.isArray(existingMember.projectIds)
                                ? existingMember.projectIds.map(String)
                                : existingMember.projectId
                                    ? [String(existingMember.projectId)]
                                    : []
                        );
                        if (selectedEmployeeIds.has(String(user.id))) {
                            memberIds.add(savedProjectId);
                        } else {
                            memberIds.delete(savedProjectId);
                        }
                        const memberResponse = await fetch(
                            `${TEAM_MEMBERS_API_URL}/${encodeURIComponent(existingMember.id)}`,
                            {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                    userId: String(user.id),
                                    projectIds: Array.from(memberIds),
                                    projectId: memberIds.has(savedProjectId)
                                        ? savedProjectId
                                        : Array.from(memberIds)[0] || ""
                                })
                            }
                        );
                        if (!memberResponse.ok) {
                            throw new Error(`Unable to update team membership for ${user.email}`);
                        }
                        existingMember.projectIds = Array.from(memberIds);
                    } else if (selectedEmployeeIds.has(String(user.id))) {
                        const memberResponse = await fetch(TEAM_MEMBERS_API_URL, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                                userId: String(user.id),
                                name: user.name || user.email,
                                email: user.email || "",
                                role: "Employee",
                                department: "",
                                projectName: project.projectName,
                                project: project.projectName,
                                projectId: savedProjectId,
                                projectIds: [savedProjectId]
                            })
                        });
                        if (!memberResponse.ok) {
                            throw new Error(`Unable to add ${user.email} to the project team`);
                        }
                    }
                })
            );
            const failedAssignments = assignmentResults.filter((result) => result.status === "rejected");
            if (failedAssignments.length) {
                console.error("Some employee project assignments were not saved:", failedAssignments);
                window.alert("Project details were saved, but some employee access assignments failed. Reopen the project and try again.");
            }

            closeModal();
            await loadProjects();
        } catch (error) {
            console.error("Unable to save project:", error);
            window.alert("Unable to save project. Please make sure JSON Server is running.");
        } finally {
            setSaving(false);
        }
    }

    function updateField(name, value) {
        setForm((current) => ({ ...current, [name]: value }));
    }

    const searchTerm = searchText.trim().toLocaleLowerCase();
    const accessibleProjects = PMS.accessibleProjects(projects, accessUser || currentUser);
    const visibleProjects = accessibleProjects.filter(function (project) {
        const matchesStatus = activeStatus === "all" || project.status === activeStatus;
        const searchableText = [
            project.projectName,
            project.description,
            project.members,
            project.status,
            project.startDate,
            project.deadline
        ].filter(Boolean).join(" ").toLocaleLowerCase();

        return matchesStatus && searchableText.includes(searchTerm);
    });

    const employees = users.filter((user) => user.role === "Employee");
    const isEditing = editProjectId !== null;

    function renderGrid() {
        if (loadError) {
            return (
                <div className="project-empty-state">
                    <i className="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
                    <strong>Projects couldn't be loaded</strong>
                    <p>Check that JSON Server is running, then try again.</p>
                    <button className="add-project-btn" type="button" onClick={loadProjects}>Try again</button>
                </div>
            );
        }

        if (visibleProjects.length === 0) {
            const title = accessibleProjects.length ? "No matching projects" : "No projects assigned";
            const message = accessibleProjects.length
                ? "Try another search or choose a different status filter."
                : manager
                    ? "Add a project to start organizing your team's work."
                    : "Ask your Manager to assign you to a project.";
            return (
                <div className="project-empty-state">
                    <i className="fa-regular fa-folder-open" aria-hidden="true"></i>
                    <strong>{title}</strong>
                    <p>{message}</p>
                </div>
            );
        }

        return visibleProjects.map(function (project) {
            const assignedMemberCount = teamMembers.filter((member) =>
                Array.isArray(member.projectIds)
                    ? member.projectIds.map(String).includes(String(project.id))
                    : String(member.projectId || "") === String(project.id)
            ).length;
            const teamLabel = assignedMemberCount
                ? `${assignedMemberCount} member${assignedMemberCount === 1 ? "" : "s"}`
                : project.members || "Not assigned";

            return (
                <article className="project-card" key={project.id}>
                    <div className="project-card-top">
                        <span className={`project-status ${STATUS_CLASSES[project.status] || "not-started"}`}>
                            {project.status || "Not Started"}
                        </span>
                        <div className="project-card-actions">
                            {manager && (
                                <>
                                    <button
                                        type="button"
                                        className="project-action-btn"
                                        aria-label={`Edit ${project.projectName}`}
                                        title={`Edit ${project.projectName}`}
                                        onClick={() => openModal(project)}
                                    >
                                        <i className="fa-solid fa-pen" aria-hidden="true"></i>
                                    </button>
                                    <button
                                        type="button"
                                        className="project-action-btn delete"
                                        aria-label={`Delete ${project.projectName}`}
                                        title={`Delete ${project.projectName}`}
                                        onClick={() => deleteProject(project)}
                                    >
                                        <i className="fa-solid fa-trash" aria-hidden="true"></i>
                                    </button>
                                </>
                            )}
                        </div>
                    </div>

                    <div className="project-card-title-row">
                        <span className="project-card-icon">
                            <i className="fa-solid fa-folder-open" aria-hidden="true"></i>
                        </span>
                        <h2 className="project-card-title">{project.projectName || "Untitled project"}</h2>
                    </div>

                    <p className="project-card-description">{project.description || "No description provided."}</p>
                    <hr className="project-card-divider" />
                    <div className="project-card-footer">
                        <MetaItem
                            icon="fa-calendar"
                            label="Timeline"
                            value={`${formatDate(project.startDate)} – ${formatDate(project.deadline)}`}
                        />
                        <MetaItem icon="fa-users" label="Team" value={teamLabel} />
                    </div>

                    <Link className="project-open-workspace" to={PMS.urlForPage("project-dashboard.html", project.id)}>
                        Open project workspace
                        <i className="fa-solid fa-arrow-right" aria-hidden="true"></i>
                    </Link>
                </article>
            );
        });
    }

    return (
        <Layout activePage="projects">
            <main className="container">
                <section className="projects-page" aria-labelledby="projects-title">
                    <header className="projects-heading">
                        <div className="projects-heading-copy">
                            <span className="projects-heading-icon" aria-hidden="true">
                                <i className="fa-solid fa-folder-open"></i>
                            </span>
                            <div>
                                <h1 id="projects-title">Projects</h1>
                                <p>
                                    {manager
                                        ? "Manage and track all your projects in one place."
                                        : "Projects assigned to you. Open a project to view its workspace."}
                                </p>
                            </div>
                        </div>
                        <button
                            className="add-project-btn"
                            id="openProjectModal"
                            type="button"
                            hidden={!manager}
                            style={manager ? undefined : { display: "none" }}
                            onClick={() => openModal(null)}
                        >
                            <i className="fa-solid fa-plus" aria-hidden="true"></i>
                            New Project
                        </button>
                    </header>

                    <section className="projects-toolbar" aria-label="Project filters">
                        <div className="project-filters" role="group" aria-label="Filter projects by status">
                            {FILTERS.map((filter) => (
                                <button
                                    key={filter.status}
                                    className={`project-filter${activeStatus === filter.status ? " active" : ""}`}
                                    type="button"
                                    data-status={filter.status}
                                    aria-pressed={activeStatus === filter.status ? "true" : "false"}
                                    onClick={() => setActiveStatus(filter.status)}
                                >
                                    {filter.label}
                                    {filter.status === "all" && (
                                        <>
                                            {" "}
                                            <span id="allProjectCount">{accessibleProjects.length}</span>
                                        </>
                                    )}
                                </button>
                            ))}
                        </div>
                        <label className="project-search">
                            <i className="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
                            <input
                                id="projectSearch"
                                type="search"
                                placeholder="Search projects..."
                                autoComplete="off"
                                value={searchText}
                                onChange={(event) => setSearchText(event.target.value)}
                            />
                        </label>
                    </section>

                    <section className="project-grid" id="projectGrid" aria-label="Projects" aria-live="polite">
                        {renderGrid()}
                    </section>
                </section>
            </main>

            {/* ADD PROJECT POPUP */}
            <div
                className="modal"
                id="projectModal"
                style={{ display: modalOpen ? "flex" : "none" }}
                onClick={(event) => {
                    if (event.target === event.currentTarget) {
                        closeModal();
                    }
                }}
            >
                <div className="modal-content">
                    {/* Modal Header */}
                    <div className="modal-header">
                        <h2 id="projectModalTitle">
                            <i className={`fa-solid ${isEditing ? "fa-pen" : "fa-plus"}`} aria-hidden="true"></i>{" "}
                            {isEditing ? "Edit Project" : "Add New Project"}
                        </h2>

                        <button className="close-btn" id="closeProjectModal" type="button" aria-label="Close dialog" onClick={closeModal}>
                            <i className="fa-solid fa-xmark" aria-hidden="true"></i>
                        </button>
                    </div>

                    {/* Project Form */}
                    <form id="projectForm" onSubmit={handleSubmit}>
                        <div className="form-group">
                            <label htmlFor="projectName">
                                Project Name
                            </label>

                            <input
                                type="text"
                                id="projectName"
                                placeholder="Enter project name"
                                required
                                ref={projectNameRef}
                                value={form.projectName}
                                onChange={(event) => updateField("projectName", event.target.value)}
                            />
                        </div>

                        <div className="form-group">
                            <label htmlFor="members">
                                Assigned Members
                            </label>

                            <input
                                type="text"
                                id="members"
                                placeholder="Enter member names"
                                value={form.members}
                                onChange={(event) => updateField("members", event.target.value)}
                            />
                        </div>

                        <div className="form-group full-width manager-project-access" hidden={!manager}>
                            <label htmlFor="assignedEmployees">Employee Project Access</label>
                            <select
                                id="assignedEmployees"
                                multiple
                                size={4}
                                aria-describedby="employeeAccessHelp"
                                disabled={employees.length === 0}
                                value={employees.length === 0 ? [""] : form.assignedUserIds}
                                onChange={(event) =>
                                    updateField(
                                        "assignedUserIds",
                                        Array.from(event.target.selectedOptions).map((option) => option.value)
                                    )
                                }
                            >
                                {employees.length === 0 ? (
                                    <option value="">No employee accounts found</option>
                                ) : (
                                    employees.map((user) => (
                                        <option key={user.id} value={String(user.id)}>
                                            {`${user.name} (${user.email})`}
                                        </option>
                                    ))
                                )}
                            </select>
                            <small id="employeeAccessHelp">Hold Ctrl (Windows) or Command (Mac) to select multiple employees.</small>
                        </div>

                        <div className="form-group full-width">
                            <label htmlFor="description">
                                Project Description
                            </label>

                            <textarea
                                id="description"
                                placeholder="Enter project description"
                                required
                                value={form.description}
                                onChange={(event) => updateField("description", event.target.value)}
                            ></textarea>
                        </div>

                        <div className="form-row">
                            <div className="form-group">
                                <label htmlFor="startDate">
                                    Start Date
                                </label>

                                <input
                                    type="date"
                                    id="startDate"
                                    required
                                    value={form.startDate}
                                    onChange={(event) => updateField("startDate", event.target.value)}
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="deadline">
                                    Deadline
                                </label>

                                <input
                                    type="date"
                                    id="deadline"
                                    required
                                    value={form.deadline}
                                    onChange={(event) => updateField("deadline", event.target.value)}
                                />
                            </div>
                        </div>

                        <div className="form-group">
                            <label htmlFor="status">
                                Status
                            </label>

                            <select
                                id="status"
                                required
                                value={form.status}
                                onChange={(event) => updateField("status", event.target.value)}
                            >
                                <option value="">
                                    Select Status
                                </option>
                                <option value="Not Started">
                                    Not Started
                                </option>
                                <option value="In Progress">
                                    In Progress
                                </option>
                                <option value="Completed">
                                    Completed
                                </option>
                            </select>
                        </div>

                        {/* Submit */}
                        <button type="submit" className="submit-project-btn" disabled={saving}>
                            <i className="fa-solid fa-plus" aria-hidden="true"></i>
                            <span>{isEditing ? "Save Changes" : "Add Project"}</span>
                        </button>
                    </form>
                </div>
            </div>
        </Layout>
    );
}
