import { useState } from "react";
import "./AuthPanel.css";

const API_BASE_URL = "http://localhost:5000/api/auth";

export default function AuthPanel({ onAuthSuccess }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const isRegistering = mode === "register";

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    const name = form.name.trim();
    const email = form.email.trim().toLowerCase();
    const password = form.password;

    if (isRegistering && !name) {
      setError("Please enter your name.");
      return;
    }
    if (!email || !password) {
      setError("Please enter your email and password.");
      return;
    }
    if (isRegistering && password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(
        `${API_BASE_URL}/${isRegistering ? "register" : "login"}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            isRegistering ? { name, email, password } : { email, password }
          ),
        }
      );

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "Could not log in. Please try again.");
      }
      if (!data.token || !data.user) {
        throw new Error("The server response was incomplete. Please try again.");
      }

      sessionStorage.setItem("renteaseToken", data.token);
      sessionStorage.setItem("renteaseUser", JSON.stringify(data.user));
      onAuthSuccess?.(data.user);
    } catch (requestError) {
      setError(
        requestError.message ||
          "Could not connect to RentEase. Check that the backend is running."
      );
    } finally {
      setSubmitting(false);
    }
  }

  function changeMode(nextMode) {
    setMode(nextMode);
    setError("");
  }

  return (
    <section className="auth-panel" aria-labelledby="auth-title">
      <p className="eyebrow">RENTEASE ACCOUNT</p>
      <h2 id="auth-title">{isRegistering ? "Create your account" : "Welcome back"}</h2>
      <p className="auth-description">
        {isRegistering ? "Join RentEase to start your rental." : "Log in to manage your rentals."}
      </p>

      <div className="auth-mode-switch" aria-label="Choose login or registration">
        <button
          className={isRegistering ? "cancel-button" : "add-to-cart"}
          type="button"
          onClick={() => changeMode("login")}
          disabled={submitting}
          aria-pressed={!isRegistering}
        >
          Log in
        </button>{" "}
        <button
          className={isRegistering ? "add-to-cart" : "cancel-button"}
          type="button"
          onClick={() => changeMode("register")}
          disabled={submitting}
          aria-pressed={isRegistering}
        >
          Register
        </button>
      </div>

      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="admin-product-fields">
          {isRegistering && (
            <label className="admin-field-wide">
              Full name
              <input
                name="name"
                type="text"
                autoComplete="name"
                value={form.name}
                onChange={updateField}
                required
              />
            </label>
          )}
          <label className="admin-field-wide">
            Email address
            <input
              name="email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={updateField}
              required
            />
          </label>
          <label className="admin-field-wide">
            Password
            <input
              name="password"
              type="password"
              autoComplete={isRegistering ? "new-password" : "current-password"}
              value={form.password}
              onChange={updateField}
              minLength={isRegistering ? 8 : undefined}
              required
            />
          </label>
        </div>

        {error && <p className="message error" role="alert">{error}</p>}

        <div className="auth-actions">
          <button className="add-to-cart" type="submit" disabled={submitting}>
            {submitting
              ? "Please wait..."
              : isRegistering
                ? "Create account"
                : "Log in"}
          </button>
        </div>
      </form>
    </section>
  );
}
