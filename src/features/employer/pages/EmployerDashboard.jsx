import { useCallback, useEffect, useState } from "react";
import { getRecord, getRecords, removeRecord, saveRecord } from "../../../services/localData";
import { useAuth } from "../../auth/hooks/useAuth";
import { isCurrentJob } from "../../jobs/hooks/useJobs";
import { DashboardShell, PageMessage } from "../../../components/layout/DashboardShell";
import { DEFAULT_JOB_CATEGORIES } from "../../../constants/jobCategories";

const employerTabs = [
  ["overview", "Overview"],
  ["company", "Company profile"],
  ["jobs", "Manage jobs"],
  ["applicants", "Applicants"],
];

function EmployerDashboard({ onNavigate }) {
  const { user, profile, logout } = useAuth();
  const [tab, setTab] = useState("overview");
  const [company, setCompany] = useState({});
  const [categoryOptions, setCategoryOptions] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [editingJob, setEditingJob] = useState(null);
  const [jobForm, setJobForm] = useState({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    try {
      setCompany(getRecord("companies", user.uid) || {});
      setJobs(getRecords("jobs").filter((item) => item.employerId === user.uid));
      setApplications(getRecords("applications").filter((item) => item.employerId === user.uid));
      setCategoryOptions(getRecords("categories").map((item) => item.name).filter(Boolean));
    } catch (loadError) {
      setError(loadError.message || "Unable to load your employer workspace.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  function setCompanyField(field, value) {
    setCompany((current) => ({ ...current, [field]: value }));
  }

  async function saveCompany(event) {
    event.preventDefault();
    if (company.website && !company.website.startsWith("https://")) {
      setError("Use an HTTPS company website URL.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      saveRecord("companies", user.uid, {
        ...company,
        ownerId: user.uid,
        contactEmail: company.contactEmail || user.email,
        isPublic: true,
        updatedAt: new Date().toISOString(),
      }, { merge: true });
      setMessage("Company profile updated.");
      await refresh();
    } catch (saveError) {
      setError(saveError.message || "Unable to save company profile.");
    } finally {
      setBusy(false);
    }
  }

  async function uploadCompanyLogo(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!company.name?.trim()) {
      setError("Enter your company name before uploading a logo.");
      event.target.value = "";
      return;
    }
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size >= 2 * 1024 * 1024) {
      setError("Choose a PNG, JPEG, or WebP logo smaller than 2 MB.");
      event.target.value = "";
      return;
    }
    setBusy(true);
    setError("");
    try {
      const logoFileName = file.name;
      saveRecord("companies", user.uid, {
        ...company,
        ownerId: user.uid,
        logoFileName,
        logoUrl: "",
        isPublic: true,
        updatedAt: new Date().toISOString(),
      }, { merge: true });
      setCompany((current) => ({ ...current, logoFileName, logoUrl: "" }));
      setMessage("Logo selected for this demo. The file was not uploaded or saved.");
    } catch (uploadError) {
      setError(uploadError.message || "Unable to upload the company logo.");
    } finally {
      setBusy(false);
      event.target.value = "";
    }
  }

  function startNewJob() {
    setEditingJob(null);
    setJobForm({
      title: "", description: "", responsibilities: "", requirements: "",
      qualifications: "", skills: "", type: "Internship", location: "",
      category: "Development", salary: "", deadline: "", applicationUrl: "",
    });
    setTab("jobs");
  }

  function startEditJob(job) {
    setEditingJob(job.id);
    setJobForm({
      ...job,
      responsibilities: (job.responsibilities || []).join("\n"),
      requirements: (job.requirements || []).join("\n"),
      qualifications: (job.qualifications || []).join("\n"),
      skills: (job.skills || []).join(", "),
      salary: job.salary || "",
      deadline: job.deadline || "",
    });
  }

  async function saveJob(event) {
    event.preventDefault();
    if (!company.name?.trim()) {
      setError("Add your company name before creating a listing.");
      setTab("company");
      return;
    }
    if (company.website && !company.website.trim().startsWith("https://")) {
      setError("Use an HTTPS company website URL before creating a listing.");
      setTab("company");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    const payload = {
      title: jobForm.title.trim(),
      company: company.name.trim(),
      companyInitial: company.name.trim().charAt(0).toUpperCase(),
      companyDescription: company.description || "",
      companyWebsite: company.website || "",
      companyLogoUrl: company.logoUrl || "",
      description: jobForm.description.trim(),
      responsibilities: jobForm.responsibilities.split("\n").map((item) => item.trim()).filter(Boolean),
      requirements: jobForm.requirements.split("\n").map((item) => item.trim()).filter(Boolean),
      qualifications: jobForm.qualifications.split("\n").map((item) => item.trim()).filter(Boolean),
      skills: jobForm.skills.split(",").map((item) => item.trim()).filter(Boolean),
      location: jobForm.location.trim(),
      type: jobForm.type,
      category: jobForm.category,
      salary: jobForm.salary.trim() || null,
      deadline: jobForm.deadline || null,
      applicationUrl: jobForm.applicationUrl.trim(),
      sourceUrl: company.website || jobForm.applicationUrl.trim(),
      kind: "employer",
      employerId: user.uid,
      status: "approved",
      updatedAt: new Date().toISOString(),
    };
    try {
      if (editingJob) {
        saveRecord("jobs", editingJob, payload, { merge: true });
        setMessage("Listing updated in this browser demo.");
      } else {
        const jobId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        saveRecord("jobs", jobId, { ...payload, createdAt: new Date().toISOString() });
        setMessage("Listing published in this browser demo.");
      }
      setEditingJob(null);
      await refresh();
    } catch (saveError) {
      setError(saveError.message || "Unable to save this listing.");
    } finally {
      setBusy(false);
    }
  }

  async function removeJob(job) {
    if (!window.confirm(`Delete "${job.title}"? This will not remove application history.`)) return;
    try {
      removeRecord("jobs", job.id);
      setJobs((current) => current.filter((item) => item.id !== job.id));
    } catch (deleteError) {
      setError(deleteError.message || "Unable to delete this listing.");
    }
  }

  async function changeApplicationStatus(application, status) {
    setError("");
    try {
      saveRecord("applications", application.id, {
        status,
        updatedAt: new Date().toISOString(),
      }, { merge: true });
      setApplications((current) => current.map((item) => item.id === application.id ? { ...item, status } : item));
    } catch (statusError) {
      setError(statusError.message || "Unable to update this application.");
    }
  }

  const approvedCount = jobs.filter((job) => job.status === "approved" && isCurrentJob(job)).length;
  const pendingCount = jobs.filter((job) => job.status === "pending").length;
  const jobsWithApplicants = jobs.map((job) => ({
    ...job,
    applicationCount: applications.filter((application) => application.jobId === job.id).length,
  }));

  return (
    <DashboardShell title={`Welcome, ${profile?.displayName || "Employer"}`} role="Employer" tabs={employerTabs} activeTab={tab} onTab={setTab} onNavigate={onNavigate} onLogout={logout}>
      {error && <PageMessage error>{error}</PageMessage>}
      {message && <PageMessage>{message}</PageMessage>}
      {loading ? <div className="portal-empty">Loading your workspace…</div> : (
        <>
          {tab === "overview" && (
            <>
              <div className="dashboard-stats">
                <article className="portal-stat"><span>Published listings</span><strong>{approvedCount}</strong></article>
                <article className="portal-stat"><span>Pending approval</span><strong>{pendingCount}</strong></article>
                <article className="portal-stat"><span>Total applicants</span><strong>{applications.length}</strong></article>
              </div>
              <div className="portal-section-heading"><div><span className="portal-kicker">EMPLOYER TOOLS</span><h2>Manage your opportunities</h2></div><button className="portal-primary-button" type="button" onClick={startNewJob}>＋ Create a listing</button></div>
              <JobManagementList jobs={jobsWithApplicants} onEdit={startEditJob} onRemove={removeJob} />
            </>
          )}
          {tab === "company" && (
            <form className="portal-card portal-form" onSubmit={saveCompany}>
              <span className="portal-kicker">COMPANY PROFILE</span><h2>Tell students about your organization</h2>
              <label className="portal-field">Company name<input required value={company.name || ""} onChange={(event) => setCompanyField("name", event.target.value)} /></label>
              <label className="portal-field">Company logo
                {company.logoFileName && <small>Selected file: {company.logoFileName}</small>}
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={uploadCompanyLogo} disabled={busy} />
                <small>PNG, JPEG, or WebP; less than 2 MB. Selection is local only; the file is not uploaded.</small>
              </label>
              <label className="portal-field">Industry<input value={company.industry || ""} onChange={(event) => setCompanyField("industry", event.target.value)} /></label>
              <label className="portal-field">Company description<textarea rows="5" maxLength="4000" value={company.description || ""} onChange={(event) => setCompanyField("description", event.target.value)} /></label>
              <label className="portal-field">Website<input type="url" placeholder="https://" value={company.website || ""} onChange={(event) => setCompanyField("website", event.target.value)} /></label>
              <label className="portal-field">Location<input value={company.location || ""} onChange={(event) => setCompanyField("location", event.target.value)} /></label>
              <label className="portal-field">Contact email<input type="email" value={company.contactEmail || user.email || ""} onChange={(event) => setCompanyField("contactEmail", event.target.value)} /></label>
              <button className="portal-primary-button" type="submit" disabled={busy}>{busy ? "Saving..." : "Save company profile"}</button>
            </form>
          )}
          {tab === "jobs" && (
            <>
              <div className="portal-section-heading"><div><span className="portal-kicker">JOB MANAGEMENT</span><h2>{editingJob ? "Edit listing" : "Your listings"}</h2></div><button className="portal-primary-button" type="button" onClick={startNewJob}>＋ Create a listing</button></div>
              {jobForm.title !== undefined && (
                <form className="portal-card portal-form" onSubmit={saveJob}>
                  <label className="portal-field">Job title<input required minLength="3" maxLength="140" value={jobForm.title} onChange={(event) => setJobForm({ ...jobForm, title: event.target.value })} /></label>
                  <label className="portal-field">Description<textarea required minLength="20" maxLength="6000" rows="5" value={jobForm.description} onChange={(event) => setJobForm({ ...jobForm, description: event.target.value })} /></label>
                  <label className="portal-field">Responsibilities <small>One per line.</small><textarea rows="3" value={jobForm.responsibilities} onChange={(event) => setJobForm({ ...jobForm, responsibilities: event.target.value })} /></label>
                  <label className="portal-field">Requirements <small>One per line.</small><textarea rows="3" value={jobForm.requirements} onChange={(event) => setJobForm({ ...jobForm, requirements: event.target.value })} /></label>
                  <label className="portal-field">Qualifications <small>One per line.</small><textarea rows="3" value={jobForm.qualifications} onChange={(event) => setJobForm({ ...jobForm, qualifications: event.target.value })} /></label>
                  <label className="portal-field">Skills <small>Separate with commas.</small><input value={jobForm.skills} onChange={(event) => setJobForm({ ...jobForm, skills: event.target.value })} /></label>
                  <div className="portal-form-grid">
                    <label className="portal-field">Type<select value={jobForm.type} onChange={(event) => setJobForm({ ...jobForm, type: event.target.value })}><option>Internship</option><option>Full-time</option><option>Part-time</option><option>Contract</option></select></label>
                    <label className="portal-field">Category<select value={jobForm.category} onChange={(event) => setJobForm({ ...jobForm, category: event.target.value })}>{Array.from(new Set([...DEFAULT_JOB_CATEGORIES, ...categoryOptions])).map((category) => <option key={category}>{category}</option>)}</select></label>
                    <label className="portal-field">Location<input required value={jobForm.location} onChange={(event) => setJobForm({ ...jobForm, location: event.target.value })} /></label>
                    <label className="portal-field">Salary / stipend<input value={jobForm.salary} onChange={(event) => setJobForm({ ...jobForm, salary: event.target.value })} /></label>
                    <label className="portal-field">Application deadline<input type="date" value={jobForm.deadline} onChange={(event) => setJobForm({ ...jobForm, deadline: event.target.value })} /></label>
                    <label className="portal-field">Application URL<input type="url" required pattern="https://.*" title="Enter an HTTPS application URL." placeholder="https://" value={jobForm.applicationUrl} onChange={(event) => setJobForm({ ...jobForm, applicationUrl: event.target.value })} /></label>
                  </div>
                  <div className="portal-form-actions"><button className="portal-primary-button" disabled={busy}>{busy ? "Saving..." : editingJob ? "Save and resubmit for review" : "Submit for approval"}</button><button className="portal-secondary-button" type="button" onClick={() => { setEditingJob(null); setJobForm({}); }}>Cancel</button></div>
                </form>
              )}
              <JobManagementList jobs={jobsWithApplicants} onEdit={startEditJob} onRemove={removeJob} />
            </>
          )}
          {tab === "applicants" && (
            <section className="portal-section">
              <div className="portal-section-heading"><div><span className="portal-kicker">APPLICATIONS</span><h2>Review applicants</h2></div></div>
              {!applications.length ? <div className="portal-empty">Applicants will appear when students apply to your approved listings.</div> : (
                <div className="portal-record-list">
                  {applications.map((application) => (
                    <article className="portal-record applicant-record" key={application.id}>
                      <span className="portal-company-mark">{application.studentName?.charAt(0) || "S"}</span>
                      <div className="portal-record-copy"><strong>{application.studentName || "Student applicant"}</strong><span>{application.jobTitle} · {application.company}</span><small>{application.studentEmail}</small></div>
                      {application.resumeName && <small>Resume selected by applicant: {application.resumeName}. File sharing is unavailable in this demo.</small>}
                      <label className="portal-field compact-field">Status<select value={application.status} onChange={(event) => changeApplicationStatus(application, event.target.value)}><option value="applied">Applied</option><option value="under-review">Under review</option><option value="shortlisted">Shortlisted</option><option value="rejected">Rejected</option><option value="accepted">Accepted</option></select></label>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </DashboardShell>
  );
}

function JobManagementList({ jobs, onEdit, onRemove }) {
  if (!jobs.length) return <div className="portal-empty">You have no job listings yet. Create one when your company profile is ready.</div>;
  return (
    <div className="portal-record-list">
      {jobs.map((job) => (
        <article className="portal-record" key={job.id}>
          <span className={`portal-status status-${isCurrentJob(job) ? job.status : "expired"}`}>{isCurrentJob(job) ? job.status : "expired"}</span>
          <div className="portal-record-copy"><strong>{job.title}</strong><span>{job.location} · {job.type}</span><small>{job.applicationCount || 0} applicants</small></div>
          <button className="portal-secondary-button" type="button" onClick={() => onEdit(job)}>Edit</button>
          <button className="portal-text-button danger-text" type="button" onClick={() => onRemove(job)}>Delete</button>
        </article>
      ))}
    </div>
  );
}


export default EmployerDashboard;