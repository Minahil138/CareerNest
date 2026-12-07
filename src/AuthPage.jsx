import { useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db, firebaseReady } from "./firebase";
import { useAuth } from "./useAuth";
import "./Portal.css";

function AuthPage({ page, onNavigate }) {
  const adminOnly = page === "admin-login";
  const registering = page === "register";
  const { login, register, resetPassword } = useAuth();
  const [form, setForm] = useState({
    email: "",
    password: "",
    displayName: "",
    role: "student",
  });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setError("");
    setMessage("");
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");

    try {
      if (registering) {
        await register(form);
        onNavigate(form.role === "employer" ? "employer-dashboard" : "student-dashboard");
      } else {
        const user = await login({
          email: form.email,
          password: form.password,
          adminOnly,
        });
        const token = await user.getIdTokenResult();
        const role = token.claims.admin === true ? "admin" : null;
        if (adminOnly && role !== "admin") {
          setError("Administrator access is not available for this account.");
        } else if (role === "admin") {
          onNavigate("admin-dashboard");
        } else {
          const profile = await getDoc(doc(db, "users", user.uid));
          const userRole = profile.exists() ? profile.data().role : null;
          if (userRole === "student" || userRole === "employer") {
            onNavigate(userRole === "student" ? "student-dashboard" : "employer-dashboard");
          } else {
            setError("This account has no active CareerNest role. Contact support.");
          }
        }
      }
    } catch (submitError) {
      setError(submitError.message || "We could not complete your request.");
    } finally {
      setBusy(false);
    }
  }

  async function requestPasswordReset() {
    setError("");
    setMessage("");
    try {
      if (!form.email.trim()) throw new Error("Enter your email address first.");
      await resetPassword(form.email);
      setMessage("If an account exists for that email, a password reset link is on its way.");
    } catch (resetError) {
      setError(resetError.message || "Unable to send a password reset email.");
    }
  }

  return (
    <main className="portal-page">
      <header className="portal-navbar">
        <button className="portal-brand" type="button" onClick={() => onNavigate("home")}>
          <span className="portal-brand-mark">C</span>
          <span>Career<span>Nest</span></span>
        </button>
        <button className="portal-link-button" type="button" onClick={() => onNavigate("jobs")}>
          Browse opportunities
        </button>
      </header>

      <section className="auth-layout">
        <div className="auth-intro">
          <span className="portal-kicker">CAREERNEST COMMUNITY</span>
          <h1>{adminOnly ? "Administrator sign in." : registering ? "A good next step starts here." : "Welcome back."}</h1>
          <p>
            {adminOnly
              ? "Private sign-in for platform administrators. Admin access is provisioned by a trusted setup process."
              : "Explore genuine opportunities, build your profile, and keep your career journey moving."}
          </p>
          <div className="auth-note">
            <span aria-hidden="true">✦</span>
            <span>Designed for students, employers, and early-career growth.</span>
          </div>
        </div>

        <form className="portal-card auth-card" onSubmit={submit}>
          <div className="portal-card-heading">
            <span className="portal-kicker">{adminOnly ? "ADMIN AREA" : registering ? "CREATE YOUR ACCOUNT" : "SIGN IN"}</span>
            <h2>{adminOnly ? "Admin login" : registering ? "Join CareerNest" : "Log in"}</h2>
            <p>{adminOnly ? "Use your provisioned administrator account." : registering ? "Choose your account type to get started." : "Continue where you left off."}</p>
          </div>

          {!firebaseReady && (
            <p className="portal-alert" role="status">
              Firebase is not configured. Copy <code>.env.example</code> to <code>.env</code>, add your Firebase web app settings, then restart Vite.
            </p>
          )}

          {registering && (
            <>
              <label className="portal-field">
                Full name
                <input name="displayName" value={form.displayName} onChange={updateField} required minLength="2" maxLength="100" autoComplete="name" />
              </label>
              <label className="portal-field">
                I am a
                <select name="role" value={form.role} onChange={updateField}>
                  <option value="student">Student</option>
                  <option value="employer">Employer</option>
                </select>
              </label>
            </>
          )}

          <label className="portal-field">
            Email address
            <input name="email" type="email" value={form.email} onChange={updateField} required autoComplete="email" />
          </label>
          <label className="portal-field">
            Password
            <input name="password" type="password" value={form.password} onChange={updateField} required minLength={registering ? "8" : undefined} autoComplete={registering ? "new-password" : "current-password"} />
            {registering && <small>Use at least 8 characters.</small>}
          </label>

          {error && <p className="portal-error" role="alert">{error}</p>}
          {message && <p className="portal-success" role="status">{message}</p>}

          <button className="portal-primary-button" type="submit" disabled={busy || !firebaseReady}>
            {busy ? "Please wait..." : adminOnly ? "Sign in securely" : registering ? "Create account" : "Log in"}
          </button>

          {!registering && !adminOnly && (
            <button className="portal-text-button" type="button" onClick={requestPasswordReset}>
              Forgot your password?
            </button>
          )}

          {!adminOnly && (
            <p className="auth-switch">
              {registering ? "Already have an account?" : "New to CareerNest?"}{" "}
              <button type="button" onClick={() => onNavigate(registering ? "login" : "register")}>
                {registering ? "Log in" : "Create an account"}
              </button>
            </p>
          )}
          {!registering && !adminOnly && (
            <button className="portal-text-button" type="button" onClick={() => onNavigate("admin-login")}>
              Administrator sign in
            </button>
          )}
          {adminOnly && (
            <button className="portal-text-button" type="button" onClick={() => onNavigate("login")}>
              Back to student and employer login
            </button>
          )}
          {registering && <p className="auth-role-note">Public registration is limited to Student and Employer accounts.</p>}
        </form>
      </section>
    </main>
  );
}

export default AuthPage;
