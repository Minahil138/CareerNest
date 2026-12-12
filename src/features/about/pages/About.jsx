
import "../styles/About.css";

const values = [
  {
    number: "01",
    icon: "✳",
    title: "Explore without pressure",
    description:
      "You don't need to have everything figured out. Discover different career paths and take your time finding what interests you.",
    color: "about-lavender",
  },
  {
    number: "02",
    icon: "↗",
    title: "Make opportunities accessible",
    description:
      "Find internships, entry-level roles, and career ideas designed to help you take your first steps into the professional world.",
    color: "about-peach",
  },
  {
    number: "03",
    icon: "✦",
    title: "Grow one skill at a time",
    description:
      "Understand the skills different careers require and create your own learning journey, one small step at a time.",
    color: "about-mint",
  },
];

function About({ onNavigate }) {
  function scrollToSection(event, sectionId) {
    event.preventDefault();
    document.getElementById(sectionId)?.scrollIntoView({
      behavior: "smooth",
    });
  }

  return (
    <main className="about-page">
      <header className="about-navbar">
        <a
          className="about-brand"
          href="#about-home"
          onClick={(event) => {
            event.preventDefault();
            onNavigate("home");
          }}
        >
          <span className="about-brand-mark">c.</span>
          <span>CareerNest</span>
        </a>

        <nav className="about-nav-links" aria-label="About page navigation">
          <a
            href="#about-home"
            onClick={(event) => {
              event.preventDefault();
              onNavigate("home");
            }}
          >
            Home
          </a>

          <a
            href="#our-story"
            onClick={(event) => scrollToSection(event, "our-story")}
          >
            Our Story
          </a>

          <a
            href="#our-values"
            onClick={(event) => scrollToSection(event, "our-values")}
          >
            Our Values
          </a>

          <a
            href="#our-mission"
            onClick={(event) => scrollToSection(event, "our-mission")}
          >
            Our Mission
          </a>
        </nav>

        <span className="about-nav-note">A place to begin.</span>
      </header>

      <section className="about-hero" id="about-home">
        <div className="about-hero-copy">
          <span className="about-eyebrow">
            <span className="about-eyebrow-dot" />
            A LITTLE ABOUT US
          </span>

          <h1>
            Every journey
            <br />
            begins with
            <br />
            <em>a possibility.</em>
          </h1>

          <p>
            Finding your direction shouldn't feel overwhelming. CareerNest
            is designed to help job hunters and early-career explorers discover
            opportunities, explore career paths, and move forward with
            greater confidence.
          </p>

          <a
            href="#our-story"
            className="about-primary-btn"
            onClick={(event) => scrollToSection(event, "our-story")}
          >
            Get to know us <span>↗</span>
          </a>

          <div className="about-hero-note">
            <span>✳</span>
            Your journey is your own. We're here to help you explore it.
          </div>
        </div>

        <div
          className="about-hero-art"
          aria-label="Illustration of a growing plant"
        >
          <div className="about-art-halo" />
          <div className="about-art-sun" />
          <div className="about-art-orbit about-orbit-one" />
          <div className="about-art-orbit about-orbit-two" />

          <div className="about-art-pot">
            <svg
              viewBox="0 0 240 270"
              role="img"
              aria-label="A small plant growing in a pot"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M120 194 C120 155 118 113 120 72"
                fill="none"
                stroke="#54765B"
                strokeWidth="5"
                strokeLinecap="round"
              />
              <path
                d="M119 128 C91 124 75 104 77 82 C100 82 119 98 119 128Z"
                fill="#789778"
              />
              <path
                d="M121 103 C123 74 145 57 169 59 C168 84 150 103 121 103Z"
                fill="#9EB49A"
              />
              <path
                d="M119 157 C91 155 73 139 69 117 C95 117 115 134 119 157Z"
                fill="#91A88A"
              />
              <path
                d="M121 144 C144 138 158 121 159 101 C138 104 123 121 121 144Z"
                fill="#66886B"
              />
              <path
                d="M76 190 L164 190 L153 253 Q120 265 87 253Z"
                fill="#C99374"
              />
              <path
                d="M69 184 Q120 176 171 184 L164 202 Q120 211 76 202Z"
                fill="#E0B79B"
              />
              <path
                d="M89 215 Q120 224 151 215"
                fill="none"
                stroke="#B98263"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <circle cx="179" cy="80" r="4" fill="#B6A87E" />
              <path
                d="M62 65 L66 74 L75 78 L66 82 L62 91 L58 82 L49 78 L58 74Z"
                fill="#B6A87E"
              />
            </svg>
          </div>

          <div className="about-floating-note">
            <span className="about-floating-icon">✦</span>
            <span>
              <strong>Room to grow</strong>
              <small>One step at a time</small>
            </span>
          </div>

          <span className="about-art-sparkle sparkle-a">✧</span>
          <span className="about-art-sparkle sparkle-b">✦</span>
        </div>
      </section>

      <section className="about-story" id="our-story">
        <div className="about-story-label">
          <span className="about-eyebrow">THE IDEA BEHIND CAREERNEST</span>
          <span className="about-story-number">01 / OUR STORY</span>
        </div>

        <div className="about-story-content">
          <h2>
            Because figuring out
            <br />
            your future shouldn't
            <br />
            mean figuring it out <em>alone.</em>
          </h2>

          <div className="about-story-text">
            <p>
              There are so many career possibilities out there, but knowing
              where to start can be difficult. Which skills should you learn?
              What roles might suit you? Where can you find your first
              opportunity?
            </p>

            <p>
              CareerNest is built around making that exploration feel more
              approachable. It brings career discovery and opportunity
              exploration together in one welcoming space.
            </p>

            <p>
              Whether you're choosing a direction, building your skills, or
              looking for your first experience, you deserve a place to start.
            </p>
          </div>
        </div>

        <div className="about-story-bottom">
          <span className="about-story-flower">✳</span>
          <p>
            You don't need a perfect plan.
            <strong> You just need a place to begin.</strong>
          </p>
        </div>
      </section>

      <section className="about-values" id="our-values">
        <div className="about-section-heading">
          <span className="about-eyebrow">WHAT MATTERS TO US</span>
          <h2>
            Built around <em>your growth.</em>
          </h2>
          <p>
            Career exploration should feel clear, encouraging, and full of
            possibilities.
          </p>
        </div>

        <div className="about-values-grid">
          {values.map((value) => (
            <article className="about-value-card" key={value.number}>
              <div className="about-value-top">
                <span className="about-value-number">{value.number}</span>
                <span className={`about-value-icon ${value.color}`}>
                  {value.icon}
                </span>
              </div>

              <h3>{value.title}</h3>
              <p>{value.description}</p>

              <span className="about-value-decoration">✳</span>
            </article>
          ))}
        </div>
      </section>

      <section className="about-mission" id="our-mission">
        <div className="about-mission-decoration" aria-hidden="true">
          ✳
        </div>

        <div className="about-mission-content">
          <span className="about-eyebrow">OUR MISSION</span>

          <h2>
            Helping you turn
            <br />
            <em>possibilities into progress.</em>
          </h2>

          <p>
            Our mission is to make career exploration and early opportunities
            easier to navigate, so job hunters and aspiring professionals can
            discover their options, build useful skills, and take their next
            steps with confidence.
          </p>

          <a
            href="#about-home"
            className="about-primary-btn"
            onClick={(event) => scrollToSection(event, "about-home")}
          >
            Keep moving forward <span>↑</span>
          </a>
        </div>
      </section>

      <footer className="about-footer">
        <a
          className="about-brand"
          href="#about-home"
          onClick={(event) => {
            event.preventDefault();
            onNavigate("home");
          }}
        >
          <span className="about-brand-mark">c.</span>
          <span>CareerNest</span>
        </a>

        <p>Find your direction. Grow into your future.</p>

        <a
          href="#about-home"
          className="about-back-top"
          onClick={(event) => scrollToSection(event, "about-home")}
        >
          Back to top ↑
        </a>
      </footer>
    </main>
  );
}

export default About;
