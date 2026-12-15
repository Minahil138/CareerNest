
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { AuthProvider } from "../features/auth/AuthContext";
import { useAuth } from "../features/auth/hooks/useAuth";
import { USER_ROLES } from "../constants/roles";
import { supabase } from "../lib/supabase";
import {
  DASHBOARD_PAGES,
  getDashboardPage,
  getDashboardRole,
  getPathForPage,
  readRoute,
} from "./routes";

const About = lazy(() => import("../features/about/pages/About"));
const AuthPage = lazy(() => import("../features/auth/pages/AuthPage"));
const Careers = lazy(() => import("../features/careers/pages/Careers"));
const Dashboard = lazy(() => import("../features/dashboard/Dashboard"));
const HomePage = lazy(() => import("../features/home/pages/HomePage"));
const JobDetails = lazy(() => import("../features/jobs/pages/JobDetails"));
const Jobs = lazy(() => import("../features/jobs/pages/Jobs"));

function CareerNestApp() {
  const initialRoute = readRoute();
  const [currentPage, setCurrentPage] = useState(initialRoute.page);
  const [selectedJobId, setSelectedJobId] = useState(initialRoute.jobId);
  const [jobSearch, setJobSearch] = useState({
    search: initialRoute.search || "",
    location: initialRoute.location || "",
  });

  const { user, role, loading: authLoading } = useAuth();

  // Temporary Supabase connection test
  useEffect(() => {
    let isMounted = true;

    const testSupabaseConnection = async () => {
      const { error } = await supabase.auth.getSession();

      if (!isMounted) return;

      if (error) {
        console.error("Supabase connection failed:", error.message);
      } else {
        console.log("Supabase connected successfully!");
      }
    };

    testSupabaseConnection();

    return () => {
      isMounted = false;
    };
  }, []);

  const navigateTo = useCallback((page, value = null) => {
    const path = getPathForPage(page, value);
    if (path === undefined) return;

    window.history.pushState({}, "", `#/${path}`);
    setCurrentPage(page);

    if (page === "job-details") setSelectedJobId(value);

    if (page === "jobs") {
      setJobSearch(
        value && typeof value === "object"
          ? value
          : { search: "", location: "" }
      );
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  useEffect(() => {
    const handleLocationChange = () => {
      const route = readRoute();

      setCurrentPage(route.page);
      setSelectedJobId(route.jobId);
      setJobSearch({
        search: route.search || "",
        location: route.location || "",
      });
    };

    window.addEventListener("popstate", handleLocationChange);
    window.addEventListener("hashchange", handleLocationChange);

    return () => {
      window.removeEventListener("popstate", handleLocationChange);
      window.removeEventListener("hashchange", handleLocationChange);
    };
  }, []);

  useEffect(() => {
    if (authLoading) return;

    const dashboardRole = getDashboardRole(currentPage);
    if (!dashboardRole) return;

    if (!user) {
      navigateTo(
        dashboardRole === USER_ROLES.ADMIN ? "admin-login" : "login"
      );
    } else if (role && role !== dashboardRole) {
      const correctPage = getDashboardPage(role);
      if (correctPage) navigateTo(correctPage);
    }
  }, [currentPage, user, role, authLoading, navigateTo]);

  let pageContent;

  if (
    currentPage === "login" ||
    currentPage === "register" ||
    currentPage === "admin-login" ||
    currentPage === "password-recovery"
  ) {
    pageContent = <AuthPage page={currentPage} onNavigate={navigateTo} />;
  } else if (DASHBOARD_PAGES.includes(currentPage)) {
    pageContent = <Dashboard page={currentPage} onNavigate={navigateTo} />;
  } else if (currentPage === "job-details") {
    pageContent = (
      <JobDetails jobId={selectedJobId} onNavigate={navigateTo} />
    );
  } else if (currentPage === "jobs") {
    pageContent = (
      <Jobs
        onNavigate={navigateTo}
        initialSearch={jobSearch.search}
        initialLocation={jobSearch.location}
      />
    );
  } else if (currentPage === "careers") {
    pageContent = <Careers onNavigate={navigateTo} />;
  } else if (currentPage === "about") {
    pageContent = <About onNavigate={navigateTo} />;
  } else {
    pageContent = <HomePage onNavigate={navigateTo} />;
  }

  return <Suspense fallback={null}>{pageContent}</Suspense>;
}

function App() {
  return (
    <AuthProvider>
      <CareerNestApp />
    </AuthProvider>
  );
}

export default App;
