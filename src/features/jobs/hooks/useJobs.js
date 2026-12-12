import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getRecords } from "../../../services/localData";
import {
  fetchExternalJobsPage,
  refreshExternalJobs,
  getExternalRefreshState,
} from "../services/externalJobs";

export function isCurrentJob(job, now = Date.now()) {
  if (job.status === "closed") return false;
  const deadline = job.deadline
    ? new Date(`${job.deadline}T23:59:59`).getTime()
    : null;
  if (deadline && deadline < now) return false;
  return true;
}

export function useJobs() {
  const [localJobs, setLocalJobs] = useState([]);
  const [externalJobs, setExternalJobs] = useState([]);
  const [feedStates, setFeedStates] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [lastSuccessfulAt, setLastSuccessfulAt] = useState(getExternalRefreshState().lastSuccessfulAt || null);
  const [newJobIds, setNewJobIds] = useState(getExternalRefreshState().newIds || []);
  const [refreshing, setRefreshing] = useState(false);
  const feedStatesRef = useRef({});
  const loadingMoreRef = useRef(false);
  const mountedRef = useRef(false);
  const refreshingRef = useRef(false);
  const refreshJobs = useCallback(async () => {
    if (refreshingRef.current) return { jobs: [], warnings: "" };
    refreshingRef.current = true;
    setRefreshing(true);
    try {
      const result = await refreshExternalJobs();
      if (mountedRef.current) {
        setExternalJobs(result.jobs);
        feedStatesRef.current = result.feedStates;
        setFeedStates(result.feedStates);
        setError(result.warnings.join(" "));
        setLastSuccessfulAt(result.lastSuccessfulAt);
        setNewJobIds(result.newIds || []);
      }
      return result;
    } catch (refreshError) {
      if (mountedRef.current) setError(refreshError.message || "Unable to refresh live job feeds.");
      return { jobs: [], warnings: refreshError.message };
    } finally {
      refreshingRef.current = false;
      if (mountedRef.current) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    mountedRef.current = true;
    function loadLocalJobs() {
      try {
        const storedJobs = getRecords("jobs");
        setLocalJobs(storedJobs.filter((job) =>
          job.kind !== "curated"
          && ["approved", "closed"].includes(job.status)
          && (job.status === "closed" || isCurrentJob(job))
        ));
      } catch (loadError) {
        if (active) setError(loadError.message || "Unable to load CareerNest employer listings.");
      }
    }

    loadLocalJobs();
    fetchExternalJobsPage(undefined, { reconcile: true })
      .then(({ jobs, feedStates: nextFeedStates, warnings }) => {
        if (!active) return;
        setExternalJobs(jobs);
        feedStatesRef.current = nextFeedStates;
        setFeedStates(nextFeedStates);
        setError(warnings.join(" "));
        const refreshState = getExternalRefreshState();
        setLastSuccessfulAt(refreshState.lastSuccessfulAt || null);
        setNewJobIds(refreshState.newIds || []);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || "Unable to load live job feeds.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    function handleLocalChange() {
      loadLocalJobs();
    }
    window.addEventListener("careernest-data-change", handleLocalChange);
    window.addEventListener("storage", handleLocalChange);
    const refreshTimer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        const lastCheck = getExternalRefreshState().lastSuccessfulAt || 0;
        if (Date.now() - lastCheck >= 24 * 60 * 60 * 1000) {
          refreshJobs();
        }
      }
    }, 60 * 60 * 1000);
    return () => {
      active = false;
      mountedRef.current = false;
      window.removeEventListener("careernest-data-change", handleLocalChange);
      window.removeEventListener("storage", handleLocalChange);
      window.clearInterval(refreshTimer);
    };
  }, [refreshJobs]);

  const loadMore = useCallback(async () => {
    if (loadingMoreRef.current) return { jobs: [], hasMore: true, error: "" };
    const hasMore = Object.values(feedStatesRef.current).some((state) => state.hasMore);
    if (!hasMore) return { jobs: [], hasMore: false, error: "" };

    loadingMoreRef.current = true;
    setLoadingMore(true);
    try {
      const result = await fetchExternalJobsPage(feedStatesRef.current);
      if (!mountedRef.current) return { jobs: [], hasMore: result.hasMore, error: "" };

      const knownIds = new Set(externalJobs.map((job) => job.id));
      const addedJobs = result.jobs.filter((job) => !knownIds.has(job.id));
      feedStatesRef.current = result.feedStates;
      setFeedStates(result.feedStates);
      if (addedJobs.length) {
        setExternalJobs((current) => {
          const currentIds = new Set(current.map((job) => job.id));
          return [...current, ...addedJobs.filter((job) => !currentIds.has(job.id))];
        });
      }
      setError(result.warnings.join(" "));
      return { jobs: addedJobs, hasMore: result.hasMore, error: result.warnings.join(" ") };
    } catch (loadError) {
      const message = loadError.message || "Unable to load the next job feed page.";
      if (mountedRef.current) setError(message);
      return { jobs: [], hasMore, error: message };
    } finally {
      loadingMoreRef.current = false;
      if (mountedRef.current) setLoadingMore(false);
    }
  }, [externalJobs]);

  const jobs = useMemo(() => [...externalJobs, ...localJobs], [externalJobs, localJobs]);
  const hasMore = Object.values(feedStates).some((state) => state.hasMore);
  return {
    jobs,
    loading,
    loadingMore,
    error,
    hasMore,
    loadMore,
    refreshJobs,
    refreshing,
    lastSuccessfulAt,
    newJobIds,
  };
}
