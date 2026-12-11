import "../../styles/portal.css";

export function PageMessage({ children, error = false }) {
  return <p className={error ? "portal-error" : "portal-success"} role={error ? "alert" : "status"}>{children}</p>;
}

export function DashboardShell({ title, role, tabs, activeTab, onTab, onNavigate, onLogout, children }) {
  return (
    <main className="portal-page portal-dashboard">
      <header className="portal-navbar">
        <button className="portal-brand" type="button" onClick={() => onNavigate("home")}>
          <span className="portal-brand-mark">C</span><span>Career<span>Nest</span></span>
        </button>
        <div className="portal-header-actions">
          <span className="portal-role-badge">{role}</span>
          <button className="portal-link-button" type="button" onClick={() => Promise.resolve(onLogout()).then(() => onNavigate("home"))}>Log out</button>
        </div>
      </header>
      <section className="dashboard-wrap">
        <div className="dashboard-heading">
          <div>
            <span className="portal-kicker">{role.toUpperCase()} WORKSPACE</span>
            <h1>{title}</h1>
          </div>
          <button className="portal-secondary-button" type="button" onClick={() => onNavigate("jobs")}>Browse opportunities</button>
        </div>
        <nav className="dashboard-tabs" aria-label={`${role} dashboard`}>
          {tabs.map(([id, label]) => (
            <button type="button" className={activeTab === id ? "active" : ""} key={id} onClick={() => onTab(id)}>
              {label}
            </button>
          ))}
        </nav>
        <p className="portal-alert" role="note">Front-end demo only. Changes are saved in this browser and are not shared with a service or other users.</p>
        {children}
      </section>
    </main>
  );
}
