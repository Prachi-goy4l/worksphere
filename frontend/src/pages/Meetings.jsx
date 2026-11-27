import { useState, useEffect, useCallback, useMemo } from "react";
import Layout from "../components/Layout";
import PMS from "../utils/pms";

// ==========================================
// API CONFIGURATION
// ==========================================
const API = "http://localhost:3000";

const ENDPOINTS = {
    projects: `${API}/projects`,
    members: `${API}/teamMembers`,
    users: `${API}/users`,
    meetings: `${API}/meetings`,
    requests: `${API}/meetingRequests`,
    notifications: `${API}/notifications`
};

// ==========================================
// USER HELPERS
// ==========================================
function getCurrentUser() {
    const pmsUser = PMS.getUser();
    if (pmsUser) return pmsUser;

    for (const key of ["pmsSession", "loggedInUser", "currentUser", "loggedInUserData", "user"]) {
        try {
            const value = localStorage.getItem(key);
            if (!value) continue;

            const parsed = JSON.parse(value);

            // Some applications store the user inside a session object.
            const user = parsed?.user || parsed;

            if (user && (user.id != null || user.email)) {
                return user;
            }
        } catch (_) {
            // Continue checking other storage keys.
        }
    }

    return null;
}

function nameOf(user) {
    return user?.name ||
        [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
        user?.fullName ||
        user?.username ||
        user?.email ||
        "User";
}

function emailOf(user) {
    return String(user?.email || "").trim().toLowerCase();
}

function idOf(user) {
    return user?.id == null ? "" : String(user.id);
}

function roleOf(user) {
    return String(user?.role || user?.userType || user?.accountType || "").trim().toLowerCase();
}

function sameUser(a, b) {
    if (!a || !b) return false;

    return (
        (idOf(a) && idOf(b) && idOf(a) === idOf(b)) ||
        (emailOf(a) && emailOf(b) && emailOf(a) === emailOf(b))
    );
}

function projectName(project) {
    return project?.projectName || project?.name || project?.title || "Untitled Project";
}

function projectId(project) {
    return project?.id == null ? "" : String(project.id);
}

function projectKeys(project) {
    if (!project) return [];

    return [projectId(project), projectName(project)]
        .filter(Boolean)
        .map((value) => String(value).toLowerCase());
}

function isProjectMember(member, project) {
    const keys = projectKeys(project);

    const directValues = [
        member.projectId,
        member.project_id,
        member.project,
        member.projectName
    ].filter((value) => value != null)
        .map((value) => String(value).toLowerCase());

    if (directValues.some((value) => keys.includes(value))) {
        return true;
    }

    const many = member.projectIds || member.projects;

    if (Array.isArray(many)) {
        return many.some((value) => {
            const key = typeof value === "object"
                ? value.id ?? value.projectId ?? value.projectName ?? value.name
                : value;

            return key != null && keys.includes(String(key).toLowerCase());
        });
    }

    return false;
}

// ==========================================
// API HELPERS
// ==========================================
async function apiGet(url) {
    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(`Request failed: ${url} (${response.status})`);
    }

    return response.json();
}

async function apiPost(url, data) {
    const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data)
    });

    if (!response.ok) {
        throw new Error(`Could not save data to ${url}`);
    }

    return response.json();
}

async function apiPatch(url, data) {
    const response = await fetch(url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data)
    });

    if (!response.ok) {
        throw new Error(`Could not update ${url}`);
    }

    return response.json();
}

// ==========================================
// MEETING STATUS HELPERS
// ==========================================
function meetingDateTime(meeting) {
    if (!meeting.date) return null;

    const value = new Date(`${meeting.date}T${meeting.time || "00:00"}`);

    return Number.isNaN(value.getTime()) ? null : value;
}

function effectiveMeetingStatus(meeting) {
    const savedStatus = String(meeting.status || "").toLowerCase();

    if (savedStatus === "cancelled") return "cancelled";
    if (savedStatus === "completed") return "completed";

    const dateTime = meetingDateTime(meeting);

    if (dateTime && dateTime < new Date()) {
        return "completed";
    }

    return "upcoming";
}

const EMPTY_SCHEDULE = {
    title: "",
    project: "",
    attendees: [],
    date: "",
    time: "",
    duration: "30",
    agenda: "",
    link: ""
};

const EMPTY_REQUEST = {
    project: "",
    title: "",
    agenda: "",
    date: "",
    time: ""
};

