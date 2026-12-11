import { lazy } from "react";
import { useAuth } from "../auth/hooks/useAuth";
import { USER_ROLES } from "../../constants/roles";

const AdminDashboard = lazy(() => import("../admin/pages/AdminDashboard"));
const EmployerDashboard = lazy(() => import("../employer/pages/EmployerDashboard"));
const StudentDashboard = lazy(() => import("../student/pages/StudentDashboard"));

function Dashboard({ page, onNavigate }) {
  const { role, loading, logout, profile } = useAuth();
  if (loading) return <main className="portal-page"><div className="portal-empty">Checking account permissions…</div></main>;
  if (!role) return <main className="portal-page"><div className="portal-empty"><h1>Account access unavailable</h1><p>Your account is missing its role profile. Sign in again or contact an administrator.</p><button className="portal-primary-button" type="button" onClick={() => onNavigate("login")}>Go to login</button></div></main>;
  if (role !== USER_ROLES.ADMIN && profile?.status !== "active") return <main className="portal-page"><div className="portal-empty"><h1>Account suspended</h1><p>This account cannot use CareerNest dashboards. Contact an administrator for help.</p><button className="portal-primary-button" type="button" onClick={() => logout().then(() => onNavigate("home"))}>Sign out</button></div></main>;
  if (page === "student-dashboard" && role === USER_ROLES.STUDENT) return <StudentDashboard onNavigate={onNavigate} />;
  if (page === "employer-dashboard" && role === USER_ROLES.EMPLOYER) return <EmployerDashboard onNavigate={onNavigate} />;
  if (page === "admin-dashboard" && role === USER_ROLES.ADMIN) return <AdminDashboard onNavigate={onNavigate} />;
  return <main className="portal-page"><div className="portal-empty"><h1>This dashboard is not available to your account.</h1><p>Your account role does not grant access to this area.</p><button className="portal-primary-button" type="button" onClick={() => logout().then(() => onNavigate("login"))}>Sign out</button></div></main>;
}

export default Dashboard;
