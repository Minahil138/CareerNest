import { useCallback, useEffect, useMemo, useState } from "react";
import { getRecords } from "../../../services/localData";
import { useAuth } from "../../auth/hooks/useAuth";
import { DashboardShell, PageMessage } from "../../../components/layout/DashboardShell";
import { useJobs } from "../../jobs/hooks/useJobs";
import {
  getSavedJobsForUser,
  removeSavedJobForUser,
} from "../../jobs/services/savedJobs";

const studentTabs = [
  ["overview", "Overview"],
  ["profile", "My profile"],
  ["saved", "Saved jobs"],
  ["applications", "My applications"],
];

function StudentDashboard({ onNavigate }) {
  const { user, profile, updateUserProfile, logout } = useAuth();
  const { jobs } = useJobs();
  const [tab, setTab] = useState("overview");
  const [savedJobs, setSavedJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [form, setForm] = useState({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    try {
      const availableJobs = new Map(jobs.map((job) => [job.id, job]));
      const saved = getSavedJobsForUser(user.uid)
        .map((record) => availableJobs.get(record.jobId) || null);
      setSavedJobs(saved.filter(Boolean));
      setApplications(getRecords("applications").filter((item) => item.studentId === user.uid));
    } catch (loadError) {
      setError(loadError.message || "Unable to load your dashboard data.");
    } finally {
      setLoading(false);
    }
  }, [user, jobs]);

  useEffect(() => {
    setForm({
      displayName: profile?.displayName || "",
      phone: profile?.phone || "",
      education: profile?.education || "",
      skills: (profile?.skills || []).join(", "),
      interests: (profile?.interests || []).join(", "),
    });
    refresh();
  }, [profile, refresh]);

  const recommended = useMemo(() => {
    const interests = [...(profile?.skills || []), ...(profile?.interests || [])].map((item) => item.toLowerCase());
    const savedIds = new Set(savedJobs.map((job) => job.id));
    const appliedIds = new Set(applications.map((application) => application.jobId));
    const matches = jobs.filter((job) => {
      if (savedIds.has(job.id) || appliedIds.has(job.id)) return false;
      const searchable = `${job.title} ${job.category} ${(job.skills || []).join(" ")}`.toLowerCase();
      return !interests.length || interests.some((interest) => searchable.includes(interest));
    });
    return matches.slice(0, 3);
  }, [jobs, profile, savedJobs, applications]);

  async function saveProfile(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await updateUserProfile({
        ...form,
        skills: form.skills.split(",").map((item) => item.trim()).filter(Boolean),
        interests: form.interests.split(",").map((item) => item.trim()).filter(Boolean),
      });
      setMessage("Your profile has been updated.");
    } catch (saveError) {
      setError(saveError.message || "Unable to save your profile.");
    } finally {
      setBusy(false);
    }
  }

  async function uploadResume(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    setMessage("");
    const allowed = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];
    if (!allowed.includes(file.type) || file.size >= 5 * 1024 * 1024) {
      setError("Choose a PDF or DOCX resume smaller than 5 MB.");
      event.target.value = "";
      return;
    }
    setBusy(true);
    try {
      await updateUserProfile({ resumeName: file.name });
      setMessage("Resume selected for this demo. The file was not uploaded or saved.");
    } catch (uploadError) {
      setError(uploadError.message || "Unable to upload your resume.");
    } finally {
      setBusy(false);
      event.target.value = "";
    }
  }

  async function uploadProfilePicture(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size >= 2 * 1024 * 1024) {
      setError("Choose a PNG, JPEG, or WebP profile picture smaller than 2 MB.");
      event.target.value = "";
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await updateUserProfile({ photoFileName: file.name, photoURL: "" });
      setMessage("Picture selected for this demo. The file was not uploaded or saved.");
    } catch (uploadError) {
      setError(uploadError.message || "Unable to upload your profile picture.");
    } finally {
      setBusy(false);
      event.target.value = "";
    }
  }

  async function removeSaved(jobId) {
    try {
      removeSavedJobForUser(user.uid, jobId);
      setSavedJobs((current) => current.filter((job) => job.id !== jobId));
    } catch (removeError) {
      setError(removeError.message || "Unable to remove the saved job.");
    }
  }

  const profilePercent = Math.round(
    [profile?.displayName, profile?.phone, profile?.education, profile?.skills?.length, profile?.resumeName]
      .filter(Boolean).length / 5 * 100
  );

  return (
    <DashboardShell title={`Welcome, ${profile?.displayName || "there"}`} role="Student" tabs={studentTabs} activeTab={tab} onTab={setTab} onNavigate={onNavigate} onLogout={logout}>
      {error && <PageMessage error>{error}</PageMessage>}
      {message && <PageMessage>{message}</PageMessage>}
      {loading ? <div className="portal-empty">Loading your workspace…</div> : (
        <>
          {tab === "overview" && (
            <>
              <div className="dashboard-stats">
                <article className="portal-stat"><span>Profile completion</span><strong>{profilePercent}%</strong></article>
                <article className="portal-stat"><span>Saved jobs</span><strong>{savedJobs.length}</strong></article>
                <article className="portal-stat"><span>Applications tracked</span><strong>{applications.length}</strong></article>
              </div>
              <section className="portal-section">
                <div className="portal-section-heading"><div><span className="portal-kicker">FOR YOUR NEXT STEP</span><h2>Recommended opportunities</h2></div><button className="portal-text-button" type="button" onClick={() => onNavigate("jobs")}>Browse all →</button></div>
                <OpportunityList jobs={recommended} onDetails={(job) => onNavigate("job-details", job.id)} empty="Add skills and interests to your profile for more relevant matches." />
              </section>
              <section className="portal-section">
                <div className="portal-section-heading"><div><span className="portal-kicker">RECENT ACTIVITY</span><h2>Latest applications</h2></div><button className="portal-text-button" type="button" onClick={() => setTab("applications")}>View tracker →</button></div>
                <ApplicationList applications={applications.slice(0, 3)} onNavigate={onNavigate} />
              </section>
            </>
          )}
          {tab === "profile" && (
            <form className="portal-card portal-form" onSubmit={saveProfile}>
              <span className="portal-kicker">YOUR PROFILE</span><h2>Build your student profile</h2>
              <label className="portal-field">Full name<input required minLength="2" maxLength="100" value={form.displayName || ""} onChange={(event) => setForm({ ...form, displayName: event.target.value })} /></label>
              <label className="portal-field">Email address<input value={user.email || ""} disabled /></label>
              <label className="portal-field">Profile picture
                {profile?.photoFileName && <small>Selected file: {profile.photoFileName}</small>}
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={uploadProfilePicture} disabled={busy} />
                <small>PNG, JPEG, or WebP; less than 2 MB. Selection is local only; the file is not uploaded.</small>
              </label>
              <label className="portal-field">Phone<input type="tel" value={form.phone || ""} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label>
              <label className="portal-field">Education<input value={form.education || ""} placeholder="Degree, institution, graduation year" onChange={(event) => setForm({ ...form, education: event.target.value })} /></label>
              <label className="portal-field">Skills <small>Separate items with commas.</small><textarea rows="3" value={form.skills || ""} onChange={(event) => setForm({ ...form, skills: event.target.value })} /></label>
              <label className="portal-field">Career interests <small>Separate items with commas.</small><textarea rows="3" value={form.interests || ""} onChange={(event) => setForm({ ...form, interests: event.target.value })} /></label>
              <div className="portal-field">
                Resume
                {profile?.resumeName && <p className="portal-success">Selected file: {profile.resumeName}</p>}
                <input type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={uploadResume} disabled={busy} />
                <small>PDF or DOCX, less than 5 MB. Selection is local only; the file is not uploaded or shared.</small>
              </div>
              <button className="portal-primary-button" type="submit" disabled={busy}>{busy ? "Saving..." : "Save profile"}</button>
            </form>
          )}
          {tab === "saved" && <section className="portal-section"><div className="portal-section-heading"><div><span className="portal-kicker">YOUR SHORTLIST</span><h2>Saved opportunities</h2></div></div><OpportunityList jobs={savedJobs} onDetails={(job) => onNavigate("job-details", job.id)} onRemove={removeSaved} empty="Saved opportunities will appear here." /></section>}
          {tab === "applications" && <section className="portal-section"><div className="portal-section-heading"><div><span className="portal-kicker">KEEP YOUR MOMENTUM</span><h2>Application tracker</h2></div></div><ApplicationList applications={applications} onNavigate={onNavigate} /></section>}
        </>
      )}
    </DashboardShell>
  );
}

