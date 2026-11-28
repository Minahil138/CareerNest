
import { useMemo, useState } from "react";
import "./Jobs.css";

const jobs = [
  {
    id: 1,
    company: "TechNova",
    initials: "T",
    color: "mint",
    title: "Frontend Developer Intern",
    type: "Internship",
    location: "Remote",
    category: "Development",
    salary: "Paid",
    description:
      "Build modern web interfaces and learn from an experienced development team.",
    skills: ["React", "JavaScript", "CSS"],
    posted: "Recently posted",
  },
  {
    id: 2,
    company: "PixelCraft",
    initials: "P",
    color: "peach",
    title: "UI/UX Design Intern",
    type: "Internship",
    location: "On-site",
    category: "Design",
    salary: "Paid",
    description:
      "Help design intuitive digital experiences and create user-friendly interfaces.",
    skills: ["Figma", "Wireframing", "UI Design"],
    posted: "Recently posted",
  },
  {
    id: 3,
    company: "DataSphere",
    initials: "D",
    color: "lavender",
    title: "Junior Data Analyst",
    type: "Full-time",
    location: "Hybrid",
    category: "Data & AI",
    salary: "Entry level",
    description:
      "Explore datasets, identify patterns, and turn information into useful insights.",
    skills: ["Python", "SQL", "Excel"],
    posted: "Recently posted",
  },
  {
    id: 4,
    company: "CodeBridge",
    initials: "C",
    color: "blue",
    title: "Python Developer Intern",
    type: "Internship",
    location: "Remote",
    category: "Development",
    salary: "Paid",
    description:
      "Contribute to Python projects and strengthen your software development skills.",
    skills: ["Python", "Git", "APIs"],
    posted: "Recently posted",
  },
  {
    id: 5,
    company: "CreativeNest",
    initials: "C",
    color: "peach",
    title: "Graphic Design Intern",
    type: "Internship",
    location: "Hybrid",
    category: "Design",
    salary: "Entry level",
    description:
      "Create visual assets and support creative projects across digital platforms.",
    skills: ["Illustrator", "Typography", "Design"],
    posted: "Recently posted",
  },
  {
    id: 6,
    company: "InsightWorks",
    initials: "I",
    color: "mint",
    title: "AI Research Assistant",
    type: "Full-time",
    location: "On-site",
    category: "Data & AI",
    salary: "Entry level",
    description:
      "Support data experiments and explore practical applications of artificial intelligence.",
    skills: ["Python", "Machine Learning", "Data"],
    posted: "Recently posted",
  },
];

const jobTypes = ["Internship", "Full-time"];
const locations = ["Remote", "Hybrid", "On-site"];
const categories = ["Development", "Design", "Data & AI"];

function Jobs({ onNavigate }) {
  const [search, setSearch] = useState("");
  const [jobType, setJobType] = useState("All");
  const [location, setLocation] = useState("All");
  const [category, setCategory] = useState("All");
  const [savedJobs, setSavedJobs] = useState([]);
  const [showSavedOnly, setShowSavedOnly] = useState(false);

  const filteredJobs = useMemo(() => {
    const query = search.trim().toLowerCase();

    return jobs.filter((job) => {
      const matchesSearch =
        !query ||
        job.title.toLowerCase().includes(query) ||
        job.company.toLowerCase().includes(query) ||
        job.skills.some((skill) =>
          skill.toLowerCase().includes(query)
        );

      const matchesType = jobType === "All" || job.type === jobType;
      const matchesLocation =
        location === "All" || job.location === location;
      const matchesCategory =
        category === "All" || job.category === category;
      const matchesSaved =
        !showSavedOnly || savedJobs.includes(job.id);

      return (
        matchesSearch &&
        matchesType &&
        matchesLocation &&
        matchesCategory &&
        matchesSaved
      );
    });
  }, [search, jobType, location, category, savedJobs, showSavedOnly]);

  function toggleSaved(jobId) {
    setSavedJobs((current) =>
      current.includes(jobId)
        ? current.filter((id) => id !== jobId)
        : [...current, jobId]
    );
  }

  function clearFilters() {
    setSearch("");
    setJobType("All");
    setLocation("All");
    setCategory("All");
    setShowSavedOnly(false);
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

        <a
          className="jobs-home-button"
          href="#home"
          onClick={(event) => {
            event.preventDefault();
            onNavigate("home");
          }}
        >
          Back to Home
        </a>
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
              onClick={() => setShowSavedOnly((current) => !current)}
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

              {filteredJobs.length > 0 ? (
                <div className="jobs-results-grid">
                  {filteredJobs.map((job) => {
                    const isSaved = savedJobs.includes(job.id);

                    return (
                      <article className="find-job-card" key={job.id}>
                        <div className="find-job-card-top">
                          <div
                            className={`find-job-avatar ${job.color}`}
                            aria-hidden="true"
                          >
                            {job.initials}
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
                          <span>
                            <span aria-hidden="true">◷</span> {job.salary}
                          </span>
                        </div>

                        <div className="find-job-skills">
                          {job.skills.map((skill) => (
                            <span key={skill}>{skill}</span>
                          ))}
                        </div>

                        <div className="find-job-card-footer">
                          <span>{job.posted}</span>
                          <button
                            type="button"
                            className="find-job-details"
                            onClick={() =>
                              window.alert(
                                `${job.title} at ${job.company}\n\n${job.description}\n\nLocation: ${job.location}\nType: ${job.type}\n\nThis is a sample listing. Application functionality will be added later.`
                              )
                            }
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
                    available sample listings.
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
      </footer>
    </div>
  );
}

export default Jobs;
