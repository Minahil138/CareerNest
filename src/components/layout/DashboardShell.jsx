import "../../styles/portal.css";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../../features/auth/hooks/useAuth";
import { getStoredFile } from "../../services/fileStorage";
import { getRecord } from "../../services/localData";

export function PageMessage({ children, error = false }) {
  return <p className={error ? "portal-error" : "portal-success"} role={error ? "alert" : "status"}>{children}</p>;
}

export function DashboardShell({ title, role, tabs, activeTab, onTab, onNavigate, onLogout, children, variant = "", sidebarLabel = "" }) {
  const { user, profile, deleteAccount } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [storedImageUrl, setStoredImageUrl] = useState("");
  const [companyName, setCompanyName] = useState("");
  const menuRef = useRef(null);

  useEffect(() => {
    if (!user) return undefined;
    let objectUrl = "";
    let cancelled = false;
    function loadImage() {
      if (role === "Employer") {
        setCompanyName(getRecord("companies", user.uid)?.name || "Your company");
      }
      const key = role === "Employer" ? `company-logo:${user.uid}` : `profile-photo:${user.uid}`;
      getStoredFile(key)
        .then((file) => {
          if (cancelled) return;
          if (objectUrl) URL.revokeObjectURL(objectUrl);
          if (file instanceof Blob) {
            objectUrl = URL.createObjectURL(file);
            setStoredImageUrl(objectUrl);
          } else {
            setStoredImageUrl("");
          }
        })
        .catch(() => {
          if (!cancelled) setStoredImageUrl("");
        });
    }
    loadImage();
    function handleFileChange(event) {
      const key = role === "Employer" ? `company-logo:${user.uid}` : `profile-photo:${user.uid}`;
      if (event.detail?.key === key) loadImage();
    }
    window.addEventListener("careernest-file-change", handleFileChange);
    return () => {
      cancelled = true;
      window.removeEventListener("careernest-file-change", handleFileChange);
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [user, role, profile]);

  useEffect(() => {
    function closeMenu(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false);
    }
    document.addEventListener("mousedown", closeMenu);
    return () => document.removeEventListener("mousedown", closeMenu);
  }, []);

  function menuNavigate(tabId) {
    setMenuOpen(false);
    onTab(tabId);
  }

  async function handleDeleteAccount() {
    setMenuOpen(false);
    const confirmed = window.confirm(
      "Permanently delete your CareerNest account and its linked records? This cannot be undone."
    );
    if (!confirmed || deletingAccount) return;

    setDeletingAccount(true);
    try {
      const result = await deleteAccount();
      if (!result.localCleanupComplete) {
        window.alert("Your account was deleted, but some browser-local files or session data could not be cleared. Clear this site's browser data before sharing this device.");
      }
      onNavigate("home");
    } catch (error) {
      window.alert(error.message || "Unable to delete your account.");
    } finally {
      setDeletingAccount(false);
    }
  }

  const studentMenu = (
    <>
      <button type="button" onClick={() => menuNavigate("profile")}><span>My Profile</span></button>
      <button type="button" onClick={() => menuNavigate("overview")}><span>My Dashboard</span></button>
      <button type="button" onClick={() => menuNavigate("saved")}><span>Saved Jobs</span></button>
      <button type="button" onClick={() => menuNavigate("applications")}><span>My Applications</span></button>
      <button type="button" onClick={() => menuNavigate("profile")}><span>Account Settings</span></button>
    </>
  );

  const employerMenu = (
    <>
      <button type="button" onClick={() => menuNavigate("company")}><span>My Company Profile</span></button>
      <button type="button" onClick={() => menuNavigate("overview")}><span>Employer Dashboard</span></button>
      <button type="button" onClick={() => menuNavigate("jobs")}><span>Manage Jobs</span></button>
      <button type="button" onClick={() => menuNavigate("applicants")}><span>View Applicants</span></button>
      <button type="button" onClick={() => menuNavigate("company")}><span>Account Settings</span></button>
    </>
  );

  return (
    <main className="portal-page portal-dashboard">
      <header className={`portal-navbar ${variant === "admin" ? "admin-topbar" : ""}`}>
        <button className="portal-brand" type="button" onClick={() => onNavigate("home")}>
          <span className="portal-brand-mark">C</span><span>Career<span>Nest</span></span>
        </button>
        <div className="portal-header-actions">
          {variant === "admin" && <button className="admin-notification-button" type="button" aria-label="Notifications" title="Notifications" onClick={() => onTab("activity")}>🔔</button>}
          <span className="portal-role-badge">{role}</span>
          <div className="portal-profile-menu" ref={menuRef}>
            <button className="portal-profile-trigger" type="button" aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
              {storedImageUrl
                ? <img src={storedImageUrl} alt="" />
                : <span aria-hidden="true">{(profile?.displayName || role)?.charAt(0).toUpperCase()}</span>}
            </button>
            <div className={`portal-profile-dropdown ${menuOpen ? "open" : ""}`} role="menu" aria-hidden={!menuOpen}>
              <div className="portal-profile-summary">
                {storedImageUrl
                  ? <img src={storedImageUrl} alt="" />
                  : <span>{(role === "Employer" ? companyName : profile?.displayName || role)?.charAt(0).toUpperCase()}</span>}
                <div><strong>{role === "Employer" ? companyName : profile?.displayName || role}</strong><small>{profile?.email || ""}</small></div>
              </div>
              {role === "Job Hunter" ? studentMenu : role === "Employer" ? employerMenu : null}
              {role !== "Admin" && <button className="portal-profile-danger" type="button" onClick={handleDeleteAccount} disabled={deletingAccount}><span>{deletingAccount ? "Deleting Account…" : "Delete Account"}</span></button>}
              <button type="button" onClick={() => Promise.resolve(onLogout()).then(() => onNavigate("home"))}><span>Logout</span></button>
            </div>
          </div>
        </div>
      </header>
      {variant === "admin" ? (
        <div className="admin-shell-layout">
          <aside className="admin-sidebar" aria-label="Administration navigation">
            <div className="admin-sidebar-label">{sidebarLabel || "ADMINISTRATION"}</div>
            {tabs.map(([id, label]) => (
              <button type="button" className={activeTab === id ? "active" : ""} key={id} onClick={() => onTab(id)}>
                <span aria-hidden="true">{{
                  overview: "⌂",
                  students: "♟",
                  employers: "▦",
                  jobs: "▤",
                  applications: "◇",
                  activity: "↺",
                  reports: "⌁",
                  categories: "≡",
                  settings: "⚙",
                }[id] || "•"}</span>
                <span>{label}</span>
              </button>
            ))}
          </aside>
          <section className="dashboard-wrap admin-dashboard-wrap">{children}</section>
        </div>
      ) : (
      <section className="dashboard-wrap">
        <div className="dashboard-heading">
          <div>
            <span className="portal-kicker">{role.toUpperCase()} WORKSPACE</span>
            <h1>{title}</h1>
          </div>
          <button className="portal-secondary-button" type="button" onClick={() => onNavigate("jobs")}><span aria-hidden="true">⌕</span>&nbsp; Explore jobs & internships</button>
        </div>
        <nav className="dashboard-tabs" aria-label={`${role} dashboard`}>
          {tabs.map(([id, label]) => (
            <button type="button" className={activeTab === id ? "active" : ""} key={id} onClick={() => onTab(id)}>
              {label}
            </button>
          ))}
        </nav>
        <p className="portal-alert" role="note">Some dashboard records are still browser-local while database integration is completed in later setup stages.</p>
        {children}
      </section>
      )}
    </main>
  );
}
