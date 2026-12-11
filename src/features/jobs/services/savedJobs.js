import {
  getRecord,
  getRecords,
  removeRecord,
  saveRecord,
} from "../../../services/localData";

export function getSavedJobsForUser(userId) {
  return getRecords("savedJobs").filter((savedJob) => savedJob.userId === userId);
}

export function isJobSavedForUser(userId, jobId) {
  return Boolean(getRecord("savedJobs", `${userId}_${jobId}`));
}

export function getSavedJobForUser(userId, jobId) {
  return getRecord("savedJobs", `${userId}_${jobId}`);
}

export function saveJobForUser(userId, jobOrId) {
  const job = typeof jobOrId === "object" ? jobOrId : null;
  const jobId = job ? job.id : jobOrId;
  saveRecord("savedJobs", `${userId}_${jobId}`, {
    userId,
    jobId,
    jobSnapshot: job?.kind === "external" ? job : undefined,
    savedAt: new Date().toISOString(),
  });
}

export function removeSavedJobForUser(userId, jobId) {
  removeRecord("savedJobs", `${userId}_${jobId}`);
}
