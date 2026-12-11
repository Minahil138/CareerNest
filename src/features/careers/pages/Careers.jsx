
import { useState } from "react";
import "../styles/Careers.css";

const careers = [
  {
    id: 1,
    title: "Software Development",
    category: "Technology",
    icon: "{" + " }",
    color: "lavender",
    description:
      "Build websites, mobile applications, and software that solve real-world problems.",
    skills: ["Python", "JavaScript", "Git"],
    roles: ["Frontend Developer", "Backend Developer", "Software Engineer"],
    level: "Beginner friendly",
  },
  {
    id: 2,
    title: "UI/UX Design",
    category: "Design",
    icon: "✳",
    color: "peach",
    description:
      "Create intuitive digital experiences by combining creativity, research, and design.",
    skills: ["Figma", "Wireframing", "Prototyping"],
    roles: ["UI Designer", "UX Researcher", "Product Designer"],
    level: "Beginner friendly",
  },
  {
    id: 3,
    title: "Artificial Intelligence",
    category: "Technology",
    icon: "⌘",
    color: "mint",
    description:
      "Explore intelligent systems, machine learning, and the future of automation.",
    skills: ["Python", "Machine Learning", "Data"],
    roles: ["AI Engineer", "ML Engineer", "AI Research Assistant"],
    level: "Build your foundations",
  },
  {
    id: 4,
    title: "Data Analytics",
    category: "Data",
    icon: "▥",
    color: "butter",
    description:
      "Turn raw information into useful insights that support better decisions.",
    skills: ["Excel", "SQL", "Python"],
    roles: ["Data Analyst", "Business Analyst", "BI Analyst"],
    level: "Beginner friendly",
  },
  {
    id: 5,
    title: "Digital Marketing",
    category: "Business",
    icon: "↗",
    color: "rose",
    description:
      "Help brands grow through digital campaigns, content, and audience research.",
    skills: ["SEO", "Content Strategy", "Analytics"],
    roles: ["SEO Specialist", "Content Marketer", "Social Media Manager"],
    level: "Beginner friendly",
  },
  {
    id: 6,
    title: "Cybersecurity",
    category: "Technology",
    icon: "⬡",
    color: "blue",
    description:
      "Learn how to protect systems, networks, and information from digital threats.",
    skills: ["Networking", "Linux", "Security Basics"],
    roles: ["Security Analyst", "SOC Analyst", "Security Engineer"],
    level: "Build your foundations",
  },
];

const categories = ["All", "Technology", "Design", "Data", "Business"];

