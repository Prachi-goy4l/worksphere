import { useState, useEffect, useRef, useCallback } from "react";
import { navigate } from "../utils/router";
import Layout from "../components/Layout";
import PMS from "../utils/pms";

const PROJECTS_API = "http://localhost:3000/projects";
const TEAM_MEMBERS_API = "http://localhost:3000/teamMembers";
const USERS_API = "http://localhost:3000/users";

const EMPTY_FORM = { name: "", email: "", department: "", projectName: "", role: "" };

// ---- helpers (unchanged logic from team.js) --------------------------------
function getProjectName(project) {
    if (!project) return "";

    return String(
        project.projectName ||
        project.name ||
        project.title ||
        ""
    ).trim();
}

function getMemberProjectName(member) {
    return String(member.projectName || member.project || "").trim();
}

function getMembersForProject(teamMembers, project) {
    if (!project) return [];

    const projectId = String(project.id);
    return teamMembers.filter((member) => {
        if (Array.isArray(member.projectIds)) {
            return member.projectIds.some((id) => String(id) === projectId);
        }
        return member.projectId !== undefined &&
            member.projectId !== null &&
            String(member.projectId) === projectId;
    });
}

function getInitials(name) {
    return String(name)
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part.charAt(0))
        .join("")
        .toUpperCase() || "?";
}

