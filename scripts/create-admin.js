import { applicationDefault, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

const email = process.env.ADMIN_EMAIL?.trim();
const password = process.env.ADMIN_PASSWORD;

if (!email || !password) {
  throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD in the environment before running this script.");
}
if (password.length < 12) {
  throw new Error("ADMIN_PASSWORD must be at least 12 characters.");
}
if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  throw new Error("Set GOOGLE_APPLICATION_CREDENTIALS to a service-account JSON file stored outside this repository.");
}

if (!getApps().length) {
  initializeApp({ credential: applicationDefault() });
}

const auth = getAuth();
const db = getFirestore();

let adminUser;
try {
  adminUser = await auth.getUserByEmail(email);
  if (adminUser.customClaims?.admin !== true) {
    throw new Error("That email already belongs to a non-admin account. Use a new, dedicated administrator email.");
  }
} catch (error) {
  if (error.code !== "auth/user-not-found") throw error;
  adminUser = await auth.createUser({
    email,
    password,
    displayName: "CareerNest Administrator",
    emailVerified: true,
    disabled: false,
  });
}

if (adminUser.customClaims?.admin !== true) {
  await auth.setCustomUserClaims(adminUser.uid, {
    ...adminUser.customClaims,
    admin: true,
  });
}

await db.collection("users").doc(adminUser.uid).set({
  uid: adminUser.uid,
  email,
  displayName: adminUser.displayName || "CareerNest Administrator",
  role: "admin",
  status: "active",
  updatedAt: FieldValue.serverTimestamp(),
}, { merge: true });

delete process.env.ADMIN_PASSWORD;
console.log(`Administrator access configured for ${email}. Firebase Authentication manages the password hash.`);
