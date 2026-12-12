import { useCallback, useEffect, useState } from "react";
import { getRecord, getRecords, removeRecord, saveRecord } from "../../../services/localData";
import { useAuth } from "../../auth/hooks/useAuth";
import { isCurrentJob } from "../../jobs/hooks/useJobs";
import { USER_ROLES } from "../../../constants/roles";
import { DashboardShell, PageMessage } from "../../../components/layout/DashboardShell";

const adminTabs = [
  ["overview", "Overview"],
  ["users", "Users"],
  ["employers", "Employers"],
  ["jobs", "Job listings"],
  ["categories", "Categories"],
  ["reports", "Reports"],
  ["settings", "Settings"],
];



function AdminDashboard({ onNavigate }) {
  const { user, logout } = useAuth();
  const [tab, setTab] = useState("overview");
  const [users, setUsers] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [categories, setCategories] = useState([]);
  const [reports, setReports] = useState([]);
  const [settings, setSettings] = useState({ name: "CareerNest", supportEmail: "", mission: "" });
  const [categoryName, setCategoryName] = useState("");
  const [editingJob, setEditingJob] = useState(null);
  const [jobEditForm, setJobEditForm] = useState({ title: "", description: "" });
  const [editingCategory, setEditingCategory] = useState(null);
  const [categoryEditName, setCategoryEditName] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    try {
      setUsers(getRecords("users"));
      setCompanies(getRecords("companies"));
      setJobs(getRecords("jobs"));
      setApplications(getRecords("applications"));
      setCategories(getRecords("categories"));
      setReports(getRecords("reports"));
      setSettings((current) => ({ ...current, ...(getRecord("settings", "platform") || {}) }));
    } catch (loadError) {
      setError(loadError.message || "Unable to load administrator records.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function setUserStatus(userId, status) {
    try {
      saveRecord("users", userId, { status, updatedAt: new Date().toISOString() }, { merge: true });
      setUsers((current) => current.map((item) => item.id === userId ? { ...item, status } : item));
      const managedEmployer = users.find((item) => item.id === userId && item.role === USER_ROLES.EMPLOYER);
      if (managedEmployer && status === "suspended") {
        getRecords("jobs")
          .filter((job) => job.employerId === userId && job.status === "approved")
          .forEach((job) => saveRecord("jobs", job.id, { status: "pending", updatedAt: new Date().toISOString() }, { merge: true }));
        setJobs((current) => current.map((job) => job.employerId === userId && job.status === "approved" ? { ...job, status: "pending" } : job));
      }
    } catch (updateError) {
      setError(updateError.message || "Unable to update user status.");
    }
  }

  async function updateJobStatus(job, status) {
    try {
      saveRecord("jobs", job.id, { status, reviewedAt: new Date().toISOString(), reviewedBy: user.uid }, { merge: true });
      setJobs((current) => current.map((item) => item.id === job.id ? { ...item, status } : item));
      setMessage(`"${job.title}" marked ${status}.`);
    } catch (updateError) {
      setError(updateError.message || "Unable to review this job.");
    }
  }

  async function removeJob(job) {
    if (!window.confirm(`Remove "${job.title}" from listings?`)) return;
    try {
      removeRecord("jobs", job.id);
      setJobs((current) => current.filter((item) => item.id !== job.id));
    } catch (deleteError) {
      setError(deleteError.message || "Unable to remove this listing.");
    }
  }

  function editJob(job) {
    setEditingJob(job.id);
    setJobEditForm({ title: job.title || "", description: job.description || "" });
    setError("");
  }

  async function saveJobEdit(event) {
    event.preventDefault();
    if (!jobEditForm.title.trim() || !jobEditForm.description.trim()) {
      setError("Enter both a title and description before saving.");
      return;
    }
    try {
      saveRecord("jobs", editingJob, {
        title: jobEditForm.title.trim(),
        description: jobEditForm.description.trim(),
        updatedAt: new Date().toISOString(),
      }, { merge: true });
      setJobs((current) => current.map((item) => item.id === editingJob ? { ...item, ...jobEditForm, title: jobEditForm.title.trim(), description: jobEditForm.description.trim() } : item));
      setEditingJob(null);
      setMessage("Opportunity updated.");
    } catch (editError) {
      setError(editError.message || "Unable to update this opportunity.");
    }
  }

  async function createCategory(event) {
    event.preventDefault();
    const name = categoryName.trim();
    if (!name) return;
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    try {
      saveRecord("categories", id, { name, createdAt: new Date().toISOString() });
      setCategoryName("");
      setCategories((current) => [...current.filter((item) => item.id !== id), { id, name }]);
      setMessage("Category added.");
    } catch (createError) {
      setError(createError.message || "Unable to add this category.");
    }
  }

  function editCategory(category) {
    setEditingCategory(category.id);
    setCategoryEditName(category.name || "");
  }

  async function saveCategoryEdit(event) {
    event.preventDefault();
    const name = categoryEditName.trim();
    if (!name) return;
    try {
      saveRecord("categories", editingCategory, { name }, { merge: true });
      setCategories((current) => current.map((item) => item.id === editingCategory ? { ...item, name } : item));
      setEditingCategory(null);
      setMessage("Category updated.");
    } catch (editError) {
      setError(editError.message || "Unable to update this category.");
    }
  }

  async function removeCategory(category) {
    if (!window.confirm(`Delete the "${category.name}" category?`)) return;
    try {
      removeRecord("categories", category.id);
      setCategories((current) => current.filter((item) => item.id !== category.id));
    } catch (deleteError) {
      setError(deleteError.message || "Unable to remove this category.");
    }
  }

  async function closeReport(report) {
    try {
      saveRecord("reports", report.id, { status: "resolved", resolvedAt: new Date().toISOString() }, { merge: true });
      setReports((current) => current.map((item) => item.id === report.id ? { ...item, status: "resolved" } : item));
    } catch (updateError) {
      setError(updateError.message || "Unable to update this report.");
    }
  }

  async function saveSettings(event) {
    event.preventDefault();
    try {
      saveRecord("settings", "platform", {
        ...settings,
        updatedAt: new Date().toISOString(),
        updatedBy: user.uid,
      }, { merge: true });
      setMessage("Platform settings saved.");
    } catch (saveError) {
      setError(saveError.message || "Unable to save platform settings.");
    }
  }

  const filteredUsers = users.filter((item) => `${item.displayName} ${item.email} ${item.role}`.toLowerCase().includes(search.toLowerCase()));
  const filteredJobs = jobs.filter((item) => `${item.title} ${item.company} ${item.status}`.toLowerCase().includes(search.toLowerCase()));
  const employers = users.filter((item) => item.role === USER_ROLES.EMPLOYER);

  return (
    <DashboardShell title="Platform administration" role="Admin" tabs={adminTabs} activeTab={tab} onTab={(nextTab) => { setTab(nextTab); setSearch(""); }} onNavigate={onNavigate} onLogout={logout}>
      {error && <PageMessage error>{error}</PageMessage>}
      {message && <PageMessage>{message}</PageMessage>}
      {loading ? <div className="portal-empty">Loading platform records…</div> : (
        <>
          {tab === "overview" && (
            <>
              <div className="dashboard-stats">
                <article className="portal-stat"><span>Job Hunters</span><strong>{users.filter((item) => item.role === USER_ROLES.STUDENT).length}</strong></article>
                <article className="portal-stat"><span>Employers</span><strong>{employers.length}</strong></article>
                <article className="portal-stat"><span>Total listings</span><strong>{jobs.length}</strong></article>
                <article className="portal-stat"><span>Pending approval</span><strong>{jobs.filter((item) => item.status === "pending").length}</strong></article>
                <article className="portal-stat"><span>Approved</span><strong>{jobs.filter((item) => item.status === "approved" && isCurrentJob(item)).length}</strong></article>
                <article className="portal-stat"><span>Applications</span><strong>{applications.length}</strong></article>
                <article className="portal-stat"><span>Rejected jobs</span><strong>{jobs.filter((item) => item.status === "rejected").length}</strong></article>
              </div>
              <section className="portal-section">
                <div className="portal-section-heading"><div><span className="portal-kicker">REVIEW QUEUE</span><h2>Recently submitted listings</h2></div><button className="portal-text-button" type="button" onClick={() => setTab("jobs")}>Manage all jobs →</button></div>
                <AdminJobs jobs={jobs.filter((item) => item.status === "pending").slice(0, 5)} onStatus={updateJobStatus} onRemove={removeJob} onEdit={editJob} />
              </section>
              <section className="portal-section">
                <div className="portal-section-heading"><div><span className="portal-kicker">PLATFORM ACTIVITY</span><h2>Recent registrations</h2></div><button className="portal-text-button" type="button" onClick={() => setTab("users")}>Manage users →</button></div>
                <AdminUsers users={users.slice(0, 5)} onStatus={setUserStatus} />
              </section>
            </>
          )}
          {tab === "users" && (
            <section className="portal-section">
              <div className="portal-section-heading"><div><span className="portal-kicker">ACCOUNT OVERSIGHT</span><h2>Manage users</h2></div></div>
              <input className="portal-search-input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, email, or role" />
              <AdminUsers users={filteredUsers} onStatus={setUserStatus} />
            </section>
          )}
          {tab === "employers" && (
            <section className="portal-section">
              <div className="portal-section-heading"><div><span className="portal-kicker">COMPANY ACCOUNTS</span><h2>Manage employers</h2></div></div>
              <div className="portal-record-list">
                {employers.map((employer) => {
                  const company = companies.find((item) => item.id === employer.id);
                  return <article className="portal-record" key={employer.id}><span className="portal-company-mark">{company?.name?.charAt(0) || "E"}</span><div className="portal-record-copy"><strong>{company?.name || employer.displayName}</strong><span>{employer.email} · {company?.industry || "Industry not set"}</span><small>{company?.location || "Location not set"} · {employer.status} · {jobs.filter((job) => job.employerId === employer.id).length} listings</small><small>{company?.description || "No company description provided."}</small></div><button className="portal-secondary-button" type="button" onClick={() => setUserStatus(employer.id, employer.status === "active" ? "suspended" : "active")}>{employer.status === "active" ? "Suspend" : "Reactivate"}</button></article>;
                })}
              </div>
            </section>
          )}
          {tab === "jobs" && (
            <section className="portal-section">
              <div className="portal-section-heading"><div><span className="portal-kicker">CONTENT MODERATION</span><h2>Manage opportunities</h2></div></div>
              {editingJob && (
                <form className="portal-card portal-form admin-inline-editor" onSubmit={saveJobEdit}>
                  <h3>Edit opportunity</h3>
                  <label className="portal-field">Title<input required maxLength="140" value={jobEditForm.title} onChange={(event) => setJobEditForm((current) => ({ ...current, title: event.target.value }))} /></label>
                  <label className="portal-field">Description<textarea required rows="5" maxLength="5000" value={jobEditForm.description} onChange={(event) => setJobEditForm((current) => ({ ...current, description: event.target.value }))} /></label>
                  <div className="portal-form-actions"><button className="portal-primary-button" type="submit">Save changes</button><button className="portal-secondary-button" type="button" onClick={() => setEditingJob(null)}>Cancel</button></div>
                </form>
              )}
              <input className="portal-search-input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search title, company, or status" />
              <AdminJobs jobs={filteredJobs} onStatus={updateJobStatus} onRemove={removeJob} onEdit={editJob} />
            </section>
          )}
          {tab === "categories" && (
            <section className="portal-section">
              <div className="portal-section-heading"><div><span className="portal-kicker">DISCOVERY TAXONOMY</span><h2>Manage categories</h2></div></div>
              <form className="portal-inline-form" onSubmit={createCategory}><input value={categoryName} onChange={(event) => setCategoryName(event.target.value)} required maxLength="80" placeholder="New category name" /><button className="portal-primary-button">Add category</button></form>
              {editingCategory && <form className="portal-inline-form admin-inline-editor" onSubmit={saveCategoryEdit}><input value={categoryEditName} onChange={(event) => setCategoryEditName(event.target.value)} required maxLength="80" aria-label="Category name" /><button className="portal-primary-button" type="submit">Save category</button><button className="portal-secondary-button" type="button" onClick={() => setEditingCategory(null)}>Cancel</button></form>}
              <div className="portal-record-list">{categories.map((category) => <article className="portal-record" key={category.id}><div className="portal-record-copy"><strong>{category.name}</strong><small>{category.id}</small></div><button className="portal-secondary-button" type="button" onClick={() => editCategory(category)}>Edit</button><button className="portal-text-button danger-text" type="button" onClick={() => removeCategory(category)}>Delete</button></article>)}</div>
            </section>
          )}
          {tab === "reports" && (
            <section className="portal-section">
              <div className="portal-section-heading"><div><span className="portal-kicker">SAFETY & QUALITY</span><h2>Listing reports</h2></div></div>
              {!reports.length ? <div className="portal-empty">No reported listings.</div> : (
                <div className="portal-record-list">{reports.map((report) => <article className="portal-record" key={report.id}><div className="portal-record-copy"><strong>{report.reason} · {report.status}</strong><span>{report.details}</span><small>Listing: {report.jobId} · Reporter: {report.reporterId}</small></div>{report.status === "open" && <button className="portal-secondary-button" type="button" onClick={() => closeReport(report)}>Resolve</button>}</article>)}</div>
              )}
            </section>
          )}
          {tab === "settings" && (
            <form className="portal-card portal-form" onSubmit={saveSettings}>
              <span className="portal-kicker">PLATFORM INFORMATION</span><h2>CareerNest settings</h2>
              <label className="portal-field">Platform name<input required value={settings.name || ""} onChange={(event) => setSettings({ ...settings, name: event.target.value })} /></label>
              <label className="portal-field">Support email<input type="email" value={settings.supportEmail || ""} onChange={(event) => setSettings({ ...settings, supportEmail: event.target.value })} /></label>
              <label className="portal-field">Mission statement<textarea rows="4" maxLength="2000" value={settings.mission || ""} onChange={(event) => setSettings({ ...settings, mission: event.target.value })} /></label>
              <button className="portal-primary-button">Save settings</button>
            </form>
          )}
        </>
      )}
    </DashboardShell>
  );
}

function AdminUsers({ users, onStatus }) {
  if (!users.length) return <div className="portal-empty">No matching users.</div>;
  return (
    <div className="portal-record-list">
      {users.map((item) => (
        <article className="portal-record" key={item.id}>
          <span className="portal-company-mark">{item.displayName?.charAt(0) || "U"}</span>
          <div className="portal-record-copy"><strong>{item.displayName || "Unnamed account"}</strong><span>{item.email} · {item.role}</span><small>{item.status} · {item.education || (item.skills || []).join(", ") || "Profile details not provided"}</small></div>
          {item.role !== USER_ROLES.ADMIN && <button className="portal-secondary-button" type="button" onClick={() => onStatus(item.id, item.status === "active" ? "suspended" : "active")}>{item.status === "active" ? "Suspend" : "Reactivate"}</button>}
        </article>
      ))}
    </div>
  );
}

function AdminJobs({ jobs, onStatus, onRemove, onEdit }) {
  if (!jobs.length) return <div className="portal-empty">No listings match this view.</div>;
  return (
    <div className="portal-record-list">
      {jobs.map((job) => (
        <article className="portal-record admin-job-record" key={job.id}>
          <span className={`portal-status status-${job.status}`}>{job.status}</span>
          <div className="portal-record-copy"><strong>{job.title}</strong><span>{job.company} · {job.location} · {job.kind}</span><small>{job.applicationUrl && <a href={job.applicationUrl} target="_blank" rel="noreferrer">Original application ↗</a>}</small></div>
          <button className="portal-secondary-button" type="button" onClick={() => onEdit(job)}>Edit</button>
          {job.status !== "approved" && <button className="portal-secondary-button" type="button" onClick={() => onStatus(job, "approved")}>Approve</button>}
          {job.status !== "rejected" && <button className="portal-text-button danger-text" type="button" onClick={() => onStatus(job, "rejected")}>Reject</button>}
          <button className="portal-text-button danger-text" type="button" onClick={() => onRemove(job)}>Delete</button>
        </article>
      ))}
    </div>
  );
}



export default AdminDashboard;