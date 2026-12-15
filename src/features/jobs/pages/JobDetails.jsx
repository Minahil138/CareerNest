import { useEffect, useState } from "react";
import { useAuth } from "../../auth/hooks/useAuth";
import { saveRecord } from "../../../services/localData";
import { USER_ROLES } from "../../../constants/roles";
import { useJobs } from "../hooks/useJobs";
import { studentApi } from "../../../services/careernestApi";
import "../../../styles/portal.css";
import CompanyLogo from "../components/CompanyLogo";
import { getExternalAvailability, getStatusLabel } from "../services/jobStatus";

function JobDetails({ jobId, onNavigate }) {
  const { jobs, loading, error } = useJobs();
  const { user, role } = useAuth();
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [saving, setSaving] = useState(false);
  const [alreadyTracking, setAlreadyTracking] = useState(false);
  const [alreadySaved, setAlreadySaved] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState(null);
  const [trackedSnapshot, setTrackedSnapshot] = useState(null);
  const activeJob = jobs.find((item) => item.id === jobId);

  useEffect(() => {
    if (!user || role !== USER_ROLES.STUDENT || !jobId) {
      setSavedSnapshot(null);
      return;
    }
    studentApi.getSavedJobs().then((records) => {
      const record = records.find((item) => item.job_id === jobId || item.job_snapshot?.id === jobId);
      setSavedSnapshot(record?.job_snapshot ? {
        ...record.job_snapshot,
        id: record.job_snapshot.id || record.job_id,
        companyLogoUrl: record.job_snapshot.companyLogoUrl,
      } : null);
    }).catch((loadError) => {
      setActionError(loadError.message || "Unable to load the saved job details.");
    });
  }, [user, role, jobId]);

  const job = activeJob
    || (savedSnapshot ? { ...savedSnapshot, isUnavailable: true } : null)
    || (trackedSnapshot ? { ...trackedSnapshot, isUnavailable: true } : null);

  useEffect(() => {
    if (!user || role !== USER_ROLES.STUDENT || !jobId) {
      setAlreadyTracking(false);
      setAlreadySaved(false);
      setTrackedSnapshot(null);
      return undefined;
    }
    Promise.all([
      studentApi.getSavedJobs(),
      studentApi.getApplications(),
    ]).then(([savedRecords, applicationRecords]) => {
      const savedRecord = savedRecords.find((item) => item.job_id === jobId || item.job_snapshot?.id === jobId);
      const applicationRecord = applicationRecords.find((item) => item.job_id === jobId || item.job_snapshot?.id === jobId);
      setAlreadyTracking(Boolean(applicationRecord));
      setAlreadySaved(Boolean(savedRecord));
      setTrackedSnapshot(applicationRecord?.job_snapshot || null);
      setActionError("");
    }).catch((loadError) => {
      setActionError(loadError.message || "Unable to load your local opportunity status.");
    });
    return undefined;
  }, [user, role, jobId]);

  async function saveJob() {
    setActionError("");
    setNotice("");
    if (!user || role !== USER_ROLES.STUDENT) {
      onNavigate("login");
      return;
    }
    setSaving(true);
    try {
      if (alreadySaved) {
        await studentApi.removeSavedJob(job.id);
        setAlreadySaved(false);
        setNotice("Removed from your saved opportunities.");
      } else {
        await studentApi.saveJob(job);
        setAlreadySaved(true);
        setNotice("Saved to your job hunter dashboard.");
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
    if (!user || role !== USER_ROLES.STUDENT) {
      onNavigate("login");
      return;
    }

    if (!window.confirm("Have you submitted your application on the employer's website?")) return;

    setSaving(true);
    try {
      const application = await studentApi.createApplication(job);
      setAlreadyTracking(true);
      setTrackedSnapshot(application.job_snapshot || null);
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
      const reportId = `report-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      saveRecord("reports", reportId, {
        reporterId: user.uid,
        jobId: job.id,
        reason: reason.trim().slice(0, 120),
        details: "",
        status: "open",
        createdAt: new Date().toISOString(),
      });
      setNotice("Thank you. The listing has been sent to the review team.");
    } catch (reportError) {
      setActionError(reportError.message || "Unable to submit your report.");
    }
  }

  if (loading) {
    return <main className="portal-page"><div className="portal-empty">Loading opportunity…</div></main>;
  }

  if (!job) {
    return (
      <main className="portal-page">
        <div className="portal-empty">
          <h1>{error ? "Live opportunity unavailable" : "Opportunity not found"}</h1>
          <p>{error || "This listing may have expired or been removed from its original source."}</p>
          <button className="portal-primary-button" type="button" onClick={() => onNavigate("jobs")}>Back to opportunities</button>
        </div>
      </main>
    );
  }

  const postedDate = job.publishedAt ? new Date(job.publishedAt) : null;
  const externalStatus = job.kind === "external" || job.status === "closed" ? getExternalAvailability(job) : "active";
  const statusLabel = job.kind === "external" ? getStatusLabel(externalStatus) : (job.status === "closed" ? "Applications Closed" : "Employer Listing");
  const applicationDisabled = ["closed", "expired", "unavailable"].includes(externalStatus) || job.status === "closed";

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
            <CompanyLogo src={job.companyLogoUrl} name={job.company} imageClassName="job-company-logo" placeholderClassName="portal-company-mark" />
            <div><strong>{job.company}</strong><span>{job.companyDescription || job.company}</span></div>
          </div>
          {job.type && <span className="portal-tag">{job.type}</span>}
          {job.kind === "external" && <span className={`find-job-status status-${externalStatus}`}>{statusLabel}</span>}
          <h1>{job.title}</h1>
          <p className="job-detail-meta">{[job.location, job.category, job.workMode, job.salary].filter(Boolean).join(" · ")}</p>
          {job.deadline && <p className="job-detail-meta">Application deadline: {job.deadline}</p>}
          {postedDate && !Number.isNaN(postedDate.getTime()) && <p className="job-detail-meta">Posted: {postedDate.toLocaleDateString()}</p>}
          {job.isUnavailable && <p className="portal-alert">This saved listing is no longer present in the latest feed. It may have expired; check the original posting before applying.</p>}
          {job.isStale && <p className="portal-alert">The live source could not be refreshed. This cached listing may no longer be active.</p>}
          {applicationDisabled && (
            <p className="portal-alert">
              {externalStatus === "closed"
                ? "Applications are closed. You can keep this listing saved, but it should not be reapplied to."
                : externalStatus === "expired"
                  ? "The published application deadline has passed."
                  : "CareerNest could not verify that this listing is still available. Check the original posting before applying."}
            </p>
          )}

          <section className="job-detail-section">
            <h2>About this opportunity</h2>
            <p className="external-job-description">{job.descriptionText || job.description || "No description was provided by the source."}</p>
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

          {job.benefits?.length > 0 && <section className="job-detail-section"><h2>Benefits</h2><ul>{job.benefits.map((benefit) => <li key={benefit}>{benefit}</li>)}</ul></section>}

          <div className="job-source-note">
            <strong>{job.source ? `Source: ${job.source}` : "CareerNest employer listing"}</strong>
            {job.sourceUrl && <a href={job.sourceUrl} target="_blank" rel="noreferrer">View original posting ↗</a>}
          </div>

          {notice && <p className="portal-success" role="status">{notice}</p>}
          {actionError && <p className="portal-error" role="alert">{actionError}</p>}
          <div className="job-detail-actions">
            {job.applicationUrl && !applicationDisabled && <a className="portal-primary-button" href={job.applicationUrl} target="_blank" rel="noreferrer">{job.source ? "Apply / view original posting ↗" : "Apply on Company Website ↗"}</a>}
            {applicationDisabled && <button className="portal-primary-button" type="button" disabled>{externalStatus === "closed" ? "Applications Closed" : externalStatus === "expired" ? "Expired" : "Availability Unverified"}</button>}
            {(!user || role === USER_ROLES.STUDENT) && (
              <>
                <button className="portal-secondary-button" type="button" onClick={saveJob} disabled={saving}>
                  {saving ? "Please wait..." : alreadySaved ? "♥ Saved job" : "♡ Save job"}
                </button>
                {user && role === USER_ROLES.STUDENT && (
                  <button className="portal-secondary-button" type="button" onClick={trackApplication} disabled={saving || alreadyTracking || applicationDisabled}>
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
              <dt>Type</dt><dd>{job.type || "Not specified by source"}</dd>
              <dt>Location</dt><dd>{job.location}</dd>
              <dt>Category</dt><dd>{job.category}</dd>
              {job.source && <><dt>Source</dt><dd>{job.source}</dd></>}
              <dt>Opportunity status</dt><dd>{job.source ? statusLabel : job.status === "approved" ? "Open — verify on company site" : job.status}</dd>
            </dl>
          </div>
          <p className="portal-muted">Applications are handled by the original job source or employer. CareerNest does not collect or submit applications for external listings.</p>
        </aside>
      </section>
    </main>
  );
}

export default JobDetails;
