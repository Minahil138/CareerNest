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

function requireEmployer(request, response) {
  if (request.auth.profile.role !== "employer") {
    response.status(403).json({ error: "This endpoint is available only to employers." });
    return false;
  }
  return true;
}

async function requireActiveCompany(request, response, next) {
  if (!requireEmployer(request, response)) return;

  try {
    const { data: hasActiveCompany, error } = await request.auth.supabase
      .rpc("employer_has_active_company");

    if (error) {
      next(error);
      return;
    }
    if (!hasActiveCompany) {
      response.status(403).json({ error: "An active company is required to use employer tools." });
      return;
    }
    next();
  } catch (error) {
    next(error);
  }
}

function validateUuid(value, fieldName) {
  if (typeof value !== "string" || !UUID_PATTERN.test(value)) {
    return `${fieldName} must be a valid UUID.`;
  }
  return null;
}

function validateOptionalText(value, fieldName, maxLength) {
  if (value !== undefined && value !== null && typeof value !== "string") {
    return `${fieldName} must be a string or null.`;
  }
  if (typeof value === "string" && value.length > maxLength) {
    return `${fieldName} must be ${maxLength} characters or fewer.`;
  }
  return null;
}

function validateStringArray(value, fieldName) {
  if (value === undefined) return null;
  if (!Array.isArray(value)) return `${fieldName} must be an array.`;
  if (value.some((item) => typeof item !== "string" || item.length > 1000)) {
    return `${fieldName} items must be strings of 1000 characters or fewer.`;
  }
  return null;
}

