import { useState, useEffect } from "react";
import { Link, navigate } from "../utils/router";
import Layout from "../components/Layout";
import PMS from "../utils/pms";

export default function Profile() {
    useEffect(() => {
        document.title = "My Profile - WorkSphere";
    }, []);

    const [user] = useState(() => PMS.getSignedInUser());

    if (!user) {
        return null;
    }

    const displayName = user.name || "User";
    const email = user.email || "No email address on file";

    function handleSignOut() {
        PMS.signOut();
        navigate("/login");
    }

    return (
        <Layout activePage="profile">
            <main className="profile-page">
                <header className="profile-page-heading">
                    <span className="profile-eyebrow">ACCOUNT</span>
                    <h1 id="profile-title">My Profile</h1>
                    <p>View your WorkSphere account information and workspace shortcuts.</p>
                </header>

                <article className="profile-card" aria-labelledby="profile-title">
                    <section className="profile-identity" aria-label="Account identity">
                        <span className="profile-avatar" id="profileAvatar" aria-hidden="true">
                            {displayName.trim().charAt(0).toUpperCase() || "U"}
                        </span>
                        <div className="profile-identity-copy">
                            <h2 id="profileName">{displayName}</h2>
                            <p id="profileEmail">{email}</p>
                        </div>
                        <span className="profile-status">
                            <span aria-hidden="true"></span>
                            Signed in
                        </span>
                    </section>

                    <section className="profile-details" aria-label="Profile information">
                        <div className="profile-detail">
                            <span className="profile-detail-icon" aria-hidden="true">
                                <i className="fa-solid fa-user"></i>
                            </span>
                            <div>
                                <span className="profile-detail-label">Full name</span>
                                <p id="profileFullName">{displayName}</p>
                            </div>
                        </div>
                        <div className="profile-detail">
                            <span className="profile-detail-icon" aria-hidden="true">
                                <i className="fa-solid fa-envelope"></i>
                            </span>
                            <div>
                                <span className="profile-detail-label">Email address</span>
                                <p id="profileDetailEmail">{email}</p>
                            </div>
                        </div>
                    </section>

                    <section className="profile-workspace" aria-labelledby="profile-workspace-title">
                        <h2 id="profile-workspace-title">Workspace</h2>
                        <p>Jump back into the areas you use most.</p>

                        <nav className="profile-shortcuts" aria-label="Workspace shortcuts">
                            <Link className="profile-shortcut" to="/projects">
                                <span className="profile-shortcut-icon" aria-hidden="true">
                                    <i className="fa-solid fa-folder-open"></i>
                                </span>
                                <span className="profile-shortcut-copy">
                                    <strong>Projects</strong>
                                    <small>Manage your projects</small>
                                </span>
                                <i className="fa-solid fa-arrow-right profile-shortcut-arrow" aria-hidden="true"></i>
                            </Link>
                            <Link className="profile-shortcut" to="/tasks">
                                <span className="profile-shortcut-icon" aria-hidden="true">
                                    <i className="fa-solid fa-list-check"></i>
                                </span>
                                <span className="profile-shortcut-copy">
                                    <strong>Tasks</strong>
                                    <small>Review work and progress</small>
                                </span>
                                <i className="fa-solid fa-arrow-right profile-shortcut-arrow" aria-hidden="true"></i>
                            </Link>
                            <Link className="profile-shortcut" to="/team">
                                <span className="profile-shortcut-icon" aria-hidden="true">
                                    <i className="fa-solid fa-users"></i>
                                </span>
                                <span className="profile-shortcut-copy">
                                    <strong>Team</strong>
                                    <small>View your team members</small>
                                </span>
                                <i className="fa-solid fa-arrow-right profile-shortcut-arrow" aria-hidden="true"></i>
                            </Link>
                        </nav>
                    </section>

                    <footer className="profile-actions">
                        <div>
                            <h2>Done for now?</h2>
                            <p>Sign out of your WorkSphere account on this device.</p>
                        </div>
                        <button className="profile-signout" id="profileSignout" type="button" onClick={handleSignOut}>
                            <i className="fa-solid fa-right-from-bracket" aria-hidden="true"></i>
                            Sign out
                        </button>
                    </footer>
                </article>
            </main>
        </Layout>
    );
}
