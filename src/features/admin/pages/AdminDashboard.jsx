import { useCallback, useEffect, useMemo, useState } from "react";
import { getRecord, getRecords, removeRecord, saveRecord } from "../../../services/localData";
import { isCurrentJob } from "../../jobs/hooks/useJobs";
import { useAuth } from "../../auth/hooks/useAuth";
import { DashboardShell, PageMessage } from "../../../components/layout/DashboardShell";
import { adminApi } from "../../../services/careernestApi";
import {
  ConfirmModal,
  EmptyState,
  Modal,
  Pagination,
  StatusBadge,
  Toast,
} from "../components/AdminUI";
import { exportCsv } from "../utils/adminExport";
import "../styles/AdminDashboard.css";

const adminTabs = [
  ["overview", "Overview"],
  ["students", "Employees"],
  ["employers", "Companies"],
  ["jobs", "Job Listings"],
  ["applications", "Applications"],
  ["activity", "Activity Logs"],
  ["reports", "Reports"],
  ["categories", "Categories"],
  ["settings", "Settings"],
];

const statusLabels = {
  submitted: "Submitted",
  "under-review": "Under Review",
  shortlisted: "Shortlisted",
  interview: "Interview",
  accepted: "Accepted",
  rejected: "Rejected",
};

const ADMIN_PAGE_SIZE = 8;
const getAdminUsers = (filters) => adminApi.getUsers(filters);
const getAdminCompanies = (filters) => adminApi.getCompanies(filters);
const getAdminJobs = (filters) => adminApi.getJobs(filters);
const getAdminApplications = (filters) => adminApi.getApplications(filters);
const getAdminActivity = (filters) => adminApi.getActivity(filters);
const getAdminReports = (filters) => adminApi.getReports(filters);

