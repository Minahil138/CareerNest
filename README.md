# CareerNest

CareerNest is a React/Vite student opportunity platform. Its current front end runs as a browser-local demo with curated opportunities, demo profiles, saved jobs, application tracking, and student/employer workspaces.

## Run locally

```sh
npm install
npm run dev
```

No environment variables or external service configuration are needed for the front-end demo.

## Demo behavior

- Public opportunity listings are read from `src/data/curatedJobs.js`.
- Student and employer demo accounts, profiles, saved jobs, applications, and dashboard edits are stored in the current browser's local storage.
- Demo passwords are neither checked nor stored. Do not enter real credentials.
- File selections are not uploaded or saved. Resume sharing, profile images, and company logos require a backend and are not available in this demo.
- The Admin UI is available from the footer's **Admin** link using the clearly labeled local preview; it is not real authentication or backend access.
- Clearing this site's local storage removes demo accounts and changes.

Backend setup scripts, configuration, and access rules are retained but are not connected to the front end.

## Verify

```sh
npm run lint
npm run build
```

## Main implementation files

- `src/App.jsx`: page routing and home page.
- `src/Jobs.jsx`, `src/JobDetails.jsx`, and `src/useJobs.js`: opportunity browsing and details.
- `src/AuthContext.jsx` and `src/AuthPage.jsx`: browser-local demo accounts.
- `src/localData.js`: browser-local demo data.
- `src/Dashboard.jsx`: student and employer demo workspaces.
