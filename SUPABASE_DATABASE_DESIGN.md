# CareerNest Supabase Database Design

## 1. Document Status and Scope

**Status:** Database design proposal only.

This document describes the proposed database architecture, relationships, security model, storage structure, migration strategy, and implementation sequence for CareerNest.

It does not represent an implemented database. No SQL schema, migrations, Supabase resources, backend functions, or application integrations have been created through this document.

### Initial implementation scope

The proposed Supabase implementation includes:

- Supabase Authentication.
- Student, employer, and administrator profiles.
- Company profiles and verification.
- Job categories.
- Employer-created jobs and externally sourced jobs.
- Application tracking.
- Saved jobs.
- Private profile pictures, resumes, and company logos.
- Reports.
- Global platform settings.
- External job source synchronization.
- Activity logs.
- Notifications table, with notification delivery and UI deferred.
- Row Level Security (RLS).
- Secure administrator provisioning and authorization.
- Soft deletion and historical record preservation.

### Deferred functionality

The following features are not part of the initial implementation:

- Employer access to student resumes.
- Public profile pictures.
- Raw external provider payload retention.
- Notification delivery and notification UI.
- Public student profiles.

Resume-sharing policies must not be introduced merely because a student tracks an application.

---

## 2. Current Application Architecture

### 2.1 Frontend

CareerNest currently uses:

- React 19.
- Vite.
- JavaScript.
- Browser localStorage for demo data.
- IndexedDB for locally stored files.

The current application is frontend-only. Supabase has not yet been integrated.

### 2.2 Existing local storage structure

The current application uses the following storage keys:

| Storage | Key / Purpose |
|---|---|
| Demo users and application data | `careernest-demo-data-v1` |
| Current demo session | `careernest-demo-user-v1` |
| Admin activity | `careernest-admin-activity-v1` |
| IndexedDB | `careernest-files-v1` |

IndexedDB file categories include:

- Resume files.
- Profile pictures.
- Company logos.

The existing demo accounts do not have real Supabase Auth identities or stored passwords.

### 2.3 User roles

CareerNest has three roles:

- Student.
- Employer.
- Administrator.

Only students and employers can register through the public registration interface.

Administrators must be provisioned through a trusted process. Public registration must never allow a user to become an administrator.

The existing frontend administrator account is a demonstration account, not a production authorization mechanism.

### 2.4 Existing job sources

CareerNest currently uses externally sourced job listings from:

- Arbeitnow.
- Arbeitnow UK.
- Jobicy.

External listings are normalized and cached by the frontend.

The proposed backend must synchronize external listings server-side and store normalized records in the database.

External jobs and employer-created jobs must remain distinguishable.

### 2.5 Application tracking

CareerNest does not submit external job applications on behalf of students.

For external listings, students can record that they applied independently. This creates an application-tracking record inside CareerNest; it does not submit an application to the external employer.

Employer-created jobs use CareerNest's internal application-tracking workflow.

### 2.6 Proposed backend architecture

The intended architecture is:

- React frontend.
- Supabase Auth.
- Supabase PostgreSQL database.
- Supabase Storage.
- RLS policies.
- Trusted server-side functions and RPCs.
- Scheduled external job synchronization.

The frontend must not contain service-role credentials or privileged provider credentials.

---

## 3. Proposed Database Tables

The initial database uses a shared `jobs` table for employer-created and externally sourced listings.

### 3.1 `profiles`

Stores application-facing user profile information associated with Supabase Auth.

| Column | Purpose |
|---|---|
| `id` | Primary key; references `auth.users.id` |
| `email` | User email, synchronized with Auth |
| `display_name` | User's display name |
| `role` | `student`, `employer`, or `admin` |
| `account_status` | `active` or `suspended` |
| `phone` | Optional phone number |
| `education` | Student education information |
| `skills` | User skills |
| `interests` | User interests |
| `resume_name` | Original resume filename |
| `resume_type` | Verified resume MIME type |
| `resume_size` | Verified resume size in bytes |
| `resume_storage_path` | Private Storage object path |
| `profile_picture_name` | Original profile picture filename |
| `profile_picture_type` | Verified profile picture MIME type |
| `profile_picture_size` | Verified file size in bytes |
| `profile_picture_storage_path` | Private Storage object path |
| `created_at` | Creation timestamp |
| `updated_at` | Last update timestamp |

**Rules:**

- `id` must match the corresponding Supabase Auth UUID.
- Email uniqueness must be case-insensitive.
- Email changes must remain synchronized with Supabase Auth through a trusted mechanism.
- Users may update permitted profile fields only.
- Users cannot change their own `role` or `account_status`.
- Administrator role changes require secure provisioning.
- Suspension and reactivation require a trusted database and Auth administration workflow.
- Profile deletion must use the account-deletion workflow rather than direct deletion.

### 3.2 `companies`

Stores employer company profiles.

| Column | Purpose |
|---|---|
| `id` | Company UUID primary key |
| `owner_id` | Employer profile UUID |
| `name` | Company name |
| `description` | Company description |
| `industry` | Industry |
| `website` | Company website |
| `location` | Company location |
| `contact_email` | Company contact email |
| `is_public` | Whether the company profile is public |
| `logo_file_name` | Original logo filename |
| `logo_type` | Verified logo MIME type |
| `logo_size` | Verified logo size in bytes |
| `logo_storage_path` | Private Storage object path |
| `verification_status` | `pending`, `verified`, or `rejected` |
| `account_status` | `active` or `suspended` |
| `rejection_reason` | Optional verification rejection reason |
| `reviewed_at` | Verification review timestamp |
| `reviewed_by` | Reviewing administrator |
| `created_at` | Creation timestamp |
| `updated_at` | Last update timestamp |

**Rules:**

- One company per employer in the initial implementation.
- `owner_id` references `profiles.id`.
- A unique constraint must enforce one company per owner.
- A composite unique key on `(id, owner_id)` supports job ownership validation.
- Employers cannot directly change verification or account status.
- Verification and operational account status remain separate.
- Public company visibility requires the appropriate public visibility, verification, and account-status conditions.
- A company logo remains private in Storage, even when a company profile is public. Public delivery uses a trusted signed-URL function.

**Employer verification policy:**

- An active, non-suspended employer may create and submit a job while their company is pending verification.
- A job cannot become publicly visible until its company is verified and active.
- The job must also be approved, active, not soft-deleted, and not past its deadline.
- A rejected or suspended company cannot publish jobs.
- Verification status and account status must be checked independently.

### 3.3 `job_categories`

Stores normalized job categories.

| Column | Purpose |
|---|---|
| `id` | Slug-style primary key |
| `name` | Display name |
| `is_active` | Whether the category is available |
| `created_at` | Creation timestamp |
| `updated_at` | Last update timestamp |

**Rules:**

- Category IDs may use slug-style values.
- Category names must be unique case-insensitively.
- Categories should be deactivated rather than deleted when historical jobs reference them.
- Jobs retain `category_text` so historical category information remains available.
- Custom categories may remain text-only when no normalized category exists.

### 3.4 `external_job_sources`

Stores configured external job providers.

| Column | Purpose |
|---|---|
| `id` | Source UUID primary key |
| `source_key` | Unique provider identifier |
| `name` | Provider display name |
| `base_url` | Provider base URL |
| `is_enabled` | Whether synchronization is enabled |
| `refresh_interval_hours` | Expected refresh interval; default 24 |
| `last_successful_at` | Last complete successful synchronization |
| `created_at` | Creation timestamp |
| `updated_at` | Last update timestamp |

Initial providers:

- Arbeitnow.
- Arbeitnow UK.
- Jobicy.

Source records must be created before `jobs` references their foreign keys.

### 3.5 `external_job_checks`

Records external synchronization attempts.

| Column | Purpose |
|---|---|
| `id` | Check UUID primary key |
| `source_id` | References `external_job_sources.id` |
| `started_at` | Synchronization start time |
| `completed_at` | Completion time |
| `status` | `running`, `success`, `partial`, or `failed` |
| `jobs_seen` | Number of listings observed |
| `jobs_created` | Number of new records |
| `jobs_updated` | Number of updated records |
| `jobs_marked_unavailable` | Number marked unavailable |
| `pagination_complete` | Whether every expected page/cursor was processed |
| `pages_processed` | Number of processed pages |
| `sanitized_error` | Sanitized provider error information |
| `response_metadata` | Safe pagination and response metadata |