function parseDeadline(value) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") return null;
  const date = new Date(`${value}T23:59:59.999Z`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

async function findCategory(supabase, value) {
  const { data: categoryById, error: idError } = await supabase
    .from("job_categories")
    .select("id,name")
    .eq("id", value)
    .maybeSingle();

  if (idError) throw idError;
  if (categoryById) return categoryById;

  const { data: categoryByName, error: nameError } = await supabase
    .from("job_categories")
    .select("id,name")
    .eq("name", value)
    .maybeSingle();

  if (nameError) throw nameError;
  return categoryByName;
}

function formatCompany(company) {
  return {
    id: company.id,
    ownerId: company.owner_id,
    name: company.name,
    description: company.description,
    industry: company.industry,
    website: company.website,
    location: company.location,
    contactEmail: company.contact_email,
    isPublic: company.is_public,
    logoFileName: company.logo_file_name,
    logoStoragePath: company.logo_storage_path,
    verificationStatus: company.verification_status,
    accountStatus: company.account_status,
    rejectionReason: company.rejection_reason,
    reviewedAt: company.reviewed_at,
    createdAt: company.created_at,
    updatedAt: company.updated_at,
  };
}

router.get("/company", authenticate, async (request, response, next) => {
  if (!requireEmployer(request, response)) return;

  try {
    const { supabase, user } = request.auth;
    const { data, error } = await supabase
      .from("companies")
      .select("*")
      .eq("owner_id", user.id)
      .maybeSingle();

    if (error) {
      next(error);
      return;
    }
    if (!data) {
      response.json(null);
      return;
    }
    response.json(formatCompany(data));
  } catch (error) {
    next(error);
  }
});

router.patch("/company", authenticate, requireActiveCompany, async (request, response, next) => {
  if (!requireEmployer(request, response)) return;

  if (!request.body || typeof request.body !== "object" || Array.isArray(request.body)) {
    response.status(400).json({ error: "The request body must be a JSON object." });
    return;
  }

  const allowed = new Set([
    "name",
    "description",
    "industry",
    "website",
    "location",
    "contactEmail",
    "isPublic",
    "logoFileName",
    "logoStoragePath",
  ]);
  const protectedFields = new Set([
    "id",
    "ownerId",
    "owner_id",
    "verificationStatus",
    "verification_status",
    "accountStatus",
    "account_status",
    "rejectionReason",
    "rejection_reason",
    "reviewedAt",
    "reviewed_at",
    "reviewedBy",
    "reviewed_by",
  ]);

  const keys = Object.keys(request.body);
  if (!keys.length) {
    response.status(400).json({ error: "At least one editable company field is required." });
    return;
  }
  for (const key of keys) {
    if (protectedFields.has(key)) {
      response.status(400).json({ error: `${key} is protected and cannot be updated.` });
      return;
    }
    if (!allowed.has(key)) {
      response.status(400).json({ error: `Unsupported company field: ${key}.` });
      return;
    }
  }

  if (Object.prototype.hasOwnProperty.call(request.body, "name")) {
    if (typeof request.body.name !== "string" || request.body.name.trim().length < 1 || request.body.name.trim().length > 140) {
      response.status(400).json({ error: "name must contain 1 to 140 characters." });
      return;
    }
  }
  for (const [key, maxLength] of [
    ["description", 4000],
    ["industry", 255],
    ["website", 2048],
    ["location", 255],
    ["contactEmail", 254],
  ]) {
    if (Object.prototype.hasOwnProperty.call(request.body, key)) {
      const error = validateOptionalText(request.body[key], key, maxLength);
      if (error) {
        response.status(400).json({ error });
        return;
      }
    }
  }
  if (Object.prototype.hasOwnProperty.call(request.body, "isPublic") && typeof request.body.isPublic !== "boolean") {
    response.status(400).json({ error: "isPublic must be a boolean." });
    return;
  }
  if (Object.prototype.hasOwnProperty.call(request.body, "website") && request.body.website) {
    if (!/^https:\/\//i.test(request.body.website)) {
      response.status(400).json({ error: "website must use HTTPS." });
      return;
    }
  }

  const updates = {};
  if (Object.prototype.hasOwnProperty.call(request.body, "name")) updates.name = request.body.name.trim();
  if (Object.prototype.hasOwnProperty.call(request.body, "description")) updates.description = request.body.description;
  if (Object.prototype.hasOwnProperty.call(request.body, "industry")) updates.industry = request.body.industry;
  if (Object.prototype.hasOwnProperty.call(request.body, "website")) updates.website = request.body.website;
  if (Object.prototype.hasOwnProperty.call(request.body, "location")) updates.location = request.body.location;
  if (Object.prototype.hasOwnProperty.call(request.body, "contactEmail")) updates.contact_email = request.body.contactEmail;
  if (Object.prototype.hasOwnProperty.call(request.body, "isPublic")) updates.is_public = request.body.isPublic;
  if (Object.prototype.hasOwnProperty.call(request.body, "logoFileName")) updates.logo_file_name = request.body.logoFileName;
  if (Object.prototype.hasOwnProperty.call(request.body, "logoStoragePath")) updates.logo_storage_path = request.body.logoStoragePath;

  try {
    const { supabase, user } = request.auth;
    const { data: existing, error: existingError } = await supabase
      .from("companies")
      .select("*")
      .eq("owner_id", user.id)
      .maybeSingle();

    if (existingError) {
      next(existingError);
      return;
    }

    if (!existing && !Object.prototype.hasOwnProperty.call(updates, "name")) {
      response.status(400).json({ error: "name is required when creating a company profile." });
      return;
    }

    let mutationError = null;
    if (existing) {
      const { error } = await supabase
        .from("companies")
        .update(updates)
        .eq("owner_id", user.id);
      mutationError = error;
    } else {
      const insertData = {
        owner_id: user.id,
        name: updates.name,
        ...updates,
      };
      const { error } = await supabase
        .from("companies")
        .insert(insertData);
      mutationError = error;
    }

    if (mutationError) {
      if (mutationError.code === "23514" || mutationError.status === 400) {
        response.status(400).json({ error: "Company update violates a database validation rule." });
        return;
      }
      next(mutationError);
      return;
    }

    const { data, error } = await supabase
      .from("companies")
      .select("*")
      .eq("owner_id", user.id)
      .maybeSingle();

    if (error) {
      next(error);
      return;
    }
    if (!data) {
      response.status(404).json({ error: "Company profile was not found." });
      return;
    }
    response.json(formatCompany(data));
  } catch (error) {
    next(error);
  }
});

router.get("/jobs", authenticate, requireActiveCompany, async (request, response, next) => {
  if (!requireEmployer(request, response)) return;
  const pagination = hasPagination(request) ? getPagination(request, response) : null;
  if (hasPagination(request) && !pagination) return;

  const status = request.query.status;
  const allowedStatuses = ["pending", "approved", "rejected", "active", "closed", "expired"];
  if (status && !allowedStatuses.includes(status)) {
    response.status(400).json({ error: "status is not a supported job status." });
    return;
  }
  const search = normalizeSearch(request.query.search);

  try {
    const { supabase, user } = request.auth;
    let query = supabase
      .from("jobs")
      .select(pagination
        ? "id,employer_id,kind,company,title,description,responsibilities,requirements,qualifications,skills,location,type,category,salary,application_url,source_url,deadline,status,created_at,updated_at,applications(count)"
        : "*", pagination ? { count: "exact" } : undefined)
      .eq("employer_id", user.id)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false });
    if (status) query = query.eq("status", status);
    if (search) query = query.or([
      `title.ilike.%${search}%`,
      `company.ilike.%${search}%`,
      `location.ilike.%${search}%`,
    ].join(","));
    if (pagination) query = query.range(pagination.start, pagination.end);
    const { data, error, count } = await query;

    if (error) {
      next(error);
      return;
    }
    if (!pagination) {
      response.json(data || []);
      return;
    }

    const deadlineEndOfDay = new Date();
    deadlineEndOfDay.setUTCHours(23, 59, 59, 999);
    const [approvedResult, pendingResult] = await Promise.all([
      supabase
        .from("jobs")
        .select("id", { count: "exact", head: true })
        .eq("employer_id", user.id)
        .eq("status", "approved")
        .or(`deadline.is.null,deadline.gte.${deadlineEndOfDay.toISOString()}`),
      supabase
        .from("jobs")
        .select("id", { count: "exact", head: true })
        .eq("employer_id", user.id)
        .eq("status", "pending"),
    ]);
    if (approvedResult.error || pendingResult.error) {
      next(approvedResult.error || pendingResult.error);
      return;
    }
    response.json({
      ...paginatedResponse(data || [], count || 0, pagination),
      statusCounts: {
        approved: approvedResult.count || 0,
        pending: pendingResult.count || 0,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get("/applicants", authenticate, requireActiveCompany, async (request, response, next) => {
  if (!requireEmployer(request, response)) return;
  const pagination = getPagination(request, response);
  if (!pagination) return;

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
      .select("id,job_id,job_hunter_id,employer_id,job_title,company,student_name,student_email,resume_name,status,created_at", { count: "exact" })
      .eq("employer_id", user.id)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false });
    if (status) query = query.eq("status", status);
    if (search) query = query.or([
      `student_name.ilike.%${search}%`,
      `student_email.ilike.%${search}%`,
      `job_title.ilike.%${search}%`,
      `company.ilike.%${search}%`,
    ].join(","));
    query = query.range(pagination.start, pagination.end);
    const [pageResult, totalResult] = await Promise.all([
      query,
      supabase
        .from("applications")
        .select("id", { count: "exact", head: true })
        .eq("employer_id", user.id),
    ]);
    const { data, error, count } = pageResult;

    if (error || totalResult.error) {
      next(error || totalResult.error);
      return;
    }
    response.json({
      ...paginatedResponse(data || [], count || 0, pagination),
      allTotal: totalResult.count || 0,
    });
  } catch (error) {
    next(error);
  }
});

router.post("/jobs", authenticate, requireActiveCompany, async (request, response, next) => {
  if (!requireEmployer(request, response)) return;

  if (!request.body || typeof request.body !== "object" || Array.isArray(request.body)) {
    response.status(400).json({ error: "The request body must be a JSON object." });
    return;
  }

  const title = request.body.title;
  const description = request.body.description;
  const location = request.body.location;
  const type = request.body.type || request.body.employmentType;
  const applicationUrl = request.body.applicationUrl;

  if (typeof title !== "string" || title.trim().length < 2 || title.trim().length > 180) {
    response.status(400).json({ error: "title must contain 2 to 180 characters." });
    return;
  }
  if (typeof description !== "string" || !description.trim()) {
    response.status(400).json({ error: "description is required." });
    return;
  }
  if (typeof location !== "string" || !location.trim()) {
    response.status(400).json({ error: "location is required." });
    return;
  }
  if (typeof type !== "string" || !type.trim()) {
    response.status(400).json({ error: "type is required." });
    return;
  }
  if (applicationUrl !== undefined && applicationUrl !== null) {
    if (typeof applicationUrl !== "string" || (applicationUrl && !/^https:\/\//i.test(applicationUrl))) {
      response.status(400).json({ error: "applicationUrl must be a valid HTTPS URL or null." });
      return;
    }
  }

  for (const [fieldName, value] of [
    ["responsibilities", request.body.responsibilities],
    ["requirements", request.body.requirements],
    ["qualifications", request.body.qualifications],
    ["skills", request.body.skills],
  ]) {
    const error = validateStringArray(value, fieldName);
    if (error) {
      response.status(400).json({ error });
      return;
    }
  }

  const deadline = parseDeadline(request.body.deadline);
  if (Object.prototype.hasOwnProperty.call(request.body, "deadline") &&
      request.body.deadline !== null &&
      request.body.deadline !== "" &&
      !deadline) {
    response.status(400).json({ error: "deadline must be a valid ISO date or YYYY-MM-DD value." });
    return;
  }

  try {
    const { supabase, user } = request.auth;
    const { data: company, error: companyError } = await supabase
      .from("companies")
      .select("id,name,verification_status,account_status")
      .eq("owner_id", user.id)
      .maybeSingle();

    if (companyError) {
      next(companyError);
      return;
    }
    if (!company) {
      response.status(404).json({ error: "Company profile was not found." });
      return;
    }
    if (company.verification_status !== "verified" || company.account_status !== "active") {
      response.status(403).json({ error: "The company must be verified and active before creating jobs." });
      return;
    }

    let categoryId = null;
    let categoryName = typeof request.body.category === "string" ? request.body.category.trim() : null;
    if (request.body.categoryId !== undefined && request.body.categoryId !== null) {
      if (typeof request.body.categoryId !== "string" || request.body.categoryId.trim().length < 1 || request.body.categoryId.trim().length > 80) {
        response.status(400).json({ error: "categoryId must be a text category id of 80 characters or fewer." });
        return;
      }
      const category = await findCategory(supabase, request.body.categoryId.trim());
      if (!category || category.id !== request.body.categoryId.trim()) {
        response.status(400).json({ error: "categoryId does not match an existing job category." });
        return;
      }
      categoryId = category.id;
      categoryName = category.name;
    } else if (categoryName) {
      const category = await findCategory(supabase, categoryName);
      if (category) {
        categoryId = category.id;
        categoryName = category.name;
      }
    }

    const insertData = {
      employer_id: user.id,
      source: "employer",
      title: title.trim(),
      company: company.name,
      description: description.trim(),
      responsibilities: request.body.responsibilities || [],
      requirements: request.body.requirements || [],
      qualifications: request.body.qualifications || [],
      skills: request.body.skills || [],
      location: location.trim(),
      type: type.trim(),
      category_id: categoryId,
      category: categoryName,
      salary: typeof request.body.salary === "string" ? request.body.salary : null,
      application_url: applicationUrl || null,
      source_url: typeof request.body.sourceUrl === "string" ? request.body.sourceUrl : (typeof applicationUrl === "string" ? applicationUrl : null),
      deadline,
    };

    const { data, error } = await supabase
      .from("jobs")
      .insert(insertData)
      .select("*")
      .single();

    if (error) {
      if (error.code === "23514" || error.status === 400) {
        response.status(400).json({ error: "Job data violates a database validation rule." });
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

router.patch("/jobs/:jobId", authenticate, requireActiveCompany, async (request, response, next) => {
  if (!requireEmployer(request, response)) return;

  const uuidError = validateUuid(request.params.jobId, "jobId");
  if (uuidError) {
    response.status(400).json({ error: uuidError });
    return;
  }
  if (!request.body || typeof request.body !== "object" || Array.isArray(request.body)) {
    response.status(400).json({ error: "The request body must be a JSON object." });
    return;
  }

  const protectedFields = new Set([
    "id",
    "employerId",
    "employer_id",
    "kind",
    "source",
    "sourceJobId",
    "source_job_id",
    "status",
    "rejectionReason",
    "rejection_reason",
    "createdAt",
    "created_at",
    "updatedAt",
    "updated_at",
  ]);
  const allowed = new Set([
    "title",
    "description",
    "responsibilities",
    "requirements",
    "qualifications",
    "skills",
    "location",
    "employmentType",
    "type",
    "category",
    "categoryId",
    "salary",
    "applicationUrl",
    "sourceUrl",
    "deadline",
  ]);

  for (const key of Object.keys(request.body)) {
    if (protectedFields.has(key)) {
      response.status(400).json({ error: `${key} is protected and cannot be updated.` });
      return;
    }
    if (!allowed.has(key)) {
      response.status(400).json({ error: `Unsupported job field: ${key}.` });
      return;
    }
  }

  const updates = {};
  if (Object.prototype.hasOwnProperty.call(request.body, "title")) {
    if (typeof request.body.title !== "string" || request.body.title.trim().length < 2 || request.body.title.trim().length > 180) {
      response.status(400).json({ error: "title must contain 2 to 180 characters." });
      return;
    }
    updates.title = request.body.title.trim();
  }
  if (Object.prototype.hasOwnProperty.call(request.body, "description")) {
    if (typeof request.body.description !== "string" || !request.body.description.trim()) {
      response.status(400).json({ error: "description is required." });
      return;
    }
    updates.description = request.body.description.trim();
  }
  for (const [fieldName, dbName] of [
    ["responsibilities", "responsibilities"],
    ["requirements", "requirements"],
    ["qualifications", "qualifications"],
    ["skills", "skills"],
  ]) {
    if (Object.prototype.hasOwnProperty.call(request.body, fieldName)) {
      const error = validateStringArray(request.body[fieldName], fieldName);
      if (error) {
        response.status(400).json({ error });
        return;
      }
      updates[dbName] = request.body[fieldName];
    }
  }
  if (Object.prototype.hasOwnProperty.call(request.body, "location")) {
    if (typeof request.body.location !== "string" || !request.body.location.trim()) {
      response.status(400).json({ error: "location is required." });
      return;
    }
    updates.location = request.body.location.trim();
  }
  if (Object.prototype.hasOwnProperty.call(request.body, "employmentType")) {
    if (typeof request.body.employmentType !== "string" || !request.body.employmentType.trim()) {
      response.status(400).json({ error: "employmentType must be a non-empty string." });
      return;
    }
    updates.type = request.body.employmentType.trim();
    updates.employment_type = request.body.employmentType.trim();
  }
  if (Object.prototype.hasOwnProperty.call(request.body, "type")) {
    if (typeof request.body.type !== "string" || !request.body.type.trim()) {
      response.status(400).json({ error: "type must be a non-empty string." });
      return;
    }
    updates.type = request.body.type.trim();
  }
  const hasCategory = Object.prototype.hasOwnProperty.call(request.body, "category");
  const hasCategoryId = Object.prototype.hasOwnProperty.call(request.body, "categoryId");
  if (hasCategory && request.body.category !== null) {
    if (typeof request.body.category !== "string" || !request.body.category.trim() || request.body.category.trim().length > 80) {
      response.status(400).json({ error: "category must contain 1 to 80 characters or be null." });
      return;
    }
  }
  if (hasCategoryId && request.body.categoryId !== null) {
    if (typeof request.body.categoryId !== "string" || !request.body.categoryId.trim() || request.body.categoryId.trim().length > 80) {
      response.status(400).json({ error: "categoryId must be a text category id of 1 to 80 characters or null." });
      return;
    }
  }
  if (Object.prototype.hasOwnProperty.call(request.body, "salary")) {
    if (request.body.salary !== null && typeof request.body.salary !== "string") {
      response.status(400).json({ error: "salary must be a string or null." });
      return;
    }
    updates.salary = request.body.salary;
  }
  if (Object.prototype.hasOwnProperty.call(request.body, "applicationUrl")) {
    if (request.body.applicationUrl !== null && typeof request.body.applicationUrl !== "string") {
      response.status(400).json({ error: "applicationUrl must be a string or null." });
      return;
    }
    if (typeof request.body.applicationUrl === "string" && request.body.applicationUrl && !/^https:\/\//i.test(request.body.applicationUrl)) {
      response.status(400).json({ error: "applicationUrl must use HTTPS." });
      return;
    }
    updates.application_url = request.body.applicationUrl;
  }
  if (Object.prototype.hasOwnProperty.call(request.body, "sourceUrl")) {
    if (request.body.sourceUrl !== null && typeof request.body.sourceUrl !== "string") {
      response.status(400).json({ error: "sourceUrl must be a string or null." });
      return;
    }
    updates.source_url = request.body.sourceUrl;
  }
  if (Object.prototype.hasOwnProperty.call(request.body, "deadline")) {
    const deadline = parseDeadline(request.body.deadline);
    if (request.body.deadline !== null && request.body.deadline !== "" && !deadline) {
      response.status(400).json({ error: "deadline must be a valid ISO date or YYYY-MM-DD value." });
      return;
    }
    updates.deadline = deadline;
  }
  if (!Object.keys(updates).length) {
    response.status(400).json({ error: "At least one editable job field is required." });
    return;
  }

  try {
    const { supabase, user } = request.auth;
    if (hasCategory) {
      if (request.body.category === null) {
        updates.category = null;
        updates.category_id = null;
      } else {
        const categoryLabel = request.body.category.trim();
        const category = await findCategory(supabase, categoryLabel);
        updates.category = category?.name || categoryLabel;
        updates.category_id = category?.id || null;
      }
    } else if (hasCategoryId) {
      if (request.body.categoryId === null) {
        updates.category_id = null;
      } else {
        const category = await findCategory(supabase, request.body.categoryId.trim());
        if (!category || category.id !== request.body.categoryId.trim()) {
          response.status(400).json({ error: "categoryId does not match an existing job category." });
          return;
        }
        updates.category_id = category.id;
        updates.category = category.name;
      }
    }

    const { data: company, error: companyError } = await supabase
      .from("companies")
      .select("name")
      .eq("owner_id", user.id)
      .maybeSingle();

    if (companyError) {
      next(companyError);
      return;
    }
    if (company) updates.company = company.name;

    const { data, error } = await supabase
      .from("jobs")
      .update(updates)
      .eq("id", request.params.jobId)
      .eq("employer_id", user.id)
      .eq("source", "employer")
      .select("*")
      .maybeSingle();

    if (error) {
      if (error.code === "23514" || error.status === 400) {
        response.status(400).json({ error: "Job update violates a database validation rule." });
        return;
      }
      next(error);
      return;
    }
    if (!data) {
      response.status(404).json({ error: "Job was not found or does not belong to this employer." });
      return;
    }
    response.json(data);
  } catch (error) {
    next(error);
  }
});

router.get("/jobs/:jobId", authenticate, requireActiveCompany, async (request, response, next) => {
  if (!requireEmployer(request, response)) return;

  const uuidError = validateUuid(request.params.jobId, "jobId");
  if (uuidError) {
    response.status(400).json({ error: uuidError });
    return;
  }

  try {
    const { supabase, user } = request.auth;
    const { data: job, error: jobError } = await supabase
      .from("jobs")
      .select("*")
      .eq("id", request.params.jobId)
      .eq("employer_id", user.id)
      .maybeSingle();

    if (jobError) {
      next(jobError);
      return;
    }
    if (!job) {
      response.status(404).json({ error: "Job was not found or does not belong to this employer." });
      return;
    }

    const { data: applications, error: applicationsError } = await supabase
      .from("applications")
      .select("id,job_id,job_hunter_id,employer_id,job_title,company,student_name,student_email,cover_letter,resume_name,resume_path,status,created_at,updated_at")
      .eq("job_id", request.params.jobId)
      .eq("employer_id", user.id)
      .order("created_at", { ascending: false });

    if (applicationsError) {
      next(applicationsError);
      return;
    }

    response.json({
      job,
      applicants: applications || [],
    });
  } catch (error) {
    next(error);
  }
});

export default router;
