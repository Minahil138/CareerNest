import { USER_ROLES } from "../constants/roles";

const pagePaths = {
  home: "",
  jobs: "jobs",
  careers: "careers",
  about: "about",
  login: "login",
  register: "register",
  "password-recovery": "auth/recovery",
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
  const [routePath, queryString = ""] = window.location.hash.replace(/^#\/?/, "").split("?");
  const segments = routePath.split("/").filter(Boolean);
  const params = new URLSearchParams(queryString);
  if (!segments.length) return { page: "home", jobId: null, search: "", location: "" };
  if (segments[0] === "jobs" && segments[1]) {
    return { page: "job-details", jobId: decodeURIComponent(segments[1]), search: "", location: "" };
  }
  if (segments[0] === "auth" && segments[1] === "recovery") return { page: "password-recovery", jobId: null };
  if (segments[0] === USER_ROLES.ADMIN && segments[1] === "login") return { page: "admin-login", jobId: null };
  if (segments[0] === USER_ROLES.ADMIN && segments[1] === "dashboard") return { page: "admin-dashboard", jobId: null };
  if (segments[0] === USER_ROLES.STUDENT && segments[1] === "dashboard") return { page: "student-dashboard", jobId: null };
  if (segments[0] === USER_ROLES.EMPLOYER && segments[1] === "dashboard") return { page: "employer-dashboard", jobId: null };
  return { page: segments[0], jobId: null, search: params.get("search") || "", location: params.get("location") || "" };
}

export function getPathForPage(page, value = null) {
  if (page === "job-details") return `jobs/${encodeURIComponent(value || "")}`;
  if (page === "jobs" && value && typeof value === "object") {
    const params = new URLSearchParams();
    if (value.search?.trim()) params.set("search", value.search.trim());
    if (value.location?.trim()) params.set("location", value.location.trim());
    const query = params.toString();
    return `jobs${query ? `?${query}` : ""}`;
  }
  return pagePaths[page];
}

export function getDashboardRole(page) {
  return dashboardRoleByPage[page];
}

export function getDashboardPage(role) {
  return dashboardPageByRole[role];
}