function Careers({ onNavigate }) {
  const [activeCategory, setActiveCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [expandedCareer, setExpandedCareer] = useState(null);

  const filteredCareers = careers.filter((career) => {
    const matchesCategory =
      activeCategory === "All" || career.category === activeCategory;

    const searchText = search.toLowerCase().trim();
    const matchesSearch =
      !searchText ||
      career.title.toLowerCase().includes(searchText) ||
      career.description.toLowerCase().includes(searchText) ||
      career.skills.some((skill) =>
        skill.toLowerCase().includes(searchText)
      ) ||
      career.roles.some((role) =>
        role.toLowerCase().includes(searchText)
      );

    return matchesCategory && matchesSearch;
  });

  function scrollToSection(event, sectionId) {
    event.preventDefault();
    document.getElementById(sectionId)?.scrollIntoView({
      behavior: "smooth",
    });
  }

  return (
    <main className="careers-page">
      <header className="careers-navbar">
        <a
          className="careers-brand"
          href="#careers-home"
          onClick={(event) => {
            event.preventDefault();
            onNavigate("home");
          }}
        >
          <span className="brand-mark">c.</span>
          <span>CareerNest</span>
        </a>

        <nav className="careers-nav-links">
          <a
            href="#careers-home"
            onClick={(event) => {
              event.preventDefault();
              onNavigate("home");
            }}
          >
            Home
          </a>

          <a
            href="#career-explore"
            className="active"
            onClick={(event) => scrollToSection(event, "career-explore")}
          >
            Explore Careers
          </a>

          <a
            href="#career-list"
            onClick={(event) => scrollToSection(event, "career-list")}
          >
            Career Paths
          </a>
        </nav>

        <span className="careers-nav-note">Your future, your pace.</span>
      </header>

      <section className="careers-hero" id="careers-home">
        <div className="careers-hero-copy">
          <span className="careers-eyebrow">
            <span className="eyebrow-dot" />
            YOUR NEXT CHAPTER STARTS HERE
          </span>

          <h1>
            Find a career that
            <br />
            feels like <em>you.</em>
          </h1>

          <p>
            Not sure where to begin? Explore different career paths,
            discover the skills that matter, and find a direction that
            matches your interests.
          </p>

          <a
            className="careers-primary-btn"
            href="#career-explore"
            onClick={(event) => scrollToSection(event, "career-explore")}
          >
            Explore career paths <span>↗</span>
          </a>

          <div className="careers-trust-note">
            <span className="trust-sparkle">✳</span>
            A little exploration can open big doors.
          </div>
        </div>

        <div className="careers-hero-art" aria-hidden="true">
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />
          <div className="art-center">
            <span className="art-flower">✳</span>
            <span className="art-center-label">YOUR POTENTIAL</span>
          </div>

          <div className="art-float-card art-card-one">
            <span className="art-icon art-lavender">{"</>"}</span>
            <span>
              <strong>Build</strong>
              <small>Software & apps</small>
            </span>
          </div>

          <div className="art-float-card art-card-two">
            <span className="art-icon art-peach">✳</span>
            <span>
              <strong>Create</strong>
              <small>Design & ideas</small>
            </span>
          </div>

          <div className="art-float-card art-card-three">
            <span className="art-icon art-mint">▥</span>
            <span>
              <strong>Discover</strong>
              <small>Data & insights</small>
            </span>
          </div>

          <span className="art-star star-one">✦</span>
          <span className="art-star star-two">✧</span>
        </div>
      </section>

      <section className="careers-explore" id="career-explore">
        <div className="careers-section-heading">
          <div>
            <span className="careers-eyebrow">EXPLORE YOUR OPTIONS</span>
            <h2>Where could you <em>grow?</em></h2>
            <p>
              Explore fields, discover new possibilities, and take your
              first step toward something meaningful.
            </p>
          </div>

          <span className="career-count-badge">
            {filteredCareers.length} career paths
          </span>
        </div>

        <div className="careers-search-wrap">
          <span className="search-icon">⌕</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search careers, roles, or skills..."
            aria-label="Search careers, roles, or skills"
          />
          {search && (
            <button
              className="clear-search"
              onClick={() => setSearch("")}
              aria-label="Clear search"
            >
              ×
            </button>
          )}
        </div>

        <div className="careers-categories" aria-label="Career categories">
          {categories.map((category) => (
            <button
              key={category}
              className={
                activeCategory === category
                  ? "career-filter active"
                  : "career-filter"
              }
              onClick={() => setActiveCategory(category)}
            >
              {category}
            </button>
          ))}
        </div>

        <div className="careers-grid" id="career-list">
          {filteredCareers.map((career) => {
            const isExpanded = expandedCareer === career.id;

            return (
              <article className="career-card" key={career.id}>
                <div className="career-card-top">
                  <div className={`career-icon ${career.color}`}>
                    {career.icon}
                  </div>
                  <span className="career-category-label">
                    {career.category}
                  </span>
                </div>

                <h3>{career.title}</h3>
                <p className="career-description">{career.description}</p>

                <div className="career-skills">
                  {career.skills.map((skill) => (
                    <span key={skill}>{skill}</span>
                  ))}
                </div>

                {isExpanded && (
                  <div className="career-details">
                    <span className="career-level">{career.level}</span>
                    <h4>Roles to explore</h4>
                    <ul>
                      {career.roles.map((role) => (
                        <li key={role}>{role}</li>
                      ))}
                    </ul>
                    <h4>Skills to start with</h4>
                    <p>{career.skills.join(" · ")}</p>
                  </div>
                )}

                <button
                  className="career-explore-btn"
                  onClick={() =>
                    setExpandedCareer(isExpanded ? null : career.id)
                  }
                  aria-expanded={isExpanded}
                >
                  {isExpanded ? "Show less" : "Explore this path"}
                  <span>{isExpanded ? "↑" : "↗"}</span>
                </button>
              </article>
            );
          })}
        </div>

        {filteredCareers.length === 0 && (
          <div className="careers-empty">
            <span>✳</span>
            <h3>No matching career paths yet</h3>
            <p>Try another search or choose a different category.</p>
            <button
              className="careers-primary-btn"
              onClick={() => {
                setSearch("");
                setActiveCategory("All");
              }}
            >
              Reset filters
            </button>
          </div>
        )}
      </section>

      <section className="careers-bottom-cta">
        <div className="cta-decoration">✳</div>
        <span className="careers-eyebrow">SMALL STEPS COUNT</span>
        <h2>Your future doesn't need to be figured out <em>today.</em></h2>
        <p>
          Start with curiosity. Learn one skill, explore one role, and
          keep moving at your own pace.
        </p>
        <a
          href="#career-explore"
          className="careers-primary-btn"
          onClick={(event) => scrollToSection(event, "career-explore")}
        >
          Keep exploring <span>↗</span>
        </a>
      </section>

      <footer className="careers-footer">
        <a
          className="careers-brand"
          href="#careers-home"
          onClick={(event) => {
            event.preventDefault();
            onNavigate("home");
          }}
        >
          <span className="brand-mark">c.</span>
          <span>CareerNest</span>
        </a>
        <p>Find your direction. Grow into your future.</p>
        <span>© 2026 CareerNest</span>
      </footer>
    </main>
  );
}

export default Careers;
