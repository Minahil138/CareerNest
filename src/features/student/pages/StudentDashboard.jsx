import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../../auth/hooks/useAuth";
import { DashboardShell, PageMessage } from "../../../components/layout/DashboardShell";
import { useJobs } from "../../jobs/hooks/useJobs";
import { getStoredFile, putStoredFile, removeStoredFile } from "../../../services/fileStorage";
import CompanyLogo from "../../jobs/components/CompanyLogo";
import { getExternalAvailability, getStatusLabel } from "../../jobs/services/jobStatus";
import { studentApi } from "../../../services/careernestApi";
import DashboardPagination from "../../../components/layout/DashboardPagination";

const studentTabs = [
  ["overview", "Overview"],
  ["profile", "My profile"],
  ["saved", "Saved jobs"],
  ["applications", "My applications"],
];

function StudentDashboard({ onNavigate }) {
  const { user, profile, updateUserProfile, logout } = useAuth();
  const { jobs } = useJobs();
  const userId = user?.uid;
  const [tab, setTab] = useState("overview");
  const [savedRecords, setSavedRecords] = useState([]);
  const [applications, setApplications] = useState([]);
  const [recentApplications, setRecentApplications] = useState([]);
  const [savedPagination, setSavedPagination] = useState({ page: 1, pageSize: 10, total: 0, totalPages: 0 });
  const [applicationPagination, setApplicationPagination] = useState({ page: 1, pageSize: 10, total: 0, totalPages: 0 });
  const [savedPage, setSavedPage] = useState(1);
  const [savedPageSize, setSavedPageSize] = useState(10);
  const [applicationPage, setApplicationPage] = useState(1);
  const [applicationPageSize, setApplicationPageSize] = useState(10);
  const [applicationSearch, setApplicationSearch] = useState("");
  const [applicationStatus, setApplicationStatus] = useState("");
  const [form, setForm] = useState({});
  const [savedLoading, setSavedLoading] = useState(true);
  const [applicationsLoading, setApplicationsLoading] = useState(true);
  const [savedOwnerId, setSavedOwnerId] = useState(null);
  const [applicationsOwnerId, setApplicationsOwnerId] = useState(null);
  const loading = !userId || savedOwnerId !== userId || applicationsOwnerId !== userId;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [resumeFile, setResumeFile] = useState(null);
  const [saveState, setSaveState] = useState("idle");

  const savedJobs = useMemo(() => {
    const availableJobs = new Map(jobs.map((job) => [job.id, job]));
    return savedRecords
      .map((record) => availableJobs.get(record.job_snapshot?.id || record.job_id)
        || (record.job_snapshot ? { ...record.job_snapshot, isUnavailable: true } : null))
      .filter(Boolean);
  }, [jobs, savedRecords]);

  const mapApplication = useCallback((application) => ({
    id: application.id,
    jobId: application.job_snapshot?.id || application.job_id,
    jobSnapshot: application.job_snapshot,
    studentId: application.job_hunter_id,
    employerId: application.employer_id,
    jobTitle: application.job_title,
    company: application.company,
    studentName: application.student_name,
    studentEmail: application.student_email,
    resumeName: application.resume_name,
    resumePath: application.resume_path,
    status: application.status,
    createdAt: application.created_at,
    updatedAt: application.updated_at,
  }), []);

  useEffect(() => {
    setForm({
      displayName: profile?.displayName || "",
      phone: profile?.phone || "",
      education: profile?.education || "",
      skills: (profile?.skills || []).join(", "),
      interests: (profile?.interests || []).join(", "),
    });
  }, [profile]);

  useEffect(() => {
    setSavedRecords([]);
    setApplications([]);
    setRecentApplications([]);
    setSavedPagination({ page: 1, pageSize: 10, total: 0, totalPages: 0 });
    setApplicationPagination({ page: 1, pageSize: 10, total: 0, totalPages: 0 });
    setSavedPage(1);
    setApplicationPage(1);
    setSavedOwnerId(null);
    setApplicationsOwnerId(null);
    setError("");
  }, [userId]);

  useEffect(() => {
    if (!userId) return undefined;
    const controller = new AbortController();
    setSavedLoading(true);
    const timer = window.setTimeout(() => {
      studentApi.getSavedJobs({ page: savedPage, pageSize: savedPageSize }, { signal: controller.signal })
        .then((result) => {
          if (controller.signal.aborted) return;
          setSavedRecords(result.items || []);
          setSavedPagination({
            page: result.page,
            pageSize: result.pageSize,
            total: result.total,
            totalPages: result.totalPages,
          });
        })
        .catch((loadError) => {
          if (!controller.signal.aborted && loadError.name !== "AbortError") {
            setError(loadError.message || "Unable to load saved jobs.");
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setSavedLoading(false);
            setSavedOwnerId(userId);
          }
        });
    }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [userId, savedPage, savedPageSize]);

  useEffect(() => {
    if (!userId) return undefined;
    const controller = new AbortController();
    setApplicationsLoading(true);
    const timer = window.setTimeout(() => {
      studentApi.getApplications({
        page: applicationPage,
        pageSize: applicationPageSize,
        search: applicationSearch,
        status: applicationStatus,
      }, { signal: controller.signal })
        .then((result) => {
          if (controller.signal.aborted) return;
          const mapped = (result.items || []).map(mapApplication);
          setApplications(mapped);
          setApplicationPagination({
            page: result.page,
            pageSize: result.pageSize,
            total: result.total,
            totalPages: result.totalPages,
          });
          if (applicationPage === 1 && !applicationSearch && !applicationStatus) {
            setRecentApplications(mapped.slice(0, 3));
          }
        })
        .catch((loadError) => {
          if (!controller.signal.aborted && loadError.name !== "AbortError") {
            setError(loadError.message || "Unable to load your applications.");
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setApplicationsLoading(false);
            setApplicationsOwnerId(userId);
          }
        });
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [userId, applicationPage, applicationPageSize, applicationSearch, applicationStatus, mapApplication]);

  useEffect(() => {
    if (!user) return undefined;
    let photoObjectUrl = "";
    Promise.all([
      getStoredFile(`profile-photo:${user.uid}`),
      getStoredFile(`resume:${user.uid}`),
    ]).then(([photo, resume]) => {
      if (photo instanceof Blob) {
        photoObjectUrl = URL.createObjectURL(photo);
        setPhotoUrl(photoObjectUrl);
      } else {
        setPhotoUrl("");
      }
      setResumeFile(resume instanceof Blob ? resume : null);
    }).catch(() => {
      setPhotoUrl("");
      setResumeFile(null);
    });
    return () => {
      if (photoObjectUrl) URL.revokeObjectURL(photoObjectUrl);
    };
  }, [user, profile?.photoFileName, profile?.resumeName]);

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
      const updatedProfile = await updateUserProfile({
        ...form,
        skills: form.skills.split(",").map((item) => item.trim()).filter(Boolean),
        interests: form.interests.split(",").map((item) => item.trim()).filter(Boolean),
      });
      setForm({
        displayName: updatedProfile?.displayName || form.displayName,
        phone: updatedProfile?.phone ?? form.phone,
        education: updatedProfile?.education ?? form.education,
        skills: (updatedProfile?.skills || []).join(", "),
        interests: (updatedProfile?.interests || []).join(", "),
      });
      setMessage("Your profile has been updated.");
      setSaveState("saved");
      window.setTimeout(() => setSaveState("idle"), 1800);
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
      await putStoredFile(`resume:${user.uid}`, file);
      await updateUserProfile({ resumeName: file.name, resumeType: file.type, resumeSize: file.size });
      setResumeFile(file);
      setMessage("Resume uploaded and saved locally.");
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
      await putStoredFile(`profile-photo:${user.uid}`, file);
      await updateUserProfile({ photoFileName: file.name, photoURL: "" });
      const objectUrl = URL.createObjectURL(file);
      setPhotoUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return objectUrl;
      });
      setMessage("Profile picture updated successfully.");
    } catch (uploadError) {
      setError(uploadError.message || "Unable to upload your profile picture.");
    } finally {
      setBusy(false);
      event.target.value = "";
    }
  }

  async function removeResume() {
    if (!window.confirm("Remove the uploaded resume from this local account?")) return;
    try {
      await removeStoredFile(`resume:${user.uid}`);
      await updateUserProfile({ resumeName: "", resumeType: "", resumeSize: null });
      setResumeFile(null);
      setMessage("Resume removed.");
    } catch (removeError) {
      setError(removeError.message || "Unable to remove the resume.");
    }
  }

  async function removeProfilePicture() {
    if (!window.confirm("Remove your profile picture?")) return;
    try {
      await removeStoredFile(`profile-photo:${user.uid}`);
      await updateUserProfile({ photoFileName: "", photoURL: "" });
      setPhotoUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return "";
      });
      setMessage("Profile picture removed.");
    } catch (removeError) {
      setError(removeError.message || "Unable to remove the profile picture.");
    }
  }

  async function removeSaved(jobId) {
    try {
      await studentApi.removeSavedJob(jobId);
      setSavedRecords((current) => current.filter((record) => (
        (record.job_snapshot?.id || record.job_id) !== jobId
      )));
      setSavedPagination((current) => ({ ...current, total: Math.max(0, current.total - 1) }));
      if (savedPage > 1 && savedRecords.length === 1) setSavedPage((current) => current - 1);
    } catch (removeError) {
      setError(removeError.message || "Unable to remove the saved job.");
    }
  }

  const profilePercent = Math.round(
    [profile?.displayName, profile?.phone, profile?.education, profile?.skills?.length, profile?.resumeName]
      .filter(Boolean).length / 5 * 100
  );

  return (
    <DashboardShell title={`Welcome, ${profile?.displayName || "there"}`} role="Job Hunter" tabs={studentTabs} activeTab={tab} onTab={setTab} onNavigate={onNavigate} onLogout={logout}>
      {error && <PageMessage error>{error}</PageMessage>}
      {message && <PageMessage>{message}</PageMessage>}
      {loading ? <div className="portal-empty">Loading your workspace…</div> : (
        <>
          {tab === "overview" && (
            <>
              <div className="dashboard-stats">
                <article className="portal-stat"><span>Profile completion</span><strong>{profilePercent}%</strong></article>
                <article className="portal-stat"><span>Saved jobs</span><strong>{savedPagination.total}</strong></article>
                <article className="portal-stat"><span>Applications tracked</span><strong>{applicationPagination.total}</strong></article>
              </div>
              <section className="portal-section">
                <div className="portal-section-heading"><div><span className="portal-kicker">FOR YOUR NEXT STEP</span><h2>Recommended opportunities</h2></div><button className="portal-text-button" type="button" onClick={() => onNavigate("jobs")}>Browse all →</button></div>
                <OpportunityList jobs={recommended} onDetails={(job) => onNavigate("job-details", job.id)} empty="Add skills and interests to your profile for more relevant matches." />
              </section>
              <section className="portal-section">
                <div className="portal-section-heading"><div><span className="portal-kicker">RECENT ACTIVITY</span><h2>Latest applications</h2></div><button className="portal-text-button" type="button" onClick={() => setTab("applications")}>View tracker →</button></div>
                <ApplicationList applications={recentApplications} onNavigate={onNavigate} />
              </section>
            </>
          )}
          {tab === "profile" && (
            <form className="portal-card portal-form" onSubmit={saveProfile}>
              <span className="portal-kicker">YOUR PROFILE</span><h2>Build your job hunter profile</h2>
              <label className="portal-field">Full name<input required minLength="2" maxLength="100" value={form.displayName || ""} onChange={(event) => setForm({ ...form, displayName: event.target.value })} /></label>
              <label className="portal-field">Email address<input value={user.email || ""} disabled /></label>
              <label className="portal-field">Profile picture
                {photoUrl
                  ? <img className="portal-upload-preview" src={photoUrl} alt="Your profile" />
                  : <span className="portal-upload-placeholder">{(profile?.displayName || "Job Hunter").charAt(0).toUpperCase()}</span>}
                {profile?.photoFileName && <small>Uploaded file: {profile.photoFileName}</small>}
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={uploadProfilePicture} disabled={busy} />
                <small>PNG, JPEG, or WebP; less than 2 MB. Stored locally in this browser.</small>
                {profile?.photoFileName && <button className="portal-text-button danger-text" type="button" onClick={removeProfilePicture}>Remove profile picture</button>}
              </label>
              <label className="portal-field">Phone<input type="tel" value={form.phone || ""} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label>
              <label className="portal-field">Education<input value={form.education || ""} placeholder="Degree, institution, graduation year" onChange={(event) => setForm({ ...form, education: event.target.value })} /></label>
              <label className="portal-field">Skills <small>Separate items with commas.</small><textarea rows="3" value={form.skills || ""} onChange={(event) => setForm({ ...form, skills: event.target.value })} /></label>
              <label className="portal-field">Career interests <small>Separate items with commas.</small><textarea rows="3" value={form.interests || ""} onChange={(event) => setForm({ ...form, interests: event.target.value })} /></label>
              <div className="portal-field">
                Resume
                {profile?.resumeName && <p className="portal-success"><span aria-hidden="true">{profile.resumeName.toLowerCase().endsWith(".pdf") ? "PDF" : "DOC"}</span> {profile.resumeName}</p>}
                <input type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={uploadResume} disabled={busy} />
                <small>PDF or DOCX, less than 5 MB. Stored locally in this browser.</small>
                {resumeFile && <button className="portal-text-button danger-text" type="button" onClick={removeResume}>Remove resume</button>}
              </div>
              <button className={`portal-primary-button save-state-${saveState}`} type="submit" disabled={busy}>{saveState === "saved" ? "✓ Saved!" : busy ? "Saving..." : "Save profile"}</button>
            </form>
          )}
          {tab === "saved" && (
            <section className="portal-section">
              <div className="portal-section-heading"><div><span className="portal-kicker">YOUR SHORTLIST</span><h2>Saved opportunities</h2></div></div>
              {savedLoading && <p className="portal-list-loading">Loading saved jobs…</p>}
              <OpportunityList jobs={savedJobs} onDetails={(job) => onNavigate("job-details", job.id)} onRemove={removeSaved} empty="Saved opportunities will appear here." />
              <DashboardPagination
                {...savedPagination}
                page={savedPage}
                pageSize={savedPageSize}
                onPage={setSavedPage}
                onPageSizeChange={(pageSize) => { setSavedPage(1); setSavedPageSize(pageSize); }}
                disabled={savedLoading}
              />
            </section>
          )}
          {tab === "applications" && (
            <section className="portal-section">
              <div className="portal-section-heading"><div><span className="portal-kicker">KEEP YOUR MOMENTUM</span><h2>Application tracker</h2></div></div>
              <div className="portal-list-filters">
                <label className="portal-field">Search applications
                  <input value={applicationSearch} onChange={(event) => { setApplicationPage(1); setApplicationSearch(event.target.value); }} placeholder="Job title or company" />
                </label>
                <label className="portal-field">Status
                  <select value={applicationStatus} onChange={(event) => { setApplicationPage(1); setApplicationStatus(event.target.value); }}>
                    <option value="">All statuses</option>
                    <option value="submitted">Applied</option>
                    <option value="under_review">Under review</option>
                    <option value="shortlisted">Shortlisted</option>
                    <option value="interview">Interview</option>
                    <option value="accepted">Accepted</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </label>
              </div>
              {applicationsLoading && <p className="portal-list-loading">Loading applications…</p>}
              {!applicationsLoading && <ApplicationList applications={applications} onNavigate={onNavigate} />}
              <DashboardPagination
                {...applicationPagination}
                page={applicationPage}
                pageSize={applicationPageSize}
                onPage={setApplicationPage}
                onPageSizeChange={(pageSize) => { setApplicationPage(1); setApplicationPageSize(pageSize); }}
                disabled={applicationsLoading}
              />
            </section>
          )}
        </>
      )}
    </DashboardShell>
  );
}