async function sendMember(url, method, data) {
    const response = await fetch(url, {
        method,
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(data)
    });

    if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`);
    }

    return response.json();
}

export default function Team() {
    useEffect(() => {
        document.title = "Team Members - Project Management System";
    }, []);

    const [currentUser] = useState(() => PMS.getSignedInUser());
    const isManager = PMS.isManager(currentUser);
    const workspaceProjectId = PMS.projectIdFromUrl() || "";

    const [status, setStatus] = useState("loading"); // loading | ready | error
    const [projects, setProjects] = useState([]);
    const [teamMembers, setTeamMembers] = useState([]);
    const [users, setUsers] = useState([]);
    const [selectedProjectId, setSelectedProjectId] = useState("");
    const selectedRef = useRef("");
    const [editMemberId, setEditMemberId] = useState(null);
    const [formVisible, setFormVisible] = useState(false);
    const [form, setForm] = useState(EMPTY_FORM);

    const memberFormBoxRef = useRef(null);
    const nameInputRef = useRef(null);
    const projectNameInputRef = useRef(null);
    const [scrollTick, setScrollTick] = useState(0);
    const [focusTick, setFocusTick] = useState(0);
    const userRef = useRef(currentUser);

    const chooseProject = useCallback((id) => {
        selectedRef.current = id;
        setSelectedProjectId(id);
    }, []);

    // =====================================================
    // LOAD PROJECTS AND TEAM MEMBERS
    // =====================================================
    const loadTeamMembers = useCallback(async function loadTeamMembers() {
        if (!userRef.current) return;
        try {
            const refreshedUser = await PMS.refreshCurrentUser();
            if (refreshedUser) {
                userRef.current = { ...userRef.current, ...refreshedUser };
            }
            const manager = PMS.isManager(userRef.current);
            const [projectsResponse, membersResponse] = await Promise.all([
                fetch(PROJECTS_API),
                fetch(TEAM_MEMBERS_API)
            ]);

            if (!projectsResponse.ok) {
                throw new Error(`Projects API error: ${projectsResponse.status}`);
            }

            if (!membersResponse.ok) {
                throw new Error(`Team Members API error: ${membersResponse.status}`);
            }

            const projectsData = await projectsResponse.json();
            const membersData = await membersResponse.json();
            const usersData = manager ? await PMS.fetchCollection("users") : [];

            if (!Array.isArray(projectsData)) {
                throw new Error("Projects API did not return an array.");
            }

            if (!Array.isArray(membersData)) {
                throw new Error("Team Members API did not return an array.");
            }
            const accessible = PMS.accessibleProjects(projectsData, userRef.current);

            if (workspaceProjectId && !accessible.some((project) => String(project.id) === workspaceProjectId)) {
                navigate("/projects", { replace: true });
                return;
            }

            let selected = selectedRef.current;
            if (workspaceProjectId) {
                selected = workspaceProjectId;
            }

            // Keep the selected project if it still exists.
            if (selected && !accessible.some((project) => String(project.id) === String(selected))) {
                selected = "";
            }

            // Select the first project when none is selected.
            if (!selected && accessible.length > 0) {
                selected = String(accessible[0].id);
            }

            setProjects(accessible);
            setTeamMembers(membersData);
            setUsers(usersData);
            chooseProject(selected);
            setStatus("ready");
        } catch (error) {
            console.error("Team loading error:", error);
            setStatus("error");
        }
    }, [workspaceProjectId, navigate, chooseProject]);

    useEffect(() => {
        if (currentUser) {
            loadTeamMembers();
        }
    }, [currentUser, loadTeamMembers]);

    useEffect(() => {
        if (scrollTick > 0 && memberFormBoxRef.current) {
            memberFormBoxRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
    }, [scrollTick]);

    useEffect(() => {
        if (focusTick > 0 && nameInputRef.current) {
            nameInputRef.current.focus();
        }
    }, [focusTick]);

    if (!currentUser) {
        return null;
    }

    const findProject = (id) => projects.find((project) => String(project.id) === String(id));
    const selectedProject = status === "ready" ? findProject(selectedProjectId) : undefined;
    const projectMembers = selectedProject ? getMembersForProject(teamMembers, selectedProject) : [];

    // =====================================================
    // FORM CONTROLS
    // =====================================================
    function updateField(name, value) {
        setForm((current) => ({ ...current, [name]: value }));
    }

    function closeForm() {
        setFormVisible(false);
        setForm(EMPTY_FORM);
        setEditMemberId(null);
    }

    function openAddForm() {
        if (!isManager) return;
        setEditMemberId(null);

        const project = findProject(selectedProjectId);
        setForm({ ...EMPTY_FORM, projectName: project ? getProjectName(project) : "" });
        setFormVisible(true);
        setFocusTick((tick) => tick + 1);
        setScrollTick((tick) => tick + 1);
    }

    // =====================================================
    // EDIT TEAM MEMBER
    // =====================================================
    function editMember(memberId) {
        if (!isManager) return;
        const member = teamMembers.find((item) => String(item.id) === String(memberId));

        if (!member) return;

        let assignedProject = null;

        if (workspaceProjectId) {
            assignedProject = findProject(workspaceProjectId);
        } else if (member.projectId !== undefined) {
            assignedProject = findProject(member.projectId);
        }

        if (!assignedProject) {
            const assignedName = getMemberProjectName(member).toLowerCase();

            assignedProject = projects.find(
                (project) => getProjectName(project).toLowerCase() === assignedName
            );
        }

        setForm({
            name: member.name || "",
            email: member.email || "",
            department: member.department || "",
            role: member.role || "",
            projectName: assignedProject ? getProjectName(assignedProject) : getMemberProjectName(member)
        });
        setEditMemberId(member.id);
        setFormVisible(true);
        setScrollTick((tick) => tick + 1);
    }

    // =====================================================
    // DELETE TEAM MEMBER
    // =====================================================
    async function deleteMember(memberId) {
        if (!isManager) return;
        const member = teamMembers.find((item) => String(item.id) === String(memberId));

        if (!member) return;

        const confirmed = confirm(
            `Remove ${member.name || "this member"}? This deletes the member record.`
        );

        if (!confirmed) return;

        try {
            const response = await fetch(
                `${TEAM_MEMBERS_API}/${encodeURIComponent(memberId)}`,
                { method: "DELETE" }
            );

            if (!response.ok) {
                throw new Error(`Delete request failed with status ${response.status}`);
            }

            await loadTeamMembers();
        } catch (error) {
            console.error("Delete member error:", error);

            alert("Unable to remove the member. Check that JSON Server is running.");
        }
    }

    // =====================================================
    // ADD OR UPDATE TEAM MEMBER
    // =====================================================
    async function saveMember(event) {
        event.preventDefault();
        if (!isManager) return;

        const name = form.name.trim();
        const email = form.email.trim();
        const role = form.role.trim();
        const department = form.department.trim();
        const enteredProjectName = form.projectName.trim();

        if (!name || !email || !role || !department || !enteredProjectName) {
            alert("Please fill in all fields.");
            return;
        }

        const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!validEmail.test(email)) {
            alert("Please enter a valid email address.");
            return;
        }

        // Only allow an existing project.
        const project = workspaceProjectId
            ? findProject(workspaceProjectId)
            : projects.find((item) =>
                getProjectName(item).toLowerCase() === enteredProjectName.toLowerCase()
            );

        if (!project) {
            alert("Please select an existing project from the suggestions.");
            if (projectNameInputRef.current) projectNameInputRef.current.focus();
            return;
        }

        // Prevent duplicate email addresses.
        const duplicateEmail = teamMembers.some((member) =>
            String(member.id) !== String(editMemberId) &&
            String(member.email || "").toLowerCase() === email.toLowerCase()
        );

        if (duplicateEmail) {
            alert("A team member with this email already exists.");
            return;
        }

        try {
            const projectName = getProjectName(project);

            const existingMember = teamMembers.find(
                (member) => String(member.id) === String(editMemberId)
            );
            const account = users.find(
                (item) => String(item.email || "").toLowerCase() === email.toLowerCase()
            );
            const memberProjectIds = new Set(
                Array.isArray(existingMember?.projectIds)
                    ? existingMember.projectIds.map(String)
                    : existingMember?.projectId
                        ? [String(existingMember.projectId)]
                        : []
            );
            memberProjectIds.add(String(project.id));
            const userId = existingMember?.userId || account?.id || "";
            const memberData = {
                name,
                email,
                role,
                department,
                project: projectName,
                projectName,
                projectId: String(project.id),
                projectIds: Array.from(memberProjectIds),
                ...(userId ? { userId: String(userId) } : {})
            };

            if (editMemberId !== null) {
                if (!existingMember) {
                    throw new Error("Team member not found.");
                }

                const updatedMember = {
                    ...existingMember,
                    ...memberData
                };

                await sendMember(
                    `${TEAM_MEMBERS_API}/${encodeURIComponent(editMemberId)}`,
                    "PATCH",
                    updatedMember
                );
            } else {
                await sendMember(TEAM_MEMBERS_API, "POST", memberData);
            }

            if (account && !Array.isArray(account.projectIds)) {
                account.projectIds = [];
            }
            if (account) {
                const projectIds = new Set(account.projectIds.map(String));
                projectIds.add(String(project.id));
                const userResponse = await fetch(
                    `${USERS_API}/${encodeURIComponent(account.id)}`,
                    {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ projectIds: Array.from(projectIds) })
                    }
                );
                if (!userResponse.ok) {
                    throw new Error(`Unable to update project access for ${account.email}`);
                }
                const assignedUserIds = new Set(
                    Array.isArray(project.assignedUserIds)
                        ? project.assignedUserIds.map(String)
                        : []
                );
                assignedUserIds.add(String(account.id));
                const projectResponse = await fetch(
                    `${PROJECTS_API}/${encodeURIComponent(project.id)}`,
                    {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ assignedUserIds: Array.from(assignedUserIds) })
                    }
                );
                if (!projectResponse.ok) {
                    throw new Error(`Unable to update project assignment for ${account.email}`);
                }
            }

            chooseProject(String(project.id));

            closeForm();

            await loadTeamMembers();
        } catch (error) {
            console.error("Save member error:", error);

            alert("Unable to save the team member. Check JSON Server and try again.");
        }
    }

    // =====================================================
    // RENDER HELPERS
    // =====================================================
    let summaryName = "Select a project";
    let summaryDescription = "Choose a project from the dropdown to view its team.";
    let memberCount = 0;
    let subtitle = "Select a project to see its team members.";

    if (status === "error") {
        summaryName = "Unable to load data";
        summaryDescription = "Check JSON Server and the browser console.";
        subtitle = "Team data could not be loaded.";
    } else if (selectedProject) {
        summaryName = getProjectName(selectedProject) || "Unnamed Project";
        summaryDescription =
            selectedProject.description ||
            selectedProject.details ||
            "Team members assigned to this project are listed below.";
        memberCount = projectMembers.length;
        subtitle = `Showing team members assigned to ${getProjectName(selectedProject)}.`;
    }

    function renderMembers() {
        if (status === "error") {
            return (
                <div className="empty-state">
                    <div className="empty-state-icon">
                        <i className="fa-solid fa-triangle-exclamation"></i>
                    </div>
                    <h3>Could not load team data</h3>
                    <p>
                        Make sure JSON Server is running at localhost:3000
                        and that your db.json contains projects and teamMembers.
                    </p>
                </div>
            );
        }

        if (status === "ready" && !selectedProject && projects.length === 0) {
            return (
                <div className="empty-state">
                    <div className="empty-state-icon">
                        <i className="fa-solid fa-folder-open"></i>
                    </div>
                    <h3>No projects found</h3>
                    <p>Add a project before assigning team members.</p>
                </div>
            );
        }

        if (!selectedProject) {
            return (
                <div className="empty-state">
                    <div className="empty-state-icon">
                        <i className="fa-solid fa-people-group"></i>
                    </div>
                    <h3>Choose a project</h3>
                    <p>
                        Team members assigned to your selected project
                        will appear here.
                    </p>
                </div>
            );
        }

        if (projectMembers.length === 0) {
            return (
                <div className="empty-state">
                    <div className="empty-state-icon">
                        <i className="fa-solid fa-users"></i>
                    </div>
                    <h3>No team members yet</h3>
                    <p>
                        There are no members assigned to this project.
                        Use "Add Team Member" to add someone.
                    </p>
                </div>
            );
        }

        return projectMembers.map((member, index) => {
            const name = member.name || "Unnamed Member";
            const role = member.role || "Team Member";
            const department = member.department || "Department not specified";
            const email = member.email || "No email provided";

            return (
                <article className="member-card" key={member.id}>
                    <div className={`member-avatar avatar-${index % 4}`}>
                        {getInitials(name)}
                    </div>

                    <div className="member-info">
                        <h3>{name}</h3>
                        <p>{department}</p>
                        <p className="member-email">
                            {email}
                        </p>
                    </div>

                    <span className="member-role">
                        {role}
                    </span>

                    {isManager && (
                        <div className="member-actions">
                            <button
                                type="button"
                                className="edit-member-btn"
                                title="Edit member"
                                aria-label="Edit member"
                                onClick={() => editMember(member.id)}
                            >
                                <i className="fa-solid fa-pen"></i>
                            </button>

                            <button
                                type="button"
                                className="delete-member-btn"
                                title="Remove member"
                                aria-label="Remove member"
                                onClick={() => deleteMember(member.id)}
                            >
                                <i className="fa-solid fa-trash"></i>
                            </button>
                        </div>
                    )}
                </article>
            );
        });
    }

    function renderProjectOptions() {
        if (status === "loading") {
            return <option value="">Loading projects...</option>;
        }
        if (status === "error") {
            return <option value="">Unable to load projects</option>;
        }
        if (projects.length === 0) {
            return <option value="">No projects available</option>;
        }
        return (
            <>
                <option value="">Select a project...</option>
                {projects.map((project) => (
                    <option key={project.id} value={String(project.id)}>
                        {getProjectName(project) || "Unnamed Project"}
                    </option>
                ))}
            </>
        );
    }

    const selectDisabled =
        status === "ready" && (projects.length === 0 || Boolean(workspaceProjectId));
    const isEditing = editMemberId !== null;

    return (
        <Layout activePage="team">
            <div className="container">
                <main className="main-content">
                    <div className="page-content">
                        <section className="team-page">
                            {/* Page Header */}
                            <header className="team-header">
                                <div>
                                    <h1>Team Members</h1>
                                    <p id="teamScopeDescription">
                                        {workspaceProjectId
                                            ? "Team members assigned to this project."
                                            : "Manage team members and view their project assignments."}
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    id="addTeamMemberBtn"
                                    className="add-team-btn"
                                    hidden={!isManager}
                                    style={isManager ? undefined : { display: "none" }}
                                    onClick={openAddForm}
                                >
                                    <i className="fa-solid fa-plus"></i>
                                    Add Team Member
                                </button>
                            </header>

                            {/* Project Dropdown */}
                            <div
                                className="team-toolbar"
                                hidden={Boolean(workspaceProjectId)}
                                style={workspaceProjectId ? { display: "none" } : undefined}
                            >
                                <div className="project-selector">
                                    <label htmlFor="projectSelect">Select Project</label>

                                    <div className="select-wrap">
                                        <i className="fa-solid fa-folder-open"></i>
                                        <select
                                            id="projectSelect"
                                            disabled={selectDisabled}
                                            value={status === "ready" ? selectedProjectId : ""}
                                            onChange={(event) => {
                                                if (workspaceProjectId) return;
                                                chooseProject(event.target.value);
                                            }}
                                        >
                                            {renderProjectOptions()}
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {/* Selected Project Summary */}
                            <div className="selected-project-summary">
                                <div className="summary-icon">
                                    <i className="fa-solid fa-folder-open"></i>
                                </div>

                                <div className="summary-copy">
                                    <h2 id="selectedProjectName">{summaryName}</h2>
                                    <p id="selectedProjectDescription">
                                        {summaryDescription}
                                    </p>
                                </div>

                                <div className="summary-count">
                                    <strong id="memberCount">{memberCount}</strong>
                                    <span>Team Members</span>
                                </div>
                            </div>

                            {/* Add/Edit Member Form */}
                            <div
                                className={`form-box${formVisible ? " show" : ""}`}
                                id="memberFormBox"
                                hidden={!isManager}
                                ref={memberFormBoxRef}
                            >
                                <div className="form-title">
                                    <div>
                                        <h3 id="formHeading">{isEditing ? "Edit Team Member" : "Add Team Member"}</h3>
                                        <p>Add a member to an existing project.</p>
                                    </div>

                                    <button
                                        type="button"
                                        id="closeFormBtn"
                                        className="close-form"
                                        aria-label="Close form"
                                        onClick={closeForm}
                                    >
                                        <i className="fa-solid fa-xmark"></i>
                                    </button>
                                </div>

                                <form id="teamForm" onSubmit={saveMember}>
                                    <div className="form-field">
                                        <label htmlFor="name">Full Name</label>
                                        <input
                                            type="text"
                                            id="name"
                                            placeholder="Enter full name"
                                            required
                                            ref={nameInputRef}
                                            value={form.name}
                                            onChange={(event) => updateField("name", event.target.value)}
                                        />
                                    </div>

                                    <div className="form-field">
                                        <label htmlFor="email">Email Address</label>
                                        <input
                                            type="email"
                                            id="email"
                                            placeholder="Enter email address"
                                            required
                                            value={form.email}
                                            onChange={(event) => updateField("email", event.target.value)}
                                        />
                                    </div>

                                    <div className="form-field">
                                        <label htmlFor="department">Department</label>
                                        <input
                                            type="text"
                                            id="department"
                                            placeholder="Enter department"
                                            required
                                            value={form.department}
                                            onChange={(event) => updateField("department", event.target.value)}
                                        />
                                    </div>

                                    <div
                                        className="form-field"
                                        hidden={Boolean(workspaceProjectId)}
                                        style={workspaceProjectId ? { display: "none" } : undefined}
                                    >
                                        <label htmlFor="projectName">Project Name</label>
                                        <input
                                            type="text"
                                            id="projectName"
                                            list="projectList"
                                            placeholder="Select an existing project"
                                            required
                                            disabled={Boolean(workspaceProjectId)}
                                            ref={projectNameInputRef}
                                            value={form.projectName}
                                            onChange={(event) => updateField("projectName", event.target.value)}
                                        />
                                        <datalist id="projectList">
                                            {status === "ready" && projects.map((project) => {
                                                const name = getProjectName(project);
                                                return name ? <option key={project.id} value={name} label={name}></option> : null;
                                            })}
                                        </datalist>
                                    </div>

                                    <div className="form-field">
                                        <label htmlFor="role">Role in Project</label>
                                        <input
                                            type="text"
                                            id="role"
                                            placeholder="e.g. Developer"
                                            required
                                            value={form.role}
                                            onChange={(event) => updateField("role", event.target.value)}
                                        />
                                    </div>

                                    <div className="form-buttons">
                                        <button type="button" id="cancelBtn" className="cancel-btn" onClick={closeForm}>
                                            Cancel
                                        </button>

                                        <button type="submit" className="save-member-btn">
                                            <i className={`fa-solid ${isEditing ? "fa-check" : "fa-user-plus"}`}></i>{" "}
                                            {isEditing ? "Update Member" : "Add Member"}
                                        </button>
                                    </div>
                                </form>
                            </div>

                            {/* Project Team */}
                            <section className="members-section">
                                <div className="members-section-heading">
                                    <div>
                                        <h2>Project Team</h2>
                                        <p id="membersSubtitle">
                                            {subtitle}
                                        </p>
                                    </div>

                                    <span className="live-label">
                                        <span></span> Live List
                                    </span>
                                </div>

                                <div id="membersContainer" className="members-grid">
                                    {renderMembers()}
                                </div>

                                <div id="searchEmptyState" className="empty-state search-empty" hidden>
                                    <div className="empty-state-icon">
                                        <i className="fa-solid fa-magnifying-glass"></i>
                                    </div>
                                    <h3>No matching team members</h3>
                                    <p>Try another name, email, role or department.</p>
                                </div>
                            </section>
                        </section>
                    </div>
                </main>
            </div>
        </Layout>
    );
}
