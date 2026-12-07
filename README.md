# CareerNest

CareerNest is a React/Vite student opportunity platform using Firebase Authentication, Cloud Firestore, and Cloud Storage. Existing Home, Jobs, Careers, and About designs remain in place; account, dashboard, and job-detail screens use the same green-and-cream palette.

## Run locally

1. Create a Firebase project and register a Web app.
2. Enable Email/Password in **Authentication → Sign-in method**. Create a Cloud Firestore database and a Storage bucket.
3. Copy `.env.example` to `.env` and fill in the Firebase Web app configuration values. These are client configuration values, not Admin credentials.
4. Install dependencies and start Vite:

   ```sh
   npm install
   npm run dev
   ```

5. Deploy the Firestore and Storage rules before using real accounts:

   ```sh
   npx firebase-tools login
   npx firebase-tools use YOUR_FIREBASE_PROJECT_ID
   npx firebase-tools deploy --only firestore:rules,storage
   ```

   The production rules are in `firestore.rules` and `storage.rules`. Do not replace them with test-mode rules.

## Curated opportunities

`src/data/curatedJobs.js` contains four listings checked against official Cloudflare, Datadog, MongoDB, and Roblox career feeds on **December 7, 2026**. Each record includes its company, source and direct application URLs, source-feed update time, and verification date. Pay and deadline are left empty when the source did not provide them. Listings older than 30 days since verification or past their deadline are hidden until reviewed again.

To load the curated records and starter categories into Firestore, configure Application Default Credentials for a Firebase service account stored outside this repository, then run:

```sh
npm run seed:curated
```

Recheck the original career page before re-seeding or using the Admin dashboard’s **Re-verify** action. Employer-created jobs remain pending until an administrator approves them.

## Private administrator setup

There is no public admin registration. Create the first administrator from a trusted development machine using Firebase Admin SDK credentials. Keep the service-account JSON outside the repository and never put it in `public/`, `.env`, or client code.

PowerShell example:

```powershell
$env:GOOGLE_APPLICATION_CREDENTIALS = 'C:\secure\careernest-service-account.json'
$env:ADMIN_EMAIL = 'admin@example.com'
$securePassword = Read-Host 'New admin password' -AsSecureString
$env:ADMIN_PASSWORD = [System.Net.NetworkCredential]::new('', $securePassword).Password
npm run setup:admin
Remove-Item Env:\ADMIN_PASSWORD
```

Use a unique password of at least 12 characters. Firebase Authentication securely manages its password hash; the setup script does not write the password to Firestore or source files. The script assigns the `admin` custom claim and creates the admin profile. Administrators sign in from **Admin sign in**; access to admin pages and writes is also enforced by Firebase rules, not just by the frontend.

## Features

- Public job browsing, text/category/skill/location/type filters, listing details, expiry checks, source verification dates, and original employer application links.
- Student and Employer-only public registration; email/password login and password reset.
- Student profile, skills/interests, protected resume uploads, saved jobs, recommendations, and an application tracker.
- Employer company profiles, logo uploads, job CRUD with approval status, applicant review, status updates, and application-authorized resume downloads.
- Private admin login and user/employer moderation, job approval/editing/deletion, categories, listing reports, platform statistics, and settings.
- Firestore and Storage rules enforce roles and ownership. Students can only edit their own profile and saved jobs; employers can only manage their company, listings, and applicants; only a server-issued Firebase custom claim grants admin access.

## Verify

```sh
npm run lint
npm run build
```

Test in a configured Firebase project with separate Student, Employer, and Admin accounts. Confirm a new employer listing is invisible publicly until approved, a Student cannot modify another account or set an admin role, and an Employer can read a resume only for an application to their own listing.

## Main implementation files

- `src/AuthContext.jsx`, `src/firebase.js`, and `src/AuthPage.jsx`: Firebase setup, account state, role-aware login, and Student/Employer registration.
- `src/JobDetails.jsx`, `src/useJobs.js`, and `src/Jobs.jsx`: listing detail, expiry-aware opportunity loading, and saved-job behavior.
- `src/Dashboard.jsx`: Student, Employer, and Admin dashboard workflows.
- `firestore.rules` and `storage.rules`: server-enforced access controls.
- `scripts/create-admin.js` and `scripts/seed-curated-jobs.js`: trusted setup and curated-data seeding.
