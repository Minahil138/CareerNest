import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import {
  getPagination,
  hasPagination,
  normalizeSearch,
  paginatedResponse,
} from "../utils/pagination.js";

const router = Router();

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EXTERNAL_JOB_SOURCES = {
  Arbeitnow: "arbeitnow",
  Jobicy: "jobicy",
};

function requireStudent(request, response) {
  if (request.auth.profile.role !== "student") {
    response.status(403).json({ error: "This endpoint is available only to students." });
    return false;
  }
  return true;
}

function validateUuid(value, fieldName = "id") {
  if (typeof value !== "string" || !UUID_PATTERN.test(value)) {
    return `${fieldName} must be a valid UUID.`;
  }
  return null;
}

function validateExternalJob(value, expectedId) {
  if (!value || typeof value !== "object" || Array.isArray(value) || value.kind !== "external") {
    return { error: "External job details are required for this listing." };
  }

  const sourceKey = Object.prototype.hasOwnProperty.call(EXTERNAL_JOB_SOURCES, value.source)
    ? EXTERNAL_JOB_SOURCES[value.source]
    : null;
  if (!sourceKey || typeof value.sourceId !== "string") {
    return { error: "External job source is invalid." };
  }

  const sourceId = value.sourceId.trim();
  const clientId = `external:${sourceKey}:${sourceId}`;
  if (!sourceId || sourceId.length > 255 || expectedId !== clientId) {
    return { error: "External job identifier is invalid." };
  }

  const requiredTextFields = [
    ["title", 180],
    ["company", 140],
  ];
  for (const [field, maxLength] of requiredTextFields) {
    if (typeof value[field] !== "string" || !value[field].trim() || value[field].length > maxLength) {
      return { error: `${field} is required and must be ${maxLength} characters or fewer.` };
    }
  }

  const optionalTextFields = [
    ["location", 500],
    ["type", 200],
    ["category", 200],
    ["description", 12000],
    ["descriptionText", 12000],
    ["sourceUrl", 2048],
    ["applicationUrl", 2048],
    ["companyLogoUrl", 2048],
    ["workMode", 100],
    ["salary", 300],
    ["salaryCurrency", 20],
    ["deadline", 100],
    ["publishedAt", 100],
  ];
  const normalized = {};
  for (const [field, maxLength] of optionalTextFields) {
    const fieldValue = value[field] ?? "";
    if (typeof fieldValue !== "string" || fieldValue.length > maxLength) {
      return { error: `${field} must be a string of ${maxLength} characters or fewer.` };
    }
    normalized[field] = fieldValue.trim();
  }
  for (const field of ["sourceUrl", "applicationUrl"]) {
    if (normalized[field]) {
      try {
        const url = new URL(normalized[field]);
        if (url.protocol !== "https:" || url.username || url.password) {
          return { error: `${field} must use HTTPS.` };
        }
      } catch {
        return { error: `${field} must be a valid HTTPS URL.` };
      }
    }
  }
  if (!normalized.sourceUrl) {
    return { error: "sourceUrl is required for an external job." };
  }

  const listFields = ["skills", "tags", "benefits", "requirements", "qualifications", "responsibilities"];
  for (const field of listFields) {
    const items = value[field] ?? [];
    if (!Array.isArray(items) || items.length > 20 || items.some((item) => typeof item !== "string" || item.length > 200)) {
      return { error: `${field} must be an array of up to 20 strings of 200 characters or fewer.` };
    }
    normalized[field] = items.map((item) => item.trim()).filter(Boolean);
  }

  const snapshot = {
    id: clientId,
    source: value.source,
    sourceId,
    title: value.title.trim(),
    company: value.company.trim(),
    companyLogoUrl: normalized.companyLogoUrl,
    location: normalized.location,
    type: normalized.type,
    category: normalized.category,
    description: "",
    descriptionText: normalized.descriptionText,
    sourceUrl: normalized.sourceUrl,
    applicationUrl: normalized.applicationUrl,
    workMode: normalized.workMode,
    salary: normalized.salary,
    salaryCurrency: normalized.salaryCurrency,
    deadline: normalized.deadline,
    publishedAt: normalized.publishedAt,
    skills: normalized.skills,
    tags: normalized.tags,
    benefits: normalized.benefits,
    requirements: normalized.requirements,
    qualifications: normalized.qualifications,
    responsibilities: normalized.responsibilities,
    kind: "external",
    status: "external",
  };

  return {
    source: value.source,
    sourceId,
    snapshot,
  };
}

