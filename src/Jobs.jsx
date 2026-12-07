
import { useEffect, useMemo, useState } from "react";
import { collection, deleteDoc, doc, getDocs, serverTimestamp, setDoc } from "firebase/firestore";
import { useAuth } from "./useAuth";
import { db } from "./firebase";
import { useJobs } from "./useJobs";
import "./Jobs.css";

function Jobs({ onNavigate }) {
  const { user, role } = useAuth();
  const { jobs, loading, error: loadError } = useJobs();
  const [search, setSearch] = useState("");
  const [jobType, setJobType] = useState("All");
  const [location, setLocation] = useState("All");
  const [category, setCategory] = useState("All");
  const [skill, setSkill] = useState("All");
  const [savedJobs, setSavedJobs] = useState([]);
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [saveError, setSaveError] = useState("");

  const jobTypes = useMemo(() => Array.from(new Set(jobs.map((job) => job.type).filter(Boolean))), [jobs]);
  const locations = useMemo(() => Array.from(new Set(jobs.map((job) => job.location).filter(Boolean))), [jobs]);
  const categories = useMemo(() => Array.from(new Set(jobs.map((job) => job.category).filter(Boolean))), [jobs]);
  const skills = useMemo(() => Array.from(new Set(jobs.flatMap((job) => job.skills || []).filter(Boolean))).sort(), [jobs]);

  useEffect(() => {
    let active = true;
    if (!user || role !== "student" || !db) {
      setSavedJobs([]);
      return undefined;
    }
    getDocs(collection(db, "users", user.uid, "savedJobs"))
      .then((snapshot) => {
        if (active) setSavedJobs(snapshot.docs.map((savedJob) => savedJob.id));
      })
      .catch((error) => {
        if (active) setSaveError(error.message || "Unable to load saved opportunities.");
      });
    return () => {
      active = false;
    };
  }, [user, role]);

  const filteredJobs = useMemo(() => {
    const query = search.trim().toLowerCase();

    return jobs.filter((job) => {
      const matchesSearch =
        !query ||
        (job.title || "").toLowerCase().includes(query) ||
        (job.company || "").toLowerCase().includes(query) ||
        (job.skills || []).some((skill) =>
          skill.toLowerCase().includes(query)
        );

      const matchesType = jobType === "All" || job.type === jobType;
      const matchesLocation =
        location === "All" || job.location === location;
      const matchesCategory =
        category === "All" || job.category === category;
      const matchesSkill =
        skill === "All" || (job.skills || []).includes(skill);
      const matchesSaved =
        !showSavedOnly || savedJobs.includes(job.id);

      return (
        matchesSearch &&
        matchesType &&
        matchesLocation &&
        matchesCategory &&
        matchesSkill &&
        matchesSaved
      );
    });
  }, [jobs, search, jobType, location, category, skill, savedJobs, showSavedOnly]);

  async function toggleSaved(jobId) {
    if (!user || role !== "student") {
      onNavigate("login");
      return;
    }
    setSaveError("");
    try {
      const savedRef = doc(db, "users", user.uid, "savedJobs", jobId);
      if (savedJobs.includes(jobId)) {
        await deleteDoc(savedRef);
        setSavedJobs((current) => current.filter((id) => id !== jobId));
      } else {
        await setDoc(savedRef, { jobId, savedAt: serverTimestamp() });
        setSavedJobs((current) => [...current, jobId]);
      }
    } catch (saveErrorValue) {
      setSaveError(saveErrorValue.message || "Unable to update saved opportunities.");
    }
  }

  function clearFilters() {
    setSearch("");
    setJobType("All");
    setLocation("All");
    setCategory("All");
    setSkill("All");
    setShowSavedOnly(false);
  }

  function verifiedDate(job) {
    const date = job.verifiedAt?.toDate ? job.verifiedAt.toDate() : new Date(job.verifiedAt);
    return Number.isNaN(date.getTime()) ? "Verification date unavailable" : `Verified ${date.toLocaleDateString()}`;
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
          <button className="jobs-home-button" type="button" onClick={() => onNavigate(user && role ? `${role}-dashboard` : "register")}>
            {user ? "Dashboard" : "Sign up"}
          </button>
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

          <div className="jobs-search-box">
            <span className="jobs-search-icon" aria-hidden="true">
              ⌕
            </span>

            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search job title, company, or skill..."
              aria-label="Search by job title, company, or skill"
            />

            {search && (
              <button
                type="button"
                className="jobs-clear-search"
                onClick={() => setSearch("")}
                aria-label="Clear search"
              >
                ×
              </button>
            )}
          </div>

          <div className="jobs-hero-note">
            <span>✓</span> Student-friendly opportunities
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
            </div>

            <button
              type="button"
              className={`saved-filter-button ${
                showSavedOnly ? "saved-filter-active" : ""
              }`}
              onClick={() => {
                if (!user || role !== "student") {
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
                <select
                  id="location-filter"
                  value={location}
                  onChange={(event) => setLocation(event.target.value)}
                >
                  <option value="All">All locations</option>
                  {locations.map((place) => (
                    <option key={place} value={place}>
                      {place}
                    </option>
                  ))}
                </select>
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
                  <strong>{filteredJobs.length}</strong>{" "}
                  {filteredJobs.length === 1
                    ? "opportunity"
                    : "opportunities"}{" "}
                  found
                </p>
                <span>Curated for early-career explorers</span>
              </div>

              {loadError && <p className="portal-error" role="alert">{loadError}</p>}
              {saveError && <p className="portal-error" role="alert">{saveError}</p>}
              {loading ? (
                <div className="jobs-empty-state"><h3>Loading opportunities…</h3></div>
              ) : filteredJobs.length > 0 ? (
                <div className="jobs-results-grid">
                  {filteredJobs.map((job) => {
                    const isSaved = savedJobs.includes(job.id);

                    return (
                      <article className="find-job-card" key={job.id}>
                        <div className="find-job-card-top">
                          <div
                            className="find-job-avatar mint"
                            aria-hidden="true"
                          >
                            {job.companyInitial || job.company?.charAt(0)}
                          </div>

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
                          <span className="find-job-type">{job.type}</span>
                          <span className="find-job-category">
                            {job.category}
                          </span>
                        </div>

                        <h3>{job.title}</h3>
                        <p className="find-job-company">{job.company}</p>

                        <p className="find-job-description">
                          {job.description}
                        </p>

                        <div className="find-job-meta">
                          <span>
                            <span aria-hidden="true">⌖</span> {job.location}
                          </span>
                          {job.salary && <span><span aria-hidden="true">◷</span> {job.salary}</span>}
                        </div>

                        <div className="find-job-skills">
                          {(job.skills || []).map((skill) => (
                            <span key={skill}>{skill}</span>
                          ))}
                        </div>

                        <div className="find-job-card-footer">
                          <span>{verifiedDate(job)}</span>
                          <button
                            type="button"
                            className="find-job-details"
                            onClick={() => onNavigate("job-details", job.id)}
                          >
                            View details <span aria-hidden="true">→</span>
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="jobs-empty-state">
                  <span aria-hidden="true">⌕</span>
                  <h3>No opportunities found</h3>
                  <p>
                    Try another keyword or clear your filters to see all
                    currently verified listings.
                  </p>
                  <button type="button" onClick={clearFilters}>
                    Clear filters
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
        <p>Helping students take their next career step.</p>
        <span>© 2026 CareerNest. Built for your next chapter.</span>
        <button className="jobs-footer-admin" type="button" onClick={() => onNavigate("admin-login")}>Admin sign in</button>
      </footer>
    </div>
  );
}

export default Jobs;