function useAdminPage(loadPage, filters) {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const filtersKey = JSON.stringify(filters);

  useEffect(() => {
    setPage(1);
  }, [filtersKey]);

  const pageCount = Math.max(1, Math.ceil((result.total || 0) / ADMIN_PAGE_SIZE));
  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setResult((current) => ({ ...current, items: [] }));
    loadPage({ ...JSON.parse(filtersKey), page, pageSize: ADMIN_PAGE_SIZE })
      .then((response) => {
        if (active) setResult(response);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || "Unable to load records.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filtersKey, loadPage, page]);

  const updateItem = useCallback((id, patch) => {
    setResult((current) => ({
      ...current,
      items: current.items.map((item) => item.id === id ? { ...item, ...patch } : item),
    }));
  }, []);

  const removeItem = useCallback((id) => {
    setResult((current) => {
      const items = current.items.filter((item) => item.id !== id);
      return items.length === current.items.length
        ? current
        : { ...current, items, total: Math.max(0, current.total - 1) };
    });
  }, []);

  return {
    items: result.items || [],
    total: result.total || 0,
    page,
    pageCount,
    setPage,
    loading,
    error,
    updateItem,
    removeItem,
  };
}

function formatDate(value, options = {}) {
  if (!value) return "Not provided";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not provided";
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric", ...options });
}

function FilterToolbar({ search, setSearch, searchPlaceholder, filters = [] }) {
  return (
    <div className="admin-toolbar">
      <label className="admin-search"><span aria-hidden="true">⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={searchPlaceholder} /></label>
      {filters.map((filter) => (
        <label className="admin-filter" key={filter.label}>{filter.label}<select value={filter.value} onChange={(event) => filter.onChange(event.target.value)}>
          {filter.options.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
        </select></label>
      ))}
    </div>
  );
}

function EmployeesSection({ onStatus, onDetail }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [period, setPeriod] = useState("all");
  const filters = useMemo(() => ({
    role: "student",
    search,
    status: status === "all" ? "" : status,
    period: period === "all" ? "" : period,
  }), [search, status, period]);
  const paging = useAdminPage(getAdminUsers, filters);
  return (
    <div className="admin-page">
      <PageHeader kicker="EMPLOYEE MANAGEMENT" title="Employees" description="Review employee profiles, account status and application activity." action={<button type="button" className="admin-button admin-button-secondary" onClick={() => exportCsv("careernest-employees.csv", [
        { label: "Name", value: (item) => item.displayName },
        { label: "Email", value: (item) => item.email },
        { label: "Status", value: (item) => item.status },
        { label: "Education", value: (item) => item.education },
      ], paging.items)}>Export current page</button>} />
      <FilterToolbar search={search} setSearch={setSearch} searchPlaceholder="Search name or email" filters={[
        { label: "Status", value: status, onChange: setStatus, options: [{ value: "all", label: "All statuses" }, { value: "active", label: "Active" }, { value: "suspended", label: "Suspended" }] },
        { label: "Registered", value: period, onChange: setPeriod, options: [{ value: "all", label: "Any date" }, { value: "7", label: "Last 7 days" }, { value: "30", label: "Last 30 days" }] },
      ]} />
      <section className="admin-panel admin-table-panel">
        {paging.error && <PageMessage error>{paging.error}</PageMessage>}
        {paging.loading ? <p className="admin-loading">Loading employees…</p> : paging.items.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Student</th><th>Education</th><th>Registered</th><th>Status</th><th>Applications</th><th><span className="admin-sr-only">Actions</span></th></tr></thead><tbody>
          {paging.items.map((profile) => {
            const student = { ...profile, status: profile.accountStatus };
            return <tr key={student.id}><td><div className="admin-person"><span>{student.displayName?.charAt(0) || "J"}</span><div><strong>{student.displayName}</strong><small>{student.email}</small></div></div></td><td>{student.education || "Not provided"}</td><td>{formatDate(student.createdAt)}</td><td><StatusBadge status={student.status} /></td><td>{student.applicationCount}</td><td><div className="admin-row-actions"><button type="button" onClick={() => onDetail(student)}>View</button><button type="button" onClick={() => {
              const status = student.status === "active" ? "suspended" : "active";
              onStatus(student, status, () => paging.updateItem(student.id, { accountStatus: status }));
            }}>{student.status === "active" ? "Suspend" : "Activate"}</button></div></td></tr>;
          })}
        </tbody></table></div> : <EmptyState title="No job hunters match" />}
        <Pagination page={paging.page} pageCount={paging.pageCount} onPage={paging.setPage} />
      </section>
    </div>
  );
}

function CompaniesSection({ onStatus, onDetail }) {
  const [search, setSearch] = useState("");
  const [verification, setVerification] = useState("all");
  const [status, setStatus] = useState("all");
  const filters = useMemo(() => ({
    search,
    verification: verification === "all" ? "" : verification,
    status: status === "all" ? "" : status,
  }), [search, verification, status]);
  const paging = useAdminPage(getAdminCompanies, filters);
  const companies = paging.items.map((company) => ({
    ...company,
    ownerId: company.owner_id,
    contactEmail: company.contact_email,
    verificationStatus: company.verification_status,
    status: company.account_status,
    jobCount: company.job_count,
    createdAt: company.created_at,
  }));
  const updateCompanyStatus = (company, status, reason = "") => {
    onStatus(company, status, reason, () => {
      const patch = ["active", "suspended"].includes(status)
        ? { account_status: status }
        : { verification_status: status };
      paging.updateItem(company.id, patch);
    });
  };
  return (
    <div className="admin-page">
      <PageHeader kicker="COMPANY MANAGEMENT" title="Companies" description="Review company profiles, verification and listing activity." />
      <FilterToolbar search={search} setSearch={setSearch} searchPlaceholder="Search company, industry or location" filters={[
        { label: "Verification", value: verification, onChange: setVerification, options: [{ value: "all", label: "All statuses" }, { value: "verified", label: "Verified" }, { value: "pending", label: "Pending" }, { value: "rejected", label: "Rejected" }] },
        { label: "Account", value: status, onChange: setStatus, options: [{ value: "all", label: "All accounts" }, { value: "active", label: "Active" }, { value: "suspended", label: "Suspended" }] },
      ]} />
      <section className="admin-panel admin-table-panel">
        {paging.error && <PageMessage error>{paging.error}</PageMessage>}
        {paging.loading ? <p className="admin-loading">Loading companies…</p> : companies.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Company</th><th>Industry</th><th>Verification</th><th>Listings</th><th>Status</th><th><span className="admin-sr-only">Actions</span></th></tr></thead><tbody>
          {companies.map((company) => (
            <tr key={company.id}><td><div className="admin-person"><span>{company.name?.charAt(0) || "C"}</span><div><strong>{company.name || "Unnamed company"}</strong><small>{company.location || "Location not set"}</small></div></div></td><td>{company.industry || "Not set"}</td><td><StatusBadge status={company.verificationStatus || "pending"} /></td><td>{company.jobCount}</td><td><StatusBadge status={company.status || "active"} /></td><td><div className="admin-row-actions"><button type="button" onClick={() => onDetail(company)}>View</button>{company.verificationStatus === "pending" && <><button type="button" onClick={() => updateCompanyStatus(company, "verified")}>Approve</button><button type="button" className="danger" onClick={() => {
              const reason = window.prompt("Reason for rejecting this company:");
              if (reason?.trim()) updateCompanyStatus(company, "rejected", reason.trim());
            }}>Reject</button></>}{company.status === "active" ? <button type="button" onClick={() => updateCompanyStatus(company, "suspended")}>Suspend</button> : <button type="button" onClick={() => updateCompanyStatus(company, "active")}>Activate</button>}</div></td></tr>
          ))}
        </tbody></table></div> : <EmptyState title="No companies match" />}
        <Pagination page={paging.page} pageCount={paging.pageCount} onPage={paging.setPage} />
      </section>
    </div>
  );
}

function JobsSection({ categories, jobCategories, jobTypes, jobEdits, onStatus, onDelete, onEdit, onDetail }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [category, setCategory] = useState("all");
  const [type, setType] = useState("all");
  const filters = useMemo(() => ({
    search,
    status: status === "all" ? "" : status,
    category: category === "all" ? "" : category,
    type: type === "all" ? "" : type,
  }), [search, status, category, type]);
  const paging = useAdminPage(getAdminJobs, filters);
  const jobs = paging.items.map((job) => ({
    ...job,
    ...jobEdits[job.id],
    employerId: job.employer_id,
    createdAt: job.created_at,
    applicationUrl: job.application_url,
    deadline: job.deadline,
    rejectionReason: job.rejection_reason,
    type: job.type || job.employment_type,
  }));
  const categoryOptions = [...new Set([...categories.map((item) => item.name), ...jobCategories, ...jobs.map((item) => item.category).filter(Boolean)])];
  const typeOptions = [...new Set([...jobTypes, ...jobs.map((item) => item.type).filter(Boolean)])];
  const updateStatus = (job, status, reason = "") => {
    onStatus(job, status, reason, () => paging.updateItem(job.id, {
      status,
      ...(reason ? { rejection_reason: reason } : {}),
    }));
  };
  return (
    <div className="admin-page">
      <PageHeader kicker="CONTENT MODERATION" title="Job Listings" description="Approve, review and manage public opportunities." action={<button type="button" className="admin-button admin-button-secondary" onClick={() => exportCsv("careernest-jobs.csv", [
        { label: "Title", value: (item) => item.title },
        { label: "Company", value: (item) => item.company },
        { label: "Location", value: (item) => item.location },
        { label: "Type", value: (item) => item.type },
        { label: "Status", value: (item) => item.status },
      ], jobs)}>Export current page</button>} />
      <FilterToolbar search={search} setSearch={setSearch} searchPlaceholder="Search title, company or location" filters={[
        { label: "Status", value: status, onChange: setStatus, options: [{ value: "all", label: "All statuses" }, { value: "pending", label: "Pending" }, { value: "approved", label: "Approved" }, { value: "rejected", label: "Rejected" }, { value: "closed", label: "Closed" }] },
        { label: "Category", value: category, onChange: setCategory, options: [{ value: "all", label: "All categories" }, ...categoryOptions.map((item) => ({ value: item, label: item }))] },
        { label: "Job type", value: type, onChange: setType, options: [{ value: "all", label: "All types" }, ...typeOptions.map((item) => ({ value: item, label: item }))] },
      ]} />
      <section className="admin-panel admin-table-panel">
        {paging.error && <PageMessage error>{paging.error}</PageMessage>}
        {paging.loading ? <p className="admin-loading">Loading job listings…</p> : jobs.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Opportunity</th><th>Category</th><th>Posted</th><th>Deadline</th><th>Status</th><th><span className="admin-sr-only">Actions</span></th></tr></thead><tbody>
          {jobs.map((job) => (
            <tr key={job.id}><td><strong>{job.title}</strong><small>{job.company} · {job.location}</small></td><td>{job.category || "Other"}<small>{job.type}</small></td><td>{formatDate(job.createdAt)}</td><td>{formatDate(job.deadline)}</td><td><StatusBadge status={!isCurrentJob(job) && job.status === "approved" ? "expired" : job.status} /></td><td><div className="admin-row-actions"><button type="button" onClick={() => onDetail(job)}>View</button><button type="button" onClick={() => onEdit(job)}>Edit</button>{job.status === "pending" && <><button type="button" onClick={() => updateStatus(job, "approved")}>Approve</button><button type="button" className="danger" onClick={() => {
              const reason = window.prompt("Reason for rejecting this listing:");
              if (reason?.trim()) updateStatus(job, "rejected", reason.trim());
            }}>Reject</button></>}{job.status === "approved" && <button type="button" className="danger" onClick={() => updateStatus(job, "closed")}>Close</button>}<button type="button" className="danger" onClick={() => onDelete(job, () => paging.removeItem(job.id))}>Delete</button></div></td></tr>
          ))}
        </tbody></table></div> : <EmptyState title="No listings match" />}
        <Pagination page={paging.page} pageCount={paging.pageCount} onPage={paging.setPage} />
      </section>
    </div>
  );
}

function PageHeader({ kicker, title, description, action }) {
  return (
    <header className="admin-page-header">
      <div><span>{kicker}</span><h1>{title}</h1>{description && <p>{description}</p>}</div>
      {action}
    </header>
  );
}

function Overview({ data, onTab, onDetail }) {
  const counts = data?.counts || {};
  const applications = data?.recentApplications || [];
  const pendingJobs = data?.pendingJobs || [];
  const userTrend = (data?.userTrend || []).map((item) => item.count);
  const jobTrend = (data?.jobTrend || []).map((item) => item.count);
  const lastSevenDays = (data?.userTrend || []).map((item) => new Date(`${item.day}T00:00:00`));
  const kpis = [
    ["♟", "Registered Job Hunters", counts.students || 0, "All account profiles", "Current"],
    ["▦", "Total Companies", counts.companies || 0, "Verified and pending", "Current"],
    ["▤", "Job Listings", counts.jobs || 0, "Live and archived", "Current"],
    ["◇", "Applications", counts.applications || 0, "Submitted opportunities", "Current"],
    ["◷", "Pending Approvals", counts.pendingJobs || 0, "Requires review", "Action"],
    ["✓", "Active Listings", counts.activeJobs || 0, "Currently visible", "Current"],
  ];
  const maxTrend = Math.max(1, ...userTrend, ...jobTrend);
  const points = (values) => values.map((value, index) => `${18 + index * 48},${118 - (value / maxTrend) * 88}`).join(" ");
  const statuses = ["submitted", "under-review", "shortlisted", "interview", "accepted", "rejected"];
  const statusCounts = statuses.map((status) => data?.applicationStatusCounts?.[status.replace("-", "_")] || 0);
  return (
    <div className="admin-page">
      <PageHeader kicker="ADMIN OVERVIEW" title="Dashboard" description="Monitor platform activity, listings and account health." />
      <div className="admin-kpi-grid">
        {kpis.map(([icon, label, value, description, comparison]) => (
          <article className="admin-kpi-card" key={label}>
            <div className="admin-kpi-top"><span className="admin-kpi-icon">{icon}</span><span className={comparison === "Action" ? "admin-comparison admin-comparison-action" : "admin-comparison"}>{comparison}</span></div>
            <strong>{value}</strong><h2>{label}</h2><p>{description}</p>
          </article>
        ))}
      </div>
      <div className="admin-chart-grid">
        <section className="admin-panel admin-chart-panel">
          <header><div><span>GROWTH</span><h2>User and job trends</h2></div><StatusBadge status="Active" /></header>
          <div className="admin-line-chart" aria-label="Seven-day growth trend">
            <svg viewBox="0 0 330 130" role="img">
              {[30, 60, 90, 120].map((y) => <line key={y} x1="18" y1={y} x2="306" y2={y} />)}
              <polyline className="admin-chart-line-users" points={points(userTrend)} />
              <polyline className="admin-chart-line-jobs" points={points(jobTrend)} />
              {userTrend.map((value, index) => <circle key={`u${index}`} className="admin-chart-dot-users" cx={18 + index * 48} cy={118 - (value / maxTrend) * 88} r="3" />)}
              {jobTrend.map((value, index) => <circle key={`j${index}`} className="admin-chart-dot-jobs" cx={18 + index * 48} cy={118 - (value / maxTrend) * 88} r="3" />)}
            </svg>
            <div className="admin-chart-labels">{lastSevenDays.map((date) => <span key={date.toISOString()}>{date.toLocaleDateString(undefined, { weekday: "short" })}</span>)}</div>
          </div>
          <div className="admin-chart-legend"><span><i className="users" />Registrations</span><span><i className="jobs" />Job postings</span></div>
        </section>
        <section className="admin-panel">
          <header><div><span>APPLICATIONS</span><h2>Status distribution</h2></div></header>
          <div className="admin-status-bars">
            {statuses.map((status, index) => (
              <div key={status}><span>{statusLabels[status]}</span><div><i style={{ width: `${counts.applications ? Math.max(8, statusCounts[index] / counts.applications * 100) : 0}%` }} /></div><strong>{statusCounts[index]}</strong></div>
            ))}
          </div>
        </section>
      </div>
      <div className="admin-content-grid">
        <section className="admin-panel">
          <header><div><span>RECENT APPLICATIONS</span><h2>Latest submissions</h2></div><button type="button" onClick={() => onTab("applications")}>View all →</button></header>
          {applications.length ? (
            <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Student</th><th>Job / Company</th><th>Date</th><th>Status</th></tr></thead><tbody>
              {applications.slice(0, 5).map((application) => (
                <tr key={application.id}><td><strong>{application.studentName || "Job Hunter"}</strong><small>{application.studentEmail || ""}</small></td><td><strong>{application.jobTitle}</strong><small>{application.company}</small></td><td>{formatDate(application.createdAt)}</td><td><StatusBadge status={application.status} /></td></tr>
              ))}
            </tbody></table></div>
          ) : <EmptyState title="No applications" description="Applications submitted by job hunters will appear here." />}
        </section>
        <section className="admin-panel">
          <header><div><span>ACTIVITY</span><h2>Recent activity</h2></div><button type="button" onClick={() => onTab("activity")}>View log →</button></header>
          <div className="admin-timeline">
            {(data?.recentActivity || []).slice(0, 5).map((item) => (
              <article key={item.id}><span className={item.isPersisted ? "persisted" : ""}>{item.isPersisted ? "✓" : "◇"}</span><div><strong>{item.action}</strong><p>{item.description}</p><small>{formatDate(item.createdAt)} · {item.isPersisted ? "Persisted record" : "Mock activity"}</small></div></article>
            ))}
          </div>
        </section>
      </div>
      {pendingJobs.length > 0 && (
        <section className="admin-panel admin-review-panel">
          <header><div><span>REVIEW QUEUE</span><h2>Listings awaiting approval</h2></div><button type="button" onClick={() => onTab("jobs")}>Manage jobs →</button></header>
          <div className="admin-review-list">{pendingJobs.map((job) => <button type="button" key={job.id} onClick={() => onDetail({ type: "job", title: "Job listing details", entity: job })}><span>{job.title}</span><small>{job.company} · {job.location}</small><StatusBadge status="pending" /></button>)}</div>
        </section>
      )}
    </div>
  );
}

function AdminDashboard({ onNavigate }) {
  const { user, logout } = useAuth();
  const userId = user?.id;
  const [tab, setTab] = useState("overview");
  const [summary, setSummary] = useState(null);
  const [categories, setCategories] = useState([]);
  const [settings, setSettings] = useState({ name: "CareerNest", supportEmail: "", mission: "" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [detail, setDetail] = useState(null);
  const [editJob, setEditJob] = useState(null);
  const [jobEdits, setJobEdits] = useState({});

  const refresh = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError("");
    try {
      setSummary(await adminApi.getOverview());
      setCategories(getRecords("categories"));
      setSettings((current) => ({ ...current, ...(getRecord("settings", "platform") || {}) }));
    } catch (loadError) {
      setError(loadError.message || "Unable to load administrator records.");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  const refreshSummary = useCallback(async () => {
    try {
      setSummary(await adminApi.getOverview());
    } catch (summaryError) {
      setError(summaryError.message || "Unable to refresh administrator summary.");
    }
  }, []);

  const selectTab = useCallback((nextTab) => {
    setTab(nextTab);
    if (nextTab === "overview" && tab !== "overview") refreshSummary();
  }, [refreshSummary, tab]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    function handleDemoChange() {
      setCategories(getRecords("categories"));
      setSettings((current) => ({ ...current, ...(getRecord("settings", "platform") || {}) }));
      if (tab === "overview") refreshSummary();
    }
    window.addEventListener("careernest-admin-change", handleDemoChange);
    window.addEventListener("careernest-data-change", handleDemoChange);
    return () => {
      window.removeEventListener("careernest-admin-change", handleDemoChange);
      window.removeEventListener("careernest-data-change", handleDemoChange);
    };
  }, [refreshSummary, tab]);

  const data = summary || {};

  const notify = (message, type = "success") => setToast({ message, type });

  const setUserStatus = (account, status, onSuccess) => {
    const label = status === "active" ? "activated" : "suspended";
    setConfirmAction({
      title: `${status === "active" ? "Activate" : "Suspend"} account`,
      description: `${account.displayName || account.email} will be ${label}.`,
      confirmLabel: status === "active" ? "Activate" : "Suspend",
      destructive: status !== "active",
      onConfirm: async () => {
        try {
          await adminApi.updateUserStatus(account.id, status);
          onSuccess?.();
          notify(`Account ${label} successfully.`);
        } catch (updateError) {
          notify(updateError.message || "Unable to update account status.", "error");
        } finally {
          setConfirmAction(null);
        }
      },
    });
  };

  const setCompanyStatus = async (company, verificationStatus, rejectionReason = "", onSuccess) => {
    try {
      await adminApi.updateCompanyVerification(
        company.id,
        verificationStatus,
        rejectionReason
      );
      setError("");
      onSuccess?.();
      notify(`Company marked ${verificationStatus}.`);
    } catch (updateError) {
      notify(updateError.message || "Unable to update company verification.", "error");
      setError(updateError.message || "Unable to update company verification.");
    }
  };

  const updateJobStatus = async (job, status, reason = "", onSuccess) => {
    try {
      await adminApi.updateJobStatus(job.id, status, reason);
      setError("");
      onSuccess?.();
      notify(`"${job.title}" marked ${status}.`);
    } catch (updateError) {
      notify(updateError.message || "Unable to update listing.", "error");
      setError(updateError.message || "Unable to update listing.");
    }
  };

  const deleteJob = (job, onSuccess) => {
    setConfirmAction({
      title: "Delete listing",
      description: `Delete "${job.title}" permanently? Listings with applications, saved jobs, or reports cannot be deleted.`,
      confirmLabel: "Delete listing",
      destructive: true,
      onConfirm: async () => {
        try {
          await adminApi.deleteJob(job.id);
          onSuccess?.();
          notify("Listing deleted.");
        } catch (deleteError) {
          notify(deleteError.message || "Unable to delete listing.", "error");
        } finally {
          setConfirmAction(null);
        }
      },
    });
  };

  const saveJobEdit = (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const changes = {
      title: String(form.get("title") || "").trim(),
      company: String(form.get("company") || "").trim(),
      location: String(form.get("location") || "").trim(),
      type: String(form.get("type") || "").trim(),
      category: String(form.get("category") || "").trim(),
      deadline: String(form.get("deadline") || ""),
      description: String(form.get("description") || "").trim(),
      updatedAt: new Date().toISOString(),
    };
    if (!changes.title || !changes.company || !changes.description) {
      setError("Title, company and description are required.");
      return;
    }
    saveRecord("jobs", editJob.id, changes, { merge: true });
    setJobEdits((current) => ({ ...current, [editJob.id]: changes }));
    setEditJob(null);
    notify("Listing updated.");
  };

  const createCategory = (event) => {
    event.preventDefault();
    const name = new FormData(event.currentTarget).get("categoryName")?.trim();
    if (!name) return;
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    saveRecord("categories", id, { name, createdAt: new Date().toISOString() });
    setCategories((current) => [...current.filter((item) => item.id !== id), { id, name }]);
    event.currentTarget.reset();
    notify("Category added.");
  };

  const saveSettings = (event) => {
    event.preventDefault();
    saveRecord("settings", "platform", { ...settings, updatedAt: new Date().toISOString(), updatedBy: user.uid }, { merge: true });
    notify("Admin preferences saved.");
  };

  const closeReport = async (report, onSuccess) => {
    try {
      await adminApi.resolveReport(report.id);
      onSuccess?.();
      notify("Report resolved.");
    } catch (resolveError) {
      notify(resolveError.message || "Unable to resolve report.", "error");
    }
  };

  return (
    <DashboardShell
      title="Administration"
      role="Admin"
      tabs={adminTabs}
      activeTab={tab}
      onTab={selectTab}
      onNavigate={onNavigate}
      onLogout={logout}
      variant="admin"
      sidebarLabel="CAREERNEST ADMIN"
    >
      {toast && <Toast {...toast} onClose={() => setToast(null)} />}
      {confirmAction && <ConfirmModal {...confirmAction} onClose={() => setConfirmAction(null)} />}
      {editJob && (
        <Modal title="Edit job listing" onClose={() => setEditJob(null)} size="admin-modal-large">
          <form className="admin-form-grid" onSubmit={saveJobEdit}>
            <label>Job title<input name="title" defaultValue={editJob.title} required /></label>
            <label>Company<input name="company" defaultValue={editJob.company || ""} required /></label>
            <label>Location<input name="location" defaultValue={editJob.location || ""} /></label>
            <label>Employment type<select name="type" defaultValue={editJob.type || "Full-time"}><option>Internship</option><option>Full-time</option><option>Part-time</option><option>Contract</option><option>Graduate / Entry-Level</option></select></label>
            <label>Category<input name="category" defaultValue={editJob.category || ""} /></label>
            <label>Application deadline<input name="deadline" type="date" defaultValue={editJob.deadline || ""} /></label>
            <label className="admin-span-two">Description<textarea name="description" rows="5" defaultValue={editJob.description || ""} required /></label>
            <div className="admin-modal-actions admin-span-two"><button type="button" className="admin-button admin-button-secondary" onClick={() => setEditJob(null)}>Cancel</button><button type="submit" className="admin-button admin-button-primary">Save changes</button></div>
          </form>
        </Modal>
      )}
      {detail && (
        <Modal title={detail.title} onClose={() => setDetail(null)} size="admin-modal-large">
          {detail.type === "student" && <StudentDetail student={detail.entity} onNavigate={onNavigate} />}
          {detail.type === "company" && <CompanyDetail company={detail.entity} />}
          {detail.type === "job" && <JobDetail job={detail.entity} />}
          {detail.type === "application" && <ApplicationDetail application={detail.entity} />}
        </Modal>
      )}
      {error && <PageMessage error>{error}</PageMessage>}
      {loading ? <div className="admin-loading"><span /><p>Loading administration records…</p></div> : (
        <>
          {tab === "overview" && <Overview data={data} onTab={selectTab} onDetail={setDetail} />}
          {tab === "students" && <EmployeesSection onStatus={setUserStatus} onDetail={(student) => setDetail({ type: "student", title: "Employee profile", entity: student })} />}
          {tab === "employers" && <CompaniesSection onStatus={setCompanyStatus} onDetail={(company) => setDetail({ type: "company", title: "Company profile", entity: company })} />}
          {tab === "jobs" && <JobsSection categories={categories} jobCategories={Object.keys(summary?.jobCategoryCounts || {})} jobTypes={Object.keys(summary?.jobTypeCounts || {})} jobEdits={jobEdits} onStatus={updateJobStatus} onDelete={deleteJob} onEdit={setEditJob} onDetail={(job) => setDetail({ type: "job", title: "Job listing details", entity: job })} />}
          {tab === "applications" && <ApplicationsSection onDetail={(application) => setDetail({ type: "application", title: "Application details", entity: application })} />}
          {tab === "activity" && <ActivitySection />}
          {tab === "reports" && <ReportsSection summary={summary} onResolve={closeReport} />}
          {tab === "categories" && <CategoriesSection categories={categories} onCreate={createCategory} onEdit={(category) => {
            const name = window.prompt("Category name", category.name);
            if (!name?.trim()) return;
            saveRecord("categories", category.id, { name: name.trim() }, { merge: true });
            setCategories((current) => current.map((item) => item.id === category.id ? { ...item, name: name.trim() } : item));
            notify("Category updated.");
          }} onDelete={(category) => setConfirmAction({
            title: "Delete category",
            description: `Delete "${category.name}"? Existing jobs will keep their category text.`,
            confirmLabel: "Delete",
            destructive: true,
            onConfirm: () => {
              removeRecord("categories", category.id);
              setCategories((current) => current.filter((item) => item.id !== category.id));
              setConfirmAction(null);
              notify("Category deleted.");
            },
          })} />}
          {tab === "settings" && <SettingsSection settings={settings} setSettings={setSettings} onSave={saveSettings} />}
        </>
      )}
    </DashboardShell>
  );
}

function ApplicationsSection({ onDetail }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const filters = useMemo(() => ({
    search,
    status: status === "all" ? "" : status.replace("-", "_"),
  }), [search, status]);
  const paging = useAdminPage(getAdminApplications, filters);
  return (
    <div className="admin-page">
      <PageHeader kicker="APPLICATION MANAGEMENT" title="Applications" description="Review submissions and route applicants to the correct profiles." action={<button type="button" className="admin-button admin-button-secondary" onClick={() => exportCsv("careernest-applications.csv", [
        { label: "Student", value: (item) => item.studentName },
        { label: "Job", value: (item) => item.jobTitle },
        { label: "Company", value: (item) => item.company },
        { label: "Status", value: (item) => item.status },
        { label: "Submitted", value: (item) => formatDate(item.createdAt) },
      ], paging.items)}>Export current page</button>} />
      <FilterToolbar search={search} setSearch={setSearch} searchPlaceholder="Search student, job or company" filters={[
        { label: "Status", value: status, onChange: setStatus, options: [{ value: "all", label: "All statuses" }, ...Object.entries(statusLabels).map(([value, label]) => ({ value, label }))] },
      ]} />
      <section className="admin-panel admin-table-panel">
        {paging.error && <PageMessage error>{paging.error}</PageMessage>}
        {paging.loading ? <p className="admin-loading">Loading applications…</p> : paging.items.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Student</th><th>Job</th><th>Company</th><th>Submitted</th><th>Status</th><th><span className="admin-sr-only">Actions</span></th></tr></thead><tbody>
          {paging.items.map((application) => (
            <tr key={application.id}><td><strong>{application.studentName || "Job Hunter"}</strong><small>{application.studentEmail}</small></td><td>{application.jobTitle}</td><td>{application.company}</td><td>{formatDate(application.createdAt)}</td><td><StatusBadge status={application.status} /></td><td><button type="button" className="admin-table-link" onClick={() => onDetail(application)}>View details</button></td></tr>
          ))}
        </tbody></table></div> : <EmptyState title="No applications match" />}
        <Pagination page={paging.page} pageCount={paging.pageCount} onPage={paging.setPage} />
      </section>
    </div>
  );
}

function ActivitySection() {
  const [search, setSearch] = useState("");
  const filters = useMemo(() => ({ search }), [search]);
  const paging = useAdminPage(getAdminActivity, filters);
  return (
    <div className="admin-page">
      <PageHeader kicker="ADMINISTRATIVE AUDIT" title="Activity Logs" description="Review administrator actions recorded in the database." />
      <FilterToolbar search={search} setSearch={setSearch} searchPlaceholder="Search action or entity" />
      <section className="admin-panel admin-table-panel">
        {paging.error && <PageMessage error>{paging.error}</PageMessage>}
        {paging.loading ? <p className="admin-loading">Loading activity…</p> : paging.items.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Action</th><th>Description</th><th>Administrator</th><th>Date & time</th><th>Record</th></tr></thead><tbody>
          {paging.items.map((item) => (
            <tr key={item.id}><td><strong>{item.action}</strong><small>{item.entity_type} · {item.entity_id || ""}</small></td><td>{item.description}</td><td>{item.administrator || "Administrator"}</td><td>{formatDate(item.created_at, { hour: "2-digit", minute: "2-digit" })}</td><td><StatusBadge status="active" /></td></tr>
          ))}
        </tbody></table></div> : <EmptyState title="No activity found" />}
        <Pagination page={paging.page} pageCount={paging.pageCount} onPage={paging.setPage} />
      </section>
    </div>
  );
}

function ReportsSection({ summary, onResolve }) {
  const [period, setPeriod] = useState("30");
  const filters = useMemo(() => ({ period }), [period]);
  const paging = useAdminPage(getAdminReports, filters);
  const reports = paging.items.map((report) => ({
    ...report,
    jobId: report.job_id,
    createdAt: report.created_at,
    status: report.status.replace(/_/g, "-"),
  }));
  const categoryCounts = summary?.jobCategoryCounts || {};
  const applicationCounts = summary?.applicationStatusCounts || {};
  const totalJobs = summary?.counts?.jobs || 0;
  const totalApplications = summary?.counts?.applications || 0;
  return (
    <div className="admin-page">
      <PageHeader kicker="REPORTS & ANALYTICS" title="Reports" description="Platform totals and database-backed report records." action={<button type="button" className="admin-button admin-button-secondary" onClick={() => exportCsv("careernest-admin-report.csv", [
        { label: "Metric", value: (item) => item.metric },
        { label: "Value", value: (item) => item.value },
      ], [
        { metric: "Job Hunters", value: summary?.counts?.students || 0 },
        { metric: "Companies", value: summary?.counts?.companies || 0 },
        { metric: "Jobs", value: totalJobs },
        { metric: "Applications", value: totalApplications },
      ])}>Export report</button>} />
      <div className="admin-report-toolbar"><span>Date range</span><select value={period} onChange={(event) => setPeriod(event.target.value)}><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select><small>Report records within the selected range</small></div>
      <div className="admin-chart-grid">
        <section className="admin-panel"><header><div><span>CATEGORY MIX</span><h2>Listings by category</h2></div></header><div className="admin-distribution">{Object.entries(categoryCounts).map(([label, count]) => <div key={label}><span>{label}</span><div><i style={{ width: `${totalJobs ? Math.max(8, count / totalJobs * 100) : 0}%` }} /></div><strong>{count}</strong></div>)}</div></section>
        <section className="admin-panel"><header><div><span>APPLICATIONS</span><h2>Status distribution</h2></div></header><div className="admin-distribution">{Object.entries(applicationCounts).map(([label, count]) => <div key={label}><span>{statusLabels[label] || label.replace("_", " ")}</span><div><i style={{ width: `${totalApplications ? Math.max(8, count / totalApplications * 100) : 0}%` }} /></div><strong>{count}</strong></div>)}</div></section>
      </div>
      <section className="admin-panel admin-table-panel">
        <header><div><span>LISTING REPORTS</span><h2>Review requests</h2></div></header>
        {paging.error && <PageMessage error>{paging.error}</PageMessage>}
        {paging.loading ? <p className="admin-loading">Loading reports…</p> : reports.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Reason</th><th>Entity</th><th>Reported</th><th>Status</th><th><span className="admin-sr-only">Actions</span></th></tr></thead><tbody>{reports.map((report) => <tr key={report.id}><td><strong>{report.reason}</strong></td><td>{report.jobId}</td><td>{formatDate(report.createdAt)}</td><td><StatusBadge status={report.status} /></td><td>{["pending", "under-review"].includes(report.status) && <button type="button" className="admin-table-link" onClick={() => onResolve(report, () => paging.updateItem(report.id, { status: "resolved" }))}>Resolve</button>}</td></tr>)}</tbody></table></div> : <EmptyState title="No reports" />}
        <Pagination page={paging.page} pageCount={paging.pageCount} onPage={paging.setPage} />
      </section>
    </div>
  );
}

function CategoriesSection({ categories, onCreate, onEdit, onDelete }) {
  return (
    <div className="admin-page">
      <PageHeader kicker="DISCOVERY TAXONOMY" title="Categories" description="Maintain the categories shown across job discovery." />
      <form className="admin-inline-form" onSubmit={onCreate}><input name="categoryName" required maxLength="80" placeholder="New category name" /><button type="submit" className="admin-button admin-button-primary">Add category</button></form>
      <section className="admin-panel admin-table-panel">
        {categories.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Category</th><th>Identifier</th><th><span className="admin-sr-only">Actions</span></th></tr></thead><tbody>{categories.map((category) => <tr key={category.id}><td><strong>{category.name}</strong></td><td><code>{category.id}</code></td><td><div className="admin-row-actions"><button type="button" onClick={() => onEdit(category)}>Edit</button><button type="button" className="danger" onClick={() => onDelete(category)}>Delete</button></div></td></tr>)}</tbody></table></div> : <EmptyState title="No categories" />}
      </section>
    </div>
  );
}

function SettingsSection({ settings, setSettings, onSave }) {
  const [preferences, setPreferences] = useState({
    compactTables: false,
    approvalNotifications: true,
    reportNotifications: true,
  });
  return (
    <div className="admin-page">
      <PageHeader kicker="ADMIN SETTINGS" title="Preferences" description="Configure frontend demo platform and notification preferences." />
      <form className="admin-settings-grid" onSubmit={onSave}>
        <section className="admin-panel"><header><div><span>PLATFORM</span><h2>Platform information</h2></div></header><div className="admin-form-grid"><label>Platform name<input value={settings.name || ""} onChange={(event) => setSettings((current) => ({ ...current, name: event.target.value }))} /></label><label>Support email<input type="email" value={settings.supportEmail || ""} onChange={(event) => setSettings((current) => ({ ...current, supportEmail: event.target.value }))} /></label><label className="admin-span-two">Mission statement<textarea rows="4" value={settings.mission || ""} onChange={(event) => setSettings((current) => ({ ...current, mission: event.target.value }))} /></label></div></section>
        <section className="admin-panel"><header><div><span>PREFERENCES</span><h2>Display and notifications</h2></div></header><div className="admin-toggle-list"><label><span><strong>Compact tables</strong><small>Use denser data rows</small></span><input type="checkbox" checked={preferences.compactTables} onChange={(event) => setPreferences((current) => ({ ...current, compactTables: event.target.checked }))} /></label><label><span><strong>Approval notifications</strong><small>Notify about pending listings</small></span><input type="checkbox" checked={preferences.approvalNotifications} onChange={(event) => setPreferences((current) => ({ ...current, approvalNotifications: event.target.checked }))} /></label><label><span><strong>Report notifications</strong><small>Notify about unresolved reports</small></span><input type="checkbox" checked={preferences.reportNotifications} onChange={(event) => setPreferences((current) => ({ ...current, reportNotifications: event.target.checked }))} /></label></div></section>
        <div className="admin-settings-actions"><button type="submit" className="admin-button admin-button-primary">Save settings</button></div>
      </form>
    </div>
  );
}

function DetailGrid({ items }) {
  return <dl className="admin-detail-grid">{items.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "Not provided"}</dd></div>)}</dl>;
}

function StudentDetail({ student, onNavigate }) {
  const [studentApplications, setStudentApplications] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    adminApi.getApplications({ studentId: student.id, page: 1, pageSize: 100 })
      .then((result) => {
        if (active) setStudentApplications(result.items || []);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || "Unable to load application history.");
      });
    return () => {
      active = false;
    };
  }, [student.id]);
  return (
    <div className="admin-detail">
      <div className="admin-detail-profile"><span>{student.displayName?.charAt(0) || "J"}</span><div><h3>{student.displayName}</h3><p>{student.email}</p><StatusBadge status={student.status} /></div></div>
      <DetailGrid items={[["Education", student.education], ["Phone", student.phone], ["Skills", (student.skills || []).join(", ")], ["Registered", formatDate(student.createdAt)]]} />
      <section><h3>Application history</h3>{error ? <PageMessage error>{error}</PageMessage> : studentApplications.length ? <div className="admin-detail-list">{studentApplications.map((item) => item.jobId ? <button type="button" key={item.id} onClick={() => onNavigate("job-details", item.jobId)}><strong>{item.jobTitle}</strong><span>{item.company}</span><StatusBadge status={item.status} /></button> : <div key={item.id}><strong>{item.jobTitle}</strong><span>{item.company}</span><StatusBadge status={item.status} /></div>)}</div> : <EmptyState title="No applications" />}</section>
    </div>
  );
}