router.get("/saved-jobs", authenticate, async (request, response, next) => {
  if (!requireStudent(request, response)) return;
  const pagination = hasPagination(request) ? getPagination(request, response) : null;
  if (hasPagination(request) && !pagination) return;

  try {
    const { supabase, user } = request.auth;
    let query = supabase
      .from("saved_jobs")
      .select("id,job_hunter_id,job_id,external_source,external_job_id,job_snapshot,saved_at", pagination ? { count: "exact" } : undefined)
      .eq("job_hunter_id", user.id)
      .order("saved_at", { ascending: false })
      .order("id", { ascending: false });
    if (pagination) query = query.range(pagination.start, pagination.end);
    const { data, error, count } = await query;

    if (error) {
      next(error);
      return;
    }

    response.json(pagination
      ? paginatedResponse(data || [], count || 0, pagination)
      : data || []);
  } catch (error) {
    next(error);
  }
});

router.post("/saved-jobs", authenticate, async (request, response, next) => {
  if (!requireStudent(request, response)) return;

  const jobId = request.body?.jobId;
  const uuidError = validateUuid(jobId, "jobId");
  let externalJob = null;
  if (uuidError) {
    const externalResult = validateExternalJob(request.body?.externalJob, jobId);
    if (externalResult.error) {
      response.status(400).json({ error: externalResult.error });
      return;
    }
    externalJob = externalResult;
  }

  try {
    const { supabase, user } = request.auth;

    if (externalJob) {
      const { data, error } = await supabase
        .from("saved_jobs")
        .insert({
          job_hunter_id: user.id,
          job_id: null,
          external_source: externalJob.source,
          external_job_id: externalJob.sourceId,
          job_snapshot: externalJob.snapshot,
        })
        .select("id,job_hunter_id,job_id,external_source,external_job_id,job_snapshot,saved_at")
        .single();

      if (error) {
        if (error.code === "23505") {
          response.status(409).json({ error: "This job is already saved." });
          return;
        }
        next(error);
        return;
      }

      response.status(201).json(data);
      return;
    }

    const { data: existing, error: existingError } = await supabase
      .from("saved_jobs")
      .select("id")
      .eq("job_hunter_id", user.id)
      .eq("job_id", jobId)
      .maybeSingle();

    if (existingError) {
      next(existingError);
      return;
    }
    if (existing) {
      response.status(409).json({ error: "This job is already saved." });
      return;
    }

    const { data: job, error: jobError } = await supabase
      .from("jobs")
      .select("id,title,company,kind,company_logo_url,location,type,category,deadline,status")
      .eq("id", jobId)
      .maybeSingle();

    if (jobError) {
      next(jobError);
      return;
    }
    if (!job) {
      response.status(404).json({ error: "Job was not found or is not accessible." });
      return;
    }

    const snapshot = job.kind === "external"
      ? {
          id: job.id,
          title: job.title,
          company: job.company,
          companyLogoUrl: job.company_logo_url,
          location: job.location,
          type: job.type,
          category: job.category,
          kind: job.kind,
          status: job.status,
          deadline: job.deadline,
        }
      : null;

    const { data, error } = await supabase
      .from("saved_jobs")
      .insert({
        job_hunter_id: user.id,
        job_id: jobId,
        job_snapshot: snapshot,
      })
      .select("id,job_hunter_id,job_id,external_source,external_job_id,job_snapshot,saved_at")
      .single();

    if (error) {
      if (error.code === "23505") {
        response.status(409).json({ error: "This job is already saved." });
        return;
      }
      next(error);
      return;
    }

    response.status(201).json(data);
  } catch (error) {
    next(error);
  }
});

router.delete("/saved-jobs/:jobId", authenticate, async (request, response, next) => {
  if (!requireStudent(request, response)) return;

  const jobId = request.params.jobId;
  const uuidError = validateUuid(jobId, "jobId");
  const externalMatch = /^external:(arbeitnow|jobicy):(.+)$/i.exec(jobId);
  if (uuidError && !externalMatch) {
    response.status(400).json({ error: uuidError });
    return;
  }

  try {
    const { supabase, user } = request.auth;
    let query = supabase
      .from("saved_jobs")
      .delete()
      .eq("job_hunter_id", user.id)
      .select("id");
    if (externalMatch) {
      const source = externalMatch[1].toLowerCase() === "arbeitnow" ? "Arbeitnow" : "Jobicy";
      query = query
        .is("job_id", null)
        .eq("external_source", source)
        .eq("external_job_id", externalMatch[2]);
    } else {
      query = query.eq("job_id", jobId);
    }
    const { data, error } = await query.maybeSingle();

    if (error) {
      next(error);
      return;
    }
    if (!data) {
      response.status(404).json({ error: "Saved job was not found." });
      return;
    }

    response.status(200).json({ deleted: true, jobId });
  } catch (error) {
    next(error);
  }
});

