import { useEffect, useState } from "react";
import { getRecords, removeRecord, saveRecord } from "../../../services/localData";
import { useAuth } from "../../auth/hooks/useAuth";
import { isCurrentJob } from "../../jobs/hooks/useJobs";
import { DashboardShell, PageMessage } from "../../../components/layout/DashboardShell";
import { DEFAULT_JOB_CATEGORIES } from "../../../constants/jobCategories";
import { getStoredFile, putStoredFile, removeStoredFile } from "../../../services/fileStorage";
import { employerApi } from "../../../services/careernestApi";
import DashboardPagination from "../../../components/layout/DashboardPagination";

const employerTabs = [
  ["overview", "Overview"],
  ["company", "Company profile"],
  ["jobs", "Manage jobs"],
  ["applicants", "Applicants"],
];

function mapEmployerJob(job) {
  return {
    id: job.id,
    employerId: job.employer_id,
    title: job.title,
    company: job.company,
    description: job.description,
    responsibilities: job.responsibilities || [],
    requirements: job.requirements || [],
    qualifications: job.qualifications || [],
    skills: job.skills || [],
    location: job.location,
    type: job.type,
    category: job.category,
    salary: job.salary,
    applicationUrl: job.application_url,
    sourceUrl: job.source_url,
    deadline: job.deadline,
    status: job.status,
    applicationCount: job.applications?.[0]?.count || 0,
    createdAt: job.created_at,
    updatedAt: job.updated_at,
  };
}

function mapEmployerApplication(application) {
  return {
    id: application.id,
    jobId: application.job_id,
    employerId: application.employer_id,
    studentId: application.job_hunter_id,
    jobTitle: application.job_title,
    company: application.company,
    studentName: application.student_name,
    studentEmail: application.student_email,
    resumeName: application.resume_name,
    status: application.status,
    createdAt: application.created_at,
  };
}

