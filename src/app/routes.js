import { USER_ROLES } from "../constants/roles";

const pagePaths = {
  home: "",
  jobs: "jobs",
  careers: "careers",
  about: "about",
  login: "login",
  register: "register",
  "admin-login": "admin/login",
  "admin-dashboard": "admin/dashboard",
  "student-dashboard": "student/dashboard",
  "employer-dashboard": "employer/dashboard",
};

const dashboardRoleByPage = {
  "student-dashboard": USER_ROLES.STUDENT,
  "employer-dashboard": USER_ROLES.EMPLOYER,
  "admin-dashboard": USER_ROLES.ADMIN,
};

const dashboardPageByRole = {
  [USER_ROLES.STUDENT]: "student-dashboard",
  [USER_ROLES.EMPLOYER]: "employer-dashboard",
  [USER_ROLES.ADMIN]: "admin-dashboard",
};

export const DASHBOARD_PAGES = Object.keys(dashboardRoleByPage);

export function readRoute() {
  const segments = window.location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  if (!segments.length) return { page: "home", jobId: null };
  if (segments[0] === "jobs" && segments[1]) {
    return { page: "job-details", jobId: decodeURIComponent(segments[1]) };
  }
  if (segments[0] === USER_ROLES.ADMIN && segments[1] === "login") return { page: "admin-login", jobId: null };
  if (segments[0] === USER_ROLES.ADMIN && segments[1] === "dashboard") return { page: "admin-dashboard", jobId: null };
  if (segments[0] === USER_ROLES.STUDENT && segments[1] === "dashboard") return { page: "student-dashboard", jobId: null };
  if (segments[0] === USER_ROLES.EMPLOYER && segments[1] === "dashboard") return { page: "employer-dashboard", jobId: null };
  return { page: segments[0], jobId: null };
}

export function getPathForPage(page, value = null) {
  return page === "job-details"
    ? `jobs/${encodeURIComponent(value || "")}`
    : pagePaths[page];
}

export function getDashboardRole(page) {
  return dashboardRoleByPage[page];
}

export function getDashboardPage(role) {
  return dashboardPageByRole[role];
}
