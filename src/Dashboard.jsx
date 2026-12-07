import { useCallback, useEffect, useMemo, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { deleteObject, getBlob, getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { db, storage } from "./firebase";
import { useAuth } from "./useAuth";
import { isCurrentJob, useJobs } from "./useJobs";
import "./Portal.css";

const studentTabs = [
  ["overview", "Overview"],
  ["profile", "My profile"],
  ["saved", "Saved jobs"],
  ["applications", "My applications"],
];
const employerTabs = [
  ["overview", "Overview"],
  ["company", "Company profile"],
  ["jobs", "Manage jobs"],
  ["applicants", "Applicants"],
];
const adminTabs = [
  ["overview", "Overview"],
  ["users", "Users"],
  ["employers", "Employers"],
  ["jobs", "Job listings"],
  ["categories", "Categories"],
  ["reports", "Reports"],
  ["settings", "Settings"],
];

function PageMessage({ children, error = false }) {
  return <p className={error ? "portal-error" : "portal-success"} role={error ? "alert" : "status"}>{children}</p>;
}

function DashboardShell({ title, role, tabs, activeTab, onTab, onNavigate, onLogout, children }) {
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
        {children}
      </section>
    </main>
  );
}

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
    if (!db || !user) return;
    setLoading(true);
    setError("");
    try {
      const [savedSnapshot, applicationSnapshot] = await Promise.all([
        getDocs(collection(db, "users", user.uid, "savedJobs")),
        getDocs(query(collection(db, "applications"), where("studentId", "==", user.uid))),
      ]);
      const availableJobs = new Map(jobs.map((job) => [job.id, job]));
      const saved = savedSnapshot.docs.map((savedDoc) => availableJobs.get(savedDoc.id) || null);
      setSavedJobs(saved.filter(Boolean));
      setApplications(applicationSnapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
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
      setError("Upload a PDF or DOCX resume smaller than 5 MB.");
      event.target.value = "";
      return;
    }
    setBusy(true);
    try {
      const extension = file.type === "application/pdf" ? "pdf" : "docx";
      const path = `resumes/${user.uid}/profile/resume-${Date.now()}.${extension}`;
      await uploadBytes(ref(storage, path), file, { contentType: file.type });
      const previousPath = profile?.resumePath;
      await updateUserProfile({ resumePath: path });
      if (previousPath) {
        try {
          await deleteObject(ref(storage, previousPath));
        } catch {
          setMessage("Resume uploaded. The previous file could not be removed; contact support if you want it deleted.");
          return;
        }
      }
      setMessage("Resume uploaded securely.");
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
      setError("Upload a PNG, JPEG, or WebP profile picture smaller than 2 MB.");
      event.target.value = "";
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const imageRef = ref(storage, `profile-pictures/${user.uid}/profile-${Date.now()}.${extension}`);
      await uploadBytes(imageRef, file, { contentType: file.type });
      await updateUserProfile({ photoURL: await getDownloadURL(imageRef) });
      setMessage("Profile picture updated.");
    } catch (uploadError) {
      setError(uploadError.message || "Unable to upload your profile picture.");
    } finally {
      setBusy(false);
      event.target.value = "";
    }
  }

  async function removeSaved(jobId) {
    try {
      await deleteDoc(doc(db, "users", user.uid, "savedJobs", jobId));
      setSavedJobs((current) => current.filter((job) => job.id !== jobId));
    } catch (removeError) {
      setError(removeError.message || "Unable to remove the saved job.");
    }
  }

  const profilePercent = Math.round(
    [profile?.displayName, profile?.phone, profile?.education, profile?.skills?.length, profile?.resumePath]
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
                {profile?.photoURL && <img className="student-profile-picture" src={profile.photoURL} alt="Your profile" />}
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={uploadProfilePicture} disabled={busy} />
                <small>PNG, JPEG, or WebP; less than 2 MB.</small>
              </label>
              <label className="portal-field">Phone<input type="tel" value={form.phone || ""} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label>
              <label className="portal-field">Education<input value={form.education || ""} placeholder="Degree, institution, graduation year" onChange={(event) => setForm({ ...form, education: event.target.value })} /></label>
              <label className="portal-field">Skills <small>Separate items with commas.</small><textarea rows="3" value={form.skills || ""} onChange={(event) => setForm({ ...form, skills: event.target.value })} /></label>
              <label className="portal-field">Career interests <small>Separate items with commas.</small><textarea rows="3" value={form.interests || ""} onChange={(event) => setForm({ ...form, interests: event.target.value })} /></label>
              <div className="portal-field">
                Resume
                {profile?.resumePath && <p className="portal-success">A resume is stored privately and can be shared with employers you apply to.</p>}
                <input type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={uploadResume} disabled={busy} />
                <small>PDF or DOCX, less than 5 MB. Only you, administrators, and employers you apply to can access it.</small>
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
    if (!db || !user) return;
    setLoading(true);
    setError("");
    try {
      const [companySnapshot, jobSnapshot, applicationSnapshot, categorySnapshot] = await Promise.all([
        getDoc(doc(db, "companies", user.uid)),
        getDocs(query(collection(db, "jobs"), where("employerId", "==", user.uid))),
        getDocs(query(collection(db, "applications"), where("employerId", "==", user.uid))),
        getDocs(collection(db, "categories")),
      ]);
      setCompany(companySnapshot.exists() ? companySnapshot.data() : {});
      setJobs(jobSnapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
      setApplications(applicationSnapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
      setCategoryOptions(categorySnapshot.docs.map((item) => item.data().name).filter(Boolean));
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
      await setDoc(doc(db, "companies", user.uid), {
        ...company,
        ownerId: user.uid,
        contactEmail: company.contactEmail || user.email,
        isPublic: true,
        updatedAt: serverTimestamp(),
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
      setError("Upload a PNG, JPEG, or WebP logo smaller than 2 MB.");
      event.target.value = "";
      return;
    }
    setBusy(true);
    setError("");
    try {
      const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const path = `company-logos/${user.uid}/logo-${Date.now()}.${extension}`;
      const logoRef = ref(storage, path);
      await uploadBytes(logoRef, file, { contentType: file.type });
      const logoUrl = await getDownloadURL(logoRef);
      await setDoc(doc(db, "companies", user.uid), {
        ...company,
        ownerId: user.uid,
        logoPath: path,
        logoUrl,
        isPublic: true,
        updatedAt: serverTimestamp(),
      }, { merge: true });
      setCompany((current) => ({ ...current, logoPath: path, logoUrl }));
      setMessage("Company logo uploaded.");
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
      status: "pending",
      updatedAt: serverTimestamp(),
    };
    try {
      if (editingJob) {
        await updateDoc(doc(db, "jobs", editingJob), payload);
        setMessage("Listing saved and sent back for admin review.");
      } else {
        await addDoc(collection(db, "jobs"), { ...payload, createdAt: serverTimestamp() });
        setMessage("Listing submitted for admin approval.");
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
      await deleteDoc(doc(db, "jobs", job.id));
      setJobs((current) => current.filter((item) => item.id !== job.id));
    } catch (deleteError) {
      setError(deleteError.message || "Unable to delete this listing.");
    }
  }

  async function changeApplicationStatus(application, status) {
    setError("");
    try {
      await updateDoc(doc(db, "applications", application.id), {
        status,
        updatedAt: serverTimestamp(),
      });
      setApplications((current) => current.map((item) => item.id === application.id ? { ...item, status } : item));
    } catch (statusError) {
      setError(statusError.message || "Unable to update this application.");
    }
  }

  async function downloadResume(application) {
    if (!application.resumePath) {
      setError("This applicant has not attached a resume.");
      return;
    }
    try {
      const file = await getBlob(ref(storage, application.resumePath));
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${application.studentName || "applicant"}-resume`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (downloadError) {
      setError(downloadError.message || "Unable to access this applicant's resume.");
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
                {company.logoPath && <small>Logo uploaded. Replace it by choosing another image.</small>}
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={uploadCompanyLogo} disabled={busy} />
                <small>PNG, JPEG, or WebP; less than 2 MB.</small>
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
                    <label className="portal-field">Category<select value={jobForm.category} onChange={(event) => setJobForm({ ...jobForm, category: event.target.value })}>{Array.from(new Set(["Development", "Design", "Data & AI", "Marketing", "Business", "Other", ...categoryOptions])).map((category) => <option key={category}>{category}</option>)}</select></label>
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
                      {application.resumePath && <button className="portal-secondary-button" type="button" onClick={() => downloadResume(application)}>Download resume</button>}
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
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const refresh = useCallback(async () => {
    if (!db || !user) return;
    setLoading(true);
    setError("");
    try {
      const [userSnapshot, companySnapshot, jobSnapshot, applicationSnapshot, categorySnapshot, reportSnapshot, settingsSnapshot] = await Promise.all([
        getDocs(collection(db, "users")),
        getDocs(collection(db, "companies")),
        getDocs(collection(db, "jobs")),
        getDocs(collection(db, "applications")),
        getDocs(collection(db, "categories")),
        getDocs(collection(db, "reports")),
        getDoc(doc(db, "settings", "platform")),
      ]);
      setUsers(userSnapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
      setCompanies(companySnapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
      setJobs(jobSnapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
      setApplications(applicationSnapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
      setCategories(categorySnapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
      setReports(reportSnapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
      if (settingsSnapshot.exists()) setSettings((current) => ({ ...current, ...settingsSnapshot.data() }));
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
      await updateDoc(doc(db, "users", userId), { status, updatedAt: serverTimestamp() });
      setUsers((current) => current.map((item) => item.id === userId ? { ...item, status } : item));
      const managedEmployer = users.find((item) => item.id === userId && item.role === "employer");
      if (managedEmployer && status === "suspended") {
        const employerJobs = await getDocs(query(collection(db, "jobs"), where("employerId", "==", userId)));
        await Promise.all(employerJobs.docs
          .filter((job) => job.data().status === "approved")
          .map((job) => updateDoc(job.ref, { status: "pending", updatedAt: serverTimestamp() })));
        setJobs((current) => current.map((job) => job.employerId === userId && job.status === "approved" ? { ...job, status: "pending" } : job));
      }
    } catch (updateError) {
      setError(updateError.message || "Unable to update user status.");
    }
  }

  async function updateJobStatus(job, status) {
    try {
      await updateDoc(doc(db, "jobs", job.id), { status, reviewedAt: serverTimestamp(), reviewedBy: user.uid });
      setJobs((current) => current.map((item) => item.id === job.id ? { ...item, status } : item));
      setMessage(`"${job.title}" marked ${status}.`);
    } catch (updateError) {
      setError(updateError.message || "Unable to review this job.");
    }
  }

  async function reverifyJob(job) {
    if (!window.confirm(`Confirm that "${job.title}" is still open on its original source page?`)) return;
    try {
      await updateDoc(doc(db, "jobs", job.id), {
        verifiedAt: serverTimestamp(),
        status: "approved",
        reviewedAt: serverTimestamp(),
        reviewedBy: user.uid,
      });
      setJobs((current) => current.map((item) => item.id === job.id ? {
        ...item,
        verifiedAt: new Date(),
        status: "approved",
      } : item));
      setMessage(`"${job.title}" marked as re-verified.`);
    } catch (verifyError) {
      setError(verifyError.message || "Unable to update verification date.");
    }
  }

  async function removeJob(job) {
    if (!window.confirm(`Remove "${job.title}" from listings?`)) return;
    try {
      await deleteDoc(doc(db, "jobs", job.id));
      setJobs((current) => current.filter((item) => item.id !== job.id));
    } catch (deleteError) {
      setError(deleteError.message || "Unable to remove this listing.");
    }
  }

  async function editJob(job) {
    const title = window.prompt("Edit opportunity title:", job.title);
    if (title === null || !title.trim()) return;
    const description = window.prompt("Edit opportunity description:", job.description);
    if (description === null || !description.trim()) return;
    try {
      await updateDoc(doc(db, "jobs", job.id), {
        title: title.trim(),
        description: description.trim(),
        updatedAt: serverTimestamp(),
      });
      setJobs((current) => current.map((item) => item.id === job.id ? {
        ...item,
        title: title.trim(),
        description: description.trim(),
      } : item));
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
      await setDoc(doc(db, "categories", id), { name, createdAt: serverTimestamp() });
      setCategoryName("");
      setCategories((current) => [...current.filter((item) => item.id !== id), { id, name }]);
      setMessage("Category added.");
    } catch (createError) {
      setError(createError.message || "Unable to add this category.");
    }
  }

  async function editCategory(category) {
    const name = window.prompt("Edit category name:", category.name);
    if (name === null || !name.trim()) return;
    try {
      await updateDoc(doc(db, "categories", category.id), { name: name.trim() });
      setCategories((current) => current.map((item) => item.id === category.id ? { ...item, name: name.trim() } : item));
    } catch (editError) {
      setError(editError.message || "Unable to update this category.");
    }
  }

  async function removeCategory(category) {
    if (!window.confirm(`Delete the "${category.name}" category?`)) return;
    try {
      await deleteDoc(doc(db, "categories", category.id));
      setCategories((current) => current.filter((item) => item.id !== category.id));
    } catch (deleteError) {
      setError(deleteError.message || "Unable to remove this category.");
    }
  }

  async function closeReport(report) {
    try {
      await updateDoc(doc(db, "reports", report.id), { status: "resolved", resolvedAt: serverTimestamp() });
      setReports((current) => current.map((item) => item.id === report.id ? { ...item, status: "resolved" } : item));
    } catch (updateError) {
      setError(updateError.message || "Unable to update this report.");
    }
  }

  async function saveSettings(event) {
    event.preventDefault();
    try {
      await setDoc(doc(db, "settings", "platform"), {
        ...settings,
        updatedAt: serverTimestamp(),
        updatedBy: user.uid,
      }, { merge: true });
      setMessage("Platform settings saved.");
    } catch (saveError) {
      setError(saveError.message || "Unable to save platform settings.");
    }
  }

  const filteredUsers = users.filter((item) => `${item.displayName} ${item.email} ${item.role}`.toLowerCase().includes(search.toLowerCase()));
  const filteredJobs = jobs.filter((item) => `${item.title} ${item.company} ${item.status}`.toLowerCase().includes(search.toLowerCase()));
  const employers = users.filter((item) => item.role === "employer");

  return (
    <DashboardShell title="Platform administration" role="Admin" tabs={adminTabs} activeTab={tab} onTab={(nextTab) => { setTab(nextTab); setSearch(""); }} onNavigate={onNavigate} onLogout={logout}>
      {error && <PageMessage error>{error}</PageMessage>}
      {message && <PageMessage>{message}</PageMessage>}
      {loading ? <div className="portal-empty">Loading platform records…</div> : (
        <>
          {tab === "overview" && (
            <>
              <div className="dashboard-stats">
                <article className="portal-stat"><span>Students</span><strong>{users.filter((item) => item.role === "student").length}</strong></article>
                <article className="portal-stat"><span>Employers</span><strong>{employers.length}</strong></article>
                <article className="portal-stat"><span>Total listings</span><strong>{jobs.length}</strong></article>
                <article className="portal-stat"><span>Pending approval</span><strong>{jobs.filter((item) => item.status === "pending").length}</strong></article>
                <article className="portal-stat"><span>Approved</span><strong>{jobs.filter((item) => item.status === "approved" && isCurrentJob(item)).length}</strong></article>
                <article className="portal-stat"><span>Applications</span><strong>{applications.length}</strong></article>
              </div>
              <section className="portal-section">
                <div className="portal-section-heading"><div><span className="portal-kicker">REVIEW QUEUE</span><h2>Recently submitted listings</h2></div><button className="portal-text-button" type="button" onClick={() => setTab("jobs")}>Manage all jobs →</button></div>
                <AdminJobs jobs={jobs.filter((item) => item.status === "pending").slice(0, 5)} onStatus={updateJobStatus} onRemove={removeJob} onEdit={editJob} onReverify={reverifyJob} />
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
              <input className="portal-search-input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search title, company, or status" />
              <AdminJobs jobs={filteredJobs} onStatus={updateJobStatus} onRemove={removeJob} onEdit={editJob} onReverify={reverifyJob} />
            </section>
          )}
          {tab === "categories" && (
            <section className="portal-section">
              <div className="portal-section-heading"><div><span className="portal-kicker">DISCOVERY TAXONOMY</span><h2>Manage categories</h2></div></div>
              <form className="portal-inline-form" onSubmit={createCategory}><input value={categoryName} onChange={(event) => setCategoryName(event.target.value)} required maxLength="80" placeholder="New category name" /><button className="portal-primary-button">Add category</button></form>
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
          {item.role !== "admin" && <button className="portal-secondary-button" type="button" onClick={() => onStatus(item.id, item.status === "active" ? "suspended" : "active")}>{item.status === "active" ? "Suspend" : "Reactivate"}</button>}
        </article>
      ))}
    </div>
  );
}

function AdminJobs({ jobs, onStatus, onRemove, onEdit, onReverify }) {
  if (!jobs.length) return <div className="portal-empty">No listings match this view.</div>;
  return (
    <div className="portal-record-list">
      {jobs.map((job) => (
        <article className="portal-record admin-job-record" key={job.id}>
          <span className={`portal-status status-${job.status}`}>{job.status}</span>
          <div className="portal-record-copy"><strong>{job.title}</strong><span>{job.company} · {job.location} · {job.kind}</span><small>{job.applicationUrl && <a href={job.applicationUrl} target="_blank" rel="noreferrer">Original application ↗</a>}</small></div>
          <button className="portal-secondary-button" type="button" onClick={() => onEdit(job)}>Edit</button>
          {job.status !== "approved" && <button className="portal-secondary-button" type="button" onClick={() => onStatus(job, "approved")}>Approve</button>}
          {job.status === "approved" && job.kind === "curated" && <button className="portal-secondary-button" type="button" onClick={() => onReverify(job)}>Re-verify</button>}
          {job.status !== "rejected" && <button className="portal-text-button danger-text" type="button" onClick={() => onStatus(job, "rejected")}>Reject</button>}
          <button className="portal-text-button danger-text" type="button" onClick={() => onRemove(job)}>Delete</button>
        </article>
      ))}
    </div>
  );
}

function Dashboard({ page, onNavigate }) {
  const { role, loading, logout, profile } = useAuth();
  if (loading) return <main className="portal-page"><div className="portal-empty">Checking account permissions…</div></main>;
  if (!role) return <main className="portal-page"><div className="portal-empty"><h1>Account access unavailable</h1><p>Your account is missing its role profile. Sign in again or contact an administrator.</p><button className="portal-primary-button" type="button" onClick={() => onNavigate("login")}>Go to login</button></div></main>;
  if (role !== "admin" && profile?.status !== "active") return <main className="portal-page"><div className="portal-empty"><h1>Account suspended</h1><p>This account cannot use CareerNest dashboards. Contact an administrator for help.</p><button className="portal-primary-button" type="button" onClick={() => logout().then(() => onNavigate("home"))}>Sign out</button></div></main>;
  if (page === "student-dashboard" && role === "student") return <StudentDashboard onNavigate={onNavigate} />;
  if (page === "employer-dashboard" && role === "employer") return <EmployerDashboard onNavigate={onNavigate} />;
  if (page === "admin-dashboard" && role === "admin") return <AdminDashboard onNavigate={onNavigate} />;
  return <main className="portal-page"><div className="portal-empty"><h1>This dashboard is not available to your account.</h1><p>Your account role does not grant access to this area.</p><button className="portal-primary-button" type="button" onClick={() => logout().then(() => onNavigate("login"))}>Sign out</button></div></main>;
}

export default Dashboard;