export default function Meetings() {
    useEffect(() => {
        document.title = "Meetings - WorkSphere";
    }, []);

    const [currentUser, setCurrentUser] = useState(() => getCurrentUser());
    const [projects, setProjects] = useState([]);
    const [members, setMembers] = useState([]);
    const [users, setUsers] = useState([]);
    const [meetings, setMeetings] = useState([]);
    const [requests, setRequests] = useState([]);
    const [loaded, setLoaded] = useState(false);
    const [calendarShown, setCalendarShown] = useState(false);
    const [calendarDate, setCalendarDate] = useState(() => new Date());
    const [dateView, setDateView] = useState(null);

    const [pageMessage, setPageMessage] = useState(null); // { text, error }
    const [projectFilter, setProjectFilter] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [reviewingId, setReviewingId] = useState(null);

    const [scheduleOpen, setScheduleOpen] = useState(false);
    const [requestOpen, setRequestOpen] = useState(false);
    const [schedule, setSchedule] = useState(EMPTY_SCHEDULE);
    const [requestForm, setRequestForm] = useState(EMPTY_REQUEST);
    const [scheduleMessage, setScheduleMessage] = useState(null);
    const [requestMessage, setRequestMessage] = useState(null);
    const [scheduleBusy, setScheduleBusy] = useState(false);
    const [requestBusy, setRequestBusy] = useState(false);

    const showMessage = useCallback((text, error = false) => {
        setPageMessage({ text, error });
    }, []);

    // ==========================================
    // ROLE / ACCESS HELPERS (depend on loaded data)
    // ==========================================
    const helpers = useMemo(() => {
        const isAdmin = () => ["admin", "administrator", "hr"].includes(roleOf(currentUser));
        const isManager = () => isAdmin() || [
            "manager",
            "project manager",
            "department head",
            "team leader",
            "team lead",
            "lead"
        ].includes(roleOf(currentUser));

        const findUserForMember = (member) =>
            users.find((user) => emailOf(user) && emailOf(user) === emailOf(member)) ||
            users.find((user) => member.userId != null && idOf(user) === String(member.userId)) ||
            null;

        const projectForMeeting = (meeting) => {
            const keys = [
                meeting.projectId,
                meeting.project_id,
                meeting.projectName,
                meeting.project
            ].filter((value) => value != null)
                .map((value) => String(value).toLowerCase());

            return projects.find((project) =>
                projectKeys(project).some((key) => keys.includes(key))
            ) || null;
        };

        const isAssignedToUser = (record) => {
            if (!currentUser || !record) return false;

            const ids = [
                record.organizerId,
                record.createdById,
                record.managerId,
                record.recipientId,
                record.userId,
                record.employeeId,
                record.requesterId,
                record.reviewedById
            ].filter((value) => value != null).map(String);

            const emails = [
                record.organizerEmail,
                record.createdByEmail,
                record.managerEmail,
                record.recipientEmail,
                record.userEmail,
                record.employeeEmail,
                record.requesterEmail
            ].filter(Boolean).map((value) => String(value).toLowerCase());

            return (
                (idOf(currentUser) && ids.includes(idOf(currentUser))) ||
                (emailOf(currentUser) && emails.includes(emailOf(currentUser)))
            );
        };

        const meetingVisibleToUser = (meeting) => {
            if (!currentUser || !meeting) return false;
            if (isAdmin()) return true;

            if (isAssignedToUser(meeting)) return true;

            const attendeeIds = (meeting.attendeeIds || []).map(String);
            const attendeeEmails = (meeting.attendeeEmails || []).map((value) => String(value).toLowerCase());

            if (attendeeIds.includes(idOf(currentUser))) return true;
            if (attendeeEmails.includes(emailOf(currentUser))) return true;

            // Also support attendee objects if stored in db.json.
            const attendees = meeting.attendees || [];

            if (Array.isArray(attendees) && attendees.some((attendee) => {
                if (typeof attendee !== "object") {
                    return (
                        String(attendee) === idOf(currentUser) ||
                        String(attendee).toLowerCase() === emailOf(currentUser)
                    );
                }

                return sameUser(attendee, currentUser);
            })) {
                return true;
            }

            const project = projectForMeeting(meeting);

            return !!project && members.some((member) =>
                isProjectMember(member, project) &&
                sameUser(findUserForMember(member), currentUser)
            );
        };

        const userCanAccessProject = (project) => {
            if (isAdmin()) return true;

            const isMember = members.some((member) =>
                isProjectMember(member, project) &&
                sameUser(findUserForMember(member), currentUser)
            );

            if (isMember) return true;

            return meetings.some((meeting) =>
                meetingVisibleToUser(meeting) &&
                projectForMeeting(meeting) &&
                projectId(projectForMeeting(meeting)) === projectId(project)
            );
        };

        const managerForProject = (project) => {
            if (!project) return null;

            const managerRoles = [
                "manager",
                "project manager",
                "team leader",
                "team lead",
                "department head",
                "admin",
                "administrator",
                "hr"
            ];

            const assignedManager = members
                .filter((member) => isProjectMember(member, project))
                .map(findUserForMember)
                .filter(Boolean)
                .find((user) => managerRoles.includes(roleOf(user)));

            if (assignedManager) return assignedManager;

            // Check common manager ID/email fields on the project.
            const managerId = String(
                project.managerId ?? project.projectManagerId ?? project.teamLeaderId ?? ""
            );

            const managerEmail = String(
                project.managerEmail ?? project.projectManagerEmail ?? project.teamLeaderEmail ?? ""
            ).toLowerCase();

            const directManager = users.find((user) =>
                (managerId && idOf(user) === managerId) ||
                (managerEmail && emailOf(user) === managerEmail)
            );

            if (directManager) return directManager;

            // If there is no project-specific assignment, use a manager account.
            return users.find((user) => managerRoles.includes(roleOf(user))) || null;
        };

        const getProjectCandidates = (project) => {
            if (!project) return [];

            const projectMembers = members.filter((member) => isProjectMember(member, project));

            const candidates = projectMembers.map((member) => {
                const user = findUserForMember(member);

                if (user) return user;

                if (member.email || member.userId != null) {
                    return {
                        id: member.userId ?? member.id,
                        email: member.email || "",
                        name: nameOf(member),
                        role: member.role || ""
                    };
                }

                return null;
            }).filter(Boolean);

            // Include the project manager if the manager has a user account
            // but is not listed in teamMembers.
            const manager = managerForProject(project);

            if (manager && !candidates.some((user) => sameUser(user, manager))) {
                candidates.push(manager);
            }

            // Avoid duplicate recipients.
            return candidates.filter((user, index, all) =>
                all.findIndex((other) => sameUser(other, user)) === index
            );
        };

        const canReviewRequest = (request) => {
            if (!isManager()) return false;

            if (isAdmin()) return true;

            return sameUser(
                { id: request.managerId, email: request.managerEmail },
                currentUser
            );
        };

        const requestBelongsToUser = (request) => (
            sameUser({ id: request.requesterId, email: request.requesterEmail }, currentUser) ||
            sameUser({ id: request.managerId, email: request.managerEmail }, currentUser) ||
            sameUser({ id: request.recipientId, email: request.recipientEmail }, currentUser)
        );

        return {
            isAdmin,
            isManager,
            findUserForMember,
            projectForMeeting,
            meetingVisibleToUser,
            userCanAccessProject,
            managerForProject,
            getProjectCandidates,
            canReviewRequest,
            requestBelongsToUser
        };
    }, [currentUser, projects, members, users, meetings]);

    const {
        isAdmin,
        isManager,
        projectForMeeting,
        meetingVisibleToUser,
        userCanAccessProject,
        managerForProject,
        getProjectCandidates,
        canReviewRequest,
        requestBelongsToUser
    } = helpers;

    // ==========================================
    // NOTIFICATIONS
    // ==========================================
    async function createNotification(recipient, title, message, type, relatedId) {
        if (!recipient || (!idOf(recipient) && !emailOf(recipient))) {
            throw new Error("Notification recipient must have a user ID or email.");
        }

        return apiPost(ENDPOINTS.notifications, {
            recipientId: idOf(recipient),
            recipientEmail: emailOf(recipient),
            title,
            message,
            type,
            relatedId: String(relatedId ?? ""),
            read: false,
            createdAt: new Date().toISOString()
        });
    }

    async function notifyRecipients(recipients, title, message, type, relatedId) {
        const uniqueRecipients = recipients.filter((recipient, index, all) =>
            all.findIndex((other) => sameUser(other, recipient)) === index
        );

        const results = await Promise.allSettled(
            uniqueRecipients.map((recipient) =>
                createNotification(recipient, title, message, type, relatedId)
            )
        );

        const failed = results.some((result) => result.status === "rejected");

        if (failed) {
            console.error("Some notifications could not be created.", results);
            showMessage("The meeting was saved, but some notifications could not be sent.", true);
        }

        // Lets the shared notification bell refresh.
        document.dispatchEvent(new CustomEvent("workSphereNotificationCreated"));

        return !failed;
    }

    // ==========================================
    // LOAD PAGE DATA
    // ==========================================
    const loadPage = useCallback(async function loadPage() {
        const user = getCurrentUser();
        setCurrentUser(user);

        if (!user) {
            showMessage("Please log in before opening Meetings.", true);
            return;
        }

        try {
            const [projectData, memberData, userData, meetingData, requestData] = await Promise.all([
                apiGet(ENDPOINTS.projects),
                apiGet(ENDPOINTS.members),
                apiGet(ENDPOINTS.users),
                apiGet(ENDPOINTS.meetings),
                apiGet(ENDPOINTS.requests)
            ]);

            setProjects(Array.isArray(projectData) ? projectData : []);
            setMembers(Array.isArray(memberData) ? memberData : []);
            setUsers(Array.isArray(userData) ? userData : []);
            setMeetings(Array.isArray(meetingData) ? meetingData : []);
            setRequests(Array.isArray(requestData) ? requestData : []);
            setDateView(null);
            setLoaded(true);
            setCalendarShown(true);
            setScheduleMessage(null);
            setRequestMessage(null);
        } catch (error) {
            console.error("Meetings loading error:", error);

            showMessage(
                "Could not load meeting data. Check that JSON Server is running and db.json contains projects, teamMembers, users, meetings, and meetingRequests.",
                true
            );
        }
    }, [showMessage]);

    useEffect(() => {
        loadPage();
    }, [loadPage]);

    // Escape closes any open modal.
    useEffect(() => {
        function onKeyDown(event) {
            if (event.key === "Escape") {
                setScheduleOpen(false);
                setRequestOpen(false);
            }
        }
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, []);

    // ==========================================
    // DERIVED DATA
    // ==========================================
    const permitted = loaded ? projects.filter(userCanAccessProject) : [];
    const permittedValue = (value) => (permitted.some((project) => projectId(project) === value) ? value : "");

    const scheduleProject = projects.find((project) => projectId(project) === schedule.project) || null;
    const attendeeCandidates = loaded ? getProjectCandidates(scheduleProject) : [];
    const requestProject = projects.find((project) => projectId(project) === requestForm.project) || null;
    const requestManager = loaded && requestProject ? managerForProject(requestProject) : null;
    const requestManagerValue = requestManager ? idOf(requestManager) || emailOf(requestManager) : "";

    const visibleMeetings = meetings.filter(meetingVisibleToUser);
    const relevantRequests = requests.filter((request) => isAdmin() || requestBelongsToUser(request));

    const listedMeetings = meetings
        .filter((meeting) => {
            if (!meetingVisibleToUser(meeting)) return false;

            const project = projectForMeeting(meeting);
            const meetingProjectId = project ? projectId(project) : String(meeting.projectId ?? "");

            if (projectFilter && meetingProjectId !== projectFilter) {
                return false;
            }

            const status = effectiveMeetingStatus(meeting);

            if (statusFilter && status !== statusFilter) {
                return false;
            }

            return true;
        })
        .sort((a, b) => {
            const dateA = meetingDateTime(a)?.getTime() || 0;
            const dateB = meetingDateTime(b)?.getTime() || 0;
            return dateA - dateB;
        });

    // ==========================================
    // HANDLERS
    // ==========================================
    function openScheduleModal() {
        if (!isManager()) {
            showMessage("Only managers and administrators can schedule meetings.", true);
            return;
        }

        setSchedule(EMPTY_SCHEDULE);
        setScheduleMessage(null);
        setScheduleOpen(true);
    }

    function openRequestModal() {
        setRequestForm(EMPTY_REQUEST);
        setRequestMessage(null);
        setRequestOpen(true);
    }

    function changeProjectFilter(value) {
        setProjectFilter(value);
        setDateView(null);
    }

    function changeStatusFilter(value) {
        setStatusFilter(value);
        setDateView(null);
    }

    function shiftMonth(delta) {
        setCalendarDate((date) => {
            const next = new Date(date);
            next.setMonth(next.getMonth() + delta);
            return next;
        });
        setCalendarShown(true);
    }

    async function handleSchedule(event) {
        event.preventDefault();

        if (!isManager()) {
            setScheduleMessage({ text: "Only managers and administrators can schedule meetings.", error: true });
            return;
        }

        const project = scheduleProject;

        if (!project) {
            setScheduleMessage({ text: "Please select a project.", error: true });
            return;
        }

        const recipients = getProjectCandidates(project).filter((user) =>
            schedule.attendees.includes(emailOf(user) || idOf(user))
        );

        if (!recipients.length) {
            setScheduleMessage({ text: "Please select at least one attendee.", error: true });
            return;
        }

        const title = schedule.title.trim();
        const { date, time } = schedule;

        if (!title || !date || !time) {
            setScheduleMessage({ text: "Please fill in the meeting title, date, and time.", error: true });
            return;
        }

        const scheduledDate = new Date(`${date}T${time}`);

        if (Number.isNaN(scheduledDate.getTime()) || scheduledDate <= new Date()) {
            setScheduleMessage({ text: "Please select a future date and time.", error: true });
            return;
        }

        const meeting = {
            title,
            projectId: projectId(project),
            projectName: projectName(project),
            date,
            time,
            duration: Number(schedule.duration || 30),
            agenda: schedule.agenda.trim(),
            link: schedule.link.trim(),
            organizerId: idOf(currentUser),
            organizerEmail: emailOf(currentUser),
            organizerName: nameOf(currentUser),
            attendeeIds: recipients.map(idOf).filter(Boolean),
            attendeeEmails: recipients.map(emailOf).filter(Boolean),
            status: "scheduled",
            createdAt: new Date().toISOString()
        };

        setScheduleBusy(true);

        try {
            const savedMeeting = await apiPost(ENDPOINTS.meetings, meeting);

            await notifyRecipients(
                recipients,
                `Meeting invitation: ${title}`,
                `${nameOf(currentUser)} invited you to "${title}" on ${date} at ${time}.`,
                "meeting_invitation",
                savedMeeting.id
            );

            setScheduleOpen(false);
            setSchedule(EMPTY_SCHEDULE);

            showMessage("Meeting scheduled successfully.");
            await loadPage();
        } catch (error) {
            console.error("Schedule meeting error:", error);

            setScheduleMessage({
                text: "Could not schedule the meeting. Check JSON Server and try again.",
                error: true
            });
        } finally {
            setScheduleBusy(false);
        }
    }

    async function handleRequest(event) {
        event.preventDefault();

        const project = requestProject;
        const manager = users.find((user) =>
            idOf(user) === requestManagerValue || emailOf(user) === requestManagerValue
        );

        if (!project) {
            setRequestMessage({ text: "Please select a project.", error: true });
            return;
        }

        if (!manager) {
            setRequestMessage({ text: "No manager was found for this project.", error: true });
            return;
        }

        const title = requestForm.title.trim();
        const agenda = requestForm.agenda.trim();

        if (!title || !agenda) {
            setRequestMessage({ text: "Please enter the meeting subject and details.", error: true });
            return;
        }

        const request = {
            title,
            agenda,
            projectId: projectId(project),
            projectName: projectName(project),
            requesterId: idOf(currentUser),
            requesterEmail: emailOf(currentUser),
            requesterName: nameOf(currentUser),
            managerId: idOf(manager),
            managerEmail: emailOf(manager),
            preferredDate: requestForm.date,
            preferredTime: requestForm.time,
            status: "pending",
            createdAt: new Date().toISOString()
        };

        setRequestBusy(true);

        try {
            const savedRequest = await apiPost(ENDPOINTS.requests, request);

            await createNotification(
                manager,
                `Meeting request from ${nameOf(currentUser)}`,
                `${nameOf(currentUser)} requested a meeting about "${title}".`,
                "meeting_request",
                savedRequest.id
            );

            document.dispatchEvent(new CustomEvent("workSphereNotificationCreated"));

            setRequestOpen(false);
            setRequestForm(EMPTY_REQUEST);

            showMessage("Meeting request sent to your manager.");
            await loadPage();
        } catch (error) {
            console.error("Request meeting error:", error);

            setRequestMessage({
                text: "Could not send the request. Check JSON Server and try again.",
                error: true
            });
        } finally {
            setRequestBusy(false);
        }
    }

    async function reviewRequest(requestId, decision) {
        const request = requests.find((item) => String(item.id) === String(requestId));

        if (!request || !canReviewRequest(request)) {
            showMessage("You are not authorized to review this request.", true);
            return;
        }

        if (!["approved", "rejected"].includes(decision)) return;

        setReviewingId(String(requestId));

        try {
            await apiPatch(`${ENDPOINTS.requests}/${encodeURIComponent(request.id)}`, {
                status: decision,
                reviewedById: idOf(currentUser),
                reviewedAt: new Date().toISOString()
            });

            const requester = users.find((user) =>
                sameUser({ id: request.requesterId, email: request.requesterEmail }, user)
            );

            if (requester) {
                await createNotification(
                    requester,
                    `Meeting request ${decision}`,
                    `Your meeting request "${request.title}" was ${decision}.`,
                    "meeting_request_update",
                    request.id
                );

                document.dispatchEvent(new CustomEvent("workSphereNotificationCreated"));
            }

            showMessage(`Meeting request ${decision}.`);
            setReviewingId(null);
            await loadPage();
        } catch (error) {
            console.error("Review request error:", error);

            showMessage("Could not update the meeting request. Please try again.", true);
            setReviewingId(null);
        }
    }

    // ==========================================
    // RENDER HELPERS
    // ==========================================
    function renderMeetingList() {
        if (!loaded) {
            return <div className="empty-state">Loading meetings...</div>;
        }

        if (dateView) {
            const dateMeetings = meetings.filter((meeting) =>
                meetingVisibleToUser(meeting) && meeting.date === dateView
            );

            if (!dateMeetings.length) {
                return (
                    <div className="empty-state">
                        <p>No meetings scheduled for {dateView}.</p>
                    </div>
                );
            }

            return dateMeetings.map((meeting) => (
                <article className="meeting-card" key={meeting.id}>
                    <div className="meeting-icon">
                        <i className="fa-regular fa-calendar-check"></i>
                    </div>
                    <div className="meeting-info">
                        <h3>{meeting.title || "Meeting"}</h3>
                        <p>{meeting.date} {meeting.time || ""}</p>
                        <p>{meeting.agenda || ""}</p>
                    </div>
                </article>
            ));
        }

        if (!listedMeetings.length) {
            return (
                <div className="empty-state">
                    <i className="fa-regular fa-calendar"></i>
                    <p>No meetings found.</p>
                </div>
            );
        }

        return listedMeetings.map((meeting) => {
            const project = projectForMeeting(meeting);
            const status = effectiveMeetingStatus(meeting);
            const date = meeting.date || "Date not set";
            const time = meeting.time || "";
            const duration = Number(meeting.duration || 30);

            return (
                <article className="meeting-card" key={meeting.id}>
                    <div className="meeting-icon">
                        <i className="fa-regular fa-calendar-check"></i>
                    </div>

                    <div className="meeting-info">
                        <h3>{meeting.title || "Meeting"}</h3>

                        <p>
                            {project ? projectName(project) : meeting.projectName || "Project"}
                        </p>

                        <p>
                            <i className="fa-regular fa-clock"></i>
                            {" "}{date}{" "}{time}{" "}· {duration} minutes
                        </p>

                        <p>{meeting.agenda || ""}</p>

                        {meeting.link ? (
                            <p>
                                <a href={meeting.link} target="_blank" rel="noopener noreferrer">
                                    Join Meeting</a>
                            </p>
                        ) : null}

                        <span className={`meeting-status ${status}`}>
                            {status}
                        </span>
                    </div>
                </article>
            );
        });
    }

    function renderCalendarDays() {
        if (!calendarShown) return null;

        const year = calendarDate.getFullYear();
        const month = calendarDate.getMonth();
        const firstDay = new Date(year, month, 1).getDay();
        const numberOfDays = new Date(year, month + 1, 0).getDate();
        const today = new Date();

        const eventDates = new Set(
            meetings.filter(meetingVisibleToUser).map((meeting) => meeting.date).filter(Boolean)
        );

        const cells = [];

        for (let i = 0; i < firstDay; i++) {
            cells.push(<span className="calendar-empty" key={`empty-${i}`}></span>);
        }

        for (let day = 1; day <= numberOfDays; day++) {
            const date = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

            const isToday =
                day === today.getDate() &&
                month === today.getMonth() &&
                year === today.getFullYear();

            const hasMeeting = eventDates.has(date);

            cells.push(
                <button
                    type="button"
                    key={date}
                    className={`calendar-day ${isToday ? "today" : ""} ${hasMeeting ? "has-meeting" : ""}`}
                    data-date={date}
                    aria-label={date}
                    onClick={() => setDateView(date)}
                >
                    {day}
                </button>
            );
        }

        return cells;
    }

    function renderRequests() {
        if (!loaded) {
            return <div className="empty-state">Loading meeting requests...</div>;
        }

        if (!relevantRequests.length) {
            return (
                <div className="empty-state">
                    <i className="fa-regular fa-comments"></i>
                    <p>No meeting requests to display.</p>
                </div>
            );
        }

        return relevantRequests.map((request) => {
            const status = String(request.status || "pending").toLowerCase();
            const canReview = canReviewRequest(request) && status === "pending";

            return (
                <article className="request-card" key={request.id}>
                    <h3>{request.title || "Meeting Request"}</h3>

                    <p>
                        <strong>From:</strong>
                        {" "}{request.requesterName || request.requesterEmail || "Employee"}
                    </p>

                    <p>
                        <strong>Project:</strong>
                        {" "}{request.projectName || request.project || "Project"}
                    </p>

                    <p>{request.agenda || request.reason || ""}</p>

                    {request.preferredDate
                        ? <p><strong>Preferred date:</strong> {request.preferredDate}</p>
                        : null}

                    {request.preferredTime
                        ? <p><strong>Preferred time:</strong> {request.preferredTime}</p>
                        : null}

                    <p>
                        <strong>Status:</strong>
                        {" "}
                        <span className={`meeting-status ${status}`}>
                            {status}
                        </span>
                    </p>

                    {canReview ? (
                        <div className="request-actions">
                            <button
                                type="button"
                                className="btn btn-primary"
                                data-review={request.id}
                                data-decision="approved"
                                disabled={reviewingId === String(request.id)}
                                onClick={() => reviewRequest(request.id, "approved")}
                            >
                                Approve
                            </button>

                            <button
                                type="button"
                                className="btn btn-secondary"
                                data-review={request.id}
                                data-decision="rejected"
                                disabled={reviewingId === String(request.id)}
                                onClick={() => reviewRequest(request.id, "rejected")}
                            >
                                Reject
                            </button>
                        </div>
                    ) : null}
                </article>
            );
        });
    }

    const stats = loaded
        ? {
            total: visibleMeetings.length,
            upcoming: visibleMeetings.filter((meeting) => effectiveMeetingStatus(meeting) === "upcoming").length,
            completed: visibleMeetings.filter((meeting) => effectiveMeetingStatus(meeting) === "completed").length,
            pending: relevantRequests.filter(
                (request) => String(request.status || "pending").toLowerCase() === "pending"
            ).length
        }
        : { total: 0, upcoming: 0, completed: 0, pending: 0 };

    const noUser = !currentUser;

    function scheduleField(name, value) {
        setSchedule((current) => ({ ...current, [name]: value }));
    }

    function requestField(name, value) {
        setRequestForm((current) => ({ ...current, [name]: value }));
    }

    return (
        <Layout activePage="meetings">
            <div className="container">
                <main className="main-content">
                    <div className="page-content">
                        <section className="meetings-page">
                            {/* PAGE HEADING */}
                            <header className="page-heading">
                                <div>
                                    <h1>Meetings</h1>
                                    <p>Schedule meetings and manage meeting requests.</p>
                                </div>

                                <div className="heading-actions">
                                    <button
                                        type="button"
                                        id="requestMeetingBtn"
                                        className="btn btn-secondary"
                                        hidden={noUser}
                                        onClick={openRequestModal}
                                    >
                                        <i className="fa-regular fa-message"></i>
                                        Request Meeting
                                    </button>

                                    <button
                                        type="button"
                                        id="scheduleMeetingBtn"
                                        className="btn btn-primary"
                                        hidden={noUser || !isManager()}
                                        onClick={openScheduleModal}
                                    >
                                        <i className="fa-regular fa-calendar-plus"></i>
                                        Schedule Meeting
                                    </button>
                                </div>
                            </header>

                            <div
                                id="meetingMessage"
                                className={`page-message${pageMessage && pageMessage.error ? " error" : ""}`}
                                role="status"
                                aria-live="polite"
                                hidden={!pageMessage}
                            >
                                {pageMessage ? pageMessage.text : ""}
                            </div>

                            {/* STATISTICS */}
                            <section className="stats-grid">
                                <article className="stat-card">
                                    <span>Total Meetings</span>
                                    <strong id="totalMeetings">{stats.total}</strong>
                                </article>

                                <article className="stat-card">
                                    <span>Upcoming Meetings</span>
                                    <strong id="upcomingMeetings">{stats.upcoming}</strong>
                                </article>

                                <article className="stat-card">
                                    <span>Completed Meetings</span>
                                    <strong id="completedMeetings">{stats.completed}</strong>
                                </article>

                                <article className="stat-card">
                                    <span>Pending Requests</span>
                                    <strong id="pendingRequests">{stats.pending}</strong>
                                </article>
                            </section>

                            {/* MAIN CONTENT */}
                            <div className="content-grid">
                                {/* MEETING LIST */}
                                <section className="panel">
                                    <div className="panel-heading">
                                        <h2>Meeting Schedule</h2>
                                    </div>

                                    <div className="meeting-filters">
                                        <select
                                            id="projectFilter"
                                            aria-label="Filter by project"
                                            value={permittedValue(projectFilter)}
                                            onChange={(event) => changeProjectFilter(event.target.value)}
                                        >
                                            <option value="">All Projects</option>
                                            {permitted.map((project) => (
                                                <option key={projectId(project)} value={projectId(project)}>
                                                    {projectName(project)}
                                                </option>
                                            ))}
                                        </select>

                                        <select
                                            id="statusFilter"
                                            aria-label="Filter by meeting status"
                                            value={statusFilter}
                                            onChange={(event) => changeStatusFilter(event.target.value)}
                                        >
                                            <option value="">All Statuses</option>
                                            <option value="upcoming">Upcoming</option>
                                            <option value="completed">Completed</option>
                                            <option value="cancelled">Cancelled</option>
                                        </select>
                                    </div>

                                    <div id="meetingList" className="meeting-list">
                                        {renderMeetingList()}
                                    </div>
                                </section>

                                {/* RIGHT COLUMN */}
                                <aside className="right-column">
                                    {/* CALENDAR */}
                                    <section className="panel">
                                        <h2>Meeting Calendar</h2>

                                        <div className="calendar-navigation">
                                            <button type="button" id="previousMonth" aria-label="Previous month" onClick={() => shiftMonth(-1)}>
                                                <i className="fa-solid fa-chevron-left"></i>
                                            </button>

                                            <strong id="calendarMonth">
                                                {calendarShown
                                                    ? calendarDate.toLocaleDateString(undefined, { month: "long", year: "numeric" })
                                                    : ""}
                                            </strong>

                                            <button type="button" id="nextMonth" aria-label="Next month" onClick={() => shiftMonth(1)}>
                                                <i className="fa-solid fa-chevron-right"></i>
                                            </button>
                                        </div>

                                        <div className="calendar-weekdays">
                                            <span>Su</span>
                                            <span>Mo</span>
                                            <span>Tu</span>
                                            <span>We</span>
                                            <span>Th</span>
                                            <span>Fr</span>
                                            <span>Sa</span>
                                        </div>

                                        <div id="calendarDays" className="calendar-days">
                                            {renderCalendarDays()}
                                        </div>

                                        <p className="calendar-help">
                                            Dots indicate scheduled meetings. Select a date
                                            to view its meetings.
                                        </p>
                                    </section>
                                </aside>
                            </div>

                            {/* MEETING REQUESTS */}
                            <section className="panel requests-panel" id="requestsPanel">
                                <div className="panel-heading">
                                    <div>
                                        <h2>Meeting Requests</h2>
                                        <p className="muted">
                                            Review requests or check the status of your requests.
                                        </p>
                                    </div>
                                </div>

                                <div id="meetingRequestsList">
                                    {renderRequests()}
                                </div>
                            </section>
                        </section>
                    </div>
                </main>
            </div>

            {/* SCHEDULE MEETING MODAL */}
            <div className="modal" id="scheduleModal" hidden={!scheduleOpen} aria-hidden={scheduleOpen ? "false" : "true"}>
                <div className="modal-backdrop" onClick={() => setScheduleOpen(false)}></div>

                <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="scheduleModalTitle">
                    <button type="button" className="modal-close" data-close-modal="scheduleModal" aria-label="Close" onClick={() => setScheduleOpen(false)}>
                        <i className="fa-solid fa-xmark"></i>
                    </button>

                    <h2 id="scheduleModalTitle">Schedule Meeting</h2>
                    <p className="muted">Enter the meeting details below.</p>

                    <form id="scheduleForm" onSubmit={handleSchedule}>
                        <label className="field-label" htmlFor="meetingTitle">
                            Meeting Title
                        </label>
                        <input
                            type="text"
                            id="meetingTitle"
                            required
                            placeholder="Enter meeting title"
                            value={schedule.title}
                            onChange={(event) => scheduleField("title", event.target.value)}
                        />

                        <label className="field-label" htmlFor="meetingProject">
                            Project
                        </label>
                        <select
                            id="meetingProject"
                            required
                            value={permittedValue(schedule.project)}
                            onChange={(event) => {
                                setSchedule((current) => ({
                                    ...current,
                                    project: event.target.value,
                                    attendees: []
                                }));
                            }}
                        >
                            <option value="">Choose a project</option>
                            {permitted.map((project) => (
                                <option key={projectId(project)} value={projectId(project)}>
                                    {projectName(project)}
                                </option>
                            ))}
                        </select>

                        <label className="field-label" htmlFor="meetingAttendees">
                            Attendees
                        </label>
                        <select
                            id="meetingAttendees"
                            multiple
                            required
                            size={4}
                            aria-describedby="attendeeHelp"
                            value={schedule.attendees}
                            onChange={(event) =>
                                scheduleField(
                                    "attendees",
                                    Array.from(event.target.selectedOptions).map((option) => option.value)
                                )
                            }
                        >
                            {attendeeCandidates.map((user) => {
                                const value = emailOf(user) || idOf(user);

                                return (
                                    <option key={value} value={value}>
                                        {`${nameOf(user)}${user.email ? ` (${user.email})` : ""}`}
                                    </option>
                                );
                            })}
                        </select>

                        <small id="attendeeHelp">
                            Hold Ctrl (Windows) or Command (Mac) to select multiple attendees.
                        </small>

                        <div className="form-row">
                            <div>
                                <label className="field-label" htmlFor="meetingDate">
                                    Date
                                </label>
                                <input
                                    type="date"
                                    id="meetingDate"
                                    required
                                    value={schedule.date}
                                    onChange={(event) => scheduleField("date", event.target.value)}
                                />
                            </div>

                            <div>
                                <label className="field-label" htmlFor="meetingTime">
                                    Time
                                </label>
                                <input
                                    type="time"
                                    id="meetingTime"
                                    required
                                    value={schedule.time}
                                    onChange={(event) => scheduleField("time", event.target.value)}
                                />
                            </div>
                        </div>

                        <label className="field-label" htmlFor="meetingDuration">
                            Duration
                        </label>
                        <select
                            id="meetingDuration"
                            value={schedule.duration}
                            onChange={(event) => scheduleField("duration", event.target.value)}
                        >
                            <option value="15">15 minutes</option>
                            <option value="30">30 minutes</option>
                            <option value="45">45 minutes</option>
                            <option value="60">1 hour</option>
                            <option value="90">1.5 hours</option>
                            <option value="120">2 hours</option>
                        </select>

                        <label className="field-label" htmlFor="meetingAgenda">
                            Agenda
                        </label>
                        <textarea
                            id="meetingAgenda"
                            rows="3"
                            placeholder="Meeting agenda"
                            value={schedule.agenda}
                            onChange={(event) => scheduleField("agenda", event.target.value)}
                        ></textarea>

                        <label className="field-label" htmlFor="meetingLink">
                            Meeting Link (optional)
                        </label>
                        <input
                            type="url"
                            id="meetingLink"
                            placeholder="https://..."
                            value={schedule.link}
                            onChange={(event) => scheduleField("link", event.target.value)}
                        />

                        <p
                            id="scheduleFormMessage"
                            className={`form-message${scheduleMessage && scheduleMessage.error ? " error" : ""}`}
                            role="alert"
                            hidden={!scheduleMessage}
                        >
                            {scheduleMessage ? scheduleMessage.text : ""}
                        </p>

                        <div className="modal-actions">
                            <button type="button" className="btn btn-secondary" data-close-modal="scheduleModal" onClick={() => setScheduleOpen(false)}>
                                Cancel
                            </button>

                            <button type="submit" className="btn btn-primary" disabled={scheduleBusy}>
                                <i className="fa-regular fa-calendar-check"></i>
                                Schedule Meeting
                            </button>
                        </div>
                    </form>
                </div>
            </div>

            {/* REQUEST MEETING MODAL */}
            <div className="modal" id="requestModal" hidden={!requestOpen} aria-hidden={requestOpen ? "false" : "true"}>
                <div className="modal-backdrop" onClick={() => setRequestOpen(false)}></div>

                <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="requestModalTitle">
                    <button type="button" className="modal-close" data-close-modal="requestModal" aria-label="Close" onClick={() => setRequestOpen(false)}>
                        <i className="fa-solid fa-xmark"></i>
                    </button>

                    <h2 id="requestModalTitle">Request a Meeting</h2>
                    <p className="muted">Send a meeting request to your project manager.</p>

                    <form id="requestForm" onSubmit={handleRequest}>
                        <label className="field-label" htmlFor="requestProject">
                            Project
                        </label>
                        <select
                            id="requestProject"
                            required
                            value={permittedValue(requestForm.project)}
                            onChange={(event) => requestField("project", event.target.value)}
                        >
                            <option value="">Choose a project</option>
                            {permitted.map((project) => (
                                <option key={projectId(project)} value={projectId(project)}>
                                    {projectName(project)}
                                </option>
                            ))}
                        </select>

                        <label className="field-label" htmlFor="requestManager">
                            Manager
                        </label>
                        <select id="requestManager" required value={requestManagerValue} onChange={() => {}}>
                            {!requestProject ? (
                                <option value="">Select a project first</option>
                            ) : !requestManager ? (
                                <option value="">No manager found for this project</option>
                            ) : (
                                <option value={requestManagerValue}>{nameOf(requestManager)}</option>
                            )}
                        </select>

                        <label className="field-label" htmlFor="requestTitle">
                            Meeting Subject
                        </label>
                        <input
                            type="text"
                            id="requestTitle"
                            required
                            placeholder="Enter meeting subject"
                            value={requestForm.title}
                            onChange={(event) => requestField("title", event.target.value)}
                        />

                        <label className="field-label" htmlFor="requestAgenda">
                            Reason for Meeting
                        </label>
                        <textarea
                            id="requestAgenda"
                            rows="4"
                            required
                            placeholder="Explain why you need the meeting"
                            value={requestForm.agenda}
                            onChange={(event) => requestField("agenda", event.target.value)}
                        ></textarea>

                        <div className="form-row">
                            <div>
                                <label className="field-label" htmlFor="requestDate">
                                    Preferred Date
                                </label>
                                <input
                                    type="date"
                                    id="requestDate"
                                    value={requestForm.date}
                                    onChange={(event) => requestField("date", event.target.value)}
                                />
                            </div>

                            <div>
                                <label className="field-label" htmlFor="requestTime">
                                    Preferred Time
                                </label>
                                <input
                                    type="time"
                                    id="requestTime"
                                    value={requestForm.time}
                                    onChange={(event) => requestField("time", event.target.value)}
                                />
                            </div>
                        </div>

                        <p
                            id="requestFormMessage"
                            className={`form-message${requestMessage && requestMessage.error ? " error" : ""}`}
                            role="alert"
                            hidden={!requestMessage}
                        >
                            {requestMessage ? requestMessage.text : ""}
                        </p>

                        <div className="modal-actions">
                            <button type="button" className="btn btn-secondary" data-close-modal="requestModal" onClick={() => setRequestOpen(false)}>
                                Cancel
                            </button>

                            <button type="submit" className="btn btn-primary" disabled={requestBusy}>
                                <i className="fa-regular fa-paper-plane"></i>
                                Send Request
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </Layout>
    );
}
