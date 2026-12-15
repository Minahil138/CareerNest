
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../../auth/hooks/useAuth";
import { USER_ROLES } from "../../../constants/roles";
import { useJobs } from "../hooks/useJobs";
import CompanyLogo from "../components/CompanyLogo";
import { getExternalAvailability, getStatusLabel } from "../services/jobStatus";
import { studentApi } from "../../../services/careernestApi";
import "../styles/Jobs.css";

function matchesJob(job, filters) {
  const query = filters.search.trim().toLowerCase();
  const searchable = `${job.title} ${job.company} ${job.descriptionText || job.description || ""} ${(job.skills || []).join(" ")} ${(job.tags || []).join(" ")} ${job.category}`.toLowerCase();
  const types = job.employmentTypes?.length ? job.employmentTypes : (job.type || "").split(" · ");
  const postedAt = job.publishedAt ? new Date(job.publishedAt).getTime() : NaN;
  const age = Date.now() - postedAt;
  const postedLimit = filters.postedWithin === "Past 24 hours"
    ? 24 * 60 * 60 * 1000
    : filters.postedWithin === "Past 7 days"
      ? 7 * 24 * 60 * 60 * 1000
      : filters.postedWithin === "Past 30 days"
        ? 30 * 24 * 60 * 60 * 1000
        : Infinity;

  return (
    (!query || searchable.includes(query)) &&
    (filters.jobType === "All" || types.includes(filters.jobType)) &&
    (!filters.country.trim() || `${job.countryText || ""} ${job.location || ""}`.toLowerCase().includes(filters.country.trim().toLowerCase())) &&
    (!filters.locationQuery.trim() || (job.location || "").toLowerCase().includes(filters.locationQuery.trim().toLowerCase())) &&
    (filters.category === "All" || job.category === filters.category) &&
    (filters.skill === "All" || [...(job.skills || []), ...(job.tags || [])].some((item) => item.toLowerCase() === filters.skill.toLowerCase())) &&
    (!filters.showSavedOnly || filters.savedJobs.includes(job.id)) &&
    (filters.workMode === "All" || job.workMode === filters.workMode) &&
    (filters.postedWithin === "Any time" || (Number.isFinite(postedAt) && age >= 0 && age <= postedLimit)) &&
    (!filters.salaryOnly || Boolean(job.salary))
  );
}

