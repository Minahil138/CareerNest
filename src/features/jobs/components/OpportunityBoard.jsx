
import "../styles/OpportunityBoard.css";
import { curatedJobs } from "../../../data/curatedJobs";

function OpportunityBoard({ onNavigate, opportunities }) {
  const featured = opportunities[0] || curatedJobs[0];
  const additionalOpportunities = opportunities.length
    ? opportunities.slice(1, 4)
    : curatedJobs.slice(1, 4);
  return (
    <div className="opportunity-board" aria-label="Career opportunities preview">
      <div className="board-glow" />

      <div className="board-sparkle sparkle-one">✦</div>
      <div className="board-sparkle sparkle-two">✧</div>
      <div className="board-sparkle sparkle-three">✦</div>

      {/* Featured opportunity */}
      <article className="featured-opportunity">
        <div className="featured-top">
          <div className="company-avatar technova-avatar">{featured.companyInitial}</div>

          <div className="featured-company">
            <div className="company-name">
              {featured.company} <span className="verified-mark">✓</span>
            </div>
            <span className="job-type-pill">{featured.type}</span>
          </div>

          <button
            className="board-bookmark"
            type="button"
            aria-label={`View ${featured.title} details`}
            title="View opportunity details"
            onClick={() => onNavigate("job-details", featured.id)}
          >
            ↗
          </button>
        </div>

        <h3>{featured.title}</h3>

        <div className="featured-details">
          <span><span aria-hidden="true">⌖</span> {featured.location}</span>
          <span><span aria-hidden="true">◉</span> {featured.salary || "See posting"}</span>
        </div>

        <p className="featured-description">
          {featured.description}
        </p>

        <div className="skill-tags">
          {featured.skills.slice(0, 4).map((skill) => <span key={skill}>{skill}</span>)}
        </div>

        <button
          type="button"
          className="opportunity-details-button"
          onClick={() => onNavigate("job-details", featured.id)}
        >
          View Details <span aria-hidden="true">→</span>
        </button>
      </article>

      {/* Animated skill-match indicator */}
      <div className="skill-match-card" aria-label="Official source verified">
        <div className="match-ring">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle className="ring-track" cx="60" cy="60" r="49" />
            <circle className="ring-progress" cx="60" cy="60" r="49" />
          </svg>

          <div className="match-ring-label">
            <strong>✓</strong>
            <span>Verified source</span>
          </div>
        </div>
      </div>

      {/* Floating saved notification */}
      <div className="saved-notification">
        <div className="saved-icon" aria-hidden="true">▮</div>
        <div>
          <strong>Apply directly</strong>
          <p>Opens the company’s original job page.</p>
        </div>
        <span className="saved-check" aria-hidden="true">✓</span>
      </div>

      {/* Other opportunities */}
      <div className="other-opportunities">
        {additionalOpportunities.map((job, index) => (
          <article
            className={`mini-opportunity mini-opportunity-${index + 1}`}
            key={job.company}
          >
            <div className={`mini-company-avatar ${job.color || ["peach", "lavender", "mint"][index]}`}>
              {job.companyInitial}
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
