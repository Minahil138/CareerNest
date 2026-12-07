import { useEffect, useState } from "react";
import { collection, getDocs, query, where } from "firebase/firestore";
import { curatedJobs } from "./data/curatedJobs";
import { db, firebaseReady } from "./firebase";

export function isCurrentJob(job, now = Date.now()) {
  const deadline = job.deadline
    ? new Date(`${job.deadline}T23:59:59`).getTime()
    : null;
  if (deadline && deadline < now) return false;
  if (job.kind !== "curated") return true;
  const verifiedAt = job.verifiedAt?.toDate
    ? job.verifiedAt.toDate().getTime()
    : new Date(job.verifiedAt).getTime();
  return Number.isFinite(verifiedAt) && now - verifiedAt <= 30 * 24 * 60 * 60 * 1000;
}

export function useJobs() {
  const [jobs, setJobs] = useState(firebaseReady ? [] : curatedJobs);
  const [loading, setLoading] = useState(firebaseReady);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadJobs() {
      if (!db) return;
      try {
        const snapshot = await getDocs(
          query(collection(db, "jobs"), where("status", "==", "approved"))
        );
        if (active) {
          setJobs(snapshot.docs
            .map((jobDoc) => ({ id: jobDoc.id, ...jobDoc.data() }))
            .filter((job) => isCurrentJob(job)));
          setError("");
        }
      } catch (loadError) {
        if (active) setError(loadError.message || "Unable to load opportunities.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadJobs();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!firebaseReady) setJobs((current) => current.filter((job) => isCurrentJob(job)));
  }, []);

  return { jobs, loading, error, firebaseReady };
}
