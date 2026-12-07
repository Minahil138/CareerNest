
import { useCallback, useEffect, useState } from "react";
import OpportunityBoard from "./OpportunityBoard";
import Jobs from "./Jobs";
import Careers from "./Careers";
import About from "./About";
import AuthPage from "./AuthPage";
import Dashboard from "./Dashboard";
import JobDetails from "./JobDetails";
import { AuthProvider } from "./AuthContext";
import { useAuth } from "./useAuth";
import { useJobs } from "./useJobs";
import "./App.css";

const categories = [
  { icon: "⌘", name: "Software Development", count: "Explore current roles" },
  { icon: "✳", name: "UI/UX Design", count: "Explore current roles" },
  { icon: "▤", name: "Data & AI", count: "Explore current roles" },
  { icon: "↗", name: "Marketing", count: "Explore current roles" },
];

function readRoute() {
  const segments = window.location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  if (!segments.length) return { page: "home", jobId: null };
  if (segments[0] === "jobs" && segments[1]) {
    return { page: "job-details", jobId: decodeURIComponent(segments[1]) };
  }
  if (segments[0] === "admin" && segments[1] === "login") return { page: "admin-login", jobId: null };
  if (segments[0] === "admin" && segments[1] === "dashboard") return { page: "admin-dashboard", jobId: null };
  if (segments[0] === "student" && segments[1] === "dashboard") return { page: "student-dashboard", jobId: null };
  if (segments[0] === "employer" && segments[1] === "dashboard") return { page: "employer-dashboard", jobId: null };
  return { page: segments[0], jobId: null };
}

