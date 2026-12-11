import { curatedJobs } from "../data/curatedJobs";
import { DEFAULT_JOB_CATEGORIES } from "../constants/jobCategories";

const dataKey = "careernest-demo-data-v1";
const sessionKey = "careernest-demo-user-v1";

const initialData = () => ({
  users: [],
  companies: [],
  jobs: curatedJobs,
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
  return JSON.parse(stored);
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
