import { useEffect, useState } from "react";
import { addDoc, collection, deleteDoc, doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { getBlob, ref, uploadBytes } from "firebase/storage";
import { useAuth } from "./useAuth";
import { db, storage } from "./firebase";
import { useJobs } from "./useJobs";
import "./Portal.css";

function JobDetails({ jobId, onNavigate }) {
  const { jobs, loading, error } = useJobs();
  const { user, role, profile } = useAuth();
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [saving, setSaving] = useState(false);
  const [alreadyTracking, setAlreadyTracking] = useState(false);
  const [alreadySaved, setAlreadySaved] = useState(false);
  const job = jobs.find((item) => item.id === jobId);

  useEffect(() => {
    let active = true;
    if (!user || !db || role !== "student" || !jobId) return undefined;
    Promise.all([
      getDoc(doc(db, "applications", `${jobId}_${user.uid}`)),
      getDoc(doc(db, "users", user.uid, "savedJobs", jobId)),
    ])
      .then(([application, savedJob]) => {
        if (active) {
          setAlreadyTracking(application.exists());
          setAlreadySaved(savedJob.exists());
        }
      })
      .catch((loadError) => {
        if (active) setActionError(loadError.message || "Unable to load your opportunity status.");
      });
    return () => {
      active = false;
    };
  }, [user, role, jobId]);

  async function saveJob() {
    setActionError("");
    setNotice("");
    if (!user || role !== "student") {
      onNavigate("login");
      return;
    }
    setSaving(true);
    try {
      const savedRef = doc(db, "users", user.uid, "savedJobs", job.id);
      if (alreadySaved) {
        await deleteDoc(savedRef);
        setAlreadySaved(false);
        setNotice("Removed from your saved opportunities.");
      } else {
        await setDoc(savedRef, {
          jobId: job.id,
          savedAt: serverTimestamp(),
        });
        setAlreadySaved(true);
        setNotice("Saved to your student dashboard.");
      }
    } catch (saveError) {
      setActionError(saveError.message || "Unable to save this opportunity.");
    } finally {
      setSaving(false);
    }
  }

  async function trackApplication() {
    setActionError("");
    setNotice("");
    if (!user || role !== "student") {
      onNavigate("login");
      return;
    }

    if (!window.confirm("Have you submitted your application on the employer's website?")) return;

    setSaving(true);
    try {
      const applicationId = `${job.id}_${user.uid}`;
      const existing = await getDoc(doc(db, "applications", applicationId));
      if (existing.exists()) {
        setAlreadyTracking(true);
        setNotice("This application is already in your tracker.");
        return;
      }

      let resumePath = "";
      if (profile?.resumePath && storage) {
        const source = ref(storage, profile.resumePath);
        const resumeBlob = await getBlob(source);
        const fileName = profile.resumePath.split("/").pop() || "resume.pdf";
        const destinationPath = `resumes/${user.uid}/applications/${job.id}/${fileName}`;
        await uploadBytes(ref(storage, destinationPath), resumeBlob, {
          contentType: resumeBlob.type || "application/pdf",
        });
        resumePath = destinationPath;
      }

      await setDoc(doc(db, "applications", applicationId), {
        jobId: job.id,
        studentId: user.uid,
        employerId: job.employerId ?? null,
        jobTitle: job.title,
        company: job.company,
        studentName: profile?.displayName || user.displayName || "",
        studentEmail: user.email || "",
        resumePath,
        status: "applied",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setAlreadyTracking(true);
      setNotice("Application added to your tracker.");
    } catch (trackError) {
      setActionError(trackError.message || "Unable to track this application.");
    } finally {
      setSaving(false);
    }
  }

  async function reportJob() {
    if (!user) {
      onNavigate("login");
      return;
    }
    const reason = window.prompt("Briefly describe why this listing should be reviewed:");
    if (!reason?.trim()) return;
    setActionError("");
    setNotice("");
    try {
      await addDoc(collection(db, "reports"), {
        reporterId: user.uid,
        jobId: job.id,
        reason: reason.trim().slice(0, 120),
        details: "",
        status: "open",
        createdAt: serverTimestamp(),
      });
      setNotice("Thank you. The listing has been sent to the review team.");
    } catch (reportError) {
      setActionError(reportError.message || "Unable to submit your report.");
    }
  }

  if (loading) {
    return <main className="portal-page"><div className="portal-empty">Loading opportunity…</div></main>;
  }

  if (error || !job) {
    return (
      <main className="portal-page">
        <div className="portal-empty">
          <h1>{error ? "Opportunity unavailable" : "Opportunity not found"}</h1>
          <p>{error || "This listing may have expired or been removed."}</p>
          <button className="portal-primary-button" type="button" onClick={() => onNavigate("jobs")}>Back to opportunities</button>
        </div>
      </main>
    );
  }

  const verifiedAt = job.verifiedAt?.toDate
    ? job.verifiedAt.toDate()
    : new Date(job.verifiedAt);

  return (
    <main className="portal-page">
      <header className="portal-navbar">
        <button className="portal-brand" type="button" onClick={() => onNavigate("home")}>
          <span className="portal-brand-mark">C</span><span>Career<span>Nest</span></span>
        </button>
        <button className="portal-link-button" type="button" onClick={() => onNavigate("jobs")}>All opportunities</button>
      </header>
      <section className="job-detail-layout">
        <article className="portal-card job-detail-card">
          <button className="portal-back-link" type="button" onClick={() => onNavigate("jobs")}>← Back to opportunities</button>
          <div className="job-detail-company">
            {job.companyLogoUrl
              ? <img className="job-company-logo" src={job.companyLogoUrl} alt={`${job.company} logo`} />
              : <span className="portal-company-mark">{job.companyInitial || job.company?.charAt(0) || "C"}</span>}
            <div><strong>{job.company}</strong><span>{job.companyDescription || job.company}</span></div>
          </div>
          <span className="portal-tag">{job.type}</span>
          <h1>{job.title}</h1>
          <p className="job-detail-meta">{job.location} · {job.category}{job.salary ? ` · ${job.salary}` : ""}</p>
          {job.deadline && <p className="job-detail-meta">Application deadline: {job.deadline}</p>}

          <section className="job-detail-section">
            <h2>About this opportunity</h2>
            <p>{job.description}</p>
          </section>
          {job.responsibilities?.length > 0 && (
            <section className="job-detail-section">
              <h2>Responsibilities</h2>
              <ul>{job.responsibilities.map((item) => <li key={item}>{item}</li>)}</ul>
            </section>
          )}
          {(job.requirements?.length > 0 || job.qualifications?.length > 0) && (
            <section className="job-detail-section">
              <h2>Requirements & qualifications</h2>
              <ul>{[...(job.requirements || []), ...(job.qualifications || [])].map((item) => <li key={item}>{item}</li>)}</ul>
            </section>
          )}
          {job.skills?.length > 0 && (
            <section className="job-detail-section">
              <h2>Skills</h2>
              <div className="job-detail-skills">{job.skills.map((skill) => <span key={skill}>{skill}</span>)}</div>
            </section>
          )}

          <div className="job-source-note">
            <strong>Source verified</strong>
            <span>{Number.isNaN(verifiedAt.getTime()) ? "Verification date unavailable" : verifiedAt.toLocaleDateString()}</span>
            <a href={job.sourceUrl} target="_blank" rel="noreferrer">View original posting ↗</a>
          </div>

          {notice && <p className="portal-success" role="status">{notice}</p>}
          {actionError && <p className="portal-error" role="alert">{actionError}</p>}
          <div className="job-detail-actions">
            <a className="portal-primary-button" href={job.applicationUrl} target="_blank" rel="noreferrer">
              Apply on Company Website ↗
            </a>
            {(!user || role === "student") && (
              <>
                <button className="portal-secondary-button" type="button" onClick={saveJob} disabled={saving}>
                  {saving ? "Please wait..." : alreadySaved ? "♥ Saved job" : "♡ Save job"}
                </button>
                {user && role === "student" && (
                  <button className="portal-secondary-button" type="button" onClick={trackApplication} disabled={saving || alreadyTracking}>
                    {alreadyTracking ? "Application tracked" : "I applied — track it"}
                  </button>
                )}
              </>
            )}
            {user && <button className="portal-text-button" type="button" onClick={reportJob}>Report this listing</button>}
          </div>
        </article>
        <aside className="job-detail-sidebar">
          <div className="portal-card">
            <span className="portal-kicker">LISTING DETAILS</span>
            <dl>
              <dt>Company</dt><dd>{job.company}</dd>
              <dt>Type</dt><dd>{job.type}</dd>
              <dt>Location</dt><dd>{job.location}</dd>
              <dt>Category</dt><dd>{job.category}</dd>
              <dt>Opportunity status</dt><dd>{job.status === "approved" ? "Open — verify on company site" : job.status}</dd>
            </dl>
          </div>
          <p className="portal-muted">Applications are submitted on the employer’s own website. CareerNest does not collect or submit applications to curated listings.</p>
        </aside>
      </section>
    </main>
  );
}

export default JobDetails;
