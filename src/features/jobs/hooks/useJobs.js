import { useEffect, useState } from "react";
import { curatedJobs } from "../../../data/curatedJobs";
import { getRecords } from "../../../services/localData";

export function isCurrentJob(job, now = Date.now()) {
  const deadline = job.deadline
    ? new Date(`${job.deadline}T23:59:59`).getTime()
    : null;
  if (deadline && deadline < now) return false;
  if (job.kind !== "curated") return true;
  const verifiedAt = getVerifiedAtDate(job).getTime();
  return Number.isFinite(verifiedAt) && now - verifiedAt <= 30 * 24 * 60 * 60 * 1000;
}

export function getVerifiedAtDate(job) {
  return job.verifiedAt?.toDate ? job.verifiedAt.toDate() : new Date(job.verifiedAt);
}

export function useJobs() {
  const [jobs, setJobs] = useState(curatedJobs.filter((job) => isCurrentJob(job)));
  const [error, setError] = useState("");

  useEffect(() => {
    function loadJobs() {
      try {
        const storedJobs = getRecords("jobs");
        setJobs(storedJobs.filter((job) => job.status === "approved" && isCurrentJob(job)));
        setError("");
      } catch (loadError) {
        setError(loadError.message || "Unable to load local opportunities.");
      }
    }

    loadJobs();
    window.addEventListener("careernest-data-change", loadJobs);
    window.addEventListener("storage", loadJobs);
    return () => {
      window.removeEventListener("careernest-data-change", loadJobs);
      window.removeEventListener("storage", loadJobs);
    };
  }, []);

  return { jobs, loading: false, error };
}