function Jobs({ onNavigate, initialSearch = "", initialLocation = "" }) {
  const { user, role } = useAuth();
  const {
    jobs,
    loading,
    loadingMore,
    error: loadError,
    hasMore,
    loadMore,
    refreshJobs,
    refreshing,
    lastSuccessfulAt,
    newJobIds,
  } = useJobs();
  const [search, setSearch] = useState(initialSearch);
  const [searchDraft, setSearchDraft] = useState(initialSearch);
  const [jobType, setJobType] = useState("All");
  const [country, setCountry] = useState("");
  const [locationQuery, setLocationQuery] = useState(initialLocation);
  const [category, setCategory] = useState("All");
  const [skill, setSkill] = useState("All");
  const [workMode, setWorkMode] = useState("All");
  const [postedWithin, setPostedWithin] = useState("Any time");
  const [salaryOnly, setSalaryOnly] = useState(false);
  const [sortBy, setSortBy] = useState("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [savedJobs, setSavedJobs] = useState([]);
  const [savedJobRecordIds, setSavedJobRecordIds] = useState({});
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [saveError, setSaveError] = useState("");
  const currentPageRef = useRef(currentPage);
  currentPageRef.current = currentPage;

  useEffect(() => {
    setSearch(initialSearch);
    setSearchDraft(initialSearch);
    setLocationQuery(initialLocation);
  }, [initialSearch, initialLocation]);

  const jobTypes = useMemo(() => Array.from(new Set(jobs.flatMap((job) => job.employmentTypes?.length ? job.employmentTypes : job.type ? job.type.split(" · ") : []).filter(Boolean))), [jobs]);
  const categories = useMemo(() => Array.from(new Set(jobs.map((job) => job.category).filter(Boolean))), [jobs]);
  const skills = useMemo(() => Array.from(new Set(jobs.flatMap((job) => [...(job.skills || []), ...(job.tags || [])]).filter(Boolean))).sort(), [jobs]);

  useEffect(() => {
    if (!user || role !== USER_ROLES.STUDENT) {
      setSavedJobs([]);
      setSavedJobRecordIds({});
      return undefined;
    }
    studentApi.getSavedJobs().then((records) => {
      setSavedJobs(records.map((savedJob) => savedJob.job_snapshot?.id || savedJob.job_id));
      setSavedJobRecordIds(Object.fromEntries(records.map((savedJob) => [
        savedJob.job_snapshot?.id || savedJob.job_id,
        savedJob.job_id,
      ])));
      setSaveError("");
    }).catch((error) => {
      setSaveError(error.message || "Unable to load saved opportunities.");
    });
    return undefined;
  }, [user, role]);

  const filters = useMemo(() => ({
    search,
    jobType,
    country,
    locationQuery,
    category,
    skill,
    workMode,
    postedWithin,
    salaryOnly,
    showSavedOnly,
    savedJobs,
  }), [search, jobType, country, locationQuery, category, skill, workMode, postedWithin, salaryOnly, showSavedOnly, savedJobs]);
  const filterSignature = JSON.stringify([
    search, jobType, country, locationQuery, category, skill,
    workMode, postedWithin, salaryOnly, showSavedOnly, savedJobs, sortBy, pageSize,
  ]);
  const filterSignatureRef = useRef(filterSignature);
  filterSignatureRef.current = filterSignature;

  useEffect(() => {
    setCurrentPage(1);
  }, [filterSignature]);

  const filteredJobs = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = jobs.filter((job) => {
      if (!matchesJob(job, filters)) return false;
      if (job.kind !== "external") return true;
      const status = getExternalAvailability(job);
      return status === "active" || (filters.showSavedOnly && filters.savedJobs.includes(job.id));
    });
    filtered.sort((left, right) => {
      if (sortBy === "relevance" && query) {
        const score = (job) => {
          const title = job.title.toLowerCase();
          const company = job.company.toLowerCase();
          return (title.includes(query) ? 4 : 0) + (company.includes(query) ? 2 : 0) + ((job.skills || []).some((item) => item.toLowerCase().includes(query)) ? 1 : 0);
        };
        const difference = score(right) - score(left);
        if (difference) return difference;
      }
      return new Date(right.publishedAt || 0).getTime() - new Date(left.publishedAt || 0).getTime();
    });
    return filtered;
  }, [jobs, filters, search, sortBy]);

  const loadedPageCount = Math.max(1, Math.ceil(filteredJobs.length / pageSize));
  const totalPages = hasMore ? null : loadedPageCount;
  const firstResult = filteredJobs.length ? (currentPage - 1) * pageSize + 1 : 0;
  const lastResult = Math.min(currentPage * pageSize, filteredJobs.length);
  const pageJobs = (!user && role !== USER_ROLES.STUDENT)
    ? filteredJobs.slice(0, 3)
    : filteredJobs.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const isPublicPreview = !user || role !== USER_ROLES.STUDENT;
  const firstPageNumber = Math.max(1, Math.min(currentPage - 2, loadedPageCount - 4));
  const pageNumbers = Array.from(
    { length: Math.min(5, loadedPageCount) },
    (_, index) => firstPageNumber + index,
  );

  async function goToNextPage() {
    if (currentPage < loadedPageCount) {
      setCurrentPage((page) => page + 1);
      return;
    }
    if (!hasMore || loadingMore) return;

    const requestedPage = currentPage;
    const requestedFilters = filterSignatureRef.current;
    const matchingCountBefore = filteredJobs.length;
    const result = await loadMore();
    if (filterSignatureRef.current !== requestedFilters || currentPageRef.current !== requestedPage) return;

    const matchingAddedCount = result.jobs.filter((job) => matchesJob(job, filters)).length;
    if (matchingCountBefore + matchingAddedCount > requestedPage * pageSize) {
      setCurrentPage(requestedPage + 1);
    }
  }

  async function toggleSaved(jobId) {
    if (!user || role !== USER_ROLES.STUDENT) {
      onNavigate("login");
      return;
    }
    setSaveError("");
    try {
      if (savedJobs.includes(jobId)) {
        const recordId = savedJobRecordIds[jobId] || jobId;
        await studentApi.removeSavedJob(recordId);
        setSavedJobs((current) => current.filter((id) => id !== jobId));
        setSavedJobRecordIds((current) => {
          const next = { ...current };
          delete next[jobId];
          return next;
        });
      } else {
        const job = jobs.find((item) => item.id === jobId);
        if (!job) throw new Error("This listing is no longer available.");
        const savedRecord = await studentApi.saveJob(job);
        setSavedJobs((current) => [...current, jobId]);
        setSavedJobRecordIds((current) => ({ ...current, [jobId]: savedRecord.job_id }));
      }
    } catch (saveErrorValue) {
      setSaveError(saveErrorValue.message || "Unable to update saved opportunities.");
    }
  }

  function clearFilters() {
    setSearch("");
    setSearchDraft("");
    setJobType("All");
    setCountry("");
    setLocationQuery("");
    setCategory("All");
    setSkill("All");
    setWorkMode("All");
    setPostedWithin("Any time");
    setSalaryOnly(false);
    setSortBy("newest");
    setShowSavedOnly(false);
    setCurrentPage(1);
  }

  function postedDate(job) {
    const date = job.publishedAt ? new Date(job.publishedAt) : null;
    return date && !Number.isNaN(date.getTime()) ? `Posted ${date.toLocaleDateString()}` : "Posting date not provided";
  }

  function applySearch(event) {
    event.preventDefault();
    setSearch(searchDraft);
    setCurrentPage(1);
  }

  function scrollToSection(event, sectionId) {
    event.preventDefault();
    document.getElementById(sectionId)?.scrollIntoView({
      behavior: "smooth",
    });
  }

  return (
    <div className="jobs-page">
      <header className="jobs-navbar">
        <a
          className="jobs-brand"
          href="#home"
          onClick={(event) => {
            event.preventDefault();
            onNavigate("home");
          }}
        >
          <span className="jobs-brand-icon">C</span>
          <span>
            Career<span>Nest</span>
          </span>
        </a>

        <nav className="jobs-nav-links" aria-label="Main navigation">
          <a
            href="#home"
            onClick={(event) => {
              event.preventDefault();
              onNavigate("home");
            }}
          >
            Home
          </a>

          <a
            className="jobs-active-link"
            href="#jobs-list"
            onClick={(event) => scrollToSection(event, "jobs-list")}
          >
            Find Jobs
          </a>

          <a
            href="#categories"
            onClick={(event) => {
              event.preventDefault();
              onNavigate("careers");
            }}
          >
            Explore Careers
          </a>

          <a
            href="#about"
            onClick={(event) => {
              event.preventDefault();
              onNavigate("about");
            }}
          >
            About Us
          </a>
        </nav>

        <div className="jobs-header-actions">
          <button className="jobs-home-button" type="button" onClick={() => onNavigate(user && role ? `${role}-dashboard` : "login")}>
            {user && role ? "My dashboard" : "Log in"}
          </button>
          {!user && (
            <button className="jobs-home-button" type="button" onClick={() => onNavigate("register")}>
              Sign up
            </button>
          )}
        </div>
      </header>

      <main>
        <section className="jobs-hero">
          <span className="jobs-eyebrow">
            YOUR NEXT OPPORTUNITY AWAITS
          </span>

          <h1>
            Find a role that
            <br />
            <span>moves you forward.</span>
          </h1>

          <p>
            Explore internships and entry-level jobs, discover new
            possibilities, and take the next step in your career.
          </p>

          <form className="jobs-search-box" onSubmit={applySearch}>
            <span className="jobs-search-icon" aria-hidden="true">⌕</span>
            <input
              type="search"
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              placeholder="Search job title, company, skills, or keywords..."
              aria-label="Search job title, company, skills, or keywords"
            />
            {searchDraft && <button type="button" className="jobs-clear-search" onClick={() => { setSearchDraft(""); setSearch(""); }} aria-label="Clear search">×</button>}
            <button type="submit" className="jobs-search-submit">Search</button>
          </form>

          <label className="jobs-location-search-label">
            <span>City or location</span>
            <input className="jobs-location-search" type="search" value={locationQuery} onChange={(event) => setLocationQuery(event.target.value)} placeholder="City, region, or remote" aria-label="Filter by city or location" />
          </label>

          <div className="jobs-hero-note">
            <span>✓</span> Job Hunter-friendly opportunities
            <span>✓</span> Internships and entry-level roles
          </div>
        </section>

        <section className="jobs-content" id="jobs-list">
          <div className="jobs-section-heading">
            <div>
              <span className="jobs-section-kicker">
                EXPLORE YOUR OPTIONS
              </span>
              <h2>Find your next opportunity.</h2>
              <p>Use the filters to find roles that fit your interests.</p>
              {lastSuccessfulAt && (
                <p>Last successful update: {new Date(lastSuccessfulAt).toLocaleString()}</p>
              )}
            </div>
            <div className="jobs-refresh-actions">
              {newJobIds.length > 0 && <span className="find-job-new">{newJobIds.length} new</span>}
              <button
                type="button"
                className="saved-filter-button"
                onClick={refreshJobs}
                disabled={refreshing}
              >
                {refreshing ? "Refreshing..." : "Refresh Jobs"}
              </button>
              <button
              type="button"
              className={`saved-filter-button ${
                showSavedOnly ? "saved-filter-active" : ""
              }`}
              onClick={() => {
                if (!user || role !== USER_ROLES.STUDENT) {
                  onNavigate("login");
                  return;
                }
                setShowSavedOnly((current) => !current);
              }}
              aria-pressed={showSavedOnly}
            >
              {showSavedOnly ? "♥ Viewing saved" : "♡ Saved jobs"}
              <span>({savedJobs.length})</span>
              </button>
            </div>
          </div>

          <div className="jobs-layout">
            <aside className="jobs-filters">
              <div className="filter-heading">
                <h3>Filters</h3>
                <button type="button" onClick={clearFilters}>
                  Clear all
                </button>
              </div>

              <div className="filter-group">
                <label htmlFor="job-type-filter">Job type</label>
                <select
                  id="job-type-filter"
                  value={jobType}
                  onChange={(event) => setJobType(event.target.value)}
                >
                  <option value="All">All job types</option>
                  {jobTypes.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>

              <div className="filter-group">
                <label htmlFor="location-filter">Location</label>
                <input
                  type="search"
                  id="location-filter"
                  value={country}
                  onChange={(event) => setCountry(event.target.value)}
                  placeholder="Country or region"
                />
              </div>

              <div className="filter-group">
                <label htmlFor="category-filter">Category</label>
                <select
                  id="category-filter"
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                >
                  <option value="All">All categories</option>
                  {categories.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              <div className="filter-group">
                <label htmlFor="skill-filter">Skill</label>
                <select
                  id="skill-filter"
                  value={skill}
                  onChange={(event) => setSkill(event.target.value)}
                >
                  <option value="All">All skills</option>
                  {skills.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </div>

              <div className="filter-group">
                <label htmlFor="work-mode-filter">Work arrangement</label>
                <select id="work-mode-filter" value={workMode} onChange={(event) => setWorkMode(event.target.value)}>
                  <option>All</option><option>Remote</option><option>Hybrid</option><option>On-site</option><option>Not specified</option>
                </select>
              </div>

              <div className="filter-group">
                <label htmlFor="posted-filter">Date posted</label>
                <select id="posted-filter" value={postedWithin} onChange={(event) => setPostedWithin(event.target.value)}>
                  <option>Any time</option><option>Past 24 hours</option><option>Past 7 days</option><option>Past 30 days</option>
                </select>
              </div>

              <label className="filter-checkbox"><input type="checkbox" checked={salaryOnly} onChange={(event) => setSalaryOnly(event.target.checked)} /> Salary information provided</label>

              <div className="filter-tip">
                <span aria-hidden="true">✦</span>
                <strong>Career tip</strong>
                <p>
                  Start with roles that match your interests, then explore
                  opportunities that help you learn new skills.
                </p>
              </div>
            </aside>

            <div className="jobs-results">
              <div className="jobs-results-top">
                <p>
                  <strong>{isPublicPreview ? Math.min(3, filteredJobs.length) : filteredJobs.length}</strong>{" "}
                  {isPublicPreview ? "preview opportunities" : hasMore ? "loaded matches" : filteredJobs.length === 1 ? "opportunity found" : "opportunities found"}
                </p>
                <label className="jobs-sort">Sort by
                  <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}><option value="newest">Newest</option><option value="relevance">Relevance</option></select>
                </label>
              </div>

              {loadError && (
                <div className="jobs-load-error" role="alert">
                  <p>{loadError}</p>
                  {hasMore && <button type="button" onClick={loadMore} disabled={loadingMore}>{loadingMore ? "Retrying…" : "Retry loading jobs"}</button>}
                </div>
              )}
              {saveError && <p className="portal-error" role="alert">{saveError}</p>}
              {loading ? (
                <div className="jobs-empty-state"><h3>Loading opportunities…</h3></div>
              ) : filteredJobs.length > 0 ? (
                <>
                  <p className="jobs-results-range">
                    {isPublicPreview
                      ? `Showing ${pageJobs.length} of ${filteredJobs.length} matching opportunities`
                      : `Showing ${firstResult}–${lastResult} of ${filteredJobs.length} loaded ${filteredJobs.length === 1 ? "job" : "jobs"}${hasMore ? " · more results may be available from the job sources" : ""}`}
                  </p>
                  <div className="jobs-results-grid">
                  {pageJobs.map((job) => {
                    const isSaved = savedJobs.includes(job.id);
                    const availability = getExternalAvailability(job);
                    const statusLabel = job.kind === "external" ? getStatusLabel(availability) : (job.status === "closed" ? "Applications Closed" : "Employer Listing");
                    const applicationDisabled = (job.kind === "external" || job.kind === "employer") && ["closed", "expired", "unavailable"].includes(availability) || job.status === "closed";

                    return (
                      <article className="find-job-card" key={job.id}>
                        <div className="find-job-card-top">
                          <CompanyLogo src={job.companyLogoUrl} name={job.company} imageClassName="find-job-avatar external-job-logo" placeholderClassName="find-job-avatar mint" />

                          <button
                            type="button"
                            className={`find-job-save ${
                              isSaved ? "is-saved" : ""
                            }`}
                            onClick={() => toggleSaved(job.id)}
                            aria-label={
                              isSaved
                                ? `Remove ${job.title} from saved jobs`
                                : `Save ${job.title}`
                            }
                            aria-pressed={isSaved}
                            title={
                              isSaved ? "Remove saved job" : "Save job"
                            }
                          >
                            {isSaved ? "♥" : "♡"}
                          </button>
                        </div>

                        <div className="find-job-tags">
                          {job.type && <span className="find-job-type">{job.type}</span>}
                          <span className="find-job-category">
                            {job.category}
                          </span>
                          {newJobIds.includes(job.id) && <span className="find-job-new">New</span>}
                          {job.kind === "external" && <span className={`find-job-status status-${availability}`}>{statusLabel}</span>}
                        </div>

                        <h3>{job.title}</h3>
                        <p className="find-job-company">{job.company}</p>

                        <p className="find-job-description">
                          {job.descriptionText || job.description || "No description was provided by the source."}
                        </p>

                        <div className="find-job-meta">
                          {job.location && <span><span aria-hidden="true">⌖</span> {job.location}</span>}
                          {job.workMode && <span>{job.workMode}</span>}
                          {job.salary && <span><span aria-hidden="true">◷</span> {job.salary}</span>}
                        </div>

                        <div className="find-job-skills">
                          {[...(job.skills || []), ...(job.tags || [])].slice(0, 5).map((skill) => (
                            <span key={skill}>{skill}</span>
                          ))}
                        </div>

                        <div className="find-job-card-footer">
                          <span>{job.isStale ? "Cached listing — may be inactive" : `${job.source || "CareerNest"} · ${postedDate(job)}`}</span>
                          <button
                            type="button"
                            className="find-job-details"
                            onClick={() => onNavigate("job-details", job.id)}
                          >
                            View details <span aria-hidden="true">→</span>
                          </button>
                        </div>
                        <div className="find-job-actions">
                          {job.applicationUrl && !applicationDisabled && <a className="find-job-details" href={job.applicationUrl} target="_blank" rel="noreferrer">Apply / original posting ↗</a>}
                          {applicationDisabled && <span className="find-job-unavailable">{availability === "closed" ? "Applications closed" : availability === "expired" ? "This listing has expired" : "Availability could not be verified"}</span>}
                          {job.sourceUrl && <a className="find-job-source" href={job.sourceUrl} target="_blank" rel="noreferrer">Source: {job.source} ↗</a>}
                        </div>
                      </article>
                    );
                  })}
                  </div>
                  {isPublicPreview && (
                    <section className="jobs-public-preview" role="region" aria-label="Create an account to see all opportunities">
                      <div>
                        <span className="jobs-section-kicker">MORE OPPORTUNITIES AVAILABLE</span>
                        <h3>Create an account or log in to see all opportunities.</h3>
                        <p>Save jobs, track applications, and continue your job search.</p>
                      </div>
                      <div className="jobs-public-preview-actions">
                        <button type="button" className="jobs-search-submit" onClick={() => onNavigate("register")}>Create account</button>
                        <button type="button" className="saved-filter-button" onClick={() => onNavigate("login")}>Log in</button>
                      </div>
                    </section>
                  )}
                  {!isPublicPreview && <nav className="jobs-pagination" aria-label="Job listing pages">
                    <label className="jobs-page-size">Rows per page
                      <select value={pageSize} onChange={(event) => setPageSize(Number(event.target.value))}>
                        <option value={10}>10</option>
                        <option value={20}>20</option>
                        <option value={50}>50</option>
                      </select>
                    </label>
                    <div className="jobs-page-controls">
                      <button type="button" onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} disabled={currentPage === 1} aria-label="Previous page">Previous</button>
                      {pageNumbers.map((page) => (
                        <button key={page} type="button" className={page === currentPage ? "is-current" : ""} onClick={() => setCurrentPage(page)} aria-current={page === currentPage ? "page" : undefined}>
                          {page}
                        </button>
                      ))}
                      <button type="button" onClick={goToNextPage} disabled={loadingMore || (!hasMore && currentPage >= loadedPageCount)} aria-label="Next page">
                        {loadingMore ? "Loading…" : "Next"}
                      </button>
                    </div>
                    <span className="jobs-page-indicator">
                      Page {currentPage}{totalPages ? ` of ${totalPages}` : " · more pages may be available"}
                    </span>
                  </nav>}
                </>
              ) : (
                <div className="jobs-empty-state">
                  <span aria-hidden="true">⌕</span>
                  <h3>{hasMore ? "No loaded opportunities match yet" : "No opportunities found"}</h3>
                  <p>
                    {hasMore
                      ? "More provider pages may contain matching listings. Load another page or adjust your filters."
                      : "Try another keyword or clear your filters to see all currently available live listings."}
                  </p>
                  <button type="button" onClick={hasMore ? loadMore : clearFilters} disabled={loadingMore}>
                    {loadingMore ? "Loading…" : hasMore ? "Load more live listings" : "Clear filters"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="jobs-bottom-cta">
          <div>
            <span className="jobs-section-kicker">
              YOUR JOURNEY STARTS HERE
            </span>
            <h2>Every step forward counts.</h2>
            <p>
              Keep exploring, keep learning, and find a role where you can grow.
            </p>
          </div>
          <a
            href="#jobs-list"
            onClick={(event) => scrollToSection(event, "jobs-list")}
          >
            Explore opportunities ↑
          </a>
        </section>
      </main>

      <footer className="jobs-footer">
        <a
          className="jobs-brand"
          href="#home"
          onClick={(event) => {
            event.preventDefault();
            onNavigate("home");
          }}
        >
          <span className="jobs-brand-icon">C</span>
          <span>
            Career<span>Nest</span>
          </span>
        </a>
        <p>Helping job hunters take their next career step.</p>
        <span>© 2026 CareerNest. Built for your next chapter.</span>
        <button className="jobs-footer-admin" type="button" onClick={() => onNavigate("admin-login")}>Admin sign in</button>
      </footer>
    </div>
  );
}

export default Jobs;