**Rules:**

- A successful complete scan must confirm that all available pages or cursors were processed.
- A first-page-only response is not a complete scan when additional pages exist.
- A partial, failed, interrupted, or uncertain scan must never mark unseen jobs unavailable.
- Reconciliation must run only after a complete successful scan.
- Check records must preserve enough metadata to distinguish complete scans from incomplete ones.
- Raw provider payload retention is deferred.

### 3.6 `jobs`

Stores both employer-created and externally sourced listings.

| Column | Purpose |
|---|---|
| `id` | Job UUID primary key |
| `kind` | `employer` or `external` |
| `employer_id` | Employer profile UUID; null for external jobs |
| `company_id` | Company UUID; null where not applicable |
| `category_id` | Optional normalized category reference |
| `category_text` | Display category |
| `title` | Job title |
| `description` | Display description, if retained as rich text |
| `description_text` | Plain-text description for search |
| `requirements` | Job requirements |
| `skills` | Required skills |
| `tags` | Search tags |
| `benefits` | Benefits |
| `employment_type` | Primary employment type, if required by the UI |
| `employment_types` | Supported employment-type values |
| `work_mode` | Remote, hybrid, or on-site |
| `location` | Job location |
| `salary_type` | Salary arrangement |
| `salary_period` | Salary period |
| `salary_currency` | Currency |
| `salary_amount` | Optional normalized salary amount |
| `salary_min` | Optional lower salary bound |
| `salary_max` | Optional upper salary bound |
| `salary_display` | Display-safe salary text |
| `application_url` | Application destination |
| `source_url` | Original listing URL |
| `company_name` | Company display snapshot |
| `company_description` | Optional company display snapshot |
| `company_logo_url` | Legacy/display compatibility field only where necessary |
| `published_at` | Publication timestamp |
| `deadline` | Application deadline |
| `moderation_status` | Employer moderation status; null for external jobs |
| `availability_status` | `active`, `closed`, or `unavailable` |
| `external_source_id` | External provider UUID |
| `external_source_job_id` | Original provider listing ID |
| `raw_status` | Sanitized provider status |
| `unavailable_reason` | Reason for unavailability |
| `is_stale` | Cache freshness indicator |
| `last_checked_at` | Last provider check |
| `reviewed_at` | Moderation review timestamp |
| `reviewed_by` | Reviewing administrator |
| `rejection_reason` | Moderation rejection reason |
| `deleted_at` | Soft-deletion timestamp |
| `deleted_by` | Deleting administrator/employer actor |
| `created_at` | Creation timestamp |
| `updated_at` | Last update timestamp |

**Job ownership and kind rules:**

For employer jobs:

- `kind = 'employer'`.
- `employer_id` is required.
- `company_id` is required.
- The company must belong to the specified employer.
- A composite foreign key or trusted validation must enforce `(company_id, employer_id)` ownership.
- `moderation_status` must be one of the supported employer moderation values.

For external jobs:

- `kind = 'external'`.
- `employer_id` is null.
- `moderation_status` is null.
- `external_source_id` is required.
- `external_source_job_id` is required.
- The source and original provider ID must uniquely identify the listing.

A partial unique index should enforce uniqueness for `(external_source_id, external_source_job_id)` on external jobs.

**Moderation status:**

Employer-created jobs use:

- `pending`
- `approved`
- `rejected`

External jobs do not use employer moderation status.

**Availability status:**

Both kinds of jobs use:

- `active`
- `closed`
- `unavailable`

Expiration is derived from the deadline rather than represented as a separate stored availability status.

**Public job visibility:**

A public job query must exclude soft-deleted jobs and enforce:

- Employer jobs: approved moderation, active availability, verified and active company, active employer account, and deadline not passed.
- External jobs: external kind, active availability, deadline not passed, and not soft-deleted.

**External cache behavior:**

- `is_stale` describes cache freshness.
- A failed or partial provider check may mark records stale.
- Staleness must never automatically change availability.
- Provider-confirmed closure or unavailability may update availability according to the provider's verified status.
- A listing absent from a complete successful scan may be marked unavailable according to the reconciliation policy.
- A listing absent from an incomplete scan must remain unchanged.

**Description security:**

- Prefer plain text or sanitized rich text.
- Never render untrusted employer/provider HTML directly in React.
- If HTML is supported, sanitize it with a trusted allowlist-based sanitizer before rendering.
- Provider data must be treated as untrusted input.

**Salary rules:**

- Existing salary fields contain mixed strings and numeric values.
- The migration must define parsing and rounding rules before converting legacy values.
- Do not assume every salary display string can be safely converted into a number.
- Preserve display text where normalization is uncertain.

### 3.7 `applications`

Stores student application-tracking records.

| Column | Purpose |
|---|---|
| `id` | Application UUID primary key |
| `job_id` | References `jobs.id` |
| `student_id` | References student profile |
| `employer_id` | Derived employer ID; null for external jobs |
| `job_title` | Historical job-title snapshot |
| `company_name` | Historical company snapshot |
| `student_name` | Historical student-name snapshot |
| `student_email` | Historical student-email snapshot |
| `resume_name` | Resume filename snapshot |
| `status` | Application tracking status |
| `created_at` | Application tracking timestamp |
| `updated_at` | Last status update |

**Rules:**

- Unique constraint on `(student_id, job_id)`.
- `student_id` must be derived from `auth.uid()` in the trusted submission workflow.
- `employer_id` must be derived from the referenced employer-owned job.
- External applications must have `employer_id = NULL`.
- The frontend must not be trusted to provide ownership, status, or identity fields.
- Application insertion must use a trusted RPC or trigger.
- Students can view their own application records.
- Employers can view applications only for their own employer-created jobs.
- Employers must never see external application-tracking records.
- Direct student and employer application deletion is disabled.
- Application history must survive job soft deletion and account deactivation/deletion workflows.

**Canonical statuses:**

- `applied`
- `under_review`
- `interview`
- `shortlisted`
- `rejected`
- `accepted`

Legacy mappings:

- `submitted` → `applied`
- `under-review` → `under_review`

**Permitted status transitions:**

| Current status | Allowed next statuses |
|---|---|
| `applied` | `under_review`, `shortlisted`, `rejected` |
| `under_review` | `interview`, `shortlisted`, `rejected` |
| `interview` | `shortlisted`, `accepted`, `rejected` |
| `shortlisted` | `interview`, `accepted`, `rejected` |
| `rejected` | Terminal |
| `accepted` | Terminal |

A database trigger or trusted RPC must enforce these transitions. Direct status changes that bypass this validation must be rejected.

The employer-status RPC must:

- Verify authenticated employer identity.
- Verify employer and company ownership of the job.
- Verify the application belongs to that job.
- Reject external applications.
- Check the current status and permitted transition.
- Update `updated_at`.
- Reject suspended or unauthorized actors.

The initial employer UI should expose only the statuses supported by the implementation. The existing interface still needs to expose `interview` before that status is used operationally.

### 3.8 `saved_jobs`

Stores student saved-job records.

| Column | Purpose |
|---|---|
| `id` | Saved-job UUID primary key |
| `user_id` | Student profile UUID |
| `job_id` | References `jobs.id` |
| `job_snapshot` | Optional JSONB snapshot, mainly for external/unavailable jobs |
| `saved_at` | Save timestamp |

**Rules:**

- Unique constraint on `(user_id, job_id)`.
- Students can only access their own saved records.
- Employer job saves normally rely on the canonical job record.
- External/unavailable job snapshots may be retained for display/history.
- Saved-job migration must use old-to-new ID mappings.
- External saved jobs must be reconciled against synchronized external jobs before their foreign keys are created.
- Unresolved records must be quarantined or preserved as safe historical external records.
- Never create fake employer jobs to satisfy a missing foreign key.

### 3.9 `reports`

Stores user-submitted job and company reports.

| Column | Purpose |
|---|---|
| `id` | Report UUID primary key |
| `reporter_id` | Reporting profile UUID |
| `job_id` | Optional job target |
| `company_id` | Optional company target |
| `reason` | Report reason |
| `details` | Additional details |
| `status` | `open` or `resolved` |
| `resolved_at` | Resolution timestamp |
| `resolved_by` | Reviewing administrator |
| `created_at` | Creation timestamp |
| `updated_at` | Last update timestamp |

