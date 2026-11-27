import { useState, useEffect } from "react";
import { Link } from "../utils/router";
import Layout from "../components/Layout";
import PMS from "../utils/pms";

export default function Dashboard() {
    useEffect(() => {
        document.title = "Overall Dashboard - Project Management System";
    }, []);

    const [user] = useState(() => PMS.getSignedInUser());
    const [data, setData] = useState(null);

    useEffect(() => {
        if (!user) {
            return undefined;
        }

        let cancelled = false;

        (async function load() {
            try {
                const refreshedUser = await PMS.refreshCurrentUser();
                const currentUser = refreshedUser ? { ...user, ...refreshedUser } : user;

                const [allProjects, allTasks, allMembers] = await Promise.all([
                    PMS.fetchCollection("projects"),
                    PMS.fetchCollection("tasks"),
                    PMS.fetchCollection("teamMembers")
                ]);
                const projects = PMS.accessibleProjects(allProjects, currentUser);
                const projectIds = new Set(projects.map((project) => String(project.id)));
                const tasks = allTasks.filter((task) => projectIds.has(String(task.projectId)));
                const members = allMembers.filter((member) =>
                    Array.isArray(member.projectIds) &&
                    member.projectIds.some((id) => projectIds.has(String(id)))
                );
                const completed = tasks.filter((task) => task.status === "Completed").length;
                const todo = tasks.filter((task) => task.status === "To Do" || task.status === "Pending").length;
                const inProgress = tasks.filter((task) => task.status === "In Progress").length;

                if (cancelled) return;

                setData({
                    user: currentUser,
                    projects,
                    totalTasks: tasks.length,
                    completed,
                    totalMembers: new Set(members.map((member) => String(member.id))).size,
                    todo,
                    inProgress
                });
            } catch (error) {
                console.error("Dashboard error:", error);
                window.alert("Unable to load dashboard data. Please make sure JSON Server is running.");
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [user]);

    if (!user) {
        return null;
    }

    const loaded = data !== null;
    const manager = loaded ? PMS.isManager(data.user) : null;
    const latestProjects = loaded ? [...data.projects].slice(-5).reverse() : [];

    return (
        <Layout activePage="dashboard">
            {/* MAIN CONTENT */}
            <main className="main-content">
                <section className="dashboard-content">
                    {/* Dashboard Heading */}
                    <div className="dashboard-heading">
                        <div className="dashboard-box">
                            <span className="dashboard-eyebrow">WORKSPACE OVERVIEW</span>
                            <h1>{loaded ? (manager ? "Overall Dashboard" : "My Dashboard") : "Overall Dashboard"}</h1>
                            <p>
                                {loaded
                                    ? (manager
                                        ? "Overview across all projects."
                                        : "Overview across projects assigned to you.")
                                    : "Welcome to your Project Management System"}
                            </p>
                        </div>
                        <div className="user-info">
                            <i className="fa-solid fa-circle-user"></i>
                            <span id="userName">{loaded ? (data.user.name || "User") : "Admin"}</span>
                        </div>
                    </div>

                    {/* STATISTICS */}
                    <div className="stats-container">
                        <div className="stat-card">
                            <div className="stat-icon">
                                <i className="fa-solid fa-folder-open"></i>
                            </div>
                            <div className="stat-details">
                                <h3 id="totalProjects">{loaded ? data.projects.length : 0}</h3>
                                <p>Total Projects</p>
                            </div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-icon">
                                <i className="fa-solid fa-list-check"></i>
                            </div>
                            <div className="stat-details">
                                <h3 id="totalTasks">{loaded ? data.totalTasks : 0}</h3>
                                <p>Total Tasks</p>
                            </div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-icon">
                                <i className="fa-solid fa-circle-check"></i>
                            </div>
                            <div className="stat-details">
                                <h3 id="completedTasks">{loaded ? data.completed : 0}</h3>
                                <p>Completed Tasks</p>
                            </div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-icon">
                                <i className="fa-solid fa-users"></i>
                            </div>
                            <div className="stat-details">
                                <h3 id="totalMembers">{loaded ? data.totalMembers : 0}</h3>
                                <p>Team Members</p>
                            </div>
                        </div>
                    </div>

                    {/* DASHBOARD GRID */}
                    <div className="dashboard-grid">
                        {/* Recent Projects */}
                        <div className="dashboard-card">
                            <div className="card-header">
                                <h2>
                                    <i className="fa-solid fa-folder"></i>
                                    Recent Projects
                                </h2>
                                <Link to="/projects">
                                    View All
                                </Link>
                            </div>
                            <div className="project-list" id="recentProjects">
                                {!loaded ? (
                                    <div className="empty-message">
                                        No projects available.
                                    </div>
                                ) : latestProjects.length === 0 ? (
                                    <p className="empty-message">No assigned projects available.</p>
                                ) : (
                                    latestProjects.map((project) => (
                                        <Link
                                            key={project.id}
                                            className="project-item"
                                            to={PMS.urlForPage("project-dashboard.html", project.id)}
                                        >
                                            <span className="project-name">{project.projectName || "Untitled project"}</span>
                                            <span className="project-status">{project.status || "Not Started"}</span>
                                        </Link>
                                    ))
                                )}
                            </div>
                        </div>

                        {/* Task Overview */}
                        <div className="dashboard-card">
                            <div className="card-header">
                                <h2>
                                    <i className="fa-solid fa-list-check"></i>
                                    Task Overview
                                </h2>
                            </div>
                            <div className="task-overview">
                                <div className="task-item">
                                    <span>To Do</span>
                                    <strong id="todoTasks">{loaded ? data.todo : 0}</strong>
                                </div>
                                <div className="task-item">
                                    <span>In Progress</span>
                                    <strong id="progressTasks">{loaded ? data.inProgress : 0}</strong>
                                </div>
                                <div className="task-item">
                                    <span>Completed</span>
                                    <strong id="doneTasks">{loaded ? data.completed : 0}</strong>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
            </main>

            {/* FOOTER */}
            <footer className="footer">
                © 2026 Project Management System
            </footer>
        </Layout>
    );
}
