import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getRecords } from "../../../services/localData";
import { fetchExternalJobsPage } from "../services/externalJobs";

export function isCurrentJob(job, now = Date.now()) {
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
  const feedStatesRef = useRef({});
  const loadingMoreRef = useRef(false);
  const mountedRef = useRef(false);

  useEffect(() => {
    let active = true;
    mountedRef.current = true;
    function loadLocalJobs() {
      try {
        const storedJobs = getRecords("jobs");
        setLocalJobs(storedJobs.filter((job) => job.kind !== "curated" && job.status === "approved" && isCurrentJob(job)));
      } catch (loadError) {
        if (active) setError(loadError.message || "Unable to load CareerNest employer listings.");
      }
    }

    loadLocalJobs();
    fetchExternalJobsPage()
      .then(({ jobs, feedStates: nextFeedStates, warnings }) => {
        if (!active) return;
        setExternalJobs(jobs);
        feedStatesRef.current = nextFeedStates;
        setFeedStates(nextFeedStates);
        setError(warnings.join(" "));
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
    return () => {
      active = false;
      mountedRef.current = false;
      window.removeEventListener("careernest-data-change", handleLocalChange);
      window.removeEventListener("storage", handleLocalChange);
    };
  }, []);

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
  return { jobs, loading, loadingMore, error, hasMore, loadMore };
}