router.get("/applications", authenticate, async (request, response, next) => {
  if (!requireStudent(request, response)) return;
  const pagination = hasPagination(request) ? getPagination(request, response) : null;
  if (hasPagination(request) && !pagination) return;

  const status = request.query.status;
  const allowedStatuses = ["submitted", "under_review", "shortlisted", "interview", "accepted", "rejected"];
  if (status && !allowedStatuses.includes(status)) {
    response.status(400).json({ error: "status is not a supported application status." });
    return;
  }
  const search = normalizeSearch(request.query.search);

  try {
    const { supabase, user } = request.auth;
    let query = supabase
      .from("applications")
      .select("id,job_id,external_source,external_job_id,job_snapshot,job_hunter_id,employer_id,job_title,company,student_name,student_email,cover_letter,resume_name,resume_path,status,created_at,updated_at", pagination ? { count: "exact" } : undefined)
      .eq("job_hunter_id", user.id)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false });
    if (status) query = query.eq("status", status);
    if (search) query = query.or([
      `job_title.ilike.%${search}%`,
      `company.ilike.%${search}%`,
    ].join(","));
    if (pagination) query = query.range(pagination.start, pagination.end);
    const { data, error, count } = await query;

    if (error) {
      next(error);
      return;
    }

    response.json(pagination
      ? paginatedResponse(data || [], count || 0, pagination)
      : data || []);
  } catch (error) {
    next(error);
  }
});

router.post("/applications", authenticate, async (request, response, next) => {
  if (!requireStudent(request, response)) return;

  const jobId = request.body?.jobId;
  const uuidError = validateUuid(jobId, "jobId");
  let externalJob = null;
  if (uuidError) {
    const externalResult = validateExternalJob(request.body?.externalJob, jobId);
    if (externalResult.error) {
      response.status(400).json({ error: externalResult.error });
      return;
    }
    externalJob = externalResult;
  }

  const coverLetter = request.body?.coverLetter;
  if (
    coverLetter !== undefined &&
    (typeof coverLetter !== "string" || coverLetter.length > 3000)
  ) {
    response.status(400).json({ error: "coverLetter must be a string of 3000 characters or fewer." });
    return;
  }

  const resumePath = request.body?.resumePath;
  if (
    resumePath !== undefined &&
    resumePath !== null &&
    typeof resumePath !== "string"
  ) {
    response.status(400).json({ error: "resumePath must be a string or null." });
    return;
  }

  try {
    const { supabase, user, profile } = request.auth;

    let job = null;
    if (!externalJob) {
      const { data, error } = await supabase
        .from("jobs")
        .select("id,employer_id,kind,title,company,status")
        .eq("id", jobId)
        .maybeSingle();

      if (error) {
        next(error);
        return;
      }
      if (!data) {
        response.status(404).json({ error: "Job was not found or is not accessible." });
        return;
      }
      if (!["approved", "active"].includes(data.status)) {
        response.status(409).json({ error: "This job is not eligible for applications." });
        return;
      }
      if (data.kind !== "employer" || !data.employer_id) {
        response.status(409).json({ error: "Only employer-created jobs can receive tracked applications." });
        return;
      }
      job = data;
    }

    let existingQuery = supabase
      .from("applications")
      .select("id")
      .eq("job_hunter_id", user.id);
    if (externalJob) {
      existingQuery = existingQuery
        .is("job_id", null)
        .eq("external_source", externalJob.source)
        .eq("external_job_id", externalJob.sourceId);
    } else {
      existingQuery = existingQuery.eq("job_id", jobId);
    }
    const { data: existing, error: existingError } = await existingQuery.maybeSingle();

    if (existingError) {
      next(existingError);
      return;
    }
    if (existing) {
      response.status(409).json({ error: "An application for this job already exists." });
      return;
    }

    const insertData = {
      job_id: externalJob ? null : job.id,
      job_hunter_id: user.id,
      employer_id: externalJob ? null : job.employer_id,
      job_title: externalJob ? externalJob.snapshot.title : job.title,
      company: externalJob ? externalJob.snapshot.company : job.company,
      student_name: profile.display_name,
      student_email: profile.email,
      resume_name: profile.resume_name || null,
      resume_path: resumePath ?? null,
      cover_letter: coverLetter?.trim() || null,
      ...(externalJob ? {
        external_source: externalJob.source,
        external_job_id: externalJob.sourceId,
        job_snapshot: externalJob.snapshot,
      } : {}),
    };

    const { data, error } = await supabase
      .from("applications")
      .insert(insertData)
      .select("id,job_id,external_source,external_job_id,job_snapshot,job_hunter_id,employer_id,job_title,company,student_name,student_email,cover_letter,resume_name,resume_path,status,created_at,updated_at")
      .single();

    if (error) {
      if (error.code === "23505") {
        response.status(409).json({ error: "An application for this job already exists." });
        return;
      }
      if (error.code === "23514" || error.status === 400) {
        response.status(400).json({ error: "Application data violates a database validation rule." });
        return;
      }
      next(error);
      return;
    }

    response.status(201).json(data);
  } catch (error) {
    next(error);
  }
});

export default router;
