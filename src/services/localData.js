import { DEFAULT_JOB_CATEGORIES } from "../constants/jobCategories";

const dataKey = "careernest-demo-data-v1";
const sessionKey = "careernest-demo-user-v1";

const initialData = () => ({
  users: [],
  companies: [],
  jobs: [],
  applications: [],
  savedJobs: [],
  categories: DEFAULT_JOB_CATEGORIES
    .map((name) => ({ id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), name })),
  reports: [],
  settings: [],
});

function readData() {
  const stored = window.localStorage.getItem(dataKey);
  if (!stored) {
    const data = initialData();
    window.localStorage.setItem(dataKey, JSON.stringify(data));
    return data;
  }
  try {
    const parsed = JSON.parse(stored);
    const defaults = initialData();
    return {
      ...defaults,
      ...parsed,
      users: Array.isArray(parsed.users) ? parsed.users : [],
      companies: Array.isArray(parsed.companies) ? parsed.companies : [],
      jobs: Array.isArray(parsed.jobs) ? parsed.jobs.filter((job) => job && typeof job === "object" && job.kind !== "curated") : defaults.jobs,
      applications: Array.isArray(parsed.applications) ? parsed.applications : [],
      savedJobs: Array.isArray(parsed.savedJobs) ? parsed.savedJobs : [],
      categories: Array.isArray(parsed.categories) ? parsed.categories : defaults.categories,
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
    };
  } catch {
    const data = initialData();
    window.localStorage.setItem(dataKey, JSON.stringify(data));
    return data;
  }
}

function writeData(data) {
  window.localStorage.setItem(dataKey, JSON.stringify(data));
  window.dispatchEvent(new Event("careernest-data-change"));
}

export function getRecords(collection) {
  return readData()[collection] || [];
}

export function getRecord(collection, id) {
  return getRecords(collection).find((record) => record.id === id) || null;
}

export function saveRecord(collection, id, changes, { merge = false } = {}) {
  const data = readData();
  const records = data[collection] || [];
  const index = records.findIndex((record) => record.id === id);
  const record = { ...(merge && index >= 0 ? records[index] : {}), ...changes, id };
  data[collection] = index >= 0
    ? records.map((item, itemIndex) => itemIndex === index ? record : item)
    : [...records, record];
  writeData(data);
  return record;
}

export function removeRecord(collection, id) {
  const data = readData();
  data[collection] = (data[collection] || []).filter((record) => record.id !== id);
  writeData(data);
}

export function getCurrentDemoUserId() {
  return window.localStorage.getItem(sessionKey);
}

export function setCurrentDemoUserId(id) {
  if (id) window.localStorage.setItem(sessionKey, id);
  else window.localStorage.removeItem(sessionKey);
}
