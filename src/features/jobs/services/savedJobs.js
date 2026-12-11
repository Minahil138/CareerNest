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

export function saveJobForUser(userId, jobId) {
  saveRecord("savedJobs", `${userId}_${jobId}`, {
    userId,
    jobId,
    savedAt: new Date().toISOString(),
  });
}

export function removeSavedJobForUser(userId, jobId) {
  removeRecord("savedJobs", `${userId}_${jobId}`);
}
