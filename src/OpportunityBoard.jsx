
import "./OpportunityBoard.css";

const opportunities = [
  {
    company: "PixelCraft",
    initial: "P",
    title: "UI/UX Design Intern",
    type: "Internship",
    color: "peach",
  },
  {
    company: "DataSphere",
    initial: "D",
    title: "Junior Data Analyst",
    type: "Full-time",
    color: "lavender",
  },
  {
    company: "SkillBridge",
    initial: "S",
    title: "Marketing Intern",
    type: "Internship",
    color: "mint",
  },
];

function OpportunityBoard() {
  return (
    <div className="opportunity-board" aria-label="Career opportunities preview">
      <div className="board-glow" />

      <div className="board-sparkle sparkle-one">✦</div>
      <div className="board-sparkle sparkle-two">✧</div>
      <div className="board-sparkle sparkle-three">✦</div>

      {/* Featured opportunity */}
      <article className="featured-opportunity">
        <div className="featured-top">
          <div className="company-avatar technova-avatar">T</div>

          <div className="featured-company">
            <div className="company-name">
              TechNova <span className="verified-mark">✓</span>
            </div>
            <span className="job-type-pill">Internship</span>
          </div>

          <button
            className="board-bookmark"
            type="button"
            aria-label="Save Frontend Developer Intern"
            title="Save opportunity"
            onClick={(event) => {
              const button = event.currentTarget;
              const saved = button.classList.toggle("is-saved");
              button.textContent = saved ? "♥" : "♡";
              button.setAttribute(
                "aria-label",
                saved
                  ? "Remove saved Frontend Developer Intern"
                  : "Save Frontend Developer Intern"
              );
            }}
          >
            ♡
          </button>
        </div>

        <h3>Frontend Developer Intern</h3>

        <div className="featured-details">
          <span><span aria-hidden="true">⌖</span> Remote</span>
          <span><span aria-hidden="true">◉</span> Paid</span>
        </div>

        <p className="featured-description">
          Build modern web applications and work with a talented team of developers.
        </p>

        <div className="skill-tags">
          <span>React</span>
          <span>JavaScript</span>
          <span>CSS</span>
          <span>HTML</span>
        </div>

        <button
          type="button"
          className="opportunity-details-button"
          onClick={() => {
            document.getElementById("featured-jobs")?.scrollIntoView({
              behavior: "smooth",
              block: "start",
            });
          }}
        >
          View Details <span aria-hidden="true">→</span>
        </button>
      </article>

      {/* Animated skill-match indicator */}
      <div className="skill-match-card" aria-label="92 percent skill match">
        <div className="match-ring">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle className="ring-track" cx="60" cy="60" r="49" />
            <circle className="ring-progress" cx="60" cy="60" r="49" />
          </svg>

          <div className="match-ring-label">
            <strong>92%</strong>
            <span>Skill Match</span>
          </div>
        </div>
      </div>

      {/* Floating saved notification */}
      <div className="saved-notification">
        <div className="saved-icon" aria-hidden="true">▮</div>
        <div>
          <strong>Application saved!</strong>
          <p>You can find it in your saved jobs.</p>
        </div>
        <span className="saved-check" aria-hidden="true">✓</span>
      </div>

      {/* Other opportunities */}
      <div className="other-opportunities">
        {opportunities.map((job, index) => (
          <article
            className={`mini-opportunity mini-opportunity-${index + 1}`}
            key={job.company}
          >
            <div className={`mini-company-avatar ${job.color}`}>
              {job.initial}
            </div>

            <div className="mini-job-info">
              <strong>{job.company}</strong>
              <span>{job.title}</span>
              <small>{job.type}</small>
            </div>

            <span className="mini-bookmark" aria-hidden="true">♡</span>
          </article>
        ))}
      </div>

      {/* Decorative desk plant */}
      <div className="board-plant" aria-hidden="true">
        <span className="plant-leaf leaf-left" />
        <span className="plant-leaf leaf-center" />
        <span className="plant-leaf leaf-right" />
        <span className="plant-stem" />
        <span className="plant-pot" />
      </div>

      <div className="board-ground" />
    </div>
  );
}

export default OpportunityBoard;