function CareerNestApp() {
  const initialRoute = readRoute();
  const [currentPage, setCurrentPage] = useState(initialRoute.page);
  const [selectedJobId, setSelectedJobId] = useState(initialRoute.jobId);
  const { user, role, loading: authLoading, logout } = useAuth();
  const { jobs: opportunities } = useJobs();
  const featuredJobs = opportunities.slice(0, 3).map((job, index) => ({
    id: job.id,
    company: job.company,
    role: job.title,
    type: job.type,
    location: job.location,
    salary: job.salary || "See posting",
    initials: job.companyInitial,
    color: ["mint", "peach", "lavender"][index],
  }));

  const navigateTo = useCallback((page, value = null) => {
    const paths = {
      home: "",
      jobs: "jobs",
      careers: "careers",
      about: "about",
      login: "login",
      register: "register",
      "admin-login": "admin/login",
      "admin-dashboard": "admin/dashboard",
      "student-dashboard": "student/dashboard",
      "employer-dashboard": "employer/dashboard",
    };
    const path = page === "job-details" ? `jobs/${encodeURIComponent(value || "")}` : paths[page];
    if (path === undefined) return;
    window.history.pushState({}, "", `#/${path}`);
    setCurrentPage(page);
    if (page === "job-details") setSelectedJobId(value);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  useEffect(() => {
    const handleLocationChange = () => {
      const route = readRoute();
      setCurrentPage(route.page);
      setSelectedJobId(route.jobId);
    };
    window.addEventListener("popstate", handleLocationChange);
    window.addEventListener("hashchange", handleLocationChange);
    return () => {
      window.removeEventListener("popstate", handleLocationChange);
      window.removeEventListener("hashchange", handleLocationChange);
    };
  }, []);

  useEffect(() => {
    if (authLoading) return;
    const dashboardRole = {
      "student-dashboard": "student",
      "employer-dashboard": "employer",
      "admin-dashboard": "admin",
    }[currentPage];
    if (!dashboardRole) return;
    if (!user) {
      navigateTo(dashboardRole === "admin" ? "admin-login" : "login");
    } else if (role && role !== dashboardRole) {
      const correctPage = {
        student: "student-dashboard",
        employer: "employer-dashboard",
        admin: "admin-dashboard",
      }[role];
      if (correctPage) navigateTo(correctPage);
    }
  }, [currentPage, user, role, authLoading, navigateTo]);

  if (currentPage === "login" || currentPage === "register" || currentPage === "admin-login") {
    return <AuthPage page={currentPage} onNavigate={navigateTo} />;
  }

  if (["student-dashboard", "employer-dashboard", "admin-dashboard"].includes(currentPage)) {
    return <Dashboard page={currentPage} onNavigate={navigateTo} />;
  }

  if (currentPage === "job-details") {
    return <JobDetails jobId={selectedJobId} onNavigate={navigateTo} />;
  }

  // Render the selected page without changing the existing homepage.
  if (currentPage === "jobs") {
    return <Jobs onNavigate={navigateTo} />;
  }

  if (currentPage === "careers") {
    return <Careers onNavigate={navigateTo} />;
  }

  if (currentPage === "about") {
    return <About onNavigate={navigateTo} />;
  }

  return (
    <div className="app">
      <header className="navbar">
        <a
          className="brand"
          href="#home"
          onClick={(event) => {
            event.preventDefault();
            navigateTo("home");
          }}
        >
          <span className="brand-icon">C</span>
          <span>
            Career<span className="brand-accent">Nest</span>
          </span>
        </a>

        <nav className="nav-links" aria-label="Main navigation">
          <a
            className="active-link"
            href="#home"
            onClick={(event) => {
              event.preventDefault();
              navigateTo("home");
            }}
          >
            Home
          </a>

          <a
            href="#jobs"
            onClick={(event) => {
              event.preventDefault();
              navigateTo("jobs");
            }}
          >
            Find Jobs
          </a>

          <a
            href="#categories"
            onClick={(event) => {
              event.preventDefault();
              navigateTo("careers");
            }}
          >
            Explore Careers
          </a>

          <a
            href="#about"
            onClick={(event) => {
              event.preventDefault();
              navigateTo("about");
            }}
          >
            About Us
          </a>
        </nav>

        <div className="nav-actions">
          <button className="login-button" type="button" onClick={() => navigateTo(user && role ? `${role}-dashboard` : "login")}>
            {user ? "My dashboard" : "Log in"}
          </button>

          <button
            className="primary-button nav-cta"
            type="button"
            onClick={() => navigateTo(user && role ? `${role}-dashboard` : "register")}
          >
            Get Started <span>↗</span>
          </button>
        </div>
      </header>

      <main>
        <section className="hero" id="home">
          <div className="hero-content">
            <div className="eyebrow">
              <span className="status-dot"></span>
              YOUR NEXT CHAPTER STARTS HERE
            </div>

            <h1>
              Find work that
              <br />
              <span>moves you forward.</span>
            </h1>

            <p className="hero-description">
              Discover internships and jobs that match your skills,
              grow your confidence, and bring your career goals closer.
            </p>

            <form
              className="search-bar"
              onSubmit={(event) => {
                event.preventDefault();
                navigateTo("jobs");
              }}
            >
              <label className="search-field">
                <span className="search-icon">⌕</span>
                <input
                  type="search"
                  placeholder="Job title or keyword"
                  aria-label="Job title or keyword"
                />
              </label>

              <span className="search-divider"></span>

              <label className="search-field location-field">
                <span className="search-icon">⌖</span>
                <input
                  type="text"
                  placeholder="City or remote"
                  aria-label="City or remote"
                />
              </label>

              <button
                className="primary-button search-button"
                type="submit"
              >
                Find opportunities <span>→</span>
              </button>
            </form>

            <div className="popular-searches">
              <span>Popular:</span>
              <a
                href="#jobs"
                onClick={(event) => {
                  event.preventDefault();
                  navigateTo("jobs");
                }}
              >
                Software Intern
              </a>
              <a
                href="#jobs"
                onClick={(event) => {
                  event.preventDefault();
                  navigateTo("jobs");
                }}
              >
                UI/UX Design
              </a>
              <a
                href="#jobs"
                onClick={(event) => {
                  event.preventDefault();
                  navigateTo("jobs");
                }}
              >
                Data Analyst
              </a>
            </div>
          </div>

          <div className="hero-visual">
            <OpportunityBoard onNavigate={navigateTo} opportunities={opportunities} />
          </div>
        </section>

        <section
          className="trust-strip"
          aria-label="CareerNest benefits"
        >
          <div>
            <span className="trust-check">✓</span>
            Student-friendly opportunities
          </div>
          <div>
            <span className="trust-check">✓</span>
            Internships and entry-level jobs
          </div>
          <div>
            <span className="trust-check">✓</span>
            One place to start your journey
          </div>
        </section>

        <section className="featured-section" id="featured-jobs">
          <div className="section-heading">
            <div>
              <span className="section-kicker">
                HANDPICKED FOR YOU
              </span>
              <h2>
                Opportunities worth <span>exploring.</span>
              </h2>
              <p>
                Take a look at roles where you can learn, contribute,
                and grow.
              </p>
            </div>

            <a
              className="text-link"
              href="#jobs"
              onClick={(event) => {
                event.preventDefault();
                navigateTo("jobs");
              }}
            >
              View all jobs <span>→</span>
            </a>
          </div>

          <div className="jobs-grid">
            {featuredJobs.map((job) => (
              <article className="job-card" key={job.role}>
                <div className="job-card-top">
                  <div className={`company-logo ${job.color}`}>
                    {job.initials}
                  </div>

                  <button
                    className="save-button"
                    type="button"
                    aria-label={`View ${job.role} details`}
                    title="View opportunity details"
                    onClick={() => navigateTo("job-details", job.id)}
                  >
                    ↗
                  </button>
                </div>

                <span className="job-type">{job.type}</span>
                <h3>{job.role}</h3>
                <p className="company-name">{job.company}</p>

                <div className="job-meta">
                  <span>⌖ {job.location}</span>
                  <span>◷ {job.salary}</span>
                </div>

                <a
                  className="job-card-link"
                  href="#jobs"
                  onClick={(event) => {
                    event.preventDefault();
                    navigateTo("job-details", job.id);
                  }}
                >
                  View opportunity <span>↗</span>
                </a>
              </article>
            ))}
          </div>
        </section>

        <section
          className="section categories-section"
          id="categories"
        >
          <div className="section-heading">
            <div>
              <span className="section-kicker">
                FIND YOUR DIRECTION
              </span>
              <h2>
                Explore by <span>career path.</span>
              </h2>
              <p>
                Start with what interests you. Discover where it could lead.
              </p>
            </div>
          </div>

          <div className="categories-grid">
            {categories.map((category) => (
              <a
                className="category-card"
                href="#career-explore"
                key={category.name}
                onClick={(event) => {
                  event.preventDefault();
                  navigateTo("careers");
                }}
              >
                <span className="category-icon">{category.icon}</span>
                <span className="category-copy">
                  <strong>{category.name}</strong>
                  <small>{category.count}</small>
                </span>
                <span className="category-arrow">↗</span>
              </a>
            ))}
          </div>

          <div className="section-heading">
            <a
              className="text-link"
              href="#career-explore"
              onClick={(event) => {
                event.preventDefault();
                navigateTo("careers");
              }}
            >
              Explore all career paths <span>→</span>
            </a>
          </div>
        </section>

        <section className="cta-section" id="about">
          <div>
            <span className="section-kicker">
              YOUR FUTURE IS A WORK IN PROGRESS
            </span>
            <h2>Every career begins with a first step.</h2>
            <p>
              Explore possibilities, build experience, and find your place.
            </p>
          </div>

          <button
            className="light-button"
            type="button"
            onClick={() => navigateTo("careers")}
          >
            Start exploring <span>→</span>
          </button>

          <span className="cta-decoration">✳</span>
        </section>
      </main>

      <footer className="footer">
        <a
          className="brand footer-brand"
          href="#home"
          onClick={(event) => {
            event.preventDefault();
            navigateTo("home");
          }}
        >
          <span className="brand-icon">C</span>
          <span>
            Career<span className="brand-accent">Nest</span>
          </span>
        </a>

        <p>Helping students take their next career step.</p>

        <span className="copyright">
          © 2026 CareerNest. Built for your next chapter.
        </span>

        <div className="footer-navigation">
          <button type="button" onClick={() => navigateTo("jobs")}>
            Find Jobs
          </button>
          <button type="button" onClick={() => navigateTo("careers")}>
            Explore Careers
          </button>
          <button type="button" onClick={() => navigateTo("about")}>
            About Us
          </button>
          <button type="button" onClick={() => navigateTo("admin-login")}>
            Admin
          </button>
          {user && <button type="button" onClick={() => logout().then(() => navigateTo("home"))}>Log out</button>}
        </div>
      </footer>
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <CareerNestApp />
    </AuthProvider>
  );
}

export default App;
