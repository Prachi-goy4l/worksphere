import { useState, useEffect, useMemo } from "react";
import { NAVIGATE_EVENT, navigate, readLocation } from "./utils/router";
import PMS from "./utils/pms";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Dashboard from "./pages/Dashboard";
import Projects from "./pages/Projects";
import ProjectDashboard from "./pages/ProjectDashboard";
import Tasks from "./pages/Tasks";
import Team from "./pages/Team";
import Meetings from "./pages/Meetings";
import Notes from "./pages/Notes";
import Profile from "./pages/Profile";

import styleCss from "./styles/style.css?inline";
import loginCss from "./styles/loginc.css?inline";
import signupCss from "./styles/signup.css?inline";
import dashboardCss from "./styles/dashboard.css?inline";
import projectsCss from "./styles/projects.css?inline";
import workspaceCss from "./styles/workspace.css?inline";
import taskCss from "./styles/task.css?inline";
import teamCss from "./styles/team.css?inline";
import meetingsCss from "./styles/meetings.css?inline";
import notesCss from "./styles/notes.css?inline";
import profileCss from "./styles/profile.css?inline";
import layoutCss from "./styles/layout.css?inline";

// path -> page component, the stylesheets that page used (order matters for
// the cascade) and whether a signed-in user is required.
const ROUTES = {
    "/": { Component: Landing, styles: [styleCss] },
    "/login": { Component: Login, styles: [loginCss] },
    "/signup": { Component: Signup, styles: [signupCss] },
    "/dashboard": { Component: Dashboard, styles: [dashboardCss, layoutCss], protectedRoute: true },
    "/projects": { Component: Projects, styles: [projectsCss, styleCss, layoutCss], protectedRoute: true },
    "/project-dashboard": { Component: ProjectDashboard, styles: [workspaceCss, layoutCss], protectedRoute: true },
    "/tasks": { Component: Tasks, styles: [taskCss, layoutCss], protectedRoute: true },
    "/team": { Component: Team, styles: [teamCss, layoutCss], protectedRoute: true },
    "/meetings": { Component: Meetings, styles: [layoutCss, meetingsCss] },
    "/notes": { Component: Notes, styles: [notesCss, layoutCss] },
    "/profile": { Component: Profile, styles: [layoutCss, profileCss], protectedRoute: true }
};

export default function App() {
    const [location, setLocation] = useState(readLocation);

    // Keep `location` in sync with back/forward buttons and navigate() calls.
    useEffect(() => {
        function sync() {
            setLocation(readLocation());
        }
        window.addEventListener("popstate", sync);
        window.addEventListener(NAVIGATE_EVENT, sync);
        return () => {
            window.removeEventListener("popstate", sync);
            window.removeEventListener(NAVIGATE_EVENT, sync);
        };
    }, []);

    // Start every navigation at the top of the page.
    useEffect(() => {
        window.scrollTo(0, 0);
    }, [location.pathname, location.search]);

    const route = useMemo(() => {
        const path = location.pathname.length > 1
            ? location.pathname.replace(/\/+$/, "")
            : location.pathname;
        return ROUTES[path] || null;
    }, [location.pathname]);

    const signedIn = useMemo(() => {
        const user = PMS.getUser();
        return Boolean(user && user.id);
        // Re-check on every navigation (login / sign out change it).
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [location.pathname, location.search]);

    const redirectTo = !route ? "/" : (route.protectedRoute && !signedIn ? "/login" : null);

    useEffect(() => {
        if (redirectTo) {
            navigate(redirectTo, { replace: true });
        }
    }, [redirectTo]);

    if (!route || redirectTo) {
        return null;
    }

    const { Component, styles } = route;
    const key = location.pathname + location.search;

    // Page stylesheets are plain <style> elements rendered right before the
    // page, so they exist from the first paint and vanish with the page.
    return (
        <>
            {styles.map((css, index) => (
                <style key={key + index} data-page-css="true">{css}</style>
            ))}
            <Component key={key} />
        </>
    );
}
