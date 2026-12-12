import { useEffect } from "react";

export function StatusBadge({ status }) {
  const normalized = String(status || "unknown").toLowerCase();
  const labels = {
    active: "Active",
    approved: "Approved",
    pending: "Pending",
    "pending approval": "Pending Approval",
    verified: "Verified",
    rejected: "Rejected",
    suspended: "Suspended",
    closed: "Closed",
    expired: "Expired",
    submitted: "Submitted",
    "under-review": "Under Review",
    shortlisted: "Shortlisted",
    interview: "Interview",
    accepted: "Accepted",
  };
  return <span className={`admin-status status-${normalized.replace(/[^a-z0-9]+/g, "-")}`}>{labels[normalized] || status}</span>;
}

export function Modal({ title, children, onClose, size = "" }) {
  useEffect(() => {
    function closeOnEscape(event) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);
  return (
    <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className={`admin-modal ${size}`} role="dialog" aria-modal="true" aria-label={title}>
        <header className="admin-modal-header"><h2>{title}</h2><button type="button" onClick={onClose} aria-label="Close">×</button></header>
        <div className="admin-modal-body">{children}</div>
      </section>
    </div>
  );
}

export function ConfirmModal({ title, description, confirmLabel = "Confirm", destructive = false, onConfirm, onClose }) {
  return (
    <Modal title={title} onClose={onClose} size="admin-modal-small">
      <p className="admin-modal-description">{description}</p>
      <div className="admin-modal-actions">
        <button type="button" className="admin-button admin-button-secondary" onClick={onClose}>Cancel</button>
        <button type="button" className={`admin-button ${destructive ? "admin-button-danger" : "admin-button-primary"}`} onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </Modal>
  );
}

export function Pagination({ page, pageCount, onPage }) {
  if (pageCount <= 1) return null;
  const pages = Array.from({ length: pageCount }, (_, index) => index + 1)
    .filter((item) => item === 1 || item === pageCount || Math.abs(item - page) <= 1);
  return (
    <nav className="admin-pagination" aria-label="Table pagination">
      <button type="button" disabled={page === 1} onClick={() => onPage(page - 1)}>Previous</button>
      {pages.map((item, index) => (
        <span key={item}>
          {index > 0 && item - pages[index - 1] > 1 && <i>…</i>}
          <button type="button" className={item === page ? "active" : ""} onClick={() => onPage(item)}>{item}</button>
        </span>
      ))}
      <button type="button" disabled={page === pageCount} onClick={() => onPage(page + 1)}>Next</button>
    </nav>
  );
}

export function EmptyState({ title = "No records found", description = "Try changing your search or filters." }) {
  return <div className="admin-empty"><strong>{title}</strong><span>{description}</span></div>;
}

export function Toast({ message, type = "success", onClose }) {
  useEffect(() => {
    const timer = window.setTimeout(onClose, 3500);
    return () => window.clearTimeout(timer);
  }, [onClose]);
  return <div className={`admin-toast admin-toast-${type}`} role="status"><span>{type === "success" ? "✓" : "!"}</span><p>{message}</p><button type="button" onClick={onClose} aria-label="Dismiss">×</button></div>;
}

