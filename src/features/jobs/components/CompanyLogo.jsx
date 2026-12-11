import { useState } from "react";

function CompanyLogo({ src, name, imageClassName, placeholderClassName }) {
  const [failed, setFailed] = useState(false);
  const initial = name?.trim().charAt(0).toUpperCase() || "J";
  if (src && !failed) {
    return <img className={imageClassName} src={src} alt={`${name || "Company"} logo`} loading="lazy" onError={() => setFailed(true)} />;
  }
  return <span className={placeholderClassName} aria-label={`${name || "Company"} logo unavailable`}>{initial}</span>;
}

export default CompanyLogo;
