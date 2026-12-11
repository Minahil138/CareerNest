
import "../styles/OpportunityBoard.css";

function OpportunityBoard({ onNavigate, opportunities }) {
  const featured = opportunities[0];
  const additionalOpportunities = opportunities.slice(1, 4);
  if (!featured) {
    return <div className="opportunity-board"><div className="opportunity-board-empty">Live listings from public job feeds will appear here.</div></div>;
  }
  return (
    <div className="opportunity-board" aria-label="Career opportunities preview">
      <div className="board-glow" />

      <div className="board-sparkle sparkle-one">✦</div>
      <div className="board-sparkle sparkle-two">✧</div>
      <div className="board-sparkle sparkle-three">✦</div>

      {/* Featured opportunity */}
      <article className="featured-opportunity">
        <div className="featured-top">
          <div className="company-avatar technova-avatar">          {featured.companyInitial || featured.company?.charAt(0) || "J"}</div>

          <div className="featured-company">
            <div className="company-name">
              {featured.company}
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
          {featured.descriptionText || featured.description}
        </p>

        <div className="skill-tags">
          {(featured.skills || []).slice(0, 4).map((skill) => <span key={skill}>{skill}</span>)}
        </div>
        {featured.sourceUrl && <a className="featured-source-link" href={featured.sourceUrl} target="_blank" rel="noreferrer">Source: {featured.source} ↗</a>}

        <button
          type="button"
          className="opportunity-details-button"
          onClick={() => onNavigate("job-details", featured.id)}
        >
          View Details <span aria-hidden="true">→</span>
        </button>
        {featured.applicationUrl && <a className="featured-source-link" href={featured.applicationUrl} target="_blank" rel="noreferrer">Apply / original posting ↗</a>}
      </article>

      {/* Animated skill-match indicator */}
      <div className="skill-match-card" aria-label="Original job source linked">
        <div className="match-ring">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle className="ring-track" cx="60" cy="60" r="49" />
            <circle className="ring-progress" cx="60" cy="60" r="49" />
          </svg>

          <div className="match-ring-label">
            <strong>✓</strong>
            <span>Source linked</span>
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
              {job.companyInitial || job.company?.charAt(0) || "J"}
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
