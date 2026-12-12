# CareerNest

CareerNest is a React/Vite student opportunity platform. The current release is a frontend-only browser demo with curated opportunities, student and employer workspaces, administrator moderation tools, saved jobs, and application tracking.

## Run locally

```sh
npm install
npm run dev
```

No environment variables or external service configuration are required for the frontend demo.

## Demo behavior and limitations

- Curated public opportunities are defined in `src/data/curatedJobs.js` and are displayed only while their deadline and verification date remain current.
- Student and employer demo accounts, profiles, saved jobs, applications, and dashboard changes are stored in the current browser's local storage. They are not shared between browsers or devices.
- Demo passwords are neither checked nor stored. Do not enter real credentials.
- Employer-created or edited listings are saved with `pending` status. They become visible in public job browsing only after the local admin demo approves them.
- The Admin preview is for demonstrating the interface only. It is not secure administrator authentication. Real role permissions require a trusted backend.
- File selections are not uploaded or saved. Resume sharing, profile images, and company logos require a backend and are not available in this demo.
- Curated opportunities link to their original employer pages. Their live availability and eligibility should be checked on the employer's website before applying.
- Clearing this site's local storage removes local demo accounts and changes.
- The Admin Dashboard uses browser-local records created by CareerNest accounts and listings.
- Administrative action logs are saved in browser local storage.
- Existing browser-local employer, listing, application and category records are shown alongside mock records and support real frontend CRUD interactions.

## Verify

```sh
npm run lint
npm run build
```

## Main implementation areas

- `src/app/`: application entry and hash-based navigation.
- `src/features/home/`: landing page and homepage search.
- `src/features/jobs/`: job browsing, filtering, details, saving, and application tracking.
- `src/features/auth/`: browser-local demo accounts and role context.
- `src/features/student/`: student dashboard.
- `src/features/employer/`: company profile, listing submission, and applicant management.
- `src/features/admin/`: user management, job moderation, categories, reports, and settings.
- `src/services/localData.js`: browser-local demo data storage.