**Rules:**

- Exactly one target must be supplied: either `job_id` or `company_id`.
- Enforce the target rule with a database check constraint.
- Users may view their own reports.
- Users cannot directly resolve or delete reports.
- Administrators resolve reports through trusted authorization.
- Historical reports must be preserved when related jobs or accounts are soft-deleted.

### 3.10 `platform_settings`

Stores global platform settings.

| Column | Purpose |
|---|---|
| `id` | Singleton key; `platform` |
| `name` | Platform name |
| `support_email` | Public support email |
| `mission` | Public platform mission |
| `compact_tables` | Admin-managed preference |
| `approval_notifications` | Admin-managed preference |
| `report_notifications` | Admin-managed preference |
| `updated_by` | Updating administrator |
| `updated_at` | Last update timestamp |

**Rules:**

- One platform row only.
- Public users may access only approved public fields.
- Admin preference columns must never be exposed through ordinary public table access.
- RLS alone is not sufficient to hide individual columns.

**Public settings access:**

Use a restricted view, for example `public_platform_settings`, exposing only:

- `name`
- `support_email`
- `mission`

Where supported, use `security_invoker = true` so caller privileges and base-table RLS apply.

Additional requirements:

- Revoke ordinary-user `SELECT` on the base table and sensitive preference columns.
- Grant ordinary users access only to the restricted public view.
- Grant only the minimum required public column privileges if the security-invoker view requires them.
- Do not grant direct access to `compact_tables`, `approval_notifications`, `report_notifications`, `updated_by`, or `updated_at`.
- Restrict the base-table row to the approved singleton platform record.
- Administrators update settings through authorized privileges or a trusted RPC.

If security-invoker behavior cannot satisfy the deployment's privilege model, use a narrowly scoped `SECURITY DEFINER` function that:

- Accepts no untrusted parameters.
- Returns only the three public columns.
- Uses a fixed, narrow `search_path`.
- Revokes execution from `PUBLIC`.
- Grants execution only to the intended `anon` and `authenticated` roles.

### 3.11 `admin_activity_logs`

Stores administrator and trusted system activity history.

| Column | Purpose |
|---|---|
| `id` | Activity UUID primary key |
| `administrator_id` | Required actor profile UUID |
| `administrator_name` | Optional historical display name |
| `action` | Action name |
| `description` | Activity description |
| `entity_name` | Related entity |
| `entity_id` | Related entity UUID or identifier |
| `metadata` | Optional JSONB metadata |
| `created_at` | Activity timestamp |

**Rules:**

- Activity records are append-only.
- Normal users cannot insert, update, or delete activity logs.
- Migration records with unknown administrator attribution use a dedicated non-human migration profile.
- External synchronization records use an appropriate system/synchronization actor.
- Real moderation actions use the authenticated administrator's profile.
- Actor type must not be inferred from `administrator_name` alone.
- Migration metadata must preserve attribution status and source record ID.
- Uncertain real-administrator records must be quarantined until attribution is reviewed.

### 3.12 `notifications`

Stores future notification records.

| Column | Purpose |
|---|---|
| `id` | Notification UUID primary key |
| `recipient_id` | Recipient profile UUID |
| `actor_id` | Optional initiating profile |
| `type` | Notification type |
| `title` | Notification title |
| `body` | Notification content |
| `entity_type` | Related entity type |
| `entity_id` | Related entity ID |
| `read_at` | Read timestamp |
| `created_at` | Creation timestamp |

**Rules:**

- Users may read only their own notifications.
- Notifications are created by trusted server functions.
- Users may update their own read state.
- Delivery, email/push behavior, and notification UI are deferred.
- Event types must be approved before notification producers are implemented.

### 3.13 `admin_role_events`

Stores server-only administrator authorization history.

| Column | Purpose |
|---|---|
| `id` | Role event UUID primary key |
| `profile_id` | Target profile UUID |
| `sequence` | Ordered event sequence per profile |
| `action` | `granted` or `revoked` |
| `actor_profile_id` | Optional acting administrator |
| `reason` | Optional reason |
| `created_at` | Event timestamp |

**Rules:**

- The table is append-only.
- Normal clients cannot insert, update, or delete rows.
- First administrator provisioning is performed by a trusted deployment/service process.
- Later grants and revocations require an authorized trusted process.
- Sequence assignment must be serialized using transaction locks or equivalent concurrency control.
- A unique constraint must enforce `(profile_id, sequence)`.
- `is_admin()` must determine authorization from the latest role event, not solely from `profiles.role`.
- The profile role may be maintained as an application-facing display value but is not the source of authorization truth.

---

## 4. Relationships and Data Integrity

### 4.1 Main relationships

- `auth.users` → `profiles`: one-to-one.
- `profiles` → `companies`: one-to-one for employers.
- `profiles` → `jobs`: one-to-many for employer-created jobs.
- `companies` → `jobs`: one-to-many.
- `job_categories` → `jobs`: one-to-many.
- `external_job_sources` → `jobs`: one-to-many for external listings.
- `external_job_sources` → `external_job_checks`: one-to-many.
- `jobs` → `applications`: one-to-many.
- `profiles` → `applications`: one-to-many as students.
- `profiles` → `saved_jobs`: one-to-many.
- `jobs` → `saved_jobs`: one-to-many.
- `profiles` → `reports`: one-to-many.
- `jobs` → `reports`: optional one-to-many.
- `companies` → `reports`: optional one-to-many.
- `profiles` → `notifications`: one-to-many.
- `profiles` → `admin_activity_logs`: one-to-many where attributable.
- `profiles` → `admin_role_events`: one-to-many.

### 4.2 Deletion and history preservation

Use restrictive foreign-key behavior for important historical relationships.

- Soft-delete jobs rather than hard-deleting them.
- Preserve applications when jobs are deleted or closed.
- Preserve reports and audit history.
- Do not cascade-delete application history when a student account is deleted.
- Do not cascade-delete jobs and application records simply because a company or employer profile is removed.
- Saved jobs may be removed through an authorized cleanup workflow.
- External source/check history should remain available for auditing.

Any future hard deletion or anonymization must use a trusted workflow that explicitly handles dependent records.

### 4.3 Account status

Profile account status:

- `active`
- `suspended`

Company account status:

- `active`
- `suspended`

Company verification status:

- `pending`
- `verified`
- `rejected`

These are independent fields.

Suspending a user requires both:

- Database-level authorization enforcement.
- Trusted Supabase Auth administration to restrict sign-in.

RLS alone does not prevent authentication.

### 4.4 Job status separation

Keep three concepts separate:

1. Moderation status.
2. Availability status.
3. Deadline expiration.

Employer jobs require moderation.

External jobs do not require employer moderation.

Deadline expiration is derived from the deadline.

### 4.5 Application status

Use `applied` as the canonical initial status.

Legacy `submitted` values map to `applied`.

The employer interface must support the statuses that are enabled in the database transition model.

### 4.6 Indexing strategy

Create indexes for:

- Public job browsing.
- Employer job listings.
- Job category filtering.
- Location filtering.
- Work-mode filtering.
- Job full-text search.
- Job skill/tag filtering where appropriate.
- Student application history.
- Employer application lookup.
- Saved-job lookup.
- Report administration.
- External source/provider ID lookup.
- External synchronization history.
- Administrator activity lookup.

Full-text search should use an indexed expression that exactly matches the expression used by the job-search queries. Prefer a consistent language configuration and the same source text fields for both index creation and querying.

A public job index should be selective and reflect the actual public visibility predicates rather than using an always-true condition.

Use partial indexes where appropriate, including a partial unique index for external provider identities.

---

## 5. Storage Design

Three private buckets are proposed:

1. `resumes`
2. `profile-pictures`
3. `company-logos`

All buckets are private initially.

### 5.1 Resumes