function OpportunityList({ jobs, onDetails, onRemove, empty }) {
  if (!jobs.length) return <div className="portal-empty">{empty}</div>;
  return (
    <div className="portal-record-list">
      {jobs.map((job) => (
        <article className="portal-record" key={job.id}>
          <span className="portal-company-mark">{job.companyInitial || job.company?.charAt(0)}</span>
          <div className="portal-record-copy"><strong>{job.title}</strong><span>{job.company} · {job.location}</span><small>{job.type} · {job.status}</small></div>
          <button className="portal-secondary-button" type="button" onClick={() => onDetails(job)}>Details</button>
          {onRemove && <button className="portal-text-button" type="button" onClick={() => onRemove(job.id)}>Remove</button>}
        </article>
      ))}
    </div>
  );
}

function ApplicationList({ applications, onNavigate }) {
  if (!applications.length) return <div className="portal-empty">When you apply on an employer's site, mark it as applied from the job details page to track it here.</div>;
  const statusLabels = {
    applied: "Applied",
    "under-review": "Under review",
    shortlisted: "Shortlisted",
    rejected: "Rejected",
    accepted: "Accepted",
  };
  return (
    <div className="portal-record-list">
      {applications.map((application) => (
        <article className="portal-record" key={application.id}>
          <span className="portal-company-mark">{application.company?.charAt(0) || "C"}</span>
          <div className="portal-record-copy"><strong>{application.jobTitle}</strong><span>{application.company}</span><small>{application.createdAt?.toDate ? application.createdAt.toDate().toLocaleDateString() : "Recently applied"}</small></div>
          <span className="portal-status">{statusLabels[application.status] || application.status}</span>
          <button className="portal-secondary-button" type="button" onClick={() => onNavigate("job-details", application.jobId)}>Details</button>
        </article>
      ))}
    </div>
  );
}

export default StudentDashboard;
