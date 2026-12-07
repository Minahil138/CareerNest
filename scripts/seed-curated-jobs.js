import { applicationDefault, getApps, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { curatedJobs } from "../src/data/curatedJobs.js";

if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  throw new Error("Set GOOGLE_APPLICATION_CREDENTIALS to a service-account JSON file stored outside this repository.");
}

if (!getApps().length) {
  initializeApp({ credential: applicationDefault() });
}

const db = getFirestore();
const batch = db.batch();
const categories = ["Development", "Design", "Data & AI", "Marketing", "Business"];

for (const job of curatedJobs) {
  const { id, ...data } = job;
  batch.set(db.collection("jobs").doc(id), {
    ...data,
    updatedAt: FieldValue.serverTimestamp(),
  }, { merge: true });
}

for (const name of categories) {
  const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  batch.set(db.collection("categories").doc(id), { name }, { merge: true });
}

await batch.commit();
console.log(`Seeded ${curatedJobs.length} verified job listings and ${categories.length} categories.`);