function CompanyDetail({ company }) {
  const [companyJobs, setCompanyJobs] = useState([]);
  const [companyJobCount, setCompanyJobCount] = useState(company.jobCount || 0);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    adminApi.getJobs({ employerId: company.ownerId, page: 1, pageSize: 100 })
      .then((result) => {
        if (active) {
          setCompanyJobCount(result.total || 0);
          setCompanyJobs((result.items || []).map((job) => ({
            ...job,
            createdAt: job.created_at,
            type: job.type || job.employment_type,
          })));
        }
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || "Unable to load company listings.");
      });
    return () => {
      active = false;
    };
  }, [company.ownerId]);
  return (
    <div className="admin-detail">
      <div className="admin-detail-profile"><span>{company.name?.charAt(0) || "C"}</span><div><h3>{company.name || "Unnamed company"}</h3><p>{company.contactEmail}</p><StatusBadge status={company.verificationStatus || "pending"} /></div></div>
      <DetailGrid items={[["Industry", company.industry], ["Location", company.location], ["Website", company.website], ["Account status", company.status], ["Registered", formatDate(company.createdAt)]]} />
      <section><h3>Company profile</h3><p className="admin-detail-description">{company.description || "No company description provided."}</p></section>
      <section><h3>Job listings ({companyJobCount})</h3>{error ? <PageMessage error>{error}</PageMessage> : companyJobs.length ? <div className="admin-detail-list">{companyJobs.map((job) => <div key={job.id}><strong>{job.title}</strong><span>{job.location} · {job.type}</span><StatusBadge status={job.status} /></div>)}</div> : <EmptyState title="No listings" />}</section>
    </div>
  );
}

