import { useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { REGISTRABLE_ROLES, USER_ROLES } from "../../../constants/roles";
import "../../../styles/portal.css";

function AuthPage({ page, onNavigate }) {
  const adminOnly = page === "admin-login";
  const registering = page === "register";
  const recoveryMode = page === "password-recovery";
  const { login, register, resetPassword, updatePassword, recoverySession, loading, authError } = useAuth();
  const [form, setForm] = useState({
    email: "",
    password: "",
    confirmPassword: "",
    displayName: "",
    role: USER_ROLES.STUDENT,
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
        const result = await register(form);
        if (result.requiresEmailConfirmation) {
          setMessage("Check your email and confirm your account before signing in.");
        } else {
          onNavigate(form.role === USER_ROLES.EMPLOYER ? "employer-dashboard" : "student-dashboard");
        }
      } else {
        const account = await login({
          email: form.email,
          password: form.password,
          adminOnly,
        });
        if (REGISTRABLE_ROLES.includes(account.role)) {
          onNavigate(account.role === USER_ROLES.STUDENT ? "student-dashboard" : "employer-dashboard");
        } else if (account.role === USER_ROLES.ADMIN) {
          onNavigate("admin-dashboard");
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

  async function submitNewPassword(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");

    try {
      if (form.password.length < 8) {
        throw new Error("Your new password must be at least 8 characters.");
      }
      if (form.password !== form.confirmPassword) {
        throw new Error("The passwords do not match.");
      }
      await updatePassword(form.password);
      setForm((current) => ({ ...current, password: "", confirmPassword: "" }));
      setMessage("Your password has been updated.");
    } catch (updateError) {
      setError(updateError.message || "Unable to update your password.");
    } finally {
      setBusy(false);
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
          <h1>{recoveryMode ? "Reset your password." : adminOnly ? "Administrator sign in." : registering ? "A good next step starts here." : "Welcome back."}</h1>
          <p>
            {recoveryMode
              ? "Choose a new password for your CareerNest account."
              : adminOnly
              ? "Sign in with an active administrator account provisioned for CareerNest."
              : "Explore genuine opportunities, build your profile, and keep your career journey moving."}
          </p>
          <div className="auth-note">
            <span aria-hidden="true">✦</span>
            <span>Designed for job hunters, employers, and early-career growth.</span>
          </div>
        </div>

        <form className="portal-card auth-card" onSubmit={recoveryMode ? submitNewPassword : submit}>
          <div className="portal-card-heading">
            <span className="portal-kicker">{recoveryMode ? "PASSWORD RECOVERY" : adminOnly ? "ADMIN AREA" : registering ? "CREATE YOUR ACCOUNT" : "SIGN IN"}</span>
            <h2>{recoveryMode ? "Create a new password" : adminOnly ? "Admin login" : registering ? "Join CareerNest" : "Log in"}</h2>
            <p>{recoveryMode ? "Enter and confirm your new password." : adminOnly ? "Use credentials for an existing administrator profile." : registering ? "Choose your account type to get started." : "Continue where you left off in your CareerNest account."}</p>
          </div>

          {recoveryMode ? (
            <>
              {loading ? (
                <p className="portal-alert" role="status">Checking your recovery link…</p>
              ) : recoverySession ? (
                <>
                  <label className="portal-field">
                    New password
                    <input name="password" type="password" value={form.password} onChange={updateField} required minLength="8" autoComplete="new-password" />
                    <small>Use at least 8 characters.</small>
                  </label>
                  <label className="portal-field">
                    Confirm new password
                    <input name="confirmPassword" type="password" value={form.confirmPassword} onChange={updateField} required minLength="8" autoComplete="new-password" />
                  </label>
                  {error && <p className="portal-error" role="alert">{error}</p>}
                  {message && <p className="portal-success" role="status">{message}</p>}
                  <button className="portal-primary-button" type="submit" disabled={busy}>
                    {busy ? "Updating..." : "Update password"}
                  </button>
                </>
              ) : (
                <>
                  {error && <p className="portal-error" role="alert">{error}</p>}
                  {message && <p className="portal-success" role="status">{message}</p>}
                  {!message && <p className="portal-error" role="alert">This password recovery link is invalid or has expired.</p>}
                  <button className="portal-primary-button" type="button" onClick={() => onNavigate("login")}>
                    Return to login
                  </button>
                </>
              )}
            </>
          ) : (
            <>
              <p className="portal-alert" role="status">
                Accounts are authenticated with Supabase. Public registration is available only for Job Hunters and Employers.
              </p>

              {authError && <p className="portal-error" role="alert">{authError}</p>}
              {registering && (
                <>
                  <label className="portal-field">
                    Full name
                    <input name="displayName" value={form.displayName} onChange={updateField} required minLength="2" maxLength="100" autoComplete="name" />
                  </label>
                  <label className="portal-field">
                    I am a
                    <select name="role" value={form.role} onChange={updateField}>
                      <option value={USER_ROLES.STUDENT}>Job Hunter</option>
                      <option value={USER_ROLES.EMPLOYER}>Employer</option>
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

              {adminOnly ? (
                <button className="portal-primary-button" type="submit" disabled={busy}>
                  {busy ? "Please wait..." : "Log in"}
                </button>
              ) : (
                <button className="portal-primary-button" type="submit" disabled={busy}>
                  {busy ? "Please wait..." : registering ? "Create account" : "Log in"}
                </button>
              )}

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
                  Back to job hunter and employer login
                </button>
              )}
              {registering && <p className="auth-role-note">Public registration is limited to Job Hunter and Employer accounts.</p>}
            </>
          )}
        </form>
      </section>
    </main>
  );
}

export default AuthPage;
