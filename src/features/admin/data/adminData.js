const ADMIN_ACTIVITY_KEY = "careernest-admin-activity-v1";

export function getAdminDemoData(real = {}) {
  const students = (real.users || [])
    .filter((item) => item.role === "student")
    .map((item) => ({ ...item, isMock: false }));
  const employers = (real.users || [])
    .filter((item) => item.role === "employer")
    .map((item) => ({ ...item, isMock: false }));
  const companies = (real.companies || []).map((item) => ({
    ...item,
    verificationStatus: item.verificationStatus || "pending",
    status: item.status || "active",
    isMock: false,
  }));
  const jobs = (real.jobs || []).map((item) => ({ ...item, isMock: false }));
  const applications = (real.applications || []).map((item) => ({ ...item, isMock: false }));

  let activity = [];
  try {
    activity = JSON.parse(window.localStorage.getItem(ADMIN_ACTIVITY_KEY) || "[]");
  } catch {
    activity = [];
  }
  if (!Array.isArray(activity)) activity = [];

  return {
    students,
    employers,
    companies,
    jobs,
    applications,
    activity,
    reports: [],
  };
}

export function addAdminActivity(entry) {
  let activity = [];
  try {
    activity = JSON.parse(window.localStorage.getItem(ADMIN_ACTIVITY_KEY) || "[]");
  } catch {
    activity = [];
  }
  if (!Array.isArray(activity)) activity = [];

  const record = {
    id: `activity-${Date.now()}`,
    administrator: "Demo Administrator",
    createdAt: new Date().toISOString(),
    isPersisted: false,
    ...entry,
  };
  window.localStorage.setItem(ADMIN_ACTIVITY_KEY, JSON.stringify([record, ...activity].slice(0, 200)));
  window.dispatchEvent(new Event("careernest-admin-change"));
}