function JobDetail({ job }) {
  const [applicationCount, setApplicationCount] = useState(0);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    adminApi.getApplications({ jobId: job.id, page: 1, pageSize: 100 })
      .then((result) => {
        if (active) {
          setApplicationCount(result.total || 0);
        }
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || "Unable to load job applications.");
      });
    return () => {
      active = false;
    };
  }, [job.id]);
  return (
    <div className="admin-detail">
      <div className="admin-detail-profile"><span>{job.company?.charAt(0) || "J"}</span><div><h3>{job.title}</h3><p>{job.company}</p><StatusBadge status={job.status} /></div></div>
      <DetailGrid items={[["Location", job.location], ["Employment type", job.type], ["Category", job.category], ["Deadline", formatDate(job.deadline)], ["Applications", error || applicationCount], ["Posting date", formatDate(job.createdAt)]]} />
      <section><h3>Description</h3><p className="admin-detail-description">{job.description || "No description provided."}</p></section>
      {job.applicationUrl && <a className="admin-button admin-button-secondary" href={job.applicationUrl} target="_blank" rel="noreferrer">View original posting ↗</a>}
    </div>
  );
}

function ApplicationDetail({ application }) {
  return (
    <div className="admin-detail">
      <DetailGrid items={[["Student", application.studentName], ["Student email", application.studentEmail], ["Job", application.jobTitle], ["Company", application.company], ["Submitted", formatDate(application.createdAt)], ["Status", statusLabels[application.status] || application.status], ["Source", "Database record"]]} />
      <section><h3>Administrative note</h3><p className="admin-detail-description">Recruiter decisions should be changed only in the employer workflow. This administration view records and exposes application information without arbitrarily changing recruiter status.</p></section>
    </div>
  );
}

export default AdminDashboard;