function OpportunityList({ jobs, onDetails, onRemove, empty }) {
  if (!jobs.length) return <div className="portal-empty">{empty}</div>;
  return (
    <div className="portal-record-list">
      {jobs.map((job) => {
        const status = job.kind === "external" ? getExternalAvailability(job) : "active";
        const disabled = job.kind === "external" && ["closed", "expired", "unavailable"].includes(status);
        return (
        <article className="portal-record" key={job.id}>
          <CompanyLogo src={job.companyLogoUrl} name={job.company} imageClassName="portal-company-mark external-company-logo" placeholderClassName="portal-company-mark" />
          <div className="portal-record-copy"><strong>{job.title}</strong><span>{job.company} · {job.location}</span><small>{job.type || "Employment type not specified"} · {job.kind === "external" ? getStatusLabel(status) : job.status}</small></div>
          <button className="portal-secondary-button" type="button" onClick={() => onDetails(job)}>Details</button>
          {job.applicationUrl && !disabled && <a className="portal-secondary-button" href={job.applicationUrl} target="_blank" rel="noreferrer">Original posting ↗</a>}
          {disabled && <span className="portal-status">{getStatusLabel(status)}</span>}
          {onRemove && <button className="portal-text-button" type="button" onClick={() => onRemove(job.id)}>Remove</button>}
        </article>
        );
      })}
    </div>
  );
}

function ApplicationList({ applications, onNavigate }) {
  if (!applications.length) return <div className="portal-empty">When you apply on an employer's site, mark it as applied from the job details page to track it here.</div>;
  const statusLabels = {
    submitted: "Applied",
    applied: "Applied",
    under_review: "Under review",
    "under-review": "Under review",
    shortlisted: "Shortlisted",
    interview: "Interview",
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
