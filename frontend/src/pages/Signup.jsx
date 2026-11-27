import { useState, useEffect } from "react";
import { Link, navigate } from "../utils/router";

export default function Signup() {
    useEffect(() => {
        document.title = "WorkSphere - Sign Up";
    }, []);

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    async function handleSubmit(event) {
        event.preventDefault();

        const trimmedName = name.trim();
        const trimmedEmail = email.trim();

        // Checking password
        if (password !== confirmPassword) {
            alert("Passwords do not match.");
            return;
        }

        // Check password length
        if (password.length < 6) {
            alert("Password must be at least 6 characters.");
            return;
        }

        try {
            // Get users from JSON Server
            const response = await fetch("http://localhost:3000/users");

            if (!response.ok) {
                throw new Error("Could not connect to JSON Server");
            }

            const users = await response.json();

            // Check if email already exists
            const existingUser = users.find(function (user) {
                return user.email.toLowerCase() === trimmedEmail.toLowerCase();
            });

            if (existingUser) {
                alert("An account with this email already exists.");
                return;
            }

            // Create new user
            const newUser = {
                name: trimmedName,
                email: trimmedEmail,
                password: password,
                role: "Employee",
                projectIds: []
            };

            // Add user to JSON Server
            const addUserResponse = await fetch("http://localhost:3000/users", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(newUser)
            });

            if (!addUserResponse.ok) {
                throw new Error("Could not create account");
            }

            alert("Account created successfully!");

            // Go to login page
            navigate("/login");
        } catch (error) {
            console.error("Signup error:", error);

            alert(
                "Unable to connect to the server.\n" +
                "Please make sure JSON Server is running."
            );
        }
    }

    return (
        <div className="signup-page">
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
                        Build Your
                        <span>Workspace</span>
                    </h1>
                    <p>
                        Create your account and start managing
                        your projects today.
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
                                <i className="fa-solid fa-plus"></i>
                            </div>
                        </div>
                    </div>

                    {/* css decorative plants */}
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
                <div className="signup-box">
                    <div className="form-heading">
                        <h2>Create Account</h2>
                        <p>
                            Join and start your journey
                        </p>
                    </div>

                    <form id="signupForm" onSubmit={handleSubmit}>
                        {/* fullname */}
                        <div className="input-group">
                            <div className="input-icon">
                                <i className="fa-solid fa-user"></i>
                            </div>
                            <div className="input-content">
                                <label htmlFor="name">
                                    Full Name
                                </label>
                                <input
                                    type="text"
                                    id="name"
                                    placeholder="Enter your full name"
                                    required
                                    value={name}
                                    onChange={(event) => setName(event.target.value)}
                                />
                            </div>
                        </div>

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
                                    placeholder="Create a password"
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

                        {/* Confirm Password */}
                        <div className="input-group">
                            <div className="input-icon">
                                <i className="fa-solid fa-lock"></i>
                            </div>
                            <div className="input-content">
                                <label htmlFor="confirmPassword">
                                    Confirm Password
                                </label>
                                <input
                                    type={showConfirmPassword ? "text" : "password"}
                                    id="confirmPassword"
                                    placeholder="Confirm your password"
                                    required
                                    value={confirmPassword}
                                    onChange={(event) => setConfirmPassword(event.target.value)}
                                />
                            </div>
                            <span
                                className="password-toggle"
                                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            >
                                <i className="fa-solid fa-eye"></i>
                            </span>
                        </div>

                        {/* Submit */}
                        <button type="submit">
                            <span>Sign Up</span>
                            <i className="fa-solid fa-arrow-right"></i>
                        </button>
                    </form>

                    {/* Login */}
                    <p className="login-text">
                        Already have an account?{" "}
                        <Link to="/login">
                            Login
                        </Link>
                    </p>
                </div>
            </div>
        </div>
    );
}
