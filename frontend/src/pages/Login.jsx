import { useState, useEffect } from "react";
import { Link, navigate } from "../utils/router";
import { createSessionId } from "../utils/pms";

export default function Login() {
    useEffect(() => {
        document.title = "WorkSphere - Login";
    }, []);

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);

    async function handleSubmit(event) {
        event.preventDefault();

        const trimmedEmail = email.trim();
        const trimmedPassword = password.trim();

        try {
            // Get users from JSON Server
            const response = await fetch("http://localhost:3000/users");

            if (!response.ok) {
                alert("JSON Server is not running.");
                return;
            }

            const users = await response.json();

            // Find matching user
            const user = users.find(function (item) {
                return item.email === trimmedEmail && item.password === trimmedPassword;
            });

            if (user) {
                const authenticatedUser = {
                    ...user,
                    role: user.role === "Manager" ? "Manager" : "Employee",
                    projectIds: Array.isArray(user.projectIds) ? user.projectIds.map(String) : []
                };

                localStorage.setItem("loggedInUser", JSON.stringify(authenticatedUser));
                localStorage.setItem("pmsSession", JSON.stringify({
                    sessionId: createSessionId(),
                    startedAt: new Date().toISOString(),
                    userId: String(authenticatedUser.id),
                    role: authenticatedUser.role,
                    user: authenticatedUser
                }));

                navigate("/dashboard");
            } else {
                alert("Invalid email or password.");
            }
        } catch (error) {
            console.error(error);
            alert("Unable to connect to JSON Server.");
        }
    }

    return (
        <div className="login-page">
            {/* left side */}
            <div className="left-section">
                <div className="brand">
                    <div className="brand-logo">
                        <i className="fa-solid fa-layer-group"></i>
                    </div>

                    <div className="brand-name">
                        <span>WorkSphere</span>
                    </div>
                </div>

                <div className="welcome-section">
                    <h1>
                        Welcome
                        <span>Back</span>
                    </h1>

                    <p>
                        Login to your account and continue
                        managing your projects with ease.
                    </p>
                </div>

                {/* Dashboard Illustration */}
                <div className="illustration">
                    <div className="illustration-glow"></div>

                    <div className="dashboard-window">
                        <div className="window-top">
                            <span></span>
                            <span></span>
                            <span></span>
                        </div>

                        <div className="dashboard-content">
                            <div className="dashboard-sidebar">
                                <div className="mini-user blue">
                                    <i className="fa-solid fa-user"></i>
                                </div>

                                <div className="mini-user purple">
                                    <i className="fa-solid fa-user"></i>
                                </div>

                                <div className="mini-user light">
                                    <i className="fa-solid fa-user"></i>
                                </div>
                            </div>

                            <div className="dashboard-lines">
                                <div className="line long"></div>
                                <div className="line medium"></div>

                                <div className="line long"></div>
                                <div className="line short"></div>

                                <div className="line medium"></div>
                                <div className="line long"></div>
                            </div>

                            <div className="add-circle">
                                <i className="fa-solid fa-check"></i>
                            </div>
                        </div>
                    </div>

                    {/* Decorative plants */}
                    <div className="plant plant-left">
                        <div className="leaf leaf-one"></div>
                        <div className="leaf leaf-two"></div>
                        <div className="stem"></div>
                    </div>

                    <div className="plant plant-right">
                        <div className="leaf leaf-one"></div>
                        <div className="leaf leaf-two"></div>
                        <div className="stem"></div>
                    </div>
                </div>
            </div>

            {/* right side */}
            <div className="right-section">
                <div className="login-box">
                    <div className="form-heading">
                        <h2>Welcome Back</h2>

                        <p>
                            Login to continue your journey
                        </p>
                    </div>

                    <form id="loginForm" onSubmit={handleSubmit}>
                        {/* Email */}
                        <div className="input-group">
                            <div className="input-icon">
                                <i className="fa-solid fa-envelope"></i>
                            </div>

                            <div className="input-content">
                                <label htmlFor="email">
                                    Email Address
                                </label>

                                <input
                                    type="email"
                                    id="email"
                                    placeholder="Enter your email"
                                    required
                                    value={email}
                                    onChange={(event) => setEmail(event.target.value)}
                                />
                            </div>
                        </div>

                        {/* Password */}
                        <div className="input-group">
                            <div className="input-icon">
                                <i className="fa-solid fa-lock"></i>
                            </div>

                            <div className="input-content">
                                <label htmlFor="password">
                                    Password
                                </label>

                                <input
                                    type={showPassword ? "text" : "password"}
                                    id="password"
                                    placeholder="Enter your password"
                                    required
                                    value={password}
                                    onChange={(event) => setPassword(event.target.value)}
                                />
                            </div>

                            <span
                                className="password-toggle"
                                onClick={() => setShowPassword(!showPassword)}
                            >
                                <i className="fa-solid fa-eye"></i>
                            </span>
                        </div>

                        {/* Submit */}
                        <button type="submit">
                            <span>Login</span>

                            <i className="fa-solid fa-arrow-right"></i>
                        </button>
                    </form>

                    {/* Signup */}
                    <p className="signup-text">
                        Don't have an account?{" "}
                        <Link to="/signup">
                            Sign Up
                        </Link>
                    </p>
                </div>
            </div>
        </div>
    );
}