| Property | Requirement |
|---|---|
| Bucket | `resumes` |
| Access | Private |
| Path | `{user_id}/{uuid}.{pdf\|docx}` |
| Allowed MIME types | `application/pdf`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document` |
| Maximum size | Strictly less than 5 MB |
| Byte threshold | 5,242,880 bytes |
| Initial viewing | Owner only |
| Upload/replace/delete | Owning student |
| Administrator access | Controlled trusted server function |
| Employer sharing | Deferred |

An application submission does not grant an employer access to a student's resume.

### 5.2 Profile pictures

| Property | Requirement |
|---|---|
| Bucket | `profile-pictures` |
| Access | Private |
| Path | `{user_id}/{uuid}.{png\|jpg\|jpeg\|webp}` |
| Allowed MIME types | `image/png`, `image/jpeg`, `image/webp` |
| Maximum size | Strictly less than 2 MB |
| Byte threshold | 2,097,152 bytes |
| Upload/replace/delete | Owner |
| Viewing | Owner |
| Public profile pictures | Deferred |

### 5.3 Company logos

| Property | Requirement |
|---|---|
| Bucket | `company-logos` |
| Access | Private |
| Path | `{company_id}/{uuid}.{png\|jpg\|jpeg\|webp}` |
| Allowed MIME types | `image/png`, `image/jpeg`, `image/webp` |
| Maximum size | Strictly less than 2 MB |
| Byte threshold | 2,097,152 bytes |
| Upload/replace/delete | Owning employer |
| Administrator access | Controlled trusted server function |
| Public delivery | Short-lived signed URL |

Company logos remain private even when company profiles or jobs are public.

A trusted server function may generate a short-lived signed URL only after checking:

- The requested company and logo belong together.
- The company is public, verified, and active.
- The owning employer is active.
- For job-related delivery, the job is approved, active, not soft-deleted, and not expired.
- The requested object path belongs to the verified company record.

The function must not sign arbitrary client-provided object paths.

### 5.4 Shared file validation requirements

For all buckets:

- Use server-generated object names.
- Never trust client filenames as object paths.
- Store Storage object paths and original filenames separately in PostgreSQL.
- Storage paths are object paths, not public URLs.
- Enforce size and MIME allowlists through bucket configuration, Storage policies, and trusted server-side validation.
- Validate the actual uploaded byte count.
- Validate the reported MIME type against the exact allowlist.
- Validate the actual file signature/header.
- Reject empty files.
- Reject files at or above the configured strict byte threshold.
- Reject mismatches between the file signature and reported MIME type.
- Account deletion must remove owned objects through a trusted function or scheduled cleanup.

**PDF validation:**

Check the expected PDF signature and ensure the file is not empty or mismatched with the reported MIME type.

**DOCX validation:**

DOCX is a ZIP-based Office Open XML format. Validation must do more than check a generic ZIP signature.

The trusted validator must:

- Confirm the ZIP container is structurally valid.
- Verify the expected Office Open XML document structure.
- Check for required document content, including the expected Word document entry.
- Reject arbitrary ZIP files that are not valid DOCX documents.
- Verify the reported MIME type matches the allowed DOCX MIME value.

**Image validation:**

Check the expected PNG, JPEG, or WebP signatures and verify the actual format matches the reported MIME type.

### 5.5 Storage metadata

Store:

- Original filename.
- Verified MIME type.
- Verified byte size.
- Private Storage object path.
- Relevant owner/company relationship.

Do not store permanent public URLs as the authoritative file reference.

---

## 6. Row Level Security Policy Plan

RLS must be enabled on every application table.

Service-role and server-side operations may bypass RLS and must be treated as privileged code.

### 6.1 Column-level authorization

RLS row policies do not prevent an authorized user from updating sensitive columns on a row they are allowed to update.

Sensitive columns must therefore be protected through column-level privileges, restricted table access, and trusted RPC-only functions.

**Profiles:**

- Users may update permitted profile fields.
- Users cannot update `role` or `account_status`.
- Role changes require secure provisioning.
- Suspension/reactivation requires trusted Auth administration and database functions.

**Companies:**

- Employers may update permitted company profile fields.
- Employers cannot update `verification_status`, `account_status`, `rejection_reason`, `reviewed_at`, or `reviewed_by`.

**Jobs:**

- Employers may update permitted content fields on their own jobs.
- Employers cannot update moderation, review, deletion, external identity, or ownership fields.
- Closing an approved job must use a trusted owned-job RPC.
- Employers cannot directly change a pending or rejected job into an approved job.

**Applications:**

- Students cannot update employer-controlled application statuses.
- Employers cannot directly update application rows.
- Employer status changes are allowed only through the trusted employer-status RPC.
- Identity and ownership fields are never client-controlled.
- Application insertion is trusted RPC-only.

**Platform settings:**

- Ordinary users access only the restricted public settings view.
- Admin preference fields are never exposed through ordinary table privileges.
- Administrative updates require trusted authorization.

### 6.2 Students

| Table / Bucket | Select | Insert | Update | Delete |
|---|---|---|---|---|
| `profiles` | Own row | Signup trigger | Own permitted profile fields only | Account-deletion workflow |
| `jobs` | Public eligible jobs | No direct insert | No direct update | No direct delete |
| `companies` | Public approved company profiles | Onboarding RPC only | No direct update | No direct delete |
| `saved_jobs` | Own rows | Own `user_id` only | Not required; delete/recreate if needed | Own rows |
| `applications` | Own rows | Trusted tracking RPC only | No direct update | No direct delete |
| `reports` | Own reports | Own reporter identity | No direct update | No direct delete |
| `notifications` | Own recipient rows | No direct insert | Own read state only | Optional own deletion |
| `job_categories` | Active categories | No | No | No |
| `external_job_sources` | Approved public source metadata | No | No | No |
| `external_job_checks` | Generally admin-only | No | No | No |
| `platform_settings` | Public columns through restricted view | No | No | No |
| `admin_activity_logs` | No | No | No | No |
| `resumes` | Own private files | Own folder | Own replace | Own delete |
| `profile-pictures` | Own private files | Own folder | Own replace | Own delete |
| `company-logos` | No direct public read | No | No | No |

### 6.3 Employers

| Table / Bucket | Select | Insert | Update | Delete |
|---|---|---|---|---|
| `profiles` | Own profile | Trigger-created | Own permitted profile fields | No direct delete |
| `companies` | Own company and public approved companies | Onboarding RPC | Own permitted fields only | No direct delete |
| `jobs` | Own un-deleted jobs and public approved jobs | Own employer jobs through authorized policy/RPC | Own permitted content fields | Soft-delete through owned-job RPC |
| `applications` | Applications for own employer-created jobs only | No direct insert | Trusted employer-status RPC only | No direct delete |
| `saved_jobs` | No access to others' saves | No | No | No |
| `reports` | Own submitted reports | Own reporter identity | No direct update | No direct delete |
| `notifications` | Own notifications | No direct insert | Own read state | Optional own deletion |
| `company-logos` | Own company objects | Own company folder | Own replace | Own delete |
| `profile-pictures` | Own profile objects | Own folder | Own replace | Own delete |
| `resumes` | Own private resume only | Own folder | Own replace | Own delete |

Employer application access must always verify:

- The job belongs to the authenticated employer.
- The application references that employer-owned job.
- The application is not an external tracking record.

Employers must never view or update another company's applications.

Direct employer `UPDATE` privileges on the `applications` table must be revoked. Application-status changes must be performed exclusively through the trusted employer-status RPC.

### 6.4 Administrators

Administrators manage platform records through server-authorized policies and trusted functions.

| Table / Bucket | Select | Insert | Update | Delete |
|---|---|---|---|---|
| `profiles` | All through authorized admin access | Auth provisioning/trigger | Controlled status operations | Trusted account workflow |
| `companies` | All | Controlled | Verification/account fields through trusted functions | Server/RPC only |
| `jobs` | All, including soft-deleted records | Employer workflow or external sync | Moderation and authorized availability fields | Soft-delete only |
| `applications` | All for authorized audit/administration | No arbitrary insert | No arbitrary status changes | No direct delete |
| `saved_jobs` | Support/audit access only | No | No | Controlled cleanup |
| `reports` | All | No | Resolve/review through trusted function | Controlled cleanup |
| `job_categories` | All | Create | Update | Prefer deactivation |
| `platform_settings` | All | Controlled upsert | Admin-only | No |
| `admin_activity_logs` | All | Server insert only | No updates | No direct delete |
| `external_job_sources/checks` | All | Server sync | Server sync | Controlled server cleanup |
| `notifications` | Authorized support access | Server function | Controlled | Controlled |
| `admin_role_events` | Server-only authorization access | Trusted provisioning/RPC | Append new events only | No |
| Storage | Authorized support access | Controlled | Controlled | Trusted cleanup |

Administrator authorization must not be based solely on a client-editable profile field.

---

## 7. Admin Security Approach

### 7.1 Authorization source

The existing frontend demo administrator account is not a production authorization mechanism.

The proposed system uses:

- `profiles.role` for application-facing role display.
- `admin_role_events` for actual administrator authorization.
- `is_admin()` as a trusted server-side authorization helper.

### 7.2 First administrator provisioning

The first administrator is provisioned by a trusted deployment/service process.

That process:

1. Creates or verifies the administrator Auth identity.
2. Creates or verifies the corresponding profile.
3. Inserts a `granted` event into `admin_role_events`.
4. Updates the profile role to `admin` in the same trusted transaction.

The initial grant may have `actor_profile_id = NULL` because no existing administrator is available to authorize it.

### 7.3 Subsequent administrator changes

Later grants and revocations must:

- Be performed by an existing authorized administrator or approved deployment process.
- Append a new event.
- Never overwrite or delete earlier events.
- Use serialized sequence assignment.
- Update the profile's display role consistently in the same trusted transaction.
- Record a reason and actor where appropriate.

`is_admin()` must use the latest event for each profile to determine whether the user currently has administrator authorization.

### 7.4 SECURITY DEFINER requirements

Any `SECURITY DEFINER` function must:

- Use a fixed, narrow `search_path`.
- Avoid unsafe dynamic SQL.
- Avoid caller-controlled identifiers.
- Revalidate `auth.uid()`.
- Verify account status and required authorization.
- Verify target ownership and allowed state transitions.
- Avoid treating RLS bypass as a substitute for authorization.
- Revoke `EXECUTE` from `PUBLIC`.
- Grant execution only to intended database roles.
- Use a privileged function owner rather than the end user.
- Use transaction-level locks or equivalent controls where operations can race.
- Never expose service-role credentials to browser users.

Functions that call Supabase Auth administration APIs must execute through a trusted server/service process.

### 7.5 Trusted RPCs and server-side functions

Trusted functions are required for:

- Application tracking submission.
- Employer application-status updates.
- Company verification approval/rejection.
- Account suspension/reactivation.
- Job approval/rejection.
- Employer job closure.
- Job deletion and historical preservation.
- Report resolution.
- External feed synchronization.
- Platform settings updates.
- Category creation/update/deactivation.
- Account deletion and file cleanup.
- Notification creation.
- Administrator role assignment and revocation.
- Public company-logo signed URL delivery.

All functions must validate the authenticated actor, target ownership, account status, and allowed transitions.

The application must not directly update:

- `profiles.role`
- `profiles.account_status`
- `companies.verification_status`
- `companies.account_status`
- `jobs.moderation_status`
- `jobs.reviewed_by`
- `jobs.reviewed_at`
- External source identity fields
- Administrator authorization events

Employers may close only their own approved jobs through a trusted RPC that verifies ownership and the permitted `approved → closed` transition.

---

## 8. Existing Local-Data-to-Database Mapping

The existing local data is browser-based. Migration must preserve data and use trusted mappings rather than trusting frontend-provided identities or authorization fields.

### 8.1 Users

Source:

`careernest-demo-data-v1.users[]`

Target:

- `auth.users`
- `profiles`

| Local field | Database destination |
|---|---|
| `id` / `uid` | Old-ID mapping; not directly trusted as Auth UUID |
| `email` | `profiles.email` |
| `displayName` | `display_name` |
| `role` | `role`, set through trusted migration |
| `status` | `account_status`, set through trusted migration |
| `phone` | `phone` |
| `education` | `education` |
| `skills` | `skills` |
| `interests` | `interests` |
| `resumeName` | `resume_name` |
| `resumeType` | `resume_type` after verification |
| `resumeSize` | `resume_size` after verification |
| `photoFileName` | `profile_picture_name` |
| Profile picture MIME/size | Verified IndexedDB Blob metadata |
| `createdAt` | `created_at` |
| `updatedAt` | `updated_at` |

Remove obsolete duplicated fields such as `uid` and `photoURL` from the final normalized model.

Storage paths must be generated during migration after file upload. The IndexedDB file contents require a separate export/import process.

If a file cannot be inspected, leave its verified MIME/size metadata null rather than inventing values.

**Legacy Auth provisioning:**

Existing browser-local demo users do not have stored passwords or Supabase Auth identities.

Migration must therefore:

1. Use trusted Supabase Auth administration to provision identities.
2. Use the normalized local email only after collision and ownership checks.
3. Require secure email verification and password setup/reset.
4. Never invent, reuse, or assign guessed passwords.
5. Never trust client-provided role or account-status values.
6. Store an old-user-ID → Auth UUID → profile UUID mapping.
7. Reconcile all related records and files before removing old-ID mappings.

If a local email already exists in Auth, reuse the identity only after verifying ownership and avoiding duplicate profiles or account overwrites.

### 8.2 Companies

Source:

`companies[]`

Target:

`companies`

Mapping:

- `ownerId` → `owner_id`
- `name` → `name`
- `description` → `description`
- `industry` → `industry`
- `website` → `website`
- `location` → `location`
- `contactEmail` → `contact_email`
- `isPublic` → `is_public`
- `logoFileName` → `logo_file_name`
- `verificationStatus` → `verification_status`
- `status` → `account_status`
- `rejectionReason` → `rejection_reason`
- `reviewedAt` → `reviewed_at`
- `reviewedBy` → `reviewed_by`
- Timestamps → matching timestamp columns.

Generate a separate company UUID and retain the old local ID in a migration map.

Company logos must be uploaded to the private Storage bucket. Store the resulting Storage path, not a public URL.

Set logo MIME and size only after verifying the original IndexedDB file.

Companies without verification fields default to `pending`, matching the current demo-data behavior.

### 8.3 Jobs

Source:

Non-`curated` records in local `jobs[]`.

Target:

`jobs` with `kind = 'employer'`.

Mapping:

- Old string ID → generated UUID and migration mapping.
- `employerId` → `employer_id`.
- Company owner mapping → `company_id`.
- `category` and `categorySelection` → normalized category or `category_text`.
- Job arrays/lists → suitable array or text columns.
- Salary fields → normalized salary fields plus `salary_display`.
- `deadline` → `deadline`.
- `rejectionReason` → `rejection_reason`.
- Review fields → matching columns.
- Timestamps → matching columns.

Legacy status mapping:

| Local status | Database representation |
|---|---|
| `pending` | `moderation_status = pending`, `availability_status = active` |
| `approved` | `moderation_status = approved`; availability derived from deadline and closure |
| `rejected` | `moderation_status = rejected` |
| `closed` | `moderation_status = approved`, `availability_status = closed` for previously approved jobs |
| `expired` | Do not store as a separate status; derive from deadline |

Local hard-deleted jobs may be imported as soft-deleted records only when enough application/report/saved-job context exists to preserve relationships.

Do not silently lose historical records.

Remove redundant fields where normalized company data is authoritative, while preserving compatibility snapshots where necessary.

External jobs are not imported from `localData.js`. They are created through external synchronization with:

- `kind = 'external'`
- `moderation_status = NULL`
- Known provider/source identity
- Original provider listing ID

`is_stale` must remain a cache-health field and must never independently change availability.

### 8.4 Applications

Source:

`applications[]`

Target:

`applications`

Mapping:

- `${jobId}_${studentId}` → generated UUID.
- `studentId` → profile mapping.
- `jobId` → job mapping.
- `employerId` → derive from migrated job.
- `jobTitle` → job-title snapshot.
- `company` → company snapshot.
- `studentName` → student-name snapshot.
- `studentEmail` → student-email snapshot.
- `resumeName` → resume-name snapshot.
- `createdAt` and `updatedAt` → timestamp columns.

Status mapping:

- `applied` → `applied`
- `under-review` → `under_review`
- `interview` → `interview`
- `submitted` → `applied`
- `shortlisted` → `shortlisted`
- `rejected` → `rejected`
- `accepted` → `accepted`

For employer jobs, derive `employer_id` from the migrated job and company records.

For external jobs, set `employer_id = NULL`.

Verify every application against its migrated job. Quarantine ambiguous or invalid records rather than trusting a legacy employer ID.

Migration inserts must not rely on frontend-supplied ownership or status values.

Application history must be preserved even if the associated job is soft-deleted.

### 8.5 Saved jobs

Source:

`savedJobs[]`

Target:

`saved_jobs`

Mapping:

- `${userId}_${jobId}` → generated UUID.
- `userId` → profile mapping.
- `jobId` → job mapping.
- `jobSnapshot` → optional JSONB snapshot.
- `savedAt` → `saved_at`.

Employer job saves can use the old-ID-to-new-job UUID mapping after employer jobs have been migrated.

External saved jobs require additional reconciliation because they may not exist in the local `jobs` collection.

For each external saved record:

1. Read provider identity from `jobSnapshot.sourceId`, `jobSnapshot.source`, `jobSnapshot.id`, or provider-specific identity fields.
2. Identify the corresponding external source.
3. Match against `(external_source_id, external_source_job_id)`.
4. Run complete provider synchronization and reconciliation before creating foreign-key references.
5. Resolve the snapshot to the synchronized `jobs.id`.
6. Preserve the snapshot as historical display data where needed.

If the listing cannot be matched:

- Preserve it in a migration quarantine table or safe historical external record.
- Do not invent provider IDs.
- Do not create a fake employer job.
- Do not silently drop the saved record.
- Do not mark a listing unavailable merely because a provider failed or returned a partial scan.

A historical external record may be created only when its provider identity and normalized data are sufficiently complete. It must remain `kind = 'external'`, with a known source and original provider ID.

If safe reconstruction is impossible, retain the original snapshot and unresolved mapping in quarantine.

### 8.6 Categories

Source:

`categories[]`

Target:

`job_categories`

- Preserve existing IDs where valid.
- Map names to normalized category records.
- Keep default categories active.
- Preserve slug-style IDs.
- Deactivate removed categories instead of deleting referenced records.
- Preserve historical `category_text` on jobs.

### 8.7 Reports

Source:

`reports[]`

Target:

`reports`

- `reporterId` → `reporter_id`
- `jobId` → `job_id`
- Existing local reports use `company_id = NULL`.
- `reason` → `reason`
- `details` → `details`
- Status and timestamps → matching fields.
- `resolvedAt` → `resolved_at`
- `resolvedBy` → `resolved_by`

Company-report support is available for new reports but is not required for converting existing job-only reports.

### 8.8 Settings

Source:

`settings.platform`

Target:

`platform_settings` with `id = 'platform'`.

- `name` → `name`
- `supportEmail` → `support_email`
- `mission` → `mission`
- `updatedBy` → `updated_by`

Only implemented global settings should be imported.

The frontend-only preference object is not a complete persisted database settings record. UI-only preferences remain outside the database until their behavior is implemented.

Only public identity fields are exposed through the restricted public settings view.

### 8.9 Admin activity

Source:

`careernest-admin-activity-v1[]`

Target:

`admin_activity_logs`

- Generate new UUIDs for activity records.
- `entry.administrator` → historical display name.
- `action` → `action`
- `description` → `description`
- `entity` → `entity_name`
- `createdAt` → `created_at`
- Preserve source record identifiers in migration metadata.

Because `administrator_id` is required:

- Create a dedicated non-human migration/admin profile.
- Use that profile for records whose original administrator cannot be safely attributed.
- Use a system/synchronization actor for external sync records.
- Use real administrator profiles for future authenticated moderation activity.
- Include `attribution_status` such as `migration_account` or `attributed`.
- Preserve the original administrator display label separately.
- Quarantine records that may correspond to real administrators but cannot be reliably attributed.

Do not silently attribute unknown records to a real administrator.

---

## 9. Account Deletion and Anonymization Workflow

Account deletion must preserve required application history and audit records.

The exact anonymization and retention policy remains a human decision.

The trusted account workflow should:

1. Suspend the profile and restrict the associated Auth identity through trusted server-side Auth administration.
2. Revoke access to owned Storage objects.
3. Delete owned files through trusted cleanup functions.
4. Clear or anonymize private profile fields according to the approved retention policy.
5. Soft-delete employer jobs and company records where applicable.
6. Preserve application and report history.
7. Remove saved jobs and notifications where retention policy permits.
8. Preserve required activity logs, external synchronization records, and administrative audit history.
9. Keep application identity and historical snapshots restricted until an approved anonymization decision is implemented.
10. Delete or retain the Auth identity only after dependent records have been reconciled.

Foreign-key restrictions must prevent accidental cascading deletion of application history.

An indefinite deactivation or anonymization workflow is acceptable if it better preserves required history.

**Unresolved decision:** Whether application snapshot identity fields, including student name and email, should be anonymized when a student account is deleted.

---

## 10. External Job Synchronization and Reconciliation

External job synchronization must run server-side.

### 10.1 Synchronization process

For each provider:

1. Start a synchronization check.
2. Request the provider's available listings.
3. Follow all pagination pages, cursors, or continuation tokens.
4. Normalize returned listings.
5. Validate provider identity and required fields.
6. Insert or update external jobs.
7. Record progress and errors.
8. Confirm whether the entire scan completed.
9. Reconcile missing listings only after complete successful pagination.
10. Record the final check status.

### 10.2 Completeness requirements

A scan is complete only when the provider's pagination mechanism confirms that all available results have been processed.

The following are incomplete:

- First-page-only responses when more pages exist.
- Interrupted pagination.
- Timed-out requests.
- Partial provider responses.
- Unknown continuation state.
- Failed provider requests.
- Uncertain provider result counts.

Incomplete scans must never mark unseen listings unavailable.

### 10.3 Reconciliation

A complete successful scan may reconcile records that were not observed.

A listing may be marked unavailable when:

- The provider explicitly confirms that it is closed/unavailable; or
- It is absent after a complete successful reconciliation and the provider's identity and scan semantics support that conclusion.

A failed or partial scan must:

- Leave existing availability unchanged.
- Record the failure or partial state.
- Update stale/freshness metadata where appropriate.
- Preserve existing records.

### 10.4 Saved-job and application dependencies

Initial external synchronization and reconciliation must occur before importing external application and saved-job foreign keys.

This ensures old external snapshots can be matched to canonical external job records.

Unresolved snapshots must be quarantined instead of being discarded or converted into fabricated jobs.

### 10.5 Provider changes

Provider APIs and pagination formats may change.

Synchronization must:

- Tolerate unknown response fields.
- Validate required identity fields.
- Record sanitized errors.
- Preserve last known good data.
- Avoid assuming a missing field means a listing is unavailable.
- Support resumable/checkpointed scans where necessary.

### 10.6 Stale listing visibility

The exact period for retaining stale external listings in public search is unresolved.

Staleness and availability must remain separate.

The implementation must not automatically equate a stale record with an unavailable record.

---

## 11. Migration Sequence

The migration sequence must respect foreign-key dependencies and ensure external job identities exist before dependent applications and saved jobs are imported.

### Step 1. Supabase project and connection

- Create the Supabase project and environments.
- Configure Auth email providers and redirect URLs.
- Add UUID and required database prerequisites.
- Establish staging and rollback backups.
- Approve the Auth and profile conventions before creating dependent application tables.

Test independently:

- Supabase connection.
- Authenticated session.
- Token handling.
- Basic database connectivity.

### Step 2. Profiles and authentication

- Create `profiles`.
- Integrate `auth.users`.
- Add secure signup provisioning.
- Add email synchronization.
- Enforce account-status checks.
- Implement trusted suspension/reactivation using both Auth administration and database status.
- Provision legacy demo users through trusted Auth administration.
- Create old-ID-to-Auth-ID mappings.
- Require secure verification and password setup.

Test independently:

- Signup.
- Login/logout.
- Profile self-read and update.
- Email synchronization.
- Suspended-account behavior.
- Role protection.
- Legacy identity collision handling.

### Step 3. Companies and categories

- Create `companies`.
- Create `job_categories`.
- Add ownership constraints.
- Add one-company-per-employer enforcement.
- Implement employer onboarding.
- Implement permitted company profile updates.
- Import categories and companies.
- Set missing company verification states to `pending`.

Test independently:

- One employer/one company.
- Category creation/update/deactivation.
- Verification defaults.
- Company ownership.
- Employer profile restrictions.

### Step 4. External sources and jobs schema

- Create `external_job_sources`.
- Create `external_job_checks`.
- Create `jobs` after its referenced source/category/company tables exist.
- Add external job identity fields.
- Add employer/external kind checks.
- Add ownership constraints.
- Add moderation, availability, deadline, and soft-deletion fields.
- Add appropriate indexes.
- Import local employer-created jobs.

Test independently:

- Employer job ownership.
- Pending/approved/rejected/closed behavior.
- Deadline expiration.
- External source identity uniqueness.
- Soft deletion.
- Public job visibility.

### Step 5. Initial external synchronization and reconciliation

- Configure Arbeitnow, Arbeitnow UK, and Jobicy.
- Implement server-side synchronization.
- Implement complete pagination.
- Record synchronization attempts in `external_job_checks`.
- Require pagination completion before reconciliation.
- Perform an initial complete synchronization.
- Reconcile external records.
- Verify provider identity mappings.
- Quarantine unresolved provider records.
- Do not mark records unavailable after failed or partial scans.

Test independently:

- First-page-only responses.
- Multi-page responses.
- Cursor completion.
- Complete scans.
- Failed and interrupted scans.
- Partial scans.
- Duplicate provider IDs.
- Provider-confirmed closure.
- Complete-scan missing listings.
- Stale listings.

**Dependency:** External jobs must be available in the database before importing applications and saved jobs that reference them.

### Step 6. Applications

- Create `applications`.
- Add `(student_id, job_id)` duplicate prevention.
- Migrate local applications using the ID mappings.
- Resolve employer and external job references.
- Derive employer ownership from trusted job/company records.
- Implement the student tracking RPC.
- Implement the employer-status RPC.
- Implement database status transition validation.
- Reject employer access to external applications.
- Preserve application history.

Test independently:

- Duplicate tracking.
- Job eligibility.
- External application ownership.
- Student application visibility.
- Employer application ownership.
- Permitted status transitions.
- Terminal statuses.
- Suspended accounts.
- Direct update denial.
- Direct delete denial.
- Soft-deleted job history preservation.

### Step 7. Saved jobs

- Create `saved_jobs`.
- Add `(user_id, job_id)` duplicate prevention.
- Import employer saved jobs using migrated job mappings.
- Import external saved jobs using the completed synchronization mappings from Step 5.
- Preserve snapshots where needed.
- Quarantine unresolved external records.
- Never invent missing jobs or provider identities.

Test independently:

- Save/unsave.
- Duplicate prevention.
- External saved-job resolution.
- Missing provider records.
- Quarantine behavior.
- Unavailable saved-job display.
- Soft-deleted job behavior.

### Step 8. Storage

- Create private `resumes`.
- Create private `profile-pictures`.
- Create private `company-logos`.
- Add file metadata columns.
- Configure MIME allowlists and strict byte limits.
- Apply owner-folder policies.
- Implement trusted server-side byte, MIME, and signature validation.
- Implement DOCX structural validation.
- Implement company-logo signed URL delivery.
- Import approved IndexedDB files only after verification.

Test independently:

- Upload/replace/delete.
- Cross-user denial.
- Exact byte thresholds.
- MIME mismatch rejection.
- File-signature rejection.
- Invalid DOCX rejection.
- Private logo access.
- Signed URL authorization.
- Account-deletion cleanup.

### Step 9. RLS and administrator authorization

- Enable RLS on all application tables.
- Create `admin_role_events`.
- Create `is_admin()`.
- Provision the first administrator through a trusted deployment/service process.
- Implement later grant/revoke operations through authorized trusted functions.
- Add role/status protections.
- Revoke direct sensitive-column privileges.
- Implement secure moderation and account-management RPCs.
- Ensure employer application updates are RPC-only.

Test independently:

- Student positive/negative policies.
- Employer positive/negative policies.
- Administrator policies.
- Role escalation denial.
- Direct status update denial.
- Direct authorization-table write denial.
- Unauthorized function execution denial.

### Step 10. Reports, settings, and activity logs

- Create `reports`.
- Create `platform_settings`.
- Create `admin_activity_logs`.
- Create the restricted public settings view.
- Add base-table and column privileges.
- Create the dedicated migration actor before importing unattributed activity.
- Quarantine unresolved attribution.
- Add trusted report resolution and activity logging.

Test independently:

- Report submission.
- Report resolution.
- Public settings access.
- Sensitive settings access denial.
- Security-invoker behavior.
- Activity log immutability.
- Actor attribution.

### Step 11. Notifications

- Create `notifications`.
- Keep notification delivery and UI disabled.
- Add server-side notification producers only after event types are approved.

Test independently:

- Recipient visibility.
- Read state.
- Unauthorized recipient access.
- Server-only creation.

### Step 12. Testing and migration cleanup

- Run migration in staging.
- Reconcile old-ID mappings.
- Verify counts and foreign keys.
- Verify duplicate prevention.
- Test deletion and anonymization workflows.
- Test external synchronization failures versus successful reconciliation.
- Test file privacy and cross-user denial.
- Back up localStorage and IndexedDB data.
- Keep a rollback window.
- Remove demo localStorage/IndexedDB usage only after successful verification and rollback approval.

---

## 12. Application Security Test Matrix

### 12.1 Positive tests

- An active student submits tracking for an approved, active, not-soft-deleted employer job.
- Student identity and employer ownership are derived from trusted authentication and job records.
- Initial application status is `applied`.
- An active student submits tracking for an eligible external job.
- External application records have `employer_id = NULL`.
- An authorized employer moves an application through one permitted transition at a time using the trusted RPC.
- Employer `updated_at` advances after a successful status update.
- Duplicate submission for the same `(student_id, job_id)` is rejected.
- Soft-deleting a job leaves existing application records readable by their student and authorized audit contexts.

### 12.2 Negative tests

- Anonymous users cannot submit.
- Suspended users cannot submit.
- Only active student accounts can use the student tracking RPC.
- Employers and administrators cannot create student tracking records through the student RPC.
- Unknown, pending, rejected, closed, unavailable, expired, or soft-deleted jobs reject tracking.
- Frontend-supplied student identity, employer identity, snapshots, or status are ignored or rejected.
- External applications with non-null `employer_id` are rejected.
- Employers cannot read or update external application records.
- Employers cannot read or update another company's applications.
- Direct employer updates to the applications table are denied.
- Direct student status updates are denied.
- Invalid status jumps are rejected.
- Transitions out of `rejected` or `accepted` are rejected.
- Direct student/employer application deletion is denied.
- Account deactivation/deletion does not cascade-delete application history.
- Any approved anonymization workflow requires trusted authorization and audit history.

---

## 13. Risks and Unresolved Questions

The following items remain open for product or implementation decisions.

### 13.1 Account deletion and anonymization

Application history must be preserved.

The exact policy for retaining or anonymizing student identity fields and historical application snapshots remains unresolved.

### 13.2 Archived job retention

Soft-deleted jobs preserve application and report history.

The existing UI does not yet define how long archived jobs remain visible, restorable, or available in saved-job history.

### 13.3 Stale external listing visibility

The policy for how long stale external listings remain publicly visible is not confirmed.

Staleness must remain separate from availability. The UI may eventually need a stale-listing indicator.

### 13.4 Salary migration

Legacy salary data contains mixed strings and numeric values.

A parsing and rounding policy must be agreed before migration.

### 13.5 Notification event types

The notifications table may be created initially, but event types and delivery behavior are not established by the existing frontend.

Approval, report, application, and moderation notifications require future confirmation.

### 13.6 Application status compatibility

`submitted` and `applied` are ambiguous in older frontend labels.

The source confirms `applied` as the actual tracking status and `submitted` as an admin chart label.

`interview` exists in admin status labels/metrics but is not currently exposed in the employer dropdown. The UI must be updated before interview workflows are used.

### 13.7 Company verification and operational status

Company verification and account status must remain independent.

A suspended company must not become publicly visible merely because its verification status is `verified`.

### 13.8 External job synchronization

External listings are not stored in the original local job collection.

Their canonical records must be created through server-side synchronization.

Provider schemas and pagination may change. The synchronization system must tolerate unknown fields, preserve known-good data, and record sanitized errors.

### 13.9 Historical snapshots

Fields such as `company`, `jobTitle`, `studentName`, and `studentEmail` may become stale.

They are preserved for compatibility and historical context, not as canonical current profile/job data.

### 13.10 Resume privacy

Resume sharing with employers is deferred.

RLS must keep resumes private. An application record alone must never grant access to a resume.

### 13.11 Local file migration

Existing file content is stored in IndexedDB rather than Supabase Storage.

Migration requires a separate export, verification, upload, and metadata update process.

### 13.12 Authentication migration

Existing demo accounts have no stored passwords or Supabase Auth UUIDs.

All migrated accounts require secure identity provisioning, verification, and new credential setup.

### 13.13 Platform settings

Only supported global platform values should be migrated.

Frontend-only preference objects must not be treated as fully implemented database settings.

### 13.14 Category normalization

Custom categories are currently represented as text.

The normalized category relationship may remain nullable while `category_text` remains available for display and historical compatibility.

---

## 14. Final Implementation Checklist

### 1. Supabase project and connection

- [ ] Configure Supabase environments.
- [ ] Configure Auth providers and redirect URLs.
- [ ] Add database prerequisites.
- [ ] Establish staging and rollback backups.

### 2. Profiles and authentication

- [ ] Create `profiles` and Auth provisioning.
- [ ] Synchronize profile email with Supabase Auth.
- [ ] Protect `role` and `account_status`.
- [ ] Provision legacy demo identities through trusted Auth administration.
- [ ] Maintain old-ID-to-UUID mappings.
- [ ] Require secure verification/password setup.
- [ ] Create the server-only append-only `admin_role_events` mechanism.
- [ ] Implement suspension/reactivation through Auth administration and database status.
- [ ] Test student/employer signup, login, profile access, and suspended-account restrictions.

### 3. Companies and categories

- [ ] Create `companies`.
- [ ] Enforce one company per employer.
- [ ] Create `job_categories`.
- [ ] Enforce case-insensitive category name uniqueness.
- [ ] Migrate existing companies and categories.
- [ ] Test verification and account-status independence.

### 4. Jobs

- [ ] Create external source/check tables before dependent job references.
- [ ] Create shared `jobs` with employer/external kind checks.
- [ ] Add soft-deletion fields.
- [ ] Separate moderation and availability.
- [ ] Enforce employer/company ownership.
- [ ] Migrate employer-created jobs.
- [ ] Verify deadline expiration and public visibility.
- [ ] Verify HTML sanitization and search-index consistency.

### 5. Initial external synchronization

- [ ] Configure Arbeitnow, Arbeitnow UK, and Jobicy.
- [ ] Implement server-side synchronization.
- [ ] Implement complete pagination and resumable checkpoints.
- [ ] Record synchronization checks.
- [ ] Require complete scans before reconciliation.
- [ ] Perform initial complete synchronization before application/saved-job migration.
- [ ] Test partial scans, provider failures, duplicate IDs, stale data, and complete-scan missing records.
- [ ] Verify failed/partial checks cannot change availability.

### 6. Applications

- [ ] Create `applications`.
- [ ] Enforce `(student_id, job_id)` duplicate prevention.
- [ ] Migrate canonical statuses.
- [ ] Resolve external and employer job references.
- [ ] Implement trusted application insertion.
- [ ] Implement employer-status RPC.
- [ ] Revoke direct employer `UPDATE` privileges.
- [ ] Enforce allowed transitions and terminal statuses.
- [ ] Protect external application records from employer access.
- [ ] Test ownership, eligibility, duplicate prevention, and history preservation.

### 7. Saved jobs

- [ ] Create `saved_jobs`.
- [ ] Enforce `(user_id, job_id)` duplicate prevention.
- [ ] Migrate employer saved jobs.
- [ ] Reconcile external saved-job identities using initial synchronization mappings.
- [ ] Preserve external snapshots where necessary.
- [ ] Quarantine unresolved snapshots without inventing jobs.
- [ ] Test save/unsave and unavailable listing behavior.

### 8. Storage

- [ ] Create private `resumes`.
- [ ] Create private `profile-pictures`.
- [ ] Create private `company-logos`.
- [ ] Enforce the exact 5,242,880-byte resume threshold.
- [ ] Enforce the exact 2,097,152-byte image thresholds.
- [ ] Enforce PDF/DOCX and PNG/JPEG/WebP allowlists.
- [ ] Validate actual byte count and file signatures server-side.
- [ ] Validate DOCX ZIP structure and Office Open XML document content.
- [ ] Implement private company-logo signed URL delivery.
- [ ] Reject signed URL requests for pending, unverified, suspended, soft-deleted, or otherwise non-public records.
- [ ] Store Storage paths and original filenames separately.
- [ ] Import existing IndexedDB files only after verification.
- [ ] Keep employer resume-sharing policies absent.

### 9. RLS and secure administration

- [ ] Enable RLS on application tables.
- [ ] Prevent public registration/profile updates from granting administrator status.
- [ ] Implement `is_admin()` using trusted role events.
- [ ] Revoke direct sensitive-column privileges.
- [ ] Ensure application status changes use the trusted employer RPC only.
- [ ] Implement moderation and account-management RPCs.
- [ ] Test student, employer, and administrator permissions independently.

### 10. Reports, settings, and activity logs

- [ ] Create `reports`.
- [ ] Create `platform_settings`.
- [ ] Create the restricted public settings view.
- [ ] Keep preference columns inaccessible to ordinary users.
- [ ] Test security-invoker behavior and sensitive-column denial.
- [ ] Create append-only admin activity records.
- [ ] Create the dedicated migration actor.
- [ ] Quarantine unresolved administrator attribution.
- [ ] Test report resolution and activity logging.

### 11. Notifications

- [ ] Create `notifications`.
- [ ] Leave notification delivery and UI disabled initially.
- [ ] Confirm event types before implementing producers.
- [ ] Test recipient visibility and read-state restrictions.

### 12. Testing and migration cleanup

- [ ] Run migration in staging.
- [ ] Reconcile all old-ID mappings.
- [ ] Verify counts, foreign keys, and duplicates.
- [ ] Test account deactivation/deletion and anonymization.
- [ ] Verify application history and audit history preservation.
- [ ] Test Storage privacy and cross-user denial.
- [ ] Test external sync failures versus successful reconciliation.
- [ ] Run the full application positive/negative security test matrix.
- [ ] Back up localStorage and IndexedDB data.
- [ ] Maintain a rollback window before removing demo storage usage.

---

## 15. Decisions Requiring Approval

The following decisions are not established by the current application or approved design assumptions. They require confirmation before the corresponding implementation details are finalized.

1. **Account deletion/anonymization:** Should application snapshots retain student display identity fields, or should those fields be anonymized when a student account is deleted?
2. **Archived job retention:** How long should soft-deleted jobs and associated saved-job/report history remain visible or restorable?
3. **Stale external visibility:** How long should stale external listings remain in public search, and should stale/saved listings have a separate UI label?
4. **Salary migration:** What parsing and rounding rules should be used for mixed legacy salary strings and numeric values?
5. **Notification events:** Which approval, report, application, and moderation events should eventually generate notifications?

These decisions do not require redesigning the core database relationships.

---

## 16. Final Design Readiness

The proposed database architecture covers the core CareerNest requirements:

- Authentication and role separation.
- Student and employer profiles.
- Company verification.
- Employer-created and externally sourced jobs.
- Application tracking.
- Saved jobs.
- Private file storage.
- Reports.
- Platform settings.
- Administrator authorization.
- External job synchronization.
- Audit history.
- Notifications foundation.
- Data migration and historical record preservation.

The main migration dependencies are explicitly ordered: external source infrastructure and the initial complete external-job synchronization must be established before importing applications and saved jobs that reference external listings.

Sensitive application updates, administrator authorization, account operations, and public logo delivery require trusted server-side functions rather than unrestricted client writes.

**Design status:** Suitable to proceed to the SQL schema and implementation-planning stage after the five human decisions above are confirmed where relevant.

This document remains a proposal. No database schema or backend functionality is considered implemented until it is created, tested, and verified in the Supabase project.