function EmployerDashboard({ onNavigate }) {
  const { user, profile, logout } = useAuth();
  const userId = user?.uid;
  const [tab, setTab] = useState("overview");
  const [company, setCompany] = useState({});
  const [categoryOptions, setCategoryOptions] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [jobsPage, setJobsPage] = useState(1);
  const [jobsPageSize, setJobsPageSize] = useState(10);
  const [jobsTotal, setJobsTotal] = useState(0);
  const [jobsTotalPages, setJobsTotalPages] = useState(0);
  const [jobSearch, setJobSearch] = useState("");
  const [jobStatus, setJobStatus] = useState("");
  const [jobsReloadKey, setJobsReloadKey] = useState(0);
  const [jobStatusCounts, setJobStatusCounts] = useState({ approved: 0, pending: 0 });
  const [applicationsPage, setApplicationsPage] = useState(1);
  const [applicationsPageSize, setApplicationsPageSize] = useState(10);
  const [applicationsTotal, setApplicationsTotal] = useState(0);
  const [allApplicationsTotal, setAllApplicationsTotal] = useState(0);
  const [applicationsTotalPages, setApplicationsTotalPages] = useState(0);
  const [applicantSearch, setApplicantSearch] = useState("");
  const [applicantStatus, setApplicantStatus] = useState("");
  const [editingJob, setEditingJob] = useState(null);
  const [jobForm, setJobForm] = useState({});
  const [companyOwnerId, setCompanyOwnerId] = useState(null);
  const [jobsOwnerId, setJobsOwnerId] = useState(null);
  const [applicationsOwnerId, setApplicationsOwnerId] = useState(null);
  const [jobsLoading, setJobsLoading] = useState(true);
  const [applicationsLoading, setApplicationsLoading] = useState(true);
  const loading = !userId || companyOwnerId !== userId || jobsOwnerId !== userId || applicationsOwnerId !== userId;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [logoUrl, setLogoUrl] = useState("");

  useEffect(() => {
    setCompany({});
    setJobs([]);
    setApplications([]);
    setJobsPage(1);
    setApplicationsPage(1);
    setJobsTotal(0);
    setApplicationsTotal(0);
    setAllApplicationsTotal(0);
    setJobsTotalPages(0);
    setApplicationsTotalPages(0);
    setJobStatusCounts({ approved: 0, pending: 0 });
    setCompanyOwnerId(null);
    setJobsOwnerId(null);
    setApplicationsOwnerId(null);
    setEditingJob(null);
    setJobForm({});
    setError("");
    setMessage("");
  }, [userId]);

  useEffect(() => {
    if (!userId) return undefined;
    const controller = new AbortController();
    employerApi.getCompany({ signal: controller.signal })
      .then((companyData) => {
        if (controller.signal.aborted) return;
        setCompany(companyData ? {
          id: companyData.id,
          name: companyData.name,
          description: companyData.description,
          industry: companyData.industry,
          website: companyData.website,
          location: companyData.location,
          contactEmail: companyData.contactEmail,
          isPublic: companyData.isPublic,
          logoFileName: companyData.logoFileName,
          logoStoragePath: companyData.logoStoragePath,
          verificationStatus: companyData.verificationStatus,
          status: companyData.accountStatus,
          ownerId: companyData.ownerId,
        } : {});
      })
      .catch((loadError) => {
        if (!controller.signal.aborted && loadError.name !== "AbortError") {
          setError(loadError.message || "Unable to load company profile.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setCompanyOwnerId(userId);
      });
    setCategoryOptions(getRecords("categories").map((item) => item.name).filter(Boolean));
    return () => controller.abort();
  }, [userId]);

  useEffect(() => {
    if (!userId) return undefined;
    const controller = new AbortController();
    setJobsLoading(true);
    const timer = window.setTimeout(() => {
      employerApi.getJobs({
        page: jobsPage,
        pageSize: jobsPageSize,
        search: jobSearch,
        status: jobStatus,
      }, { signal: controller.signal })
        .then((result) => {
          if (controller.signal.aborted) return;
          setJobs((result.items || []).map(mapEmployerJob));
          setJobsTotal(result.total);
          setJobsTotalPages(result.totalPages);
          setJobStatusCounts(result.statusCounts || { approved: 0, pending: 0 });
        })
        .catch((loadError) => {
          if (!controller.signal.aborted && loadError.name !== "AbortError") {
            setError(loadError.message || "Unable to load your job listings.");
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setJobsLoading(false);
            setJobsOwnerId(userId);
          }
        });
    }, jobSearch ? 250 : 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [userId, jobsPage, jobsPageSize, jobSearch, jobStatus, jobsReloadKey]);

  useEffect(() => {
    if (!userId) return undefined;
    const controller = new AbortController();
    setApplicationsLoading(true);
    const timer = window.setTimeout(() => {
      employerApi.getApplicantsPage({
        page: applicationsPage,
        pageSize: applicationsPageSize,
        search: applicantSearch,
        status: applicantStatus,
      }, { signal: controller.signal })
        .then((result) => {
          if (controller.signal.aborted) return;
          setApplications((result.items || []).map(mapEmployerApplication));
          setApplicationsTotal(result.total);
          setAllApplicationsTotal(result.allTotal);
          setApplicationsTotalPages(result.totalPages);
        })
        .catch((loadError) => {
          if (!controller.signal.aborted && loadError.name !== "AbortError") {
            setError(loadError.message || "Unable to load applicants.");
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setApplicationsLoading(false);
            setApplicationsOwnerId(userId);
          }
        });
    }, applicantSearch ? 250 : 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [userId, applicationsPage, applicationsPageSize, applicantSearch, applicantStatus]);

  useEffect(() => {
    if (!user) return undefined;
    let objectUrl = "";
    getStoredFile(`company-logo:${user.uid}`).then((file) => {
      if (file instanceof Blob) {
        objectUrl = URL.createObjectURL(file);
        setLogoUrl(objectUrl);
      }
    }).catch(() => setLogoUrl(""));
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [user]);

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
      await employerApi.updateCompany({
        name: company.name,
        description: company.description || null,
        industry: company.industry || null,
        website: company.website || null,
        location: company.location || null,
        contactEmail: company.contactEmail || user.email,
        isPublic: true,
      });
      setMessage("Company profile updated.");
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
      await putStoredFile(`company-logo:${user.uid}`, file);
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
      setLogoUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return URL.createObjectURL(file);
      });
      setMessage("Company logo updated successfully.");
    } catch (uploadError) {
      setError(uploadError.message || "Unable to upload the company logo.");
    } finally {
      setBusy(false);
      event.target.value = "";
    }
  }

  async function removeCompanyLogo() {
    if (!window.confirm("Remove the company logo?")) return;
    try {
      await removeStoredFile(`company-logo:${user.uid}`);
      saveRecord("companies", user.uid, { logoFileName: "", logoUrl: "" }, { merge: true });
      setCompany((current) => ({ ...current, logoFileName: "", logoUrl: "" }));
      setLogoUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return "";
      });
      setMessage("Company logo removed.");
    } catch (removeError) {
      setError(removeError.message || "Unable to remove the company logo.");
    }
  }

  function startNewJob() {
    setEditingJob(null);
    setJobForm({
      title: "", description: "", responsibilities: "", requirements: "",
      qualifications: "", skills: "", type: "Internship", location: "",
      category: "Development", salary: "", deadline: "", applicationUrl: "",
      salaryType: "Fixed Salary", currency: "PKR", salaryAmount: "", customCategory: "",
    });
    setTab("jobs");
  }

  function startEditJob(job) {
    setEditingJob(job.id);
    const standardCategory = [...DEFAULT_JOB_CATEGORIES, ...categoryOptions].includes(job.category);
    setJobForm({
      ...job,
      responsibilities: (job.responsibilities || []).join("\n"),
      requirements: (job.requirements || []).join("\n"),
      qualifications: (job.qualifications || []).join("\n"),
      skills: (job.skills || []).join(", "),
      salary: job.salary || "",
      deadline: job.deadline || "",
      salaryType: job.salaryType || "Fixed Salary",
      currency: job.currency || "PKR",
      salaryAmount: job.salaryAmount || "",
      category: standardCategory ? job.category : "Other",
      customCategory: standardCategory ? "" : (job.category || ""),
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
    const category = jobForm.category === "Other"
      ? (jobForm.customCategory || "").trim()
      : jobForm.category;
    if (!category) {
      setError("Enter a custom category.");
      setBusy(false);
      return;
    }
    const salaryType = jobForm.salaryType || "Fixed Salary";
    const needsAmount = ["Fixed Salary", "Hourly Rate", "Monthly Salary", "Yearly Salary", "Project-Based Payment"].includes(salaryType);
    if (needsAmount && !jobForm.salaryAmount?.trim()) {
      setError("Enter a compensation amount for the selected salary option.");
      setBusy(false);
      return;
    }
    const salary = needsAmount
      ? `${jobForm.currency} ${jobForm.salaryAmount.trim()}${salaryType === "Hourly Rate" ? "/hour" : salaryType === "Monthly Salary" ? "/month" : salaryType === "Yearly Salary" ? "/year" : ""} (${salaryType})`
      : salaryType;
    const payload = {
      title: jobForm.title.trim(),
      description: jobForm.description.trim(),
      responsibilities: jobForm.responsibilities.split("\n").map((item) => item.trim()).filter(Boolean),
      requirements: jobForm.requirements.split("\n").map((item) => item.trim()).filter(Boolean),
      qualifications: jobForm.qualifications.split("\n").map((item) => item.trim()).filter(Boolean),
      skills: jobForm.skills.split(",").map((item) => item.trim()).filter(Boolean),
      location: jobForm.location.trim(),
      type: jobForm.type,
      category,
      salary,
      deadline: jobForm.deadline || null,
      applicationUrl: jobForm.applicationUrl.trim(),
      sourceUrl: company.website || jobForm.applicationUrl.trim(),
    };
    try {
      if (editingJob) {
        const updatedJob = await employerApi.updateJob(editingJob, {
          title: payload.title,
          description: payload.description,
          responsibilities: payload.responsibilities,
          requirements: payload.requirements,
          qualifications: payload.qualifications,
          skills: payload.skills,
          location: payload.location,
          employmentType: payload.type,
          category: payload.category,
          salary: payload.salary,
          applicationUrl: payload.applicationUrl,
          sourceUrl: payload.sourceUrl,
          deadline: payload.deadline,
        });
        if (!updatedJob?.id) throw new Error("The updated listing was not returned by the server.");
        setJobs((current) => current.map((job) => job.id === updatedJob.id ? mapEmployerJob(updatedJob) : job));
        setApplications((current) => current.map((application) => application.jobId === updatedJob.id
          ? { ...application, jobTitle: updatedJob.title, company: updatedJob.company }
          : application));
        setJobsReloadKey((current) => current + 1);
        setMessage("Listing updated and sent to the administrator for review.");
      } else {
        const createdJob = await employerApi.createJob(payload);
        if (!createdJob?.id) throw new Error("The new listing was not returned by the server.");
        setJobs((current) => [mapEmployerJob(createdJob), ...current]);
        setJobsReloadKey((current) => current + 1);
        setMessage("Listing submitted. It will appear publicly after administrator approval.");
      }
      setEditingJob(null);
      setJobForm({});
    } catch (saveError) {
      setError(saveError.message || "Unable to save this listing.");
    } finally {
      setBusy(false);
    }
  }

  async function closeJob(job) {
    if (!window.confirm(`Close applications for "${job.title}"?`)) return;
    try {
      saveRecord("jobs", job.id, {
        status: "closed",
        updatedAt: new Date().toISOString(),
      }, { merge: true });
      setJobs((current) => current.map((item) => item.id === job.id ? { ...item, status: "closed" } : item));
      setMessage("Listing closed. Saved applicants will see the updated status.");
    } catch (closeError) {
      setError(closeError.message || "Unable to close this listing.");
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

  const approvedCount = jobStatusCounts.approved;
  const pendingCount = jobStatusCounts.pending;
  const jobsWithApplicants = jobs;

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
                <article className="portal-stat"><span>Total applicants</span><strong>{allApplicationsTotal}</strong></article>
              </div>
              <div className="portal-section-heading"><div><span className="portal-kicker">EMPLOYER TOOLS</span><h2>Manage your opportunities</h2></div><button className="portal-primary-button" type="button" onClick={startNewJob}>＋ Create a listing</button></div>
              {jobsLoading && <p className="portal-list-loading">Loading listings…</p>}
              <JobManagementList jobs={jobsWithApplicants} onEdit={startEditJob} onClose={closeJob} onRemove={removeJob} />
              <DashboardPagination page={jobsPage} pageSize={jobsPageSize} total={jobsTotal} totalPages={jobsTotalPages} onPage={setJobsPage} onPageSizeChange={(pageSize) => { setJobsPage(1); setJobsPageSize(pageSize); }} disabled={jobsLoading} />
            </>
          )}
          {tab === "company" && (
            <form className="portal-card portal-form" onSubmit={saveCompany}>
              <span className="portal-kicker">COMPANY PROFILE</span><h2>Tell job hunters about your organization</h2>
              <label className="portal-field">Company name<input required value={company.name || ""} onChange={(event) => setCompanyField("name", event.target.value)} /></label>
              <label className="portal-field">Company logo
                {logoUrl
                  ? <img className="portal-upload-preview" src={logoUrl} alt={`${company.name || "Company"} logo`} />
                  : <span className="portal-upload-placeholder">{(company.name || "C").charAt(0).toUpperCase()}</span>}
                {company.logoFileName && <small>Selected file: {company.logoFileName}</small>}
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={uploadCompanyLogo} disabled={busy} />
                <small>PNG, JPEG, or WebP; less than 2 MB. Stored locally in this browser.</small>
                {company.logoFileName && <button className="portal-text-button danger-text" type="button" onClick={removeCompanyLogo}>Remove company logo</button>}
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
              <div className="portal-list-filters">
                <label className="portal-field">Search listings
                  <input value={jobSearch} onChange={(event) => { setJobsPage(1); setJobSearch(event.target.value); }} placeholder="Title, company, or location" />
                </label>
                <label className="portal-field">Status
                  <select value={jobStatus} onChange={(event) => { setJobsPage(1); setJobStatus(event.target.value); }}>
                    <option value="">All statuses</option>
                    <option value="pending">Pending</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Rejected</option>
                    <option value="closed">Closed</option>
                    <option value="expired">Expired</option>
                  </select>
                </label>
              </div>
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
                    <label className="portal-field">Category<select value={jobForm.category} onChange={(event) => setJobForm({ ...jobForm, category: event.target.value, customCategory: event.target.value === "Other" ? jobForm.customCategory || "" : "" })}>{Array.from(new Set([...DEFAULT_JOB_CATEGORIES, ...categoryOptions, "Other"])).map((category) => <option key={category}>{category}</option>)}</select></label>
                    {jobForm.category === "Other" && <label className="portal-field">Custom category<input required maxLength="80" value={jobForm.customCategory || ""} onChange={(event) => setJobForm({ ...jobForm, customCategory: event.target.value })} placeholder="Enter category" /></label>}
                    <label className="portal-field">Location<input required value={jobForm.location} onChange={(event) => setJobForm({ ...jobForm, location: event.target.value })} /></label>
                    <label className="portal-field">Compensation type<select value={jobForm.salaryType || "Fixed Salary"} onChange={(event) => setJobForm({ ...jobForm, salaryType: event.target.value })}><option>Fixed Salary</option><option>Hourly Rate</option><option>Monthly Salary</option><option>Yearly Salary</option><option>Project-Based Payment</option><option>Negotiable</option><option>Unpaid Internship</option></select></label>
                    {["Fixed Salary", "Hourly Rate", "Monthly Salary", "Yearly Salary", "Project-Based Payment"].includes(jobForm.salaryType || "Fixed Salary") && (
                      <>
                        <label className="portal-field">Currency<select value={jobForm.currency || "PKR"} onChange={(event) => setJobForm({ ...jobForm, currency: event.target.value })}><option>PKR</option><option>USD</option><option>GBP</option><option>EUR</option></select></label>
                        <label className="portal-field">{jobForm.salaryType === "Project-Based Payment" ? "Project budget / payment" : "Amount"}<input required type="number" min="0" step="0.01" value={jobForm.salaryAmount || ""} onChange={(event) => setJobForm({ ...jobForm, salaryAmount: event.target.value })} /></label>
                      </>
                    )}
                    <label className="portal-field">Application deadline<input type="date" value={jobForm.deadline} onChange={(event) => setJobForm({ ...jobForm, deadline: event.target.value })} /></label>
                    <label className="portal-field">Application URL<input type="url" required pattern="https://.*" title="Enter an HTTPS application URL." placeholder="https://" value={jobForm.applicationUrl} onChange={(event) => setJobForm({ ...jobForm, applicationUrl: event.target.value })} /></label>
                  </div>
                  <div className="portal-form-actions"><button className="portal-primary-button" disabled={busy}>{busy ? "Saving..." : editingJob ? "Save and resubmit for review" : "Submit for approval"}</button><button className="portal-secondary-button" type="button" onClick={() => { setEditingJob(null); setJobForm({}); }}>Cancel</button></div>
                </form>
              )}
              {jobsLoading && <p className="portal-list-loading">Loading listings…</p>}
              <JobManagementList jobs={jobsWithApplicants} onEdit={startEditJob} onClose={closeJob} onRemove={removeJob} />
              <DashboardPagination page={jobsPage} pageSize={jobsPageSize} total={jobsTotal} totalPages={jobsTotalPages} onPage={setJobsPage} onPageSizeChange={(pageSize) => { setJobsPage(1); setJobsPageSize(pageSize); }} disabled={jobsLoading} />
            </>
          )}
          {tab === "applicants" && (
            <section className="portal-section">
              <div className="portal-section-heading"><div><span className="portal-kicker">APPLICATIONS</span><h2>Review applicants</h2></div></div>
              <div className="portal-list-filters">
                <label className="portal-field">Search applicants
                  <input value={applicantSearch} onChange={(event) => { setApplicationsPage(1); setApplicantSearch(event.target.value); }} placeholder="Name, email, or job title" />
                </label>
                <label className="portal-field">Status
                  <select value={applicantStatus} onChange={(event) => { setApplicationsPage(1); setApplicantStatus(event.target.value); }}>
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
              {applicationsLoading && <p className="portal-list-loading">Loading applicants…</p>}
              {!applications.length && !applicationsLoading ? <div className="portal-empty">Applicants will appear when job hunters apply to your approved listings.</div> : (
                <div className="portal-record-list">
                  {applications.map((application) => (
                    <article className="portal-record applicant-record" key={application.id}>
                      <span className="portal-company-mark">{application.studentName?.charAt(0) || "J"}</span>
                      <div className="portal-record-copy"><strong>{application.studentName || "Job hunter applicant"}</strong><span>{application.jobTitle} · {application.company}</span><small>{application.studentEmail}</small></div>
                      {application.resumeName && <small>Resume selected by applicant: {application.resumeName}. File sharing is unavailable in this demo.</small>}
                      <label className="portal-field compact-field">Status<select value={application.status} onChange={(event) => changeApplicationStatus(application, event.target.value)}><option value="submitted">Applied</option><option value="under_review">Under review</option><option value="shortlisted">Shortlisted</option><option value="interview">Interview</option><option value="rejected">Rejected</option><option value="accepted">Accepted</option></select></label>
                    </article>
                  ))}
                </div>
              )}
              <DashboardPagination page={applicationsPage} pageSize={applicationsPageSize} total={applicationsTotal} totalPages={applicationsTotalPages} onPage={setApplicationsPage} onPageSizeChange={(pageSize) => { setApplicationsPage(1); setApplicationsPageSize(pageSize); }} disabled={applicationsLoading} />
            </section>
          )}
        </>
      )}
    </DashboardShell>
  );
}

function JobManagementList({ jobs, onEdit, onClose, onRemove }) {
  if (!jobs.length) return <div className="portal-empty">You have no job listings yet. Create one when your company profile is ready.</div>;
  return (
    <div className="portal-record-list">
      {jobs.map((job) => (
        <article className="portal-record" key={job.id}>
          <span className={`portal-status status-${isCurrentJob(job) ? job.status : "expired"}`}>{isCurrentJob(job) ? job.status : "expired"}</span>
          <div className="portal-record-copy"><strong>{job.title}</strong><span>{job.location} · {job.type}</span><small>{job.applicationCount || 0} applicants</small></div>
          <button className="portal-secondary-button" type="button" onClick={() => onEdit(job)}>Edit</button>
          {job.status === "approved" && isCurrentJob(job) && <button className="portal-secondary-button" type="button" onClick={() => onClose(job)}>Close applications</button>}
          <button className="portal-text-button danger-text" type="button" onClick={() => onRemove(job)}>Delete</button>
        </article>
      ))}
    </div>
  );
}


export default EmployerDashboard;