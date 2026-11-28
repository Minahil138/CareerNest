
import { useState } from "react";
import OpportunityBoard from "./OpportunityBoard";
import Jobs from "./Jobs";
import Careers from "./Careers";
import About from "./About";
import "./App.css";

const featuredJobs = [
  {
    company: "TechNova",
    role: "Frontend Developer Intern",
    type: "Internship",
    location: "Remote",
    salary: "Paid",
    initials: "T",
    color: "mint",
  },
  {
    company: "PixelCraft",
    role: "UI/UX Design Intern",
    type: "Internship",
    location: "Islamabad, Pakistan",
    salary: "Paid",
    initials: "P",
    color: "peach",
  },
  {
    company: "DataSphere",
    role: "Junior Data Analyst",
    type: "Full-time",
    location: "Hybrid",
    salary: "Entry level",
    initials: "D",
    color: "lavender",
  },
];

const categories = [
  { icon: "⌘", name: "Software Development", count: "120+ opportunities" },
  { icon: "✳", name: "UI/UX Design", count: "85+ opportunities" },
  { icon: "▤", name: "Data & AI", count: "96+ opportunities" },
  { icon: "↗", name: "Marketing", count: "70+ opportunities" },
];

function App() {
  const [currentPage, setCurrentPage] = useState("home");

  const navigateTo = (page) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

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
          <button
            className="login-button"
            type="button"
            onClick={() => {
              window.alert(
                "The login page has not been created yet."
              );
            }}
          >
            Log in
          </button>

          <button
            className="primary-button nav-cta"
            type="button"
            onClick={() => navigateTo("jobs")}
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
            <OpportunityBoard />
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
                    aria-label={`Save ${job.role}`}
                    title="Save opportunity"
                    onClick={() => navigateTo("jobs")}
                  >
                    ♡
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
                    navigateTo("jobs");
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
        </div>
      </footer>
    </div>
  );
}

export default App;
