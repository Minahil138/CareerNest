export function normalizeDeadline(value) {
  if (!value) return "";
  const text = String(value).trim();
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : text.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOnly)) return text;
  return dateOnly;
}

export function getExternalAvailability(job, now = Date.now()) {
  if (job?.status === "closed") return "closed";
  if (job?.availabilityStatus === "closed") return "closed";
  if (job?.availabilityStatus === "expired") return "expired";

  const deadline = normalizeDeadline(job?.deadline);
  if (deadline) {
    const endOfDay = new Date(`${deadline}T23:59:59.999`).getTime();
    if (Number.isFinite(endOfDay) && endOfDay < now) return "expired";
  }

  const explicit = `${job?.rawStatus || ""} ${job?.closedReason || ""}`.toLowerCase();
  if (/\b(closed|inactive|unavailable|filled|expired|recruitment stopped)\b/.test(explicit)) {
    if (/expired/.test(explicit)) return "expired";
    return "closed";
  }

  if (job?.isStale || job?.isUnavailable || job?.availabilityStatus === "unavailable") return "unavailable";
  return "active";
}

export function getStatusLabel(status) {
  return {
    active: "Actively Hiring",
    closed: "Applications Closed",
    expired: "Expired",
    unavailable: "Availability Unverified",
  }[status] || "Availability Unverified";
}
